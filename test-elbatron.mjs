// v1.27: a brief for El Batron Talent runs its 7 steps and stops at its gates (Diagnosis, Strategy + DNA, Image + concepts); the scene file and film are in place.
// Run: node test-unmade.mjs   (stub agents; nothing real is touched)
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
let pass = 0, fail = 0; const check = (n, ok) => { console.log((ok ? "PASS  " : "FAIL  ") + n); ok ? pass++ : fail++; };
const T = mkdtempSync(path.join(os.tmpdir(), "hamza-elb-"));
const WORLD = path.join(T, "world.json"), DELIV = path.join(T, "deliv"), WORK = path.join(T, "ws"); mkdirSync(DELIV); mkdirSync(WORK);
writeFileSync(WORLD, JSON.stringify({ skin: "atrium", environments: [{ id: "elbatron-talent", name: "El Batron Talent", palette: "mono", purpose: "test" }], subagents: [] }));
const wf = JSON.parse(readFileSync("vendor/env/elbatron-talent.workflow.json", "utf8"));
check("the workflow names an agent for each of its 7 steps", wf.steps.length === 7 && wf.steps.every((s) => /^[A-Z]{2}$/.test(s.code || "")));
check("Diagnosis, Strategy + DNA and Image + concepts are the gates", wf.steps.map((s, i) => s.gate === "approval" ? i + 1 : 0).filter(Boolean).join(",") === "2,3,4");
const scene = readFileSync("vendor/env/elbatron-talent.js", "utf8");
check("the scene carries the 31-second film and hides its cards while it plays", /film: \{ duration: FILM, at: filmAt \}/.test(scene) && /\[31, V\(/.test(scene) && /c\.visible = !filming/.test(scene));
check("no frame of the reference video is used", !/youtu|ytimg|\.mp4/.test(scene));
const PORT = 8952;
const brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_WORLD_FILE: WORLD, CEREBRO_HAMZA_KEY: "k",
  CEREBRO_HAMZA_KEY_FILE: path.join(T, "nk"), CEREBRO_VOICE_KEY_FILE: path.join(T, "nv"), HAMZA_GCAL_FILE: path.join(T, "ng"), HAMZA_WHATSAPP_OWNER_FILE: path.join(T, "no"), CEREBRO_WORK: WORK, CEREBRO_DRIVE_DIR: path.join(T, "nodrive") } });
let log = ""; brain.stdout.on("data", (b) => (log += b)); brain.stderr.on("data", (b) => (log += b));
for (let i = 0; i < 80 && !/listening on/.test(log); i++) await new Promise((r) => setTimeout(r, 250));
await new Promise((r) => setTimeout(r, 800));
const ev = [];
const ws = new WebSocket(`ws://127.0.0.1:${PORT}`);
await new Promise((r) => ws.on("open", r));
ws.on("message", (m) => ev.push(JSON.parse(m)));
const waitFor = async (fn, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const e = ev.find(fn); if (e) return e; await new Promise((r) => setTimeout(r, 150)); } return null; };
const cpOf = async (id) => (await fetch(`http://127.0.0.1:${PORT}/api/reg/checkpoint?chain=${encodeURIComponent(id)}`, { headers: { "x-hamza-key": "k" } }).then((r) => r.json()).catch(() => null));
try {
  ws.send(JSON.stringify({ type: "brief", task: "El Batron Talent: a new trap artist from Imbaba, first conversation", project: "El Batron Talent" }));
  const plan = await waitFor((e) => e.type === "brief_plan");
  check("no free planning: the plan is El Batron's 7 steps exactly", plan && plan.fixed === true && plan.agents.join(",") === wf.steps.map((s) => s.code).join(","));
  const g1 = await waitFor((e) => e.type === "hold" && e.gate);
  check("the run stops at Diagnosis and waits for Tarek", g1 && g1.atStep === 2);
  ws.send(JSON.stringify({ type: "decision", chainId: g1.chainId, decision: "approve" }));
  const g2 = await waitFor((e) => e.type === "hold" && e.gate && e.atStep === 3);
  check("approve carries on to Strategy + DNA and stops there", !!g2);
  ws.send(JSON.stringify({ type: "brief", task: "Kawalis El Batron: press statement draft", project: "Kawalis El Batron" }));
  const p2 = await waitFor((e) => e.type === "brief_plan" && e !== plan && !e.fixed, 30000);
  check("a brief that only says El Batron (Kawalis) is still planned by Karsa", !!p2);
} finally { try { ws.close(); } catch {} brain.kill(); }
rmSync(T, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
