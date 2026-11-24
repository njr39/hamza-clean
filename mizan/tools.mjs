// MIZAN's only tools: six named, schema-bound, in-process operations. MZ gets no Bash, Write, Edit, file, web or process tool, and the
// library-file fallback in brain.think() cannot widen this list (see MZ_ALLOWED / mizanCanUse).
import { mizanAccess } from "./core.mjs";

export const MZ_SERVER = "mizan";
export const MZ_TOOLS = ["validate_problem", "solve_production", "compare_scenarios", "plan_environment", "explain_conflict", "record_variance"];
export const MZ_ALLOWED = new Set(MZ_TOOLS.map((n) => `mcp__${MZ_SERVER}__${n}`));
// canUseTool decision for the MZ agent: only its own tools, nothing else, whatever else the runtime offers.
export const mizanCanUse = (toolName) => MZ_ALLOWED.has(toolName);

const OBJ = (desc) => ({ type: "object", description: desc });
const JSON_SCHEMAS = {
  validate_problem: { type: "object", required: ["problem"], properties: { problem: OBJ("a HamzaSolverRequest.v1 object") } },
  solve_production: { type: "object", required: ["problem"], properties: { problem: OBJ("a HamzaSolverRequest.v1 object") } },
  compare_scenarios: { type: "object", properties: { baseline: OBJ("HamzaSolverRequest.v1 baseline"), delta: OBJ("constraints / objective_mode / resource_unavailable / task_overrides / solver_limits"), change_reason: { type: "string" }, scenarios: { type: "array", items: { type: "object" }, description: "2 to 6 complete problems to compare" } } },
  plan_environment: { type: "object", required: ["problem"], properties: { problem: OBJ("a HamzaEnvironmentProblem.v1 object"), asset_catalog: OBJ("optional {assets:[...]} that asset_refs are checked against") } },
  explain_conflict: { type: "object", properties: { receipt_id: { type: "string" }, problem_hash: { type: "string" } } },
  record_variance: { type: "object", required: ["receipt_id", "actuals", "verified_by", "source_ref"], properties: { receipt_id: { type: "string" }, actuals: { type: "array", items: { type: "object" } }, verified_by: { type: "string" }, source_ref: { type: "string" } } },
};
const DESC = {
  validate_problem: "Validate a HamzaSolverRequest.v1 (schema, references, cycles, provenance, timezone). Computes nothing. Returns status, errors and the problem hash.",
  solve_production: "Solve a validated production/scheduling problem with OR-Tools CP-SAT. Returns a schema-checked HamzaSolverResponse.v1 and a receipt id. Never invents a solution.",
  compare_scenarios: "Solve a baseline and a delta candidate (or 2-6 separate scenarios) and return before/after differences and the Pareto front. Nothing is committed.",
  plan_environment: "Plan a candidate spatial layout (stations, links, camera stops) for a HamzaEnvironmentProblem.v1. Returns candidate layouts and a build hand-off; it changes no world.",
  explain_conflict: "Explain an INFEASIBLE result from its receipt: the conflict set and any proven relaxation. Reads a stored result only.",
  record_variance: "Record verified planned-versus-actual differences against a solved receipt. Evidence only; never used to train estimates.",
};

// run = { tenant, receipts: [] } is one MZ run. Everything a tool returns carries a receipt id; the run remembers the statuses it saw.
export function mizanToolDefs({ svc, run, zod, access }) {
  const z = zod;
  const ZS = z ? {
    validate_problem: { problem: z.record(z.any()) }, solve_production: { problem: z.record(z.any()) },
    compare_scenarios: { baseline: z.record(z.any()).optional(), delta: z.record(z.any()).optional(), change_reason: z.string().optional(), scenarios: z.array(z.record(z.any())).optional() },
    plan_environment: { problem: z.record(z.any()), asset_catalog: z.record(z.any()).optional() },
    explain_conflict: { receipt_id: z.string().optional(), problem_hash: z.string().optional() },
    record_variance: { receipt_id: z.string(), actuals: z.array(z.record(z.any())), verified_by: z.string(), source_ref: z.string() },
  } : null;
  const note = (res) => {
    for (const r of [res, ...(res?.layouts || [])]) { if (r?.receipt_id) run.receipts.push({ receipt_id: r.receipt_id, status: r.response?.status || r.status || null }); }
    for (const k of ["baseline", "candidate"]) if (res?.[k]?.receipt_id) run.receipts.push({ receipt_id: res[k].receipt_id, status: res[k].response?.status });
    for (const s of res?.scenarios || []) if (s.receipt_id) run.receipts.push({ receipt_id: s.receipt_id, status: s.status });
  };
  const gate = () => { const a = access(); return a.ok ? null : { error: `denied: ${a.why}`, denied: true }; };
  const calls = {
    validate_problem: (a) => svc.validate(a.problem, { tenant: run.tenant }),
    solve_production: (a) => svc.solveProduction(a.problem, { tenant: run.tenant }),
    compare_scenarios: (a) => svc.compareScenarios(a, { tenant: run.tenant }),
    plan_environment: (a) => svc.planEnvironment(a.problem, { tenant: run.tenant, assetCatalog: a.asset_catalog || null }),
    explain_conflict: (a) => svc.explainConflict(a, { tenant: run.tenant }),
    record_variance: (a) => svc.recordVariance(a, { tenant: run.tenant }),
  };
  return MZ_TOOLS.map((n) => ({ name: n, description: DESC[n], schema: ZS ? ZS[n] : JSON_SCHEMAS[n], handler: async (args) => {
    const denied = gate();
    let out; try { out = denied || await calls[n](args || {}); } catch (e) { out = { error: "tool failed: " + String(e && e.message || e).slice(0, 300) }; }
    note(out);
    return { content: [{ type: "text", text: JSON.stringify(out) }], isError: !!out.error };
  } }));
}
export function buildMizanServer({ createSdkMcpServer, sdkTool, svc, run, zod, access }) {
  return createSdkMcpServer({ name: MZ_SERVER, version: "1.0.0", tools: mizanToolDefs({ svc, run, zod, access }).map((d) => sdkTool(d.name, d.description, d.schema, d.handler)) });
}

// An answer may only claim a solver status that a receipt in this run actually carries.
export function guardClaims(text, run) {
  const have = new Set((run.receipts || []).map((r) => r.status).filter(Boolean));
  const said = [...new Set(String(text || "").match(/\b(OPTIMAL|INFEASIBLE|FEASIBLE)\b/g) || [])];
  const unbacked = said.filter((s) => !have.has(s) && !(s === "FEASIBLE" && have.has("OPTIMAL")));
  if (!unbacked.length) return text;
  return `UNVERIFIED STATUS CLAIM: this answer says ${unbacked.join(", ")} but no MIZAN solver receipt from this run carries that status (receipts this run: ${have.size ? [...have].join(", ") : "none"}). Treat the claim as not computed.\n\n${text}`;
}
