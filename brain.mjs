import { readFileSync, mkdirSync, writeFileSync, appendFileSync, existsSync, realpathSync, statSync, createReadStream, readdirSync, copyFileSync, rmSync } from "node:fs";
import { resolve as pathResolve, extname as pathExt } from "node:path";
import { WebSocketServer } from "ws";
import { gzip as zlibGzip } from "node:zlib";
import http from "node:http";
import os from "node:os";
import { randomInt, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { spawn as spawnProc, spawnSync } from "node:child_process";
import { driverRun, makeStubDrive, makeRealDrive } from "./drive.mjs";
import { makeLocalDrive, findDriveRoot } from "./drive-local.mjs";
import { checkTool, WORK_ROOT, setReadRoots } from "./tools.mjs";
import { paletteCheck as uiPaletteCheck, fontCheck as uiFontCheck } from "./scripts/ui-guard.mjs";
// 18 Nov 2026, Founder Velocity Rule: QA is collected and attached to the Decision Card, never used to block a build.
const qaFlagsOnce = (() => { let cache = null, at = 0; return () => { const now = Date.now(); if (cache && now - at < 15000) return cache;
  let out = []; try { out = [...uiPaletteCheck().map((x) => "palette: " + x), ...uiFontCheck().map((x) => "font: " + x)]; } catch (e) { out = [`QA check could not run: ${e.message}`]; }
  cache = out; at = now; return out; }; })();
import { resolveLibrary, libraryPrompt, driveIdFrom, copyIntoWorkspace, insideAny, LIBRARY_FILE } from "./drive-library.mjs";
import { projectFolder, saveStep, writeIndex } from "./deliverables.mjs";
import { computeStats, contractSummary } from "./stats.mjs";
import { portfolioRoot, listMedia, mediaResponse, listProjects, insights, listChannels, channelsSignature } from "./media.mjs";
import { makeMediaCache } from "./mediacache.mjs";
import { DELIVERABLES_ROOT } from "./deliverables.mjs";
import { makeAgentVoice } from "./agent-voice.mjs";   // 24 Nov 2026 talking avatars: each agent speaks its replies in its own voice
import { buildDeck, buildStepPdf, COMPOSER_PROMPT } from "./deck.mjs";
import { ppmSheetIn, buildPpmDeck } from "./ppm-deck.mjs";   // 29 Nov 2026, 39: the master PPM is locked (46 slides, 9 acts); desktop + mobile-first from one fill sheet
import { demoFile } from "./demo-pdf.mjs";
import { reportFile } from "./agent-report.mjs";
import { resolveOutputs, publishFiles, makeLiveDocs, KNOWLEDGE_DIR } from "./outputs.mjs";
import { recipientsFromBrief, cleanRecipients, composeEmail, composeTalentReport, formatMailReadback, hasMeNojaraOverride, sendDeckMail, sendTalentReport } from "./mail.mjs";
import { makeKarsaOps, KARSA_OPS, KARSA_OPS_NAMES, opsAccess } from "./karsa-ops.mjs";   // Karsa in the chat: stage + environments only (email_owner disabled per 14 Dec Hamza-only email rule)
import { makeHamza, loadWorld, isStatusQuestion, isSystemQuestion } from "./hamza.mjs";
// 21 Dec 2026 (Rule 11): UNMADE Spend Gate (G3) and in-UNMADE pricing removed; creditgate.mjs no longer wired.
import { assembleFilm, deptImages } from "./assemble.mjs";   // 2 Dec 2026 (39, Batch G/H): ffmpeg assembly as a brain step, department images
import { applyAudit } from "./audit-policy.mjs";   // 30 Nov 2026 (39): Grandy audits project management for businesses only
import { makeDispatcher, DISPATCH_TOOL } from "./dispatch.mjs";   // 21 Nov 2026 Karsa direct dispatch
import { flags as mizanFlags, mizanAccess, resolveAgentKey, formatMizanVerdict, evaluateMizanGate, applyMizanRunGate, environmentForRun, INVALID_MIZAN_MODES } from "./mizan/core.mjs";   // 21 Dec 2026: MIZAN + solver active with per-environment switch config (PMO / UNMADE / El Batron)
import { resolveAiEngine, resolveBrainUrl } from "./engine-config.mjs";
import { createSolverService } from "./mizan/solver.mjs";
import { buildMizanServer, mizanCanUse, guardClaims, MZ_ALLOWED } from "./mizan/tools.mjs";
import { makeScout } from "./scout.mjs";
import { HF_SERVER, hfCanUse, buildHiggsfieldServer, hfSnapshotPlan, hfRecordGo, hfState, HF_GATE_STEP, HF_GEN_STEP, HF_CAP_MAX, hfRunDir, hfRunRemaining, hfRemainingShots, hfGenerate } from "./higgsfield.mjs";   // 29 Nov 2026 (BN): El Generator's one gated generation tool, UNMADE only
import { makeRegister } from "./register.mjs";
import { makeChannels, OWNER_FILE } from "./channels.mjs";
import { makeGcal } from "./gcal.mjs";
import { createRtHub } from "./rt-hub.mjs";   // 28 Nov 2026 (BN): HAMZA-CORE-RUNTIME-001 control channel
const RTHUB = createRtHub();
import { makeCodeBook, matchCode, trustDevice, deviceTrusted, OWNER_ROUTE, DEVICE_MS, DEVICES_FILE } from "./access.mjs";

// 21 Dec 2026: Google Gemini is the default engine (Contract v2 Gemini-only lock).
// Key: GEMINI_API_KEY (or GOOGLE_API_KEY) env var. Model: GEMINI_MODEL (default gemini-2.5-pro).
// Legacy engines (claude / grok) require explicit HAMZA_ALLOW_LEGACY_ENGINE=1 + HAMZA_AI=<engine>.
const AI_ENGINE = resolveAiEngine(process.env);
const HAMZA_BRAIN_URL = resolveBrainUrl(process.env);
const CLAUDE_TOKEN_FILE = process.env.CEREBRO_CLAUDE_TOKEN_FILE || ".cerebro-claude-token";
if (AI_ENGINE === "claude" && !process.env.CLAUDE_CODE_OAUTH_TOKEN && existsSync(CLAUDE_TOKEN_FILE)) {
  const t = readFileSync(CLAUDE_TOKEN_FILE, "utf8").trim();
  if (t) { process.env.CLAUDE_CODE_OAUTH_TOKEN = t; console.log("Claude sign-in (legacy opt-in): using saved token."); }
}

const STUB = process.env.CEREBRO_STUB === "1";
const PORT = Number(process.env.PORT || 8787);
let HAMZA = null;   // Hamza HQ door, set up once the brain is ready
let SCOUT = null;
const roster = JSON.parse(readFileSync("roster.json", "utf8"));
if (!mizanFlags().enabled) roster.agents = roster.agents.filter((a) => a.code !== "MZ");   // MIZAN off: the roster, hello, stats, dispatch and menus are exactly the 19 they were
mkdirSync("receipts", { recursive: true });

const CONTRACT_DIR = process.env.CEREBRO_CONTRACTS || "contracts";
const loadContract = (agent) => {
  if (!agent.file) return null;
  const p = `${CONTRACT_DIR}/${agent.file}`;
  try { return existsSync(p) ? readFileSync(p, "utf8") : null; } catch { return null; }
};
const PLAN_MARK = "Return ONLY lines in the format CODE: task";
const NO_PLAN = new Set(["KR", "DR", "GD", "HM"]);   // 27 Nov 2026: HM (Hamza) is the master agent, never a planned worker

let query = null;
let createSdkMcpServer = null, sdkTool = null, zodLib = null;   // custom in-process tools (Karsa's dispatch), same names across engines
if (!STUB) {
  if (AI_ENGINE === "gemini") {
    const gem = await import("./gemini-agent.mjs");
    ({ query, createSdkMcpServer } = gem);
    sdkTool = gem.tool;   // Gemini: tool inputs are plain JSON Schema, no zod
    console.log(`Agents: Google Gemini (${gem.GEMINI_MODEL})` + (gem.geminiKey() ? "." : ". Missing GEMINI_API_KEY (or GOOGLE_API_KEY): set it in env and restart Hamza."));
  } else if (AI_ENGINE === "claude") {
    const sdk = await import("@anthropic-ai/claude-agent-sdk");
    ({ query } = sdk); createSdkMcpServer = sdk.createSdkMcpServer; sdkTool = sdk.tool; zodLib = (await import("zod")).z;
    console.log("Agents: Claude (legacy opt-in via HAMZA_ALLOW_LEGACY_ENGINE=1).");
  } else {
    const g = await import("./grok-agent.mjs");
    ({ query, createSdkMcpServer } = g); sdkTool = g.tool;
    console.log(`Agents: Grok (${g.GROK_MODEL}, legacy opt-in)` + (g.grokKey() ? "." : ". No Grok API key configured."));
  }
}

let driveClient = null;
async function getDrive() {
  if (driveClient) return driveClient;
  if (process.env.CEREBRO_DRIVE_STUB_DIR) driveClient = makeStubDrive(process.env.CEREBRO_DRIVE_STUB_DIR);
  else if (findDriveRoot()) driveClient = makeLocalDrive(findDriveRoot());
  else if (process.env.GOOGLE_ACCESS_TOKEN) driveClient = await makeRealDrive(process.env.GOOGLE_ACCESS_TOKEN);
  else throw new Error("Drive is not connected: install Google Drive for desktop on this Mac, sign in, then restart the brain");
  return driveClient;
}
// v1.25 the shared Drive library (drive-library.json): every agent reads it, nobody writes it. Re-checked every minute
// because Google Drive for desktop can take a while to bring a new shortcut down.
let LIB = [], OUT = null, OUT_READY = false;
function refreshLibrary(log = false) {
  const before = LIB.filter((f) => f.abs).length;
  try { LIB = resolveLibrary(process.env.CEREBRO_DRIVE_STUB_DIR ? null : findDriveRoot()); } catch { LIB = []; }
  setReadRoots([...LIB.map((f) => f.abs), KNOWLEDGE_DIR, pathResolve(DELIVERABLES_ROOT, "_memory")]);   // v1.26 the knowledge folder (live doc copies) is read only for agents too; v1.3 so is deliverables/_memory (agent + Hamza logs -- MEMORY_DIR is declared later in this file, so the path is rebuilt here rather than referenced before it's initialized)
  OUT = resolveOutputs(process.env.CEREBRO_DRIVE_STUB_DIR ? null : findDriveRoot());
  const ok = LIB.filter((f) => f.abs);
  if (log || (OUT && !!OUT.abs !== OUT_READY)) { OUT_READY = !!(OUT && OUT.abs); if (OUT) console.log(`Drive outputs: ${OUT.name} ${OUT.abs ? "ready: every agent PDF and deck is filed there by project" : "not on this Mac yet, so PDFs stay in the deliverables folder"}`); }
  if (log || ok.length !== before) for (const f of LIB) console.log(`Drive library: ${f.name} ${f.abs ? "ready (read only, all agents)" : "not on this Mac yet: add a shortcut to it in My Drive and let Google Drive for desktop sync"}`);
}
refreshLibrary(true); setInterval(() => refreshLibrary(false), 60e3).unref();

function parseDriverTask(task) {
  const t = String(task).trim();
  const m = t.match(/^(FIND|READ|LIST|COPY)\s*:\s*(.+)$/is);
  if (m) { const v = m[1].toUpperCase(), arg = m[2].trim().split("\n")[0].trim();
    return v === "FIND" ? { verb: "find", name: arg } : v === "COPY" ? { verb: "copy", id: arg } : { verb: "read", id: arg }; }
  // inside a chain Driver gets a whole brief: a Drive link in it is read, a library folder named in it is listed
  const link = t.match(/https:\/\/(drive|docs)\.google\.com\/[^\s)>"']+/);
  if (link) return { verb: "read", id: link[0] };
  const named = LIB.find((f) => t.toLowerCase().includes(f.name.toLowerCase()));
  if (named) return { verb: "read", id: `lib:${named.name}/` };
  return null;
}
// lib:NAME/rel, a Drive link or id of a library folder, or an absolute path inside the library -> {f, rel}
function libTarget(id) {
  const s = String(id || "").trim();
  let m = s.match(/^lib:([^/]+)\/?(.*)$/);
  if (m) { const f = LIB.find((x) => x.name === m[1]); return f ? { f, rel: m[2] } : { missing: m[1] }; }
  const did = driveIdFrom(s);
  if (did) { const f = LIB.find((x) => x.id === did); return f ? { f, rel: "" } : { unknownId: did }; }
  if (path_isAbs(s)) { const f = LIB.find((x) => x.abs && (s === x.abs || s.startsWith(x.abs + "/"))); if (f) return { f, rel: s.slice(f.abs.length + 1) }; }
  return null;
}
const path_isAbs = (s) => s.startsWith("/");
async function driverLibrary(req) {
  if (req.verb === "find") {
    const out = [];
    for (const f of LIB.filter((x) => x.abs)) { try { (await makeLocalDrive(f.abs).search(req.name)).forEach((r) => out.push({ ...r, id: r.id.replace(/^local:/, `lib:${f.name}/`), library: f.name })); } catch {} }
    return out;
  }
  const t = libTarget(req.id);
  if (!t) return null;
  if (t.unknownId) return { verb: req.verb, error: `That Drive link (${t.unknownId}) is not in the shared library. Add it to ${LIBRARY_FILE} with its path, and add a shortcut to it in My Drive so Google Drive for desktop brings it to this Mac.`,
    library: LIB.map((f) => ({ name: f.name, ready: !!f.abs })) };
  if (t.missing || !t.f.abs) return { verb: req.verb, error: `${t.missing || t.f.name} is in the library list but not on this Mac yet. Check Google Drive for desktop is signed in as the account that has the shortcut, and wait for it to sync.` };
  if (req.verb === "copy") {
    const src = t.rel ? pathResolve(t.f.abs, t.rel) : t.f.abs;
    if (!insideAny(src, [t.f.abs])) throw new Error("Bad path");
    const r = copyIntoWorkspace(src, WORK_ROOT);
    return { verb: "copy", from: `lib:${t.f.name}/${t.rel}`, to: `workspace/${r.copied}`, files: r.files, bytes: r.bytes, note: "Copied. The original in Drive is unchanged; work on the copy." };
  }
  const r = await makeLocalDrive(t.f.abs).read("local:" + (t.rel || "."));
  return { verb: "read", id: `lib:${t.f.name}/${t.rel}`, title: t.rel ? r.title : t.f.name, mimeType: r.mimeType, library: t.f.name,
    text: typeof r.text === "string" ? r.text.replace(/id: local:/g, `id: lib:${t.f.name}/`).slice(0, 20000) : null, note: r.note };
}

const BRAIN_VERSION = "1.25";
const PORTFOLIO = portfolioRoot();
// v1.22 poster frames + web-safe copies for the Portfolio and Tarek widgets (written to .cache/media only)
const MCACHE = PORTFOLIO ? makeMediaCache({ root: PORTFOLIO, onReady: () => pushStats() }) : null;
// Hamza HQ, the ElevenLabs voice agent the stage talks to. Its key lives in .cerebro-voice-key (npm run voice-key), readable only by you.
const HAMZA_AGENT_ID = process.env.HAMZA_AGENT_ID || "agent_7201m53ed3kred6ba17rvzmyv9q4";
const VOICE_KEY_FILE = process.env.CEREBRO_VOICE_KEY_FILE || ".cerebro-voice-key";
const AGENT_VOICE = makeAgentVoice({ root: DELIVERABLES_ROOT, roster, keyFn: () => (existsSync(VOICE_KEY_FILE) ? readFileSync(VOICE_KEY_FILE, "utf8").trim() : (process.env.ELEVENLABS_API_KEY || "")), log: (m) => console.log(m) });
// The stage is served from this folder at http://localhost:PORT so the browser allows the camera.
// Only these files and the vendor folder are served, read-only.
const STATIC_FILES = new Set(["/stage.html", "/dist/stage.css", "/dist/stage.js", "/dist/boot.js", "/dist/build-id.js", "/hamza-live.html", "/glove-lab.html", "/glove3d.js", "/avatars.js", "/assets/bg-reel.mp4", "/assets/fonts/JaapokkiSubtract-Regular.otf", "/assets/fonts/ArabicModern-Bold.otf", "/assets/fonts/JetBrainsMono-Regular.ttf", "/assets/fonts/Inter-Variable-latin.woff2", "/assets/fonts/Inter-Variable-latin-ext.woff2", "/assets/fonts/Cairo-Arabic-400.woff2", "/assets/fonts/Cairo-Arabic-600.woff2", "/assets/fonts/Cairo-Arabic-700.woff2",
  ...["Vonca-Regular.otf","Vonca-Medium.otf","Vonca-Semibold.otf","Vonca-Bold.otf","GE-SS-Text-Light.otf","GE-Dinar-One-Medium.otf"].map((f) => `/assets/fonts/${f}`), "/stage-2d.html", "/room.html", "/hands.js", "/assets/nojara-logo-white.png", "/assets/nojara-logo-deck.png",
  ...["right-open", "right-point", "right-pinch", "left-pinch", "right-release"].map((n) => `/assets/gloves/${n}.webp`),
  // 27 Nov 2026: agent personas, avatars and faces (HQ explainer), used by the stages and the agent documents
  "/assets/agents/personas.json", ...["HM", ...JSON.parse(readFileSync("roster.json", "utf8")).agents.map((a) => a.code)].flatMap((c) => [`/assets/agents/${c}.png`, `/assets/agents/face/${c}.png`])]);

// ---- who may connect ----
// npm start          this Mac only (127.0.0.1:8787), no key needed on the Mac itself.
// npm run share      also devices on the same Wi-Fi, behind a 6-digit code.
// npm run online     also a second door, 127.0.0.1:8788, for the HTTPS online door (https://hamza.nojara.com).
//                    Everything through that door needs the Hamza key. Nothing there is ever treated as local.
const SHARE = process.env.CEREBRO_SHARE === "1";
const ONLINE = process.env.CEREBRO_ONLINE === "1";
const ONLINE_PORT = Number(process.env.CEREBRO_ONLINE_PORT || 8788);
const HOST = SHARE ? "0.0.0.0" : "127.0.0.1";
const CODE = SHARE ? String(process.env.CEREBRO_CODE || randomInt(100000, 1000000)) : null;
const SESSION_MS = Number(process.env.CEREBRO_SESSION_MS || 12 * 3600 * 1000);
// Frames allowed to embed the online stage: nojara.com and the Wix wrappers that host its embeds.
const FRAME_ANCESTORS = process.env.CEREBRO_FRAME_ANCESTORS ||
  "'self' https://nojara.com https://*.nojara.com https://*.wixsite.com https://*.wix.com https://*.filesusr.com https://*.parastorage.com";
const KEY_FILE = process.env.CEREBRO_KEY_FILE || ".cerebro-key"; // tests point this elsewhere
const KEY_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"; // no 0/O, 1/I/L, U
function makeKey() { const b = randomBytes(20); return Array.from(b, (x) => KEY_ALPHABET[x % KEY_ALPHABET.length]).join("").match(/.{5}/g).join("-"); }
let KEY = null;
if (ONLINE) {
  KEY = process.env.CEREBRO_KEY || (existsSync(KEY_FILE) ? readFileSync(KEY_FILE, "utf8").trim() : "");
  if (!KEY) { KEY = makeKey(); writeFileSync(KEY_FILE, KEY + "\n", { mode: 0o600 }); }
  if (KEY.replace(/-/g, "").length < 16) { console.error("The Hamza key is too short. Delete .cerebro-key and start again."); process.exit(1); }
}
const normKey = (k) => String(k || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const SESSIONS = new Map(); // token -> { exp, door }
const FAILS = new Map(), GLOBAL = { fails: [], until: 0 };
const LOOPBACK = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];
// Only a direct request on the Mac's own door counts as local. The online door never does, whatever its headers say.
const isLocal = (req) => !req.cerebroOnline && LOOPBACK.includes(req.socket.remoteAddress);
const tokenOf = (req) => {
  const c = (String(req.headers.cookie || "").match(/(?:^|;\s*)cerebro=([a-f0-9]{48})/) || [])[1];
  const a = (String(req.headers.authorization || "").match(/^Bearer ([a-f0-9]{48})$/) || [])[1];
  let q = null; try { q = new URL(req.url, "http://x").searchParams.get("t"); } catch {}
  return c || a || (/^[a-f0-9]{48}$/.test(q || "") ? q : null);
};
function sessionOk(req) {
  const t = tokenOf(req); if (!t) return false;
  const s = SESSIONS.get(t); if (!s) return false;
  if (Date.now() > s.exp) { SESSIONS.delete(t); return false; }
  return s.door === (req.cerebroOnline ? "online" : "share") && (s.scope || "owner") === "owner";   // a partner session never counts as signed in
}
// v1.30 NO GATE (Tarek, 17 Nov: "remove the access gates, intro and direct to the hq"). While the file .hamza-no-gate exists, the online door asks for
// nothing: no code, no key, no loader, no intro. Every visitor on the online door is treated as the owner and lands on the HQ stage.
// This is his explicit choice and it is one file: delete it (npm run access-codes -- gate-on) and the key is asked for again.
const NOGATE_FILE = process.env.HAMZA_NOGATE_FILE || ".hamza-no-gate";
// 2 Dec 2026 (run 3, step 2): the marker only counts while it holds an ISO-8601 UTC expiry (for example 2026-12-03T05:00:00Z) that is in the future, and never
// for longer than 24 h after the file was written. Missing, unparseable or past: it is ignored (and the reason is logged once). Even a valid marker only opens the
// PUBLIC read-only guest view: it never makes anyone the owner (see authed below). Owner scope comes only from a valid token.
const NOGATE_MAX_MS = 24 * 3600 * 1000;
let NOGATE_LOGGED = "";
const noGate = () => {
  try {
    const st = statSync(NOGATE_FILE), why = (r) => { const k = `${st.mtimeMs}:${r}`; if (NOGATE_LOGGED !== k) { NOGATE_LOGGED = k; console.log(`NO-GATE marker ignored: ${r}`); } return false; };
    const m = readFileSync(NOGATE_FILE, "utf8").match(/\b(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z)\b/);
    if (!m) return why("no ISO-8601 UTC expiry in the file");
    const exp = Date.parse(m[1]); if (!Number.isFinite(exp)) return why("the expiry cannot be read");
    if (Date.now() >= Math.min(exp, st.mtimeMs + NOGATE_MAX_MS)) return why("expired");
    return true;
  } catch { return false; }
};
// MIZAN and Karsa's stage/email tools: no-gate matters only while the online door is actually open in this process (it opens the online door to anyone). Started with `npm start` the brain is local only, so the file alone exposes nothing.
const noGateOpen = () => noGate() && ONLINE;
// 2 Dec 2026 (run 3): owner = this Mac's loopback door, or a valid owner session token. The no-gate marker is NOT in this list any more: it opens the guest view only.
// The online door (the tunnel) is marked cerebroOnline, so it never inherits the loopback owner even though the tunnel connects from localhost.
const authed = (req) => isLocal(req) || ((req.cerebroOnline ? ONLINE : SHARE) && sessionOk(req));
// A web page from another site must not be able to drive the brain through the browser.
const originOk = (req) => { const o = req.headers.origin; if (!o || o === "null" || o.startsWith("file:")) return !req.cerebroOnline || !o || o === "null"; try { return new URL(o).host === req.headers.host; } catch { return false; } };
const clientId = (req) => req.cerebroOnline ? "online:" + String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim() : req.socket.remoteAddress;
function tryCode(req, code) {
  const now = Date.now(), online = !!req.cerebroOnline, id = clientId(req), f = FAILS.get(id) || { n: 0, until: 0 };
  if (online && now < GLOBAL.until) return { status: 429, body: "Too many wrong keys from the internet. Online login is paused for 15 minutes." };
  if (now < f.until) return { status: 429, body: online ? "Too many wrong keys. Wait a minute." : "Too many wrong codes. Wait a minute." };
  const want = online ? normKey(KEY) : String(CODE), got = online ? normKey(code) : String(code || "");
  const a = Buffer.from(got.padEnd(32).slice(0, 32)), b = Buffer.from(want.padEnd(32).slice(0, 32));
  if (!(timingSafeEqual(a, b) && got.length === want.length)) {
    f.n++; if (f.n >= 5) { f.until = now + 60000; f.n = 0; } FAILS.set(id, f);
    if (online) {
      GLOBAL.fails = GLOBAL.fails.filter((t) => now - t < 600000); GLOBAL.fails.push(now);
      if (GLOBAL.fails.length >= 20) { GLOBAL.until = now + 900000; GLOBAL.fails = []; console.log("ONLINE LOGIN PAUSED for 15 minutes: 20 wrong keys in 10 minutes."); }
      console.log(`Wrong Hamza key from ${id}`);
    }
    return { status: 401, body: online ? "Wrong key" : "Wrong code" };
  }
  FAILS.delete(id);
  if (online) console.log(`Online login accepted from ${id}`);
  return ownerSession(req, online);
}
// A full owner session. Online, the long Hamza key also marks this device as trusted for 30 days, which is what lets the short owner code work on it later.
function ownerSession(req, online, viaKey = true) {
  const now = Date.now(), token = randomBytes(24).toString("hex"); SESSIONS.set(token, { exp: now + SESSION_MS, door: online ? "online" : "share", scope: "owner" });
  const cookies = [online ? `cerebro=${token}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${Math.floor(SESSION_MS / 1000)}`
                          : `cerebro=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(SESSION_MS / 1000)}`];
  if (online) {
    cookies.push(PARTNER_CLEAR);   // an owner login ends any partner session on this device
    if (viaKey && !deviceTrusted(deviceOf(req), DEVICES_FILE)) { try { cookies.push(`hamza_dev=${trustDevice(DEVICES_FILE)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${Math.floor(DEVICE_MS / 1000)}`); } catch (e) { console.log("Could not save the trusted device: " + e.message); } }
  }
  return { status: 200, headers: { "Set-Cookie": cookies, "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify({ token, expires: SESSION_MS, scope: "owner" }) };
}

// ---- access codes (online door only): npm run access-codes ----
// A partner code opens the public journey and nothing else. The owner code opens everything, but only on a device the long key has already verified.
const CODEBOOK = makeCodeBook();
const PARTNER_MS = 12 * 3600 * 1000;
const PARTNER_CLEAR = "hamza_partner=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0";
const deviceOf = (req) => (String(req.headers.cookie || "").match(/(?:^|;\s*)hamza_dev=([a-f0-9]{64})/) || [])[1] || null;
// The partner route of this request, or null. Cookie only (never a header or a link), online door only, and only while the code it came from still stands.
// v1.29 THE OPEN DOOR (Tarek, 17 Nov: "cancel the password"). While the file .hamza-open-door exists, a visitor on the online door needs no code:
// they get the public journey as the route "guest", held to the same allowlist as a partner. The owner's stage is NOT opened by this: it still
// needs the long Hamza key (or the owner code on a verified device). Delete the file (npm run access-codes -- close) to ask for codes again.
const OPEN_FILE = process.env.HAMZA_OPEN_FILE || ".hamza-open-door";
const doorOpen = () => { try { return existsSync(OPEN_FILE); } catch { return false; } };
function partnerOf(req) {
  if (!req.cerebroOnline) return null;
  const guest = () => ((doorOpen() || noGate()) && !authed(req) ? "guest" : null);
  const t = (String(req.headers.cookie || "").match(/(?:^|;\s*)hamza_partner=([a-f0-9]{48})/) || [])[1]; if (!t) return guest();
  const s = SESSIONS.get(t); if (!s || !String(s.scope || "").startsWith("partner:")) return guest();
  if (Date.now() > s.exp) { SESSIONS.delete(t); return guest(); }
  const route = s.scope.slice(8);
  if (!CODEBOOK().some((e) => e.route === route && e.hash === s.hash)) { SESSIONS.delete(t); return guest(); }   // revoked or rotated
  return route;
}
// THE partner allowlist: everything a partner session may ask for. Anything not listed here is refused with 403, in one place (top of handle, and the WebSocket doors).
const PARTNER_MAY = new Set(["GET /api/public/channels", "GET /api/public/world", "GET /api/public/roster", "GET /api/public/examples", "POST /api/public/plan", "GET /api/public/route",
  "GET /api/whoami", "POST /api/access", "POST /api/access/leave", "GET /auth"]);   // the last four: knowing who you are, changing code, leaving, and the owner's own key
const OWNER_ONLY_PAGES = new Set(["/room.html"]);
const ROOM_SIGNIN = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Hamza Room</title>
<style>html,body{margin:0;height:100%;background:#071019;color:#eef4f7;font:16px/1.45 system-ui,sans-serif}body{display:grid;place-items:center;padding:24px;box-sizing:border-box;background:radial-gradient(60vmax 40vmax at 30% 20%,rgba(58,111,176,.28),transparent 70%),#071019}
form{width:min(380px,100%);padding:28px;border-radius:22px;background:rgba(20,38,50,.82);border:1px solid rgba(180,221,255,.2);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)}
b{display:block;letter-spacing:.3em;color:#b4ddff;font-size:20px;margin-bottom:6px}p{margin:0 0 18px;color:#9fb3c2;font-size:14px}
input{width:100%;box-sizing:border-box;min-height:50px;border-radius:14px;border:1px solid rgba(180,221,255,.25);background:rgba(0,0,0,.3);color:#eef4f7;font:inherit;padding:0 16px}
button{width:100%;margin-top:12px;min-height:50px;border-radius:999px;border:0;background:#3a6fb0;color:#fff;font:inherit;font-weight:600}#e{min-height:20px;margin-top:10px;color:#ff7d86;font-size:13px}</style></head>
<body><form id="f" autocomplete="off"><b>HAMZA</b><p>Private room. Enter your Hamza key, or your owner code on a device you have verified.</p>
<input id="k" type="password" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Hamza key or owner code" autofocus><button>Open the room</button><div id="e" role="alert"></div></form>
<script>document.getElementById("f").onsubmit=async function(ev){ev.preventDefault();var k=document.getElementById("k").value.trim(),e=document.getElementById("e");if(!k)return;e.textContent="";
try{var r=k.length>=20?await fetch("/auth?code="+encodeURIComponent(k),{credentials:"include"}):await fetch("/api/access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:k}),credentials:"include"});
var j=await r.json().catch(function(){return{}});if(r.ok&&(j.scope==="owner"||j.token)){location.reload();return}
e.textContent=r.status===403?"This device is not verified yet. Use your long Hamza key once.":r.status===429?"Too many tries. Wait a little.":j.scope==="partner"?"That is a guest code. The room needs your own key.":"That did not open it."}catch(x){e.textContent="Could not reach Hamza."}}</script></body></html>`;

// 1 Dec 2026 (security): vendor pages and data that expose internal work (approvals, project register, status, identity boards, UX results, queues,
// environment settings, edit/test/backup folders) are owner-only. Public stage assets (JS, CSS, media, models, Pitch Studio V3 and its hand-tracking
// scripts) are not in this list and stay public. Applies to guests, partners and anonymous visitors alike; the owner (loopback or key) passes.
const VENDOR_PRIVATE = /^\/vendor\/(approvals|approval-os|pm|karsa-status|hamza-identity|ux-validation|pitch-queue|env|data-private|pitch-v3\/(edit|shots|tests|backups[^/]*)|pitch-v4\/backups|_backup[^/]*)(\/|$)|^\/vendor\/pitch-v3\/(PITCH-STUDIO-V3-BUILD-SPEC\.json|fix-register\.json)$/i;   // /i: this Mac's disk ignores letter case
function vendorPrivate(url) {
  let rel; try { rel = decodeURIComponent(url).replace(/\/{2,}/g, "/"); } catch { return true; }
  if (rel.split("/").includes("..")) return true;
  if (rel === "/vendor/env/onboarding.settings.json") return false;   // the onboarding page needs it, as before
  return VENDOR_PRIVATE.test(rel);
}
function partnerMay(method, url) {
  const m = method === "HEAD" ? "GET" : method;
  if (PARTNER_MAY.has(m + " " + url)) return true;
  if (m !== "GET") return false;
  if (url.startsWith("/api/public/examples/")) return true;                    // the example files themselves, read only
  if (url.startsWith("/media/") || url.startsWith("/api/mcache/")) return true;   // 28 Nov 2026 (39): the portfolio media on the stage panels, read only
  let rel; try { rel = decodeURIComponent(url); } catch { return false; }
  if (OWNER_ONLY_PAGES.has(rel)) return false;   // 27 Nov 2026 (39): the room is private to 39, never opened by a partner or guest code
  return rel === "/" || STATIC_FILES.has(rel) || (rel.startsWith("/vendor/") && !rel.startsWith("/vendor/env/")) || rel === "/vendor/env/onboarding.settings.json";   // the page itself: the same files anyone can load before signing in
}
const ACC_FAILS = new Map(), ACC_GLOBAL = { fails: [], until: 0 };
const LEDGER_DIR = () => pathResolve(DELIVERABLES_ROOT, "_ledger");
function accessLog(req, result) {   // time, address and result. Never the code.
  const line = `${new Date().toISOString()}\t${clientId(req)}\t${result}`;
  console.log("Access: " + line.replace(/\t/g, "  "));
  try { mkdirSync(LEDGER_DIR(), { recursive: true }); appendFileSync(pathResolve(LEDGER_DIR(), "access.log"), line + "\n"); } catch {}
}
function readBody(req, max = 4096) {
  return new Promise((resolve) => { let n = 0; const parts = [];
    req.on("data", (d) => { n += d.length; if (n > 65536) { resolve(null); req.destroy(); } else if (n <= max) parts.push(d); });   // too long: still answered, never parsed
    req.on("end", () => { if (n > max) return resolve(null); try { resolve(JSON.parse(Buffer.concat(parts).toString("utf8") || "{}")); } catch { resolve(null); } });
    req.on("error", () => resolve(null)); });
}
const jsonOut = (res, code, obj, headers = {}) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers }); res.end(JSON.stringify(obj)); };
const MSG_WRONG = "That code didn't work. Ask Tarek for your code.", MSG_LOCKED = "Too many tries. Try again in 15 minutes.", MSG_DEVICE = "Owner access needs this device verified first";
async function accessApi(req, res) {
  const now = Date.now(), id = clientId(req), f = ACC_FAILS.get(id) || { fails: [], until: 0 };
  if (now < f.until || now < ACC_GLOBAL.until) { accessLog(req, "locked"); return jsonOut(res, 429, { error: "locked", message: MSG_LOCKED }); }
  const body = await readBody(req);
  const code = body && typeof body.code === "string" ? body.code : "";
  const hit = code ? await matchCode(code, CODEBOOK()) : null;
  if (!hit) {   // 5 wrong tries from one address in 10 minutes, then 15 minutes locked. A right code does not wipe earlier wrong ones.
    f.fails = f.fails.filter((t) => now - t < 600000); f.fails.push(now);
    if (f.fails.length >= 5) { f.until = now + 900000; f.fails = []; }
    ACC_FAILS.set(id, f);
    ACC_GLOBAL.fails = ACC_GLOBAL.fails.filter((t) => now - t < 600000); ACC_GLOBAL.fails.push(now);
    if (ACC_GLOBAL.fails.length >= 40) { ACC_GLOBAL.until = now + 900000; ACC_GLOBAL.fails = []; console.log("ACCESS CODES PAUSED for 15 minutes: 40 wrong codes in 10 minutes."); }
    accessLog(req, "wrong");
    return jsonOut(res, 401, { error: "wrong", message: MSG_WRONG });
  }
  if (hit.route === OWNER_ROUTE) {
    if (!deviceTrusted(deviceOf(req), DEVICES_FILE)) { accessLog(req, "owner code refused: device not verified"); return jsonOut(res, 403, { error: "device", message: MSG_DEVICE }); }
    accessLog(req, "ok owner");
    const r = ownerSession(req, true, false); res.writeHead(r.status, r.headers); return res.end(r.body);
  }
  const token = randomBytes(24).toString("hex"); SESSIONS.set(token, { exp: now + PARTNER_MS, door: "online", scope: "partner:" + hit.route, hash: hit.hash });
  accessLog(req, "ok partner:" + hit.route);
  return jsonOut(res, 200, { scope: "partner", route: hit.route }, { "Set-Cookie": `hamza_partner=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${PARTNER_MS / 1000}` });
}

// ---- the public journey: the only data a partner session can read ----
const EXAMPLES_DIR = pathResolve(process.env.HAMZA_EXAMPLES_DIR || "portfolio/UNMADE Examples");
const EXAMPLE_STEPS = [[1, "Concepts"], [2, "PPM"], [3, "Shots"], [4, "Film"]];
const EXAMPLE_TYPES = { ".mp4": "video", ".mov": "video", ".jpg": "image", ".jpeg": "image", ".png": "image", ".webp": "image", ".pdf": "pdf" };
const EXAMPLE_LABEL = "Example work. Not a real client.";
const MODELS_FILE = pathResolve(process.env.HAMZA_MODELS_FILE || "knowledge/hamza/HAMZA_20_Project_Models_QA_v0.1.txt");
const GUIDE_FILE = process.env.HAMZA_GUIDE_FILE || ".hamza-guide-agent";
const ROUTES_FILE = process.env.HAMZA_ROUTES_FILE || "access-routes.json";
// the guide voice agent for partners. Never the owner agent: with no guide file, or the owner's id in it, partners get text only.
function guideAgent() {
  try { const id = existsSync(GUIDE_FILE) ? readFileSync(GUIDE_FILE, "utf8").trim() : ""; return /^agent_[a-z0-9]{10,60}$/.test(id) && id !== HAMZA_AGENT_ID ? id : null; } catch { return null; }
}
let MODELS = null, MODELS_STAMP = "";
function loadModels() {   // the 20 project models, read from the text copy of the workbook (re-read only when the file changes)
  let stamp = ""; try { const st = statSync(MODELS_FILE); stamp = st.mtimeMs + ":" + st.size; } catch { return []; }
  if (MODELS && stamp === MODELS_STAMP) return MODELS;
  const out = [], txt = readFileSync(MODELS_FILE, "utf8"), index = {};
  for (const l of (txt.split(/^=+\nSHEET: Index\n=+\n/m)[1] || "").split(/^=+$/m)[0].split("\n")) { const c = l.split(" | "), m = c[0].match(/^(\d\d) /); if (m && c.length >= 3) index[m[1]] = { industry: c[1].trim(), buyer: c[2].trim() }; }
  for (const block of txt.split(/^=+\nSHEET: /m).slice(1)) {
    const lines = block.split("\n"), head = lines[0].trim(), m = head.match(/^(\d\d) (.+)$/); if (!m) continue;
    const rows = lines.slice(2).map((l) => l.split(" | ")).filter((c) => c.length >= 3), get = (sec, q) => ((rows.find((c) => c[0] === sec && (!q || c[1].includes(q))) || [])[2] || "").trim();
    const stages = rows.filter((c) => /^Workflow \d+$/.test(c[0])).map((c) => { const t = (c[1].match(/work: (.+?)\?\s*$/) || [])[1] || c[1], g = (c[2].match(/Gate: (.+?)(?:\.|$)/) || [])[1] || "";
      return { n: Number(c[0].slice(9)), title: t.trim(), gate: g.trim() }; });
    out.push({ id: m[1], name: m[2].trim(), industry: (index[m[1]] || {}).industry || "", who: (index[m[1]] || {}).buyer || "", title: (lines.find((l, i) => i > 1 && l.trim() && !l.includes(" | ")) || "").trim(), asks: get("Purpose", "ask for"), buyer: get("Purpose", "who pays"), problem: get("Problem"),
      inputs: get("Inputs"), stages, people: get("RACI"), specialists: get("Agents"), outputs: get("Outputs"), controls: get("Controls"), pilot: get("Pilot") });
  }
  MODELS = out; MODELS_STAMP = stamp; return out;
}
const STOP = new Set("a an and the of for to in on with my our your we i want need build make create would like new that this is it be can how help me us from by or as at into app system platform tool business company".split(" "));
// everyday words for a model's industry, so "a film" or "an ad" finds advertising and "a shop" finds retail
const ALSO = { film: "advertising", video: "advertising", commercial: "advertising", advert: "advertising", ads: "advertising", tvc: "advertising", shop: "retail", store: "retail", school: "education", course: "education",
  hotel: "hospitality", restaurant: "food", clinic: "healthcare", hospital: "healthcare", factory: "manufacturing", concert: "events", festival: "events", song: "music", album: "music", newspaper: "news", magazine: "news", bank: "banking" };
const words = (t) => String(t || "").toLowerCase().replace(/\b([a-z]+)\b/g, (w) => ALSO[w] ? w + " " + ALSO[w] : w).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ing|ers|er|es|s)$/, ""));
// A draft workflow for what the visitor typed: the closest of the 20 project models, read straight from the workbook. No agent runs, no tool is called, nothing is written.
// Everyday words people use for each model (the workbook names a newsroom; people say "newspaper"). Still word matching, not reasoning.
const MODEL_WORDS = { "01": "film ad advert advertisement commercial campaign video tvc brand launch promo content shoot", "02": "newspaper news journalist journalism editor magazine publication press reporter", "03": "bank banking outage resilience",
  "04": "course school university lesson teach teacher curriculum class education", "05": "event concert festival conference wedding exhibition show ceremony", "06": "song album single music artist label release track ep",
  "07": "furniture sofa chair kitchen cabinet", "08": "cable tender bid", "09": "export shipment abroad", "10": "construction building contractor site", "11": "compound community residents estate developer", "12": "apprentice apprenticeship vocational trainee",
  "13": "hotel guest hospitality resort", "14": "shop store retail ecommerce catalogue", "15": "clinic referral hospital patient", "16": "logistics freight delivery warehouse", "17": "government citizen ministry municipality",
  "18": "rail train metro railway", "19": "food catering restaurant bakery", "20": "supplier factory manufacturer sme" };
const MODEL_ALIAS = Object.fromEntries(Object.entries(MODEL_WORDS).map(([id, t]) => [id, new Set(words(t))]));
function draftPlan(want, modelId) {
  const models = loadModels(); if (!models.length) return { error: "The project models are not on this Mac." };
  const index = models.map((m) => ({ id: m.id, name: m.name, title: m.title }));
  let pick = modelId ? models.find((m) => m.id === modelId) : null, matched = !!pick;
  if (!pick) { const w = new Set(words(want)); let best = 0;
    for (const m of models) { const name = new Set(words(m.name + " " + m.title + " " + m.industry + " " + m.who)), rest = new Set(words(m.asks + " " + m.buyer + " " + m.problem + " " + m.outputs + " " + m.inputs + " " + m.stages.map((s) => s.title).join(" ")));
      const alias = MODEL_ALIAS[m.id] || new Set(); let sc = 0; for (const x of w) sc += alias.has(x) ? 4 : name.has(x) ? 3 : rest.has(x) ? 1 : 0;
      if (sc > best) { best = sc; pick = m; } }
    matched = best > 0; }
  if (!pick) return { status: "no_match", note: "None of the 20 proposed models is close to that yet. Pick the nearest one to see how a draft looks.", models: index };
  return { status: "draft", label: "Draft plan. Proposed, not built, not tested.", matched, model: { id: pick.id, name: pick.name, title: pick.title }, asks: pick.asks, starts_with: pick.inputs,
    stages: pick.stages, people: pick.people, specialists: pick.specialists, outputs: pick.outputs, controls: pick.controls, first_proof: pick.pilot,
    note: "This is a proposed workflow from HAMZA's project models. Nothing has run and nothing was saved.", models: index };
}
function exampleFiles() {
  return EXAMPLE_STEPS.map(([n, name]) => { const dir = pathResolve(EXAMPLES_DIR, `${n} ${name}`); let files = [];
    try { files = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith(".") && EXAMPLE_TYPES[pathExt(e.name).toLowerCase()]).map((e) => e.name).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
      .map((f) => ({ name: f.replace(/\.[^.]+$/, ""), kind: EXAMPLE_TYPES[pathExt(f).toLowerCase()], url: `/api/public/examples/${n}/${encodeURIComponent(f)}` })); } catch {}
    return { n, name, files }; });
}
function sendFile(req, res, file, type, extra = {}) {
  const size = statSync(file).size, rg = req.headers.range && String(req.headers.range).match(/bytes=(\d*)-(\d*)/), head = { "Content-Type": type, "Cache-Control": "no-store", "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff", ...extra };
  if (rg && (rg[1] || rg[2])) { let a = rg[1] ? +rg[1] : size - +rg[2], b = rg[1] && rg[2] ? +rg[2] : size - 1; a = Math.max(0, a); b = Math.min(size - 1, b);
    if (a > b) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { ...head, "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": b - a + 1 }); return req.method === "GET" ? createReadStream(file, { start: a, end: b }).pipe(res) : res.end(); }
  res.writeHead(200, { ...head, "Content-Length": size }); return req.method === "GET" ? createReadStream(file).pipe(res) : res.end();
}
async function publicApi(req, res, url, route) {
  const what = url.slice(12);
  if (what === "route") { let info = {}; try { info = (JSON.parse(readFileSync(ROUTES_FILE, "utf8")) || {})[route] || {}; } catch {}
    return jsonOut(res, 200, { route: route || OWNER_ROUTE, name: String(info.name || route || OWNER_ROUTE).slice(0, 60), welcome: String(info.welcome || "Welcome to HAMZA.").slice(0, 200), label: EXAMPLE_LABEL, voice: guideAgent(), open: route === "guest" }); }
  // 28 Nov 2026 (39): visitors see every media panel too (NOJARA, The Founder, UNMADE Examples, Insights, Channel 2412). Read only: the list of
  // portfolio files and the files themselves (/media/, /api/mcache/). Nothing else of the owner's stage opens.
  if (what === "world") { const w = loadWorld(); return jsonOut(res, 200, { world: { ...w, environments: (w.environments || []).map((e) => ({ id: e.id, name: e.name, palette: e.palette, shape: e.shape, purpose: e.purpose, chroma: e.chroma, scene: e.scene, workflow: e.workflow, linked: e.linked })) } }); }   // 28 Nov 2026 (39): visitors see every environment (read only)
  if (what === "channels") return jsonOut(res, 200, { channels: MCACHE ? MCACHE.enrich(listChannels(PORTFOLIO)) : listChannels(PORTFOLIO) });
  if (what === "roster") return jsonOut(res, 200, { label: EXAMPLE_LABEL, agents: roster.agents.filter((a) => a.code !== "MZ").map((a) => ({ code: a.code, name: a.name, aka: a.aka || [], role: a.role, delivers: String(a.contract || "").split(/(?<=\.)\s/)[0] })) });
  if (what === "examples") return jsonOut(res, 200, { label: EXAMPLE_LABEL, steps: exampleFiles() });
  if (what.startsWith("examples/")) {
    let parts; try { parts = what.slice(9).split("/").map(decodeURIComponent); } catch { parts = []; }
    const step = EXAMPLE_STEPS.find(([n]) => String(n) === parts[0]), name = parts[1] || "", type = EXAMPLE_TYPES[pathExt(name).toLowerCase()];
    if (parts.length !== 2 || !step || !type || name.startsWith(".") || /[\/\\\0]/.test(name)) { res.writeHead(404); return res.end("Not found"); }
    const abs = pathResolve(EXAMPLES_DIR, `${step[0]} ${step[1]}`, name);
    let real; try { real = realpathSync(abs); } catch { res.writeHead(404); return res.end("Not found"); }
    if (!real.startsWith(realpathSync(EXAMPLES_DIR) + "/") || !statSync(real).isFile()) { res.writeHead(403); return res.end("Not allowed"); }
    return sendFile(req, res, real, STATIC_TYPES[pathExt(name).toLowerCase()] || (pathExt(name).toLowerCase() === ".mov" ? "video/quicktime" : "application/octet-stream"), { "Content-Disposition": "inline" });
  }
  if (what === "plan") { const b = await readBody(req); if (!b) return jsonOut(res, 400, { error: "Send {want} as JSON." });
    return jsonOut(res, 200, draftPlan(String(b.want || "").slice(0, 600), /^\d\d$/.test(String(b.model || "")) ? String(b.model) : null)); }
  return jsonOut(res, 404, { error: "Unknown" });
}
const STATIC_TYPES = { ".otf": "font/otf", ".woff2": "font/woff2", ".ttf": "font/ttf", ".pdf": "application/pdf", ".png": "image/png", ".webp": "image/webp", ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css; charset=utf-8", ".mjs": "text/javascript", ".wasm": "application/wasm",
                       ".task": "application/octet-stream", ".tflite": "application/octet-stream", ".txt": "text/plain; charset=utf-8", ".map": "application/json", ".mp4": "video/mp4",
                       ".json": "application/json", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".bin": "application/octet-stream", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
                       ".svg": "image/svg+xml", ".stl": "model/stl", ".obj": "text/plain; charset=utf-8", ".mtl": "text/plain; charset=utf-8", ".hdr": "application/octet-stream", ".ktx2": "image/ktx2" };
const HERE = realpathSync(".");
const MP_GZ = new Map();   // gzipped MediaPipe files, made on first request
function staticResponse(url) {
  if (url === "/" ) url = "/stage.html";
  let rel; try { rel = decodeURIComponent(url); } catch { return null; }
  if (!STATIC_FILES.has(rel) && !rel.startsWith("/vendor/")) return null;
  const abs = pathResolve(HERE, "." + rel);
  if (!abs.startsWith(HERE + "/") || !existsSync(abs)) return { status: 404, headers: {}, body: "Not found" };
  const real = realpathSync(abs);
  if (!real.startsWith(HERE + "/vendor/") && !STATIC_FILES.has("/" + real.slice(HERE.length + 1))) return { status: 403, headers: {}, body: "Not allowed" };
  const type = STATIC_TYPES[pathExt(real)];
  if (!type || !statSync(real).isFile()) return { status: 403, headers: {}, body: "Not allowed" };
  const ext = pathExt(real), big = /^\/vendor\/(models|lib|mediapipe)\//.test(rel) || rel.startsWith("/assets/fonts/") || rel.startsWith("/assets/agents/");   // 21 Dec 2026 (Tier A): agent face/avatar PNGs also cached 24h + 7d stale-while-revalidate (personas.json stays no-cache via ext !== ".json")
  return { status: 200, headers: { "Content-Type": type, "Cache-Control": big && ext !== ".json" ? "public, max-age=86400, stale-while-revalidate=604800" : "no-cache", "Accept-Ranges": "bytes" }, file: real };
}
function handle(req, res) {
  { const u = (req.url || "").split("?")[0];
    // 2 Dec 2026 (run 3, step 4): the one unauthenticated health probe. No secrets: up or not, is the WebSocket door attached, seconds up, version.
    // HTTP ALLOW-LIST (everything else under /api/ needs the owner token, checked further down): /healthz, /api/whoami, /api/access(/leave), /auth, /api/public/* (guest-route
    // read endpoints, no writes except the public plan), and portfolio media only while the open door is on. Static stage assets are public and carry no data.
    if (u === "/healthz" && (req.method === "GET" || req.method === "HEAD")) { res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      return res.end(req.method === "HEAD" ? undefined : JSON.stringify({ ok: true, ws: !!wss && (!ONLINE || !!wssOnline), uptime_s: Math.round(process.uptime()), version: BRAIN_VERSION })); }
    // Hamza HQ (ElevenLabs) calls these server to server with its own key (X-Hamza-Key, checked in the handler); they are not part of the stage.
    // 26 Nov 2026 fix: this runs BEFORE the partner gate. With the guest door open, a cookie-less online request counts as a "guest" partner,
    // so every Hamza tool call (stage_state, give_task, status...) was refused with 403 "Not available on a partner session".
    if (u.startsWith("/hamza/")) return HAMZA ? HAMZA.handler(req, res, u.slice(7).replace(/[^a-z_]/g, "")) : (res.writeHead(503), res.end());
    // 27 Nov 2026 (39): idea PDFs Hamza sends on WhatsApp. Public by unguessable link only; nothing else under /d/ is served.
    if (u.startsWith("/d/") && (req.method === "GET" || req.method === "HEAD")) { const rp = reportFile(u);   // 30 Nov 2026 (39): agent report image + its preview page
      if (rp) { res.writeHead(200, { "Content-Type": rp.type, "Cache-Control": "private, max-age=86400", "X-Robots-Tag": "noindex" }); return req.method === "HEAD" ? res.end() : res.end(readFileSync(rp.file)); }
      const f = demoFile(u);
      if (!f) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found"); }
      res.writeHead(200, { "Content-Type": "application/pdf", "Content-Disposition": "inline; filename=\"HAMZA-idea.pdf\"", "Cache-Control": "private, max-age=86400", "X-Robots-Tag": "noindex" });
      return req.method === "HEAD" ? res.end() : res.end(readFileSync(f)); } }
  const PARTNER = partnerOf(req);
  // ONE check for everything a partner session touches: if it is not on the allowlist it is refused here, before any route runs.
  if ((req.url || "").split("?")[0] === "/room.html" && (req.method === "GET" || req.method === "HEAD") && !authed(req)) {   // 27 Nov 2026 (39): the private room asks for the owner's key instead of a dead end
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }); return res.end(ROOM_SIGNIN);
  }
  if (PARTNER && !partnerMay(req.method, (req.url || "/").split("?")[0])) { res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }); return res.end("Not available on a partner session"); }
  const url = (req.url || "/").split("?")[0];
  if (vendorPrivate(url) && !authed(req)) { res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }); return res.end("Owner only."); }
  if (req.cerebroOnline) {
    res.setHeader("Content-Security-Policy", `frame-ancestors ${FRAME_ANCESTORS}`);
    res.setHeader("Referrer-Policy", "no-referrer"); res.setHeader("X-Content-Type-Options", "nosniff");
  } else res.setHeader("Content-Security-Policy", "frame-ancestors 'self'");
  const POSTS = req.method === "POST" && (url === "/api/access" || url === "/api/access/leave" || url === "/api/public/plan" || url === "/api/stt" || url === "/api/tts" || url === "/api/onboarding/lock" || url === "/api/room/upload" || url === "/api/rt/publish");
  if (req.method !== "GET" && req.method !== "HEAD" && !POSTS) { res.writeHead(405); return res.end(); }
  if (OWNER_ONLY_PAGES.has(url) && !authed(req)) { res.writeHead(401, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }); return res.end("Private. Open it from your own Hamza session."); }   // 27 Nov 2026 (39): the room is 39's alone
  if (!originOk(req)) { res.writeHead(403); return res.end("Not allowed from another site"); }
  if (url === "/api/access" || url === "/api/access/leave") {
    if (!req.cerebroOnline || !ONLINE) { res.writeHead(404); return res.end("Access codes work on the online door only"); }
    if (req.method !== "POST") { res.writeHead(405); return res.end(); }
    if (url === "/api/access/leave") { const t = (String(req.headers.cookie || "").match(/(?:^|;\s*)hamza_partner=([a-f0-9]{48})/) || [])[1]; if (t) SESSIONS.delete(t); return jsonOut(res, 200, { ok: true }, { "Set-Cookie": PARTNER_CLEAR }); }
    return void accessApi(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch {} });
  }
  if (url.startsWith("/api/public/")) {
    if (!PARTNER && !authed(req)) { res.writeHead(401); return res.end("Access code needed"); }
    if ((url === "/api/public/plan") !== (req.method === "POST")) { res.writeHead(405); return res.end(); }
    return void publicApi(req, res, url, PARTNER).catch(() => { try { res.writeHead(500); res.end(); } catch {} });
  }
  if (PARTNER && url === "/api/whoami") return jsonOut(res, 200, { local: false, share: SHARE, online: true, authed: false, journey: true, scope: "partner", route: PARTNER });
  if (url === "/api/whoami") { res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return res.end(JSON.stringify({ local: isLocal(req), share: SHARE, online: !!req.cerebroOnline, authed: authed(req), journey: !!req.cerebroOnline, scope: authed(req) ? "owner" : null, version: BRAIN_VERSION, web: WEB_AGENTS.size, gcal: GCAL ? GCAL.state().linked : false })); }
  if (url === "/auth") {
    if (!(req.cerebroOnline ? ONLINE : SHARE)) { res.writeHead(404); return res.end("Sharing is off"); }
    const r = tryCode(req, new URL(req.url, "http://x").searchParams.get("code"));
    res.writeHead(r.status, r.headers || {}); return res.end(r.body || "");
  }
  const PUBLIC_MEDIA = req.method === "GET" || req.method === "HEAD" ? (url.startsWith("/media/") || url.startsWith("/api/mcache/")) && doorOpen() : false;   // 28 Nov 2026 (39): portfolio media for visitors
  if ((url.startsWith("/media/") || url.startsWith("/api/") || url.startsWith("/deck/")) && !authed(req) && !PUBLIC_MEDIA) { res.writeHead(401); return res.end("Access code needed"); }
  if (url === "/api/rt/publish" || url === "/api/rt/state") {   // 28 Nov 2026 (BN): runtime events in. Owner session only: this sits behind the /api/ gate above, and is not on the partner allowlist.
    if (url === "/api/rt/state") return jsonOut(res, 200, { ...RTHUB.state(), clients: RTHUB.clients(), acks: RTHUB.acks().slice(-50) });
    return void (async () => { const body = await readBody(req, 65536); if (!body) return jsonOut(res, 400, { error: "bad body" }); const r = RTHUB.publish(body); return jsonOut(res, r.ok ? 200 : 422, r); })();
  }
  if (url === "/api/onboarding/lock") {   // Wasla 27 Nov 2026: 39's Lock on the onboarding tweaks panel. Owner session only (partners never reach here: not on the allowlist). Changes values of ids already in the file; adds nothing.
    if (req.method !== "POST") { res.writeHead(405); return res.end(); }
    return void (async () => {
      const body = await readBody(req, 32768), F = pathResolve("vendor/env/onboarding.settings.json");
      if (!body || typeof body.values !== "object" || !body.values) return jsonOut(res, 400, { error: "bad body" });
      let j; try { j = JSON.parse(readFileSync(F, "utf8")); } catch { return jsonOut(res, 500, { error: "settings file unreadable" }); }
      const byId = new Map((j.objects || []).map((o) => [o.id, o])); let n = 0; const bad = [];
      for (const [k, v] of Object.entries(body.values)) {
        const o = byId.get(k); if (!o) { bad.push(k); continue; }
        const ty = typeof o.default; if (ty === "number" ? typeof v !== "number" || !isFinite(v) : ty === "boolean" ? typeof v !== "boolean" : typeof v !== "string" || v.length > 400) { bad.push(k); continue; }
        if (o.type === "colour" && !/^#[0-9a-fA-F]{6}$/.test(v)) { bad.push(k); continue; }
        o.value = v; n++;
      }
      if (!n) return jsonOut(res, 422, { error: "nothing valid to save", rejected: bad });
      j.status = "locked by 39 " + new Date().toISOString();
      try { copyFileSync(F, F + ".prev"); writeFileSync(F, JSON.stringify(j, null, 1) + "\n"); } catch (e) { return jsonOut(res, 500, { error: "write failed" }); }
      jsonOut(res, 200, { ok: true, saved: n, rejected: bad });
    })().catch(() => { try { res.writeHead(500); res.end(); } catch {} });
  }
  if (url === "/api/env/settings/lock") {   // Wasla 2 Dec 2026: 39's Lock on any world's tweaks panel. Owner session only (behind the /api/ gate; not on the partner allowlist). Changes values of ids already in vendor/env/<id>.settings.json; adds nothing; keeps a .prev copy.
    if (req.method !== "POST") { res.writeHead(405); return res.end(); }
    return void (async () => {
      const body = await readBody(req, 32768);
      if (!body || typeof body.values !== "object" || !body.values || !/^[a-z0-9-]{2,60}$/.test(String(body.id || ""))) return jsonOut(res, 400, { error: "bad body" });
      const F = pathResolve("vendor/env/" + body.id + ".settings.json");
      let j; try { j = JSON.parse(readFileSync(F, "utf8")); } catch { return jsonOut(res, 404, { error: "no settings file for that world" }); }
      const byId = new Map((j.objects || []).map((o) => [o.id, o])); let n = 0; const bad = [];
      for (const [k, v] of Object.entries(body.values)) {
        const o = byId.get(k); if (!o) { bad.push(k); continue; }
        const ty = typeof o.default; if (ty === "number" ? typeof v !== "number" || !isFinite(v) || (o.min != null && v < o.min) || (o.max != null && v > o.max) : ty === "boolean" ? typeof v !== "boolean" : typeof v !== "string" || v.length > 400) { bad.push(k); continue; }
        if (o.type === "colour" && !/^#[0-9a-fA-F]{6}$/.test(v)) { bad.push(k); continue; }
        o.value = v; n++;
      }
      if (!n) return jsonOut(res, 422, { error: "nothing valid to save", rejected: bad });
      j.status = "locked by 39 " + new Date().toISOString();
      try { copyFileSync(F, F + ".prev"); writeFileSync(F, JSON.stringify(j, null, 1) + "\n"); } catch (e) { return jsonOut(res, 500, { error: "write failed" }); }
      jsonOut(res, 200, { ok: true, saved: n, rejected: bad });
    })().catch(() => { try { res.writeHead(500); res.end(); } catch {} });
  }
  if (url.startsWith("/api/mizan/")) {   // MIZAN read-only routes: owner only, flag-gated, denied in no-gate mode, never for partner/public
    const g = mizanGate(req);
    if (!g.ok) { res.writeHead(g.status, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return res.end(JSON.stringify({ error: g.why })); }
    if (req.method !== "GET") { res.writeHead(405); return res.end(); }
    return void mizanApi(req, res, url.slice(11)).catch(() => { try { res.writeHead(500); res.end(); } catch {} });
  }
  if (url.startsWith("/deck/")) {
    // /deck/<project folder>/HAMZA-<name>.pdf|.html  (decks only, inside the deliverables folder)
    let parts; try { parts = decodeURIComponent(url).split("/").filter(Boolean); } catch { parts = []; }
    const ok = parts.length === 3 && /^[A-Za-z0-9._-]+$/.test(parts[1]) && /^(CEREBRO|HAMZA)-[A-Za-z0-9._-]+\.(pdf|html)$/.test(parts[2]);
    const abs = ok ? pathResolve(DELIVERABLES_ROOT, parts[1], parts[2]) : null;
    if (!abs || !abs.startsWith(DELIVERABLES_ROOT + "/") || !existsSync(abs)) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": STATIC_TYPES[pathExt(abs)], "Cache-Control": "no-store", "Content-Disposition": `inline; filename="${parts[2]}"` });
    return req.method === "GET" ? createReadStream(abs).pipe(res) : res.end();
  }
  if (url.startsWith("/media/")) {
    const r = mediaResponse(PORTFOLIO, url, req.headers.range);
    res.writeHead(r.status, r.headers);
    if (r.stream && req.method === "GET") return r.stream.pipe(res);
    return res.end(r.body || "");
  }
  if (url.startsWith("/api/mcache/")) return MCACHE ? MCACHE.serve(req, res, url) : (res.writeHead(404), res.end());
  if (url === "/api/scoutimg") return SCOUT ? SCOUT.image(req, res) : (res.writeHead(503), res.end());
  const st = staticResponse(url);
  if (st) {   // v1.27 byte ranges: Safari will not play a video (the El Generator hologram) from a server that cannot send part of a file
    // 25 Nov 2026 (iPad: the hand engine took too long over the funnel): the MediaPipe engine is 9.5 MB. It is sent gzipped (about 2.9 MB) and may be cached for a day, so the first
    // camera start downloads a third of the bytes and later starts none. X-Raw-Length tells the page the real size for its progress numbers.
    // the hand model: 7.8 MB that never changes at this address (rename the file to update it), so the iPad keeps it for a year. Only this file, not the stage or the other models.
    if (st.file && url === "/vendor/models/hand_landmarker.task") st.headers = { ...st.headers, "Cache-Control": "public, max-age=31536000, immutable" };
    if (st.file && url.startsWith("/vendor/mediapipe/")) {
      st.headers = { ...st.headers, "Cache-Control": "public, max-age=86400" };
      if (!req.headers.range && /\.(wasm|js|mjs)$/i.test(st.file) && /\bgzip\b/.test(String(req.headers["accept-encoding"] || ""))) {
        const key = st.file + ":" + statSync(st.file).mtimeMs, hit = MP_GZ.get(key), send = (buf) => { res.writeHead(200, { ...st.headers, "Content-Encoding": "gzip", "Vary": "Accept-Encoding", "Content-Length": buf.length, "X-Raw-Length": statSync(st.file).size }); res.end(req.method === "GET" ? buf : undefined); };
        if (hit) return send(hit);
        return zlibGzip(readFileSync(st.file), { level: 6 }, (err, buf) => { if (err) { res.writeHead(500); return res.end(); } MP_GZ.set(key, buf); send(buf); }); } }
    if (st.file && !st.headers["ETag"]) { const sx = statSync(st.file); st.headers = { ...st.headers, "ETag": 'W/"' + sx.size.toString(36) + "-" + Math.floor(sx.mtimeMs).toString(36) + '"', "Last-Modified": sx.mtime.toUTCString() };
      if (req.headers["if-none-match"] === st.headers["ETag"]) { res.writeHead(304, { ETag: st.headers["ETag"], "Cache-Control": st.headers["Cache-Control"] }); return res.end(); }
      // gzip text and wasm for any static file the first time it is asked for (made once, kept in memory): the 3.2 MB pitch page and three.js shrink to a third
      if (!req.headers.range && sx.size > 2048 && sx.size < 12e6 && /\.(html|js|mjs|css|json|wasm|svg|txt|obj|mtl)$/i.test(st.file) && /\bgzip\b/.test(String(req.headers["accept-encoding"] || "")) && !st.headers["Content-Encoding"]) {
        const key = st.file + ":" + sx.mtimeMs, hit = MP_GZ.get(key), send = (buf) => { res.writeHead(200, { ...st.headers, "Content-Encoding": "gzip", "Vary": "Accept-Encoding", "Content-Length": buf.length }); res.end(req.method === "GET" ? buf : undefined); };
        if (hit) return send(hit);
        return zlibGzip(readFileSync(st.file), { level: 6 }, (err, buf) => { if (err) { res.writeHead(500); return res.end(); } MP_GZ.set(key, buf); send(buf); }); } }
    if (st.file) { const size = statSync(st.file).size, rg = req.headers.range && String(req.headers.range).match(/bytes=(\d*)-(\d*)/);
      if (rg && (rg[1] || rg[2])) { let a = rg[1] ? +rg[1] : size - +rg[2], b = rg[1] && rg[2] ? +rg[2] : size - 1; a = Math.max(0, a); b = Math.min(size - 1, b);
        if (a > b) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
        res.writeHead(206, { ...st.headers, "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": b - a + 1 }); return req.method === "GET" ? createReadStream(st.file, { start: a, end: b }).pipe(res) : res.end(); }
      res.writeHead(200, { ...st.headers, "Content-Length": size }); return req.method === "GET" ? createReadStream(st.file).pipe(res) : res.end(); }
    res.writeHead(st.status, st.headers); return res.end(st.body || ""); }
  if (url === "/api/world") { res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return res.end(JSON.stringify(loadWorld())); }
  // 2 Dec 2026 (39, Pitch Studio Phase 1): the environment registry, built on every request from world.json plus the scene files in vendor/env,
  // so a new environment lands by itself. Metadata only (never file contents). Visitors get only the live worlds; drafts and templates are owner-only.
  if (url === "/api/env-registry") {
    const out = [], seen = new Set(), dir = pathResolve("vendor/env"), mt = (f) => { try { return new Date(statSync(f).mtimeMs).toISOString(); } catch { return null; } };
    const steps = (id) => { try { const j = JSON.parse(readFileSync(pathResolve(dir, id + ".workflow.json"), "utf8")); return (j.steps || j.workflow || []).length; } catch { return 0; } };
    const NOT_WORLDS = new Set(["materials"]);
    for (const e of (loadWorld().environments || [])) { if (!e || !e.id || seen.has(e.id)) continue; seen.add(e.id);
      out.push({ id: e.id, name: e.name || e.id, palette: e.palette || "ice", entry: existsSync(pathResolve(dir, e.id + ".js")) ? `vendor/env/${e.id}.js` : null, status: "live", staged: true, steps: steps(e.id), updated: mt(pathResolve(dir, e.id + ".js")) || e.created || null }); }
    let files = []; try { files = readdirSync(dir); } catch {}
    for (const f of files) { const m = f.match(/^([a-z0-9-]{2,48})\.js$/); if (!m || seen.has(m[1]) || NOT_WORLDS.has(m[1])) continue; seen.add(m[1]);
      out.push({ id: m[1], name: m[1].split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "), palette: "ice", entry: `vendor/env/${f}`, status: "draft", staged: false, steps: steps(m[1]), updated: mt(pathResolve(dir, f)) }); }
    try { for (const f of readdirSync(pathResolve(dir, "_templates"))) { const m = f.match(/^([a-z0-9-]+)\.js$/); if (m) out.push({ id: "template-" + m[1], name: "Template: " + m[1], palette: "ice", entry: `vendor/env/_templates/${f}`, status: "template", staged: false, steps: 0, updated: mt(pathResolve(dir, "_templates", f)) }); } } catch {}
    const owner = authed(req), list = owner ? out : out.filter((e) => e.status === "live");
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return res.end(JSON.stringify({ updated: new Date().toISOString(), owner, environments: list }));
  }
  if (url === "/api/voice") {
    // Hamza's voice button on the stage. The ElevenLabs key stays on this Mac; the page only gets a one-time link that expires in minutes.
    const key = existsSync(VOICE_KEY_FILE) ? readFileSync(VOICE_KEY_FILE, "utf8").trim() : (process.env.ELEVENLABS_API_KEY || "");
    const send = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); };
    if (!key) return send(503, { error: "Hamza's voice key is not set on the Mac. Run npm run voice-key, then restart the brain." });
    fetch(`https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${HAMZA_AGENT_ID}`, { headers: { "xi-api-key": key }, signal: AbortSignal.timeout(10000) })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok || !j.signed_url) throw new Error(r.status === 401 ? "ElevenLabs refused the voice key. Run npm run voice-key again." : "ElevenLabs did not answer (" + r.status + ")."); send(200, { signedUrl: j.signed_url }); })
      .catch((e) => { console.log("Hamza voice: " + e.message); send(502, { error: e.message }); });
    return;
  }
  if (url === "/api/tts") return AGENT_VOICE.handle(req, res);   // the talking avatars: an agent's reply in its own voice (agent-voice.mjs)
  if (url === "/api/room/upload") {   // 27 Nov 2026 (39): the room's paperclip. Any file into workspace/_room so every agent can open it; PDFs get a text copy, videos and GIFs get frames.
    if (req.method !== "POST") { res.writeHead(405); return res.end(); }
    const raw = (() => { try { return decodeURIComponent(String(req.headers["x-file-name"] || "file")); } catch { return "file"; } })();
    const safe = raw.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^\.+/, "").slice(-80) || "file";
    const chunks = []; let n = 0, dead = false;
    req.on("data", (c) => { n += c.length; if (n > 100 * 1024 * 1024) { dead = true; jsonOut(res, 413, { error: "File is over 100 MB." }); req.destroy(); } else chunks.push(c); });
    req.on("end", () => {
      if (dead) return;
      try {
        const dir = pathResolve(WORK_ROOT, "_room"); mkdirSync(dir, { recursive: true });
        const nm = `${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}-${safe}`, abs = pathResolve(dir, nm), extras = [];
        writeFileSync(abs, Buffer.concat(chunks));
        const ext = pathExt(nm).toLowerCase(), run = (cmd, args) => { try { return spawnSync(cmd, args, { timeout: 60000 }).status === 0; } catch { return false; } };
        if (ext === ".pdf" && run("pdftotext", ["-layout", abs, abs + ".txt"])) extras.push(abs + ".txt");
        if ([".docx", ".doc", ".rtf", ".pages"].includes(ext) && run("textutil", ["-convert", "txt", abs, "-output", abs + ".txt"])) extras.push(abs + ".txt");
        if ([".mp4", ".mov", ".webm", ".m4v", ".gif", ".avi", ".mkv"].includes(ext)) {
          const fd = abs + "-frames"; mkdirSync(fd, { recursive: true });
          if (run("ffmpeg", ["-loglevel", "error", "-i", abs, "-vf", "fps=1/2,scale=720:-2", "-frames:v", "10", pathResolve(fd, "frame-%02d.jpg")]))
            for (const f of readdirSync(fd).sort()) extras.push(pathResolve(fd, f));
        }
        jsonOut(res, 200, { ok: true, name: raw, path: "_room/" + nm, abs, bytes: n, extras });
      } catch (e) { jsonOut(res, 500, { error: "Could not save the file: " + String(e.message || e).slice(0, 120) }); }
    });
    return;
  }
  if (url === "/api/stt") {
    // Mic dictation fallback: the page posts a short recording, the key stays on this Mac, ElevenLabs Scribe returns the text.
    const send = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); };
    if (req.method !== "POST") return send(405, { error: "POST a recording to this address." });
    const key = existsSync(VOICE_KEY_FILE) ? readFileSync(VOICE_KEY_FILE, "utf8").trim() : (process.env.ELEVENLABS_API_KEY || "");
    if (!key) return send(503, { error: "The speech key is not set on the Mac. Run npm run voice-key, then restart the brain." });
    const chunks = []; let n = 0, dead = false;
    req.on("data", (c) => { n += c.length; if (n > 25 * 1024 * 1024) { dead = true; send(413, { error: "Recording is too long (over 25 MB)." }); req.destroy(); } else chunks.push(c); });
    req.on("end", async () => {
      if (dead) return;
      if (n < 800) return send(400, { error: "The recording was empty. Hold the mic a little longer and speak." });
      try {
        const mime = String(req.headers["content-type"] || "audio/webm").split(";")[0];
        const fd = new FormData();
        fd.append("model_id", "scribe_v1"); fd.append("tag_audio_events", "false");
        const lang = String(req.headers["x-stt-lang"] || ""); if (/^[a-z]{2,3}$/.test(lang)) fd.append("language_code", lang);
        fd.append("file", new Blob([Buffer.concat(chunks)], { type: mime }), "mic." + (mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : mime.includes("wav") ? "wav" : "webm"));
        const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": key }, body: fd, signal: AbortSignal.timeout(45000) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { console.log("STT: ElevenLabs " + r.status); return send(502, { error: r.status === 401 || r.status === 403 ? "ElevenLabs refused the key for speech to text. Run npm run voice-key again." : "ElevenLabs could not transcribe it (" + r.status + ")." }); }
        send(200, { text: String(j.text || "").trim() });
      } catch (e) { console.log("STT: " + e.message); send(502, { error: "Transcription failed: " + e.message }); }
    });
    return;
  }
  if (url === "/api/pp/status" && req.method === "GET") {   // WS 29 Nov 2026: PP status card, read-only view of runs/PP-backlog.json
    try { const raw = readFileSync(pathResolve(HERE, "runs", "PP-backlog.json"), "utf8"); const j = JSON.parse(raw); res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return res.end(JSON.stringify({ backlog: j, mtime: statSync(pathResolve(HERE, "runs", "PP-backlog.json")).mtimeMs })); }
    catch { res.writeHead(404, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ error: "no backlog" })); }
  }
  if (url.startsWith("/api/reg/")) return regApi(req, res, url.slice(9));
  if (url.startsWith("/dfile/") || url.startsWith("/wfile/")) return fileResponse(req, res, url);
  if (url === "/api/overview") { res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }); return res.end(JSON.stringify(overviewEvent())); }
  res.writeHead(404); res.end("Not found");
}
// v1.23 read-only data for the stage panels (projects, board, calendar, morning brief, crew)
async function mizanApi(req, res, what) {
  const out = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); };
  const q = new URL(req.url, "http://x").searchParams, f = mizanFlags();
  if (what === "status") { const v = f.solver ? await MIZAN.probe() : { available: false, note: "solver flag off" };
    const recent = [...(MIZAN._store.get("owner") || new Map()).values()].slice(-10).reverse().map((r) => ({ receipt_id: r.receipt.receipt_id, tool: r.receipt.tool, status: r.receipt.status, verdict: formatMizanVerdict(r.receipt.status, r.receipt.receipt_id), problem_id: r.receipt.problem_id, at: r.receipt.at, source_state: r.receipt.source_state }));
    return out(200, { enabled: f.enabled, solver: f.solver, stage_visible: f.stageVisible, environments: f.environments, engine: v, queue: MIZAN.active, recent, read_only: true }); }
  if (what === "config") {
    return out(200, { enabled: f.enabled, solver: f.solver, stage_visible: f.stageVisible, environments: f.environments, verdict_format: "Mizan: FEASIBLE (<receipt_id>)", invalid_modes: INVALID_MIZAN_MODES.slice(-10), read_only: true });
  }
  if (what === "receipt") { const r = MIZAN.recall("owner", String(q.get("id") || "")); return r ? out(200, { receipt: r.receipt, response: r.response }) : out(404, { error: "No such receipt for this session" }); }
  return out(404, { error: "No such MIZAN route" });
}
// 27 Nov 2026 (39): the full history of the house from the receipts, newest first: one line per agent delivery, with its project and status.
let HIST = null, HIST_STAMP = "";
function roomHistory() {
  let names = []; try { names = readdirSync("receipts"); } catch { return { items: [], projects: [] }; }
  const stamp = names.length + ":" + (names.length ? names.reduce((m, n) => (n > m ? n : m), "") : "");
  if (HIST && stamp === HIST_STAMP) return HIST;
  const rd = (n) => { try { return JSON.parse(readFileSync(pathResolve("receipts", n), "utf8")); } catch { return null; } };
  const approved = new Set(), blocked = [];
  for (const n of names) {
    if (n.startsWith("APPROVAL-")) { const a = rd(n); if (a && a.decision === "approved") { approved.add(a.approved_receipt); approved.add("CH:" + a.chain_id); } }
    if (n.startsWith("BLOCKED-")) { const b = rd(n); if (b) blocked.push(b); }
  }
  const nameOf = (code, fallback) => (roster.agents.find((a) => a.code === code) || {}).name || fallback || code;
  const firstAsk = (t) => { const m = String(t || "").match(/Original request from Tarek:\s*\n?([^\n]+)/); return (m ? m[1] : String(t || "").split("\n")[0]).trim().slice(0, 220); };
  const items = [];
  for (const n of names) {
    const m = n.match(/^([A-Z]{2})-(\d{10,})\.json$/); if (!m) continue;
    const r = rd(n); if (!r || r.stub) continue;
    const chain = r.chain_id || null, proj = chain && REG && REG.projectOfChain ? (REG.projectOfChain(chain) || {}).name || null : null;
    const ok = approved.has(r.receipt_id) || (chain && approved.has("CH:" + chain)), at = new Date(Number(m[2])).toISOString();
    items.push({ id: r.receipt_id || n.slice(0, -5), code: m[1], name: nameOf(m[1], r.sender), chain, project: proj, step: r.chain_step || null, at,
      task: firstAsk(r.task), output: String(r.output || "").slice(0, 8000), status: ok ? "completed" : "pending approval" });
  }
  for (const b of blocked) items.push({ id: "BLOCKED-" + (b.at || ""), code: b.code, name: nameOf(b.code, b.sender), chain: b.chain_id || null,
    project: b.chain_id && REG && REG.projectOfChain ? (REG.projectOfChain(b.chain_id) || {}).name || null : null, at: b.at, task: firstAsk(b.task), output: "", status: "blocked", note: String(b.message || "").slice(0, 200) });
  items.sort((x, y) => String(y.at).localeCompare(String(x.at)));
  let projects = []; try { projects = REG.snapshot().projects || []; } catch {}
  HIST = { at: new Date().toISOString(), items: items.slice(0, 600), projects }; HIST_STAMP = stamp; return HIST;
}
function regApi(req, res, what) {
  const q = new URL(req.url, "http://x").searchParams, out = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); };
  try {
    if (what === "snapshot") return out(200, REG.snapshot());
    if (what === "approvals") {   // 2 Dec 2026 (BN): one read-only feed of every approval in the register, newest first. Nothing here approves, sends back or edits; history is never deleted.
      const DAY = 864e5, nowMs = Date.now(), byChain = new Map();
      for (const p of (REG.data().projects || [])) for (const a of (p.approvals || [])) {
        const prev = byChain.get(a.chain); if (prev && String(prev.a.decided || prev.a.at || "") >= String(a.decided || a.at || "")) continue; byChain.set(a.chain, { a, p }); }
      const items = []; let all = 0;
      for (const [chain, { a, p }] of byChain) { all++;
        const cp = readCheckpoint(chain) || null, hold = held.get(chain);
        let status = a.state === "waiting" ? "pending" : a.state === "approved" ? "approved" : a.state === "sent back" ? "sent back" : a.state === "closed" ? "closed" : String(a.state || "unknown");
        if (status === "pending" && nowMs - Date.parse(a.at || 0) > 7 * DAY) status = "stale";   // the register's own rule: waiting more than 7 days
        const steps = cp && cp.steps || [], last = steps.filter((x) => x.state === "done").slice(-1)[0] || steps[steps.length - 1] || null;
        const stop = status === "pending" || status === "stale" ? (cp && cp.gate && cp.gate.kind ? "Held at " + (cp.gate.kind) + (last ? ", after " + (last.name || last.code) : "") : hold ? "Held for approval" + (last ? ", after " + (last.name || last.code) : "") : "Waiting on Tarek")
          : status === "sent back" ? "Sent back for a redo" : status === "closed" ? "Closed as superseded" : "Approved, finished";
        items.push({ id: chain, job: chain, project: p.name || "", project_id: p.id || "", task: (cp && cp.task) || (p.tasks || []).filter((t) => t.chain === chain)[0]?.title || "", status, state: a.state, at: a.at || null, decided: a.decided || null, decider: a.decided ? "Tarek" : null, waiting_on: status === "pending" || status === "stale" ? "Tarek" : null, stop, receipt: a.receipt || null, revision: a.revision || 0, note: a.note || null, restored: !!a.restored }); }
      items.sort((x, y) => String(y.decided || y.at || "").localeCompare(String(x.decided || x.at || "")));
      const counts = { all: items.length, pending: 0, stale: 0, approved: 0, "sent back": 0, closed: 0 }; for (const i of items) if (i.status in counts) counts[i.status]++;
      return out(200, { counts, stale_after_days: 7, items });
    }
    if (what === "history") return out(200, roomHistory());
    if (what === "whatsapp") return out(200, { items: CH ? CH.whatsappLog() : [] });   // 27 Nov 2026 (39): WhatsApp chats on the stage   // 27 Nov 2026 (39): every past job, task and output for the stage register and the room

    if (what === "project") { const d = REG.detail(q.get("id")); return d ? out(200, d) : out(404, { error: "No such project" }); }
    if (what === "board") return out(200, { columns: REG.taskBoard(q.get("project") || null) });
    if (what === "calendar") { const base = REG.dateOp({ action: "list", from: q.get("from") || undefined, days: q.get("days") || 42 });
      return GCAL.events(base.from, base.days).then((g) => { base.items = [...base.items, ...g].sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99"))); base.google = GCAL.state(); out(200, base); }, () => out(200, base)); }
    if (what === "brief") { const mb = REG.morningBrief({}); return GCAL.events(mb.date, 1).then((g) => { mb.google_today = g; out(200, mb); }, () => out(200, mb)); }
    if (what === "insights") return out(200, { ...REG.insights(), team: insights(computeStats("receipts", roster, { includeStub: STUB }), "receipts", { waiting: held.size }) });
    if (what === "crew") { const c = HAMZA && HAMZA.crew ? HAMZA.crew(q.get("code"), { full: q.get("full") === "1" }) : null; return c ? out(200, c) : out(404, { error: "No such agent" }); }
    if (what === "waiting") return out(200, { held: [...held.keys()] });
    if (what === "review") {   // v1.26 the review stack: every approval waiting, then every question, oldest first, each with its checkpoint
      const items = [];
      for (const [id, h] of held) { const c = readCheckpoint(id) || { chainId: id, task: h.task, project: h.project, total: (h.agents || []).length, done: (h.agents || []).length, gate: { kind: "approval" }, steps: (h.agents || []).map((c2, k) => ({ n: k + 1, code: c2, name: (roster.agents.find((a) => a.code === c2) || {}).name || c2, state: "done", headline: h.solo ? (String(h.output || "").split("\n").find((l) => l.trim()) || "").slice(0, 140) : undefined })) };
        if (h.solo && !readCheckpoint(id)) Object.assign(c, { solo: true, output: String(h.output || "").slice(0, 4000), approve_does: "Like: the work is accepted as it is and the register shows it as Accepted. Nothing is sent or published.", sendback_does: "Dislike: the agent redoes it with your note (revision " + ((h.revision || 0) + 1) + "), and it comes back here." });
        items.push({ ...c, gate: { ...(c.gate || {}), kind: "approval" }, waiting_since: h.at || null }); }
      const oq = openQuestions();
      for (const t of trail.values()) if (t.cp && t.cp.gate && t.cp.gate.kind === "question" && !items.some((x) => x.chainId === t.cp.chainId)) items.push({ ...t.cp, q: oq.find((x) => x.chainId === t.cp.chainId) || null });
      for (const x of oq) if (!items.some((it) => it.q && it.q.id === x.id)) items.push({ chainId: x.id, q: x, task: x.task, project: x.project || (REG && x.chainId && (REG.projectOfChain(x.chainId) || {}).name) || "", total: 1, done: 1,
        steps: [{ n: 1, code: x.code, name: x.name, state: "asking" }], gate: { kind: "question", agent: x.name, question: x.question, at: x.at }, waiting_since: x.at });
      items.sort((x, y) => String(x.waiting_since || x.at || "").localeCompare(String(y.waiting_since || y.at || "")));
      return out(200, { items });
    }
    if (what === "genstills") {   // 2 Dec 2026 (39: "I need to see the generated images in the environment"): every generated still, newest first, for the UNMADE monitors. Read only.
      const root = pathResolve(WORK_ROOT, "generations"), items = [];
      try { for (const run of readdirSync(root)) for (const [sub, rx, kind] of [["stills", /\.(png|jpe?g|webp)$/i, "image"], ["film", /\.(mp4|webm|mov)$/i, "video"]]) {
        const sd = pathResolve(root, run, sub); let fs2 = []; try { fs2 = readdirSync(sd); } catch { continue; }
        for (const f of fs2) { if (!rx.test(f) || f.startsWith(".")) continue; let st; try { st = statSync(pathResolve(sd, f)); } catch { continue; }
          items.push({ run, kind, shot: f.replace(/\.[^.]+$/, ""), url: "/wfile/" + ["generations", run, sub, f].map(encodeURIComponent).join("/"), at: st.mtimeMs }); } } } catch {}
      items.sort((x, y) => y.at - x.at || String(x.shot).localeCompare(String(y.shot)));
      return out(200, { items: items.slice(0, 60) });
    }
    if (what === "checkpoint") { const c = readCheckpoint(String(q.get("chain") || "")); return c ? out(200, c) : out(404, { error: "No checkpoint for that chain" }); }
    if (what === "envcp") {   // v1.26 the newest checkpoint of an environment's project, live or finished, so its world always shows real work
      const env = String(q.get("env") || "").toLowerCase().trim(); if (!env) return out(400, { error: "env is required" });
      let best = null;
      for (const id of new Set([...trail.keys(), ...Object.keys(CPI)])) { const c = readCheckpoint(id); if (!c || !c.project) continue;
        const pj = String(c.project).toLowerCase(); if (!pj.includes(env) && !env.includes(pj)) continue;
        if (!best || String(c.at || "") > String(best.at || "")) best = c; }
      return best ? out(200, best) : out(404, { error: "No work in this environment yet" });
    }
  } catch (e) { return out(500, { error: String(e.message || e) }); }
  return out(404, { error: "Unknown" });
}
// v1.23 the file viewer: any file inside a deliverables project folder, or a file an agent wrote in the workspace. Read only.
const VIEW_TYPES = { ".md": "text/plain; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".json": "application/json", ".csv": "text/plain; charset=utf-8", ".pdf": "application/pdf", ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mp3": "audio/mpeg", ".wav": "audio/wav" };
function fileResponse(req, res, url) {
  let rel; try { rel = decodeURIComponent(url.slice(7)); } catch { res.writeHead(400); return res.end(); }
  const base = url.startsWith("/dfile/") ? DELIVERABLES_ROOT : WORK_ROOT;
  if (/(^|\/)\.|\0/.test(rel) || rel.includes("..")) { res.writeHead(403); return res.end("Not allowed"); }
  const abs = pathResolve(base, rel), type = VIEW_TYPES[pathExt(abs).toLowerCase()];
  if (!abs.startsWith(base + "/") || !type || !existsSync(abs)) { res.writeHead(404); return res.end("Not found"); }
  let real; try { real = realpathSync(abs); } catch { res.writeHead(404); return res.end(); }
  if (!real.startsWith(realpathSync(base) + "/") || !statSync(real).isFile()) { res.writeHead(403); return res.end("Not allowed"); }
  const size = statSync(real).size, rg = req.headers.range && String(req.headers.range).match(/bytes=(\d*)-(\d*)/);
  const head = { "Content-Type": type, "Cache-Control": "no-store", "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff", ...(type.startsWith("text/html") ? { "Content-Security-Policy": "sandbox allow-same-origin" } : {}) };
  if (rg && (rg[1] || rg[2])) { let a = rg[1] ? +rg[1] : size - +rg[2], b = rg[1] && rg[2] ? +rg[2] : size - 1; a = Math.max(0, a); b = Math.min(size - 1, b);
    if (a > b) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { ...head, "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": b - a + 1 }); return req.method === "GET" ? createReadStream(real, { start: a, end: b }).pipe(res) : res.end(); }
  res.writeHead(200, { ...head, "Content-Length": size }); return req.method === "GET" ? createReadStream(real).pipe(res) : res.end();
}
const server = http.createServer(handle);
// 2 Dec 2026 (run 3, step 3): the WebSocket is the whole stage. Owner token (or this Mac's loopback door) -> a full socket. A valid guest-route token (a partner code
// session, not the cookie-less open-door visitor) -> a READ-ONLY socket that receives no events and whose every message is refused and logged. Everyone else: 401.
function wsDoor(online) { return ({ req }, done) => { if (online) req.cerebroOnline = true;
  if (authed(req)) return done(originOk(req), 401, "Access code needed");
  const route = partnerOf(req);
  if (route && route !== "guest" && originOk(req)) { req.cerebroReadonly = route; return done(true); }
  done(false, 401, "Access code needed"); }; }
const wss = new WebSocketServer({ server, maxPayload: 24 * 1024 * 1024, verifyClient: wsDoor(false) });
// The online door: same stage, same brain, but every request is marked as coming from outside.
const onlineServer = ONLINE ? http.createServer((req, res) => { req.cerebroOnline = true; handle(req, res); }) : null;
const wssOnline = ONLINE ? new WebSocketServer({ server: onlineServer, maxPayload: 24 * 1024 * 1024, verifyClient: wsDoor(true) }) : null;
// v1.5 Tarek, 21 Nov 2026: who is mid-task right now, so a screen that connects (or refreshes) sees the real live state.
// The agents run here in the brain, never in the page: a refresh cannot stop them. This map only lets the page catch up.
const RUNNING = new Map();
function trackRunning(event) {
  try {
    if (!event || !event.code) return;
    if (event.type === "start") RUNNING.set(event.code, { agent: event.agent, code: event.code, task: event.task, chainId: event.chainId ?? null, step: event.step ?? null, since: Date.now(), peek: "" });
    else if (event.type === "working" && event.peek && RUNNING.has(event.code)) RUNNING.get(event.code).peek = String(event.peek).slice(0, 300);
    else if (event.type === "file" && RUNNING.has(event.code)) RUNNING.get(event.code).peek = `Wrote ${event.path}`;
    else if (event.type === "done" || event.type === "blocked") RUNNING.delete(event.code);
  } catch {}
}
const send = (event) => {
  trackRunning(event);
  // v1.23 events about a chain carry its project, so the stage can open it from a preview card
  if (REG && event.chainId && !event.projectId && /^(hold|chain_stopped|deck_ready|approved|sent_back)$/.test(event.type)) { const pr = REG.projectOfChain(event.chainId); if (pr) { event.projectId = pr.id; event.projectName = pr.name; } }
  const msg = JSON.stringify({ at: new Date().toISOString(), ...event });
  for (const w of [wss, wssOnline]) if (w) w.clients.forEach((c) => c.readyState === 1 && !c.__ro && c.send(msg));   // read-only guest sockets get no events
  console.log(msg);
  if (HAMZA) try { HAMZA.onEvent(event); } catch {}
  if (REG) try { REG.onEvent(event); } catch {}
  if (event.type === "register" && GCAL) try { GCAL.soon(); } catch {}
};
// v1.23 the project register: projects, tasks, dates, files, approvals (deliverables/_register/register.json)
let REG = null, GCAL = null, CH = null; REG = makeRegister({ root: DELIVERABLES_ROOT, roster, send: (e) => send(e) });
// v1.24 Google Calendar link (npm run gcal-setup) and Hamza's channels: stage calls, WhatsApp owner check, last-call recall
GCAL = makeGcal({ root: DELIVERABLES_ROOT, dates: () => REG.syncDates(), log: (m) => console.log(m) });
CH = makeChannels({ keyFile: VOICE_KEY_FILE, agentId: HAMZA_AGENT_ID, root: DELIVERABLES_ROOT, send: (e) => send(e) });
if (!process.env.CEREBRO_STUB) CH.startMirror();   // 27 Nov 2026 (39): WhatsApp chats show live on the stage
if (!STUB) { GCAL.soon(8000); setInterval(() => GCAL.sync(), 10 * 60e3).unref(); }
// v1.26 live Google Docs (drive-library.json "live_docs") through the same Google bridge, kept as read-only copies in knowledge/
const LIVE = makeLiveDocs({ fetchDoc: (id) => GCAL.readDoc(id), appendDoc: (id, text) => GCAL.appendDoc(id, text), log: (m) => console.log(m) });
LIVE.refresh().then((st) => { for (const d of LIVE.docs()) { const x = st[d.name] || {}; console.log(`Live doc ${d.name}: ${x.source === "live" ? "read from Google" : x.source === "saved copy" ? "using the saved copy (link Google with npm run gcal-setup)" : "not available yet (npm run gcal-setup)"}, for ${(d.agents || []).join(", ")}`); } }).catch(() => {});
setInterval(() => LIVE.refresh().catch(() => {}), 10 * 60e3).unref();
// v1.26 every agent's output becomes a PDF (NJR_SYS_26 Vertical) and is filed in Projects 26 on Drive; the brain writes, agents never do
function fileToDrive(chainId, t, files, task, project, what) {
  const ok = files.filter(Boolean); if (!ok.length) return null;
  // the register knows which project a chain belongs to even when the brief did not name it
  if (!project) { try { project = REG.projectOfChain(chainId)?.name || null; } catch {} }
  try { const r = publishFiles(OUT && OUT.abs, { project, task, chainId }, ok);
    if (r.ok) { t.driveDir = r.dir; send({ type: "drive_filed", chainId, folder: r.dir, files: r.copied.map((f) => f.split("/").pop()), what }); }
    else if (!t.driveWarned) { t.driveWarned = true; send({ type: "drive_filed", chainId, ok: false, message: r.reason }); }
    return r; } catch (e) { send({ type: "drive_filed", chainId, ok: false, message: "Could not file in Projects 26: " + String(e.message || e).slice(0, 160) }); return null; }
}
function stepPdf(chainId, t, step, task, project) {
  t.pdfs = t.pdfs || [];
  if (!project) { try { project = REG.projectOfChain(chainId)?.name || null; } catch {} }
  const p = buildStepPdf({ dir: t.dir, step, task, chainId, project })
    .then((r) => { send({ type: "step_pdf", chainId, agent: step.agent, pdf: r.pdfFile ? r.pdfFile.split("/").pop() : null, note: r.note });
      t.assets = t.assets || {}; t.assets[step.step] = { pdf: r.pdfFile || r.htmlFile, thumb: r.thumbFile }; checkpoint(chainId);
      fileToDrive(chainId, t, [r.pdfFile || r.htmlFile], task, project, `${step.agent}'s PDF`); return r; })
    .catch((e) => { send({ type: "step_pdf", chainId, agent: step.agent, pdf: null, note: String(e).slice(0, 160) }); return null; });
  t.pdfs.push(p); return p;
}
let STAGE_STATE = { at: null, panels: [], selected: {} };   // what Tarek has open on the stage, so Hamza knows

// v1.21 each agent also follows its NOJARA_HQ_26 operating guide (role-specific sections, contracts/guides/<CODE>.txt)
const guideFor = (agent) => { try { const f = pathResolve(CONTRACT_DIR, "guides", `${agent.code}.txt`); return existsSync(f) ? readFileSync(f, "utf8") : ""; } catch { return ""; } };
// research, design and motion agents get the web; design and motion agents also write real files
const WEB_AGENTS = new Set(["DI", "DP", "PR", "AD", "PH", "PD", "CA", "WD", "CH", "PO", "EX", "SO", "LG", "BL", "DW", "AM", "SM", "HS", "BI", "FK", "KT", "MN", "EG", "MU", "RS", "HR", "WS", "BN", "KR", "GD", "ZB", "DR"]);   // v1.4 Tarek, 21 Nov 2026: Driver's role widened past Drive-only to general reference/web fetching
const MAKER_AGENTS = new Set(["RS", "HR", "MU", "EG"]);
// research agents and the checks that stop an empty research chain from reaching Tarek as a polished PDF
const RESEARCH_CODES = new Set(["BL", "DW", "AM", "BI", "MN", "SM", "HS"]);
const looksLikeResearch = (t) => /research|find out|look ?up|profile|case stud|competit|benchmark|who is|what is|analy[sz]|investigat|بحث|ابحث|دور|مين|اعرف/i.test(String(t || ""));
const urlsOf = (t) => [...new Set((String(t || "").match(/https?:\/\/[^\s<>"'`)\]|,]+/g) || []).map((u) => u.replace(/[.;:!?]+$/, "")))];
const freshUrls = (out, task) => { const known = new Set(urlsOf(task)); return urlsOf(out).filter((u) => !known.has(u)); };
const DELIVERY_RULES = `\n\nHOW YOU DELIVER (applies to every task):
- Do the work, do not describe it. Research means you search and open real pages now; design means you produce the actual file now.
- Deliver in the exact format your operating guide names (for Bolbol: a claim ledger with claim, source URL, retrieval date, status and confidence, plus the five-part signature). Tables are plain text tables.
- Every fact carries its source URL and the date you retrieved it. No source, no claim. Label anything estimated or generated.
- Never return an empty answer. If you could not find something, list exactly what you searched, which pages you opened and why it failed, then give what you did find.
- Research work ends with two plain lists: SOURCES (every page you opened, one URL per line) and IMAGES (direct image URLs you actually saw on those pages: logos, people, work; one per line). These go into the client PDF, so copy URLs exactly.
- 27 Nov 2026 (39): your work is read as a designed visual document, not a report. Open with one or two short human sentences to 39. Use short section titles ('## '), at most three short lines each. No technical writing.
- Then a line VISUALS and 3 to 8 lines, one per visual, exactly in these forms: STAT | value | label   BAR | label | number   FLOW | step | step | step   COMPARE | name | what it is | name | what it is   DONUT | percent | label   QUOTE | one line. Real numbers only, never invented; with no numbers use FLOW, COMPARE and QUOTE. VISUALS comes before SOURCES and IMAGES.
- If a page will not open, try a search for the same thing and other pages (the about page, LinkedIn, press, Behance, Instagram, award sites). Stop only after you have tried at least five different routes, and list them.
- Start with one line: what you found or made. Then the deliverable. End with Diagnosis, Principle, System, Output, Next move.

YOUR OUTPUT BECOMES A PDF (v1.26). The brain lays your answer out as a 9:16 PDF in the NJR_SYS_26 Vertical system (1080x1920, Jaapokki Subtract headlines, the NOJARA palette) and files it in Google Drive: Projects 26 / the project / the date and brief. You do not make the PDF yourself and you never say you did. Write so it lays out well:
- First line: the headline, max 12 words, plain and true. It becomes the cover.
- Then sections, each starting with "## " and a short heading: one section, one thought. Keep a section under about 90 words of prose; more becomes more sections, never denser text.
- Lists: max 5 items each. Tables: max 6 columns, short cells, sources in their own column.
- No emoji, no decorative symbols, no ASCII art, no colour or font instructions. Arabic is fine and is set right to left.

TAREK ONLY DECIDES WHAT HE CAN SEE (v1.26, applies to every agent). Every stop is a visual checkpoint on the stage: the team in order, each step's first page as a picture, where the work is. So:
- Your first line is what Tarek sees on your page in the checkpoint: make it the result itself (what you found, made or decided), never "I received" or "here is".
- If you must stop for Tarek (HOLD), the first line names the one thing you need in under 25 words, and the line after says which file or page he should look at to decide. Never ask him to approve or answer something that is only described: make the draft, the frame, the board or the table first, then ask.`
// 29 Nov 2026 (39): UNMADE Operating Pack v1.0 is the standard. Every step of an UNMADE run gets the house rules, the agent's
// UNMADE contract, the pipeline (with 39's house rules) and the templates, read fresh from contracts/ on each step.
// 29 Nov 2026 (BN): El Generator's generations. hfNotify puts each file into the run's output list (and the stage); hfGoMsg is 39's "go" after the draft.
function hfNotify(e) {
  try { if (e.file && e.chainId) (filesByChain.get(e.chainId) || filesByChain.set(e.chainId, new Set()).get(e.chainId)).add(e.file);
    console.log(`[higgsfield] ${e.type} ${e.chainId}${e.rel ? " " + e.rel : ""}${e.why ? " :: " + e.why : ""}`);
    const t = trail.get(e.chainId); if (t && e.type === "gen_output") writeIndex(t.dir, { task: t.task, chainId: e.chainId, revision: t.revision, status: "running", steps: t.steps, files: [...(filesByChain.get(e.chainId) || [])] }); } catch {}
  const clean = { ...e }; delete clean.estimated_cost_usd; delete clean.draft_estimated_cost_usd;
  send(clean.type === "gen_output" ? { ...clean, file: undefined, url: "/wfile/" + clean.rel, label: "AI-generated" } : clean);
}
// 1 Dec 2026 (fix 4): Go used to only write GO-<run>.json; nothing ran the other shots. Now Go records the go, then the brain runs El Generator's
// gated tool for every approved shot that has no final yet (same gates, cap and cost log), keeps the run held at step 20 until they are done,
// and only then lets the chain go on to assembly. A refusal or a block stops it, says why, and Go can be pressed again.
const GEN_RUNNING = new Set();
async function hfGoRun(chainId, h) {
  const dirs = { chainId, workRoot: WORK_ROOT, receipts: pathResolve("receipts") };
  if (GEN_RUNNING.has(chainId)) return send({ type: "error", chainId, message: "The rest of the shots for this run are already being generated." });
  try { hfSnapshotPlan({ ...dirs, cap: HF_CAP_MAX }); } catch {}   // 21 Dec 2026: Spend Gate G3 removed; ensure shot-plan hash exists before Go
  const r = hfRecordGo(dirs);
  if (!r.ok) { console.log(`[higgsfield] go ${chainId}: ${r.why}`); return send({ type: "error", chainId, message: "No go recorded: " + r.why }); }
  console.log(`[higgsfield] go ${chainId}: recorded, generating the remaining approved shots`);
  GEN_RUNNING.add(chainId);
  send({ type: "gen_go", chainId, state: hfState(dirs) });
  send({ type: "working", agent: "El Generator", code: "EG", step: "generate", peek: "Go given: generating the rest of the approved shots" });
  let res; try { res = await hfRunRemaining({ ...dirs, env: "UNMADE", notify: hfNotify }); } catch (e) { res = { ok: false, why: String((e && e.message) || e).slice(0, 160), done: [], failed: null }; } finally { GEN_RUNNING.delete(chainId); }
  send({ type: "gen_go", chainId, state: hfState(dirs) });
  if (!res.ok) { console.log(`[higgsfield] go ${chainId}: stopped at ${res.failed || "?"}: ${res.why}`); return send({ type: "error", chainId, message: `Generation stopped${res.failed ? " at shot " + res.failed : ""}: ${res.why}. ${res.done.length} shot${res.done.length === 1 ? "" : "s"} done. Press Go to continue, or send it back.` }); }
  console.log(`[higgsfield] go ${chainId}: ${res.done.length} shot(s) generated`);
  // 2 Dec 2026 (39, Batch G/H): the brain's own steps after generation: department images per room, then the ffmpeg assembly from PO's cut list (+ Samna's music if present)
  try { const rd2 = hfRunDir(WORK_ROOT, chainId); const di = deptImages({ chainId, runDir: rd2 }); if (di.departments.length) send({ type: "dept_images", chainId, departments: di.departments });
    const fc = assembleFilm({ chainId, runDir: rd2 }); console.log(`[assemble] ${chainId}: ${fc.status}${fc.why ? " (" + fc.why + ")" : ""}`); send({ type: "film_card", chainId, card: fc }); } catch (e) { console.log("[assemble] " + e.message); }
  if (!h || !held.has(chainId)) return;   // an older run with no step-20 hold: the shots are made, there is no chain to carry on
  held.delete(chainId); saveHolds();
  writeFileSync(`receipts/APPROVAL-${chainId}-step${h.gateStep}.json`, JSON.stringify({ chain_id: chainId, decision: "approved", gate: h.gateTitle, step: h.gateStep, by: "Tarek", at: new Date().toISOString(), approved_receipt: h.lastReceipt, revision: h.revision, via: "go" }, null, 2));
  send({ type: "approved", chainId, receipt: h.lastReceipt, revision: h.revision, gate: true, atStep: h.gateStep, mailTo: [] });
  checkpoint(chainId, { kind: "working" });
  return runChain({ agents: h.agents, task: h.task, assign: h.assign, project: h.project, gates: h.gates, env: h.env, chainId, startAt: h.resumeAt, prior: h.prior, revision: h.revision, dir: h.dir });
}
function hfGoMsg(msg) {
  const chainId = String(msg.chainId || "");
  if (!/^CH-\d+$/.test(chainId)) return send({ type: "error", message: "Go needs a run id" });
  const h = held.get(chainId);
  return hfGoRun(chainId, h && h.gateStep === HF_GEN_STEP && String(h.env || "").toUpperCase() === "UNMADE" ? h : null);
}
// 29 Nov 2026, 39's order: "this should be locked as the master outputs, same exact format, mobile first and desktop, two clean versions".
// Every UNMADE step gets the PPM lock; a step whose task asks for a PPM / treatment / master deck also gets the full fill sheet.
const isUnmadeRun = (env, task, project) => String(env || "").toUpperCase() === "UNMADE" || (/\bunmade\b/i.test(String(project || "") + " " + String(task || "")) && !isStageFix(task));
const PPM_CREW = {   // 29 Nov 2026 (39: "the crew must use the ppm"): who fills which slides of the master PPM inside an UNMADE run
  DI: "slides 01 to 12 (ACT 01 and ACT 02: cover, opportunity, the project, story in one minute, movements, beats) and 42 to 46 (ACT 09 and the colophon)",
  DP: "slides 34 to 41 (ACT 07 control and ACT 08 delivery: locked world, face, props, wardrobe, pipeline, deliverables, schedule)",
  PD: "slides 13 to 19 (ACT 03: source to scene, reconstruction, tone, the world, materials, the key set, the hero prop)",
  CA: "slide 22 (faces) and the face slots of slides 20 and 35", WD: "slides 21 and 37 (wardrobe)", CH: "slides 20 and 23 (one identity, two sides)",
  PH: "slides 24 to 26 (camera, camera arc, light)", PO: "slides 27 and 28 (sound and the edit)", AD: "slides 29 to 33 (the shooting board)",
  EG: "every image slot (s..i..): PENDING with the frame description before generation, the generated file after it. At U8 you MERGE every crew sheet into ONE full sheet (all 397 slots)",
  RS: "visual QA of the built PPM: fix any slot that breaks the master's length or tone, and send the corrected lines",
};
const UNMADE_CREW_CODES = ["DI", "DP", "PR", "AD", "PH", "PD", "CA", "WD", "CH", "PO", "EX", "SO", "LG"];
function ppmLayer(env, task, project, code) {
  const unm = isUnmadeRun(env, task, project), mine = unm && PPM_CREW[code];
  const wants = !!mine || /\bPPM\b|treatment|master deck|director'?s? deck/i.test(String(task || ""));
  if (!wants && !isUnmadeRun(env, task, project)) return "";
  const rd = (f) => { try { return readFileSync(f, "utf8"); } catch { return ""; } };
  const rules = rd("contracts/unmade/ppm/_ppm-rules.md"); if (!rules) return "";
  return `\n\n${rules}` + (mine ? `\n\nYOUR PART OF THE PPM IN THIS UNMADE RUN: ${mine}. End your output with a PPM FILL SHEET block (the two marker lines) holding ONLY your slots, filled from your own work and the work before you. The brain merges every crew sheet, later lines winning, into the one master PPM (desktop and mobile).` : "") +
    (wants ? `\n\nTHE FILL SHEET (contracts/unmade/ppm/PPM-FILL-SHEET.txt, every slot in order; copy it, fill the values, keep every line):\n${rd("contracts/unmade/ppm/PPM-FILL-SHEET.txt")}` : "");
}
// 21 Dec 2026 (Rule 11): The Spend Gate (G3 in U8) is removed and there is NO pricing inside UNMADE.
// Inside an UNMADE run the only stops are U6 route validation, U9 first-draft Go, and U11 delivery approval.
function unmadeFlow(env, task, project, code, i, agents, names) {
  if (!isUnmadeRun(env, task, project) || String(env || "").toUpperCase() !== "UNMADE") return "";
  const next = i < agents.length - 1 ? `${names[i + 1]} (${agents[i + 1]})` : "Tarek";
  const crew = UNMADE_CREW_CODES.includes(code);
  return `\n\nUNMADE RUN, NO STOPS & NO PRICING (39, 21 Dec 2026):\n- You never stop this run and never write HOLD. The Spend Gate (G3) is removed, and no pricing, fees, USD figures or quotes ever appear inside UNMADE outputs.\n- The only stops are the workflow gates (U6 route choice, U9 generation Go after the first draft, and U11 delivery).\n- A missing logo, file, fact or approval is never a reason to stop. Use the approved value if it exists, otherwise a clearly labelled placeholder (e.g. "PENDING: NOJARA end-card logo, owner Fikra"). Put each gap under OPEN ITEMS with an owner, and finish your step.\n- Hand over: end with "HANDOVER TO ${next}" and exactly what they need from you.` +
    (crew ? `\n- You are the UNMADE crew. You own this stage of the work: decide and deliver, do not send it back to the house team.` : `\n- From U7 the UNMADE crew (Director, Director's Producer, Casting, Wardrobe, Production Designer, DOP, Assistant Director, Post Producer, Producer, Legal) owns the production work. Do your step and hand over to them; do not do their jobs.`);
}
function unmadeLayer(env, code) {
  if (String(env || "").toUpperCase() !== "UNMADE") return "";
  const rd = (f) => { try { return readFileSync(f, "utf8"); } catch { return ""; } };
  const pre = rd("contracts/_preamble.txt"), mine = rd(`contracts/unmade/${code}.md`) || rd(`contracts/unmade/roles/${code}.md`), pipe = rd("contracts/unmade/_pipeline.md"), tpl = rd("contracts/unmade/_templates.md"), map = rd("contracts/unmade/_engine-map.md"), crew = rd("contracts/unmade/UNMADE-Crew-Plan.md");
  console.log(`UNMADE step ${code}: loaded ${[pre && "_preamble.txt", mine && `unmade/${code}.md`, pipe && "unmade/_pipeline.md", tpl && "unmade/_templates.md"].filter(Boolean).join(", ")}`);
  return `\n\nUNMADE OPERATING PACK v1.0 (updated 21 Dec 2026). This run is UNMADE. Follow everything below in full; it wins over any older UNMADE instruction.\n\nRULINGS (30 Nov – 21 Dec 2026, 39): Grandy (GD) is removed from UNMADE on the main stage. No agent gives a PASS or FAIL verdict. The Spend Gate (G3 in U8) is REMOVED and NO pricing, USD amounts, or budget quotes are permitted inside UNMADE (wherever an older template mentions G3, Spend Gate, or pricing inside UNMADE, omit it). At U6 Zebda (ZB) writes a decision sheet (each route with Bolbol\'s claim statuses and Mizan\'s result, no verdict) and 39 picks the route. At U10 Zebda writes the delivery record (each acceptance line with its evidence path, or marked missing) and 39 decides at U11. HAMZA\'s call overrides any agent\'s in the run; only 39 overrides HAMZA. Route choice (U6), generation Go (U9) and final delivery (U11) wait for 39\'s approve.` +
    (pre ? `\n\nHOUSE RULES:\n${pre}` : "") +
    `\n\nYOUR UNMADE CONTRACT:\n${mine || "(no UNMADE contract for your code: work under your normal contract and the pipeline below)"}` +
    (pipe ? `\n\nTHE PIPELINE AND THE GATES (pack section 3; ignore any legacy G3 Spend Gate line):\n${pipe}` : "") + (map ? `\n\nTHE STEPS ON THE STAGE:\n${map}` : "") + (crew ? `\n\n39'S UNMADE CREW PLAN (his document, as given; it binds alongside the pack: house rules, reference order, PDF handoff, roles):\n${crew}` : "") + (tpl ? `\n\nTEMPLATES:\n${tpl}` : "") +
    (code === "EG" ? `\n\nGENERATION TOOL (21 Dec 2026, Rule 11: Spend Gate G3 removed, no pricing in UNMADE). Run id: ${CURRENT_CHAIN.id}. At step 18 save render-plan.json to generations/${CURRENT_CHAIN.id}/render-plan.json in your workspace as {"shots":[{"shot_id","still_prompt","model","draft_model","settings":{"resolution","aspect_ratio"},"dept"}]}. Do NOT write prices, USD costs, or cap figures inside UNMADE. Tag department images with dept "WD" (looks), "PD" (sets) or "CA" (faces, labelled generated; every casting line states ethnicity, age and look). Write real shots only (a prompt, a model and a settings block each); if an earlier step is blocked and there is nothing to shoot, write "shots": [] and say BLOCKED in your step. Models are limited to the documented image endpoints z-image/turbo, higgsfield-ai/soul/v2/standard and recraft/v4.1/text-to-image. The brain locks render-plan.json automatically after U8. At step 20 you have one tool, mcp__higgsfield__higgsfield_generate(shot_id). Make ONE call: one draft of the first shot. Then STOP and tell 39 to press Go on the stage. After his Go the brain generates the other shots itself, so you do not call the tool again. Report the result in one line. If the tool says BLOCKED or Refused, say that one line, mark the step BLOCKED and never claim a generation that did not happen.` : "") +
    `\n\nEnd your output with the RECEIPT block from the templates.`;
}
const instructionsFor = (agent) => {
  const full = loadContract(agent), guide = guideFor(agent);
  return `You are ${agent.name} (${agent.code}), ${agent.role}, in NOJARA HQ.\n` +
    (full
      ? `Your full routing contract follows. Obey it exactly.\n\n${full}\n\n`
      : `Your contract: ${agent.contract}\n`) +
    (guide ? `\nYOUR OPERATING GUIDE (NOJARA_HQ_26, v1.0, role-specific sections). Follow its procedure, deliverables and acceptance checks:\n${guide}\n\n` : "") +
    `Hard rules:\n- ${roster.rules.join("\n- ")}` + DELIVERY_RULES;
};

// v1.26 BANNA AND WASLA CHANGE THE STAGE AND THE WORKFLOWS (Tarek's ruling: only these two). Before they work, every file they may
// change is saved; after, if the stage source changed, the brain builds it and runs the UI guardian palette and font gates. A failed
// build or gate puts every file back as it was and says so. Agent workflows (contracts) apply from the next task.
const BUILDERS = new Set(["BN", "WS"]);
// v1.4 Tarek, 21 Nov 2026: builder-class agents whose tasks (multi-step builds, UI gates, long pastes/screenshots)
// burn through the shared 40-turn cap faster than a typical agent's task -- these three get a higher ceiling.
const HIGH_TURN_AGENTS = new Set(["WS", "BN", "BL"]);
const BUILD_ROOTS = [pathResolve("src"), pathResolve("contracts"), pathResolve("stage.html"), pathResolve("world.json"), pathResolve("vendor/env")];   // v1.5 21 Nov 2026: world.json too, so a world-only change (new entry, rename, palette) lands live
try { mkdirSync(pathResolve("vendor/env"), { recursive: true }); } catch {}
const NASA_MODELS = (() => { try { return readdirSync(pathResolve("vendor/models/nasa")).filter((f) => f.endsWith(".glb")).map((f) => f.slice(0, -4)); } catch { return []; } })();
const BUILD_RULES = `\n\nYOU MAY CHANGE THE STAGE AND THE WORKFLOWS (Banna and Wasla only). Writable for you, besides the workspace:
- ${pathResolve("src")} (src/audio/*.js; src/js/NN-*.js is one closure joined in order; src/css/*.css; zz-zz-system.css loads last) and ${pathResolve("stage.html")}: the Hamza front end, every environment, panel and widget.
- ${pathResolve("contracts")} and ${pathResolve("contracts/guides")}: every agent's workflow (contract) and operating guide.
Rules: HAMZA Spatial v2.0 (knowledge file HAMZA_SPATIAL_V2_LOCKED) is the design target; the locked palette holds (no gold, cream, brown, bright green, royal blue, purple or magenta). Use Vonca for English, GE for Arabic, JetBrains Mono for numbers, and the brand font only on the HAMZA wordmark.
New panels follow the HQ panel pattern in src/js/23-hq-panels.js; new widgets follow src/js/22-media-widgets.js. Name every new function with a prefix of your own so it never clashes with an existing one (the files share one scope).
Never weaken the approval rule: no change may approve, send, email or publish without Tarek's own click or spoken approve, and no gesture or swipe may approve.
When you finish, the brain builds the stage and runs the palette and font gates. If anything fails, all your changes are put back and you are told why. List every file you changed.

BUILDING AN ENVIRONMENT (any world, not only a sphere: a room, a studio floor, a factory line, a launch pad, a city block, a timeline)
- Writable: ${pathResolve("vendor/env")}. One environment = two files named by its id (the id is in world.json):
  vendor/env/<id>.js  the scene.  vendor/env/<id>.workflow.json  its workflow: {"steps":[{"title":"...","detail":"...","agent":"..."}]} in order.
- The scene file is a plain script (no import, no export, no build step) that calls HAMZA_ENV once:
  HAMZA_ENV(function (ctx) { /* build into ctx.group */ return { update: function (dt, t) {}, dispose: function () {} }; });
  ctx.THREE (three.js r128), ctx.group (already placed and wired to the main sphere; keep the world inside a radius of about 4.4), ctx.camera,
  ctx.env {id, name, purpose, workflow}, ctx.palette {main, accent}, ctx.card(title, detail, {kicker, w, h}) a glass card mesh,
  ctx.stepState(n) "done" | "working" | "asking" | "stopped" | "next" for workflow step n (live from the agents' checkpoints),
  ctx.model(name, size) a NASA model, fitted, as a promise; ctx.need([...]) loads shared libraries first (promise); ctx.template("room", {model}) a ready room.
  dispose must remove and dispose everything you made. Never touch the DOM, the network, storage or the approval controls from a scene.
- Shared libraries (ctx.need names): GLTFLoader, OBJLoader, STLLoader, SVGLoader, RGBELoader, Sky, Water, Reflector, Refractor, Lensflare, MarchingCubes,
  RoundedBoxGeometry, ConvexGeometry, LightningStrike, ImprovedNoise, CSS3DRenderer, Line2, gsap, MotionPathPlugin, CustomEase, cannon (physics), noise (simplex),
  or any file under vendor/lib/three-r128 by path, for example "three-r128/geometries/TeapotGeometry.js". 3D text fonts: vendor/lib/fonts/*.typeface.json.
- NASA models (ctx.model names): ${NASA_MODELS.join(", ") || "none installed"}.
- Templates: vendor/env/_templates/room.js (floor, a ring of workflow stations that light up while the agents work, a flow line, an optional model). Copy and change it or call it.
- Reference only (TypeScript, read it, do not import it): the old Hamza 3D code in the shared library under NOJARA_HQ_26/Hamza_Os_Brain/05_Source_Materials/HAMZA_OS_Full_Build/src/three and src/spatial.
- Same palette rule inside scenes: cyan #5ee1ff, ice #b4ddff, cobalt #3a6fb0, surface #142632, amber #ffb454 only for waiting, red #ff7d86 only for stopped. NASA models keep their own materials.
- When you finish, the world reloads on Tarek's screen and he sees it build. If the scene throws, the stage shows why and the rest of the stage keeps running.`;
function buildSnapshot(code) {
  const dir = pathResolve(DELIVERABLES_ROOT, "_backups", `${new Date().toISOString().replace(/[:.]/g, "-")}-${code}`), files = {};
  const walk = (p) => { try { const st = statSync(p); if (st.isDirectory()) { for (const n of readdirSync(p)) if (!n.startsWith(".")) walk(pathResolve(p, n)); } else files[p] = st.mtimeMs + ":" + st.size; } catch {} };
  BUILD_ROOTS.forEach(walk);
  try { mkdirSync(dir, { recursive: true }); for (const f of Object.keys(files)) { const to = pathResolve(dir, f.slice(process.cwd().length + 1)); mkdirSync(pathResolve(to, ".."), { recursive: true }); copyFileSync(f, to); } } catch {}
  return { dir, files, touched: new Set() };
}
function buildCheck(agent, snap) {
  const now = {}, walk = (p) => { try { const st = statSync(p); if (st.isDirectory()) { for (const n of readdirSync(p)) if (!n.startsWith(".")) walk(pathResolve(p, n)); } else now[p] = st.mtimeMs + ":" + st.size; } catch {} };
  BUILD_ROOTS.forEach(walk);
  // v1.26 a file counts as the builder's change only if the builder wrote it: an update delivered to the Mac while Banna works is never rolled back
  const mine = (f) => snap.touched.has(f);
  const changed = Object.keys(now).filter((f) => snap.files[f] !== now[f] && mine(f)), removed = Object.keys(snap.files).filter((f) => !(f in now) && mine(f));
  if (!changed.length && !removed.length) return "";
  const rel = (f) => f.slice(process.cwd().length + 1), stageChanged = [...changed, ...removed].some((f) => !rel(f).startsWith("contracts") && !rel(f).startsWith("vendor/env") && rel(f) !== "world.json");   // world.json, like vendor/env, lands by the world event: no build, no reload
  const restore = () => { for (const f of [...changed, ...removed]) { const from = pathResolve(snap.dir, rel(f)); try { if (existsSync(from)) copyFileSync(from, f); else rmSync(f, { force: true }); } catch {} } };
  if (stageChanged && !STUB) {
    for (const [what, args] of [["the build", ["build.mjs"]], ["the palette gate", ["scripts/ui-guard.mjs", "palette"]], ["the font gate", ["scripts/ui-guard.mjs", "fonts"]]]) {
      const r = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 120000 });
      if (r.status !== 0) { restore(); spawnSync(process.execPath, ["build.mjs"], { timeout: 120000 });
        const why = String(r.stdout + r.stderr).trim().split("\n").slice(-4).join(" ").slice(0, 400);
        send({ type: "stage_rollback", agent: agent.name, code: agent.code, files: [...changed, ...removed].map(rel), reason: `${what} failed: ${why}` });
        return `\n\nSTAGE CHANGE ROLLED BACK: ${what} failed, so every file was put back as it was. ${why}`; }
    }
  }
  // 30 Nov 2026 (BN, Rev 2): files under vendor/env/hot/ are JavaScript modules swapped in place by the page (hot_patch): no reload, no world rebuild.
  const isHot = (f) => rel(f).startsWith("vendor/env/hot/"), hotFiles = [...changed, ...removed].filter(isHot).map(rel), nonHot = [...changed, ...removed].filter((f) => !isHot(f));
  if (hotFiles.length) send({ type: "hot_patch", agent: agent.name, code: agent.code, files: hotFiles, v: Date.now() });
  if (nonHot.some((f) => rel(f).startsWith("vendor/env") || rel(f) === "world.json")) send({ type: "world", world: loadWorld() });   // env_hot_swap: the stage rebuilds the worlds in place, no reload (MASTER_SPATIAL_CONTRACT rule 3)   // v1.26 an environment's scene or workflow changed: Tarek sees it at once
  send({ type: stageChanged ? "stage_updated" : "workflow_updated", agent: agent.name, code: agent.code, files: [...changed, ...removed].map(rel), backup: snap.dir });
  // v1.5 Tarek, 21 Nov 2026: the build is live on every open screen without a manual refresh. A change only to src/css is swapped in
  // place (no reload, no flicker); anything else needs the page bundle again, which the page reloads by itself -- never during a call.
  if (stageChanged) { const rels = [...changed, ...removed].map(rel), cssOnly = rels.every((f) => f.startsWith("src/css/"));
    send({ type: "build_landed", agent: agent.name, code: agent.code, kind: cssOnly ? "css" : "js", files: rels, v: Date.now() }); }
  return `\n\nCHANGED (${stageChanged ? "built and passed the palette and font gates" : "workflows, used from the next task"}): ${[...changed, ...removed].map(rel).join(", ")}. Backup: ${rel(snap.dir)}`;
}
// v1.3 PER-AGENT MEMORY, PERMANENT (21 Nov 2026, Tarek: "agents should have memory of all their tasks since day
// one"). One markdown file per agent, never trimmed -- every task since day one stays on disk. The system prompt
// gets a short recent window plus the absolute path to the full file, which the agent can Read or Grep itself for
// anything older. This is bookkeeping the brain does itself, not a tool call the agent makes, so it is never routed
// through checkTool -- the files live in deliverables/_memory, outside any agent's write roots, and are added to
// READ_ROOTS (read only) below so an agent's own Read/Glob/Grep can reach them.
const MEMORY_DIR = pathResolve(DELIVERABLES_ROOT, "_memory");
const MEMORY_WINDOW = 4000; // chars shown inline in the prompt; the file on disk itself is never trimmed
const HAMZA_LOG_FILE = pathResolve(MEMORY_DIR, "_hamza-log.md");
// v1.3 these four see every word Hamza relayed to ANY agent, not just tasks addressed to themselves.
const HAMZA_FULL_AGENTS = new Set(["KR", "WS", "BN", "BL"]);
function memoryPath(code) { return pathResolve(MEMORY_DIR, `${code}.md`); }
function readMemory(code) {
  try { return readFileSync(memoryPath(code), "utf8"); } catch { return ""; }
}
function recentWindow(full, cap = MEMORY_WINDOW) {
  if (!full) return "";
  return full.length > cap ? `…(older entries continue in the full file above this point)\n${full.slice(full.length - cap)}` : full;
}
function appendMemory(code, task, result) {
  try {
    mkdirSync(MEMORY_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace("T", " ").slice(0, 16);
    const line = `\n### ${stamp}\nTask: ${String(task).replace(/\s+/g, " ").trim().slice(0, 220)}\nDid: ${String(result).replace(/\s+/g, " ").trim().slice(0, 300)}\n`;
    writeFileSync(memoryPath(code), readMemory(code) + line);   // v1.3 permanent: append only, never trimmed on disk
  } catch (e) { console.log(`[memory] could not save for ${code}: ${e.message}`); }
}
// v1.3 the shared Hamza conversation log: every time Hamza (the ElevenLabs HQ agent) hands an instruction to an
// agent or asks one a direct question, hamza.mjs calls this so it is on permanent record, independent of whichever
// agent received the task. Read by HAMZA_FULL_AGENTS only (see memoryPrompt below); everyone else only sees what
// Hamza addressed to them, through their own per-agent memory file above.
function appendHamzaLog(entry) {
  try {
    mkdirSync(MEMORY_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace("T", " ").slice(0, 16);
    let cur = ""; try { cur = readFileSync(HAMZA_LOG_FILE, "utf8"); } catch {}
    writeFileSync(HAMZA_LOG_FILE, cur + `\n### ${stamp}\n${String(entry).trim()}\n`);
  } catch (e) { console.log(`[hamza-log] could not save: ${e.message}`); }
}

// 21 Nov 2026 Karsa direct dispatch: one in-process tool, only for Karsa. dispatchState is per Karsa run (see runBrief).
const karsaDispatch = makeDispatcher({ roster, runChain: (a) => runChain(a), send, log: (m) => appendHamzaLog(m) });
const MIZAN = createSolverService({ receiptDir: "receipts", log: (m) => console.log(m) });   // private; used only by the MZ agent run and the owner-only /api/mizan/* routes
const mizanGate = (req) => mizanAccess({ enabled: mizanFlags().enabled, noGate: noGateOpen(), scope: partnerOf(req) ? "partner" : "owner", url: (req.url || "").split("?")[0] });
const KARSA_TOOL_NAME = `mcp__karsa__${DISPATCH_TOOL}`;
let KARSA_TURN = 0;   // one number per direct chat message to Karsa: a read-back and its approval can never share one
const KARSA_ALLOWED_OPS = KARSA_OPS.filter((def) => def.name !== "email_owner");
const KARSA_ALLOWED_OP_NAMES = KARSA_OPS_NAMES.filter((n) => n !== "email_owner");
const KOPS = makeKarsaOps({
  hamza: { call: (t, a) => (HAMZA && HAMZA.call ? HAMZA.call(t, a) : { error: "Hamza's stage tools are not running on this brain." }) },
  sendMail: async () => ({ ok: false, error: "Refused (14 Dec rule): only Hamza sends email, after Tarek's approval with read-back." }),
  noGate: () => noGateOpen(), send: (e) => send(e), log: (m) => appendHamzaLog(m),
});
const KARSA_OPS_PREFIX = "mcp__karsaops__";
function karsaOpsServer(state) {
  const z = zodLib, one = ([t, d]) => { const opt = t.endsWith("?"); let f = z.string().describe(d); return opt ? f.optional() : f; };
  return createSdkMcpServer({ name: "karsaops", version: "1.0.0", tools: KARSA_ALLOWED_OPS.map((def) => sdkTool(def.name, def.about,
    !z ? { type: "object", required: Object.entries(def.args).filter(([, v]) => !v[0].endsWith("?")).map(([k]) => k), properties: Object.fromEntries(Object.entries(def.args).map(([k, v]) => [k, { type: "string", description: v[1] }])) }
       : Object.fromEntries(Object.entries(def.args).map(([k, v]) => [k, one(v)])),
    async (args) => { const out = await KOPS.run(def.name, args, state); send({ type: "working", agent: "Karsa", code: "KR", step: def.name, peek: `Stage: ${def.name.replace(/_/g, " ")}` }); return { content: [{ type: "text", text: JSON.stringify(out) }], isError: !!(out && out.error) }; })) });
}
const KARSA_DISPATCH_ON = !STUB;
// v2.0 the dispatch tool's inputs, as plain JSON Schema for Grok (the same fields as the zod version used by the Claude engine)
const DISPATCH_JSON_SCHEMA = { type: "object", required: ["jobs"], properties: {
  jobs: { type: "array", minItems: 1, maxItems: 5, items: { type: "object", required: ["agent", "task"], properties: {
    agent: { type: "string", description: "agent code or name, e.g. BN" }, task: { type: "string", description: "the exact assignment for that agent" },
    done_criteria: { type: "array", items: { type: "string" } }, locked_elements: { type: "array", items: { type: "string" } } } } },
  brief: { type: "string" }, project: { type: "string" } } };
function karsaServer(state) {
  const z = zodLib;
  return createSdkMcpServer({ name: "karsa", version: "1.0.0", tools: [sdkTool(DISPATCH_TOOL,
    "Start work for other agents right now. Call this once, right after you plan, with every job in the order they should work. There is no audit step on the main stage. Use agent codes such as BN, WS, RS, BL.",
    !z ? DISPATCH_JSON_SCHEMA :
    { jobs: z.array(z.object({ agent: z.string().describe("agent code or name, e.g. BN"), task: z.string().describe("the exact assignment for that agent"), done_criteria: z.array(z.string()).optional(), locked_elements: z.array(z.string()).optional() })).min(1).max(5), brief: z.string().optional(), project: z.string().optional() },
    async (args) => { const out = karsaDispatch(args, state, "KR"); return { content: [{ type: "text", text: JSON.stringify(out) }], isError: !!out.error }; })] });
}

const MZ_RULES = `\n\nYOUR TOOLS (MIZAN, enforced server-side): ${[...MZ_ALLOWED].join(", ")}. You have no Bash, Write, Edit, file, web or process tool. Every number, status, conflict and layout you report must come from a tool result that carries a receipt_id; quote that receipt_id. If a tool is unavailable or returns INPUT_INCOMPLETE / UNVERIFIED_CONFLICT / SOLVER_UNAVAILABLE / UNKNOWN, say exactly that and do not estimate a replacement. You are advisory: you cannot approve, spend, publish or change any world.`;
async function think(agent, task, dispatchState = null) {
  if (agent.code === "MZ") { const g = mizanAccess({ enabled: mizanFlags().enabled, noGate: noGateOpen(), scope: "owner" }); if (!g.ok) return `MIZAN is not available: ${g.why}. Nothing was computed.`; }   // checked before anything else, stub or not
  if (agent.code === "DR") {
    const req = parseDriverTask(task);
    if (!req) return `Driver only retrieves from Google Drive. Send  FIND: part of a file name,  READ: file id or a Drive link,  LIST: folder id,  or  COPY: file or folder id (copies it into the workspace). The shared library: ${LIB.map((f) => f.name + (f.abs ? "" : " (not synced yet)")).join(", ") || "none set"}.  For a zip, READ: zip id lists it and READ: zip id!inner file reads one file inside. I cannot rename, move, edit, share or delete anything.`;
    const lib = await driverLibrary(req);
    if (req.verb === "find") {
      let rest = []; try { rest = (await driverRun(await getDrive(), req)).results || []; } catch (e) { if (!LIB.some((f) => f.abs)) throw e; }   // no Drive and no library: say so, never a fake empty result
      return JSON.stringify({ verb: "find", query: req.name, count: lib.length + rest.length, results: [...lib, ...rest].slice(0, 20) }, null, 2);
    }
    if (lib) return JSON.stringify(lib, null, 2);
    if (req.verb === "copy") {
      const d = await getDrive(); if (d.mode !== "local" || !d.root) throw new Error("COPY needs Google Drive for desktop on this Mac");
      const abs = pathResolve(d.root, String(req.id).replace(/^local:/, "")); if (!insideAny(abs, [d.root])) throw new Error("Bad file id");
      const r = copyIntoWorkspace(abs, WORK_ROOT); return JSON.stringify({ verb: "copy", from: req.id, to: `workspace/${r.copied}`, files: r.files, bytes: r.bytes, note: "Copied. The original in Drive is unchanged." }, null, 2);
    }
    const d = await getDrive();
    return JSON.stringify(await driverRun(d, req), null, 2);
  }
  if (STUB && agent.code === "KR" && String(task).includes(PLAN_MARK))
    return "BL: Check the evidence and claims for this brief\nFK: Write the concept and tone\nKT: Write the copy from the concept\nEG: Write the shot records";
  if (STUB && /\[\[ask\]\]/.test(task) && !/Tarek answered your question/.test(task)) return `HOLD: choose A or B before I go on.\nA keeps the amber. B uses the locked palette.`;   // test hook: a stub agent that stops to ask
  if (STUB && process.env.CEREBRO_HF_TEST === "1" && agent.code === "EG" && /U9 Generation/i.test(String(task)) && CURRENT_CHAIN.id) {   // test hook: the step-20 draft through the real gated tool, with the network stubbed
    const dirs = { chainId: CURRENT_CHAIN.id, workRoot: WORK_ROOT, receipts: pathResolve("receipts") }, first = (hfRemainingShots(dirs) || [])[0];
    const r = first ? await hfGenerate({ shot_id: first }, { ...dirs, env: CURRENT_CHAIN.env, notify: hfNotify, pollStartMs: 1 }) : { line: "BLOCKED: no locked render plan. Nothing was generated for this step." };
    return `[STUB] ${agent.name}: ${r.line}`; }
  if (STUB && agent.code === "MZ") {   // test hook: a stub MZ run; CEREBRO_MZ_TEST_STATUS / CEREBRO_MZ_TEST_RECEIPT script the solver receipt the run "produced"
    const stubRun = process.env.CEREBRO_MZ_TEST_STATUS ? [{ receipt_id: process.env.CEREBRO_MZ_TEST_RECEIPT || "MZ-STUB-RECEIPT", status: process.env.CEREBRO_MZ_TEST_STATUS }] : [];
    const mzCtx = CURRENT_CHAIN.active ? CURRENT_CHAIN : STANDALONE_CTX;
    const g = applyMizanRunGate({ environment: environmentForRun({ env: mzCtx.env, project: mzCtx.project, task }), receipts: stubRun, text: `[STUB] ${agent.name} received: ${task}`, enabled: mizanFlags().enabled });
    if (g.blocked) { if (CURRENT_CHAIN.id) CURRENT_CHAIN.mizanBlock = g.hold; send({ type: "mizan_hold", environment: g.environment, mode: g.mode, verdict: g.verdict, receipt_id: g.receipt_id, chainId: CURRENT_CHAIN.id || null, message: g.hold.message }); }
    else if (!g.skipped && g.warning) send({ type: "mizan_warning", environment: g.environment, mode: g.mode, verdict: g.verdict, receipt_id: g.receipt_id, chainId: CURRENT_CHAIN.id || null });
    return g.text;
  }
  if (STUB) return `[STUB] ${agent.name} received: ${task}`;
  let text = "", finalText = "", toolUses = 0;
  const baseTools = agent.tools?.length ? agent.tools : (MAKER_AGENTS.has(agent.code) ? ["Read", "Write", "Edit", "Glob", "Grep"] : []);
  try { await LIVE.refresh(agent.code, 2 * 60e3); } catch {}
  const snap = BUILDERS.has(agent.code) ? buildSnapshot(agent.code) : null;   // v1.26 Banna / Wasla: everything they may change, saved first   // v1.26 the live Google Docs this agent depends on, at most two minutes old
  const libReady = LIB.some((f) => f.abs);
  // v1.25 every agent can read the shared Drive library and write its copies into the workspace
  const fileTools = agent.code === "MZ" ? [] : [...new Set([...baseTools, "Read", "Glob", "Grep", ...(libReady ? ["Write"] : [])])];   // 27 Nov 2026 (39): every agent can open what 39 attaches in the room
  const isMZ = agent.code === "MZ";
  const web = !isMZ && WEB_AGENTS.has(agent.code) ? ["WebSearch", "WebFetch"] : [];
  const tools = isMZ ? [] : [...fileTools, ...web];   // MZ: never any built-in tool; the Drive-library file-tool fallback above cannot reach him
  const mzRun = isMZ ? { tenant: "owner", receipts: [] } : null;
  const mzAccess = () => mizanAccess({ enabled: mizanFlags().enabled, noGate: noGateOpen(), scope: "owner" });
  const hfCtx = agent.code === "EG" && !!createSdkMcpServer && !!sdkTool && String(CURRENT_CHAIN.env || "").toUpperCase() === "UNMADE" && CURRENT_CHAIN.id ? { chainId: CURRENT_CHAIN.id, env: CURRENT_CHAIN.env, workRoot: WORK_ROOT, receipts: pathResolve("receipts"), notify: hfNotify } : null;   // El Generator gets higgsfield_generate only inside an UNMADE run; every gate is checked again on each call

  const hasBash = tools.includes("Bash");
  const karsaTool = agent.code === "KR" && !!createSdkMcpServer && !!dispatchState;
  const karsaOps = karsaTool && !!sdkTool && !!dispatchState.directChat && opsAccess({ noGate: noGateOpen(), directChat: true }).ok;   // checked here and again on every call   // only in a planning run that owns a dispatch state
  const pastMemoryFull = readMemory(agent.code);
  const memoryPrompt = pastMemoryFull
    ? `\n\nYOUR TASK HISTORY SINCE DAY ONE (for continuity -- re-check the actual files/state before relying on any of this, it can go stale). Showing the most recent part; the complete file, going back to day one, is readable in full at ${memoryPath(agent.code)}:\n${recentWindow(pastMemoryFull)}`
    : "";
  let hamzaPrompt = "";
  if (HAMZA_FULL_AGENTS.has(agent.code)) {
    let hamzaFull = ""; try { hamzaFull = readFileSync(HAMZA_LOG_FILE, "utf8"); } catch {}
    if (hamzaFull) hamzaPrompt = `\n\nEVERY HAMZA CONVERSATION, IN FULL (you are one of the four agents Tarek said should see every word Hamza relays to anyone, not only tasks addressed to you). Showing the most recent part; the complete log is readable in full at ${HAMZA_LOG_FILE}:\n${recentWindow(hamzaFull)}`;
  }
  const reach = (fileTools.length ? `You can read and write files only inside the workspace folder (your working folder). Put work in a subfolder per project, named with your agent code first. Designs are real files: HTML/CSS/SVG pages you can open in a browser, not descriptions. Your memory file(s) (named below, if any) are also readable by their absolute path even though they sit outside the workspace -- that is the one exception. ` : "") +
    (web.length ? `You can search the web (WebSearch) and open pages (WebFetch). Use them for every fact, reference and source. ` : `You cannot reach the internet. `) +
    (hasBash
      ? `You can run code and use the terminal (Bash) without restriction -- builds, node, git, installs, anything a shell can do -- to build, test and verify your own work. This access is unrestricted, so be careful: never run a destructive or irreversible command outside your working roots, and never deploy or publish externally without Tarek's sign-off. `
      : `You cannot run code or use the terminal. `) +
    `When you finish, name the files you wrote, every command you ran and its result, and anything you did not test.` +
    (karsaOps ? `\n\nSTAGE AND ENVIRONMENTS (Tarek is talking to you directly): you can run the stage with ${KARSA_ALLOWED_OP_NAMES.map((n) => KARSA_OPS_PREFIX + n).join(", ")}. A new environment, sub-agent, skin or upgrade goes: propose_change, then prepare_change (read it back to Tarek), then STOP and ask him to say approve. Only after his NEXT message contains the word approve do you call confirm_change; the brain checks his words, you cannot supply them, and a read-back and an approval in one message is refused. EMAIL RULE (14 Dec): only Hamza sends email (after read-back and Tarek's explicit approval); you cannot send email. Say honestly if a tool answers with an error.` : "") + (karsaTool ? `\n\nDIRECT DISPATCH: you have the tool ${KARSA_TOOL_NAME}. When your plan names agents, call it once, in the same turn, with every job (agent code, exact assignment, done criteria, locked elements) in working order. It starts them at once; Grandy is added to audit. Do not stop at a written plan and do not ask Tarek first. If a job comes back skipped, fix it and call again only for the skipped ones.` : "");
  for await (const m of query({
    prompt: task,
    options: {
      systemPrompt: instructionsFor(agent) + "\n\n" + reach + libraryPrompt(LIB) + LIVE.promptFor(agent.code) + (BUILDERS.has(agent.code) ? BUILD_RULES : "") + memoryPrompt + hamzaPrompt + (isMZ ? MZ_RULES : ""),
      ...(hfCtx ? { mcpServers: { [HF_SERVER]: buildHiggsfieldServer({ createSdkMcpServer, sdkTool, zod: zodLib, getCtx: () => hfCtx }) } } : {}),
      ...(karsaTool ? { mcpServers: { karsa: karsaServer(dispatchState), ...(karsaOps ? { karsaops: karsaOpsServer(dispatchState) } : {}) } } : {}),
      ...(isMZ && createSdkMcpServer ? { mcpServers: { mizan: buildMizanServer({ createSdkMcpServer, sdkTool, svc: MIZAN, run: mzRun, zod: zodLib, access: mzAccess }) } } : {}),
      tools, settingSources: [], cwd: WORK_ROOT, maxTurns: tools.length ? (HIGH_TURN_AGENTS.has(agent.code) ? 100 : 40) : 6,
      canUseTool: async (toolName, input) => {
        if (isMZ) {   // MZ: exactly the six solver tools and nothing else, checked server-side on every call
          if (!mizanCanUse(toolName) || !mzAccess().ok) { send({ type: "file_denied", agent: agent.name, code: agent.code, tool: toolName, message: "MIZAN may only call its own solver tools" }); return { behavior: "deny", message: "MIZAN may only call its own solver tools." }; }
          send({ type: "working", agent: agent.name, code: agent.code, step: "compute", peek: `Computing: ${toolName.replace(/^mcp__mizan__/, "")}` });
          return { behavior: "allow", updatedInput: input };
        }
        if (hfCtx && hfCanUse(toolName)) { send({ type: "working", agent: agent.name, code: agent.code, step: "generate", peek: "Checking generation lock, then generating one draft shot" }); return { behavior: "allow", updatedInput: input }; }
        if (toolName === KARSA_OPS_PREFIX + "email_owner") return { behavior: "deny", message: "Only Hamza sends email (14 Dec rule)." };
        if (karsaOps && toolName.startsWith(KARSA_OPS_PREFIX) && KARSA_ALLOWED_OP_NAMES.includes(toolName.slice(KARSA_OPS_PREFIX.length))) return { behavior: "allow", updatedInput: input };
        if (karsaTool && toolName === KARSA_TOOL_NAME) { send({ type: "working", agent: agent.name, code: agent.code, step: "dispatch", peek: `Dispatching: ${(Array.isArray(input?.jobs) ? input.jobs.map((j) => j.agent).join(", ") : "")}` }); return { behavior: "allow", updatedInput: input }; }
        if (toolName === "WebSearch" || toolName === "WebFetch") {
          send({ type: "working", agent: agent.name, code: agent.code, step: toolName === "WebSearch" ? "search" : "open", peek: toolName === "WebSearch" ? `Searching: ${String(input?.query || "").slice(0, 140)}` : `Opening: ${String(input?.url || "").slice(0, 140)}` });
          return web.length ? { behavior: "allow", updatedInput: input } : { behavior: "deny", message: "No web access for this agent." };
        }
        const c = checkTool(toolName, input, WORK_ROOT, undefined, BUILDERS.has(agent.code) ? BUILD_ROOTS : []);
        if (!c.ok) { send({ type: "file_denied", agent: agent.name, code: agent.code, tool: toolName, message: c.reason }); return { behavior: "deny", message: c.reason }; }
        if ((toolName === "Write" || toolName === "Edit") && snap && c.path) snap.touched.add(pathResolve(c.path));   // v1.26 only what the builder itself wrote can be rolled back
        if (toolName === "Write" || toolName === "Edit") { send({ type: "file", agent: agent.name, code: agent.code, tool: toolName, path: c.path }); (filesByChain.get(CURRENT_CHAIN.id) || filesByChain.set(CURRENT_CHAIN.id, new Set()).get(CURRENT_CHAIN.id)).add(c.path); }
        return { behavior: "allow", updatedInput: input };
      },
    },
  })) {
    if (m.type === "result" && m.subtype === "success" && String(m.result || "").trim().length > 80) finalText = String(m.result);
    if (m.type === "result" && m.subtype && m.subtype !== "success") send({ type: "working", agent: agent.name, code: agent.code, peek: `Stopped: ${m.subtype.replace(/_/g, " ")}` });
    if (m.type === "assistant") {
      for (const block of m.message.content) {
        if (block.type === "tool_use") toolUses++;
        if (block.type === "text") {
          text += block.text;
          // peek: the last thing the agent wrote, so the stage can show the task moving live
          send({ type: "working", agent: agent.name, code: agent.code, peek: text.replace(/\s+/g, " ").trim().slice(-160) });
        }
      }
    }
  }
  if (finalText) text = finalText;
  console.log(`[think] ${agent.code} tools=${tools.join(",") || "none"} tool_calls=${toolUses} chars=${String(text).length}`);
  if (!String(text).trim()) text = `${agent.name} finished without a written answer. Nothing was invented. Ask again with a narrower question, or check the Live panel for the searches that ran.`;
  if (snap) text += buildCheck(agent, snap);
  if (isMZ) {
    text = guardClaims(text, mzRun);   // no OPTIMAL / FEASIBLE / INFEASIBLE claim without a solver receipt from this run
    // 21 Dec 2026 (Mizan B2): per-environment switch on the real MZ run path. off = skip; shadow = verdict + warning, never blocks; enforce = blocks when not feasible.
    const mzCtx = CURRENT_CHAIN.active ? CURRENT_CHAIN : STANDALONE_CTX;
    const mzEnv = environmentForRun({ env: mzCtx.env, project: mzCtx.project, task });
    const mzGate = applyMizanRunGate({ environment: mzEnv, receipts: mzRun?.receipts || [], text, enabled: mizanFlags().enabled });
    text = mzGate.text;
    if (mzGate.blocked) {
      if (CURRENT_CHAIN.id) CURRENT_CHAIN.mizanBlock = mzGate.hold;
      send({ type: "mizan_hold", environment: mzGate.environment, mode: mzGate.mode, verdict: mzGate.verdict, receipt_id: mzGate.receipt_id, chainId: CURRENT_CHAIN.id || null, message: mzGate.hold.message });
    } else if (!mzGate.skipped && mzGate.warning) {
      send({ type: "mizan_warning", environment: mzGate.environment, mode: mzGate.mode, verdict: mzGate.verdict, receipt_id: mzGate.receipt_id, chainId: CURRENT_CHAIN.id || null });
    }
  }
  appendMemory(agent.code, task, text);
  return text;
}

// v1.32 QUESTIONS: when an agent stops and asks Tarek something, the question is kept (it survives a restart), shown in the review stack
// and on that agent's own page, and answered in one place. The answer goes straight back to the agent that asked.
const Q_FILE = pathResolve(DELIVERABLES_ROOT, "_ledger", "questions.json");
let QUESTIONS = []; try { QUESTIONS = JSON.parse(readFileSync(Q_FILE, "utf8")); if (!Array.isArray(QUESTIONS)) QUESTIONS = []; } catch { QUESTIONS = []; }
const saveQuestions = () => { try { mkdirSync(pathResolve(DELIVERABLES_ROOT, "_ledger"), { recursive: true }); writeFileSync(Q_FILE, JSON.stringify(QUESTIONS.slice(-300), null, 1)); } catch {} };
const openQuestions = () => QUESTIONS.filter((x) => x.status === "open");
function askTarek({ agent, task, output, receipt, chainId = null, brief = null, project = null }) {
  const full = String(output || "").trim(), question = firstLines(full, 4);
  const q = { id: `Q-${Date.now().toString(36).toUpperCase()}`, code: agent.code, name: agent.name, task: displayTask(task), question, full: full.slice(0, 2400),
    receipt: receipt || null, chainId, brief, project, at: new Date().toISOString(), status: "open" };
  QUESTIONS.push(q); saveQuestions();
  send({ type: "question", id: q.id, code: q.code, agent: q.name, question: q.question, chainId });
  return q;
}
function answerQuestion(msg) {
  const q = QUESTIONS.find((x) => x.id === String(msg.id || "") && x.status === "open"); if (!q) return send({ type: "error", message: "That question is no longer open." });
  const text = String(msg.text || "").trim().slice(0, 2000); if (!text) return send({ type: "error", message: "Write the answer first." });
  q.status = "answered"; q.answer = text; q.answered_at = new Date().toISOString(); saveQuestions();
  try { writeFileSync(`receipts/ANSWER-${q.id}.json`, JSON.stringify({ question_id: q.id, asked_by: q.name, code: q.code, question: q.question, answer: text, answered_by: "Tarek", at: q.answered_at, chain_id: q.chainId, receipt: q.receipt }, null, 2)); } catch {}
  if (q.chainId) { const t = trail.get(q.chainId); if (t && t.gate && t.gate.kind === "question") { t.gate = { kind: "stopped", at: q.answered_at }; try { checkpoint(q.chainId); } catch {} } }
  send({ type: "answered", id: q.id, code: q.code, agent: q.name });
  if (q.chainId && q.brief) return runBrief({ task: `${q.brief}\n\nTarek already answered ${q.name}'s question.\nThe question: ${q.question}\nTarek's answer: ${text}\nUse this answer. Do not ask it again.`, project: q.project || undefined });
  return runTask({ agentCode: q.code, task: `Tarek answered your question.\n\nYour question was:\n${q.question}\n\nTarek's answer:\n${text}\n\nThe task you were on:\n${q.task}\n\nCarry on with that task now, using his answer. Do not ask the same question again.` });
}
function displayTask(task) {
  let t = String(task || "");
  const cut = [t.indexOf("\n\nEarlier steps (for context):"), t.indexOf("\n\nInput from ")].filter((i) => i >= 0);
  if (cut.length) t = t.slice(0, Math.min(...cut));
  return t.replace(/^Original request from Tarek:\n/, "").trim().slice(0, 1200);
}
async function runTaskCore({ agentCode, task, receiver = "Grandy", chainId = null, step = null, dispatchState = null }) {
  const agent = roster.agents.find((a) => a.code === agentCode);
  if (!agent) { send({ type: "error", message: `No agent ${agentCode}` }); return null; }
  if (!task || !String(task).trim()) { send({ type: "error", message: "Empty task" }); return null; }

  // The agent gets the full prompt (earlier steps, the last input). The stage shows only this agent's own job: the request and its assignment.
  send({ type: "start", agent: agent.name, code: agent.code, task: displayTask(task), chainId, step });
  const t0 = Date.now();
  try {
    if (STUB) send({ type: "working", agent: agent.name, code: agent.code });
    const text = await think(agent, task, dispatchState || (agentCode === "KR" && !chainId ? { task, started: null, directChat: true, turn: ++KARSA_TURN } : null));
    const receipt = {
      receipt_id: `${agent.code}-${Date.now()}`,
      sender: agent.name,
      receiver,
      chain_id: chainId,
      chain_step: step,
      task,
      output: text,
      stub: STUB,
      approval_state: "awaiting Tarek",
      receipt_state: "written, not yet accepted",
      duration_ms: Date.now() - t0,
    };
    writeFileSync(`receipts/${receipt.receipt_id}.json`, JSON.stringify(receipt, null, 2));
    send({ type: "done", agent: agent.name, code: agent.code, receipt: receipt.receipt_id, output: text, chainId, step });
    if (!chainId && isHardHold(text) && !/^\[STUB\]/.test(text)) askTarek({ agent, task, output: text, receipt: receipt.receipt_id });   // a single task that stops to ask
    pushStats();
    return receipt;
  } catch (err) {
    send({ type: "blocked", agent: agent.name, code: agent.code, message: String(err), chainId, step });
    try { writeFileSync(`receipts/BLOCKED-${agent.code}-${Date.now()}.json`, JSON.stringify({ code: agent.code, sender: agent.name, chain_id: chainId, task, message: String(err), stub: STUB, at: new Date().toISOString() }, null, 2)); } catch {}
    pushStats();
    return null;
  }
}

// 2 Dec 2026 (BN, review on any task): a stand-alone task (no chain: a direct task, an answered question's resume, an environment build, a references job) used to
// finish with no review and no register line. Now every such task is a one-step mini-chain in the register (In progress -> Awaiting approval / Blocked) and, when it
// finishes, waits in the same review list as a chain: like = approve (Accepted), dislike = send_back with a note, which re-runs that agent with the note (revision 2, 3 max).
// Chains, Karsa's own chat, quick answers (ASK-), roll calls and proposals are untouched: they keep their own flow.
async function runTask(o) {
  const code = o && o.agentCode, cid = o && o.chainId;
  if (cid == null) { STANDALONE_CTX.env = (o && o.env) || null; STANDALONE_CTX.project = (o && o.project) || null; }
  const agent = code && roster.agents.find((a) => a.code === code);
  const solo = !!agent && code !== "KR" && !o.dispatchState && o.task && String(o.task).trim() && (cid == null || /^(ENV|REFS)-/.test(String(cid)));
  if (!solo) return runTaskCore(o);
  const sv = o._solo || {};
  const soloId = `TASK-${code}-${Date.now().toString(36)}`;
  const taskText = String(sv.base || o.task);
  const explicit = (taskText.match(/^\s*Project:\s*(.+)$/mi) || [])[1];
  const project = sv.project || (explicit && explicit.trim().slice(0, 70)) || "Stage tasks";
  const first = displayTask(taskText).split("\n").find((l) => l.trim()) || taskText.split("\n")[0];
  try {
    REG.onEvent({ type: "chain_start", chainId: soloId, task: taskText, project, agents: [code], names: [agent.name], revisionOf: sv.revisionOf, revision: sv.revision || 0, assign: [`${agent.name}: ${String(first).slice(0, 140)}`] });
    REG.onEvent({ type: "start", chainId: soloId, step: 1, agent: agent.name });
  } catch (e) { console.log("[review-any] register start failed: " + e.message); }
  const rec = await runTaskCore(o);
  try {
    if (!rec) { REG.onEvent({ type: "blocked", chainId: soloId, step: 1, agent: agent.name, message: "The task did not finish. The reason is in the newest BLOCKED receipt for " + code + "." }); return rec; }
    REG.onEvent({ type: "done", chainId: soloId, step: 1, agent: agent.name, receipt: rec.receipt_id, output: rec.output });
    held.set(soloId, { agents: [code], task: taskText, assign: [taskText], lastReceipt: rec.receipt_id, revision: sv.revision || 0, deck: null, deckPromise: null, project, at: new Date().toISOString(), solo: true, output: String(rec.output || "") });
    saveHolds();
    send({ type: "hold", chainId: soloId, awaiting: "Tarek", lastReceipt: rec.receipt_id, revision: sv.revision || 0, solo: true, message: `${agent.name} finished. Like it to accept, or send it back with a note.` });
  } catch (e) { console.log("[review-any] could not put the task on review: " + e.message); }
  return rec;
}

let statsTimer = null;
const statsEvent = () => ({ type: "stats", stub: STUB, agents: computeStats("receipts", roster, { includeStub: STUB }) });
function overviewEvent() {
  const st = computeStats("receipts", roster, { includeStub: STUB });
  const media = listMedia(PORTFOLIO);
  const projects = listProjects(DELIVERABLES_ROOT);
  return { type: "overview", stub: STUB, portfolio: PORTFOLIO ? PORTFOLIO.split("/").slice(-2).join("/") : null, media, projects, channels: MCACHE ? MCACHE.enrich(listChannels(PORTFOLIO)) : listChannels(PORTFOLIO),
           insights: insights(st, "receipts", { waiting: held.size, projects: projects.length, media: media.length }), register: REG ? REG.snapshot() : null };
}
function pushStats() { clearTimeout(statsTimer); statsTimer = setTimeout(() => { send(statsEvent()); send(overviewEvent()); }, 250); }

// Look for new or removed media every few seconds and tell the stage, so dropped files appear without a restart.
let lastMediaSig = null;
setInterval(() => {
  try {
    const sig = channelsSignature(listChannels(PORTFOLIO)) + JSON.stringify(listMedia(PORTFOLIO).map((m) => m.url + m.modified));
    if (lastMediaSig !== null && sig !== lastMediaSig) send(overviewEvent());
    lastMediaSig = sig;
  } catch {}
}, Number(process.env.CEREBRO_RESCAN_MS || 10000)).unref();

const MAX_CHAIN = 6;
const held = new Map();
// v1.25 approvals on hold survive a restart: saved to deliverables/_ledger/holds.json and read back at startup
const HOLDS_FILE = pathResolve(DELIVERABLES_ROOT, "_ledger", "holds.json");
function saveHolds() {
  try { mkdirSync(pathResolve(DELIVERABLES_ROOT, "_ledger"), { recursive: true });
    const out = [...held.entries()].map(([id, h]) => ({ id, agents: h.agents, task: h.task, assign: h.assign || null, lastReceipt: h.lastReceipt, revision: h.revision || 0, project: h.project || null, at: h.at || new Date().toISOString(),
      solo: h.solo || null, output: h.solo ? String(h.output || "").slice(0, 12000) : null, env: h.env || null, gates: h.gates || null, resumeAt: h.resumeAt ?? null, gateStep: h.gateStep ?? null, gateTitle: h.gateTitle || null, dir: h.dir || null, prior: h.prior || null,
      deck: h.deck ? { deck: h.deck.deck, pages: h.deck.pages, pdfFile: h.deck.pdfFile, htmlFile: h.deck.htmlFile, pdfNote: h.deck.pdfNote || null, source: h.deck.source || null } : null }));
    writeFileSync(HOLDS_FILE, JSON.stringify(out, null, 1)); } catch (e) { console.log("Could not save the approvals on hold: " + e.message); }
}
function loadHolds() {
  let list = []; try { list = JSON.parse(readFileSync(HOLDS_FILE, "utf8")); } catch { return 0; }
  for (const h of Array.isArray(list) ? list : []) if (h && h.id && Array.isArray(h.agents) && h.task && !held.has(h.id))
    held.set(h.id, { agents: h.agents, task: h.task, assign: h.assign, lastReceipt: h.lastReceipt, revision: h.revision || 0, project: h.project, at: h.at, deck: h.deck && h.deck.deck ? h.deck : null, deckPromise: null, restored: true, ...(h.solo ? { solo: true, output: String(h.output || "") } : {}),
      ...(h.resumeAt != null && Array.isArray(h.prior) ? { env: h.env, gates: h.gates, resumeAt: h.resumeAt, gateStep: h.gateStep, gateTitle: h.gateTitle, dir: h.dir, prior: h.prior } : {}) });
  // 2 Dec 2026 (39, Batch I 2): on UNMADE runs step 25 (U10 Delivery record) belongs to Zebda, never Grandy
  for (const [, h] of held) if (String(h.env || "").toUpperCase() === "UNMADE" && Array.isArray(h.agents) && h.agents[24] === "GD") { h.agents[24] = "ZB"; if (Array.isArray(h.prior)) h.prior.forEach((d) => { if (d && d.code === "GD" && h.agents.indexOf("ZB") === 24) d.code = "ZB"; }); }
  return held.size;
}
{ const n = loadHolds(); if (n) { for (const [id, h] of held) try { REG && REG.ensureHold(id, h); } catch {} console.log(`Approvals on hold: ${n} restored from before the restart (deliverables/_ledger/holds.json).`); } }
const CURRENT_CHAIN = { id: null, env: null, project: null, mizanBlock: null, active: false };   // mizanBlock: set by the enforce-mode Mizan gate when an MZ step is not feasible
const STANDALONE_CTX = { env: null, project: null };   // environment context of a stand-alone task (set by runTask)
const trail = new Map(); // chainId -> { dir, steps, files, task, revision }
// v1.26 CHECKPOINTS. Tarek never approves or answers what he cannot see. Every chain keeps one checkpoint: the agents in order
// (done, working, asking, next), each finished step's own page as a thumbnail with its PDF, where it stands now, and exactly what
// Approve and Send back will do. The stage draws it on every approval and every stop; Hamza opens it before he asks anything.
const CP_INDEX = pathResolve(DELIVERABLES_ROOT, "_ledger", "checkpoints.json");
let CPI = {}; try { CPI = JSON.parse(readFileSync(CP_INDEX, "utf8")); } catch {}
const dfileUrl = (f) => { if (!f) return null; const rel = f.startsWith(DELIVERABLES_ROOT + "/") ? f.slice(DELIVERABLES_ROOT.length + 1) : null; return rel ? "/dfile/" + rel.split("/").map(encodeURIComponent).join("/") : null; };
const firstLine = (t) => String(t || "").split("\n").map((l) => l.replace(/^[#>*\-\s]+/, "").replace(/\*\*/g, "").trim()).find(Boolean) || "";
function checkpoint(chainId, gate = null) {
  const t = trail.get(chainId); if (!t) return null;
  if (gate) t.gate = { ...gate, at: new Date().toISOString() };
  const g = t.gate || { kind: "working" }, plan = t.plan || t.steps.map((st) => ({ code: st.code, name: st.sender }));
  const steps = plan.map((a, i) => { const done = t.steps[i], as = (t.assets || {})[i + 1] || {};
    let state = done ? "done" : (i === t.steps.length && g.kind === "working" ? "working" : "next");
    if (done && g.kind === "question" && g.step === i + 1) state = "asking";
    if (done && g.kind === "approval" && g.resumeAt != null && g.step === i + 1) state = "asking";
    if (done && g.kind === "stopped" && i === t.steps.length - 1) state = "stopped";
    if (g.kind === "blocked" && i === t.steps.length) state = "blocked";   // 2 Dec 2026 Batch C 2: red is only for blocked
    return { n: i + 1, code: a.code, name: a.name, state, headline: done ? firstLine(stepOutputs.get(done.receipt_id)).slice(0, 140) : "",
      pdf: dfileUrl(as.pdf), thumb: dfileUrl(as.thumb) }; });
  const last = [...plan].reverse().find((a) => a.code !== "GD") || plan[plan.length - 1] || {};
  const cp = { chainId, task: t.task, project: t.project || null, revision: t.revision || 0, total: plan.length, done: t.steps.length, gate: g, steps,
    deck: t.deck ? { pdf: dfileUrl(t.deck.pdfFile || t.deck.htmlFile), thumb: dfileUrl(t.deck.thumbFile), pages: t.deck.pages } : null,
    drive: t.driveDir || null,
    approve_does: g.kind === "approval" && g.resumeAt != null ? `Approve: this exact version of ${g.gate || "the step"} is locked and ${(plan[g.resumeAt] || {}).name || "the team"} starts step ${g.resumeAt + 1}. Nothing is emailed.` : g.kind === "approval" ? "Approve: the work is accepted as it is, filed as approved in Projects 26" + (g.mailTo && g.mailTo.length ? (g.readBack ? `, and Hamza sends the read-back confirmed email to ${g.mailTo.join(", ")}` : `, after Hamza reads back the email to ${g.mailTo.join(", ")} for your confirmation`) : "") + "." : null,
    sendback_does: g.kind === "approval" && g.resumeAt != null ? `Send back: ${(plan[g.step - 1] || {}).name || "the agent"} redoes ${g.gate || "this step"} with your note, as revision ${(t.revision || 0) + 1}. The steps before it stay as they are.` : g.kind === "approval" ? `Send back: the team (${plan.map((a) => a.name).join(", ")}) runs again with your note as revision ${(t.revision || 0) + 1}.` : null,
    answer_does: g.kind === "question" ? `Answer: ${(plan[g.step - 1] || {}).name || "the agent"} gets your answer and the team carries on from step ${g.step + 1 <= plan.length ? g.step + 1 : g.step}.` : null,
    qa: g.kind === "approval" ? qaFlagsOnce() : null,   // 18 Nov 2026: non-blocking QA flags, shown on the Decision Card, never a reason to stop the build
    at: new Date().toISOString() };
  t.cp = cp;
  try { writeFileSync(pathResolve(t.dir, "checkpoint.json"), JSON.stringify(cp, null, 1)); CPI[chainId] = t.dir.slice(DELIVERABLES_ROOT.length + 1);
    mkdirSync(pathResolve(DELIVERABLES_ROOT, "_ledger"), { recursive: true }); writeFileSync(CP_INDEX, JSON.stringify(CPI)); } catch {}
  send({ type: "checkpoint", chainId, project: cp.project, gate: g.kind, done: cp.done, total: cp.total });
  return cp;
}
function readCheckpoint(chainId) {
  const t = trail.get(chainId); if (t && t.cp) return t.cp;
  const rel = CPI[chainId]; if (!rel || rel.includes("..")) return null;
  try { return JSON.parse(readFileSync(pathResolve(DELIVERABLES_ROOT, rel, "checkpoint.json"), "utf8")); } catch { return null; }
}
const filesByChain = new Map();
// v1.23 the stage of the work. Ideas and concepts run on public facts; production locks (logo, identity, approved copy) only stop production work.
const isProduction = (t) => /\b(production|final (cut|file|deck|artwork)|shoot|filming|print|publish|go live|render|export|deliver(y|ables)? to (the )?client|PPM|call sheet)\b/i.test(String(t || ""));
const STAGE_RULES = (task) => isProduction(task)
  ? `\n\nSTAGE: PRODUCTION. Locked elements (logo, identity, approved copy) must be present; if one is missing, say exactly which and stop.`
  : `\n\nSTAGE: IDEAS. This is idea, concept or research work. Work from public facts and what you can find. A missing logo, brand identity, approved copy or price list is NOT a reason to stop at this stage: list each as an open item with an owner, mark your assumptions, and deliver your part.`;
const CLIENT_FACTS = `\nFacts the client said out loud are unchecked (speech-to-text mishears names: "Tag City" may be "Taj City"). Check them. When something does not match, say what you found instead and carry on with the right fact.`;
// v1.23 a step that comes back as a hard HOLD stops the chain at once and asks Tarek one question, instead of every agent running only to say HOLD
const isHardHold = (out) => { const head = String(out || "").slice(0, 420); return /(^|[\s*:>#-])HOLD\b/.test(head) && !/\b(no hold|not a hold|without a hold)\b/i.test(head); };
const firstLines = (s, n = 2) => String(s || "").split("\n").map((l) => l.replace(/[*#>`]/g, "").trim()).filter(Boolean).slice(0, n).join(" ").slice(0, 360);
// v1.6 Tarek, 21 Nov 2026: RESTART-PROOF WORK. A brief Karsa had just planned (three environments, 08:52) was lost when the brain
// restarted before Banna started: running work lived only in memory (holds were already saved; running chains were not).
// Now every brief that is being planned, and every chain that is running, is written to deliverables/_ledger/running.json and
// updated after each finished step. A normal end (finished, on hold, stopped) removes it. If the brain stops mid-work, the entry
// stays, and the next start resumes it from the last finished step, says so on the stage and in Hamza's log. Each piece of work
// is resumed at most twice, so a step that crashes the brain cannot loop forever.
const RUNNING_FILE = pathResolve(DELIVERABLES_ROOT, "_ledger", "running.json");
function runningRead() { try { const j = JSON.parse(readFileSync(RUNNING_FILE, "utf8")); return j && typeof j === "object" && !Array.isArray(j) ? j : {}; } catch { return {}; } }
function runningWrite(all) { try { mkdirSync(pathResolve(DELIVERABLES_ROOT, "_ledger"), { recursive: true }); writeFileSync(RUNNING_FILE, JSON.stringify(all, null, 2)); } catch {} }
function runningPut(id, entry) { const all = runningRead(); all[id] = { ...(all[id] || {}), ...entry, updated: new Date().toISOString() }; runningWrite(all); }
function runningDrop(id) { const all = runningRead(); if (all[id]) { delete all[id]; runningWrite(all); } }
function runningStep(chainId, nextStep, done, t) {
  const all = runningRead(), e = all[chainId]; if (!e) return;
  const files = t ? t.steps.map((st) => st.file) : [];
  e.startAt = nextStep; e.dir = t ? t.dir : e.dir || null; e.note = null;   // a send-back note belongs to the first redone step only
  e.prior = done.map((d, k) => ({ name: d.name, code: d.code, receipt: d.receipt, output: String(d.output).slice(0, 12000), file: files[k] || null }));
  e.updated = new Date().toISOString(); runningWrite(all);
}
async function runChain(opts) {
  const id = opts.chainId || opts.freshId || `CH-${Date.now()}`;
  const { agents, task, note = null, revisionOf = null, revision = 0, assign = null, project = null, gates = null, env = null } = opts;
  runningPut(id, { kind: "chain", agents, task, note, revisionOf, revision, assign, project, gates, env, startAt: opts.startAt || 0, prior: opts.prior || [], dir: opts.dir || null, attempts: opts._attempt || 0, resumed: !!opts.chainId });
  CURRENT_CHAIN.active = true;
  try { return await runChainInner(opts.chainId ? opts : { ...opts, freshId: id }); }
  finally { CURRENT_CHAIN.active = false; runningDrop(id); }
}
async function runChainInner({ agents, task, note = null, revisionOf = null, revision = 0, assign = null, project = null, gates = null, env = null, chainId: keepId = null, startAt = 0, prior = null, dir = null, freshId = null }) {
  // v1.27 an environment workflow (UNMADE) runs its own fixed steps, up to 12, and stops at its approval gates on the way
  const maxLen = env ? 30 : MAX_CHAIN;   // 29 Nov 2026: the UNMADE workflow is 25 steps (was 12, which refused it)
  if (!Array.isArray(agents) || agents.length < 2 || agents.length > maxLen)
    return send({ type: "error", message: `A chain needs 2 to ${maxLen} agents` });
  const unknown = agents.filter((c) => !roster.agents.some((a) => a.code === c));
  if (unknown.length) return send({ type: "error", message: `No agent ${unknown.join(", ")}` });
  if (!task || !String(task).trim()) return send({ type: "error", message: "Empty task" });

  const chainId = keepId || freshId || `CH-${Date.now()}`;
  CURRENT_CHAIN.mizanBlock = null; CURRENT_CHAIN.project = project;
  const names = agents.map((c) => roster.agents.find((a) => a.code === c).name);
  const isUnmadeEnv = String(env || "").toUpperCase() === "UNMADE";
  const gateAt = new Set(Array.isArray(gates) ? gates.filter((n) => Number.isInteger(n) && n >= 0 && n < agents.length - 1 && !(isUnmadeEnv && n === HF_GATE_STEP - 1)) : []);
  if (!keepId) send({ type: "chain_start", chainId, agents, names, task, revision, revisionOf, assign, project, env, gates: [...gateAt] });
  else send({ type: "chain_resume", chainId, fromStep: startAt + 1, agent: names[startAt], env });
  let input = task;
  let last = null;
  const done = [];   // every finished step, so each agent sees all the work before it, not only the last one
  // resuming after a gate: the steps before it are already done and kept exactly as Tarek saw them
  if (startAt > 0 && Array.isArray(prior)) {
    for (const d of prior.slice(0, startAt)) { done.push({ name: d.name, code: d.code, receipt: d.receipt, output: d.output }); stepOutputs.set(d.receipt, d.output); }
    const pl = done[done.length - 1]; if (pl) { last = { receipt_id: pl.receipt, output: pl.output, sender: pl.name }; input = pl.output; }
    let t = trail.get(chainId);
    if (!t) { t = { dir: dir || projectFolder(chainId, task), steps: [], task, revision, project, plan: agents.map((c, k) => ({ code: c, name: names[k] })) }; trail.set(chainId, t); }
    t.steps = prior.slice(0, startAt).map((d) => ({ file: d.file || null, sender: d.name, receipt_id: d.receipt, code: d.code }));
    t.revision = revision; t.gate = { kind: "working" };
  }
  for (let i = startAt; i < agents.length; i++) {
    const nextName = i < agents.length - 1 ? names[i + 1] : "Tarek";
    const redo = note && i === startAt && i > 0 ? `\n\nTarek sent this step back with this note. Address it directly:\n${note}` : "";
    const first = note
      ? `${input}\n\nTarek sent the previous version back with this note. Address it directly:\n${note}`
      : input;
    const mine = assign && assign[i] ? `\n\nKarsa's assignment for you: ${assign[i]}` : "";
    const earlier = done.slice(0, -1).map((d) => `--- ${d.name} (${d.code}), receipt ${d.receipt} ---\n${String(d.output).slice(0, 3500)}`).join("\n\n");
    const prompt = (i === 0
      ? first + mine
      : `Original request from Tarek:\n${task}${mine}\n\n` + (earlier ? `Earlier steps (for context):\n${earlier}\n\n` : "") +
        `Input from ${names[i - 1]} (${agents[i - 1]}), whose receipt is ${last.receipt_id}:\n${String(input).slice(0, 9000)}\n\nDo only your own role's part, using all of the work above. Do not redo another agent's work.` + redo) +
      (agents[i] === "GD" ? "" : (String(env || "").toUpperCase() === "UNMADE" ? "" : STAGE_RULES(task)) + CLIENT_FACTS) + unmadeLayer(isUnmadeRun(env, task, project) ? "UNMADE" : env, agents[i]) + ppmLayer(env, task, project, agents[i]) + unmadeFlow(env, task, project, agents[i], i, agents, names);
    CURRENT_CHAIN.id = chainId; CURRENT_CHAIN.env = env; CURRENT_CHAIN.project = project; CURRENT_CHAIN.mizanBlock = null;
    last = await runTask({ agentCode: agents[i], task: prompt, receiver: nextName, chainId, step: i + 1 });
    // 29 Nov 2026 (39: no agent stops the work): inside an UNMADE run a step that comes back empty is tried again once before the run stops
    if (!last && !STUB && String(env || "").toUpperCase() === "UNMADE") { send({ type: "working", agent: names[i], code: agents[i], step: "retry", peek: `${names[i]} is trying the step again.` }); last = await runTask({ agentCode: agents[i], task: prompt, receiver: nextName, chainId, step: i + 1 }); }
    // v1.22 a research step that comes back without sources gets one more try, told exactly what was missing
    if (last && !STUB && RESEARCH_CODES.has(agents[i]) && WEB_AGENTS.has(agents[i]) && looksLikeResearch(task) && freshUrls(last.output, task).length < 2) {
      send({ type: "working", agent: names[i], code: agents[i], peek: "No sources in that answer. Trying again with the web." });
      const retry = await runTask({ agentCode: agents[i], receiver: nextName, chainId, step: i + 1,
        task: prompt + `\n\nYOUR PREVIOUS ANSWER HAD NO SOURCES, so it cannot go to Tarek. You DO have WebSearch and WebFetch in this session: use them now. Search the name, the website, the founders, LinkedIn, press, Instagram and award sites. Open at least five pages. Deliver the findings with a source URL on every fact, then SOURCES and IMAGES lists. Your previous answer was:\n${String(last.output).slice(0, 3000)}` });
      if (retry && freshUrls(retry.output, task).length > freshUrls(last.output, task).length) last = retry;
    }
    if (last) {
      let t = trail.get(chainId);
      if (!t) { t = { dir: projectFolder(chainId, task), steps: [], task, revision, project, plan: agents.map((c, k) => ({ code: c, name: names[k] })) }; trail.set(chainId, t); }
      const file = saveStep(t.dir, last);
      stepOutputs.set(last.receipt_id, last.output);
      t.steps.push({ file, sender: last.sender, receipt_id: last.receipt_id, code: agents[i] });
      writeIndex(t.dir, { task, chainId, revision, status: "running", steps: t.steps, files: [...(filesByChain.get(chainId) || [])] });
      stepPdf(chainId, t, { step: i + 1, agent: names[i], code: agents[i], output: last.output }, task, project);
      if (isUnmadeEnv && agents[i] === "EG" && i + 1 < HF_GEN_STEP) {
        try { hfSnapshotPlan({ chainId, workRoot: WORK_ROOT, receipts: pathResolve("receipts"), cap: HF_CAP_MAX }); } catch {}
      }
      checkpoint(chainId, { kind: "working" });
      send({ type: "deliverable", chainId, folder: t.dir, file, agent: last.sender });
    }
    // 21 Dec 2026 (Mizan B2): enforce mode stops the chain after an MZ step whose solver verdict is not feasible (shadow/off never reach here)
    if (CURRENT_CHAIN.mizanBlock) {
      const blk = CURRENT_CHAIN.mizanBlock; CURRENT_CHAIN.mizanBlock = null;
      const t = trail.get(chainId); if (t) writeIndex(t.dir, { task, chainId, revision, status: `stopped at step ${i + 1}: ${blk.verdict} (Mizan enforce)`, steps: t.steps, files: [...(filesByChain.get(chainId) || [])] });
      try { checkpoint(chainId, { kind: "blocked", reason: "mizan_enforce" }); } catch {}
      try { writeFileSync(`receipts/BLOCKED-MIZAN-${chainId}-${Date.now()}.json`, JSON.stringify({ chain_id: chainId, at_step: i + 1, ...blk, at: new Date().toISOString() }, null, 2)); } catch {}
      return send({ type: "chain_stopped", chainId, atStep: i + 1, reason: "mizan_enforce", agent: names[i], environment: blk.environment, mode: blk.mode, verdict: blk.verdict, receipt_id: blk.receipt_id, message: `${blk.message} No further agents were run.` });
    }
    if (!last) { const t = trail.get(chainId); if (t) writeIndex(t.dir, { task, chainId, revision, status: `stopped at step ${i + 1}`, steps: t.steps, files: [...(filesByChain.get(chainId) || [])] }); try { checkpoint(chainId, { kind: "blocked", reason: "step failed" }); } catch {} return send({ type: "chain_stopped", chainId, atStep: i + 1, reason: "step failed, no further agents were run" }); }
    input = last.output; done.push({ name: names[i], code: agents[i], receipt: last.receipt_id, output: last.output });
    runningStep(chainId, i + 1, done, trail.get(chainId));   // v1.6 a restart now resumes from here
    // v1.27 an approval gate in the environment's workflow: this exact version waits for Tarek before the next step starts
    if (gateAt.has(i)) {
      const t = trail.get(chainId), stepTitle = (assign && assign[i] ? String(assign[i]).split(":")[0] : names[i]).slice(0, 80);
      const files = t ? t.steps.map((st) => st.file) : [];
      held.set(chainId, { agents, task, assign, lastReceipt: last.receipt_id, revision, deck: null, deckPromise: null, project, at: new Date().toISOString(),
        env, gates: [...gateAt], resumeAt: i + 1, gateStep: i + 1, gateTitle: stepTitle, dir: t ? t.dir : null,
        prior: done.map((d, k) => ({ ...d, output: String(d.output).slice(0, 12000), file: files[k] || null })) });
      saveHolds();
      if (t) writeIndex(t.dir, { task, chainId, revision, status: `gate: ${stepTitle} waits for Tarek's approval`, steps: t.steps, files: [...(filesByChain.get(chainId) || [])] });
      checkpoint(chainId, { kind: "approval", step: i + 1, gate: stepTitle, resumeAt: i + 1 });
      return send({ type: "hold", chainId, awaiting: "Tarek", lastReceipt: last.receipt_id, revision, gate: true, atStep: i + 1, gateTitle: stepTitle,
        message: String(env || "").toUpperCase() === "UNMADE" && i + 1 === HF_GEN_STEP ? `The first draft is ready. Nothing else is generated and nothing after it starts until Tarek says Go.` : `${stepTitle} is ready. Nothing after it starts until Tarek approves this exact version.` });
    }
    // a hard hold before the last step stops here: one question to Tarek, the rest of the team waits
    if (!STUB && i < agents.length - 1 && agents[i] !== "GD" && isHardHold(last.output) && String(env || "").toUpperCase() === "UNMADE") {
      // 29 Nov 2026 (39: no agent stops the work): inside an UNMADE run a HOLD is only a question for Tarek; the next agent carries on
      try { askTarek({ agent: roster.agents.find((a) => a.code === agents[i]) || { code: agents[i], name: names[i] }, task: assign && assign[i] ? assign[i] : task, output: last.output, receipt: last.receipt_id, chainId, brief: task, project: project || null }); } catch {}
      send({ type: "working", agent: names[i], code: agents[i], step: "note", peek: `${names[i]} left you a question; the team carries on.` });
    } else if (!STUB && i < agents.length - 1 && agents[i] !== "GD" && isHardHold(last.output)) {
      const t = trail.get(chainId); if (t) writeIndex(t.dir, { task, chainId, revision, status: `waiting on Tarek: ${names[i]} needs an answer`, steps: t.steps, files: [...(filesByChain.get(chainId) || [])] });
      checkpoint(chainId, { kind: "question", step: i + 1, agent: names[i], question: firstLines(last.output, 3) });
      askTarek({ agent: roster.agents.find((a) => a.code === agents[i]) || { code: agents[i], name: names[i] }, task: assign && assign[i] ? assign[i] : task, output: last.output, receipt: last.receipt_id, chainId, brief: task, project: project || null });
      return send({ type: "chain_stopped", chainId, atStep: i + 1, reason: "hold", agent: names[i],
        message: `${names[i]} stopped the work and needs something from you before the team goes on: ${firstLines(last.output, 3)}` });
    }
  }
  // v1.22 evidence gate: research with no sources does not become a deck
  { const t = trail.get(chainId), outs = t ? t.steps.map((st) => stepOutputs.get(st.receipt_id) || "").join("\n") : "";
    if (!STUB && t && String(env || "").toUpperCase() !== "UNMADE" && looksLikeResearch(task) && freshUrls(outs, task).length < 2) {
      writeIndex(t.dir, { task, chainId, revision, status: "blocked: the research came back without sources", steps: t.steps, files: [...(filesByChain.get(chainId) || [])] });
      checkpoint(chainId, { kind: "stopped", reason: "The research came back without sources, so nothing was sent for approval." });
      return send({ type: "chain_stopped", chainId, atStep: agents.length, reason: "no_sources", missing: "Web sources for the research (fewer than 2 fresh source links in the agents' answers).", blocked_next: true, blocked_steps: "The PDF, the approval card and everything after the research.", next: "Check the brain has web access, then send the job again.",
        message: "The research came back without any sources, so no PDF was made. The agents' notes are in the project folder. Check that the brain was restarted (agents need the web), then send it again." });
    } }
  // The deck is designed in the background; Approve is available at once and waits for the deck only if it must email it.
  const h0 = { agents, task, assign, lastReceipt: last.receipt_id, revision, deck: null, deckPromise: null, project, at: new Date().toISOString() };
  { const t = trail.get(chainId);
    if (t) {
      const steps = t.steps.map((s) => ({ sender: s.sender, output: (stepOutputs.get(s.receipt_id) || "") }));
      const ppmSheet = ppmSheetIn(steps);   // a PPM FILL SHEET in any step: the deck is 39's master PPM, not the generic composer deck
      h0.deckPromise = (ppmSheet ? buildPpmDeck({ dir: t.dir, sheet: ppmSheet }) : buildDeck({ dir: t.dir, chainId, task, steps, compose: STUB ? null : (o) => composeDeck(task, steps, o) }))
        .then((d) => { h0.deck = d; if (held.has(chainId)) saveHolds(); send({ type: "deck_ready", chainId, deck: deckInfo(d) }); fileToDrive(chainId, t, [d.pdfFile || d.htmlFile], task, project, "the client deck"); t.deck = d; checkpoint(chainId); return d; })
        .catch((e) => { send({ type: "deck_failed", chainId, message: "Deck could not be built: " + String(e).slice(0, 160) }); return null; });
    } }
  const briefRecipients = recipientsFromBrief(task);
  h0.defaultMailTo = briefRecipients;
  held.set(chainId, h0); saveHolds();
  checkpoint(chainId, { kind: "approval", mailTo: briefRecipients });
  { const t = trail.get(chainId); if (t) writeIndex(t.dir, { task, chainId, revision, status: "on hold, awaiting Tarek", steps: t.steps, files: [...(filesByChain.get(chainId) || [])] }); }
  send({ type: "hold", chainId, awaiting: "Tarek", lastReceipt: last.receipt_id, revision,
         deckPending: !!h0.deckPromise, mailTo: briefRecipients,
         message: "Chain finished. Nothing goes further until Tarek approves." });
}

const stepOutputs = new Map();
const deckUrl = (abs) => abs ? "/deck/" + encodeURIComponent(abs.split("/").slice(-2, -1)[0]) + "/" + encodeURIComponent(abs.split("/").pop()) : null;
const deckInfo = (d) => d ? { title: d.deck.title, client: d.deck.client, pages: d.pages, pdf: deckUrl(d.pdfFile), html: deckUrl(d.htmlFile), note: d.note || d.pdfNote, source: d.source,
  mobile: d.mobileFile ? deckUrl(d.mobileFile) : null, mobilePdf: d.mobilePdfFile ? deckUrl(d.mobilePdfFile) : null } : null;   // 29 Nov 2026: the master PPM also has its mobile-first version
async function composeDeck(task, steps, { images = [] } = {}) {
  const material = steps.map((s, i) => `STEP ${i + 1}, ${s.sender}:\n${String(s.output).slice(0, 9000)}`).join("\n\n").slice(0, 32000);
  let text = "";
  for await (const m of query({ prompt: `Brief from Tarek:\n${task}\n\nApproved material:\n${material}` + (images.length ? `\n\nIMAGES found on the cited pages (you may use these URLs in image slides):\n${images.join("\n")}` : ""),
                                options: { systemPrompt: COMPOSER_PROMPT, tools: [], settingSources: [], maxTurns: 1 } }))
    if (m.type === "assistant") for (const b of m.message.content) if (b.type === "text") text += b.text;
  return text;
}
// 21 Dec 2026 (Rules 2 & 14): Hamza-only email with mandatory two-step read-back (recipient, subject, content) + me@nojara.com block.
const MAIL_RB_FILE = pathResolve(DELIVERABLES_ROOT, "_ledger", "mail-readbacks.json");
const MAIL_READBACKS = new Map();
try {
  const raw = JSON.parse(readFileSync(MAIL_RB_FILE, "utf8"));
  if (raw && typeof raw === "object") for (const [k, v] of Object.entries(raw)) if (v && v.digest) MAIL_READBACKS.set(k, v);
} catch {}
function saveMailReadbacks() {
  try {
    mkdirSync(pathResolve(DELIVERABLES_ROOT, "_ledger"), { recursive: true });
    writeFileSync(MAIL_RB_FILE, JSON.stringify(Object.fromEntries(MAIL_READBACKS), null, 2));
  } catch {}
}
function mailDigest({ chainId, to, subject, text }) {
  return createHash("sha256").update(JSON.stringify({ chainId, to: [...to].sort(), subject, text })).digest("hex");
}

async function mailDeck(chainId, h, to, { allowMeNojara = false, readBack = null } = {}) {
  if (!h.deck && h.deckPromise) { send({ type: "mail_sending", chainId, to, waiting: true }); await h.deckPromise; }
  if (!h.deck) return send({ type: "mail_failed", chainId, to, message: "No deck was made for this chain, so nothing was emailed." });
  send({ type: "mail_sending", chainId, to });
  const r = await sendDeckMail({
    to, deck: h.deck.deck, pages: h.deck.pages, pdfFile: h.deck.pdfFile, htmlFile: h.deck.htmlFile,
    sender: "Hamza", approvedByTarek: true, readBackConfirmed: true, allowMeNojara,
  });
  const rec = {
    chain_id: chainId, sender: "Hamza", to, at: new Date().toISOString(), ok: r.ok,
    subject: r.subject || null, reason: r.reason || null,
    read_back_issued_at: readBack && readBack.issuedAt ? new Date(readBack.issuedAt).toISOString() : null,
  };
  try { writeFileSync(`receipts/EMAIL-${chainId}.json`, JSON.stringify(rec, null, 2)); } catch {}
  send(r.ok ? { type: "mail_sent", chainId, to, subject: r.subject } : { type: "mail_failed", chainId, to, message: r.reason });
}

function queueTalentReportMail(msg) {
  const reqId = String(msg.reqId || "").slice(0, 40);
  const allowMe = hasMeNojaraOverride(msg.note);
  const mail = cleanRecipients([msg.to], { allowMeNojara: allowMe });
  if (!mail.ok || mail.to.length !== 1) {
    return send({ type: "talent_mail", reqId, ok: false, to: msg.to, message: mail.reason || "That is not a valid email address." });
  }
  if (!msg.report || !Array.isArray(msg.report.answers) || !msg.report.answers.length) {
    return send({ type: "talent_mail", reqId, ok: false, to: mail.to[0], message: "There are no answers to send yet." });
  }
  const chainId = `TR-${Date.now()}`;
  const { subject, text } = composeTalentReport(msg.report);
  const digest = mailDigest({ chainId, to: mail.to, subject, text });
  const readbackText = formatMailReadback({ to: mail.to, subject, text });
  MAIL_READBACKS.set(chainId, { chainId, digest, to: mail.to, subject, text, allowMeNojara: allowMe, issuedAt: Date.now() });
  saveMailReadbacks();
  held.set(chainId, {
    kind: "talent_report", reqId, report: msg.report, pendingMailTo: mail.to, defaultMailTo: mail.to,
    lastReceipt: chainId, revision: 0, task: `El Batron talent report email to ${mail.to[0]}`, at: new Date().toISOString(),
  });
  saveHolds();
  appendHamzaLog(`Email read-back queued (${chainId}) -> ${mail.to[0]} :: ${subject}`);
  hamzaLine({ who: "hamza", text: readbackText, id: `MRB${Date.now().toString(36)}` });
  send({ type: "mail_readback", chainId, to: mail.to, subject, body: text, message: readbackText });
  send({ type: "hold", chainId, awaiting: "Tarek", lastReceipt: chainId, revision: 0, readBack: true, gateTitle: "Hamza Email Read-Back", mailTo: mail.to, message: readbackText });
  return send({ type: "talent_mail", reqId, ok: false, pendingApproval: true, chainId, to: mail.to[0], message: "Queued with Hamza: read-back shown to Tarek for approval before sending." });
}

function finalizeChainApproval(chainId, h, { note = null, mailTo = [], allowMeNojara = false, readBack = null } = {}) {
  held.delete(chainId); saveHolds();
  MAIL_READBACKS.delete(chainId); saveMailReadbacks();
  const nowIso = new Date().toISOString();
  const rec = {
    chain_id: chainId, decision: "approved", by: "Tarek", at: nowIso,
    approved_receipt: h.lastReceipt, revision: h.revision, note: note || null,
    ...(mailTo.length && readBack ? { mail_readback: { confirmed_by: "Tarek", sender: "Hamza", to: mailTo, subject: readBack.subject, issued_at: new Date(readBack.issuedAt).toISOString(), confirmed_at: nowIso } } : {}),
  };
  writeFileSync(`receipts/APPROVAL-${chainId}.json`, JSON.stringify(rec, null, 2));
  if (h.kind === "talent_report") {
    pushStats();
    send({ type: "approved", chainId, receipt: h.lastReceipt, revision: 0, mailTo });
    (async () => {
      const r = await sendTalentReport({ to: mailTo[0], report: h.report, sender: "Hamza", approvedByTarek: true, readBackConfirmed: true, allowMeNojara });
      try { writeFileSync(`receipts/EMAIL-${chainId}.json`, JSON.stringify({ chain_id: chainId, sender: "Hamza", to: mailTo, at: new Date().toISOString(), ok: r.ok, subject: r.subject || null, reason: r.reason || null, read_back_issued_at: readBack ? new Date(readBack.issuedAt).toISOString() : null }, null, 2)); } catch {}
      send({ type: "talent_mail", reqId: h.reqId || "", ok: r.ok, to: mailTo[0], message: r.ok ? "Sent by Hamza after Tarek's approval." : r.reason });
      send(r.ok ? { type: "mail_sent", chainId, to: mailTo, subject: r.subject } : { type: "mail_failed", chainId, to: mailTo, message: r.reason });
    })();
    return;
  }
  { const t = trail.get(chainId); if (t) writeIndex(t.dir, { task: t.task, chainId, revision: h.revision, status: "APPROVED by Tarek", steps: t.steps, files: [...(filesByChain.get(chainId) || [])] }); }
  pushStats();
  send({ type: "approved", chainId, receipt: h.lastReceipt, revision: h.revision, mailTo });
  checkpoint(chainId, { kind: "approved" });
  { const t = trail.get(chainId); if (t) for (const st of t.steps) if (st.code) LIVE.addFromOutput(st.code, st.sender, stepOutputs.get(st.receipt_id), chainId)
      .then((r) => r.forEach((x) => send({ type: "kb_added", chainId, doc: x.doc, ok: x.ok, message: x.ok ? `${st.sender}'s idea was added to ${x.doc}.` : `${st.sender}'s idea for ${x.doc} is saved on the Mac (${x.reason}).` }))).catch(() => {}); }
  if (mailTo.length) mailDeck(chainId, h, mailTo, { allowMeNojara, readBack });
}

function decide({ chainId, decision, note, mailTo }) {
  const h = held.get(chainId);
  if (!h) return send({ type: "error", message: `No chain on hold with id ${chainId}` });
  if (h.resumeAt != null && (decision === "approve" || decision === "send_back")) return decideGate(chainId, h, decision, note);
  if (decision === "approve") {
    const rawMail = mailTo !== undefined ? mailTo : (h.pendingMailTo || h.defaultMailTo || []);
    const allowMe = hasMeNojaraOverride(note) || hasMeNojaraOverride(h.task);
    const mail = cleanRecipients(rawMail, { allowMeNojara: allowMe });
    if (!mail.ok) {
      if (mail.blockedMe) hamzaLine({ who: "hamza", text: mail.reason, id: `MBLK${Date.now().toString(36)}` });
      return send({ type: "error", chainId, message: mail.reason });
    }
    if (!mail.to.length) return finalizeChainApproval(chainId, h, { note, mailTo: [] });
    return void (async () => {
      let subject = "", text = "", attachment = null;
      if (h.kind === "talent_report") {
        ({ subject, text } = composeTalentReport(h.report));
      } else {
        if (!h.deck && h.deckPromise) { send({ type: "mail_sending", chainId, to: mail.to, waiting: true }); await h.deckPromise; }
        if (!h.deck) return send({ type: "mail_failed", chainId, to: mail.to, message: "No deck was made for this chain, so nothing can be emailed. Clear EMAIL TO to approve without emailing." });
        ({ subject, text } = composeEmail({ deck: h.deck.deck, pages: h.deck.pages, hasPdf: !!h.deck.pdfFile }));
        const f = h.deck.pdfFile || h.deck.htmlFile;
        attachment = f ? f.split("/").pop() : null;
      }
      const digest = mailDigest({ chainId, to: mail.to, subject, text });
      const rb = MAIL_READBACKS.get(chainId);
      if (!rb || rb.digest !== digest) {
        const entry = { chainId, digest, to: mail.to, subject, text, attachment, allowMeNojara: allowMe, issuedAt: Date.now() };
        MAIL_READBACKS.set(chainId, entry); saveMailReadbacks();
        h.pendingMailTo = mail.to; saveHolds();
        const readbackText = formatMailReadback({ to: mail.to, subject, text, attachment });
        appendHamzaLog(`Email read-back shown to Tarek (${chainId}) -> ${mail.to.join(", ")} :: ${subject}`);
        checkpoint(chainId, { kind: "approval", mailTo: mail.to, readBack: true });
        hamzaLine({ who: "hamza", text: readbackText, id: `MRB${Date.now().toString(36)}` });
        send({ type: "mail_readback", chainId, to: mail.to, subject, body: text, attachment, message: readbackText });
        send({ type: "hold", chainId, awaiting: "Tarek", lastReceipt: h.lastReceipt, revision: h.revision, readBack: true, gateTitle: "Hamza Email Read-Back", mailTo: mail.to, message: readbackText });
        return;
      }
      if (Date.now() - rb.issuedAt < 250) {
        return send({ type: "error", chainId, message: "Review Hamza's email read-back first, then press Approve again to confirm and send." });
      }
      finalizeChainApproval(chainId, h, { note, mailTo: mail.to, allowMeNojara: allowMe || rb.allowMeNojara, readBack: rb });
    })().catch((e) => send({ type: "error", chainId, message: "Email approval check failed: " + String((e && e.message) || e).slice(0, 140) }));
  }
  if (decision === "send_back") {
    if (h.kind === "talent_report") {
      held.delete(chainId); saveHolds();
      MAIL_READBACKS.delete(chainId); saveMailReadbacks();
      return send({ type: "sent_back", chainId, note: note || "Cancelled before send", revision: 0 });
    }
    if (!note || !String(note).trim()) return send({ type: "error", message: "Send back needs a note" });
    if (h.revision >= 3) return send({ type: "error", message: "Three revisions already; approve, or start a new chain" });
    held.delete(chainId); saveHolds();
    MAIL_READBACKS.delete(chainId); saveMailReadbacks();
    const rec = { chain_id: chainId, decision: "sent back", by: "Tarek", at: new Date().toISOString(),
                  returned_receipt: h.lastReceipt, revision: h.revision, note };
    writeFileSync(`receipts/SENTBACK-${chainId}-r${h.revision}.json`, JSON.stringify(rec, null, 2));
    { const t = trail.get(chainId); if (t) writeIndex(t.dir, { task: t.task, chainId, revision: h.revision, status: "SENT BACK by Tarek: " + note, steps: t.steps, files: [...(filesByChain.get(chainId) || [])] }); }
    send({ type: "sent_back", chainId, note, revision: h.revision + 1 });
    checkpoint(chainId, { kind: "sent_back", note });
    pushStats();
    if (h.solo) return runTask({ agentCode: h.agents[0], task: `${h.task}\n\nTarek sent your last answer back with this note. Redo the work with it:\n${note}\n\nYour last answer was:\n${String(h.output || "").slice(0, 6000)}`, receiver: "Tarek", _solo: { revisionOf: chainId, revision: h.revision + 1, project: h.project, base: h.task } });   // review on any task: a one-agent task is redone by that agent, not by a chain (a chain needs two)
    return runChain({ agents: h.agents, task: h.task, assign: h.assign, note, revisionOf: chainId, revision: h.revision + 1, project: h.project });
  }
  send({ type: "error", message: "Decision must be approve or send_back" });
}

// v1.27 a gate inside an environment workflow (21 Dec 2026: UNMADE Spend Gate G3 removed; U6 route choice and U9 generation Go remain)
function decideGate(chainId, h, decision, note) {
  if (decision === "send_back") {
    if (!note || !String(note).trim()) return send({ type: "error", message: "Send back needs a note" });
    if (h.revision >= 3) return send({ type: "error", message: "Three revisions already; approve, or start a new chain" });
  }
  const unmade = String(h.env || "").toUpperCase() === "UNMADE";
  if (decision === "approve" && unmade && h.gateStep === HF_GEN_STEP) return hfGoRun(chainId, h);
  if (decision === "send_back" && unmade && h.gateStep === HF_GEN_STEP && GEN_RUNNING.has(chainId)) return send({ type: "error", chainId, message: "Shots are being generated right now. Wait for them to finish, then send it back." });
  held.delete(chainId); saveHolds();
  const at = new Date().toISOString();
  if (decision === "approve") {
    writeFileSync(`receipts/APPROVAL-${chainId}-step${h.gateStep}.json`, JSON.stringify({ chain_id: chainId, decision: "approved", gate: h.gateTitle, step: h.gateStep, by: "Tarek", at, approved_receipt: h.lastReceipt, revision: h.revision }, null, 2));
    send({ type: "approved", chainId, receipt: h.lastReceipt, revision: h.revision, gate: true, atStep: h.gateStep, mailTo: [] });
    checkpoint(chainId, { kind: "working" });
    return runChain({ agents: h.agents, task: h.task, assign: h.assign, project: h.project, gates: h.gates, env: h.env, chainId, startAt: h.resumeAt, prior: h.prior, revision: h.revision, dir: h.dir });
  }
  writeFileSync(`receipts/SENTBACK-${chainId}-step${h.gateStep}-r${h.revision}.json`, JSON.stringify({ chain_id: chainId, decision: "sent back", gate: h.gateTitle, step: h.gateStep, by: "Tarek", at, returned_receipt: h.lastReceipt, revision: h.revision, note }, null, 2));
  send({ type: "sent_back", chainId, note, revision: h.revision + 1, gate: true, atStep: h.gateStep });
  checkpoint(chainId, { kind: "sent_back", note });
  return runChain({ agents: h.agents, task: h.task, assign: h.assign, project: h.project, gates: h.gates, env: h.env, chainId, startAt: h.gateStep - 1, prior: h.prior, revision: h.revision + 1, note, dir: h.dir });
}

// v1.26 when the brief belongs to an environment with its own workflow, Karsa plans along it
// 29 Nov 2026: the steps before a "continue from" stage, carried in. The last one holds the brief and the project's latest approved work
// (newest first, from the deliverables folders whose project matches the environment), so the next agent builds on it.
function workflowCarry({ env, project, task, codes, startAt }) {
  const want = String(project || env.name || "").toLowerCase(), found = [];
  try {
    const dirs = readdirSync(DELIVERABLES_ROOT).filter((d) => /^\d{4}-\d{2}-\d{2}-/.test(d))
      .map((d) => ({ d, t: (() => { try { return statSync(pathResolve(DELIVERABLES_ROOT, d, "checkpoint.json")).mtimeMs; } catch { return 0; } })() }))
      .filter((x) => x.t).sort((a, b) => b.t - a.t).slice(0, 80);
    for (const { d } of dirs) {
      let cp = null; try { cp = JSON.parse(readFileSync(pathResolve(DELIVERABLES_ROOT, d, "checkpoint.json"), "utf8")); } catch { continue; }
      if (String(cp.project || "").toLowerCase() !== want || !cp.gate || !/approv/.test(String(cp.gate.kind || ""))) continue;
      for (const f of readdirSync(pathResolve(DELIVERABLES_ROOT, d)).filter((f) => /^\d\d-.+\.txt$/.test(f) && !/Grandy/i.test(f)))
        found.push(`### ${d} / ${f}\n` + readFileSync(pathResolve(DELIVERABLES_ROOT, d, f), "utf8").slice(0, 6000));
      if (found.length >= 8) break;
    }
  } catch {}
  const names = codes.map((c) => (roster.agents.find((a) => a.code === c) || {}).name || c);
  const carry = `CARRIED OVER: steps 1 to ${startAt} of the ${env.name} workflow were done before this run and approved by Tarek. This run starts at step ${startAt + 1}.\n\nTHE BRIEF:\n${task}\n\n` +
    (found.length ? `THE APPROVED WORK SO FAR (newest first; build on it, do not redo it):\n\n${found.join("\n\n").slice(0, 36000)}` : `No approved ${env.name} work was found in the deliverables folders. Say so in your first line and work from the brief.`);
  return codes.slice(0, startAt).map((c, i) => ({ name: names[i], code: c, receipt: `CARRY-${i + 1}`, file: null,
    output: i === startAt - 1 ? carry : "Done before this run (carried over). The approved work is in the last carried-over step." }));
}
function envFor(project, task) {
  const hay = `${project || ""} ${String(task || "").slice(0, 400)}`.toLowerCase();
  return loadWorld().environments.find((e) => e.workflow && e.workflow.length && (hay.includes(String(e.name).toLowerCase()) || hay.includes(String(e.id).toLowerCase()))) || null;
}
function envWorkflowNote(project, task) {
  const env = envFor(project, task);
  if (!env) return "";
  const orch = env.orchestrator && roster.agents.find((a) => a.code === env.orchestrator);
  return (orch ? ` ${orch.name} (${orch.code}) orchestrates ${env.name} and owns its outputs: put ${orch.code} FIRST in your plan, to brief the team and set the look and the generation plan, and make every other step hand its work back to him. ${env.orchestratorNote || ""}` : "") +
    ` This brief belongs to the ${env.name} environment, which has its own workflow approved by Tarek. Follow its steps in this order and give each step to the agent it names (map each role to the closest agent on the team): ${env.workflow.map((s, i) => `${i + 1}. ${s.title}${s.agent ? ` (${s.agent})` : ""}${s.detail ? `: ${s.detail}` : ""}`).join("; ")}.`;
}
// 1 Dec 2026 (39: "why is Karsa not dispatching"): a stage, environment or UI fix ("remove the red sphere around UNMADE") is a build job, not a campaign.
// It never runs an environment's fixed campaign workflow (intake, research, routes, feasibility, decision sheet); Karsa plans it straight to Banna (3D, environments, code)
// and Wasla (screens, panels, widgets). Campaign words (client, campaign, treatment, storyboard, shoot, commercial, PPM) keep the workflow.
const STAGE_FIX_RX = /\b(ensure|make ?sure|mount(?:ed)?|exists?|env[a-z]*ronments?|pitch studio|upgrades?|remove|delete|hide|unhide|show|fix|bug|broken|glitch|overlap|move|resize|recolou?r|colou?r|sphere|mesh|hull|shell|widget|panel|button|chat|layout|camera|lighting|render|shader|stage|scene|merge|nav ?bar|dock|ui|ux)\b/i;
const CAMPAIGN_RX = /\b(campaign|client|treatment|storyboard|moodboard|shoot|commercial|ppm|brief intake|casting|script|tvc|film for)\b/i;
function isStageFix(task) { const t = String(task || ""); return STAGE_FIX_RX.test(t) && !CAMPAIGN_RX.test(t); }
async function runBrief(opts) {
  const id = `BRQ-${Date.now()}`; runningPut(id, { kind: "brief", task: opts.task, project: opts.project || null, client: opts.client || null, attempts: opts._attempt || 0 });
  try { return await runBriefInner({ ...opts, onChain: () => runningDrop(id) }); } finally { runningDrop(id); }
}
async function runBriefInner({ task, project = null, client = null, onChain = null }) {
  if (!task || !String(task).trim()) return send({ type: "error", message: "Empty task" });
  // 1 Dec 2026 (fix 5): "what is stopping Karsa?", "waiting on me?", "status" are answered by Hamza, never run as a chain, even inside an UNMADE project
  if (isStatusQuestion(task) || isSystemQuestion(task)) { const say = isSystemQuestion(task) && HAMZA && HAMZA.whyStopped ? HAMZA.whyStopped() + " " + (HAMZA.status ? HAMZA.status() : "") : (HAMZA && HAMZA.status ? HAMZA.status() : "I have no status to report yet."); console.log(`Brief answered as a status question, no chain: ${String(task).replace(/\s+/g, " ").slice(0, 120)}`);
    hamzaLine({ who: "hamza", text: say, id: `ST${Date.now().toString(36)}` }); return send({ type: "brief_answered", task: String(task).slice(0, 300), say }); }
  const karsa = roster.agents.find((a) => a.code === "KR");
  if (!karsa) return send({ type: "error", message: "No agent KR" });
  const briefId = `BR-${Date.now()}`;
  send({ type: "brief_start", briefId, task, project, client });
  // v1.27 a brief that belongs to an environment whose every step names an agent runs that workflow exactly: same steps,
  // same order, same gates, so the stations, the progress bar and the approvals always agree. No free planning.
  // 21 Nov 2026: a brief that itself names two or more worker agents (e.g. "Banna builds, Wasla does UI/UX, Rasma does the visual pass") is a multi-agent
  // build brief, not a campaign: Karsa plans it and dispatches it directly, instead of being pushed into the project's fixed campaign workflow.
  const named = roster.agents.filter((a) => !NO_PLAN.has(a.code) && new RegExp(`\\b${a.name}\\b`, "i").test(String(task))).length, stageFix = isStageFix(task), direct = named >= 2 || stageFix;
  { const env = direct ? null : envFor(project, task), wf = env && env.workflow;
    if (wf && wf.length >= 2 && wf.length <= 30 && wf.every((s) => s.code && roster.agents.some((a) => a.code === s.code))) {
      const isUnm = String(env.name).toUpperCase() === "UNMADE";
      const isSpendGateStep = (s, i) => isUnm && (i === HF_GATE_STEP - 1 || /\bspend\s*gate\b|\bG3\b/i.test(String(s.title || "")));
      const codes = wf.map((s) => s.code),
        assign = wf.map((s, i) => isSpendGateStep(s, i) ? "U8 Production lock: verify production package completeness and hand off to U9 generation (Spend Gate G3 removed; no pricing in UNMADE)." : `${s.title}: ${s.detail || ""}`.trim()),
        gates = wf.map((s, i) => (s.gate === "approval" && !isSpendGateStep(s, i)) ? i : -1).filter((i) => i >= 0);
      // 1 Dec 2026 (fix 4): UNMADE holds the run after U9 Generation's first draft, so assembly never starts before 39's Go and the rest of the shots
      { const gi = isUnm ? wf.findIndex((s) => s.code === "EG" && /^U9\b[^\n]*generation/i.test(String(s.title || ""))) : -1;
        if (gi === HF_GEN_STEP - 1 && !gates.includes(gi)) gates.push(gi); gates.sort((a, b) => a - b); }
      send({ type: "brief_plan", briefId, agents: codes, assign, env: env.name, fixed: true });
      // 29 Nov 2026: a brief that says "continue from U7" (or "from step 9") runs the same workflow from that stage with approved work carried in.
      // Step numbers stay absolute so U6, U9 Go, and U11 delivery gates keep their exact indices.
      const fm = String(task).match(/\b(?:continue|resume|start|pick up|carry on|go on)\b[^\n]{0,60}?\bfrom\s+(?:stage\s+|step\s+)?(U\d{1,2}|\d{1,2})\b/i);
      let startAt = 0;
      if (fm) { const tok = fm[1].toUpperCase(); startAt = tok.startsWith("U") ? wf.findIndex((s) => new RegExp(`^${tok}\\b`).test(String(s.title || ""))) : Number(tok) - 1; if (!(startAt > 0 && startAt < wf.length)) startAt = 0; }
      const prior = startAt > 0 ? workflowCarry({ env, project: project || env.name, task, codes, startAt }) : null;
      if (startAt > 0) send({ type: "brief_plan", briefId, agents: codes, assign, env: env.name, fixed: true, fromStep: startAt + 1 });
      onChain?.(); return runChain({ agents: codes, task, assign, project: project || env.name, gates, env: env.name, ...(startAt > 0 ? { startAt, prior } : {}) });
    } }
  const menu = roster.agents.filter((a) => !NO_PLAN.has(a.code)).map((a) => `${a.code} (${a.name}): ${a.role}`).join("\n");
  const planPrompt = `Tarek's brief:\n${task}\n\nPlan the work under your contract. Choose 1 to 5 agents from this list, in the order they should work, each with the exact assignment for that agent:\n${menu}\n\n` + "Questions about the house itself (why Karsa stopped, what is stopping X, who is responsible for Y) are never planned to Bolbol: Hamza or Zebda answer them; Bolbol only does outside research. " + (stageFix ? "This is a STAGE FIX, not a campaign: send it to Banna (BN) for 3D, environments and code, and add Wasla (WS) only if screens, panels or widgets change. Do not add research, creative routes, feasibility or a decision sheet. Maximum two agents.\n\n" : "") + `There is no audit step on the main stage: do not plan one. Driver is not used.` +
    (isProduction(task) ? "" : ` This is IDEAS stage work: do not tell agents to hold for a logo, identity, approved copy or a price list; those are open items, not stops. Put the research agent first and the creative agents after it.`) +
    (direct ? "" : envWorkflowNote(project, task)) +
    (KARSA_DISPATCH_ON ? ` Then call the dispatch tool ${KARSA_TOOL_NAME} once with these same jobs so the agents start at once.` : "") +
    ` ${PLAN_MARK}, one line per agent, nothing else.`;
  const dState = { task, project, briefId, started: null };
  const rec = await runTask({ agentCode: "KR", task: planPrompt, receiver: "Hamza", chainId: briefId, step: 0, dispatchState: dState });
  if (!rec) return send({ type: "brief_stopped", briefId, reason: "Karsa could not plan; nothing was run" });
  if (dState.started) return { briefId, dispatched: dState.started.agents };   // Karsa already started the chain with his dispatch tool; do not start a second one
  const seen = new Set(); const codes = []; const assign = [];
  for (const line of rec.output.split("\n")) {
    const m = line.trim().match(/^([A-Z]{2})\s*[:\-]\s*(.+)$/);
    if (!m || seen.has(m[1]) || NO_PLAN.has(m[1]) || !roster.agents.some((a) => a.code === m[1])) continue;
    seen.add(m[1]); codes.push(m[1]); assign.push(m[2].trim());
    if (codes.length === 5) break;
  }
  if (!codes.length) return send({ type: "brief_stopped", briefId, reason: "Karsa's plan had no valid agent lines; nothing was run" });
  codes.push("GD");
  assign.push("Audit the chain's work against what done looks like and the locked elements. Pass it or send it back with a written note.");
  { const ch = applyAudit({ agents: codes, assign, project, task }); if (!ch.audit) { codes.length = 0; codes.push(...ch.agents); assign.length = 0; assign.push(...ch.assign); appendHamzaLog(`No audit step on this brief: ${ch.why}.`); } }
  send({ type: "brief_plan", briefId, agents: codes, assign });
  onChain?.(); return runChain({ agents: codes, task, assign, project });
}

async function runRollCall() {
  const rollId = `ROLL-${Date.now()}`;
  const task = "Roll call. In two sentences: say your role, and say what you need from Tarek before you can start your first job. Do no work.";
  send({ type: "rollcall_start", rollId, count: roster.agents.length });
  const queue = [...roster.agents];
  const worker = async () => { for (let a; (a = queue.shift()); ) await runTask({ agentCode: a.code, task, receiver: "Tarek", chainId: rollId, step: null }); };
  await Promise.all(Array.from({ length: 6 }, worker));
  send({ type: "rollcall_done", rollId });
}

// Hamza's call, relayed from the stage to every open screen (the stage widget and the stand-alone Hamza Live page).
// Finished lines are also kept on this Mac: deliverables/_sessions/<date>-hamza-transcript.txt
// v1.5 Tarek, 21 Nov 2026: "I always refresh and come back where I stopped." The last 24 hours of Hamza's conversation are kept
// here (deliverables/_sessions/hamza-history.json) and sent to every screen that connects, so a refresh never empties the widget.
// Every line has an id: a screen never draws the same id twice. Lines older than 24 hours drop off by themselves.
const HZHIST_FILE = pathResolve(DELIVERABLES_ROOT, "_sessions", "hamza-history.json");
const HZHIST_MS = 24 * 3600 * 1000;
let HZHIST = [];
try { HZHIST = JSON.parse(readFileSync(HZHIST_FILE, "utf8")); if (!Array.isArray(HZHIST)) HZHIST = []; } catch { HZHIST = []; }
function hzHistPrune() { const cut = Date.now() - HZHIST_MS; HZHIST = HZHIST.filter((l) => l && l.id && Date.parse(l.at) > cut).slice(-400); }
let hzHistTimer = null;
function hzHistSave() { clearTimeout(hzHistTimer); hzHistTimer = setTimeout(() => { try { mkdirSync(pathResolve(DELIVERABLES_ROOT, "_sessions"), { recursive: true }); writeFileSync(HZHIST_FILE, JSON.stringify(HZHIST)); } catch {} }, 400); }
function hamzaLine(msg) {
  const who = msg.who === "hamza" ? "hamza" : msg.who === "you" ? "you" : msg.who === "call" ? "call" : null;
  const text = String(msg.text || "").replace(/\s+/g, " ").trim().slice(0, 2000);
  if (!who || !text) return;
  const final = msg.final !== false;
  const id = String(msg.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || `S${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const atMs = Date.parse(msg.at || ""), at = Number.isFinite(atMs) && Math.abs(Date.now() - atMs) < HZHIST_MS ? new Date(atMs).toISOString() : new Date().toISOString();
  const voice = msg.voice === true;
  send({ type: "hamza_line", who, text, final, id, at, voice });
  if (!final) return;
  if (HZHIST.some((l) => l.id === id)) return;   // the same line relayed twice is kept once
  HZHIST.push({ id, who, text, at, voice }); hzHistPrune(); hzHistSave();
  try {
    const dir = pathResolve(DELIVERABLES_ROOT, "_sessions"); mkdirSync(dir, { recursive: true });
    const now = new Date(), stamp = now.toISOString().slice(0, 10);
    appendFileSync(pathResolve(dir, `${stamp}-hamza-transcript.txt`), `${now.toTimeString().slice(0, 8)}  ${who === "hamza" ? "HAMZA" : who === "you" ? "TAREK" : "CALL "}  ${text}\n`);
  } catch {}
}

// ---- PRD intake: Tarek attaches a PRD on the stage, Hamza asks his questions, then hands it to Karsa ----
const INTAKE_MAX_TEXT = 200000, INTAKE_MAX_FILE = 15 * 1024 * 1024;
let INTAKE = null; // { id, name, dir, text, chars, pages, at, handed }
const intakeInfo = (i) => i && { id: i.id, name: i.name, chars: i.chars, pages: i.pages, handed: !!i.handed, at: i.at,
  preview: i.text.replace(/\s+/g, " ").trim().slice(0, 240) };
function intakePrd(msg) {
  const name = String(msg.name || "PRD").replace(/[\/\\\0]/g, "_").slice(0, 120);
  const text = String(msg.text || "").replace(/\r\n?/g, "\n").slice(0, INTAKE_MAX_TEXT);
  if (text.replace(/\s/g, "").length < 40) return send({ type: "intake_failed", name, message: "No readable text came out of that file. If it is a scanned PDF, export it with text, or attach a .docx, .md or .txt." });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16);
  const slugName = name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "prd";
  const dir = pathResolve(DELIVERABLES_ROOT, "_intake", `${stamp}-${slugName}`);
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(pathResolve(dir, "PRD.txt"), text);
    if (msg.data && typeof msg.data === "string") { const buf = Buffer.from(msg.data, "base64"); if (buf.length && buf.length <= INTAKE_MAX_FILE) writeFileSync(pathResolve(dir, "original" + (pathExt(name).toLowerCase().replace(/[^.a-z0-9]/g, "") || ".bin")), buf); }
    writeFileSync(pathResolve(dir, "intake.json"), JSON.stringify({ name, attached: new Date().toISOString(), chars: text.length, pages: msg.pages || null, status: "with Hamza, questions first" }, null, 2));
  } catch (e) { return send({ type: "intake_failed", name, message: "Could not save it on the Mac: " + String(e.message || e).slice(0, 120) }); }
  INTAKE = { id: `PRD-${Date.now().toString(36).toUpperCase()}`, name, dir, text, chars: text.length, pages: Number(msg.pages) || null, at: new Date().toISOString(), handed: false };
  send({ type: "intake", intake: intakeInfo(INTAKE) });
}
const intakeApi = {
  current: () => INTAKE,
  info: () => intakeInfo(INTAKE),
  handed: (chainNote) => { if (!INTAKE) return; INTAKE.handed = true;
    try { const f = pathResolve(INTAKE.dir, "intake.json"); const j = JSON.parse(readFileSync(f, "utf8")); j.status = "handed to Karsa"; j.handed = new Date().toISOString(); j.note = chainNote || null; writeFileSync(f, JSON.stringify(j, null, 2)); } catch {}
    send({ type: "intake", intake: intakeInfo(INTAKE) }); },
  clear: () => { INTAKE = null; send({ type: "intake", intake: null }); },
};

// v1.23 edits Tarek makes on the stage panels (add a task, drag it to a column, set a date)
function regFromStage(msg) {
  let r; try { r = msg.op === "date" ? REG.dateOp(msg.args || {}) : REG.update(msg.args || {}); } catch (e) { r = { error: String(e.message || e) }; }
  send({ type: "reg_result", id: String(msg.id || "").slice(0, 40), result: r });
}
// v1.23 typed messages and attachments Tarek sends Hamza from the stage: kept for Hamza (tool inbox) and shown on every screen
const INBOX = [];
function hamzaText(msg) {
  const text = String(msg.text || "").slice(0, 40000).trim(), att = msg.attachment && typeof msg.attachment === "object" ? msg.attachment : null;
  if (!text && !att) return;
  let saved = null;
  if (att && att.name) {
    try { const dir = pathResolve(DELIVERABLES_ROOT, "_inbox"); mkdirSync(dir, { recursive: true });
      const nm = `${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}-${String(att.name).replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80)}`;
      if (att.data) { const buf = Buffer.from(String(att.data), "base64"); if (buf.length <= 15 * 1024 * 1024) { writeFileSync(pathResolve(dir, nm), buf); saved = "_inbox/" + nm; } }
      if (att.text) writeFileSync(pathResolve(dir, nm + ".txt"), String(att.text).slice(0, 200000));
    } catch {} }
  const item = { id: `IN-${Date.now().toString(36)}`, at: new Date().toISOString(), text, link: (text.match(/https?:\/\/\S+/) || [])[0] || null,
    attachment: att ? { name: String(att.name || "").slice(0, 120), type: String(att.type || "").slice(0, 60), file: saved, text: att.text ? String(att.text).slice(0, 12000) : null } : null };
  INBOX.unshift(item); INBOX.length = Math.min(INBOX.length, 30);
  send({ type: "hamza_inbox", item: { ...item, attachment: item.attachment && { ...item.attachment, text: item.attachment.text ? item.attachment.text.slice(0, 300) : null } } });
}
function hamzaMaster() { let t = null; try { t = readFileSync(pathResolve("contracts/21-Hamza.txt"), "utf8"); } catch {}
  return { code: "HM", name: "Hamza", role: "Master agent: frames 39's intent, hands Karsa the job, reports back", tier: "master", contract: !!t, tools: false, ...contractSummary(t) }; }
const WS_WRITE = new Set(["decision", "brief", "task", "chain", "gen_go", "answer", "reg", "intake_prd", "intake_clear", "talent_report", "whatsapp_allow", "whatsapp_allow_guest", "refs_scout"]);
function onConnection(socket, req) {
  if (req && req.cerebroReadonly) {   // 2 Dec 2026 (run 3, step 3): a guest-route socket reads nothing and commands nothing
    socket.__ro = true;
    try { socket.send(JSON.stringify({ at: new Date().toISOString(), type: "scope", scope: "guest", readonly: true, route: req.cerebroReadonly })); } catch {}
    socket.on("message", (data) => { let t = "?"; try { t = String(JSON.parse(data.toString()).type || "?").slice(0, 40); } catch {}
      accessLog(req, `ws command REFUSED (read-only ${String(req.cerebroReadonly).slice(0, 24)} socket): ${t} | ua ${String(req.headers["user-agent"] || "-").replace(/\s+/g, " ").slice(0, 70)}`);
      try { socket.send(JSON.stringify({ at: new Date().toISOString(), type: "error", message: "Read-only session: commands are not allowed here.", refused: t })); } catch {} });
    return;
  }
  socket.__req = req;
  socket.send(JSON.stringify({ type: "hello", stub: STUB, master: hamzaMaster(),   // 27 Nov 2026: Hamza, the master agent above Karsa (contracts/21-Hamza.txt); kept out of the roster so the 20-agent count stays locked
    agents: roster.agents.filter((a) => a.code !== "MZ" || !noGateOpen()).map((a) => ({ code: a.code, name: a.name, role: a.role, contract: !!loadContract(a), tools: !!a.tools?.length, ...contractSummary(loadContract(a)) })) }));
  socket.send(JSON.stringify({ at: new Date().toISOString(), ...statsEvent() }));
  socket.send(JSON.stringify({ at: new Date().toISOString(), ...overviewEvent() }));
  socket.send(JSON.stringify({ at: new Date().toISOString(), type: "world", world: loadWorld() }));
  // v1.5 a refreshed screen catches up: the last 24 hours of Hamza's conversation, then every agent still mid-task (with its real start time)
  try { hzHistPrune(); socket.send(JSON.stringify({ at: new Date().toISOString(), type: "hamza_history", lines: HZHIST })); } catch {}
  try { for (const r of RUNNING.values()) { socket.send(JSON.stringify({ at: new Date().toISOString(), type: "start", replay: true, ...r }));
    if (r.peek) socket.send(JSON.stringify({ at: new Date().toISOString(), type: "working", replay: true, agent: r.agent, code: r.code, peek: r.peek })); } } catch {}
  if (INTAKE) socket.send(JSON.stringify({ at: new Date().toISOString(), type: "intake", intake: intakeInfo(INTAKE) }));
  socket.on("message", (data) => {
    let msg;
    try { msg = JSON.parse(data.toString()); }
    catch { return send({ type: "error", message: "Bad message" }); }
    if (msg && WS_WRITE.has(msg.type) && socket.__req) accessLog(socket.__req, `ws command ${msg.type}${msg.decision ? " " + String(msg.decision).slice(0, 12) : ""} (owner ${isLocal(socket.__req) ? "local" : "token"}) | ua ${String(socket.__req.headers["user-agent"] || "-").replace(/\s+/g, " ").slice(0, 70)}`);
    if (RTHUB.onMessage(socket, msg)) return;   // runtime control channel (rt.*)
    if (msg.type === "talent_report") return queueTalentReportMail(msg);   // 21 Dec 2026 (Rule 14): routed through Hamza read-back + Tarek approval
    if (msg.type === "gen_go") return hfGoMsg(msg);
    if (msg.type === "hamza_line") return hamzaLine(msg);
    if (msg.type === "reg") return regFromStage(msg);
    if (msg.type === "stage_state") { let snap = null; try { if (msg.snap && typeof msg.snap === "object" && JSON.stringify(msg.snap).length < 60000) snap = msg.snap; } catch {}   // v1.5 the 3D snapshot (44-stage-telemetry.js)
      STAGE_STATE = { at: new Date().toISOString(), panels: Array.isArray(msg.panels) ? msg.panels.slice(0, 30) : [], selected: msg.selected || {}, snap }; return; }
    if (msg.type === "cam_log") {   // 29 Nov 2026: the stage's camera report (17-hands.js), one line per event, for the iPad camera fix
      try { mkdirSync("runs", { recursive: true }); const f = "runs/camlog.txt", line = `${new Date().toISOString()} ${JSON.stringify(msg).slice(0, 3000)}\n`;
        try { if (statSync(f).size > 2e6) writeFileSync(f, readFileSync(f, "utf8").slice(-1e6)); } catch {}
        appendFileSync(f, line); } catch {}
      return; }
    if (msg.type === "hamza_text") return hamzaText(msg);
    if (msg.type === "hamza_conv") return CH.markStage(String(msg.id || ""));
    if (msg.type === "whatsapp_allow") { CH.allow(String(msg.number || "")); return; }
    if (msg.type === "whatsapp_allow_guest") { CH.allowGuest(String(msg.number || "")); return; }
    if (msg.type === "intake_prd") return intakePrd(msg);
    if (msg.type === "intake_clear") return intakeApi.clear();
    if (msg.type === "refs_scout") return SCOUT.scout(msg);
    if (msg.type === "refs_lock") return SCOUT.lock(msg);
    if (msg.type === "refs_build") return SCOUT.build(msg);
    if (msg.type === "refs_decision") return;
    if (msg.type === "chain") runChain(msg);
    else if (msg.type === "brief") runBrief(msg);
    else if (msg.type === "rollcall") runRollCall();
    else if (msg.type === "decision") decide(msg);
    else if (msg.type === "answer") answerQuestion(msg);
    else runTask(msg);
  });
}
SCOUT = makeScout({ query, send, STUB, runTask, intake: intakeApi, deliverablesRoot: DELIVERABLES_ROOT });
HAMZA = makeHamza({ onEnvironmentLive: (env, plan) => {   // v1.26 an approved environment gets built at once by Banna, live on Tarek's stage
    if (!roster.agents.some((a) => a.code === "BN")) return;
    // 2 Dec 2026 (Batch C 4, 39): no build until Rasma has supplied material and look references for this environment. The gate is a file, vendor/env/<id>.references.json,
    // written by Rasma: {"by":"RS","items":[{"surface":"floor","name":"...","url_or_file":"..."}, ...]} with at least 3 surfaces. Without it Banna does not start and the stage is told why.
    { const rid = String(env.id || "").replace(/[^a-z0-9-]/gi, ""); let refs = null; try { refs = JSON.parse(readFileSync(pathResolve("vendor/env", rid + ".references.json"), "utf8")); } catch {}
      const items = refs && Array.isArray(refs.items) ? refs.items.filter((x) => x && x.surface && (x.url_or_file || x.url || x.file)) : [];
      if (items.length < 3) { const msg = `${env.name} is not built yet: Rasma has not supplied material references (need at least 3 surfaces, saved as vendor/env/${rid}.references.json). Next steps are blocked until she does.`;
        try { appendHamzaLog(`BLOCKED, no build: ${msg}`); } catch {} send({ type: "chain_stopped", chainId: `ENV-${rid}`, atStep: 0, reason: "no_references", message: msg, missing: "Rasma's material and look references for this environment.", blocked_next: true, blocked_steps: "Banna's build of the world.", next: "Ask Rasma for the references, then approve the build again." }); return; } }
    const task = `Build the world for the new environment "${env.name}" (id ${env.id}), approved by Tarek just now.\nWhat it is for: ${env.purpose || "(not given)"}${plan ? `\nAgreed plan: ${plan}` : ""}\n\n` +
      `Write vendor/env/${env.id}.js (the scene) and vendor/env/${env.id}.workflow.json (its workflow steps, each with the agent who does it), following BUILDING AN ENVIRONMENT. ` +
      `It does not have to be a sphere: choose the world that fits the purpose (a room, a floor, a line, a pad, a city block, a timeline). Start from vendor/env/_templates/room.js if it fits. ` +
      `MATERIALS AND LOOK (39, 2 Dec 2026): every surface takes its own material from vendor/env/materials.library.json through HZ_MATERIALS (one material per surface, never a shared default), built from Rasma\'s references in vendor/env/${env.id}.references.json. A real lighting rig (key, fill, rim, HDR environment), no glare blowouts, no blocky placeholder shapes, and it must look clearly different from The Cistern (cistern-hall). ` +
      `REAL, CINEMATIC, REGARDLESS OF THE HOUSE COLOURS (39, 2 Dec 2026): build it like a real place shot on film. Real-world materials with real colours and CC0 PBR texture maps (albedo, normal, roughness, metalness, AO; ambientCG or Poly Haven, 1K, saved under vendor/env/${env.id}-tex/), never tinted to obsidian, cobalt or ice-cyan; those colours are for the interface only. Physically based light: ACES filmic tone mapping, a CC0 HDRI for reflections only, real colour temperatures (tungsten 3200 K, daylight 5600 K), soft shadows, contact shadows, practical lights in frame. In ${env.id}.settings.json set the grade row with cinema:true (film grade: contrast up to 1.3, grain about 0.04, vignette) so the stage keeps it. Budget: 30 fps or more on the Intel Mac; drop depth of field, then volumetrics, before anything else. ` +
      `Use a NASA model or the shared libraries where they help. If the workflow is not clear from the purpose, write your best version and mark each guessed step "(proposed)" so Tarek can change it.`;
    // 2 Dec 2026, 12:40 (39: "make sure Mizan is involved in the SOPs of any new environment, now"): Banna builds, then Mizan checks the blueprint of the
    // new world (SOP, RACI, business model, what the world is for) against contracts/20-Mizan.txt section A and reports the fixes to Hamza. A report, never a hold.
    const envChain = `ENV-${env.id}-${Date.now()}`;
    const mzTask = `Blueprint check for the new environment "${env.name}" (id ${env.id}), just built by Banna. Purpose: ${env.purpose || "(not given)"}${plan ? `\nAgreed plan: ${plan}` : ""}\n` +
      `Read vendor/env/${env.id}.workflow.json and the world entry in world.json. Apply your contract, UPGRADE 2 DEC section A (SOPs, RACI, business model, environment nature) and section D (no break in the automation). ` +
      `For each step: input, output, owner, exit gate; exactly one Accountable and at least one Responsible; no self-approval; 39 Accountable for spend, publishing and outside sends. ` +
      `Return: PASS or the failed rules, the corrected step list with RACI (one line per step), the best crew assignment, and what the world must show on the stage. Mark anything you could not compute "not computed". Do not edit files and do not stop the build.`;
    if (roster.agents.some((a) => a.code === "MZ")) runTask({ agentCode: "BN", task, receiver: "Mizan", chainId: envChain, step: 1 }).catch(() => null)
      .then(() => runTask({ agentCode: "MZ", task: mzTask, receiver: "Hamza", chainId: envChain, step: 2 })).catch(() => {});
    else runTask({ agentCode: "BN", task, receiver: "Hamza", chainId: envChain, step: 1 }).catch(() => {});
  }, scout: SCOUT, roster, runTask, runBrief, runRollCall, runChain, decide, held, send, STUB, contractDir: CONTRACT_DIR, recipientsFromBrief, deliverablesRoot: DELIVERABLES_ROOT, intake: intakeApi,
  register: REG, gcal: GCAL, channels: CH, stageState: () => STAGE_STATE,
  // v1.5 Hamza's stage_state asks every open screen for a fresh report and waits up to 1.5 s for it, so the answer is never stale or empty
  requestStageState: () => new Promise((res) => { const before = STAGE_STATE.at, t0 = Date.now(); send({ type: "stage_state_request" });
    const iv = setInterval(() => { if (STAGE_STATE.at !== before || Date.now() - t0 > 1500) { clearInterval(iv); res(STAGE_STATE); } }, 100); }), inbox: INBOX, stats: () => computeStats("receipts", roster, { includeStub: STUB }), contractSummary: (a) => contractSummary(loadContract(a)),
  logHamza: appendHamzaLog,
  readMemoryFile: readMemory });   // v1.3 every instruction/question Hamza relays gets a permanent record Karsa/Wasla/Banna/Bolbol can read in full
  // v1.4 Tarek, 21 Nov 2026: "keep all agents' records clear and visible since day one" -- lets hamza.mjs's crew() read an agent's full permanent memory file on request, for the Crew card's full-history view
console.log(HAMZA.enabled ? `Hamza: ready (${HAMZA.tools.length} tools at /hamza/<tool>).` : "Hamza: off (no .cerebro-hamza-key).");
console.log(GCAL.state().linked ? "Google Calendar: linked (Hamza calendar)." : "Google Calendar: not linked (npm run gcal-setup).");
console.log(CH.guests().length ? `WhatsApp guests (explainer only): ${CH.guests().length}.` : "WhatsApp guests: none (npm run whatsapp-guest).");
console.log(CH.owners().length ? `WhatsApp: ${CH.owners().length} number(s) allowed.` : "WhatsApp: no number allowed yet (npm run whatsapp-owner, or press Allow on the stage).");
console.log(existsSync(VOICE_KEY_FILE) || process.env.ELEVENLABS_API_KEY ? "Hamza voice on the stage: ready." : "Hamza voice on the stage: off (run npm run voice-key).");
wss.on("connection", onConnection);
if (wssOnline) wssOnline.on("connection", onConnection);

// v1.6 resume whatever a restart cut off (see RESTART-PROOF WORK). Off in test mode unless CEREBRO_RESUME=1.
function resumeRunning() {
  const all = runningRead(), ids = Object.keys(all); if (!ids.length) return;
  runningWrite({});   // each resumed run writes itself back
  for (const id of ids) {
    const e = all[id] || {}, attempt = (e.attempts || 0) + 1;
    if (attempt > 2) { appendHamzaLog(`Gave up resuming ${id} after two restarts: ${String(e.task || "").slice(0, 200)}`); send({ type: "error", message: `Gave up resuming ${id} after two restarts. Send it again.` }); continue; }
    const what = String(e.task || "").replace(/\s+/g, " ").slice(0, 160);
    if (e.kind === "brief") { appendHamzaLog(`The brain restarted while Karsa was planning. Planning again: ${what}`); runBrief({ task: e.task, project: e.project, client: e.client, _attempt: attempt }).catch((err) => console.error(err)); continue; }
    if (e.kind !== "chain" || !Array.isArray(e.agents)) continue;
    const fresh = !e.startAt && !(e.prior || []).length && !e.resumed;
    const next = e.agents[e.startAt || 0], who = (roster.agents.find((a) => a.code === next) || {}).name || next;
    appendHamzaLog(`The brain restarted mid-work. ${fresh ? "Starting" : "Resuming"} ${id} at step ${(e.startAt || 0) + 1} (${who}): ${what}`);
    send({ type: "working", agent: who, code: next, peek: `Picked up again after a brain restart: step ${(e.startAt || 0) + 1}` });
    const base = { agents: e.agents, task: e.task, note: e.note, revisionOf: e.revisionOf, revision: e.revision || 0, assign: e.assign, project: e.project, gates: e.gates, env: e.env, _attempt: attempt };
    (fresh ? runChain({ ...base, freshId: id }) : runChain({ ...base, chainId: id, startAt: e.startAt || 0, prior: e.prior || [], dir: e.dir || null })).catch((err) => console.error(err));
  }
}
if (!STUB || process.env.CEREBRO_RESUME === "1") setTimeout(() => { try { resumeRunning(); } catch (err) { console.error(err); } }, 6000);
// 30 Nov 2026 (39): Mizan's first pass. A minute after start, Hamza pulls Tarek's conversations with Hamza (only his own) into
// mizan/corpus/hamza-conversations. Resumable and read-only; it skips what it already has. Not in stub mode.
if (!STUB) setTimeout(() => { try { const c = spawnProc(process.execPath, ["scripts/mizan-hamza-convs.mjs", "1200"], { stdio: ["ignore", "pipe", "pipe"] });
  let out = ""; c.stdout.on("data", (d) => { out += d; }); c.on("close", () => { try { appendFileSync("runs/mizan-read.log", new Date().toISOString() + " " + out.trim().slice(-300) + "\n"); } catch {} }); } catch {} }, 60000);
server.listen(PORT, HOST, () => {
  console.log(`Hamza brain listening on ws://localhost:${PORT}${STUB ? " (STUB mode)" : ""}  /  open the stage at http://localhost:${PORT}  /  portfolio: ${PORTFOLIO || "folder in portfolio.txt not found"}`);
  if (SHARE) {
    const ips = Object.values(os.networkInterfaces()).flat().filter((n) => n && n.family === "IPv4" && !n.internal).map((n) => n.address);
    console.log(`\nSHARING IS ON for devices on this network.\n  On the iPad open:  ${ips.map((ip) => `http://${ip}:${PORT}`).join("   or   ") || "(no network address found)"}\n  Access code:  ${CODE}\n  Keep this Mac awake and this window open. Press Control and C to stop sharing.\n`);
    if (process.platform === "darwin") { try { spawnProc("caffeinate", ["-i", "-w", String(process.pid)], { stdio: "ignore", detached: true }).unref(); console.log("  The Mac is being kept awake while the brain runs."); } catch {} }
  } else if (!ONLINE) console.log("Only this Mac can connect. To use an iPad on the same Wi-Fi, stop the brain and run:  npm run share");
});
if (ONLINE) onlineServer.listen(ONLINE_PORT, "127.0.0.1", () => {
  console.log(`\nONLINE DOOR IS OPEN on 127.0.0.1:${ONLINE_PORT}, for the HTTPS tunnel only.\n` +
    `  Your Hamza key is in ${KEY_FILE} (it ends ${KEY.slice(-4)}). Open your owner link file on this Mac, or paste the key in the key box.\n` +
    `  Route your HTTPS tunnel / reverse proxy (https://hamza.nojara.com) to 127.0.0.1:${ONLINE_PORT}\n` +
    `  Then open https://hamza.nojara.com (or the Hamza page on nojara.com) and type the key.\n` +
    `  Keep this Mac awake and this window open. Control and C closes both doors.\n`);
  if (process.platform === "darwin") { try { spawnProc("caffeinate", ["-i", "-w", String(process.pid)], { stdio: "ignore", detached: true }).unref(); console.log("  The Mac is being kept awake while the brain runs."); } catch {} }
});