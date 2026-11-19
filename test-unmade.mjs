// v1.27: a brief that belongs to UNMADE runs UNMADE's own 10 steps, in order, and stops at its approval gates (U19, U20).
// Run: node test-unmade.mjs   (stub agents; nothing real is touched)
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
let pass = 0, fail = 0; const check = (n, ok) => { console.log((ok ? "PASS  " : "FAIL  ") + n); ok ? pass++ : fail++; };
const T = mkdtempSync(path.join(os.tmpdir(), "hamza-unmade-"));
const WORLD = path.join(T, "world.json"), DELIV = path.join(T, "deliv"), WORK = path.join(T, "ws"); mkdirSync(DELIV); mkdirSync(WORK);
writeFileSync(WORLD, JSON.stringify({ skin: "atrium", environments: [{ id: "unmade", name: "UNMADE", palette: "jade", purpose: "test" }], subagents: [] }));
const wf = JSON.parse(readFileSync("vendor/env/unmade.workflow.json", "utf8"));
check("the workflow names an agent for every one of its 10 steps", wf.steps.length === 10 && wf.steps.every((s) => /^[A-Z]{2}$/.test(s.code || "")));
check("U19 and U20 are the approval gates", wf.steps.map((s, i) => s.gate === "approval" ? i + 1 : 0).filter(Boolean).join(",") === "3,4");

const PORT = 8951;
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
  ws.send(JSON.stringify({ type: "brief", task: "Video campaign from scratch for a test brand", project: "UNMADE" }));
  const plan = await waitFor((e) => e.type === "brief_plan");
  check("no free planning: the plan is UNMADE's 10 steps exactly", plan && plan.fixed === true && plan.agents.join(",") === wf.steps.map((s) => s.code).join(","));
  const g1 = await waitFor((e) => e.type === "hold" && e.gate);
  check("the run stops at step 3 (U19 Foundation review) and waits for Tarek", g1 && g1.atStep === 3);
  check("nothing after the gate started", !ev.some((e) => e.type === "start" && e.step > 3));
  const id = g1 && g1.chainId;
  let cp = await cpOf(id); cp = cp && (cp.checkpoint || cp);
  check("the checkpoint counts 10 steps, 3 done, step 3 asking", cp && cp.total === 10 && cp.done === 3 && cp.steps[2].state === "asking" && cp.steps[3].state === "next");
  check("Approve says it locks the step and carries on; nothing is emailed", cp && /locked/.test(cp.approve_does || "") && /Nothing is emailed/.test(cp.approve_does || ""));
  ws.send(JSON.stringify({ type: "decision", chainId: id, decision: "send_back", note: "Split facts from hypotheses more clearly" }));
  const g1b = await waitFor((e) => e.type === "hold" && e.gate && e.revision === 1);
  check("Send back redoes only step 3, then stops at the same gate", g1b && g1b.atStep === 3 && ev.filter((e) => e.type === "start" && e.chainId === id && e.step === 1).length === 1);
  ws.send(JSON.stringify({ type: "decision", chainId: id, decision: "approve" }));
  const g2 = await waitFor((e) => e.type === "hold" && e.gate && e.atStep === 4);
  check("Approve carries on to U20 Concept and stops at its gate", !!g2);
  ws.send(JSON.stringify({ type: "decision", chainId: id, decision: "approve" }));
  const fin = await waitFor((e) => e.type === "hold" && !e.gate && e.chainId === id, 90000);
  check("after U20 the run goes through to U26 and waits for the final approval", !!fin);
  let cp2 = await cpOf(id); cp2 = cp2 && (cp2.checkpoint || cp2);
  check("same chain all the way: 10 of 10 done", cp2 && cp2.total === 10 && cp2.done === 10);
  ws.send(JSON.stringify({ type: "brief", task: "Concept for the Benban launch", project: "Benban" }));
  const p2 = await waitFor((e) => e.type === "brief_plan" && e !== plan && !e.fixed, 30000);
  check("a brief outside UNMADE is still planned by Karsa", !!p2);
} finally { try { ws.close(); } catch {} brain.kill(); }
rmSync(T, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
