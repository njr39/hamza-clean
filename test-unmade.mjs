// 4 Dec 2026: a brief that belongs to UNMADE runs UNMADE pipeline v2 (25 department steps, 12 stations, 4 zones) and stops at its approval gates (G0, G2, SCRIPT at 08, G4).
// Run: node test-unmade.mjs   (stub agents; nothing real is touched)
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
let pass = 0, fail = 0; const check = (n, ok) => { process.stdout.write((ok ? "PASS  " : "FAIL  ") + n + "\n"); ok ? pass++ : fail++; };
const T = mkdtempSync(path.join(os.tmpdir(), "hamza-unmade-"));
const WORLD = path.join(T, "world.json"), DELIV = path.join(T, "deliv"), WORK = path.join(T, "ws"); mkdirSync(DELIV); mkdirSync(WORK);
writeFileSync(WORLD, JSON.stringify({ skin: "atrium", environments: [{ id: "unmade", name: "UNMADE", palette: "jade", purpose: "test" }], subagents: [] }));
const wf = JSON.parse(readFileSync("vendor/env/unmade.workflow.json", "utf8"));
const STOPS = wf.steps.map((s, i) => s.gate === "approval" ? { n: i + 1, id: s.gate_id, title: s.title } : null).filter(Boolean);
check("the workflow names an agent for every one of its 25 steps, in 12 stations and 4 zones", wf.steps.length === 25 && wf.steps.every((s) => /^[A-Z]{2}$/.test(s.code || "")) && (wf.stages || []).length === 12 && (wf.zones || []).length === 4);
check("the approval stops are G0 (01), G2 (07), SCRIPT (08) and G4 (12); G1 is not a stop", STOPS.map((g) => g.id).join(",") === "G0,G2,SCRIPT,G4" && STOPS.map((g) => g.n).join(",") === "1,9,12,25" && wf.steps[1].gate_id === "G1" && wf.steps[1].gate !== "approval");

const PORT = 8951;
const brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_WORLD_FILE: WORLD, CEREBRO_HAMZA_KEY: "k",
  CEREBRO_HAMZA_KEY_FILE: path.join(T, "nk"), CEREBRO_VOICE_KEY_FILE: path.join(T, "nv"), HAMZA_GCAL_FILE: path.join(T, "ng"), HAMZA_WHATSAPP_OWNER_FILE: path.join(T, "no"), CEREBRO_WORK: WORK, CEREBRO_DRIVE_DIR: path.join(T, "nodrive"),
  MIZAN_ENABLED: "1", MIZAN_SOLVER_ENABLED: "1", HAMZA_MIZAN_FILE: path.join(T, "no-mizan-file"), HAMZA_MIZAN_SWITCH_FILE: path.join(process.cwd(), "mizan-switch.json") } });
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
  check("no free planning: the plan is UNMADE's 25 steps exactly", plan && plan.fixed === true && plan.agents.join(",") === wf.steps.map((s) => s.code).join(","));
  const g0 = await waitFor((e) => e.type === "hold" && e.gate);
  check("the run stops at step 1 (G0 Deal) and waits for Tarek", g0 && g0.atStep === 1);
  check("nothing after the gate started", !ev.some((e) => e.type === "start" && e.step > 1));
  const id = g0 && g0.chainId;
  let cp = await cpOf(id); cp = cp && (cp.checkpoint || cp);
  check("the checkpoint counts 25 steps, 1 done, step 1 asking", cp && cp.total === 25 && cp.done === 1 && cp.steps[0].state === "asking" && cp.steps[1].state === "next");
  check("Approve says it locks the step and carries on; nothing is emailed", cp && /locked/.test(cp.approve_does || "") && /Nothing is emailed/.test(cp.approve_does || ""));
  ws.send(JSON.stringify({ type: "decision", chainId: id, decision: "send_back", note: "Tighten the deliverables list" }));
  const g0b = await waitFor((e) => e.type === "hold" && e.gate && e.revision === 1);
  check("Send back redoes only step 1, then stops at the same gate", g0b && g0b.atStep === 1 && ev.filter((e) => e.type === "start" && e.chainId === id && e.step === 1).length === 2 && !ev.some((e) => e.type === "start" && e.chainId === id && e.step > 1));
  ws.send(JSON.stringify({ type: "decision", chainId: id, decision: "approve" }));
  const g2 = await waitFor((e) => e.type === "hold" && e.gate && e.atStep === 9);
  check("Approve carries on to G2 Route (07 The Verdict, step 9) and stops there", !!g2);
  ws.send(JSON.stringify({ type: "decision", chainId: id, decision: "approve" }));
  const gScript = await waitFor((e) => e.type === "hold" && e.gate && e.atStep === 12);
  check("Approve carries on to the script approval (08, step 12) and stops there: this is the only approval that unlocks generation", !!gScript);
  const afterScriptFrom = ev.length;
  ws.send(JSON.stringify({ type: "decision", chainId: id, decision: "approve" }));
  const afterScript = await waitFor((e) => ev.indexOf(e) >= afterScriptFrom && e.type === "hold" && e.chainId === id && e.atStep > 12, 45000);
  check("after the script approval the run does not stop at a spend gate or at G3", afterScript && afterScript.atStep === 19 && !/spend gate/i.test(afterScript.message || ""));
  // Close the socket so a post-hold event flood cannot starve this process's timers.
  try { ws.close(); } catch {}
  // Probe: after a no-plan hold at 19 the brain has been observed to stop answering (real bug, not a loosened test).
  let who = "skipped";
  if (afterScript && afterScript.atStep === 19) {
    who = await Promise.race([
      fetch(`http://127.0.0.1:${PORT}/api/whoami`).then((r) => r.status).catch(() => "timeout"),
      new Promise((r) => setTimeout(() => r("timeout"), 2500))
    ]);
    check("after the no-plan hold at 19 the brain still answers whoami", who === 200);
  }
  if (afterScript && afterScript.atStep === 19 && who === 200) {
    const after19From = ev.length;
    ws.send(JSON.stringify({ type: "decision", chainId: id, decision: "approve" }));
    const resumed = await waitFor((e) => ev.indexOf(e) >= after19From && (e.type === "approved" || e.type === "error" || e.type === "chain_resume" || (e.type === "hold" && e.atStep === 25)), 15000);
    const g4 = (resumed && resumed.atStep === 25) ? resumed : await waitFor((e) => ev.indexOf(e) >= after19From && e.type === "hold" && e.gate && e.atStep === 25, 30000);
    check("Approve of the no-plan hold at 19 resumes the chain (passNoSpend) and the run stops at G4 Delivery (step 25)", !!g4);
    if (g4) {
      ws.send(JSON.stringify({ type: "decision", chainId: id, decision: "approve" }));
      const done = await waitFor((e) => e.type === "done" && e.chainId === id && e.code === "ZB", 30000);
      let cp2 = await cpOf(id); cp2 = cp2 && (cp2.checkpoint || cp2);
      check("same chain all the way: 25 of 25 done", !!done && cp2 && cp2.total === 25 && cp2.done === 25);
    }
  } else {
    check("Approve of the no-plan hold at 19 resumes the chain (passNoSpend) and the run stops at G4 Delivery (step 25)", false);
    check("same chain all the way: 25 of 25 done", false);
  }
  if (who === 200) {
    ws.send(JSON.stringify({ type: "brief", task: "Concept for the Benban launch", project: "Benban" }));
    const p2 = await waitFor((e) => e.type === "brief_plan" && e !== plan && !e.fixed, 30000);
    check("a brief outside UNMADE is still planned by Karsa", !!p2);
  } else {
    check("a brief outside UNMADE is still planned by Karsa", false);
  }
} finally {
  try { ws.close(); } catch {}
  try { brain.stdout.destroy(); brain.stderr.destroy(); } catch {}
  try { brain.kill("SIGKILL"); } catch {}
}
try { rmSync(T, { recursive: true, force: true }); } catch {}
process.stdout.write(`\n${pass}/${pass + fail} passed\n`);
process.exit(fail ? 1 : 0);
