// v1.32: an agent that stops to ask puts a question where Tarek can find and answer it; the board shows one card per brief.
// Run: node test-questions.mjs   (stub agents; nothing real is touched)
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
let pass = 0, fail = 0; const check = (n, ok) => { console.log((ok ? "PASS  " : "FAIL  ") + n); ok ? pass++ : fail++; };
const T = mkdtempSync(path.join(os.tmpdir(), "hamza-q-")), DELIV = path.join(T, "deliv"), WORK = path.join(T, "ws"); mkdirSync(DELIV); mkdirSync(WORK);
writeFileSync(path.join(T, "world.json"), JSON.stringify({ skin: "atrium", environments: [], subagents: [] }));
const PORT = 8953; let brain, log = "";
const start = async () => { log = ""; brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_WORLD_FILE: path.join(T, "world.json"), CEREBRO_HAMZA_KEY: "k",
  CEREBRO_HAMZA_KEY_FILE: path.join(T, "nk"), CEREBRO_VOICE_KEY_FILE: path.join(T, "nv"), HAMZA_GCAL_FILE: path.join(T, "ng"), HAMZA_WHATSAPP_OWNER_FILE: path.join(T, "no"), CEREBRO_WORK: WORK, CEREBRO_DRIVE_DIR: path.join(T, "nodrive") } });
  brain.stdout.on("data", (b) => (log += b)); brain.stderr.on("data", (b) => (log += b));
  for (let i = 0; i < 80 && !/listening on/.test(log); i++) await new Promise((r) => setTimeout(r, 250)); await new Promise((r) => setTimeout(r, 700)); };
const api = (what, q = "") => fetch(`http://127.0.0.1:${PORT}/api/reg/${what}${q}`, { headers: { "x-hamza-key": "k" } }).then((r) => r.json());
const ev = []; let ws;
const open = async () => { ws = new WebSocket(`ws://127.0.0.1:${PORT}`); await new Promise((r) => ws.on("open", r)); ws.on("message", (m) => ev.push(JSON.parse(m))); };
const waitFor = async (fn, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const e = ev.find(fn); if (e) return e; await new Promise((r) => setTimeout(r, 120)); } return null; };
try {
  await start(); await open();
  ws.send(JSON.stringify({ agentCode: "BN", task: "Make the stage glass amber [[ask]]" }));
  const q = await waitFor((e) => e.type === "question");
  check("an agent that stops with HOLD raises a question, named and addressed", q && q.code === "BN" && q.agent === "Banna" && /choose A or B/.test(q.question));
  let rv = await api("review"); let item = (rv.items || []).find((x) => x.q && x.q.id === q.id);
  check("the question is in the review stack with the full text and the task it belongs to", item && item.gate.kind === "question" && /amber/.test(item.q.task) && /locked palette/.test(item.q.full) && item.steps[0].state === "asking");
  brain.kill(); await new Promise((r) => setTimeout(r, 500)); await start(); ev.length = 0; await open();
  rv = await api("review"); item = (rv.items || []).find((x) => x.q && x.q.id === q.id);
  check("the question survives a brain restart", !!item);
  ws.send(JSON.stringify({ type: "answer", id: q.id, text: "" }));
  check("an empty answer is refused", !!(await waitFor((e) => e.type === "error" && /Write the answer/.test(e.message), 5000)));
  ws.send(JSON.stringify({ type: "answer", id: q.id, text: "B, keep the locked palette" }));
  const an = await waitFor((e) => e.type === "answered" && e.id === q.id);
  const st = await waitFor((e) => e.type === "start" && e.code === "BN" && /Tarek's answer:\s*B, keep the locked palette/.test(e.task));
  check("the answer goes straight back to the agent that asked, with its question and its task", !!an && !!st && /amber/.test(st.task));
  await waitFor((e) => e.type === "done" && e.code === "BN");
  rv = await api("review");
  check("the answered question leaves the stack and is not asked again", !(rv.items || []).some((x) => x.q && x.q.id === q.id) && ev.filter((e) => e.type === "question").length === 0);
  check("the answer is on record", existsSync(`receipts/ANSWER-${q.id}.json`) && JSON.parse(readFileSync(`receipts/ANSWER-${q.id}.json`, "utf8")).answered_by === "Tarek");
  try { rmSync(`receipts/ANSWER-${q.id}.json`); } catch {}
  ws.send(JSON.stringify({ type: "answer", id: q.id, text: "again" }));
  check("a question cannot be answered twice", !!(await waitFor((e) => e.type === "error" && /no longer open/.test(e.message), 5000)));
  // one card per brief
  ev.length = 0; ws.send(JSON.stringify({ type: "chain", agents: ["BL", "FK", "KT"], task: "Campaign idea for Lina", project: "Lina" }));
  await waitFor((e) => e.type === "hold", 60000); await new Promise((r) => setTimeout(r, 600));
  const board = await api("board"); const cards = board.columns.flatMap((c) => c.tasks).filter((t) => t.project_name === "Lina");
  check("the board shows one card for the brief, with its three agents inside", cards.length === 1 && cards[0].brief === true && cards[0].steps.length === 3 && cards[0].status === "Awaiting approval" && /Campaign idea for Lina/.test(cards[0].title));
} finally { try { ws.close(); } catch {} brain.kill(); }
rmSync(T, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
