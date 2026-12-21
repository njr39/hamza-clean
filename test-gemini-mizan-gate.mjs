// Local unit & dry-run test suite for Item 1 (HAMZA-GEMINI-MIZAN-STAGE-21DEC).
// Zero live API calls, zero credentials, zero plaintext production codes.
// Run: node test-gemini-mizan-gate.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { resolveAiEngine, resolveBrainUrl } from "./engine-config.mjs";
import {
  query,
  tool,
  createSdkMcpServer,
  buildGeminiRequest,
  readGeminiResponse,
  sanitizeGeminiSchema,
  GEMINI_MODEL,
} from "./gemini-agent.mjs";
import {
  flags as mizanFlags,
  loadMizanEnvConfig,
  formatMizanVerdict,
  evaluateMizanGate,
} from "./mizan/core.mjs";
import {
  sha256Code,
  parseSha256Hashes,
  matchSha256Code,
  matchCode,
} from "./access.mjs";
import {
  cleanRecipients,
  hasMeNojaraOverride,
  formatMailReadback,
} from "./mail.mjs";

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log("PASS  " + name);
    passed++;
  } catch (e) {
    console.error("FAIL  " + name + " -> " + (e?.message || e));
    failed++;
  }
}

// 1. Engine config & Gemini-only contract lock
await test("Default AI engine resolves to gemini", () => {
  assert.equal(resolveAiEngine({}), "gemini");
  assert.equal(resolveAiEngine({ HAMZA_AI: "gemini" }), "gemini");
});

await test("Legacy engines (claude/grok) blocked without HAMZA_ALLOW_LEGACY_ENGINE=1", () => {
  assert.throws(() => resolveAiEngine({ HAMZA_AI: "claude" }), /Gemini-only contract/);
  assert.throws(() => resolveAiEngine({ CEREBRO_AI: "grok" }), /Gemini-only contract/);
  assert.equal(resolveAiEngine({ HAMZA_AI: "claude", HAMZA_ALLOW_LEGACY_ENGINE: "1" }), "claude");
  assert.equal(resolveAiEngine({ HAMZA_AI: "grok", HAMZA_ALLOW_LEGACY_ENGINE: "1" }), "grok");
});

await test("Brain URL defaults to https://hamza.nojara.com and respects env override", () => {
  assert.equal(resolveBrainUrl({}), "https://hamza.nojara.com");
  assert.equal(resolveBrainUrl({ HAMZA_BRAIN_URL: "https://stage-brain.nojara.com/" }), "https://stage-brain.nojara.com");
  assert.equal(resolveBrainUrl({ BRAIN_URL: "https://alt.nojara.com" }), "https://alt.nojara.com");
});

// 2. Gemini agent payload building, error handling & mocked multi-turn tool loop
await test("Gemini query() throws explicit error when GEMINI_API_KEY is missing", async () => {
  const prevG = process.env.GEMINI_API_KEY;
  const prevGoog = process.env.GOOGLE_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;
  try {
    let threw = false;
    try {
      for await (const _ of query({ prompt: "hello", options: {} })) {}
    } catch (e) {
      threw = /No Gemini API key configured/.test(e.message);
    }
    assert.equal(threw, true);
  } finally {
    if (prevG !== undefined) process.env.GEMINI_API_KEY = prevG;
    if (prevGoog !== undefined) process.env.GOOGLE_API_KEY = prevGoog;
  }
});

await test("buildGeminiRequest produces valid systemInstruction, contents, and sanitized functionDeclarations", () => {
  const req = buildGeminiRequest({
    contents: [{ role: "user", parts: [{ text: "Test brief" }] }],
    systemPrompt: "You are Hamza.",
    functionDeclarations: [{
      name: "mcp__demo__echo",
      description: "Echo input",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: { msg: { type: "string", description: "Message" } },
        required: ["msg"],
      },
    }],
  });
  assert.equal(req.systemInstruction.parts[0].text, "You are Hamza.");
  assert.equal(req.contents[0].parts[0].text, "Test brief");
  assert.equal(req.tools[0].functionDeclarations[0].name, "mcp__demo__echo");
  assert.equal(req.tools[0].functionDeclarations[0].parameters.additionalProperties, undefined);
  assert.equal(sanitizeGeminiSchema({ type: ["string", "null"] }).type, "string");
});

await test("Gemini query() end-to-end mocked HTTP loop with custom MCP tool + canUseTool gate", async () => {
  const seenCalls = [];
  let turn = 0;
  const mockFetch = async (url, init) => {
    seenCalls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    turn++;
    if (turn === 1) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              role: "model",
              parts: [{ functionCall: { name: "mcp__demo__ping", args: { target: "PMO" } } }],
            },
            finishReason: "STOP",
          }],
          usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 6, totalTokenCount: 18 },
        }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            role: "model",
            parts: [{ text: "Gemini dry-run complete for PMO." }],
          },
          finishReason: "STOP",
        }],
        usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 8, totalTokenCount: 28 },
      }),
    };
  };

  const demoServer = createSdkMcpServer({
    name: "demo",
    tools: [
      tool("ping", "Ping target", { type: "object", properties: { target: { type: "string" } }, required: ["target"] }, async ({ target }) => ({
        content: [{ type: "text", text: `pong:${target}` }],
      })),
    ],
  });

  const events = [];
  for await (const ev of query({
    prompt: "Run ping on PMO",
    options: {
      apiKey: "DUMMY_MOCK_KEY_FOR_UNIT_TEST",
      model: GEMINI_MODEL,
      systemPrompt: "You are Hamza.",
      mcpServers: { demo: demoServer },
      canUseTool: async () => ({ behavior: "allow" }),
      fetch: mockFetch,
    },
  })) {
    events.push(ev);
  }

  assert.equal(seenCalls.length, 2);
  assert.ok(seenCalls[0].url.includes(`/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`));
  assert.ok(!seenCalls[0].url.includes("DUMMY_MOCK_KEY"), "API key must never appear in URL");
  assert.equal(seenCalls[0].headers["x-goog-api-key"], "DUMMY_MOCK_KEY_FOR_UNIT_TEST");
  // Turn 2 must include functionResponse from tool
  const turn2Contents = seenCalls[1].body.contents;
  assert.equal(turn2Contents[2].parts[0].functionResponse.name, "mcp__demo__ping");
  assert.equal(turn2Contents[2].parts[0].functionResponse.response.output, "pong:PMO");
  const finalEv = events[events.length - 1];
  assert.equal(finalEv.type, "result");
  assert.equal(finalEv.subtype, "success");
  assert.equal(finalEv.result, "Gemini dry-run complete for PMO.");
  assert.equal(finalEv.usage.total_tokens, 46);
  // Also verify readGeminiResponse helper directly
  assert.equal(readGeminiResponse({ candidates: [{ content: { parts: [{ text: "ok" }] } }] }).text, "ok");
});

// 3. Mizan activation & per-environment switch config
await test("Mizan flags default ON with PMO/UNMADE/El Batron in shadow mode", () => {
  const f = mizanFlags({});
  assert.equal(f.enabled, true);
  assert.equal(f.solver, true);
  assert.deepEqual(f.environments, { PMO: "shadow", UNMADE: "shadow", "El Batron": "shadow" });
  const off = mizanFlags({ MIZAN_ENABLED: "0" });
  assert.equal(off.enabled, false);
  assert.equal(off.solver, false);
});

await test("Mizan per-environment switch config supports off | shadow | enforce and verdict format", () => {
  const env = { MIZAN_ENV_PMO: "enforce", MIZAN_ENV_UNMADE: "shadow", MIZAN_ENV_EL_BATRON: "off" };
  assert.deepEqual(loadMizanEnvConfig(env), { PMO: "enforce", UNMADE: "shadow", "El Batron": "off" });

  const v = formatMizanVerdict("FEASIBLE", "MZ-21DEC-001");
  assert.equal(v, "Mizan: FEASIBLE (MZ-21DEC-001)");
  assert.ok(!/approved/i.test(v));

  const gShadow = evaluateMizanGate("UNMADE", { status: "INFEASIBLE", receipt_id: "MZ-21DEC-002" }, env);
  assert.equal(gShadow.mode, "shadow");
  assert.equal(gShadow.blocked, false);
  assert.equal(gShadow.verdict, "Mizan: INFEASIBLE (MZ-21DEC-002)");

  const gEnforceFail = evaluateMizanGate("PMO", { status: "INFEASIBLE", receipt_id: "MZ-21DEC-003" }, env);
  assert.equal(gEnforceFail.mode, "enforce");
  assert.equal(gEnforceFail.blocked, true);

  const gEnforceOk = evaluateMizanGate("PMO", { status: "FEASIBLE", receipt_id: "MZ-21DEC-004" }, env);
  assert.equal(gEnforceOk.blocked, false);
  assert.equal(gEnforceOk.verdict, "Mizan: FEASIBLE (MZ-21DEC-004)");

  const gOff = evaluateMizanGate("El Batron", { status: "INFEASIBLE", receipt_id: "MZ-21DEC-005" }, env);
  assert.equal(gOff.active, false);
  assert.equal(gOff.blocked, false);
});

// 4. SHA-256 access-code gate (obvious dummy test string inside test only)
await test("SHA-256 access-code gate accepts matching dummy hash and rejects wrong/empty codes", async () => {
  const DUMMY_OWNER = "DUMMY_TEST_OWNER_CODE_NOT_REAL";
  const DUMMY_PARTNER = "DUMMY_TEST_PARTNER_CODE_NOT_REAL";
  const ownerHash = sha256Code(DUMMY_OWNER);
  const partnerHash = sha256Code(DUMMY_PARTNER);
  const envVal = `${ownerHash},partner:${partnerHash},bad:notahash`;

  const parsed = parseSha256Hashes(envVal);
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed.map((x) => x.route), ["owner", "partner"]);

  const hitOwner = matchSha256Code(DUMMY_OWNER, parsed);
  assert.equal(hitOwner?.route, "owner");
  assert.equal(hitOwner?.method, "sha256");

  const hitPartner = matchSha256Code(DUMMY_PARTNER, parsed);
  assert.equal(hitPartner?.route, "partner");

  assert.equal(matchSha256Code("WRONG_CODE", parsed), null);
  assert.equal(matchSha256Code("", parsed), null);

  // matchCode integrates SHA-256 seamlessly even with empty scrypt list
  const integrated = await matchCode(DUMMY_OWNER, [], { sha256Hashes: parsed });
  assert.equal(integrated?.route, "owner");
  assert.equal(await matchCode("WRONG_CODE", [], { sha256Hashes: parsed }), null);
});

// 5. Mail read-back & me@nojara.com block
await test("Mail read-back helper & me@nojara.com default block", () => {
  assert.equal(cleanRecipients(["me@nojara.com"]).ok, false);
  assert.equal(cleanRecipients(["me@nojara.com"]).blockedMe, true);
  assert.equal(hasMeNojaraOverride("please allow me@nojara.com"), true);
  assert.equal(cleanRecipients(["me@nojara.com"], { allowMeNojara: true }).ok, true);
  assert.ok(formatMailReadback({ to: ["a@b.com"], subject: "Sub", text: "Body" }).includes("EMAIL READ-BACK"));
});

// 6. Repo hygiene audit: zero Tailscale host, zero Shweekar, package.json name = hamza
await test("Repo hygiene: zero legacy Tailscale host, zero Shweekar, package name hamza", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  assert.equal(pkg.name, "hamza");

  const tailHits = [];
  const shwHits = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === ".git" || e.name === "node_modules") continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { walk(full); continue; }
      if (!e.isFile()) continue;
      if (!/\.(mjs|js|json|txt|md|html|css|py)$/i.test(e.name)) continue;
      if (e.name === "test-gemini-mizan-gate.mjs") continue;
      const txt = readFileSync(full, "utf8");
      if (txt.includes("apples-macbook-pro.tail930d9f.ts.net")) tailHits.push(full);
      if (/shweekar/i.test(txt)) shwHits.push(full);
    }
  };
  walk(".");
  assert.deepEqual(tailHits, [], "Found remaining Tailscale host in: " + tailHits.join(", "));
  assert.deepEqual(shwHits, [], "Found remaining Shweekar in: " + shwHits.join(", "));
});


// ---------- 7. Mizan B2: per-environment gate on the real run path ----------
import { applyMizanRunGate, environmentForRun, INVALID_MIZAN_MODES } from "./mizan/core.mjs";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync } from "node:fs";
import os from "node:os";
import WebSocket from "ws";

await test("Invalid Mizan mode is warned and recorded, not silently applied", () => {
  const warns = []; const orig = console.warn; console.warn = (m) => warns.push(String(m));
  let modes;
  try { modes = loadMizanEnvConfig({ MIZAN_ENV_PMO: "enfroce", MIZAN_ENV_UNMADE: "enforce" }); } finally { console.warn = orig; }
  assert.equal(modes.PMO, "shadow");
  assert.equal(modes.UNMADE, "enforce");
  assert.ok(warns.some((w) => /invalid Mizan mode "enfroce" in MIZAN_ENV_PMO/.test(w)));
  assert.ok(INVALID_MIZAN_MODES.some((x) => x.source === "MIZAN_ENV_PMO" && x.value === "enfroce"));
});

await test("environmentForRun maps UNMADE / El Batron / default PMO", () => {
  assert.equal(environmentForRun({ env: "UNMADE" }), "UNMADE");
  assert.equal(environmentForRun({ env: "El Batron Talent" }) === "El Batron" || environmentForRun({ project: "El Batron" }) === "El Batron", true);
  assert.equal(environmentForRun({ task: "check the elbatron schedule" }), "El Batron");
  assert.equal(environmentForRun({}), "PMO");
});

await test("applyMizanRunGate: off skips, shadow warns without blocking, enforce blocks non-feasible", () => {
  const bad = [{ receipt_id: "MZ-R-BAD", status: "INFEASIBLE" }];
  const good = [{ receipt_id: "MZ-R-OK", status: "FEASIBLE" }];
  const log = () => {};
  for (const e of ["PMO", "UNMADE", "El Batron"]) {
    const key = e === "PMO" ? "MIZAN_ENV_PMO" : e === "UNMADE" ? "MIZAN_ENV_UNMADE" : "MIZAN_ENV_EL_BATRON";
    const off = applyMizanRunGate({ environment: e, receipts: bad, text: "answer", env: { [key]: "off" }, log });
    assert.equal(off.skipped, true); assert.equal(off.blocked, false); assert.equal(off.text, "answer");
    const sh = applyMizanRunGate({ environment: e, receipts: bad, text: "answer", env: { [key]: "shadow" }, log });
    assert.equal(sh.blocked, false); assert.equal(sh.warning, true); assert.ok(sh.text.startsWith("Mizan: INFEASIBLE (MZ-R-BAD)")); assert.ok(!/^HOLD/.test(sh.text));
    const en = applyMizanRunGate({ environment: e, receipts: bad, text: "answer", env: { [key]: "enforce" }, log });
    assert.equal(en.blocked, true); assert.equal(en.hold.type, "mizan_hold"); assert.ok(en.text.startsWith("HOLD: Mizan: INFEASIBLE (MZ-R-BAD)"));
    const enOk = applyMizanRunGate({ environment: e, receipts: good, text: "answer", env: { [key]: "enforce" }, log });
    assert.equal(enOk.blocked, false); assert.ok(enOk.text.startsWith("Mizan: FEASIBLE (MZ-R-OK)"));
    const none = applyMizanRunGate({ environment: e, receipts: [], text: "answer", env: { [key]: "enforce" }, log });
    assert.equal(none.blocked, true); assert.ok(none.verdict.startsWith("Mizan: UNKNOWN"));
  }
  assert.ok(!/approved/i.test(applyMizanRunGate({ environment: "PMO", receipts: good, env: {}, log }).text));
});

// End-to-end on a stub brain (no network, no keys): chain BL -> MZ -> KT.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function bootStub(tag, extraEnv, port) {
  const T = mkdtempSync(path.join(os.tmpdir(), "mz-gate-" + tag + "-"));
  const env = { ...process.env, CEREBRO_STUB: "1", PORT: String(port), CEREBRO_DELIVERABLES: path.join(T, "deliv"),
    HAMZA_ACCESS_FILE: path.join(T, "codes"), HAMZA_DEVICES_FILE: path.join(T, "dev"), HAMZA_NOGATE_FILE: path.join(T, "ng"),
    CEREBRO_WORK: path.join(T, "ws"), CEREBRO_WORLD_FILE: path.join(T, "world.json"), MIZAN_RECEIPT_DIR: path.join(T, "mzr"),
    HAMZA_MIZAN_FILE: path.join(T, "nomizan"), ...extraEnv };
  for (const k of ["MIZAN_ENABLED", "MIZAN_SOLVER_ENABLED", "MIZAN_ENV_PMO", "MIZAN_ENV_UNMADE", "MIZAN_ENV_EL_BATRON", "MIZAN_ENV_MODES"]) if (!(k in extraEnv)) delete env[k];
  mkdirSync(path.join(T, "deliv"), { recursive: true });
  const proc = spawn("node", ["brain.mjs"], { env, cwd: process.cwd() });
  let log = ""; proc.stdout.on("data", (d) => (log += d)); proc.stderr.on("data", (d) => (log += d));
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/api/whoami`)).ok) break; } catch {} await sleep(250); }
  return { proc, port, get log() { return log; }, stop: () => { try { proc.kill("SIGKILL"); } catch {} } };
}
function runChainWs(port, agents, task) {
  return new Promise((res) => {
    const w = new WebSocket(`ws://127.0.0.1:${port}`), got = [];
    const end = () => { clearTimeout(tm); try { w.close(); } catch {} res(got); };
    const tm = setTimeout(end, 15000);
    w.on("open", () => w.send(JSON.stringify({ type: "chain", agents, task })));
    w.on("message", (d) => { const m = JSON.parse(d); got.push(m);
      if (m.type === "chain_stopped" || m.type === "hold" || m.type === "error") return end();
      if (m.type === "done" && m.code === agents[agents.length - 1]) setTimeout(end, 1500);
    });
    w.on("error", end);
  });
}

const e2e = [
  { tag: "off", env: { MIZAN_ENV_PMO: "off" }, status: "INFEASIBLE", blocked: false, verdict: false },
  { tag: "shadow", env: { MIZAN_ENV_PMO: "shadow" }, status: "INFEASIBLE", blocked: false, verdict: true },
  { tag: "enforce-bad", env: { MIZAN_ENV_PMO: "enforce" }, status: "INFEASIBLE", blocked: true, verdict: true },
  { tag: "enforce-ok", env: { MIZAN_ENV_PMO: "enforce" }, status: "FEASIBLE", blocked: false, verdict: true },
];
let port = 8991;
for (const c of e2e) {
  const s = await bootStub(c.tag, { ...c.env, CEREBRO_MZ_TEST_STATUS: c.status, CEREBRO_MZ_TEST_RECEIPT: "MZ-E2E-" + c.tag }, port++);
  try {
    const got = await runChainWs(s.port, ["BL", "MZ", "KT"], "PMO feasibility check for the brand deck");
    const stopped = got.find((m) => m.type === "chain_stopped" && m.reason === "mizan_enforce");
    const ktRan = got.some((m) => m.type === "done" && m.code === "KT");
    const mzDone = got.find((m) => m.type === "done" && m.code === "MZ");
    const warned = got.some((m) => m.type === "mizan_warning");
    await test(`E2E stub brain, PMO ${c.tag}: ${c.blocked ? "enforce blocks the chain after MZ" : "chain continues to KT"}`, () => {
      assert.ok(mzDone, "MZ step ran: " + JSON.stringify(got.map((m) => m.type + ":" + (m.code || m.reason || ""))));
      if (c.blocked) {
        assert.ok(stopped, "expected chain_stopped mizan_enforce");
        assert.equal(stopped.verdict, `Mizan: ${c.status} (MZ-E2E-${c.tag})`);
        assert.equal(ktRan, false, "KT must not run after an enforce block");
      } else {
        assert.equal(!!stopped, false);
        assert.equal(ktRan, true, "KT should run");
      }
      const out = String(mzDone.output || "");
      if (c.verdict) assert.ok(out.includes(`Mizan: ${c.status} (MZ-E2E-${c.tag})`), "MZ output carries verdict: " + out.slice(0, 120));
      else assert.ok(!out.includes("Mizan: "), "off: no verdict line");
      if (c.tag === "shadow") assert.equal(warned, true, "shadow emits mizan_warning");
    });
  } finally { s.stop(); }
}

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
