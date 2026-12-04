// 4 Dec 2026 (39): El Batron Talent is pulled from the main stage ring until its scene loads. Flag stage_slot:false in world.json; code and scene stay.
import { readFileSync, existsSync } from "node:fs";
let pass = 0, fail = 0; const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const w = JSON.parse(readFileSync("world.json", "utf8")), envs = w.environments || [];
const eb = envs.find((e) => e.id === "elbatron-talent"), um = envs.find((e) => e.id === "unmade");
ok("El Batron Talent keeps its world.json entry", !!eb);
ok("El Batron Talent carries stage_slot:false and a note", eb && eb.stage_slot === false && /Remove this key/.test(eb.stage_slot_note || ""));
ok("UNMADE keeps its slot (no flag)", um && um.stage_slot !== false);
ok("El Batron scene file and workflow stay on disk", existsSync("vendor/env/elbatron-talent.js") && existsSync("vendor/env/elbatron-talent.workflow.json"));
const src = readFileSync("src/js/16-world.js", "utf8");
ok("16-world.js filters the ring by stage_slot", /wEnvs=\(w\.environments\|\|\[\]\)\.filter\(function\(e\)\{return e\.stage_slot!==false;\}\)/.test(src) && /var envN=wEnvs\.length/.test(src) && /wEnvs\.forEach\(function\(e,i\)/.test(src));
ok("dist/stage.js carries the filter", /stage_slot!==!1/.test(readFileSync("dist/stage.js", "utf8")));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
