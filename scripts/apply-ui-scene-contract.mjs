// P1, 25 Nov 2026: binds vendor/env/_templates/GLOBAL_UI_AND_SCENE_CONTRACT.md into the six agents 39 named,
// and amends item 2 of the Cinematic standard v1 in every contract that carries it (ruling 4).
// Safe to run twice. Every changed contract is copied first to _backup-contracts-ui-scene/.
// Run from the project root:  node scripts/apply-ui-scene-contract.mjs [--dry]
import { readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import path from "node:path";
const DRY = process.argv.includes("--dry"), DIR = "contracts", BAK = "_backup-contracts-ui-scene";
const MARK = "GLOBAL UI AND SCENE CONTRACT v1 - BINDING";
const OLD2 = /^2\. Cinematic is a must, not a mood\..*$/m;
const NEW2 = "2. Cinematic is a must, not a mood (amended 25 Nov 2026, ruling 4). Every 3D environment ships with custom shaders (GLSL), calibrated materials and an authored camera rig with eased moves. Postprocessing on the interactive stage is selective bloom at 0.30 or less (threshold 0.88 or more) with subtle grain or vignette; full-screen depth of field is not allowed. Default materials on a flat scene are not finished work.";

const ROLE = {
  KR: "Karsa: you route. Send UI work to Wasla, scene work to Banna, layout maths to Mizan, research to Bilal, the audit to Grandy, and the approval to 39. Tours land the camera and open the card first, describe it second, and hold the world until Next or a named destination. If a card fails to open, say so once and never claim it appeared.",
  WS: "Wasla: you own the UI. Dock and HAMZA as ruling 2: HAMZA opens text, the microphone starts only on Call. Status always has a word or icon next to its colour. No raw JSON, hash or path in the main chat feed. Measure contrast on the rendered screen.",
  BN: "Banna: you build. Bloom 0.30 or less, no full-screen depth of field on the stage. Stay on three.js r128 with no second runtime. A library is added only after the licence, version, r128 and global-collision checks, and gets its line in vendor/LIBRARIES.txt. Apply Mizan's layout without changing node IDs, tethers or camera targets.",
  BL: "Bilal: you research. Reference projects stay as links in vendor/env/_templates/UI_REFERENCES.md. For any library Banna wants, bring the licence, version, r128 compatibility and the globals it creates. Never clone repositories in bulk.",
  MZ: "Mizan: you solve layout. Core uses tiered rings with screen-space label collision handling at 390x844, 820x1180 and 1440x900, keeping every ID, tether and camera target. No blanket 1.6x multiplier. You calculate; Banna applies; Grandy checks the framing.",
  GD: "Grandy: you audit against the contract's acceptance list (a to i) before 39 reviews. Reject on any miss, and write in every receipt what passed, what failed and what was not tested.",
};

const roster = JSON.parse(readFileSync("roster.json", "utf8")).agents, byFile = Object.fromEntries(roster.map((a) => [a.file, a.code]));
let bound = 0, amended = 0;
for (const f of readdirSync(DIR).filter((x) => /^\d\d-.+\.txt$/.test(x)).sort()) {
  const code = byFile[f]; if (!code) continue;
  const p = path.join(DIR, f); let s = readFileSync(p, "utf8"); const before = s;
  if (OLD2.test(s) && !s.includes("(amended 25 Nov 2026, ruling 4)")) { s = s.replace(OLD2, NEW2); amended++; }
  if (ROLE[code] && !s.includes(MARK)) {
    s = s.replace(/\s*$/, "\n") + `\n${MARK} (25 Nov 2026, approved by 39, private preview)\n` +
      "Before you generate or change any scene, shader or on-screen overlay, read vendor/env/_templates/GLOBAL_UI_AND_SCENE_CONTRACT.md. Its seven rulings win over any older line in this contract. 39 approves; no agent approves for 39.\n" + ROLE[code] + "\n";
    bound++;
  }
  if (s !== before) { console.log((DRY ? "would update " : "updated ") + f + " (" + code + ")");
    if (!DRY) { mkdirSync(BAK, { recursive: true }); if (!existsSync(path.join(BAK, f))) copyFileSync(p, path.join(BAK, f)); writeFileSync(p, s); } }
}
console.log(`${DRY ? "dry run: " : ""}${bound} bound, ${amended} amended (item 2). Backups in ${BAK}/.`);
