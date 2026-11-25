// Binds vendor/env/_templates/SPATIAL_BENCHMARK_v3.md into the scene, UI, research, layout and audit contracts (25 Nov 2026, 39).
// Safe to run twice; backups in _backup-contracts-v3/.  node scripts/apply-benchmark-v3.mjs [--dry]
import { readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import path from "node:path";
const DRY = process.argv.includes("--dry"), DIR = "contracts", BAK = "_backup-contracts-v3", MARK = "SPATIAL BENCHMARK v3 - BINDING";
const ROLE = {
  BN: "Banna: build every world to it: r128 only, dispose geometry/material/texture/render targets on teardown, at most 2 shadow-casting lights, pixel ratio capped at 2, PBR defaults roughness 0.35 / metalness 0.10 / envMapIntensity 0.85-1.15, one HDRI plus one off-axis rim light (0.4-0.8), ACES at exposure 1.0. Ribbon carousels, drawrange networks, CSS3D walls, cube/ortho cameras and render-target monitors follow the listed references, translated to r128. Nothing heavy goes on the interactive stage while it runs under 45 fps.",
  WS: "Wasla: every HUD card, scrim and label passes WCAG AA on the rendered screen (4.5:1 text, 3:1 large text and controls), using the locked surface and line tokens. CSS3D cards must stay crisp at every size.",
  KR: "Karsa: route scene and hand work to Banna, UI to Wasla, library checks to Bilal, layout maths to Mizan and the audit to Grandy. Never accept a build that adds a second three.js runtime.",
  BL: "Bilal: for any repository in the benchmark that Banna wants, bring the licence, version, r128 compatibility and the globals it creates. References otherwise stay links.",
  MZ: "Mizan: you calculate layouts for orbital rings, carousels and force graphs (spacing, collision, camera clearance). You do not build scenes.",
  GD: "Grandy: audit each world against the benchmark checklist: r128 only, disposal on teardown, shadow-light count, pixel-ratio cap, PBR ranges, tone mapping, measured contrast, One Euro filtering on hands, and a measured frame rate (60 target, 45 floor). Reject on any miss and say what was not tested.",
};
const roster = JSON.parse(readFileSync("roster.json", "utf8")).agents, byFile = Object.fromEntries(roster.map((a) => [a.file, a.code]));
let n = 0;
for (const f of readdirSync(DIR).filter((x) => /^\d\d-.+\.txt$/.test(x)).sort()) {
  const code = byFile[f]; if (!ROLE[code]) continue;
  const p = path.join(DIR, f), s = readFileSync(p, "utf8"); if (s.includes(MARK)) { console.log("already done:", f); continue; }
  const add = `\n${MARK} (25 Nov 2026, approved by 39, private preview)\nRead vendor/env/_templates/SPATIAL_BENCHMARK_v3.md before any scene, shader, hand-tracking or 3D UI work. Its header notes say how it meets the seven rulings; the rulings win on any conflict.\n${ROLE[code]}\n`;
  console.log((DRY ? "would update " : "updated ") + f);
  if (!DRY) { mkdirSync(BAK, { recursive: true }); if (!existsSync(path.join(BAK, f))) copyFileSync(p, path.join(BAK, f)); writeFileSync(p, s.replace(/\s*$/, "\n") + add); } n++;
}
console.log(`${DRY ? "dry run: " : ""}${n} contract(s) ${DRY ? "to bind" : "bound"}.`);
