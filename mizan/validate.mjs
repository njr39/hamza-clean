// MIZAN validation: JSON Schema (Draft-07, Ajv) then semantic checks. Runs in the host BEFORE any compute; the worker repeats it.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Ajv from "ajv";
import { hashOf } from "./core.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (n) => JSON.parse(readFileSync(join(HERE, "schemas", n), "utf8"));
const ajv = new Ajv({ allErrors: true, strict: false });
export const SCHEMAS = { request: load("HamzaSolverRequest.v1.schema.json"), response: load("HamzaSolverResponse.v1.schema.json"), environment: load("HamzaEnvironmentProblem.v1.schema.json") };
const V = { request: ajv.compile(SCHEMAS.request), response: ajv.compile(SCHEMAS.response), environment: ajv.compile(SCHEMAS.environment) };
const errs = (v) => (v.errors || []).slice(0, 25).map((e) => `${e.instancePath || "/"} ${e.message}${e.params && e.params.additionalProperty ? " (" + e.params.additionalProperty + ")" : ""}`);
export const validateResponse = (r) => { const ok = V.response(r); return { ok, errors: ok ? [] : errs(V.response) }; };

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
export const SAFE = Number.MAX_SAFE_INTEGER;

// Offset (minutes east of UTC) that a named IANA zone has at an instant. null when the zone is unknown.
export function zoneOffsetMinutes(tz, ms) {
  try {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
  } catch { return null; }
}
const isoOffsetMinutes = (iso) => { const m = /(Z|([+-])(\d{2}):(\d{2}))$/.exec(iso); if (!m) return null; return m[1] === "Z" ? 0 : (m[2] === "-" ? -1 : 1) * (+m[3] * 60 + +m[4]); };

function dupes(list) { const seen = new Set(), d = new Set(); for (const x of list) { if (seen.has(x)) d.add(x); seen.add(x); } return [...d]; }

// Classification of the input's own provenance. Order matters: CONFLICT beats MISSING beats the rest.
export function classify(req) {
  const items = [...req.resources.map((r) => ["resource " + r.resource_id, r.verification_state]), ...req.tasks.map((t) => ["task " + t.task_id, t.verification_state])];
  const bad = (st) => items.filter(([, s]) => s === st).map(([n]) => n);
  const conflict = bad("CONFLICT"), missing = bad("MISSING");
  if (conflict.length) return { status: "UNVERIFIED_CONFLICT", source_state: "CONFLICT", why: "Inputs marked CONFLICT: " + conflict.join(", ") };
  if (missing.length) return { status: "INPUT_INCOMPLETE", source_state: "PROVISIONAL", why: "Inputs marked MISSING: " + missing.join(", ") };
  const cls = req.data_classification;
  if (cls === "REAL_VERIFIED") {
    const weak = items.filter(([, s]) => s !== "VERIFIED").map(([n, s]) => `${n}=${s}`);
    if (weak.length) return { status: "INPUT_INCOMPLETE", source_state: "PROVISIONAL", why: "REAL_VERIFIED needs every resource and task VERIFIED; not verified: " + weak.join(", ") };
    return { status: null, source_state: "VERIFIED" };
  }
  if (cls === "SYNTHETIC") {
    const real = items.filter(([, s]) => s !== "SYNTHETIC").map(([n, s]) => `${n}=${s}`);
    if (real.length) return { status: "UNVERIFIED_CONFLICT", source_state: "CONFLICT", why: "SYNTHETIC problem mixes non-synthetic provenance: " + real.join(", ") };
    return { status: null, source_state: "SYNTHETIC" };
  }
  return { status: null, source_state: "PROVISIONAL" };
}

// Returns { ok, status, errors[], warnings[], problem_hash }. status is null when the input may go to the solver.
export function validateProblem(req, opts = {}) {
  const out = { ok: false, status: "MODEL_INVALID", errors: [], warnings: [], problem_hash: null, source_state: "PROVISIONAL" };
  let hash = null; try { hash = hashOf(req); } catch { /* non-canonical input */ }
  out.problem_hash = hash;
  if (req == null || typeof req !== "object" || Array.isArray(req)) { out.errors.push("request must be a JSON object"); return out; }
  if (!V.request(req)) {
    const e = errs(V.request);
    out.errors.push(...e);
    // a missing required field is an incomplete brief, anything else is a malformed model
    out.status = (V.request.errors || []).every((x) => x.keyword === "required") ? "INPUT_INCOMPLETE" : "MODEL_INVALID";
    return out;
  }
  const E = out.errors, W = out.warnings;
  const rid = req.resources.map((r) => r.resource_id), tid = req.tasks.map((t) => t.task_id);
  for (const d of dupes(rid)) E.push(`duplicate resource_id: ${d}`);
  for (const d of dupes(tid)) E.push(`duplicate task_id: ${d}`);
  const R = new Map(req.resources.map((r) => [r.resource_id, r])), T = new Map(req.tasks.map((t) => [t.task_id, t]));
  const H = req.horizon, tot = H.total_slots;
  if (!ISO.test(H.start_iso)) E.push("horizon.start_iso must be a full ISO-8601 timestamp with an explicit offset");
  else {
    const ms = Date.parse(H.start_iso);
    const zo = zoneOffsetMinutes(H.timezone, ms);
    if (zo == null) E.push(`unknown timezone: ${H.timezone}`);
    else {
      const io = isoOffsetMinutes(H.start_iso);
      if (io !== zo) E.push(`start_iso offset (${H.start_iso.slice(-6)}) does not match ${H.timezone} at that instant (${zo >= 0 ? "+" : "-"}${String(Math.floor(Math.abs(zo) / 60)).padStart(2, "0")}:${String(Math.abs(zo) % 60).padStart(2, "0")})`);
      const endZo = zoneOffsetMinutes(H.timezone, ms + tot * H.slot_minutes * 60000);
      if (endZo !== zo) E.push(`the horizon crosses a daylight-saving change in ${H.timezone}; split it into two problems (not supported in v0.1)`);
    }
  }
  for (const r of req.resources) {
    if ((r.available_slots || []).some((s) => s >= tot)) E.push(`resource ${r.resource_id}: available slot beyond total_slots`);
    for (const k of ["rate_per_slot_minor", "fixed_cost_minor"]) if (r[k] != null && r[k] > SAFE / (tot + 1) / 1000) E.push(`resource ${r.resource_id}: ${k} too large for safe integer arithmetic`);
  }
  for (const t of req.tasks) {
    const need = t.required_resources || [];
    for (const d of dupes(need)) E.push(`task ${t.task_id}: duplicate required resource ${d}`);
    for (const x of need) if (!R.has(x)) E.push(`task ${t.task_id}: unknown resource ${x}`);
    const grpIds = [];
    for (const g of t.eligible_resource_sets || []) {
      for (const x of g.resource_ids) { if (!R.has(x)) E.push(`task ${t.task_id}: unknown resource ${x} in eligible set`); if (need.includes(x)) E.push(`task ${t.task_id}: ${x} is both required and in an eligible set`); grpIds.push(x); }
      if (g.min_count > g.resource_ids.length) E.push(`task ${t.task_id}: eligible set needs ${g.min_count} of ${g.resource_ids.length}`);
    }
    for (const d of dupes(grpIds)) E.push(`task ${t.task_id}: resource ${d} appears in more than one eligible set`);
    if (!need.length && !(t.eligible_resource_sets || []).length) W.push(`task ${t.task_id} uses no resource (time only)`);
    for (const p of t.predecessors || []) { if (!T.has(p)) E.push(`orphan task reference: ${t.task_id} has unknown predecessor ${p}`); if (p === t.task_id) E.push(`task ${t.task_id} lists itself as predecessor`); }
    if (t.mandatory === false) E.push(`task ${t.task_id}: optional deliverables (mandatory=false) are not supported in v0.1; model them as separate scenarios`);
    if (t.duration_slots > tot) E.push(`task ${t.task_id}: duration longer than the horizon`);
    if (t.earliest_start_slot != null && t.latest_end_slot != null && t.latest_end_slot < t.earliest_start_slot + t.duration_slots) W.push(`task ${t.task_id}: time window is too tight for its duration (the solver will report the conflict)`);
  }
  // cycle check (Kahn)
  if (!E.length) {
    const indeg = new Map(tid.map((x) => [x, 0])), kids = new Map(tid.map((x) => [x, []]));
    for (const t of req.tasks) for (const p of t.predecessors || []) { indeg.set(t.task_id, indeg.get(t.task_id) + 1); kids.get(p).push(t.task_id); }
    const q = [...indeg].filter(([, n]) => n === 0).map(([k]) => k); let seen = 0;
    while (q.length) { const x = q.shift(); seen++; for (const k of kids.get(x)) { indeg.set(k, indeg.get(k) - 1); if (indeg.get(k) === 0) q.push(k); } }
    if (seen !== tid.length) E.push("cyclic dependency among tasks: " + [...indeg].filter(([, n]) => n > 0).map(([k]) => k).join(", "));
  }
  const c = req.constraints;
  if (c.hard_deadline_slot > tot) W.push("hard_deadline_slot is beyond total_slots; the horizon is the effective limit");
  if (req.objectives.mode === "MAX_MARGIN" && c.revenue_minor == null) { E.push("MAX_MARGIN needs constraints.revenue_minor"); out.status = "INPUT_INCOMPLETE"; }
  if (c.min_gross_margin_bps != null && c.revenue_minor == null) { E.push("min_gross_margin_bps needs a revenue_minor input"); out.status = "INPUT_INCOMPLETE"; }
  if (req.objectives.mode === "BALANCED" && req.objectives.weights_bps) {
    const w = req.objectives.weights_bps; if ((w.cost || 0) + (w.makespan || 0) + (w.changeovers || 0) === 0) E.push("BALANCED weights are all zero");
  }
  if (E.length) { if (out.status !== "INPUT_INCOMPLETE") out.status = "MODEL_INVALID"; return out; }
  const cl = classify(req);
  out.source_state = cl.source_state;
  if (cl.status) { out.status = cl.status; E.push(cl.why); return out; }
  if (opts.kbSnapshotHash && opts.kbSnapshotHash !== req.kb_snapshot_hash) { out.status = "UNVERIFIED_CONFLICT"; E.push("kb_snapshot_hash does not match the registered knowledge-base snapshot (stale or foreign)"); return out; }
  if (!opts.kbSnapshotHash) W.push("kb_snapshot_hash was not cross-checked: no snapshot registry is configured");
  if (req.data_classification === "SYNTHETIC") W.push("SYNTHETIC data: never represent this as real rates, suppliers or client work");
  out.ok = true; out.status = null;
  return out;
}

// ---------- environment problem ----------
export function validateEnvironment(env, opts = {}) {
  const out = { ok: false, status: "MODEL_INVALID", errors: [], warnings: [], problem_hash: null, source_state: env && env.label === "SYNTHETIC" ? "SYNTHETIC" : "PROVISIONAL" };
  try { out.problem_hash = hashOf(env); } catch {}
  if (env == null || typeof env !== "object") { out.errors.push("environment problem must be a JSON object"); return out; }
  if (!V.environment(env)) { out.errors.push(...errs(V.environment)); out.status = (V.environment.errors || []).every((x) => x.keyword === "required") ? "INPUT_INCOMPLETE" : "MODEL_INVALID"; return out; }
  const E = out.errors, W = out.warnings;
  const ids = env.stations.map((s) => s.station_id);
  for (const d of dupes(ids)) E.push(`duplicate station_id: ${d}`);
  const S = new Map(env.stations.map((s) => [s.station_id, s]));
  if (!S.has(env.entry_station_id)) E.push(`entry_station_id ${env.entry_station_id} is not a station`);
  if (env.stations.length > env.device_budget.max_stations) E.push(`${env.stations.length} stations exceed the device budget of ${env.device_budget.max_stations}`);
  for (const cn of env.connections) { for (const k of ["from", "to"]) if (!S.has(cn[k])) E.push(`connection references unknown station ${cn[k]}`); if (cn.from === cn.to) E.push(`self link on ${cn.from}`); }
  const stepOwner = new Map();
  for (const s of env.stations) for (const st of s.sop_step_ids) { if (stepOwner.has(st) && stepOwner.get(st) !== s.station_id) W.push(`SOP step ${st} is covered by both ${stepOwner.get(st)} and ${s.station_id}`); stepOwner.set(st, s.station_id); }
  const refs = env.stations.flatMap((s) => (s.asset_refs || []).map((r) => [s.station_id, r]));
  if (refs.length) {
    const cat = opts.assetCatalog;
    if (!cat) { out.status = "INPUT_INCOMPLETE"; E.push("asset_refs are present but no asset catalog was supplied to check them against"); }
    else {
      if (hashOf(cat.assets || []) !== env.asset_catalog_hash.toLowerCase()) { out.status = "UNVERIFIED_CONFLICT"; E.push("asset_catalog_hash does not match the supplied catalog (stale catalog)"); }
      else for (const [s, r] of refs) if (!(cat.assets || []).includes(r)) E.push(`station ${s}: unknown asset reference ${r}`);
    }
    if (E.length) { if (out.status === "MODEL_INVALID" || out.status === null) out.status = E.some((e) => /unknown asset/.test(e)) ? "MODEL_INVALID" : out.status; return out; }
  }
  if (!E.length) {
    // required links form a DAG, and the entry reaches every mandatory station along them
    const adj = new Map(ids.map((x) => [x, []])); for (const cn of env.connections) if (cn.required !== false) adj.get(cn.from).push(cn.to);
    const color = new Map(); let cyc = false;
    const dfs = (u) => { color.set(u, 1); for (const v of adj.get(u)) { if (color.get(v) === 1) cyc = true; else if (!color.has(v)) dfs(v); } color.set(u, 2); };
    for (const u of ids) if (!color.has(u)) dfs(u);
    if (cyc) E.push("required links contain a cycle where an ordered journey was intended");
    const seen = new Set([env.entry_station_id]), q = [env.entry_station_id];
    while (q.length) { const u = q.shift(); for (const v of adj.get(u) || []) if (!seen.has(v)) { seen.add(v); q.push(v); } }
    for (const s of env.stations) if (s.mandatory && !seen.has(s.station_id)) E.push(`mandatory station ${s.station_id} is not reachable from the entry along required links`);
  }
  if (E.length) { if (out.status !== "INPUT_INCOMPLETE" && out.status !== "UNVERIFIED_CONFLICT") out.status = "MODEL_INVALID"; return out; }
  if (env.label === "SYNTHETIC") W.push("SYNTHETIC layout fixture: this does not prove that the named world exists in HAMZA");
  out.ok = true; out.status = null; return out;
}
