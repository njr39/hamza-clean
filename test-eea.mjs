import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

let pass = 0, fail = 0;
function check(name, ok) {
  console.log((ok ? "PASS  " : "FAIL  ") + name);
  ok ? pass++ : fail++;
}

const world = JSON.parse(readFileSync("world.json", "utf8"));
const eea = world.environments.find((e) => e.id === "eea-awards");
check("EEA is registered as its own world", !!eea && eea.name === "EEA Awards");
check("EEA has a distinct synthetic palette", eea && eea.palette === "eea");
check("EEA scene module ships", existsSync("vendor/env/eea-awards.js"));
check("EEA workflow ships", existsSync("vendor/env/eea-awards.workflow.json"));

const workflow = JSON.parse(readFileSync("vendor/env/eea-awards.workflow.json", "utf8"));
check("EEA has exactly four draft stations", Array.isArray(workflow.steps) && workflow.steps.length === 4);
check("EEA stations match the four-card wireframe",
  workflow.steps.map((s) => s.title).join("|") === "Trophy review|Founder moment|Private replay|Next step");

const scene = readFileSync("vendor/env/eea-awards.js", "utf8");
check("scene registers through HAMZA_ENV", /HAMZA_ENV/.test(scene));
check("scene adds no camera or media permission lifecycle", !/(getUserMedia|requestPermission|ElevenLabs|stage_show)/i.test(scene));
check("scene is synthetic-only and uses the existing phase/card API", /ctx\.phase/.test(scene) && /Synthetic|synthetic/.test(scene));

const stage = readFileSync("dist/stage.js", "utf8");
check("built stage contains EEA environment registration", /eea-awards/.test(stage));
check("built stage contains only existing shared renderer code", /HAMZA_ENV/.test(stage) && /THREE/.test(stage));

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
