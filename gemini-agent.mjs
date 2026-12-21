// Google Gemini engine for Hamza's agents (21 Dec 2026).
// Drop-in replacement for @anthropic-ai/claude-agent-sdk and grok-agent.mjs:
// speaks the same query({ prompt, options }), createSdkMcpServer(), and tool() interface
// so brain.mjs, tools.mjs (canUseTool fences), and live stage events work end-to-end on Google Gemini.
//
// Key: GEMINI_API_KEY (or GOOGLE_API_KEY) env var, or optional .hamza-gemini-key file.
// NEVER hardcode or commit any API key. Passed via x-goog-api-key header (never in URL).
// Model: GEMINI_MODEL (or HAMZA_GEMINI_MODEL), default "gemini-2.5-pro".
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";

export const GEMINI_KEY_FILE = process.env.HAMZA_GEMINI_KEY_FILE || ".hamza-gemini-key";
export const GEMINI_MODEL = process.env.GEMINI_MODEL || process.env.HAMZA_GEMINI_MODEL || "gemini-2.5-pro";
const BASE_URL = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta").replace(/\/+$/, "");
const REQUEST_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 300000;
const MAX_TOOL_OUTPUT = 30000;
const LOCAL_TOOLS = ["Read", "Write", "Edit", "Glob", "Grep", "Bash"];
const WEB_TOOLS = ["WebSearch", "WebFetch"];

export function geminiKey(env = process.env) {
  if (env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim()) return env.GEMINI_API_KEY.trim();
  if (env.GOOGLE_API_KEY && env.GOOGLE_API_KEY.trim()) return env.GOOGLE_API_KEY.trim();
  if (env === process.env) {
    try { return existsSync(GEMINI_KEY_FILE) ? readFileSync(GEMINI_KEY_FILE, "utf8").trim() : ""; } catch { return ""; }
  }
  return "";
}

// ---------- custom in-process tools (same call shape as Claude SDK / grok-agent.mjs)
export function tool(name, description, parameters, handler) {
  if (!parameters || parameters.type !== "object") {
    throw new Error(`tool ${name}: parameters must be a JSON Schema object ({ type: "object", properties: {...} })`);
  }
  return { name, description, parameters, handler };
}

export function createSdkMcpServer({ name, version = "1.0.0", tools = [] }) {
  return { type: "sdk", name, version, tools };
}

function customTools(mcpServers) {
  const map = new Map();
  for (const [server, def] of Object.entries(mcpServers || {})) {
    for (const t of def?.tools || []) {
      const full = `mcp__${server}__${t.name}`;
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(full)) {
        throw new Error(`custom tool name ${full} is not allowed (letters, digits, _ and -, at most 64)`);
      }
      map.set(full, t);
    }
  }
  return map;
}

// Sanitize JSON Schema for Gemini functionDeclarations (strips unsupported keys like additionalProperties/$schema).
export function sanitizeGeminiSchema(schema) {
  if (!schema || typeof schema !== "object") return { type: "object", properties: {} };
  const out = {};
  if (schema.type) out.type = Array.isArray(schema.type) ? schema.type.find((t) => t !== "null") || "string" : schema.type;
  if (schema.description) out.description = String(schema.description);
  if (Array.isArray(schema.enum)) out.enum = schema.enum;
  if (schema.properties && typeof schema.properties === "object") {
    out.properties = {};
    for (const [k, v] of Object.entries(schema.properties)) out.properties[k] = sanitizeGeminiSchema(v);
  }
  if (Array.isArray(schema.required) && schema.required.length) out.required = schema.required;
  if (schema.items) out.items = sanitizeGeminiSchema(schema.items);
  return out;
}

// ---------- local tool schemas (same names & inputs as tools.mjs expects)
const SCHEMAS = {
  Read: {
    description: "Read a text file. Returns numbered lines. Use offset/limit for long files.",
    parameters: {
      type: "object",
      properties: {
        file_path: { type: "string", description: "Path, relative to the working folder or absolute" },
        offset: { type: "integer", description: "First line to read (1-based)" },
        limit: { type: "integer", description: "Number of lines (default 2000)" },
      },
      required: ["file_path"],
    },
  },
  Write: {
    description: "Create or overwrite a text file with the given content. Folders are created as needed.",
    parameters: {
      type: "object",
      properties: {
        file_path: { type: "string", description: "Path to write" },
        content: { type: "string", description: "Full file content" },
      },
      required: ["file_path", "content"],
    },
  },
  Edit: {
    description: "Replace exact text inside an existing file.",
    parameters: {
      type: "object",
      properties: {
        file_path: { type: "string", description: "Path to edit" },
        old_string: { type: "string", description: "Exact text to replace" },
        new_string: { type: "string", description: "Replacement text" },
        replace_all: { type: "boolean", description: "Replace every occurrence (default false)" },
      },
      required: ["file_path", "old_string", "new_string"],
    },
  },
  Glob: {
    description: "List files matching a glob pattern.",
    parameters: {
      type: "object",
      properties: {
        pattern: { type: "string", description: "Glob pattern" },
        path: { type: "string", description: "Base directory (optional)" },
      },
      required: ["pattern"],
    },
  },
  Grep: {
    description: "Search file contents for a regex pattern.",
    parameters: {
      type: "object",
      properties: {
        pattern: { type: "string", description: "Regex pattern" },
        path: { type: "string", description: "File or directory to search" },
      },
      required: ["pattern"],
    },
  },
  Bash: {
    description: "Run a shell command in the working folder.",
    parameters: {
      type: "object",
      properties: {
        command: { type: "string", description: "Shell command to execute" },
        timeout: { type: "integer", description: "Timeout in ms (default 120000)" },
      },
      required: ["command"],
    },
  },
};

const clip = (s, n = MAX_TOOL_OUTPUT) => (s.length > n ? s.slice(0, n) + `\n...[truncated ${s.length - n} chars]` : s);

export async function runLocalTool(name, input = {}, cwd = process.cwd()) {
  const abs = (p) => path.resolve(cwd, String(p || ""));
  if (name === "Read") {
    const file = abs(input.file_path);
    if (!existsSync(file)) return `Error: file not found: ${input.file_path}`;
    const lines = readFileSync(file, "utf8").split("\n");
    const off = Math.max(1, Number(input.offset) || 1);
    const lim = Math.max(1, Number(input.limit) || 2000);
    return clip(lines.slice(off - 1, off - 1 + lim).map((l, i) => `${off + i}\t${l}`).join("\n"));
  }
  if (name === "Write") {
    const file = abs(input.file_path);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, String(input.content ?? ""), "utf8");
    return `Wrote ${file} (${Buffer.byteLength(String(input.content ?? ""), "utf8")} bytes).`;
  }
  if (name === "Edit") {
    const file = abs(input.file_path);
    if (!existsSync(file)) return `Error: file not found: ${input.file_path}`;
    const cur = readFileSync(file, "utf8");
    const oldS = String(input.old_string ?? ""), newS = String(input.new_string ?? "");
    if (!oldS || !cur.includes(oldS)) return "Error: old_string not found in file.";
    const next = input.replace_all ? cur.split(oldS).join(newS) : cur.replace(oldS, newS);
    writeFileSync(file, next, "utf8");
    return `Edited ${file}.`;
  }
  if (name === "Glob") {
    const base = input.path ? abs(input.path) : cwd;
    try {
      const pat = String(input.pattern || "*");
      const escRe = pat.replace(/[.+^$|()[\]\\]/g, "\\$&").replace(/\*\*/g, ".*").replace(/\*/g, "[^/]*").replace(/\?/g, ".");
      const re = new RegExp("^" + escRe + "$");
      const files = [];
      const walk = (dir) => {
        if (files.length >= 500) return;
        let ents; try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const e of ents) {
          if (e.name === ".git" || e.name === "node_modules") continue;
          const full = path.join(dir, e.name);
          const rel = path.relative(base, full).replace(/\\/g, "/");
          if (e.isDirectory()) { walk(full); continue; }
          if (re.test(rel) || re.test(e.name)) files.push(rel);
          if (files.length >= 500) break;
        }
      };
      walk(base);
      return clip(files.join("\n") || "(no matches)");
    } catch (e) { return `Error: ${e.message}`; }
  }
  if (name === "Grep") {
    const target = input.path ? abs(input.path) : cwd;
    const re = new RegExp(String(input.pattern || ""), "i");
    const hits = [];
    const scanFile = (f) => {
      try {
        const lines = readFileSync(f, "utf8").split("\n");
        for (let i = 0; i < lines.length && hits.length < 200; i++) {
          if (re.test(lines[i])) hits.push(`${path.relative(cwd, f)}:${i + 1}: ${lines[i]}`);
        }
      } catch {}
    };
    const walk = (p) => {
      let st; try { st = statSync(p); } catch { return; }
      if (st.isFile()) return scanFile(p);
      if (st.isDirectory()) {
        for (const e of readdirSync(p, { withFileTypes: true })) {
          if (e.name === ".git" || e.name === "node_modules") continue;
          if (hits.length >= 200) break;
          walk(path.join(p, e.name));
        }
      }
    };
    walk(target);
    return clip(hits.join("\n") || "(no matches)");
  }
  if (name === "Bash") {
    const ms = Math.min(600000, Math.max(1000, Number(input.timeout) || 120000));
    return await new Promise((resolve) => {
      let out = "", done = false;
      const child = spawn("/bin/bash", ["-c", String(input.command || "")], { cwd, env: process.env });
      const add = (d) => { out += d; if (out.length > MAX_TOOL_OUTPUT * 2) out = out.slice(-MAX_TOOL_OUTPUT * 2); };
      child.stdout.on("data", add);
      child.stderr.on("data", add);
      const timer = setTimeout(() => { if (!done) child.kill("SIGKILL"); }, ms);
      child.on("close", (code, sig) => {
        done = true; clearTimeout(timer);
        resolve(clip(out.trim() || "(no output)", MAX_TOOL_OUTPUT) + `\n[exit ${sig === "SIGKILL" ? `killed after ${ms} ms` : code}]`);
      });
      child.on("error", (e) => { done = true; clearTimeout(timer); resolve(`Error: ${e.message}`); });
    });
  }
  return `Error: unknown tool ${name}.`;
}

// ---------- build a valid Google Gemini generateContent request body
export function buildGeminiRequest({ contents, systemPrompt, functionDeclarations = [], useGoogleSearch = false, generationConfig } = {}) {
  const body = { contents };
  if (systemPrompt && String(systemPrompt).trim()) {
    body.systemInstruction = { parts: [{ text: String(systemPrompt) }] };
  }
  const tools = [];
  if (functionDeclarations.length) {
    tools.push({
      functionDeclarations: functionDeclarations.map((d) => ({
        name: d.name,
        description: d.description || "",
        parameters: sanitizeGeminiSchema(d.parameters),
      })),
    });
  }
  // Gemini does not always allow mixing google_search with functionDeclarations on all models;
  // only attach google_search when no function declarations are active or explicitly requested.
  if (useGoogleSearch && !functionDeclarations.length) {
    tools.push({ google_search: {} });
  }
  if (tools.length) body.tools = tools;
  if (generationConfig && typeof generationConfig === "object") body.generationConfig = generationConfig;
  return body;
}

// ---------- parse one Gemini generateContent response
export function readGeminiResponse(resp) {
  const cand = resp?.candidates?.[0];
  const parts = cand?.content?.parts || [];
  let text = "";
  const calls = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (typeof p?.text === "string") text += p.text;
    else if (p?.functionCall) {
      calls.push({
        id: p.functionCall.id || `gem_call_${Date.now()}_${i}`,
        name: p.functionCall.name,
        args: p.functionCall.args || {},
      });
    }
  }
  const u = resp?.usageMetadata || {};
  const usage = {
    input_tokens: u.promptTokenCount || 0,
    output_tokens: u.candidatesTokenCount || 0,
    total_tokens: u.totalTokenCount || 0,
  };
  return { text, calls, rawParts: parts, usage, finishReason: cand?.finishReason || null };
}

// ---------- one HTTP call to Google Gemini API (key in header, retries on 429/5xx)
async function callGemini(model, body, { key, fetchImpl = fetch, signal, baseUrl = BASE_URL } = {}) {
  const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
  let wait = 2000;
  for (let attempt = 1; ; attempt++) {
    let r;
    try {
      r = await fetchImpl(url, {
        method: "POST",
        signal: signal || AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
      });
    } catch (e) {
      if (attempt < 3) { await new Promise((ok) => setTimeout(ok, wait)); wait *= 2.5; continue; }
      throw new Error(`Gemini could not be reached: ${e.message}`);
    }
    if (r.ok) return await r.json();
    const text = await r.text().catch(() => "");
    if ((r.status === 429 || r.status >= 500) && attempt < 3) {
      const ra = Number(r.headers?.get?.("retry-after"));
      await new Promise((ok) => setTimeout(ok, ra > 0 ? Math.min(ra * 1000, 30000) : wait));
      wait *= 2.5;
      continue;
    }
    const err = new Error(
      r.status === 401 || r.status === 403
        ? "Gemini refused the API key. Check GEMINI_API_KEY (or GOOGLE_API_KEY) and restart Hamza."
        : `Gemini answered ${r.status}: ${text.slice(0, 300)}`
    );
    err.status = r.status;
    err.body = text;
    throw err;
  }
}

// ---------- query(): drop-in async generator for Hamza brain.mjs
export async function* query({ prompt, options = {} }) {
  const key = options.apiKey || geminiKey();
  if (!key) {
    throw new Error("No Gemini API key configured. Set GEMINI_API_KEY (or GOOGLE_API_KEY) and restart Hamza.");
  }
  const fetchImpl = options.fetch || fetch;
  const cwd = options.cwd || process.cwd();
  const model = options.model || GEMINI_MODEL;
  const baseUrl = (options.baseUrl || BASE_URL).replace(/\/+$/, "");
  const wanted = options.tools || [];
  const local = wanted.filter((t) => LOCAL_TOOLS.includes(t));
  const useGoogleSearch = wanted.some((t) => WEB_TOOLS.includes(t));
  const maxTurns = Math.max(1, Number(options.maxTurns) || 40);
  const canUseTool = options.canUseTool;
  const custom = customTools(options.mcpServers);
  const signal = options.abortController?.signal || options.signal;

  const functionDeclarations = [
    ...local.map((n) => ({ name: n, description: SCHEMAS[n].description, parameters: SCHEMAS[n].parameters })),
    ...[...custom].map(([full, t]) => ({ name: full, description: t.description, parameters: t.parameters })),
  ];

  const contents = [{ role: "user", parts: [{ text: String(prompt ?? "") }] }];
  const totalUsage = { input_tokens: 0, output_tokens: 0, total_tokens: 0 };
  let lastText = "";

  for (let turn = 1; turn <= maxTurns; turn++) {
    if (signal?.aborted) {
      yield { type: "result", subtype: "error_during_execution", result: "Aborted.", usage: totalUsage };
      return;
    }
    const body = buildGeminiRequest({
      contents,
      systemPrompt: options.systemPrompt,
      functionDeclarations,
      useGoogleSearch,
      generationConfig: options.generationConfig,
    });
    const resp = await callGemini(model, body, { key, fetchImpl, signal, baseUrl });
    const { text, calls, rawParts, usage } = readGeminiResponse(resp);
    totalUsage.input_tokens += usage.input_tokens;
    totalUsage.output_tokens += usage.output_tokens;
    totalUsage.total_tokens += usage.total_tokens;
    if (text) lastText = text;

    const assistantContent = [];
    if (text) assistantContent.push({ type: "text", text });
    for (const c of calls) assistantContent.push({ type: "tool_use", id: c.id, name: c.name, input: c.args });
    if (assistantContent.length) yield { type: "assistant", message: { content: assistantContent } };

    if (!calls.length) {
      yield { type: "result", subtype: "success", result: lastText, usage: totalUsage };
      return;
    }

    // Record model turn with rawParts so Gemini sees exact functionCall parts
    contents.push({ role: "model", parts: rawParts.length ? rawParts : calls.map((c) => ({ functionCall: { name: c.name, args: c.args } })) });

    // Execute requested tools (with canUseTool gate) and append functionResponse parts
    const responseParts = [];
    for (const c of calls) {
      let input = c.args && typeof c.args === "object" ? c.args : {};
      let resultText = "";
      if (canUseTool) {
        const dec = await canUseTool(c.name, input, { signal });
        if (!dec || dec.behavior !== "allow") {
          resultText = `Denied: ${dec?.message || "tool use not permitted"}`;
        } else if (dec.updatedInput) {
          input = dec.updatedInput;
        }
      }
      if (!resultText) {
        if (custom.has(c.name)) {
          try {
            const out = await custom.get(c.name).handler(input);
            resultText = typeof out === "string"
              ? out
              : Array.isArray(out?.content)
                ? out.content.map((x) => x.text || JSON.stringify(x)).join("\n")
                : JSON.stringify(out ?? {});
          } catch (e) {
            resultText = `Error: ${e.message}`;
          }
        } else if (local.includes(c.name)) {
          resultText = await runLocalTool(c.name, input, cwd);
        } else {
          resultText = `Error: tool ${c.name} is not enabled for this agent.`;
        }
      }
      responseParts.push({
        functionResponse: {
          name: c.name,
          response: { output: clip(String(resultText), MAX_TOOL_OUTPUT) },
        },
      });
    }
    contents.push({ role: "user", parts: responseParts });
  }

  yield { type: "result", subtype: "error_max_turns", result: lastText, usage: totalUsage };
}
