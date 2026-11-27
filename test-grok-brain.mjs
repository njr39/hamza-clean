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

// fake xAI, answering by who is asking (the system prompt names the agent's contract):
//  El Generator: 1st call asks to write a shot record, 2nd call gives the final answer
//  Karsa: 1st call dispatches Maktob and El Generator with his dispatch tool, 2nd call confirms
//  anyone else (the dispatched agents, Grandy, the deck writer): a plain finished answer
const bodies = []; let n = 0;
const SHOT = "SHOT 01 | 5s | 16:9 | Egyptian woman, 30s, linen dress | Cairo rooftop at dusk | 35mm, slow push-in | warm practicals | label: generated";
const FINAL = "Diagnosis: one test shot was requested. Output: wrote EG-test/shot-01.md with a complete shot record. Next move: Grandy audits it.";
const JOBS = [{ agent: "KT", task: "Write three launch lines for the coffee shop", done_criteria: ["three lines in KT-coffee/lines.md"] }, { agent: "EG", task: "Write one shot record from Maktob's best line" }];
const sys = (b) => String(b.input?.[0]?.role === "system" ? b.input[0].content : "");
const who = new Map();   // response id -> agent, so chained calls are routed to the same agent
const text = (id, t) => ({ id, output: [{ type: "message", content: [{ type: "output_text", text: t }] }], usage: { input_tokens: 900, output_tokens: 70 } });
const xai = http.createServer((req, res) => {
  let b = ""; req.on("data", (d) => b += d); req.on("end", () => {
    const body = JSON.parse(b || "{}"); n++; const id = `resp_${n}`;
    const agent = body.previous_response_id ? who.get(body.previous_response_id) : /EL GENERATOR ROUTING CONTRACT/.test(sys(body)) ? "EG" : /KARSA ROUTING CONTRACT/.test(sys(body)) ? "KR" : "other";
    who.set(id, agent); bodies.push({ url: req.url, auth: req.headers.authorization, body, agent, first: !body.previous_response_id });
    let reply;
    if (agent === "EG" && !body.previous_response_id && /test shot/.test(JSON.stringify(body.input)))
      reply = { id, output: [{ type: "message", content: [{ type: "output_text", text: "Writing the shot record now." }] }, { type: "function_call", call_id: "call_1", name: "Write", arguments: JSON.stringify({ file_path: "EG-test/shot-01.md", content: SHOT }) }], usage: { input_tokens: 1200, output_tokens: 80 } };
    else if (agent === "EG" && body.previous_response_id) reply = text(id, FINAL);
    else if (agent === "KR" && !body.previous_response_id) reply = { id, output: [{ type: "function_call", call_id: "call_kr", name: "mcp__karsa__dispatch_agents", arguments: JSON.stringify({ jobs: JOBS }) }], usage: { input_tokens: 1500, output_tokens: 120 } };
    else if (agent === "KR") reply = text(id, "KT: Write three launch lines for the coffee shop\nEG: Write one shot record from Maktob's best line");
    else reply = text(id, "Diagnosis: the assignment was clear. Output: the work is written in full in this answer, with nothing left open. Next move: hand it to the next agent in the chain.");
    res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(reply));
  });
});
await new Promise((r) => xai.listen(XPORT, "127.0.0.1", r));

const env = { ...process.env, PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_WORK: WORK, XAI_API_KEY: "test-key",
  CEREBRO_GROK_BASE_URL: `http://127.0.0.1:${XPORT}/v1`, CEREBRO_GROK_MODEL: "grok-test" };
delete env.CEREBRO_STUB; env.CEREBRO_AI = "grok";   // Claude is the default engine again since 23 Nov; this test is about the Grok path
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

const eg = bodies.filter((b) => b.agent === "EG");
ok("xAI was called twice for El Generator (tool call, then answer)", eg.length === 2);
ok("calls carry the key and go to /v1/responses", bodies.every((b) => b.auth === "Bearer test-key" && b.url === "/v1/responses"));
ok("El Generator's contract is the system prompt", /EL GENERATOR ROUTING CONTRACT/.test(eg[0]?.body.input?.[0]?.content || ""));
const tools = (eg[0]?.body.tools || []).map((t) => t.name || t.type);
ok("El Generator gets file tools and web search", ["Read", "Write", "Edit"].every((t) => tools.includes(t)) && tools.includes("web_search"));
ok("El Generator does not get Bash", !tools.includes("Bash"));
ok("second call chains with previous_response_id and returns the tool result", eg[1]?.body.previous_response_id === "resp_1" && eg[1]?.body.input?.[0]?.call_id === "call_1" && /^Wrote EG-test\/shot-01\.md/.test(eg[1]?.body.input?.[0]?.output || ""));
ok("the shot record was written in the workspace", existsSync(path.join(WORK, "EG-test/shot-01.md")) && readFileSync(path.join(WORK, "EG-test/shot-01.md"), "utf8") === SHOT);
const types = seen.map((e) => e.type);
ok("stage got start, working and done events", ["start", "working", "done"].every((t) => types.includes(t)));
ok("stage was told about the file write", seen.some((e) => e.type === "file" && e.code === "EG" && e.tool === "Write"));
const done = seen.find((e) => e.type === "done");
ok("done event has an EG receipt", /^EG-\d+$/.test(done?.receipt || ""));
const rec = done ? JSON.parse(readFileSync(`receipts/${done.receipt}.json`, "utf8")) : {};
ok("receipt holds Grok's final answer", JSON.stringify(rec).includes("Next move: Grandy audits it."));
ok("brain logged the tool use", /\[think\] EG .*tool_calls=1/.test(log));


// ---- Karsa plans a brief and dispatches the agents himself with his in-process tool (mcp__karsa__dispatch_agents), on Grok
const mark = seen.length;
ws.send(JSON.stringify({ type: "brief", task: "Launch announcement for a new coffee shop in Zamalek: three lines and one shot." }));
const after = () => seen.slice(mark);
await Promise.race([new Promise((r) => { const t = setInterval(() => { if (after().some((e) => e.type === "hold" || e.type === "chain_stopped" || e.type === "brief_stopped" || e.type === "error")) { clearInterval(t); r(); } }, 100); }), new Promise((r) => setTimeout(r, 90000))]);
const kr = bodies.filter((b) => b.agent === "KR");
const krTools = (kr[0]?.body.tools || []).map((t) => t.name || t.type);
ok("Karsa is offered his dispatch tool", krTools.includes("mcp__karsa__dispatch_agents"));
const krSchema = (kr[0]?.body.tools || []).find((t) => t.name === "mcp__karsa__dispatch_agents")?.parameters;
ok("the dispatch tool's inputs are plain JSON Schema (jobs: agent + task)", krSchema?.type === "object" && krSchema.properties?.jobs?.items?.required?.join() === "agent,task");
ok("Karsa's prompt tells him to call the dispatch tool", /DIRECT DISPATCH: you have the tool mcp__karsa__dispatch_agents/.test(sys(kr[0]?.body || {})));
const kd = after().find((e) => e.type === "karsa_dispatch");
ok("stage got karsa_dispatch with KT, EG and Grandy", kd && kd.agents.join() === "KT,EG,GD");
ok("stage showed Karsa dispatching", after().some((e) => e.type === "working" && e.code === "KR" && /Dispatching: KT, EG/.test(e.peek || "")));
const toolOut = kr.find((b) => !b.first)?.body.input?.find((x) => x.type === "function_call_output")?.output || "";
ok("Karsa got the dispatch result back (started KT, EG, GD)", /"started":\["KT","EG","GD"\]/.test(toolOut));
const chains = after().filter((e) => e.type === "chain_start");
ok("exactly one chain started (no second one from the written plan)", chains.length === 1 && chains[0].agents.join() === "KT,EG,GD");
ok("Maktob's assignment carries Karsa's done criteria", /three lines in KT-coffee\/lines\.md/.test(chains[0]?.assign?.[0] || ""));
ok("the dispatched chain ran to Tarek's approval (hold)", after().some((e) => e.type === "hold"));
const ranBy = new Set(after().filter((e) => e.type === "done").map((e) => e.code));
ok("Maktob, El Generator and Grandy each finished a step", ["KT", "EG", "GD"].every((c) => ranBy.has(c)));
if (!after().some((e) => e.type === "hold")) console.log(after().map((e) => e.type + (e.message ? ": " + e.message : "") + (e.reason ? ": " + e.reason : "")).join("\n"), "\n", log.slice(-3000));

ws.close(); stop();
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
