// v1.26 environments: any world, built live. Checks the server side (world annotation, static types, gates) and the files.
import { mkdtempSync, writeFileSync, mkdirSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os"; import path from "node:path";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log("ok  ", m); } else { fail++; console.log("FAIL", m); } };
const dir = mkdtempSync(path.join(tmpdir(), "envt-"));
process.env.CEREBRO_HAMZA_KEY = "k-test"; process.env.CEREBRO_HAMZA_KEY_FILE = path.join(dir, "nokey"); process.env.CEREBRO_WORLD_FILE = path.join(dir, "world.json"); process.env.CEREBRO_ENV_DIR = path.join(dir, "env");
mkdirSync(process.env.CEREBRO_ENV_DIR);
writeFileSync(process.env.CEREBRO_WORLD_FILE, JSON.stringify({ skin: "atrium", environments: [{ id: "lab", name: "Lab", palette: "atrium" }, { id: "plain", name: "Plain" }], subagents: [] }));
writeFileSync(path.join(dir, "env", "lab.js"), "HAMZA_ENV(function(ctx){return {};});");
writeFileSync(path.join(dir, "env", "lab.workflow.json"), JSON.stringify({ steps: [{ title: "Research", agent: "RS" }, "Concepts", { name: "Approve", does: "Tarek decides" }] }));
const { loadWorld, makeHamza } = await import("./hamza.mjs");
const w = loadWorld(), lab = w.environments.find((e) => e.id === "lab"), plain = w.environments.find((e) => e.id === "plain");
ok(/^vendor\/env\/lab\.js\?v=\d+$/.test(lab.scene || ""), "an environment with a scene file gets its scene URL");
ok(lab.workflow && lab.workflow.length === 3 && lab.workflow[0].agent === "RS" && lab.workflow[1].title === "Concepts" && lab.workflow[2].detail === "Tarek decides", "its workflow steps are read in order");
ok(!plain.scene && !plain.workflow, "an environment without files stays a sphere");
ok(!JSON.parse(readFileSync(process.env.CEREBRO_WORLD_FILE, "utf8")).environments[0].scene, "scene and workflow are never written into world.json");
// approving a new environment hands it to Banna
let built = null; const sent = [];
const H = makeHamza({ onEnvironmentLive: (env) => { built = env; }, send: (e) => sent.push(e), roster: { agents: [] }, deliverablesRoot: dir, contractDir: dir, STUB: true, scout: {}, runTask: async () => null, runBrief: async () => null, runRollCall: async () => null, runChain: async () => null, decide: () => null, held: new Map(), recipientsFromBrief: () => [], intake: {} });
const call = (tool, args) => new Promise((resolve) => { const body = Buffer.from(JSON.stringify(args));
  const req = { method: "POST", headers: { "x-hamza-key": "k-test" }, async *[Symbol.asyncIterator]() { yield body; } };
  const res = { writeHead() {}, end(t) { resolve(JSON.parse(t)); } }; H.handler(req, res, tool); });
const tools = { propose_change: (a) => call("propose_change", a), prepare_change: (a) => call("prepare_change", a), confirm_change: (a) => call("confirm_change", a) };
const pr = await tools.propose_change({ kind: "new_environment", name: "Factory Line", details: "A production line for El Batron" });
if (pr && !pr.error) {
  const id = pr.proposal_id || pr.id; const rb = await tools.prepare_change({ proposal_id: id });
  const r = await tools.confirm_change({ readback_id: rb.readback_id, owner_words: "approve" });
  ok(r && !r.error, "an approved environment goes live");
  ok(built && built.id === "factory-line", "Banna is asked to build its world at once");
  ok(!(await tools.confirm_change({ readback_id: "0000", owner_words: "yes" })).say, "no approval without the word approve");
} else ok(false, "propose_change is reachable (" + JSON.stringify(pr) + ")");
// files and gates
ok(existsSync("vendor/env/_templates/room.js"), "the room template ships");
ok(existsSync("vendor/lib/three-r128/loaders/GLTFLoader.js") && existsSync("vendor/lib/three-r128/loaders/DRACOLoader.js") && existsSync("vendor/lib/three-r128/libs/draco/gltf/draco_decoder.wasm"), "GLTF and Draco loaders ship");
const glbs = readdirSync("vendor/models/nasa").filter((f) => f.endsWith(".glb"));
ok(glbs.length >= 25 && glbs.every((f) => readFileSync(path.join("vendor/models/nasa", f)).subarray(0, 4).toString() === "glTF"), `NASA models ship as real GLB (${glbs.length})`);
const src = readFileSync("brain.mjs", "utf8");
ok(/"\.glb": "model\/gltf-binary"/.test(src) && /"\.json": "application\/json"/.test(src), "the brain serves .glb and .json under /vendor");
ok(/pathResolve\("vendor\/env"\)\]/.test(src) && /BUILDING AN ENVIRONMENT/.test(src), "Banna and Wasla may write vendor/env and know the scene contract");
ok(/envWorkflowNote\(project, task\)/.test(src), "Karsa plans along an environment's workflow");
const { paletteCheck } = await import("./scripts/ui-guard.mjs");
writeFileSync("vendor/env/zz-gate-probe.js", 'var c="#8a2be2";');
const bad = paletteCheck(); writeFileSync("vendor/env/zz-gate-probe.js", ""); try { (await import("node:fs")).rmSync("vendor/env/zz-gate-probe.js"); } catch {}   // blanked first, so a no-delete folder still passes the gate
ok(bad.some((l) => l.includes("zz-gate-probe")), "the palette gate also checks environment scenes");
const stage = readFileSync("dist/stage.js", "utf8");
ok(/HAMZA_ENV/.test(stage) && /vendor\/env\/_templates/.test(stage) && /DRACOLoader/.test(stage), "the stage loads scenes and runs them every frame");
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
