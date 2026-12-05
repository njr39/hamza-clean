// 4 Dec 2026 (build run, Karsa/Hamza PMO): solve the synthetic MIZAN fixtures through the real OR-Tools solver and keep the receipts.
// Run from the repo root: node scripts/mizan-solve-fixtures.mjs   Needs .mizan-venv (ortools + jsonschema) and MIZAN on for this process
// (.hamza-mizan with "enabled solver", or MIZAN_ENABLED=1 MIZAN_SOLVER_ENABLED=1). Synthetic data only; no brain, no network, no spend.
// Writes tests-mizan/receipts/<receipt_id>.json and tests-mizan/receipts/RECEIPTS.md. Status words are the solver's own; Mizan never approves.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path"; import { fileURLToPath } from "node:url";
import { createSolverService } from "../mizan/solver.mjs";
import { flags, moduleMode } from "../mizan/core.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);
const OUT = path.join(ROOT, "tests-mizan", "receipts"); mkdirSync(OUT, { recursive: true });
const fx = (n) => JSON.parse(readFileSync(path.join(ROOT, "tests-mizan", "fixtures", n + ".json"), "utf8"));
const f = flags();
if (!f.enabled || !f.solver) { console.error("MIZAN is off for this process (flags " + JSON.stringify(f) + "). Nothing solved."); process.exit(2); }
const svc = createSolverService({ receiptDir: OUT });
const ver = await svc.probe();
console.log("engine:", JSON.stringify(ver));
const line = (r, module, env) => { const st = r.response.status, mode = moduleMode(env, module);
  return `- ${r.response.problem_id} (${module}, ${env}, switch ${mode}${mode === "shadow" ? ": SHADOW, not a reason to proceed" : ""}): Mizan: ${st} (${r.receipt_id})` +
    (r.response.metrics && env !== "make-in-egypt" && module === "MZ-FEAS" && r.response.metrics.makespan_slots ? ` · makespan ${r.response.metrics.makespan_slots} slots` : "") + ` · recheck ${r.response.verification.recheck_result} · source ${r.response.verification.source_state}`; };
const rows = [];
for (const n of ["unmade_synthetic_feasible", "unmade_synthetic_infeasible"]) { const p = fx(n); const r = await svc.solveProduction(p); rows.push(line(r, "MZ-FEAS", p.world_id));
  if (r.response.status === "INFEASIBLE") for (const c of r.response.conflicts || []) rows.push(`  - conflict ${c.constraint_id}: ${c.reason}`); }
const env = fx("make_in_egypt_synthetic_layout"), pe = await svc.planEnvironment(env);
for (const r of pe.layouts || []) rows.push(line(r, "MZ-FEAS", env.world_id) + " · candidate layout, needs visual QA");
const md = [`# MIZAN receipts: synthetic fixtures (build 4 Dec 2026)`, ``, `Engine: ortools ${ver.ortools || "n/a"}, python ${ver.python || "n/a"}. Data: SYNTHETIC fixtures in tests-mizan/fixtures. Nothing here is approved: feasibility is not approval; only 39 approves.`, ``, ...rows, ``].join("\n");
writeFileSync(path.join(OUT, "RECEIPTS.md"), md);
console.log(md);
