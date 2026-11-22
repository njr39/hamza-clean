// Grok engine for Hamza's agents (22 Nov 2026). Replaces @anthropic-ai/claude-agent-sdk.
// It speaks the same query({ prompt, options }) shape the brain already uses, so brain.mjs, scout.mjs, the tool fences
// (tools.mjs via canUseTool), Banna's snapshot/rollback and the live stage events all keep working unchanged.
//
// How it works: a loop on the xAI Responses API (POST /v1/responses). The model asks for tools; this file runs them here
// on the Mac (Read, Write, Edit, Glob, Grep, Bash), always asking canUseTool first, sends the results back, and repeats
// until the model answers or maxTurns is reached. Web search runs on xAI's side (server-side "web_search" tool).
//
// Custom in-process tools (e.g. Karsa's dispatch_agents): createSdkMcpServer() + tool(), passed as options.mcpServers, exactly like the
// Claude SDK. The model sees them as mcp__<server>__<tool>; canUseTool is asked first; parameters are plain JSON Schema.
// Key: XAI_API_KEY, or the file .cerebro-grok-key (npm run grok-key). Model: CEREBRO_GROK_MODEL (default grok-4.7).
// Messages yielded (the subset of the Claude SDK the brain reads):
//   { type: "assistant", message: { content: [ {type:"text",text} | {type:"tool_use",id,name,input} ] } }
//   { type: "result", subtype: "success" | "error_max_turns" | "error_during_execution", result, usage }
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, readdirSync, globSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";

export const GROK_KEY_FILE = process.env.CEREBRO_GROK_KEY_FILE || ".cerebro-grok-key";
export const GROK_MODEL = process.env.CEREBRO_GROK_MODEL || "grok-4.7";
const BASE_URL = (process.env.CEREBRO_GROK_BASE_URL || "https://api.x.ai/v1").replace(/\/+$/, "");
const REQUEST_TIMEOUT_MS = Number(process.env.CEREBRO_GROK_TIMEOUT_MS) || 300000;
const MAX_TOOL_OUTPUT = 30000;            // characters of one tool result sent back to the model
const LOCAL_TOOLS = ["Read", "Write", "Edit", "Glob", "Grep", "Bash"];
const WEB_TOOLS = ["WebSearch", "WebFetch"];

export function grokKey() {
  if (process.env.XAI_API_KEY) return process.env.XAI_API_KEY.trim();
  try { return existsSync(GROK_KEY_FILE) ? readFileSync(GROK_KEY_FILE, "utf8").trim() : ""; } catch { return ""; }
}

// ---------- custom in-process tools (the Claude SDK's createSdkMcpServer / tool, same call shape)
export function tool(name, description, parameters, handler) {
  if (!parameters || parameters.type !== "object") throw new Error(`tool ${name}: parameters must be a JSON Schema object ({ type: "object", properties: {...} })`);
  return { name, description, parameters, handler };
}
export function createSdkMcpServer({ name, version = "1.0.0", tools = [] }) { return { type: "sdk", name, version, tools }; }
function customTools(mcpServers) {
  const map = new Map();
  for (const [server, def] of Object.entries(mcpServers || {})) for (const t of def?.tools || []) {
    const full = `mcp__${server}__${t.name}`;
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(full)) throw new Error(`custom tool name ${full} is not allowed (letters, digits, _ and -, at most 64)`);
    map.set(full, t);
  }
  return map;
}

// ---------- tool definitions sent to Grok (same names and inputs as the Claude tools, so tools.mjs checks them as before)
const SCHEMAS = {
  Read: { description: "Read a text file. Returns numbered lines. Use offset/limit for long files.",
    parameters: { type: "object", properties: { file_path: { type: "string", description: "Path, relative to the working folder or absolute" },
      offset: { type: "integer", description: "First line to read (1-based)" }, limit: { type: "integer", description: "Number of lines (default 2000)" } }, required: ["file_path"] } },
  Write: { description: "Create or overwrite a text file with the given content. Folders are created as needed.",
    parameters: { type: "object", properties: { file_path: { type: "string" }, content: { type: "string" } }, required: ["file_path", "content"] } },
  Edit: { description: "Replace exact text in a file. old_string must match exactly once unless replace_all is true. Read the file first.",
    parameters: { type: "object", properties: { file_path: { type: "string" }, old_string: { type: "string" }, new_string: { type: "string" },
      replace_all: { type: "boolean" } }, required: ["file_path", "old_string", "new_string"] } },
  Glob: { description: "Find files by glob pattern, e.g. **/*.html. Returns matching paths.",
    parameters: { type: "object", properties: { pattern: { type: "string" }, path: { type: "string", description: "Folder to search (default: working folder)" } }, required: ["pattern"] } },
  Grep: { description: "Search file contents with a regular expression.",
    parameters: { type: "object", properties: { pattern: { type: "string" }, path: { type: "string" }, glob: { type: "string", description: "Only files matching this glob, e.g. *.js" },
      output_mode: { type: "string", enum: ["files_with_matches", "content", "count"] }, "-i": { type: "boolean", description: "Case-insensitive" } }, required: ["pattern"] } },
  Bash: { description: "Run a shell command in the working folder. Returns output and exit code.",
    parameters: { type: "object", properties: { command: { type: "string" }, timeout: { type: "integer", description: "Milliseconds, max 600000 (default 120000)" } }, required: ["command"] } },
};

const clip = (s, n = MAX_TOOL_OUTPUT) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n) + `\n… (cut: ${s.length - n} more characters)` : s; };
const SKIP_DIRS = new Set(["node_modules", ".git"]);

function listFiles(root, pattern = "**/*") {
  try { return globSync(pattern, { cwd: root, exclude: (p) => SKIP_DIRS.has(path.basename(String(p))) }).map(String); }
  catch { // fallback walker if this Node has no globSync
    const out = []; const walk = (d, rel) => { for (const n of readdirSync(d)) { if (SKIP_DIRS.has(n)) continue; const a = path.join(d, n), r = rel ? rel + "/" + n : n;
      try { statSync(a).isDirectory() ? walk(a, r) : out.push(r); } catch {} if (out.length > 5000) return; } };
    walk(root, ""); return out;
  }
}

// ---------- the local tools (they only run after canUseTool allowed them)
export async function runLocalTool(name, input, cwd) {
  const abs = (p) => path.resolve(cwd, String(p || ""));
  if (name === "Read") {
    const f = abs(input.file_path); const st = statSync(f);
    if (st.isDirectory()) return `Error: ${input.file_path} is a folder. Use Glob to list it.`;
    const buf = readFileSync(f); if (buf.includes(0)) return `Binary file, ${buf.length} bytes. Not shown.`;
    const lines = buf.toString("utf8").split("\n"); const from = Math.max(1, Number(input.offset) || 1), n = Math.max(1, Number(input.limit) || 2000);
    const part = lines.slice(from - 1, from - 1 + n).map((l, i) => `${String(from + i).padStart(6)}\t${l.length > 2000 ? l.slice(0, 2000) + "…" : l}`).join("\n");
    return part + (from - 1 + n < lines.length ? `\n… (${lines.length - (from - 1 + n)} more lines; use offset)` : "");
  }
  if (name === "Write") {
    const f = abs(input.file_path); mkdirSync(path.dirname(f), { recursive: true });
    writeFileSync(f, String(input.content ?? "")); return `Wrote ${input.file_path} (${Buffer.byteLength(String(input.content ?? ""))} bytes).`;
  }
  if (name === "Edit") {
    const f = abs(input.file_path); const s = readFileSync(f, "utf8"), o = String(input.old_string ?? ""), nw = String(input.new_string ?? "");
    if (!o) return "Error: old_string is empty.";
    const count = s.split(o).length - 1;
    if (count === 0) return "Error: old_string was not found in the file. Read the file and copy the text exactly.";
    if (count > 1 && !input.replace_all) return `Error: old_string appears ${count} times. Add more surrounding text so it is unique, or set replace_all.`;
    writeFileSync(f, input.replace_all ? s.split(o).join(nw) : s.replace(o, () => nw)); return `Edited ${input.file_path} (${input.replace_all ? count : 1} replacement${(input.replace_all ? count : 1) > 1 ? "s" : ""}).`;
  }
  if (name === "Glob") {
    const base = input.path ? abs(input.path) : cwd; const hits = listFiles(base, String(input.pattern || "**/*"));
    return hits.length ? clip(hits.slice(0, 500).join("\n") + (hits.length > 500 ? `\n… ${hits.length - 500} more` : "")) : "No files matched.";
  }
  if (name === "Grep") {
    const base = input.path ? abs(input.path) : cwd; let re;
    try { re = new RegExp(String(input.pattern), input["-i"] ? "i" : ""); } catch (e) { return `Error: bad regular expression: ${e.message}`; }
    let files; try { files = statSync(base).isFile() ? [""] : listFiles(base, input.glob ? `**/${input.glob}` : "**/*"); } catch (e) { return `Error: ${e.message}`; }
    const mode = input.output_mode || "files_with_matches", out = []; let total = 0;
    for (const rel of files) {
      const f = rel ? path.join(base, rel) : base; let buf; try { const st = statSync(f); if (!st.isFile() || st.size > 2e6) continue; buf = readFileSync(f); } catch { continue; }
      if (buf.includes(0)) continue; const lines = buf.toString("utf8").split("\n"); let c = 0;
      lines.forEach((l, i) => { if (re.test(l)) { c++; if (mode === "content" && out.length < 400) out.push(`${rel || path.basename(base)}:${i + 1}:${l.slice(0, 400)}`); } });
      if (c) { total += c; if (mode === "files_with_matches") out.push(rel || path.basename(base)); if (mode === "count") out.push(`${rel || path.basename(base)}:${c}`); }
      if (out.length >= 400) break;
    }
    return out.length ? clip(out.join("\n")) : "No matches.";
  }
  if (name === "Bash") {
    const ms = Math.min(600000, Math.max(1000, Number(input.timeout) || 120000));
    return await new Promise((resolve) => {
      let out = "", done = false; const child = spawn("/bin/bash", ["-c", String(input.command || "")], { cwd, env: process.env });
      const add = (d) => { out += d; if (out.length > MAX_TOOL_OUTPUT * 2) out = out.slice(-MAX_TOOL_OUTPUT * 2); };
      child.stdout.on("data", add); child.stderr.on("data", add);
      const timer = setTimeout(() => { if (!done) { child.kill("SIGKILL"); } }, ms);
      child.on("close", (code, sig) => { done = true; clearTimeout(timer);
        resolve(clip(out.trim() || "(no output)", MAX_TOOL_OUTPUT) + `\n[exit ${sig === "SIGKILL" ? `killed after ${ms} ms` : code}]`); });
      child.on("error", (e) => { done = true; clearTimeout(timer); resolve(`Error: ${e.message}`); });
    });
  }
  return `Error: unknown tool ${name}.`;
}

// ---------- one HTTP call to xAI, with retries on rate limits and server errors
async function callGrok(body, { key, fetchImpl = fetch, signal } = {}) {
  let wait = 2000;
  for (let attempt = 1; ; attempt++) {
    let r;
    try {
      r = await fetchImpl(`${BASE_URL}/responses`, { method: "POST", signal: signal || AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` }, body: JSON.stringify(body) });
    } catch (e) {
      if (attempt < 3) { await new Promise((ok) => setTimeout(ok, wait)); wait *= 2.5; continue; }
      throw new Error(`Grok could not be reached: ${e.message}`);
    }
    if (r.ok) return await r.json();
    const text = await r.text().catch(() => "");
    if ((r.status === 429 || r.status >= 500) && attempt < 3) {
      const ra = Number(r.headers?.get?.("retry-after")); await new Promise((ok) => setTimeout(ok, ra > 0 ? Math.min(ra * 1000, 30000) : wait)); wait *= 2.5; continue;
    }
    const err = new Error(r.status === 401 ? "Grok refused the API key. Run npm run grok-key again." : `Grok answered ${r.status}: ${text.slice(0, 300)}`);
    err.status = r.status; err.body = text; throw err;
  }
}

// Reads one Responses API result into: text, local function calls, server-side search calls.
export function readOutput(resp) {
  let text = ""; const calls = [], searches = [];
  for (const it of resp?.output || []) {
    if (it.type === "message") for (const c of it.content || []) { if (c.type === "output_text" || c.type === "text") text += c.text || ""; }
    else if (it.type === "function_call") calls.push({ id: it.call_id || it.id, name: it.name, args: it.arguments });
    else if (/search|browse|open_page/i.test(String(it.type))) searches.push({ id: it.id, query: it.action?.query || it.query || it.action?.url || it.url || "" });
  }
  if (!text && typeof resp?.output_text === "string") text = resp.output_text;
  return { text, calls, searches };
}

// ---------- query(): the drop-in for the Claude Agent SDK
export async function* query({ prompt, options = {} }) {
  const key = options.apiKey || grokKey();
  if (!key) throw new Error("No Grok API key on this Mac. Run npm run grok-key, then restart the brain.");
  const fetchImpl = options.fetch || fetch, cwd = options.cwd || process.cwd(), model = options.model || GROK_MODEL;
  const wanted = options.tools || [];
  const local = wanted.filter((t) => LOCAL_TOOLS.includes(t)), web = wanted.some((t) => WEB_TOOLS.includes(t));
  const maxTurns = Math.max(1, Number(options.maxTurns) || 40), canUseTool = options.canUseTool;
  const custom = customTools(options.mcpServers);
  let withWeb = web, chained = true;
  const toolList = () => [...local.map((n) => ({ type: "function", name: n, description: SCHEMAS[n].description, parameters: SCHEMAS[n].parameters })),
    ...[...custom].map(([full, t]) => ({ type: "function", name: full, description: t.description, parameters: t.parameters })), ...(withWeb ? [{ type: "web_search" }] : [])];
  const transcript = [...(options.systemPrompt ? [{ role: "system", content: String(options.systemPrompt) }] : []), { role: "user", content: String(prompt) }];
  let next = transcript.slice(), prevId = null, lastText = "", turns = 0;
  const usage = { input_tokens: 0, output_tokens: 0, requests: 0 };

  while (true) {
    turns++;
    const body = { model, input: chained && prevId ? next : transcript, ...(toolList().length ? { tools: toolList() } : {}), ...(chained && prevId ? { previous_response_id: prevId } : {}) };
    let resp;
    try { resp = await callGrok(body, { key, fetchImpl }); }
    catch (e) {
      // web_search together with our own functions refused: carry on without server-side search
      if (e.status === 400 && withWeb && local.length && /tool|web_search/i.test(e.body || "")) { withWeb = false; console.log("[grok] web_search refused next to function tools; continuing without it"); turns--; continue; }
      // the chain id refused (expired or not stored): resend the whole conversation instead
      if ((e.status === 400 || e.status === 404) && chained && prevId && /previous_response|not found|response/i.test(e.body || "")) { chained = false; console.log("[grok] previous_response_id refused; resending the full conversation"); turns--; continue; }
      yield { type: "result", subtype: "error_during_execution", result: lastText, error: e.message, usage }; throw e;
    }
    usage.requests++; usage.input_tokens += resp.usage?.input_tokens || resp.usage?.prompt_tokens || 0; usage.output_tokens += resp.usage?.output_tokens || resp.usage?.completion_tokens || 0;
    prevId = resp.id || null;
    for (const it of resp.output || []) transcript.push(it);
    const { text, calls, searches } = readOutput(resp);
    const content = [];
    if (text) { content.push({ type: "text", text }); lastText = text; }
    for (const s of searches) { content.push({ type: "tool_use", id: s.id || `ws_${turns}`, name: "WebSearch", input: { query: s.query } });
      if (canUseTool) try { await canUseTool("WebSearch", { query: s.query }); } catch {} }   // lets the brain show "Searching: …" on the stage
    const parsed = calls.map((c) => { let input = {}; try { input = typeof c.args === "string" ? JSON.parse(c.args || "{}") : (c.args || {}); } catch { input = { _bad: String(c.args).slice(0, 200) }; } return { ...c, input }; });
    for (const c of parsed) content.push({ type: "tool_use", id: c.id, name: c.name, input: c.input });
    if (content.length) yield { type: "assistant", message: { role: "assistant", content } };
    if (!parsed.length) { yield { type: "result", subtype: "success", result: lastText, usage, num_turns: turns }; return; }
    if (turns >= maxTurns) { yield { type: "result", subtype: "error_max_turns", result: lastText, usage, num_turns: turns }; return; }

    next = [];
    for (const c of parsed) {
      let output;
      if (c.input._bad !== undefined) output = "Error: the tool arguments were not valid JSON. Send them again.";
      else if (!local.includes(c.name) && !custom.has(c.name)) output = `Error: ${c.name} is not available to this agent.`;
      else {
        let decision = { behavior: "allow", updatedInput: c.input };
        if (canUseTool) try { decision = (await canUseTool(c.name, c.input)) || decision; } catch (e) { decision = { behavior: "deny", message: e.message }; }
        if (decision.behavior !== "allow") output = `Denied: ${decision.message || "not allowed"}`;
        else if (custom.has(c.name)) {
          try { const r = await custom.get(c.name).handler(decision.updatedInput || c.input);
            const t = (r?.content || []).filter((x) => x.type === "text").map((x) => x.text).join("\n") || (typeof r === "string" ? r : JSON.stringify(r ?? ""));
            output = r?.isError ? `Error: ${t}` : t; } catch (e) { output = `Error: ${e.message}`; }
        }
        else { try { output = await runLocalTool(c.name, decision.updatedInput || c.input, cwd); } catch (e) { output = `Error: ${e.message}`; } }
      }
      const item = { type: "function_call_output", call_id: c.id, output: clip(output) };
      next.push(item); transcript.push(item);
    }
  }
}
