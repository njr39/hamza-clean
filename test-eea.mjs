// v1.7 (21 Nov 2026): EEA moved to its own sphere, eea-awards-sphere. The old purple 'eea-awards' world is retired (files kept in _bak).
import { readFileSync, existsSync } from "node:fs";
let pass = 0, fail = 0;
function check(name, ok) { console.log((ok ? "PASS  " : "FAIL  ") + name); ok ? pass++ : fail++; }

const world = JSON.parse(readFileSync("world.json", "utf8"));
const eea = world.environments.find((e) => e.id === "eea-awards-sphere");
check("EEA Awards Sphere is registered as its own world", !!eea && eea.name === "EEA Awards");
check("the retired eea-awards world is not registered", !world.environments.some((e) => e.id === "eea-awards"));
check("EEA uses the ice palette", eea && eea.palette === "ice");
check("scene module ships", existsSync("vendor/env/eea-awards-sphere.js"));
check("workflow ships", existsSync("vendor/env/eea-awards-sphere.workflow.json"));

const wf = JSON.parse(readFileSync("vendor/env/eea-awards-sphere.workflow.json", "utf8"));
const titles = wf.steps.map((s) => s.title);
check("seven T-2 steps", wf.steps.length === 7);
check("the three stations are in the workflow", ["Founder's Vision", "Awards Landscape", "Build a Brief"].every((t) => titles.includes(t)));
check("one approval gate (human approval)", wf.steps.filter((s) => s.gate === "approval").length === 1);
check("workflow claims nothing live", /no capture|No capture/.test(wf.orchestrator_note) && /endorsement/.test(wf.orchestrator_note) && /investment/.test(wf.orchestrator_note));

const scene = readFileSync("vendor/env/eea-awards-sphere.js", "utf8");
check("scene registers through HAMZA_ENV", /HAMZA_ENV/.test(scene));
check("scene uses a real-time CubeCamera", /new T\.CubeCamera\(/.test(scene) && /WebGLCubeRenderTarget/.test(scene));
check("scene requests no camera, mic or media permissions", !/(getUserMedia|requestPermission|ElevenLabs|stage_show)/i.test(scene));
check("founder portrait loads only an approved file", /eea-founder-portrait\.approved\.png/.test(scene));
check("no purple, violet or gold hex in the scene", !/0x(291b42|b79aff|ffd27a|b8862e)/i.test(scene) && !/(purple|violet)\s*[:=]/i.test(scene));
check("every station is clickable for its steps", (scene.match(/ctx\.phase\(/g) || []).length >= 3);
check("dispose releases the cubemap", /texs\.push\(cubeRT\)/.test(scene));

const stage = readFileSync("dist/stage.js", "utf8");
check("built stage carries the EEA journey tour", /EEA tour stop/.test(stage) && /hzEeaStops|eea-awards-sphere/.test(stage));
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
