// Contract v2 (25 Nov 2026, approved by 39, private preview): binds GLOBAL UI AND SCENE CONTRACT v2 and the Consolidated
// Fix and Spatial Rebuild Instructions V2 into the contracts of Karsa, Wasla, Banna, Bilal, Mizan and Grandy. v2 supersedes v1.
// Safe to run twice. Each changed contract is copied first to _backup-contracts-v2/. Run: node scripts/apply-contract-v2.mjs [--dry]
import { readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import path from "node:path";
const DRY = process.argv.includes("--dry"), DIR = "contracts", BAK = "_backup-contracts-v2";
const MARK = "GLOBAL UI AND SCENE CONTRACT v2 - BINDING";
const ROLE = {
  KR: "Karsa: you route tasks and keep environment links. Before you route any stage, tour or world task, read the live stage (stage_state) for the world name, step IDs, owners and status. You cannot approve builds or change visual tokens.",
  WS: "Wasla: you own UI architecture, spatial UX and contract compliance. Flat 2D overlays are rejected: panels, cards, chat boxes and buttons are depth slabs that open from their 3D owner with a tether, tilt with the camera, and press in on Z. You cannot skip Grandy's audit or 39's sign-off.",
  BN: "Banna: you build shaders, scenes, spatial components and gesture code, strictly to Mizan's layout and this contract. Every world gets image-based light, v3 materials (roughness 0.28 to 0.42, metalness 0.05 to 0.15), selective bloom at 0.30 or less with threshold 0.88 or more, no full-screen depth of field, custom shaders and an eased camera rig.",
  BL: "Bilal: you research libraries, licences, benchmarks and references. Nothing unverified enters the runtime: licence, exact version, r128 test and a window globals diff, logged in vendor/LIBRARIES.txt. References stay as links.",
  MZ: "Mizan: you solve responsive and spatial layout at 390x844, 820x1180 and 1440x900. Your layout sign-off comes before any world is retuned. Keep node IDs, tethers and camera targets.",
  GD: "Grandy: you audit every deliverable against gates a to i, block anything non-compliant, and write receipts that list what passed, what failed and what was not tested.",
};
const roster = JSON.parse(readFileSync("roster.json", "utf8")).agents, byFile = Object.fromEntries(roster.map((a) => [a.file, a.code]));
let bound = 0;
for (const f of readdirSync(DIR).filter((x) => /^\d\d-.+\.txt$/.test(x)).sort()) {
  const code = byFile[f]; if (!code || !ROLE[code]) continue;
  const p = path.join(DIR, f); let s = readFileSync(p, "utf8"); if (s.includes(MARK)) continue;
  s = s.replace(/\s*$/, "\n") + `\n${MARK} (25 Nov 2026, approved by 39, private preview)\n` +
    "Read vendor/env/_templates/GLOBAL_UI_AND_SCENE_CONTRACT_v2.txt and vendor/env/_templates/CONSOLIDATED_FIX_AND_SPATIAL_REBUILD_V2.txt before any task on the stage, a world, a shader, a panel or a gesture. v2 supersedes v1 and any older line in this contract. Enforce every ruling on every task. 39 approves; no agent approves for 39.\n" + ROLE[code] + "\n";
  console.log((DRY ? "would bind " : "bound ") + f + " (" + code + ")"); bound++;
  if (!DRY) { mkdirSync(BAK, { recursive: true }); if (!existsSync(path.join(BAK, f))) copyFileSync(p, path.join(BAK, f)); writeFileSync(p, s); }
}
console.log(`${DRY ? "dry run: " : ""}${bound} contracts bound to v2. Backups in ${BAK}/.`);
