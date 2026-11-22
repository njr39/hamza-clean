// Tests for grok-agent.mjs (22 Nov 2026) against a scripted, fake xAI server. No network, no key, no cost.
// Run: npm run test:grok
import { query, readOutput, runLocalTool, tool, createSdkMcpServer } from "./grok-agent.mjs";
import { checkTool } from "./tools.mjs";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs"; import os from "node:os"; import path from "node:path";

let pass = 0, fail = 0; const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); c ? pass++ : fail++; };
const W = mkdtempSync(path.join(os.tmpdir(), "grok-"));

// A fake xAI: each call returns the next scripted reply and records the request body.
function fakeGrok(replies) {
  const seen = []; let i = 0;
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body); seen.push({ url, body, auth: init.headers.Authorization });
    const r = typeof replies[i] === "function" ? replies[i](body) : replies[i]; i++;
    if (!r) throw new Error("no scripted reply left");
    if (r.status) return { ok: false, status: r.status, headers: { get: () => r.retryAfter ?? null }, text: async () => r.text || "", json: async () => ({}) };
    return { ok: true, status: 200, json: async () => r };
  };
  return { fetch, seen };
}
const msg = (id, text) => ({ id, output: [{ type: "message", content: [{ type: "output_text", text }] }], usage: { input_tokens: 100, output_tokens: 20 } });
const call = (id, callId, name, args) => ({ id, output: [{ type: "function_call", call_id: callId, name, arguments: JSON.stringify(args) }], usage: { input_tokens: 50, output_tokens: 10 } });
const collect = async (gen) => { const out = []; for await (const m of gen) out.push(m); return out; };
const brainGate = (root) => async (name, input) => { const c = checkTool(name, input, root); return c.ok ? { behavior: "allow", updatedInput: input } : { behavior: "deny", message: c.reason }; };

// 1. a plain answer
{ const g = fakeGrok([msg("r1", "Hello from Grok, a long enough answer to pass the brain's eighty character final-text rule for sure.")]);
  const out = await collect(query({ prompt: "hi", options: { apiKey: "k", fetch: g.fetch, systemPrompt: "You are Karsa." } }));
  ok("plain answer: one assistant message and a success result", out.length === 2 && out[0].type === "assistant" && out[1].type === "result" && out[1].subtype === "success");
  ok("plain answer: result carries the text", /Hello from Grok/.test(out[1].result));
  ok("request goes to /v1/responses with the key", /\/responses$/.test(g.seen[0].url) && g.seen[0].auth === "Bearer k");
  ok("system prompt and task are sent as input", g.seen[0].body.input[0].role === "system" && g.seen[0].body.input[1].content === "hi");
  ok("no tools offered when the agent has none", !("tools" in g.seen[0].body)); }

// 2. a Write call, allowed by the real tools.mjs gate, then the answer
{ const g = fakeGrok([call("r1", "c1", "Write", { file_path: "KT-demo/copy.md", content: "# Copy" }), msg("r2", "Done. Wrote KT-demo/copy.md.")]);
  const out = await collect(query({ prompt: "write", options: { apiKey: "k", fetch: g.fetch, cwd: W, tools: ["Read", "Write"], canUseTool: brainGate(W) } }));
  ok("write: file created inside the workspace", readFileSync(path.join(W, "KT-demo/copy.md"), "utf8") === "# Copy");
  ok("write: the tool_use is shown to the brain (stage events)", out[0].message.content.some((b) => b.type === "tool_use" && b.name === "Write"));
  ok("write: result sent back with the same call_id, chained by previous_response_id", g.seen[1].body.previous_response_id === "r1" && g.seen[1].body.input[0].type === "function_call_output" && g.seen[1].body.input[0].call_id === "c1");
  ok("write: only the declared tools are offered", g.seen[0].body.tools.map((t) => t.name).join() === "Read,Write"); }

// 3. the fence still works: writing outside the workspace is denied and nothing is written
{ const outside = path.join(os.tmpdir(), "grok-outside-" + Date.now() + ".md");
  const g = fakeGrok([call("r1", "c1", "Write", { file_path: outside, content: "x" }), msg("r2", "I could not write there.")]);
  await collect(query({ prompt: "escape", options: { apiKey: "k", fetch: g.fetch, cwd: W, tools: ["Write"], canUseTool: brainGate(W) } }));
  ok("deny: file outside the workspace not written", !existsSync(outside));
  ok("deny: the model is told why", /^Denied: .*outside the workspace/i.test(g.seen[1].body.input[0].output)); }

// 4. a tool the agent was not given is refused even if the model asks for it
{ const g = fakeGrok([call("r1", "c1", "Bash", { command: "echo hacked > hacked.txt" }), msg("r2", "ok")]);
  await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g.fetch, cwd: W, tools: ["Read"], canUseTool: brainGate(W) } }));
  ok("undeclared tool refused, nothing ran", !existsSync(path.join(W, "hacked.txt")) && /not available/.test(g.seen[1].body.input[0].output)); }

// 5. Edit: exact, unique, and helpful errors
{ mkdirSync(path.join(W, "ed"), { recursive: true }); writeFileSync(path.join(W, "ed/a.txt"), "one two two");
  ok("edit: not found explained", /not found/.test(await runLocalTool("Edit", { file_path: "ed/a.txt", old_string: "three", new_string: "3" }, W)));
  ok("edit: ambiguous refused", /appears 2 times/.test(await runLocalTool("Edit", { file_path: "ed/a.txt", old_string: "two", new_string: "2" }, W)));
  await runLocalTool("Edit", { file_path: "ed/a.txt", old_string: "one", new_string: "1" }, W);
  ok("edit: unique replaced", readFileSync(path.join(W, "ed/a.txt"), "utf8") === "1 two two");
  await runLocalTool("Edit", { file_path: "ed/a.txt", old_string: "two", new_string: "2", replace_all: true }, W);
  ok("edit: replace_all", readFileSync(path.join(W, "ed/a.txt"), "utf8") === "1 2 2");
  ok("edit: \"$&\" in new text is written literally", (await runLocalTool("Edit", { file_path: "ed/a.txt", old_string: "1", new_string: "$&x" }, W), readFileSync(path.join(W, "ed/a.txt"), "utf8") === "$&x 2 2")); }

// 6. Read, Glob, Grep
{ writeFileSync(path.join(W, "ed/lines.txt"), "a\nb\nc\nd\n");
  const r = await runLocalTool("Read", { file_path: "ed/lines.txt", offset: 2, limit: 2 }, W);
  ok("read: offset and limit, numbered lines", /^\s+2\tb\n\s+3\tc/.test(r) && !/\td$/m.test(r.split("\n").slice(0, 2).join("\n")));
  ok("glob: finds files", /ed\/lines\.txt/.test(await runLocalTool("Glob", { pattern: "**/*.txt" }, W)));
  ok("grep: files_with_matches", /lines\.txt/.test(await runLocalTool("Grep", { pattern: "^c$" }, W)));
  ok("grep: content mode gives line numbers", /lines\.txt:3:c/.test(await runLocalTool("Grep", { pattern: "^c$", output_mode: "content" }, W)));
  ok("read: binary file not dumped", (writeFileSync(path.join(W, "ed/b.bin"), Buffer.from([0, 1, 2])), /Binary file/.test(await runLocalTool("Read", { file_path: "ed/b.bin" }, W)))); }

// 7. Bash runs in the working folder and reports the exit code; a timeout kills it
{ const r = await runLocalTool("Bash", { command: "pwd; echo hi; exit 3" }, W);
  ok("bash: runs in the workspace, output and exit code", r.includes(W) && /hi/.test(r) && /\[exit 3\]/.test(r));
  const t = await runLocalTool("Bash", { command: "sleep 5", timeout: 1000 }, W);
  ok("bash: timeout kills the command", /killed after 1000 ms/.test(t)); }

// 8. maxTurns stops a loop that never ends
{ const g = fakeGrok(Array.from({ length: 5 }, (_, i) => call("r" + i, "c" + i, "Read", { file_path: "ed/lines.txt" })));
  const out = await collect(query({ prompt: "loop", options: { apiKey: "k", fetch: g.fetch, cwd: W, tools: ["Read"], maxTurns: 3, canUseTool: brainGate(W) } }));
  ok("max turns: stops after 3 requests with error_max_turns", g.seen.length === 3 && out.at(-1).subtype === "error_max_turns"); }

// 9. web search is server-side, offered only to web agents, and shown on the stage
{ const g = fakeGrok([{ id: "r1", output: [{ type: "web_search_call", id: "ws1", action: { type: "search", query: "Cannes Lions 2026 grand prix" } }, { type: "message", content: [{ type: "output_text", text: "Found it." }] }] }]);
  const peeks = []; const out = await collect(query({ prompt: "search", options: { apiKey: "k", fetch: g.fetch, tools: ["WebSearch", "WebFetch"], canUseTool: async (n, i) => { peeks.push(n + ":" + i.query); return { behavior: "allow", updatedInput: i }; } } }));
  ok("web: web_search tool sent to xAI", g.seen[0].body.tools.some((t) => t.type === "web_search"));
  ok("web: the search is passed to canUseTool for the stage peek", peeks[0] === "WebSearch:Cannes Lions 2026 grand prix");
  ok("web: shown as a WebSearch tool_use (Scout reads this)", out[0].message.content.some((b) => b.name === "WebSearch" && b.input.query));
  const g2 = fakeGrok([msg("r1", "no web")]); await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g2.fetch, tools: ["Read"], cwd: W } }));
  ok("web: not offered to agents without web", !g2.seen[0].body.tools.some((t) => t.type === "web_search")); }

// 10. fallbacks: web_search refused next to functions; previous_response_id refused
{ const g = fakeGrok([{ status: 400, text: "web_search cannot be combined with function tools" }, msg("r1", "ok")]);
  const out = await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g.fetch, cwd: W, tools: ["Read", "WebSearch"] } }));
  ok("fallback: retries without web_search", g.seen.length === 2 && !g.seen[1].body.tools.some((t) => t.type === "web_search") && out.at(-1).subtype === "success");
  const g2 = fakeGrok([call("r1", "c1", "Read", { file_path: "ed/lines.txt" }), { status: 404, text: "previous_response not found" }, msg("r2", "ok")]);
  const out2 = await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g2.fetch, cwd: W, tools: ["Read"], canUseTool: brainGate(W) } }));
  const resent = g2.seen[2].body;
  ok("fallback: resends the whole conversation without previous_response_id", !resent.previous_response_id && resent.input.some((x) => x.role === "user") && resent.input.some((x) => x.type === "function_call_output") && out2.at(-1).subtype === "success"); }

// 11. errors: rate limit retried, bad key explained, missing key explained
{ const g = fakeGrok([{ status: 429, retryAfter: "0" }, msg("r1", "after retry")]);
  const out = await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g.fetch } }));
  ok("429 retried, then success", g.seen.length === 2 && out.at(-1).subtype === "success");
  const g2 = fakeGrok([{ status: 401, text: "bad key" }]); let e2 = null;
  try { await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g2.fetch } })); } catch (e) { e2 = e; }
  ok("401 gives a clear message", e2 && /npm run grok-key/.test(e2.message));
  const saved = process.env.XAI_API_KEY; delete process.env.XAI_API_KEY; process.env.CEREBRO_GROK_KEY_FILE = "/nonexistent";
  let e3 = null; try { await collect(query({ prompt: "x", options: {} })); } catch (e) { e3 = e; }
  ok("no key: clear instruction", e3 && /npm run grok-key/.test(e3.message)); if (saved) process.env.XAI_API_KEY = saved; }

// 12. bad JSON arguments from the model are bounced back, not executed
{ const g = fakeGrok([{ id: "r1", output: [{ type: "function_call", call_id: "c1", name: "Write", arguments: "{not json" }] }, msg("r2", "ok")]);
  await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g.fetch, cwd: W, tools: ["Write"], canUseTool: brainGate(W) } }));
  ok("bad arguments: model asked to resend", /not valid JSON/.test(g.seen[1].body.input[0].output)); }

// 13. usage is counted (for cost tracking)
{ const g = fakeGrok([call("r1", "c1", "Read", { file_path: "ed/lines.txt" }), msg("r2", "ok")]);
  const out = await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g.fetch, cwd: W, tools: ["Read"], canUseTool: brainGate(W) } }));
  const u = out.at(-1).usage; ok("usage: tokens and requests summed", u.requests === 2 && u.input_tokens === 150 && u.output_tokens === 30); }

// 14. custom in-process tools (Karsa's dispatch_agents): offered under the mcp__<server>__<tool> name, gated, run, result returned
{ const SCHEMA = { type: "object", required: ["jobs"], properties: { jobs: { type: "array", items: { type: "object", properties: { agent: { type: "string" }, task: { type: "string" } } } } } };
  const got = []; const srv = createSdkMcpServer({ name: "karsa", tools: [tool("dispatch_agents", "Start agents now.", SCHEMA, async (a) => { got.push(a); return { content: [{ type: "text", text: JSON.stringify({ started: a.jobs.map((j) => j.agent).concat("GD") }) }] }; })] });
  ok("custom: createSdkMcpServer has the Claude SDK shape", srv.type === "sdk" && srv.name === "karsa" && srv.tools[0].name === "dispatch_agents");
  let bad = null; try { tool("x", "y", { a: 1 }, async () => {}); } catch (e) { bad = e; }
  ok("custom: tool() refuses a schema that is not a JSON Schema object (e.g. a zod shape)", bad && /JSON Schema/.test(bad.message));
  const jobs = [{ agent: "KT", task: "Write the copy" }, { agent: "EG", task: "Write the shot records" }];
  const g = fakeGrok([call("r1", "c1", "mcp__karsa__dispatch_agents", { jobs }), msg("r2", "Dispatched.")]); const gate = [];
  const out = await collect(query({ prompt: "plan", options: { apiKey: "k", fetch: g.fetch, cwd: W, tools: [], mcpServers: { karsa: srv }, canUseTool: async (n, i) => { gate.push(n); return { behavior: "allow", updatedInput: i }; } } }));
  const offered = g.seen[0].body.tools.find((t) => t.name === "mcp__karsa__dispatch_agents");
  ok("custom: offered to Grok as a function with its JSON Schema", offered && offered.type === "function" && JSON.stringify(offered.parameters) === JSON.stringify(SCHEMA) && offered.description === "Start agents now.");
  ok("custom: canUseTool sees the full tool name (the brain's dispatch peek)", gate[0] === "mcp__karsa__dispatch_agents");
  ok("custom: handler ran with the model's arguments", got.length === 1 && got[0].jobs[1].agent === "EG");
  ok("custom: handler's text goes back to Grok as the call output", g.seen[1].body.input[0].call_id === "c1" && g.seen[1].body.input[0].output === JSON.stringify({ started: ["KT", "EG", "GD"] }));
  ok("custom: shown on the stage as a tool_use", out.some((m) => m.type === "assistant" && m.message.content.some((b) => b.type === "tool_use" && b.name === "mcp__karsa__dispatch_agents")) && out.at(-1).subtype === "success");
  const g2 = fakeGrok([call("r1", "c1", "mcp__karsa__dispatch_agents", { jobs: [] }), msg("r2", "ok")]);
  const errSrv = createSdkMcpServer({ name: "karsa", tools: [tool("dispatch_agents", "d", SCHEMA, async () => ({ content: [{ type: "text", text: "No jobs given." }], isError: true }))] });
  await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g2.fetch, mcpServers: { karsa: errSrv } } }));
  ok("custom: isError comes back as an Error: output", g2.seen[1].body.input[0].output === "Error: No jobs given.");
  const g3 = fakeGrok([call("r1", "c1", "mcp__karsa__dispatch_agents", { jobs }), msg("r2", "ok")]); let ran = 0;
  const cnt = createSdkMcpServer({ name: "karsa", tools: [tool("dispatch_agents", "d", SCHEMA, async () => { ran++; return { content: [{ type: "text", text: "x" }] }; })] });
  await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g3.fetch, mcpServers: { karsa: cnt }, canUseTool: async () => ({ behavior: "deny", message: "not in this run" }) } }));
  ok("custom: a denied call is not run", ran === 0 && /^Denied: not in this run/.test(g3.seen[1].body.input[0].output));
  const g4 = fakeGrok([call("r1", "c1", "mcp__karsa__dispatch_agents", { jobs }), msg("r2", "ok")]);
  const boom = createSdkMcpServer({ name: "karsa", tools: [tool("dispatch_agents", "d", SCHEMA, async () => { throw new Error("chain busy"); })] });
  await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g4.fetch, mcpServers: { karsa: boom } } }));
  ok("custom: a handler that throws gives an Error: output, the run goes on", g4.seen[1].body.input[0].output === "Error: chain busy");
  const g5 = fakeGrok([call("r1", "c1", "mcp__karsa__dispatch_agents", { jobs }), msg("r2", "ok")]);
  await collect(query({ prompt: "x", options: { apiKey: "k", fetch: g5.fetch, tools: ["Read"], cwd: W } }));
  ok("custom: not offered or run when the agent has no such server", !g5.seen[0].body.tools.some((t) => t.name === "mcp__karsa__dispatch_agents") && /not available to this agent/.test(g5.seen[1].body.input[0].output)); }

ok("readOutput tolerates an empty reply", readOutput({}).text === "" && readOutput({ output_text: "x" }).text === "x");
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
