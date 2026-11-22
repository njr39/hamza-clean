// End-to-end: the real brain (live mode, not stub) runs an agent task on the Grok engine against a fake xAI server (22 Nov 2026).
// Proves the whole path: brain -> grok-agent -> tool call -> tools.mjs fence -> file written -> stage events -> receipt.
// No network, no key, no cost.  Run: node test-grok-brain.mjs
import { spawn } from "node:child_process";
import http from "node:http";
import { readdirSync, readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs"; import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
import { protectReceipts } from "./test-safe.mjs";

const PORT = 8797, XPORT = 8812, WORK = mkdtempSync(path.join(os.tmpdir(), "grok-work-")), DELIV = "test-deliverables-grok";
let pass = 0, fail = 0; const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); c ? pass++ : fail++; };
protectReceipts(); rmSync(DELIV, { recursive: true, force: true });

// fake xAI: 1st call asks to write a shot record, 2nd call gives the final answer
const bodies = []; let n = 0;
const SHOT = "SHOT 01 | 5s | 16:9 | Egyptian woman, 30s, linen dress | Cairo rooftop at dusk | 35mm, slow push-in | warm practicals | label: generated";
const FINAL = "Diagnosis: one test shot was requested. Output: wrote EG-test/shot-01.md with a complete shot record. Next move: Grandy audits it.";
const xai = http.createServer((req, res) => {
  let b = ""; req.on("data", (d) => b += d); req.on("end", () => {
    bodies.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(b || "{}") }); n++;
    const reply = n === 1
      ? { id: "resp_1", output: [{ type: "message", content: [{ type: "output_text", text: "Writing the shot record now." }] }, { type: "function_call", call_id: "call_1", name: "Write", arguments: JSON.stringify({ file_path: "EG-test/shot-01.md", content: SHOT }) }], usage: { input_tokens: 1200, output_tokens: 80 } }
      : { id: "resp_2", output: [{ type: "message", content: [{ type: "output_text", text: FINAL }] }], usage: { input_tokens: 1300, output_tokens: 60 } };
    res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(reply));
  });
});
await new Promise((r) => xai.listen(XPORT, "127.0.0.1", r));

const env = { ...process.env, PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_WORK: WORK, XAI_API_KEY: "test-key",
  CEREBRO_GROK_BASE_URL: `http://127.0.0.1:${XPORT}/v1`, CEREBRO_GROK_MODEL: "grok-test" };
delete env.CEREBRO_STUB; delete env.CEREBRO_AI;
const brain = spawn("node", ["brain.mjs"], { env }); let log = "";
brain.stdout.on("data", (d) => log += d); brain.stderr.on("data", (d) => log += d);
const stop = () => { try { brain.kill("SIGKILL"); } catch {} xai.close(); rmSync(DELIV, { recursive: true, force: true }); rmSync(WORK, { recursive: true, force: true }); };
const listening = await Promise.race([new Promise((r) => { const t = setInterval(() => { if (log.includes("listening")) { clearInterval(t); r(true); } }, 100); }), new Promise((r) => setTimeout(() => r(false), 30000))]);
ok("brain starts in live mode", listening);
ok("brain says the agents run on Grok", /Agents: Grok \(grok-test\)\./.test(log));
if (!listening) { console.log(log.slice(-2000)); stop(); process.exit(1); }

const ws = new WebSocket(`ws://localhost:${PORT}`); const seen = [];
ws.on("message", (d) => seen.push(JSON.parse(d.toString())));
await new Promise((r) => ws.on("open", r)); await new Promise((r) => setTimeout(r, 300));
ws.send(JSON.stringify({ agentCode: "EG", task: "Write one shot record for a test shot" }));
await Promise.race([new Promise((r) => { const t = setInterval(() => { if (seen.some((e) => e.type === "done" || e.type === "blocked" || e.type === "error")) { clearInterval(t); r(); } }, 100); }), new Promise((r) => setTimeout(r, 60000))]);

ok("xAI was called twice (tool call, then answer)", n === 2);
ok("calls carry the key and go to /v1/responses", bodies.every((b) => b.auth === "Bearer test-key" && b.url === "/v1/responses"));
ok("El Generator's contract is the system prompt", /EL GENERATOR ROUTING CONTRACT/.test(bodies[0]?.body.input?.[0]?.content || ""));
const tools = (bodies[0]?.body.tools || []).map((t) => t.name || t.type);
ok("El Generator gets file tools and web search", ["Read", "Write", "Edit"].every((t) => tools.includes(t)) && tools.includes("web_search"));
ok("El Generator does not get Bash", !tools.includes("Bash"));
ok("second call chains with previous_response_id and returns the tool result", bodies[1]?.body.previous_response_id === "resp_1" && bodies[1]?.body.input?.[0]?.call_id === "call_1" && /^Wrote EG-test\/shot-01\.md/.test(bodies[1]?.body.input?.[0]?.output || ""));
ok("the shot record was written in the workspace", existsSync(path.join(WORK, "EG-test/shot-01.md")) && readFileSync(path.join(WORK, "EG-test/shot-01.md"), "utf8") === SHOT);
const types = seen.map((e) => e.type);
ok("stage got start, working and done events", ["start", "working", "done"].every((t) => types.includes(t)));
ok("stage was told about the file write", seen.some((e) => e.type === "file" && e.code === "EG" && e.tool === "Write"));
const done = seen.find((e) => e.type === "done");
ok("done event has an EG receipt", /^EG-\d+$/.test(done?.receipt || ""));
const rec = done ? JSON.parse(readFileSync(`receipts/${done.receipt}.json`, "utf8")) : {};
ok("receipt holds Grok's final answer", JSON.stringify(rec).includes("Next move: Grandy audits it."));
ok("brain logged the tool use", /\[think\] EG .*tool_calls=1/.test(log));

ws.close(); stop();
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
