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

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
