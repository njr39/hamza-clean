// MIZAN candidate tests: solver, validation, fixtures, environment planner, failure paths, tool surface, dispatch.
// Run: node test-mizan.mjs    Needs python3 with ortools + jsonschema. Writes only to a temp folder. No brain, no network, no real data.
import { readFileSync, existsSync, mkdtempSync, readdirSync } from "node:fs";
import os from "node:os"; import path from "node:path"; import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createSolverService, recheck } from "./mizan/solver.mjs";
import { validateProblem, validateEnvironment, validateResponse } from "./mizan/validate.mjs";
import { hashOf, canonicalize, mizanAccess, scrub, resolveAgentKey, flags } from "./mizan/core.mjs";
import { checkLayout, aabbDist } from "./mizan/environment.mjs";
import { MZ_TOOLS, MZ_ALLOWED, mizanCanUse, mizanToolDefs, buildMizanServer, guardClaims } from "./mizan/tools.mjs";
import { planDispatch, NEVER_DISPATCHED } from "./dispatch.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const check = (n, ok, extra) => { console.log((ok ? "PASS  " : "FAIL  ") + n + (ok || !extra ? "" : "   -> " + extra)); ok ? pass++ : fail++; };
const FIX = path.join(HERE, "tests-mizan", "fixtures"); const fx = (n) => JSON.parse(readFileSync(path.join(FIX, n + ".json"), "utf8"));
const clone = (o) => JSON.parse(JSON.stringify(o));
const TMP = mkdtempSync(path.join(os.tmpdir(), "mizan-test-"));
const ON = () => ({ enabled: true, solver: true, stageVisible: true });
const svc = createSolverService({ flags: ON, receiptDir: path.join(TMP, "r"), maxConcurrent: 2, maxQueue: 8 });
const feasible = fx("unmade_synthetic_feasible"), infeasible = fx("unmade_synthetic_infeasible");
const P = (over = (p) => p, base = feasible) => { const p = clone(base); over(p); return p; };
const S = (p, o) => svc.solveProduction(p, o);
const okSchema = (r) => validateResponse(r.response).ok;
const ver = await svc.probe();
check("solver runtime is present (OR-Tools)", ver.available === true, JSON.stringify(ver));
console.log("  versions:", JSON.stringify(ver));

// ============ 1. the UNMADE synthetic fixtures (numbers checked independently of the solver) ============
const expectCost = 2 * (10000 + 20000) + 2 * 15000;   // hand-computed: shoot 2 slots x (crew + studio), edit 2 slots x editor
const a = await S(feasible);
check("fixture hand arithmetic is 90000", expectCost === 90000);
check("feasible fixture: OPTIMAL with a receipt", a.response.status === "OPTIMAL" && a.response.has_solution && a.response.termination_reason === "PROVED_OPTIMAL" && /^MIZAN-/.test(a.receipt_id));
check("feasible fixture: total cost 90000 piasters and makespan 4 slots", a.response.metrics.total_cost_minor === 90000 && a.response.metrics.makespan_slots === 4, JSON.stringify(a.response.metrics));
check("feasible fixture: shoot 0-2 with crew_a+studio_a, then edit 2-4 with edit_a", JSON.stringify(a.response.allocations.map((x) => [x.task_id, x.start_slot, x.end_slot, x.assigned_resources.join("+"), x.task_cost_minor])) === JSON.stringify([["shoot", 0, 2, "crew_a+studio_a", 60000], ["edit", 2, 4, "edit_a", 30000]]));
check("feasible fixture: independent recheck PASS and source is SYNTHETIC", a.response.verification.recheck_result === "PASS" && a.response.verification.hard_constraints_rechecked && a.response.verification.source_state === "SYNTHETIC");
check("feasible fixture: response matches HamzaSolverResponse.v1 and carries hashes + solver version", okSchema(a) && /^[0-9a-f]{64}$/.test(a.response.solution_hash) && a.response.problem_hash === hashOf(feasible) && /^ortools-/.test(a.response.solver.version) && a.response.solver.seed === 7);
check("problem hash equals the infeasible fixture's previous_problem_hash (canonicalisation agrees with the pack)", infeasible.previous_problem_hash === a.response.problem_hash);
const b = await S(infeasible);
check("budget 80000: INFEASIBLE, proved, no fake solution", b.response.status === "INFEASIBLE" && b.response.termination_reason === "PROVED_INFEASIBLE" && b.response.has_solution === false && b.response.allocations.length === 0 && b.response.metrics === null && !b.response.solution_hash);
check("budget 80000: the conflict is the budget, cheapest cost 90000, minimum relaxation 10000, proven minimal", b.response.conflicts.length === 1 && b.response.conflicts[0].constraint_id === "BUDGET" && b.response.conflicts[0].minimum_relaxation_needed === 10000 && b.response.conflicts[0].proven_minimal === true && b.response.conflicts[0].diagnostic_method === "RELAXATION_RE_SOLVE", JSON.stringify(b.response.conflicts));
check("budget 80000: schema-valid response, distinct problem hash", okSchema(b) && b.response.problem_hash !== a.response.problem_hash);

// third alternative: an explicit eligible studio changes the optimum exactly as arithmetic says
const alt = (rateB, availB, availC) => P((p) => {
  p.resources.push({ resource_id: "studio_b", category: "STUDIO", rate_per_slot_minor: rateB, available_slots: availB || [0, 1, 2, 3, 4, 5], source_ref: "fixture://unmade-demo-v1", verification_state: "SYNTHETIC" });
  if (availC) p.resources.push({ resource_id: "studio_c", category: "STUDIO", rate_per_slot_minor: 5000, available_slots: availC, source_ref: "fixture://unmade-demo-v1", verification_state: "SYNTHETIC" });
  const shoot = p.tasks[0]; shoot.required_resources = ["crew_a"];
  shoot.eligible_resource_sets = [{ resource_ids: ["studio_a", "studio_b", ...(availC ? ["studio_c"] : [])], min_count: 1 }];
  p.objectives.mode = "MIN_COST";
});
const cheaper = await S(alt(12000));
check("third alternative cheaper (12000/slot): optimum becomes 2*(10000+12000)+30000 = 74000 using studio_b", cheaper.response.status === "OPTIMAL" && cheaper.response.metrics.total_cost_minor === 74000 && cheaper.response.allocations[0].assigned_resources.includes("studio_b"), JSON.stringify(cheaper.response.metrics));
const dearer = await S(alt(30000));
check("third alternative dearer (30000/slot): optimum unchanged at 90000 using studio_a", dearer.response.metrics.total_cost_minor === 90000 && dearer.response.allocations[0].assigned_resources.includes("studio_a"));
const unavailable = await S(alt(12000, null, [4, 5]));
check("cheapest alternative that is unavailable in time (studio_c) cannot be chosen: still 74000", unavailable.response.metrics.total_cost_minor === 74000 && !unavailable.response.allocations[0].assigned_resources.includes("studio_c"));
const nowFits = await S(P((p) => { Object.assign(p, alt(12000)); p.constraints.max_budget_minor = 80000; p.problem_id = "unmade_alt_80k"; }, alt(12000)));
check("with the 12000 alternative, the 80000 budget that was infeasible becomes feasible at 74000", nowFits.response.status === "OPTIMAL" && nowFits.response.metrics.total_cost_minor === 74000);

// ============ 2. modelling: objectives, capacity, changeovers, margin ============
const base2 = (tasks, resources, over = {}) => P((p) => { p.resources = resources; p.tasks = tasks; Object.assign(p.constraints, over.constraints || {}); Object.assign(p.horizon, over.horizon || {}); Object.assign(p.objectives, over.objectives || {}); p.problem_id = over.id || "t_" + Math.random().toString(36).slice(2, 8); });
const R = (id, rate, slots, extra = {}) => ({ resource_id: id, category: "CREW", rate_per_slot_minor: rate, available_slots: slots, source_ref: "fixture://unit", verification_state: "SYNTHETIC", ...extra });
const Tk = (id, d, req, extra = {}) => ({ task_id: id, duration_slots: d, required_resources: req, predecessors: [], source_ref: "fixture://unit", verification_state: "SYNTHETIC", ...extra });
const all8 = [0, 1, 2, 3, 4, 5, 6, 7];
const trade = (mode) => base2([Tk("t1", 2, [], { eligible_resource_sets: [{ resource_ids: ["fast", "cheap"], min_count: 1 }] })], [R("fast", 30000, all8), R("cheap", 10000, [4, 5, 6, 7])], { horizon: { total_slots: 8 }, constraints: { hard_deadline_slot: 8, max_budget_minor: 1e7 }, objectives: { mode } });
const tc = await S(trade("MIN_COST")), tm = await S(trade("MIN_MAKESPAN"));
check("MIN_COST picks the cheap resource late: cost 20000, makespan 6", tc.response.status === "OPTIMAL" && tc.response.metrics.total_cost_minor === 20000 && tc.response.metrics.makespan_slots === 6, JSON.stringify(tc.response.metrics));
check("MIN_MAKESPAN picks the fast resource: makespan 2, cost 60000", tm.response.status === "OPTIMAL" && tm.response.metrics.makespan_slots === 2 && tm.response.metrics.total_cost_minor === 60000, JSON.stringify(tm.response.metrics));
const tb = await S(trade("BALANCED"));
check("BALANCED returns a verified solution from the same feasible set", tb.response.has_solution && ["OPTIMAL", "FEASIBLE"].includes(tb.response.status) && [20000, 60000].includes(tb.response.metrics.total_cost_minor) && tb.response.verification.recheck_result === "PASS");
const cap2 = (cap) => base2([Tk("x", 2, ["studio"]), Tk("y", 2, ["studio"])], [R("studio", 1000, all8, { capacity_units: cap })], { horizon: { total_slots: 8 }, constraints: { hard_deadline_slot: 8, max_budget_minor: 1e7 }, objectives: { mode: "MIN_MAKESPAN" } });
const c1 = await S(cap2(1)), c2 = await S(cap2(2));
check("capacity 1 serialises two tasks (makespan 4); capacity 2 runs them together (makespan 2)", c1.response.metrics.makespan_slots === 4 && c2.response.metrics.makespan_slots === 2, JSON.stringify([c1.response.metrics, c2.response.metrics]));
const co = (tasks, mode) => base2(tasks, [R("r", 1000, all8, { setup_changeover_slots: 1 })], { horizon: { total_slots: 8 }, constraints: { hard_deadline_slot: 8, max_budget_minor: 1e7 }, objectives: { mode } });
const cg = await S(co([Tk("a", 1, ["r"], { setup_group: "g1" }), Tk("b", 1, ["r"], { setup_group: "g2" })], "MIN_MAKESPAN"));
check("a changeover gap between different setup groups: two 1-slot tasks end at slot 3, not 2", cg.response.metrics.makespan_slots === 3 && cg.response.metrics.total_changeovers === 1, JSON.stringify(cg.response.metrics));
const cc = await S(co([Tk("a1", 1, ["r"], { setup_group: "g1" }), Tk("b", 1, ["r"], { setup_group: "g2" }), Tk("a2", 1, ["r"], { setup_group: "g1" })], "MIN_CHANGEOVERS"));
check("MIN_CHANGEOVERS groups like with like: one changeover, not two", cc.response.status === "OPTIMAL" && cc.response.metrics.total_changeovers === 1, JSON.stringify(cc.response.metrics));
const mg = (minBps) => P((p) => { p.constraints.revenue_minor = 120000; if (minBps != null) p.constraints.min_gross_margin_bps = minBps; p.objectives.mode = "MAX_MARGIN"; p.problem_id = "margin_" + minBps; });
const m1 = await S(mg(2000)), m2 = await S(mg(3000));
check("MAX_MARGIN with revenue 120000: margin (120000-90000)/120000 = 2500 bps, reported from host arithmetic", m1.response.metrics.gross_margin_bps === 2500 && m1.response.metrics.revenue_minor === 120000);
check("a 3000 bps margin floor cannot be met at cost 90000: INFEASIBLE and the margin is named", m2.response.status === "INFEASIBLE" && m2.response.conflicts.some((c) => c.constraint_id === "MARGIN"), JSON.stringify(m2.response.conflicts));
const noRev = await S(P((p) => { p.objectives.mode = "MAX_MARGIN"; p.problem_id = "norev"; }));
check("MAX_MARGIN without revenue is INPUT_INCOMPLETE (no guessed margin)", noRev.response.status === "INPUT_INCOMPLETE" && !noRev.response.has_solution);
const ov = await S(base2([Tk("p", 2, ["crew"], { earliest_start_slot: 0, latest_end_slot: 2 }), Tk("q", 2, ["crew"], { earliest_start_slot: 0, latest_end_slot: 2 })], [R("crew", 100, all8)], { constraints: { hard_deadline_slot: 8, max_budget_minor: 1e7 }, horizon: { total_slots: 8 } }));
check("impossible overlap: two tasks forced into the same two slots on one crew is proved INFEASIBLE", ov.response.status === "INFEASIBLE" && ov.response.has_solution === false && ov.response.conflicts.length > 0, JSON.stringify(ov.response.conflicts));
const seven = await S(P((p) => { p.resources[0].available_slots = [3, 4, 5]; p.problem_id = "avail_gap"; }));
check("availability is honoured: crew free only from slot 3 cannot meet a deadline of 4", seven.response.status === "INFEASIBLE" && seven.response.conflicts.some((c) => /AVAIL|DEADLINE|WINDOW|PREC|CAPACITY/.test(c.constraint_id)));
const fixedRes = await S(P((p) => { p.resources[0].fixed_cost_minor = 5000; p.problem_id = "fixed_cost"; p.constraints.max_budget_minor = 100000; }));
check("a resource fixed cost is added once: 90000 + 5000 = 95000", fixedRes.response.metrics.total_cost_minor === 95000 && fixedRes.response.allocations.reduce((n, x) => n + x.task_cost_minor, 0) === 95000);

// ============ 3. validation and negative inputs ============
const reject = async (name, p, status, re) => { const r = await S(p); const w = r.response.warnings.join(" | "); check(name, r.response.status === status && !r.response.has_solution && r.response.termination_reason === "INPUT_REJECTED" && okSchema(r) && (!re || re.test(w)), `${r.response.status} ${w.slice(0, 200)}`); return r; };
await reject("missing knowledge-base hash -> INPUT_INCOMPLETE", P((p) => { delete p.kb_snapshot_hash; }), "INPUT_INCOMPLETE");
await reject("duplicate resource id -> MODEL_INVALID", P((p) => { p.resources.push(clone(p.resources[0])); }), "MODEL_INVALID", /duplicate resource/);
await reject("negative price -> MODEL_INVALID (schema)", P((p) => { p.resources[0].rate_per_slot_minor = -5; }), "MODEL_INVALID");
await reject("float price -> MODEL_INVALID (integers only)", P((p) => { p.resources[0].rate_per_slot_minor = 100.5; }), "MODEL_INVALID");
await reject("unknown currency -> MODEL_INVALID", P((p) => { p.currency_unit = "BTC_SATS"; }), "MODEL_INVALID");
await reject("start_iso offset that disagrees with the timezone -> MODEL_INVALID", P((p) => { p.horizon.start_iso = "2026-11-25T09:00:00+03:00"; }), "MODEL_INVALID", /does not match/);
await reject("unknown timezone -> MODEL_INVALID", P((p) => { p.horizon.timezone = "Mars/Olympus"; }), "MODEL_INVALID", /unknown timezone/);
await reject("a horizon that crosses a daylight-saving change is refused", P((p) => { p.horizon = { start_iso: "2026-11-01T00:00:00-04:00", timezone: "America/New_York", slot_minutes: 60, total_slots: 6 }; p.constraints.hard_deadline_slot = 6; }), "MODEL_INVALID", /daylight/);
await reject("orphan predecessor -> MODEL_INVALID", P((p) => { p.tasks[1].predecessors = ["ghost"]; }), "MODEL_INVALID", /orphan/);
await reject("unknown resource on a task -> MODEL_INVALID", P((p) => { p.tasks[0].required_resources = ["ghost"]; }), "MODEL_INVALID", /unknown resource/);
await reject("cyclic dependency -> MODEL_INVALID", P((p) => { p.tasks[0].predecessors = ["edit"]; }), "MODEL_INVALID", /cyclic/);
await reject("duplicate resource inside one task -> MODEL_INVALID", P((p) => { p.tasks[0].required_resources = ["crew_a", "crew_a"]; }), "MODEL_INVALID");
await reject("unknown extra key -> MODEL_INVALID (additionalProperties false)", P((p) => { p.surprise = 1; }), "MODEL_INVALID");
await reject("optional deliverables are not supported in v0.1 -> MODEL_INVALID", P((p) => { p.tasks[0].mandatory = false; }), "MODEL_INVALID", /not supported/);
await reject("REAL_VERIFIED with an ASSUMED cost is INPUT_INCOMPLETE (unverified costs are never certified)", P((p) => { p.data_classification = "REAL_VERIFIED"; p.resources[0].verification_state = "ASSUMED"; p.resources.forEach((r) => { if (r !== p.resources[0]) r.verification_state = "VERIFIED"; }); p.tasks.forEach((t) => (t.verification_state = "VERIFIED")); }), "INPUT_INCOMPLETE", /not verified/);
await reject("a MISSING input -> INPUT_INCOMPLETE", P((p) => { p.resources[1].verification_state = "MISSING"; }), "INPUT_INCOMPLETE", /MISSING/);
await reject("a CONFLICT input -> UNVERIFIED_CONFLICT", P((p) => { p.resources[1].verification_state = "CONFLICT"; }), "UNVERIFIED_CONFLICT", /CONFLICT/);
await reject("SYNTHETIC problem mixing in a VERIFIED row -> UNVERIFIED_CONFLICT", P((p) => { p.resources[1].verification_state = "VERIFIED"; }), "UNVERIFIED_CONFLICT");
const mal = await svc.solveProduction("not an object");
check("a malformed request (string) -> MODEL_INVALID, no crash", mal.response.status === "MODEL_INVALID" && !mal.response.has_solution && okSchema(mal));
const kbSvc = createSolverService({ flags: ON, receiptDir: path.join(TMP, "r2"), kbSnapshotHash: "a".repeat(64) });
const kbMis = await kbSvc.solveProduction(feasible);
check("a stale/foreign kb_snapshot_hash against a registered snapshot -> UNVERIFIED_CONFLICT", kbMis.response.status === "UNVERIFIED_CONFLICT" && !kbMis.response.has_solution);
const v = await svc.validate(feasible);
check("validate_problem on the fixture: VALID, hash, SYNTHETIC warning, computes nothing", v.ok && v.status === "VALID" && v.problem_hash === hashOf(feasible) && v.warnings.some((w) => /SYNTHETIC/.test(w)) && v.response === null);
check("canonical JSON is key-order independent", hashOf({ b: 1, a: [2, { d: 1, c: 2 }] }) === hashOf({ a: [2, { c: 2, d: 1 }], b: 1 }) && canonicalize({ b: 1, a: 2 }) === '{"a":2,"b":1}');

// ============ 4. failure paths: time limit, cancellation, solver down, verification failure, stale ============
const hard = P((p) => { // 14 identical 1-slot jobs on 2 machines with changeovers: a real search problem, short limit
  p.problem_id = "hard_limit"; p.horizon.total_slots = 40; p.constraints = { max_budget_minor: 1e9, hard_deadline_slot: 40, no_overlap_enforcement: true };
  p.resources = [R("m1", 100, Array.from({ length: 40 }, (_, i) => i), { setup_changeover_slots: 1 }), R("m2", 130, Array.from({ length: 40 }, (_, i) => i), { setup_changeover_slots: 1 })];
  p.tasks = Array.from({ length: 14 }, (_, i) => Tk("j" + i, 1 + (i % 3), [], { setup_group: "g" + (i % 4), eligible_resource_sets: [{ resource_ids: ["m1", "m2"], min_count: 1 }] }));
  p.objectives.mode = "MIN_CHANGEOVERS"; p.solver_limits = { time_limit_ms: 100, random_seed: 3, num_workers: 1 };
});
const hl = await S(hard);
check("short time limit: never an OPTIMAL claim with TIME_LIMIT; FEASIBLE+TIME_LIMIT or UNKNOWN or proven, and a found solution is rechecked", okSchema(hl) && !(hl.response.status === "OPTIMAL" && hl.response.termination_reason === "TIME_LIMIT") && (hl.response.has_solution ? hl.response.verification.recheck_result === "PASS" : ["UNKNOWN", "INFEASIBLE"].includes(hl.response.status)), `${hl.response.status}/${hl.response.termination_reason}`);
console.log(`  (time-limit run reported ${hl.response.status} / ${hl.response.termination_reason} in ${hl.response.solver.elapsed_ms} ms)`);
const sleepy = createSolverService({ flags: ON, receiptDir: path.join(TMP, "r3"), worker: path.join(HERE, "tests-mizan/fake/sleepy.py"), wallExtraMs: 600 });
const killed = await sleepy.solveProduction(P((p) => { p.solver_limits.time_limit_ms = 200; }));
check("a hung worker is killed at the wall-clock limit: UNKNOWN / TIME_LIMIT, no solution", killed.response.status === "UNKNOWN" && killed.response.termination_reason === "TIME_LIMIT" && !killed.response.has_solution);
const cancelSvc = createSolverService({ flags: ON, receiptDir: path.join(TMP, "r4"), worker: path.join(HERE, "tests-mizan/fake/sleepy.py"), wallExtraMs: 20000 });
const jobId = "job-cancel-1"; const pend = cancelSvc.solveProduction(P((p) => { p.solver_limits.time_limit_ms = 5000; }), { jobId });
await new Promise((r) => setTimeout(r, 500));
check("another tenant cannot cancel the job", cancelSvc.cancel(jobId, "someone-else") === false);
check("the owner can cancel a running job", cancelSvc.cancel(jobId, "owner") === true);
const cx = await pend;
check("cancellation -> CANCELLED / CANCELLED, no solution", cx.response.status === "CANCELLED" && cx.response.termination_reason === "CANCELLED" && !cx.response.has_solution);
const down = createSolverService({ flags: ON, receiptDir: path.join(TMP, "r5"), python: "/nonexistent/python" });
const dn = await down.solveProduction(feasible);
check("solver process down -> SOLVER_UNAVAILABLE, never a guessed answer", dn.response.status === "SOLVER_UNAVAILABLE" && dn.response.termination_reason === "NOT_STARTED" && !dn.response.has_solution && dn.response.metrics === null);
const off = createSolverService({ flags: () => ({ enabled: true, solver: false }), receiptDir: path.join(TMP, "r6") });
const of = await off.solveProduction(feasible);
check("MIZAN_SOLVER_ENABLED off -> SOLVER_UNAVAILABLE, nothing computed", of.response.status === "SOLVER_UNAVAILABLE" && of.response.warnings.some((w) => /SOLVER_ENABLED/.test(w)));
const liar = createSolverService({ flags: ON, receiptDir: path.join(TMP, "r7"), worker: path.join(HERE, "tests-mizan/fake/liar.py") });
const li = await liar.solveProduction(feasible);
check("a solver answer that breaks precedence and understates cost is REJECTED by the independent recheck", li.response.status === "MODEL_INVALID" && !li.response.has_solution && li.response.verification.recheck_result === "FAIL" && li.response.warnings.some((w) => /VERIFICATION_FAILED/.test(w)) && li.response.allocations.length === 0, li.response.status);
const stale = createSolverService({ flags: ON, receiptDir: path.join(TMP, "r8"), worker: path.join(HERE, "tests-mizan/fake/stale.py") });
const st = await stale.solveProduction(feasible);
check("a result for a different problem hash is refused as stale", st.response.status === "MODEL_INVALID" && st.response.warnings.some((w) => /stale/.test(w)) && !st.response.has_solution);
const recAlloc = clone(a.response.allocations); recAlloc[1].start_slot = 1;
check("recheck() independently catches a precedence violation and a cost mismatch", recheck(feasible, recAlloc).ok === false && recheck(feasible, a.response.allocations).ok === true);

// ============ 5. concurrency, tenants, receipts, secrets ============
const conc = await Promise.all(Array.from({ length: 6 }, (_, i) => S(P((p) => { p.problem_id = "conc_" + i; }), { tenant: i % 2 ? "owner" : "other" })));
check("6 concurrent solves through a pool of 2 all finish OPTIMAL with identical correct numbers", conc.every((r) => r.response.status === "OPTIMAL" && r.response.metrics.total_cost_minor === 90000));
const tight = createSolverService({ flags: ON, receiptDir: path.join(TMP, "r9"), maxConcurrent: 1, maxQueue: 0 });
const burst = await Promise.all(Array.from({ length: 4 }, (_, i) => tight.solveProduction(P((p) => { p.problem_id = "burst_" + i; }))));
check("a full queue refuses extra work cleanly (SOLVER_UNAVAILABLE) while accepted jobs still finish", burst.some((r) => r.response.status === "OPTIMAL") && burst.some((r) => r.response.status === "SOLVER_UNAVAILABLE" && r.response.warnings.some((w) => /queue is full/.test(w))));
check("tenant separation: one tenant cannot recall or explain another tenant's receipt", svc.recall("other", a.receipt_id) === null && (await svc.explainConflict({ receipt_id: b.receipt_id }, { tenant: "other" })).error !== undefined && (await svc.explainConflict({ receipt_id: b.receipt_id }, { tenant: "owner" })).conflicts.length === 1);
check("explain_conflict on a feasible result makes no conflict claim", (await svc.explainConflict({ receipt_id: a.receipt_id })).conflicts.length === 0);
check("explain_conflict on an unknown receipt is an error, not an invention", (await svc.explainConflict({ receipt_id: "MIZAN-nope" })).error !== undefined);
const secret = "sk-ant-api03-THISISAFAKESECRETKEY1234567890";
const leaky = await S(P((p) => { p.meta = { requested_by: "MZ", synthetic_note: "token " + secret }; p.problem_id = "leaky"; }));
const rdir = path.join(TMP, "r"); const files = readdirSync(rdir).map((f) => readFileSync(path.join(rdir, f), "utf8"));
check("receipts are written, parse, name the tool and carry no raw problem data or secret", files.length > 10 && files.every((t) => { try { JSON.parse(t); return true; } catch { return false; } }) && files.every((t) => !t.includes(secret) && !t.includes("fixture://unmade-demo-v1") && !/"resources"/.test(t)) && files.some((t) => /"tool": "solve_production"/.test(t)));
check("scrub() removes keys, bearer tokens and access codes from anything logged", !scrub("x " + secret + " Bearer abcdefghijklmnop1234 access_code=hunter22").includes("THISISAFAKE") && !/hunter22/.test(scrub("access_code=hunter22")));
const vr = await svc.recordVariance({ receipt_id: a.receipt_id, actuals: [{ task_id: "shoot", actual_start_slot: 0, actual_end_slot: 3, actual_cost_minor: 66000 }], verified_by: "Hesab", source_ref: "fixture://variance-demo" });
check("record_variance stores verified actuals as evidence only: deltas computed, used_for_priors=false", vr.rows[0].end_delta_slots === 1 && vr.rows[0].cost_delta_minor === 6000 && vr.used_for_priors === false && /^MIZAN-/.test(vr.receipt_id));
check("record_variance refuses unverified actuals and unsolved receipts", (await svc.recordVariance({ receipt_id: a.receipt_id, actuals: [{ task_id: "shoot", actual_start_slot: 0 }] })).error !== undefined && (await svc.recordVariance({ receipt_id: b.receipt_id, actuals: [{ task_id: "shoot" }], verified_by: "x", source_ref: "y" })).error !== undefined);

// ============ 6. scenarios: immutable deltas and Pareto comparison ============
const cmp = await svc.compareScenarios({ baseline: feasible, delta: { constraints: { max_budget_minor: 75000 } }, change_reason: "budget cut 25%" });
check("scenario delta: budget -25% (75000) is INFEASIBLE with the root cause, baseline untouched, candidate links to baseline hash", cmp.baseline.response.status === "OPTIMAL" && cmp.candidate.response.status === "INFEASIBLE" && cmp.previous_problem_hash === hashOf(feasible) && cmp.delta_summary.root_cause[0].constraint_id === "BUDGET" && cmp.baseline.response.problem_hash === hashOf(feasible) && /Nothing was committed/.test(cmp.approval));
const cmp2 = await svc.compareScenarios({ baseline: feasible, delta: { task_overrides: [{ task_id: "edit", set: { duration_slots: 1 } }], constraints: { hard_deadline_slot: 3 } } });
check("scenario delta: shorter edit + deadline 3 is feasible; cost drops by 15000, makespan by 1, edit task listed as changed", cmp2.candidate.response.status === "OPTIMAL" && cmp2.delta_summary.cost_delta_minor === -15000 && cmp2.delta_summary.makespan_delta_slots === -1 && cmp2.delta_summary.changed.includes("edit"), JSON.stringify(cmp2.delta_summary));
const par = await svc.compareScenarios({ scenarios: [trade("MIN_COST"), trade("MIN_MAKESPAN"), P((p) => { p.problem_id = "dominated"; p.constraints.max_budget_minor = 10; })] });
check("three routes: the two feasible ones are a Pareto trade-off, the infeasible one is shown, not hidden", par.pareto_front.length === 2 && par.scenarios.some((s) => s.status === "INFEASIBLE") && par.scenarios.filter((s) => s.metrics).length === 2, JSON.stringify(par.pareto_front));

// ============ 7. spatial environment planner (Make in Egypt SYNTHETIC fixture) ============
const envFx = fx("make_in_egypt_synthetic_layout");
const ep = await svc.planEnvironment(envFx);
check("environment: three distinct candidate layouts, each schema-valid with a receipt", ep.layouts.length === 3 && ep.layouts.every((l) => okSchema(l) && l.response.has_solution && /^MIZAN-/.test(l.receipt_id)));
const sig = ep.layouts.map((l) => JSON.stringify(l.response.environment_plan.stations.map((s) => [s.x_mm, s.z_mm])));
check("environment: the three layouts differ", new Set(sig).size === 3);
const L1 = ep.layouts[0].response.environment_plan;
check("environment: all 5 mandatory stations present once, SOP steps and owners preserved", L1.stations.length === 5 && envFx.stations.every((s) => { const o = L1.stations.find((x) => x.station_id === s.station_id); return o && o.sop_step_ids.join() === s.sop_step_ids.join() && o.accountable_agent === s.accountable_agent; }));
check("environment: required links arrival>supplier>product>capacity>review all present", envFx.connections.every((c) => L1.edges.some((e) => e.from === c.from && e.to === c.to)));
// geometry re-derived here from scratch (not through checkLayout)
let geomOk = true;
for (const l of ep.layouts) { const S2 = l.response.environment_plan.stations;
  for (let i = 0; i < S2.length; i++) { const A = S2[i]; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (Math.hypot(A.x_mm + dx * A.bounds_mm.width / 2, A.z_mm + dz * A.bounds_mm.depth / 2) > envFx.world_limits_mm.radius) geomOk = false;
    for (let j = i + 1; j < S2.length; j++) { const B = S2[j]; const gx = Math.abs(A.x_mm - B.x_mm) - (A.bounds_mm.width + B.bounds_mm.width) / 2, gz = Math.abs(A.z_mm - B.z_mm) - (A.bounds_mm.depth + B.bounds_mm.depth) / 2; if (Math.max(gx, gz) < envFx.world_limits_mm.min_station_spacing) geomOk = false; } } }
check("environment: every box is inside the floor disc and every pair keeps 1000 mm spacing (checked independently)", geomOk);
check("environment: camera route covers every station and keeps 1400 mm clearance and 1800 mm stop distance", ep.layouts.every((l) => { const pl = l.response.environment_plan; return pl.camera_waypoints.length === 5 && pl.camera_waypoints.every((w) => pl.stations.every((s) => aabbDist(w, s) >= 1400) && Math.hypot(w.x_mm - pl.stations.find((s) => s.station_id === w.target_station_id).x_mm, w.z_mm - pl.stations.find((s) => s.station_id === w.target_station_id).z_mm) >= 1800); }));
check("environment: requires_visual_qa is always true, plan labelled SYNTHETIC, handoff says not built / not approved", ep.layouts.every((l) => l.response.environment_plan.requires_visual_qa === true && l.response.verification.source_state === "SYNTHETIC" && /not built/.test(l.handoff.state) && l.handoff.build_steps_for_banna.some((s) => /Do not edit world.json/.test(s)) && l.handoff.render_qa_checks.length >= 3 && l.handoff.source_plan_hash === l.response.solution_hash));
check("environment: the plan does not claim legibility or 60 fps", ep.layouts[0].response.assumptions.some((s) => /NOT proven/.test(s)));
const tamper = clone(L1); tamper.stations[1].x_mm = tamper.stations[0].x_mm; tamper.stations[1].z_mm = tamper.stations[0].z_mm;
check("environment: the geometry checker rejects a layout with two stations on top of each other", checkLayout(envFx, tamper).ok === false && checkLayout(envFx, L1).ok === true);
const noCam = clone(L1); noCam.camera_waypoints = noCam.camera_waypoints.slice(0, 3);
check("environment: a plan that omits a camera stop for a mandatory station fails", checkLayout(envFx, noCam).violations.some((x) => /no camera stop/.test(x)));
const envReject = async (name, mut, status, re) => { const e = clone(envFx); mut(e); const r = await svc.planEnvironment(e); check(name, r.response && r.response.status === status && !r.response.has_solution && (!re || re.test(r.response.warnings.join("|"))), r.response && r.response.status + " " + (r.response.warnings || []).join("|").slice(0, 160)); };
await envReject("environment: an unknown station in a link is rejected", (e) => { e.connections.push({ from: "review", to: "ghost" }); }, "MODEL_INVALID", /unknown station/);
await envReject("environment: duplicate station ids are rejected", (e) => { e.stations.push(clone(e.stations[0])); }, "MODEL_INVALID", /duplicate/);
await envReject("environment: an unreachable mandatory station is rejected", (e) => { e.connections = e.connections.slice(0, 2); }, "MODEL_INVALID", /not reachable/);
await envReject("environment: a cyclic journey is rejected", (e) => { e.connections.push({ from: "review", to: "arrival", required: true }); }, "MODEL_INVALID", /cycle/);
await envReject("environment: more stations than the device budget is rejected", (e) => { e.device_budget.max_stations = 3; }, "MODEL_INVALID", /device budget/);
await envReject("environment: asset refs without a catalog are INPUT_INCOMPLETE", (e) => { e.stations[0].asset_refs = ["asset://logo-v1"]; }, "INPUT_INCOMPLETE", /no asset catalog/);
const cat = { assets: ["asset://logo-v1"] }; const e2 = clone(envFx); e2.stations[0].asset_refs = ["asset://logo-v1"]; e2.asset_catalog_hash = hashOf(cat.assets);
const goodAssets = await svc.planEnvironment(e2, { assetCatalog: cat });
check("environment: an asset reference that exists in the matching catalog is accepted", goodAssets.layouts && goodAssets.layouts[0].response.has_solution);
const e3 = clone(e2); e3.asset_catalog_hash = "b".repeat(64);
const stale3 = await svc.planEnvironment(e3, { assetCatalog: cat });
check("environment: a stale catalog hash is UNVERIFIED_CONFLICT", stale3.response.status === "UNVERIFIED_CONFLICT");
const e4 = clone(e2); e4.stations[0].asset_refs = ["asset://missing"]; e4.asset_catalog_hash = hashOf(cat.assets);
const bad4 = await svc.planEnvironment(e4, { assetCatalog: cat });
check("environment: an unknown asset reference fails validation", bad4.response.status === "MODEL_INVALID" && bad4.response.warnings.some((w) => /unknown asset/.test(w)));
const tooBig = clone(envFx); tooBig.world_limits_mm.radius = 2000;
const tb2 = await svc.planEnvironment(tooBig);
check("environment: a floor too small for the stations is INFEASIBLE with no layout", tb2.response && tb2.response.status === "INFEASIBLE" && !tb2.response.has_solution);

// ============ 8. tool surface, access policy, claim guard ============
const fakeSdk = { createSdkMcpServer: (o) => o, sdkTool: (name, description, schema, handler) => ({ name, description, schema, handler }) };
const run = { tenant: "owner", receipts: [] }; let allowed = { ok: true };
const server = buildMizanServer({ ...fakeSdk, svc, run, zod: null, access: () => allowed });
check("MZ exposes exactly the six named tools and nothing else", server.name === "mizan" && server.tools.map((t) => t.name).sort().join() === [...MZ_TOOLS].sort().join() && MZ_TOOLS.length === 6);
check("every MZ tool carries an explicit JSON schema", server.tools.every((t) => t.schema && t.schema.type === "object"));
check("mizanCanUse allows only mcp__mizan__* and refuses Bash, Write, Edit, Read, Glob, Grep, WebFetch, the Karsa dispatch tool and unknown names", [...MZ_ALLOWED].every(mizanCanUse) && ["Bash", "Write", "Edit", "Read", "Glob", "Grep", "WebSearch", "WebFetch", "mcp__karsa__dispatch_agents", "mcp__mizan__run_shell", "NotebookEdit", ""].every((t) => !mizanCanUse(t)));
const called = await server.tools.find((t) => t.name === "solve_production").handler({ problem: feasible });
const calledBody = JSON.parse(called.content[0].text);
check("a tool call returns the receipt and records it in the run", calledBody.response.status === "OPTIMAL" && run.receipts.some((r) => r.receipt_id === calledBody.receipt_id && r.status === "OPTIMAL") && called.isError === false);
allowed = { ok: false, why: "MIZAN is denied while the access gate is off" };
const denied = await server.tools.find((t) => t.name === "solve_production").handler({ problem: feasible });
check("when access is denied (no-gate, flag off, partner) the tool refuses and computes nothing", denied.isError === true && JSON.parse(denied.content[0].text).denied === true);
check("access policy: off -> 404; no-gate -> 403; partner -> 403; /api/public -> 403; owner -> ok", mizanAccess({ enabled: false }).status === 404 && mizanAccess({ enabled: true, noGate: true }).status === 403 && mizanAccess({ enabled: true, scope: "partner" }).status === 403 && mizanAccess({ enabled: true, url: "/api/public/plan" }).status === 403 && mizanAccess({ enabled: true, scope: "owner" }).ok === true);
check("feature flags default OFF and need MIZAN_ENABLED for the others", JSON.stringify(flags({})) === JSON.stringify({ enabled: false, solver: false, stageVisible: false }) && flags({ MIZAN_SOLVER_ENABLED: "1", MIZAN_STAGE_VISIBLE: "1" }).solver === false && flags({ MIZAN_ENABLED: "1", MIZAN_SOLVER_ENABLED: "1" }).solver === true);
const none = { receipts: [] }, optOnly = { receipts: [{ receipt_id: "x", status: "OPTIMAL" }] };
check("claim guard: 'OPTIMAL' with no receipt is flagged; with an OPTIMAL receipt it passes; INFEASIBLE with only an OPTIMAL receipt is flagged", /UNVERIFIED STATUS CLAIM/.test(guardClaims("The plan is OPTIMAL at 90000.", none)) && guardClaims("The plan is OPTIMAL at 90000.", optOnly) === "The plan is OPTIMAL at 90000." && /UNVERIFIED/.test(guardClaims("It is INFEASIBLE.", optOnly)) && guardClaims("No solver was run, nothing to claim.", none) === "No solver was run, nothing to claim.");

// ============ 9. roster, contract, aliases, Karsa dispatch ============
const roster = JSON.parse(readFileSync(path.join(HERE, "roster.json"), "utf8"));
const mz = roster.agents.find((x) => x.code === "MZ");
// 4 Dec 2026: roster.json "agents" (line 28) holds 34 entries: the 19 house agents (GD line 30 .. BI line 292), MZ at index 19 (line 305),
// then the 13 UNMADE crew roles (DI line 316 .. LG) and PP (line 628). Hamza (HM) is "master" (line 647), outside the list. MIZAN off = 33.
const ROSTER_TOTAL = 34, ROSTER_BEFORE_MZ = 19;
check("roster: MZ / Mizan / 20-Mizan.txt with the specified role; 34 agents in roster.json, the 19 before MZ untouched and in place", mz && mz.name === "Mizan" && mz.file === "20-Mizan.txt" && mz.role === "Deterministic decision intelligence, creative feasibility and spatial environment optimization" && roster.agents.length === ROSTER_TOTAL && roster.agents.slice(0, ROSTER_BEFORE_MZ).every((x) => x.code !== "MZ") && roster.agents[ROSTER_BEFORE_MZ].code === "MZ" && roster.agents.filter((x) => x.code === "MZ").length === 1, roster.agents.length);
const packC = "/home/claude/mizan/pack/contracts/20-Mizan.txt", mine = path.join(HERE, "contracts/20-Mizan.txt");
check("contract: 20-Mizan.txt is the pack contract verbatim", !existsSync(packC) || createHash("sha256").update(readFileSync(packC)).digest("hex") === createHash("sha256").update(readFileSync(mine)).digest("hex"));
check("all 20 contract files exist", roster.agents.every((x) => existsSync(path.join(HERE, "contracts", x.file))));
check("aliases: @Mizan, @Solver, MZ, mizan, solver all resolve to MZ; nobody else gains an alias", ["@Mizan", "@Solver", "MZ", "mizan", "Solver", "ميزان"].every((q) => resolveAgentKey(q) === "MZ") && ["karsa", "KR", "bilal", "wasla", "", null, "@banna"].every((q) => resolveAgentKey(q) === null));
const jobsFor = (...ags) => ({ jobs: ags.map((x) => ({ agent: x, task: "do the " + x + " part" })) });
for (const alias of ["MZ", "@Mizan", "@Solver", "mizan", "Solver"]) { const pl = planDispatch(roster, jobsFor("BL", alias)); check(`Karsa dispatch: "${alias}" resolves to MZ and Grandy is appended last`, !pl.error && pl.agents.join() === "BL,MZ,GD", pl.error || pl.agents.join()); }
const dd = planDispatch(roster, jobsFor("MZ", "@Solver", "Mizan", "BL"));
check("Karsa dispatch: MZ named three ways is dispatched exactly once (the rest reported as duplicates)", dd.agents.join() === "MZ,BL,GD" && dd.skipped.filter((s) => s.agent === "MZ").length === 2);
check("dispatch policy: MZ is not in NEVER_DISPATCHED; KR, DR, GD still are", !NEVER_DISPATCHED.has("MZ") && ["KR", "DR", "GD"].every((c) => NEVER_DISPATCHED.has(c)));
check("dispatch: the contract step carries done criteria and locked elements for MZ's job", /Done criteria/.test(dd.assign[0]) && /Locked elements/.test(dd.assign[0]));
const brainSrc = readFileSync(path.join(HERE, "brain.mjs"), "utf8");
check("brain: NO_PLAN excludes KR, DR, GD and HM (Hamza is the master, never a planned worker)", /const NO_PLAN = new Set\(\["KR", "DR", "GD", "HM"\]\)/.test(brainSrc));
check("brain: MZ has no file-tool fallback and no web tools (source-level guard)", /const fileTools = agent\.code === "MZ" \? \[\]/.test(brainSrc) && /const tools = isMZ \? \[\]/.test(brainSrc) && /const web = !isMZ && WEB_AGENTS/.test(brainSrc) && !/WEB_AGENTS = new Set\([^)]*"MZ"/.test(brainSrc));
check("brain: MZ's canUseTool branch runs first and denies everything but its own tools", brainSrc.indexOf("if (isMZ) {   // MZ: exactly the six solver tools") > 0 && brainSrc.indexOf("if (isMZ) {   // MZ: exactly") < brainSrc.indexOf("const c = checkTool(toolName, input, WORK_ROOT"));
check("brain: the roster drops MZ unless MIZAN_ENABLED=1 and the public roster never lists it", /if \(!mizanFlags\(\)\.enabled\) roster\.agents = roster\.agents\.filter/.test(brainSrc) && /roster\.agents\.filter\(\(a\) => a\.code !== "MZ"\)\.map\(\(a\) => \(\{ code: a\.code, name: a\.name, aka:/.test(brainSrc));
check("no credential-like strings in MIZAN source files", readdirSync(path.join(HERE, "mizan")).filter((f) => /\.(mjs|py)$/.test(f)).every((f) => !/(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})/.test(readFileSync(path.join(HERE, "mizan", f), "utf8"))));

// ============ 4 Dec 2026: per-environment module switch (mizan-switch.json), defaults OFF ============
{ const { moduleMode, switchTable, MZ_MODULES, readSwitch } = await import("./mizan/core.mjs");
  const SW = path.join(HERE, "mizan-switch.json"), t = readSwitch({ HAMZA_MIZAN_SWITCH_FILE: SW });
  const envIds = t ? Object.keys(t.environments) : [];
  check("switch: mizan-switch.json lists the 7 contract modules and every environment is shadow on every module", !!t && JSON.stringify(t.modules) === JSON.stringify(MZ_MODULES) && MZ_MODULES.length === 7 && envIds.length > 0 && envIds.every((e) => MZ_MODULES.every((m) => t.environments[e].modules[m] === "shadow")), envIds.join(","));
  const wj = JSON.parse(readFileSync(path.join(HERE, "world.json"), "utf8"));
  check("switch: every live world.json environment has a row", (wj.environments || []).every((e) => envIds.includes(e.id)));
  const ON1 = { MIZAN_ENABLED: "1", HAMZA_MIZAN_SWITCH_FILE: SW };
  check("switch: MIZAN off -> every module off even with the file present", envIds.every((e) => MZ_MODULES.every((m) => moduleMode(e, m, { HAMZA_MIZAN_SWITCH_FILE: SW }) === "off")));
  check("switch: MIZAN on -> unmade MZ-FEAS is shadow from the file", moduleMode("unmade", "MZ-FEAS", ON1) === "shadow");
  check("switch: file absent -> off (defaults unchanged)", moduleMode("unmade", "MZ-FEAS", { MIZAN_ENABLED: "1", HAMZA_MIZAN_SWITCH_FILE: path.join(TMP, "no-such-switch.json") }) === "off");
  check("switch: unknown environment or module -> off", moduleMode("no-such-env", "MZ-FEAS", ON1) === "off" && moduleMode("unmade", "MZ-NOPE", ON1) === "off");
  check("switch: env var wins (MZ_BUDGET=off, MZ_FEAS_UNMADE=enforce)", moduleMode("unmade", "MZ-BUDGET", { ...ON1, MZ_BUDGET: "off" }) === "off" && moduleMode("unmade", "MZ-FEAS", { ...ON1, MZ_FEAS_UNMADE: "enforce" }) === "enforce" && moduleMode("elbatron-talent", "MZ-FEAS", { ...ON1, MZ_FEAS_UNMADE: "enforce" }) === "shadow");
  check("switch: nothing in the committed file is enforce", envIds.every((e) => Object.values(t.environments[e].modules).every((v) => v !== "enforce")));
  check("switch: switchTable reports all off when MIZAN is off", Object.values(switchTable({ HAMZA_MIZAN_SWITCH_FILE: SW })).every((r) => Object.values(r).every((v) => v === "off"))); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
