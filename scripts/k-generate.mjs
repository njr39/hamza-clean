// 2 Dec 2026 (39: "fix it yourself"): Batch K, Shark Tank Route 1. Run once on the Mac: node scripts/k-generate.mjs
// 1) re-locks the corrected render plan (Soul v2, 720p, 16:9) at the Spend Gate, cap 1 USD (about 20 Higgsfield credits, inside 39's 10% cap of 150)
// 2) one draft of S01-A through the same gated tool El Generator uses  3) records 39's Go  4) generates the other 10 shots
// 5) department images + film assembly (the film waits for PO's cut-list.json). Every gate in higgsfield.mjs still applies.
import path from "node:path";
import { hfSnapshotPlan, hfGenerate, hfRecordGo, hfRunRemaining, hfRunDir } from "../higgsfield.mjs";
import { assembleFilm, deptImages } from "../assemble.mjs";
const chainId = "CH-1796017155161", workRoot = path.resolve("workspace"), receipts = path.resolve("receipts");
const dirs = { chainId, workRoot, receipts, env: "UNMADE", notify: (e) => console.log(`  [${e.type}] ${e.rel || ""}${e.why ? " " + e.why : ""}`) };
const lock = hfSnapshotPlan({ chainId, workRoot, receipts, cap: 1 });
console.log("1 lock:", lock.ok ? `locked, ${lock.shots} shots, cap $${lock.cap}` : "FAILED: " + lock.why); if (!lock.ok) process.exit(1);
const d = await hfGenerate({ shot_id: "S01-A" }, dirs);
console.log("2 draft S01-A:", d.line || d.status); if (!d.ok) process.exit(1);
const go = hfRecordGo(dirs); console.log("3 go:", go.ok ? "recorded" : go.why); if (!go.ok) process.exit(1);
const rest = await hfRunRemaining(dirs);
console.log("4 shots:", rest.ok ? `${rest.done.length} generated` : `stopped at ${rest.failed}: ${rest.why} (${rest.done.length} done)`);
const rd = hfRunDir(workRoot, chainId), di = deptImages({ chainId, runDir: rd }), fc = assembleFilm({ chainId, runDir: rd });
console.log("5 department images:", di.departments.length, "| film:", fc.status, fc.why || "");
console.log("Files: workspace/generations/" + chainId + "/");
