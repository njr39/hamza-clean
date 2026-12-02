// MIZAN solver service (host side). Validates, hands one request to a bounded Python/OR-Tools worker over stdio, rechecks every hard
// constraint and the cost in JavaScript, hashes the result and writes an audit receipt. It never fabricates a solution: whatever the
// worker could not prove is returned as INFEASIBLE / UNKNOWN / SOLVER_UNAVAILABLE / CANCELLED with has_solution=false.
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { randomBytes } from "node:crypto";
import { flags as readFlags, hashOf, MODEL_VERSION, CANON_VERSION, scrub } from "./core.mjs";
import { validateProblem, validateEnvironment, validateResponse } from "./validate.mjs";
import { checkLayout, cameraWaypoints, handoffPackage } from "./environment.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ZERO = "0".repeat(64);
const cap = (m, n) => { while (m.size > n) m.delete(m.keys().next().value); };

// ---------------- independent hard-constraint recheck (host language, no solver code reused) ----------------
export function recheck(req, allocations) {
  const bad = [];
  const res = new Map(req.resources.map((r) => [r.resource_id, r])), tasks = new Map(req.tasks.map((t) => [t.task_id, t]));
  const by = new Map(); for (const a of allocations) { if (by.has(a.task_id)) bad.push(`task ${a.task_id} allocated twice`); by.set(a.task_id, a); }
  for (const t of req.tasks) if (!by.has(t.task_id)) bad.push(`task ${t.task_id} has no allocation`);
  for (const a of allocations) if (!tasks.has(a.task_id)) bad.push(`allocation for unknown task ${a.task_id}`);
  if (bad.length) return { ok: false, violations: bad };
  const c = req.constraints, deadline = Math.min(c.hard_deadline_slot, req.horizon.total_slots);
  const demandOf = new Map(), asg = new Map();   // `${task}|${res}` -> demand
  for (const t of req.tasks) {
    const a = by.get(t.task_id), set = new Set(a.assigned_resources);
    if (a.end_slot - a.start_slot !== t.duration_slots) bad.push(`task ${t.task_id}: wrong duration`);
    if (a.start_slot < 0 || a.end_slot > deadline) bad.push(`task ${t.task_id}: outside horizon/deadline (${a.start_slot}-${a.end_slot} > ${deadline})`);
    if (t.earliest_start_slot != null && a.start_slot < t.earliest_start_slot) bad.push(`task ${t.task_id}: starts before earliest_start_slot`);
    if (t.latest_end_slot != null && a.end_slot > t.latest_end_slot) bad.push(`task ${t.task_id}: ends after latest_end_slot`);
    const allowed = new Set(t.required_resources || []);
    for (const r of t.required_resources || []) { if (!set.has(r)) bad.push(`task ${t.task_id}: required resource ${r} not assigned`); demandOf.set(`${t.task_id}|${r}`, 1); }
    for (const g of t.eligible_resource_sets || []) {
      const n = g.resource_ids.filter((r) => set.has(r)).length;
      if (n !== g.min_count) bad.push(`task ${t.task_id}: eligible set needs exactly ${g.min_count}, has ${n}`);
      for (const r of g.resource_ids) { allowed.add(r); demandOf.set(`${t.task_id}|${r}`, g.demand_units || 1); }
    }
    for (const r of set) if (!allowed.has(r)) bad.push(`task ${t.task_id}: resource ${r} is not eligible`);
    for (const r of set) {
      const av = new Set(res.get(r)?.available_slots || []);
      for (let s = a.start_slot; s < a.end_slot; s++) if (!av.has(s)) { bad.push(`task ${t.task_id}: resource ${r} unavailable at slot ${s}`); break; }
    }
    for (const p of t.predecessors || []) { const pa = by.get(p); if (pa && pa.end_slot > a.start_slot) bad.push(`precedence ${p}>${t.task_id} violated`); }
  }
  const noOverlap = c.no_overlap_enforcement !== false;
  for (const [rid, r] of res) {
    const users = allocations.filter((a) => a.assigned_resources.includes(rid));
    const capUnits = r.capacity_units || 1;
    if (capUnits === 1 && !noOverlap) continue;
    for (let s = 0; s < req.horizon.total_slots; s++) {
      const load = users.filter((a) => a.start_slot <= s && s < a.end_slot).reduce((n, a) => n + (demandOf.get(`${a.task_id}|${rid}`) || 1), 0);
      if (load > capUnits) { bad.push(`resource ${rid} over capacity at slot ${s} (${load} > ${capUnits})`); break; }
    }
    const co = r.setup_changeover_slots || 0;
    if (co > 0 && noOverlap) for (let i = 0; i < users.length; i++) for (let j = i + 1; j < users.length; j++) {
      const a = users[i], b = users[j], ga = tasks.get(a.task_id).setup_group || "", gb = tasks.get(b.task_id).setup_group || "";
      if (ga === gb) continue;
      const gap = a.start_slot >= b.end_slot ? a.start_slot - b.end_slot : b.start_slot >= a.end_slot ? b.start_slot - a.end_slot : -1;
      if (gap < co) bad.push(`resource ${rid}: changeover gap ${gap} < ${co} between ${a.task_id} and ${b.task_id}`);
    }
  }
  // cost, recomputed from the problem (a resource's fixed cost is booked once, to the first task that uses it)
  const first = new Map();
  for (const a of [...allocations].sort((x, y) => x.start_slot - y.start_slot || (x.task_id < y.task_id ? -1 : 1))) for (const r of a.assigned_resources) if (!first.has(r)) first.set(r, a.task_id);
  let total = 0;
  for (const t of req.tasks) {
    const a = by.get(t.task_id); let cost = t.fixed_cost_minor || 0;
    for (const r of a.assigned_resources) { cost += res.get(r).rate_per_slot_minor * t.duration_slots; if (first.get(r) === t.task_id) cost += res.get(r).fixed_cost_minor || 0; }
    if (cost !== a.task_cost_minor) bad.push(`task ${t.task_id}: cost ${a.task_cost_minor} differs from recomputed ${cost}`);
    total += cost;
  }
  if (total > c.max_budget_minor) bad.push(`total cost ${total} exceeds the budget ${c.max_budget_minor}`);
  const makespan = Math.max(0, ...allocations.map((a) => a.end_slot));
  let changeovers = 0;
  for (const rid of res.keys()) {
    const seq = allocations.filter((a) => a.assigned_resources.includes(rid)).sort((x, y) => x.start_slot - y.start_slot || x.end_slot - y.end_slot);
    for (let i = 1; i < seq.length; i++) if ((tasks.get(seq[i - 1].task_id).setup_group || "") !== (tasks.get(seq[i].task_id).setup_group || "")) changeovers++;
  }
  let margin = null;
  if (c.revenue_minor != null) {
    const rev = BigInt(c.revenue_minor);
    if (rev > 0n) { margin = Number(((rev - BigInt(total)) * 10000n) / rev); if (c.min_gross_margin_bps != null && ((rev - BigInt(total)) * 10000n) < BigInt(c.min_gross_margin_bps) * rev) bad.push(`gross margin below the required ${c.min_gross_margin_bps} bps`); }
  }
  return { ok: bad.length === 0, violations: bad, cost: total, makespan, changeovers, margin_bps: margin };
}

export function createSolverService(opts = {}) {
  const VENV_PY = join(HERE, "..", ".mizan-venv", "bin", "python3");   // 2 Dec 2026: the worker runs with -I (no user site-packages), so OR-Tools lives in this venv
  const python = opts.python || process.env.MIZAN_PYTHON || (existsSync(VENV_PY) ? VENV_PY : "python3");
  const worker = opts.worker || join(HERE, "worker.py");
  const maxConcurrent = opts.maxConcurrent || Number(process.env.MIZAN_MAX_WORKERS || 2);
  const maxQueue = opts.maxQueue ?? Number(process.env.MIZAN_MAX_QUEUE || 8);
  const receiptDir = opts.receiptDir || process.env.MIZAN_RECEIPT_DIR || "receipts";
  const kbSnapshotHash = opts.kbSnapshotHash || process.env.MIZAN_KB_SNAPSHOT_HASH || null;
  const wallExtra = opts.wallExtraMs ?? 8000;   // grace past the model time limit before the worker is killed
  const getFlags = opts.flags || (() => readFlags());
  const logf = opts.log || (() => {});
  let running = 0; const queue = []; const jobs = new Map();   // jobId -> { child, cancelled, tenant }
  const store = new Map();                                      // tenant -> Map(receipt_id -> record)
  let versions = null;

  function spawnWorker(payload, wallMs, jobId, tenant) {
    return new Promise((resolve) => {
      const child = spawn(python, ["-I", worker], { env: { PATH: process.env.PATH || "/usr/bin:/bin", LANG: "C.UTF-8", PYTHONHASHSEED: "0", MIZAN_WORKER_MEM_MB: process.env.MIZAN_WORKER_MEM_MB || "2048" }, stdio: ["pipe", "pipe", "pipe"] });
      const job = { child, cancelled: false, tenant }; jobs.set(jobId, job);
      let out = "", err = "", done = false;
      const fin = (r) => { if (done) return; done = true; clearTimeout(kill); jobs.delete(jobId); resolve({ ...r, cancelled: job.cancelled }); };
      const kill = setTimeout(() => { try { child.kill("SIGKILL"); } catch {} fin({ ok: false, error: "worker exceeded the wall-clock limit and was killed", killed: true }); }, wallMs);
      child.stdout.on("data", (d) => { out += d; if (out.length > 8e6) { try { child.kill("SIGKILL"); } catch {} fin({ ok: false, error: "worker output too large" }); } });
      child.stderr.on("data", (d) => { err += d; if (err.length > 2e5) err = err.slice(-1e5); });
      child.on("error", (e) => fin({ ok: false, unavailable: true, error: scrub(e.message) }));
      child.on("close", (code) => {
        if (job.cancelled) return fin({ ok: false, error: "cancelled" });
        try { const j = JSON.parse(out.trim().split("\n").filter((l) => l.startsWith("{")).pop() || ""); fin(j); }
        catch { fin({ ok: false, error: `worker produced no valid answer (exit ${code})${scrub(err) ? ": " + scrub(err).slice(0, 300) : ""}`, unavailable: /ModuleNotFoundError|No module named/.test(err) }); }
      });
      child.stdin.on("error", () => {});
      child.stdin.end(JSON.stringify(payload));
    });
  }
  // bounded queue: at most maxConcurrent running and maxQueue waiting; anything beyond that is refused at once
  function enqueue(fn) {
    return new Promise((resolve) => {
      const go = async () => { running++; try { resolve(await fn()); } finally { running--; const n = queue.shift(); if (n) n(); } };
      if (running < maxConcurrent) go(); else if (queue.length < maxQueue) queue.push(go); else resolve({ ok: false, busy: true, error: "solver queue is full" });
    });
  }

  async function probe(force = false) {
    if (versions && !force) return versions;
    const r = await spawnWorker({ op: "probe" }, Number(process.env.MIZAN_PROBE_MS || 90000), "probe-" + randomBytes(3).toString("hex"), "system");
    const v = r.ok ? { available: true, ortools: r.ortools, highs: r.highs, python: r.python } : { available: false, error: r.error || "unavailable" };
    if (v.available) versions = v;   // a failed probe is not remembered, so the next status check tries again
    return v;
  }

  function writeReceipt(rec) {
    const id = `MIZAN-${Date.now()}-${String(rec.solution_hash || rec.problem_hash || "none").slice(0, 8)}-${randomBytes(2).toString("hex")}`;
    const body = { receipt_id: id, kind: "mizan_solver_receipt", ...rec, at: new Date().toISOString(), canonicalization: CANON_VERSION, hash_is_signature: false };
    try { mkdirSync(receiptDir, { recursive: true }); writeFileSync(join(receiptDir, id + ".json"), JSON.stringify(body, null, 2)); } catch (e) { logf(`[mizan] receipt not written: ${scrub(e.message)}`); body.write_failed = true; }
    return body;
  }
  function remember(tenant, receipt, record) { if (!store.has(tenant)) store.set(tenant, new Map()); const m = store.get(tenant); m.set(receipt.receipt_id, { ...record, receipt }); cap(m, 200); }
  const recall = (tenant, id) => (store.get(tenant) || new Map()).get(id) || null;
  function byHash(tenant, problem_hash) { const m = store.get(tenant); if (!m) return null; let hit = null; for (const r of m.values()) if (r.problem_hash === problem_hash && r.kind === "production") hit = r; return hit; }

  const skeleton = (problem_id, kb, problem_hash, status, term, extra = {}) => ({
    schema_version: "1.0", problem_id: problem_id || "unknown", kb_snapshot_hash: /^[0-9a-fA-F]{64}$/.test(kb || "") ? kb : ZERO, problem_hash: problem_hash || ZERO,
    status, has_solution: false, termination_reason: term,
    solver: { engine: extra.engine || "NONE", version: extra.version || "none", model_version: MODEL_VERSION, elapsed_ms: extra.elapsed_ms || 0, ...(extra.seed != null ? { seed: extra.seed } : {}), ...(extra.wall != null ? { wall_time_limit_ms: extra.wall } : {}) },
    metrics: null, allocations: [], conflicts: extra.conflicts || [],
    verification: { hard_constraints_rechecked: false, recheck_result: extra.recheck || "NOT_APPLICABLE", source_state: extra.source_state || "PROVISIONAL", verified_by: "mizan-host-recheck" },
    assumptions: extra.assumptions || [], warnings: extra.warnings || [], environment_plan: null,
  });
  const finish = (tenant, tool, resp, extra = {}) => {
    const vr = validateResponse(resp);
    if (!vr.ok) { resp = { ...skeleton(resp.problem_id, resp.kb_snapshot_hash, resp.problem_hash, "MODEL_INVALID", "SOLVER_FAILED"), warnings: ["response failed its own schema: " + vr.errors.slice(0, 3).join("; ")] }; }
    const receipt = writeReceipt({ tool, tenant, problem_id: resp.problem_id, problem_hash: resp.problem_hash, kb_snapshot_hash: resp.kb_snapshot_hash, solution_hash: resp.solution_hash || null, status: resp.status, has_solution: resp.has_solution, termination_reason: resp.termination_reason, solver: resp.solver, recheck_result: resp.verification.recheck_result, source_state: resp.verification.source_state, metrics: resp.metrics, warnings: resp.warnings.length });
    remember(tenant, receipt, { kind: extra.kind || "production", problem_hash: resp.problem_hash, response: resp, problem: extra.problem || null });
    return { receipt_id: receipt.receipt_id, response: resp, ...(extra.extra || {}) };
  };

  async function validate(problem, { tenant = "owner" } = {}) {
    const v = validateProblem(problem, { kbSnapshotHash });
    const resp = v.ok ? null : skeleton(problem && problem.problem_id, problem && problem.kb_snapshot_hash, v.problem_hash, v.status, "INPUT_REJECTED", { source_state: v.source_state, warnings: v.warnings.concat(v.errors.map((e) => "REJECTED: " + e)) });
    const receipt = writeReceipt({ tool: "validate_problem", tenant, problem_id: problem && problem.problem_id, problem_hash: v.problem_hash, status: v.ok ? "VALID" : v.status, errors: v.errors.length });
    return { receipt_id: receipt.receipt_id, ok: v.ok, status: v.ok ? "VALID" : v.status, errors: v.errors, warnings: v.warnings, problem_hash: v.problem_hash, source_state: v.source_state, response: resp };
  }

  async function solveProduction(problem, { tenant = "owner", jobId = "job-" + randomBytes(4).toString("hex") } = {}) {
    const f = getFlags();
    const v = validateProblem(problem, { kbSnapshotHash });
    if (!v.ok) return finish(tenant, "solve_production", skeleton(problem && problem.problem_id, problem && problem.kb_snapshot_hash, v.problem_hash, v.status, "INPUT_REJECTED", { source_state: v.source_state, warnings: v.warnings.concat(v.errors.map((e) => "REJECTED: " + e)) }), { problem: null });
    const base = { source_state: v.source_state, warnings: v.warnings };
    if (!f.solver) return finish(tenant, "solve_production", skeleton(problem.problem_id, problem.kb_snapshot_hash, v.problem_hash, "SOLVER_UNAVAILABLE", "NOT_STARTED", { ...base, warnings: [...v.warnings, "MIZAN_SOLVER_ENABLED is off; no calculation was run"] }), { problem });
    const ver = await probe();
    if (!ver.available) return finish(tenant, "solve_production", skeleton(problem.problem_id, problem.kb_snapshot_hash, v.problem_hash, "SOLVER_UNAVAILABLE", "NOT_STARTED", { ...base, warnings: [...v.warnings, "solver runtime unavailable: " + (ver.error || "unknown")] }), { problem });
    const lim = problem.solver_limits, wall = lim.time_limit_ms + wallExtra;
    const r = await enqueue(() => spawnWorker({ op: "solve_production", request: problem, problem_hash: v.problem_hash }, wall, jobId, tenant));
    const sv = { engine: "ORTOOLS_CP_SAT", version: `ortools-${ver.ortools}`, seed: lim.random_seed ?? 0, wall: lim.time_limit_ms };
    if (r.cancelled) return finish(tenant, "solve_production", skeleton(problem.problem_id, problem.kb_snapshot_hash, v.problem_hash, "CANCELLED", "CANCELLED", { ...base, ...sv }), { problem });
    if (r.busy) return finish(tenant, "solve_production", skeleton(problem.problem_id, problem.kb_snapshot_hash, v.problem_hash, "SOLVER_UNAVAILABLE", "NOT_STARTED", { ...base, warnings: [...v.warnings, "solver queue is full; try again"] }), { problem });
    if (!r.ok) return finish(tenant, "solve_production", skeleton(problem.problem_id, problem.kb_snapshot_hash, v.problem_hash, r.killed ? "UNKNOWN" : "SOLVER_UNAVAILABLE", r.killed ? "TIME_LIMIT" : "SOLVER_FAILED", { ...base, ...sv, warnings: [...v.warnings, "worker: " + scrub(r.error)] }), { problem });
    if (r.problem_hash !== v.problem_hash) return finish(tenant, "solve_production", skeleton(problem.problem_id, problem.kb_snapshot_hash, v.problem_hash, "MODEL_INVALID", "SOLVER_FAILED", { ...base, ...sv, warnings: [...v.warnings, "stale result: the worker answered a different problem hash"] }), { problem });
    const common = { ...base, ...sv, elapsed_ms: r.elapsed_ms, warnings: [...v.warnings, ...(r.notes || [])] };
    const nat = r.native_status;
    if (nat !== "OPTIMAL" && nat !== "FEASIBLE") {
      const status = ["INFEASIBLE", "MODEL_INVALID", "UNKNOWN"].includes(nat) ? nat : "UNKNOWN";
      return finish(tenant, "solve_production", skeleton(problem.problem_id, problem.kb_snapshot_hash, v.problem_hash, status, r.termination || "SOLVER_FAILED", { ...common, conflicts: r.conflicts || [] }), { problem });
    }
    const rc = recheck(problem, r.allocations);
    const claimed = r.metrics || {};
    const mism = rc.ok && (rc.cost !== claimed.total_cost_minor || rc.makespan !== claimed.makespan_slots || rc.changeovers !== claimed.total_changeovers);
    if (!rc.ok || mism) {
      return finish(tenant, "solve_production", skeleton(problem.problem_id, problem.kb_snapshot_hash, v.problem_hash, "MODEL_INVALID", "SOLVER_FAILED", { ...common, recheck: "FAIL", warnings: [...common.warnings, "VERIFICATION_FAILED: the solver's answer was rejected by the independent recheck", ...(rc.violations || []).slice(0, 10), ...(mism ? [`metric mismatch: solver ${JSON.stringify(claimed)} vs host cost=${rc.cost} makespan=${rc.makespan} changeovers=${rc.changeovers}`] : [])] }), { problem });
    }
    const metrics = { total_cost_minor: rc.cost, makespan_slots: rc.makespan, total_changeovers: rc.changeovers };
    if (problem.constraints.revenue_minor != null) { metrics.revenue_minor = problem.constraints.revenue_minor; if (rc.margin_bps != null) metrics.gross_margin_bps = Math.max(-1000000, Math.min(10000, rc.margin_bps)); }
    if (claimed.objective_value != null) { metrics.objective_value = claimed.objective_value; metrics.best_bound = claimed.best_bound; metrics.gap_fraction = Math.abs(claimed.objective_value - claimed.best_bound) / Math.max(1, Math.abs(claimed.objective_value)); }
    const resp = { ...skeleton(problem.problem_id, problem.kb_snapshot_hash, v.problem_hash, nat, r.termination, { ...common, recheck: "PASS" }), has_solution: true, metrics, allocations: r.allocations };
    resp.verification = { hard_constraints_rechecked: true, recheck_result: "PASS", source_state: v.source_state, verified_by: "mizan-host-recheck" };
    resp.solution_hash = hashOf({ problem_hash: v.problem_hash, allocations: resp.allocations, metrics: { total_cost_minor: rc.cost, makespan_slots: rc.makespan, total_changeovers: rc.changeovers } });
    if (nat === "OPTIMAL") resp.assumptions = ["OPTIMAL is relative to the submitted model, the objective mode and the solver tolerances; it is not a statement about the real world."];
    return finish(tenant, "solve_production", resp, { problem });
  }

  function cancel(jobId, tenant = "owner") { const j = jobs.get(jobId); if (!j || j.tenant !== tenant) return false; j.cancelled = true; try { j.child.kill("SIGKILL"); } catch {} return true; }

  // ---- scenarios: immutable candidates, never a rewrite of an earlier one ----
  function applyDelta(base, delta = {}) {
    const p = JSON.parse(JSON.stringify(base));
    if (delta.constraints) Object.assign(p.constraints, delta.constraints);
    if (delta.objective_mode) p.objectives = { ...p.objectives, mode: delta.objective_mode };
    for (const u of delta.resource_unavailable || []) { const r = p.resources.find((x) => x.resource_id === u.resource_id); if (r) r.available_slots = r.available_slots.filter((s) => !(u.slots || []).includes(s)); }
    for (const o of delta.task_overrides || []) { const t = p.tasks.find((x) => x.task_id === o.task_id); if (t) Object.assign(t, o.set || {}); }
    if (delta.solver_limits) Object.assign(p.solver_limits, delta.solver_limits);
    return p;
  }
  async function compareScenarios(args, { tenant = "owner" } = {}) {
    const diffTasks = (a, b) => {
      const A = new Map(a.allocations.map((x) => [x.task_id, x])), B = new Map(b.allocations.map((x) => [x.task_id, x])), changed = [], unchanged = [];
      for (const [id, x] of A) { const y = B.get(id); if (!y) continue; (JSON.stringify([x.start_slot, x.end_slot, x.assigned_resources, x.task_cost_minor]) === JSON.stringify([y.start_slot, y.end_slot, y.assigned_resources, y.task_cost_minor]) ? unchanged : changed).push(id); }
      return { changed, unchanged };
    };
    if (args.baseline) {
      const A = await solveProduction(args.baseline, { tenant });
      const cand = applyDelta(args.baseline, args.delta || {});
      const aHash = A.response.problem_hash;
      cand.problem_id = args.candidate_problem_id || `${args.baseline.problem_id}__delta`;
      cand.previous_problem_hash = aHash;
      cand.change_reason = String(args.change_reason || (args.delta && args.delta.reason) || "scenario delta").slice(0, 1200);
      const B = await solveProduction(cand, { tenant });
      const out = { baseline: { receipt_id: A.receipt_id, response: A.response }, candidate: { receipt_id: B.receipt_id, response: B.response }, candidate_problem_hash: B.response.problem_hash, previous_problem_hash: aHash, approval: "Nothing was committed. Tarek must approve this exact candidate version before anything changes.", delta_summary: null };
      const am = A.response.metrics, bm = B.response.metrics;
      out.delta_summary = { baseline_status: A.response.status, candidate_status: B.response.status,
        cost_delta_minor: am && bm ? bm.total_cost_minor - am.total_cost_minor : null, makespan_delta_slots: am && bm ? bm.makespan_slots - am.makespan_slots : null,
        ...(A.response.has_solution && B.response.has_solution ? diffTasks(A.response, B.response) : {}),
        root_cause: B.response.status === "INFEASIBLE" ? B.response.conflicts : null };
      return out;
    }
    const list = args.scenarios || [];
    if (!Array.isArray(list) || list.length < 2) return { error: "give baseline+delta, or scenarios: at least two complete problems" };
    const results = [];
    for (const p of list.slice(0, 6)) results.push(await solveProduction(p, { tenant }));
    const feas = results.filter((r) => r.response.has_solution);
    const dom = (a, b) => ["total_cost_minor", "makespan_slots", "total_changeovers"].every((k) => a.response.metrics[k] <= b.response.metrics[k]) && ["total_cost_minor", "makespan_slots", "total_changeovers"].some((k) => a.response.metrics[k] < b.response.metrics[k]);
    const pareto = feas.filter((r) => !feas.some((o) => o !== r && dom(o, r))).map((r) => r.response.problem_id);
    return { scenarios: results.map((r) => ({ receipt_id: r.receipt_id, problem_id: r.response.problem_id, status: r.response.status, metrics: r.response.metrics, conflicts: r.response.conflicts })), pareto_front: pareto, note: "Each scenario was solved on its own data. Infeasible scenarios are listed, not hidden. The front is over cost, makespan and changeovers of the returned solutions only." };
  }

  async function explainConflict({ receipt_id, problem_hash } = {}, { tenant = "owner" } = {}) {
    const rec = receipt_id ? recall(tenant, receipt_id) : byHash(tenant, problem_hash);
    if (!rec) return { error: "unknown receipt or problem for this tenant; solve it first" };
    const r = rec.response;
    if (r.status !== "INFEASIBLE") return { receipt_id: rec.receipt.receipt_id, status: r.status, explanation: `No conflict to explain: the solver status is ${r.status}.`, conflicts: [] };
    return { receipt_id: rec.receipt.receipt_id, status: "INFEASIBLE", conflicts: r.conflicts, explanation: r.conflicts.map((c) => `${c.constraint_id}: ${c.reason}${c.minimum_relaxation_needed != null ? ` (minimum relaxation found: ${c.minimum_relaxation_needed} ${c.relaxation_unit}; proven_minimal=${c.proven_minimal})` : ` (proven_minimal=${c.proven_minimal})`}`), method_note: "Conflict sets come from CP-SAT assumption cores plus deletion re-solves and relaxation re-solves; they are not an IIS unless proven_minimal is true." };
  }

  async function recordVariance({ receipt_id, actuals, verified_by, source_ref } = {}, { tenant = "owner" } = {}) {
    const rec = recall(tenant, receipt_id);
    if (!rec || !rec.response.has_solution) return { error: "variance needs a receipt with a verified solution for this tenant" };
    if (!verified_by || !source_ref || !Array.isArray(actuals) || !actuals.length) return { error: "actuals, verified_by and source_ref are required; unverified execution data is not recorded" };
    const plan = new Map(rec.response.allocations.map((a) => [a.task_id, a])), rows = [];
    for (const a of actuals) {
      const p = plan.get(a.task_id); if (!p) return { error: `unknown task ${a.task_id}` };
      for (const k of ["actual_start_slot", "actual_end_slot", "actual_cost_minor"]) if (a[k] != null && !Number.isInteger(a[k])) return { error: `${k} must be an integer` };
      rows.push({ task_id: a.task_id, start_delta_slots: a.actual_start_slot != null ? a.actual_start_slot - p.start_slot : null, end_delta_slots: a.actual_end_slot != null ? a.actual_end_slot - p.end_slot : null, cost_delta_minor: a.actual_cost_minor != null ? a.actual_cost_minor - p.task_cost_minor : null });
    }
    const receipt = writeReceipt({ tool: "record_variance", tenant, planned_receipt: receipt_id, problem_hash: rec.problem_hash, verified_by: String(verified_by).slice(0, 120), source_ref: String(source_ref).slice(0, 512), rows, used_for_priors: false });
    return { receipt_id: receipt.receipt_id, rows, used_for_priors: false, note: "Recorded as evidence only. Nothing was fed into future estimates." };
  }

  async function planEnvironment(env, { tenant = "owner", assetCatalog = null } = {}) {
    const f = getFlags();
    const v = validateEnvironment(env, { assetCatalog });
    const id = env && env.problem_id;
    const mk = (status, term, extra) => skeleton(id, ZERO, v.problem_hash, status, term, extra);
    if (!v.ok) return finish(tenant, "plan_environment", mk(v.status, "INPUT_REJECTED", { source_state: v.source_state, warnings: v.warnings.concat(v.errors.map((e) => "REJECTED: " + e)) }), { kind: "environment" });
    if (!f.solver) return finish(tenant, "plan_environment", mk("SOLVER_UNAVAILABLE", "NOT_STARTED", { source_state: v.source_state, warnings: [...v.warnings, "MIZAN_SOLVER_ENABLED is off; no layout was computed"] }), { kind: "environment" });
    const ver = await probe();
    if (!ver.available) return finish(tenant, "plan_environment", mk("SOLVER_UNAVAILABLE", "NOT_STARTED", { source_state: v.source_state, warnings: [...v.warnings, "solver runtime unavailable"] }), { kind: "environment" });
    const sv = { engine: "ORTOOLS_CP_SAT", version: `ortools-${ver.ortools}`, wall: env.solver_limits.time_limit_ms };
    const r = await enqueue(() => spawnWorker({ op: "plan_environment", request: env, problem_hash: v.problem_hash }, env.solver_limits.time_limit_ms + wallExtra, "env-" + randomBytes(4).toString("hex"), tenant));
    if (!r.ok) return finish(tenant, "plan_environment", mk(r.busy || r.unavailable ? "SOLVER_UNAVAILABLE" : r.killed ? "UNKNOWN" : "MODEL_INVALID", r.killed ? "TIME_LIMIT" : "SOLVER_FAILED", { ...sv, source_state: v.source_state, warnings: [...v.warnings, "worker: " + scrub(r.error)] }), { kind: "environment" });
    if (r.problem_hash !== v.problem_hash) return finish(tenant, "plan_environment", mk("MODEL_INVALID", "SOLVER_FAILED", { ...sv, source_state: v.source_state, warnings: [...v.warnings, "stale result: hash mismatch"] }), { kind: "environment" });
    if (r.status !== "OK" || !r.layouts.length) return finish(tenant, "plan_environment", mk(r.status === "INFEASIBLE" ? "INFEASIBLE" : "UNKNOWN", r.status === "INFEASIBLE" ? "PROVED_INFEASIBLE" : "TIME_LIMIT", { ...sv, elapsed_ms: r.elapsed_ms || 0, source_state: v.source_state, conflicts: [{ constraint_id: "LAYOUT", reason: r.reason || "no layout", diagnostic_method: "NOT_AVAILABLE", proven_minimal: false }], warnings: v.warnings }), { kind: "environment" });
    const layouts = [];
    for (const L of r.layouts) {
      const cam = cameraWaypoints(env, L.stations);
      const plan = { world_id: env.world_id, layout_id: L.layout_id, stations: L.stations, edges: L.edges, camera_waypoints: cam.waypoints, requires_visual_qa: true };
      const chk = checkLayout(env, plan);
      const w = [...v.warnings, "Metrics are not applicable to environment plans; the zeros are schema placeholders.", "This is a candidate layout. Geometry, legibility and frame rate must still be checked in the real renderer."];
      if (!chk.ok || cam.conflicts.length) {
        layouts.push(finish(tenant, "plan_environment", mk("MODEL_INVALID", "SOLVER_FAILED", { ...sv, elapsed_ms: r.elapsed_ms, recheck: "FAIL", source_state: v.source_state, conflicts: [...chk.violations.map((x) => ({ constraint_id: "GEOMETRY", reason: x, diagnostic_method: "BOUND_ANALYSIS", proven_minimal: false })), ...cam.conflicts.map((c) => ({ ...c, diagnostic_method: "BOUND_ANALYSIS", proven_minimal: false }))], warnings: [...w, "VERIFICATION_FAILED: layout rejected by the independent geometry check"] }), { kind: "environment" }));
        continue;
      }
      const resp = { ...mk(L.status === "OPTIMAL" ? "OPTIMAL" : "FEASIBLE", L.status === "OPTIMAL" ? "PROVED_OPTIMAL" : "FEASIBILITY_FOUND", { ...sv, elapsed_ms: r.elapsed_ms, recheck: "PASS", source_state: v.source_state, warnings: w }), has_solution: true, metrics: { total_cost_minor: 0, makespan_slots: 0, total_changeovers: 0 }, environment_plan: plan };
      resp.verification = { hard_constraints_rechecked: true, recheck_result: "PASS", source_state: v.source_state, verified_by: "mizan-geometry-check" };
      resp.assumptions = ["Floor layout uses a conservative inscribed square of the floor disc and axis-aligned boxes; link length is the solver's objective (Manhattan, centre to centre).", "Screen-space legibility, accessibility, aesthetics and 60 fps are NOT proven by this plan."];
      resp.solution_hash = hashOf({ problem_hash: v.problem_hash, plan });
      layouts.push(finish(tenant, "plan_environment", resp, { kind: "environment", extra: { handoff: handoffPackage(env, plan, resp.solution_hash) } }));
    }
    return { layouts, problem_hash: v.problem_hash, note: "Candidate layouts only. world.json and vendor/env were not touched." };
  }

  return { probe, validate, solveProduction, cancel, compareScenarios, explainConflict, recordVariance, planEnvironment, recall, byHash, _store: store, get active() { return { running, queued: queue.length }; } };
}
