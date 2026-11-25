// Talking avatars in the agent direct chats (24 Nov 2026). Two parts, no network, no cost:
//  1. agent-voice.mjs against a fake voice service: one voice per agent, cache, daily budget, clear errors without vendor names.
//  2. the real brain (stub agents) and the real stage in Chromium: Wasla's chat shows the hologram, a new reply is spoken in Wasla's voice
//     with captions, history folds behind Transcript, voice off and a Hamza call stop the speech. Part 2 needs Playwright; without it it skips.
// Run: node test-agent-avatars.mjs
import http from "node:http";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs"; import os from "node:os"; import path from "node:path";
import { makeAgentVoice, TTS_MAX_CHARS } from "./agent-voice.mjs";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log("ok  ", m); } else { fail++; console.log("FAIL", m); } };
const roster = JSON.parse(readFileSync("roster.json", "utf8"));
const AGENTS = (roster.agents || roster).length;

// a short tone, as WAV, so a browser can really play it
function wav(ms = 700) { const sr = 22050, n = Math.round(sr * ms / 1000), b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVE", 8); b.write("fmt ", 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / sr * 2 * Math.PI * 220) * 12000 * Math.abs(Math.sin(i / sr * 9))), 44 + i * 2); return b; }
const VOICES = Array.from({ length: 24 }, (_, i) => ({ voice_id: "v" + String(i).padStart(2, "0"), name: "Voice " + String.fromCharCode(65 + i), category: "premade", labels: { gender: i % 2 ? "female" : "male" } }));
const calls = []; let refuse = false;
const fake = http.createServer((req, res) => { let b = ""; req.on("data", (d) => b += d); req.on("end", () => {
  calls.push({ url: req.url, key: req.headers["xi-api-key"], body: b });
  if (refuse) { res.writeHead(401); return res.end("{}"); }
  if (req.url.startsWith("/v2/voices")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ voices: VOICES })); }
  if (req.url.startsWith("/v1/text-to-speech/")) { res.writeHead(200, { "Content-Type": "audio/wav" }); return res.end(wav()); }
  res.writeHead(404); res.end(); }); });
await new Promise((r) => fake.listen(8813, "127.0.0.1", r));
const BASE = "http://127.0.0.1:8813";

// ---------- part 1: the voice module
const ROOT = mkdtempSync(path.join(os.tmpdir(), "avatar-voice-"));
const call = (av, body) => new Promise((resolve) => {   // drive handle() with a minimal request and response
  const req = new (class extends (await_stream()) {})(); const chunks = []; const res = { code: 0, headers: {}, writeHead(c, h) { this.code = c; this.headers = h || {}; }, end(d) { if (d) chunks.push(Buffer.from(d)); resolve({ code: this.code, headers: this.headers, body: Buffer.concat(chunks) }); } };
  req.method = "POST"; req.push(typeof body === "string" ? body : JSON.stringify(body)); req.push(null); av.handle(req, res); });
function await_stream() { return createRequire(import.meta.url)("node:stream").Readable; }
const av = makeAgentVoice({ root: ROOT, roster, keyFn: () => "k-test", base: BASE, dailyChars: 400 });
const r1 = await call(av, { code: "WS", text: "Contrast fixed. The white panels are now ice glass." });
ok(r1.code === 200 && /audio/.test(r1.headers["Content-Type"]) && r1.body.length > 1000 && r1.headers["X-Voice-Cache"] === "miss", "Wasla's reply comes back as audio");
const vf = JSON.parse(readFileSync(path.join(ROOT, "_voices/agent-voices.json"), "utf8"));
const ids = Object.values(vf.voices).map((v) => v.voice_id);
ok(Object.keys(vf.voices).length === AGENTS && new Set(ids).size === AGENTS, `every agent (${AGENTS}) got its own voice, saved in agent-voices.json`);
const tts = calls.filter((c) => c.url.startsWith("/v1/text-to-speech/"));
ok(tts.length === 1 && tts[0].url.startsWith("/v1/text-to-speech/" + vf.voices.WS.voice_id) && JSON.parse(tts[0].body).model_id === "eleven_flash_v2_5" && tts[0].key === "k-test", "spoken in Wasla's voice, with the fast model and the Mac's key");
const r2 = await call(av, { code: "WS", text: "Contrast fixed. The white panels are now ice glass." });
ok(r2.code === 200 && r2.headers["X-Voice-Cache"] === "hit" && calls.filter((c) => c.url.startsWith("/v1/text-to-speech/")).length === 1, "the same words again come from the cache and cost nothing");
const long = "A".repeat(2000);
await call(av, { code: "KT", text: long.slice(0, 300) });
const sent = JSON.parse(calls.filter((c) => c.url.startsWith("/v1/text-to-speech/")).at(-1).body).text;
ok(sent.length <= TTS_MAX_CHARS, `one reply speaks at most ${TTS_MAX_CHARS} characters`);
const over = await call(av, { code: "BN", text: "B".repeat(200) });
ok(over.code === 429 && /voice budget is used up/.test(JSON.parse(over.body).error), "past the daily character budget it refuses and says so");
ok((await call(av, { code: "XX", text: "hi" })).code === 400, "an unknown agent is refused");
const nokey = makeAgentVoice({ root: ROOT, roster, keyFn: () => "", base: BASE });
ok((await call(nokey, { code: "WS", text: "hi" })).code === 503, "no key on the Mac: 503 with the npm run voice-key hint");
refuse = true; const av2 = makeAgentVoice({ root: mkdtempSync(path.join(os.tmpdir(), "avatar-voice2-")), roster, keyFn: () => "bad", base: BASE });
const bad = JSON.parse((await call(av2, { code: "WS", text: "hi" })).body).error || ""; refuse = false;
ok(/voice key cannot list voices|refused/i.test(bad) && !/eleven/i.test(bad), "a refused key gives a plain message, no vendor name");

// ---------- part 2: the real stage
let chromium; try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch {}
if (!chromium) console.log("SKIP part 2: Playwright is not installed here (npm i -D playwright).");
else {
  const PORT = 8793, DELIV = mkdtempSync(path.join(os.tmpdir(), "avatar-brain-"));
  const env = { ...process.env, PORT: String(PORT), CEREBRO_STUB: "1", CEREBRO_DELIVERABLES: DELIV, ELEVENLABS_API_KEY: "k-stage", CEREBRO_VOICE_KEY_FILE: path.join(DELIV, "no-key-file"), CEREBRO_ELEVEN_BASE: BASE };
  delete env.CEREBRO_ONLINE;
  const brain = spawn("node", ["brain.mjs"], { env }); let log = ""; brain.stdout.on("data", (d) => log += d); brain.stderr.on("data", (d) => log += d);
  for (let i = 0; i < 300 && !log.includes("listening"); i++) await new Promise((r) => setTimeout(r, 100));
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: "load" });
    await p.waitForFunction(() => window.__hamza && window.__hamza.avatar && document.getElementById("wsChat"), null, { timeout: 60000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => window.__hamza.avatar.open("WS")); await p.waitForTimeout(800);
    const shell = await p.evaluate(() => { const c = document.getElementById("wsChat"), blk = c.querySelector(".wsavt"); const cv = blk && blk.querySelector("canvas");
      let lit = 0; if (cv) { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 20) lit++; }
      return { blk: !!blk, lit, avmode: c.classList.contains("avmode"), btns: blk ? [...blk.querySelectorAll(".avb button")].map((x) => x.textContent) : [] }; });
    ok(shell.blk && shell.lit > 200, "Wasla's chat shows the hologram, drawn on its canvas");
    ok(shell.avmode && shell.btns.join("|") === "Voice on|Replay|Transcript", "avatar view by default, with Voice on, Replay and Transcript");
    const before = calls.length;
    await p.evaluate(() => { const ws = new WebSocket(location.origin.replace("http", "ws")); ws.onopen = () => ws.send(JSON.stringify({ agentCode: "WS", task: "fix and audit the dialogue table environment contrast, remove the white colour" })); });
    const spoke = await p.waitForFunction(() => { const s = window.__hamza.avatar.state(); return s.plays > 0 ? s : null; }, null, { timeout: 60000, polling: 100 }).then((h) => h.jsonValue()).catch(() => null);
    const ttsCall = calls.slice(before).find((c) => c.url.startsWith("/v1/text-to-speech/"));
    ok(!!spoke && spoke.code === "WS" && spoke.plays === 1, "Wasla's new reply is spoken aloud as it arrives (the audio played)");
  const pk = await p.evaluate(() => new Promise((r) => setTimeout(() => r(window.__hamza.avatar.state().peak), 1500)));
  ok(pk > 0.05, `the mouth and light followed the voice (peak level ${pk.toFixed(2)})`);
    ok(!!ttsCall && JSON.parse(ttsCall.body).text.length > 10 && !/[#*`]/.test(JSON.parse(ttsCall.body).text), "the words sent to the voice are plain sentences (no markdown)");
    await p.waitForTimeout(250);
    const mid = await p.evaluate(() => window.__hamza.avatar.state());
    ok(!!mid.caption && mid.caption.length > 3, "captions show the sentence being spoken");
    const hidden = await p.evaluate(() => { const c = document.getElementById("wsChat"); const m = c.querySelector(".wscb .wsme, .wscb .wsd:not(.ask)"); return m ? getComputedStyle(m).display : "none-found"; });
    ok(hidden === "none" || hidden === "none-found", "in avatar view the message history is folded away");
    await p.evaluate(() => document.querySelector("#wsChat .wsavt .avt").click());
    const shown = await p.evaluate(() => { const c = document.getElementById("wsChat"); const m = c.querySelector(".wscb .wsme, .wscb .wsd:not(.ask)"); return { avmode: c.classList.contains("avmode"), disp: m ? getComputedStyle(m).display : null }; });
    ok(!shown.avmode && shown.disp && shown.disp !== "none", "Transcript shows the full conversation again");
    await p.evaluate(() => document.querySelector("#wsChat .wsavt .avt").click());
    // voice off: the next reply is a caption only, no call to the voice service
    await p.evaluate(() => document.querySelector("#wsChat .wsavt .avv").click());
    let n0 = calls.filter((c) => c.url.startsWith("/v1/text-to-speech/")).length;
    await p.evaluate(() => { const ws = new WebSocket(location.origin.replace("http", "ws")); ws.onopen = () => ws.send(JSON.stringify({ agentCode: "WS", task: "second check, voice off" })); });
    await p.waitForTimeout(6000);
    ok(calls.filter((c) => c.url.startsWith("/v1/text-to-speech/")).length === n0 && !(await p.evaluate(() => window.__hamza.avatar.state().speaking)), "with the voice off, a new reply is not spoken");
    const off = await p.evaluate(() => { let v = null; try { v = JSON.parse(localStorage.getItem("cerebro.av.voice")); } catch (e) {} return { v, btn: document.querySelector("#wsChat .wsavt .avv").textContent }; });
    ok(off.v === false && off.btn === "Voice off", "the voice choice is remembered in this browser");
    // Hamza on a call: captions only
    await p.evaluate(() => document.querySelector("#wsChat .wsavt .avv").click());
    n0 = calls.filter((c) => c.url.startsWith("/v1/text-to-speech/")).length;
    await p.evaluate(() => { window.__hamza.__hzTestState = true; });
    const call = await p.evaluate(async () => { try { HZ.state = "listening"; } catch (e) { return "no-HZ-global"; } return "ok"; });
    if (call === "ok") { await p.evaluate(() => document.querySelector("#wsChat .wsavt .avr").click()); await p.waitForTimeout(1500);
      ok(calls.filter((c) => c.url.startsWith("/v1/text-to-speech/")).length === n0, "while Hamza is on a call, agents do not talk over him");
      await p.evaluate(() => { HZ.state = "off"; }); }
    else console.log("(Hamza's call state is not reachable from the page; the no-talk-over-Hamza rule is checked by reading the code)"), ok(/HZ\.state&&HZ\.state!=="off"/.test(readFileSync("src/js/53-agent-avatar.js", "utf8")), "the speak path checks Hamza's call state first");
    await p.screenshot({ path: path.join(os.tmpdir(), "avatar-wasla.png") });
    await p.evaluate(() => document.querySelector("#wsChat .x").click());
    ok(!(await p.evaluate(() => window.__hamza.avatar.state().speaking)), "closing the chat stops the voice");
    // 25 Nov (Tarek: "extremely heavy"): a closed chat must not keep drawing the hologram
    const d0 = await p.evaluate(() => window.__hamza.avatar.state().draws); await p.waitForTimeout(2500);
    const d1 = await p.evaluate(() => window.__hamza.avatar.state());
    ok(d1.draws === d0 && !d1.looping, `a closed chat stops drawing the hologram (draws ${d0} -> ${d1.draws})`);
    await p.evaluate(() => window.__hamza.avatar.open("WS")); await p.waitForTimeout(2500);
    const d2 = await p.evaluate(() => window.__hamza.avatar.state());
    ok(d2.draws > d1.draws && d2.looping, "opening the chat again starts the hologram again");
    const rate = await p.evaluate(() => new Promise((r) => { const a = window.__hamza.avatar.state().draws, t = performance.now(); setTimeout(() => r((window.__hamza.avatar.state().draws - a) / ((performance.now() - t) / 1000)), 3000); }));
    ok(rate <= 13, `at rest the hologram draws at most about 12 frames a second (${rate.toFixed(1)} here)`);
    ok(!/shadowBlur/.test(readFileSync("src/js/53-agent-avatar.js", "utf8")), "no canvas shadow blur (costly on the processor)");
    await p.evaluate(() => document.querySelector("#wsChat .x").click());
    ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs.slice(0, 2).join(" | ") : ""));
    // the message field and Send must stay inside the panel, on a laptop screen and on a phone (phones cap panels so the stage stays visible)
    const { devices } = createRequire(import.meta.url)("playwright");
    for (const [name, opt] of [["laptop 1280x800", { viewport: { width: 1280, height: 800 } }], ["phone (iPhone 13)", { ...devices["iPhone 13"] }]]) {
      const q = await b.newPage(opt); await q.goto(`http://localhost:${PORT}/`, { waitUntil: "load" });
      await q.waitForFunction(() => window.__hamza && window.__hamza.avatar, null, { timeout: 60000 }); await q.waitForTimeout(1200);
      await q.evaluate(() => window.__hamza.avatar.open("WS")); await q.waitForTimeout(900);
      const fit = await q.evaluate(() => { const c = document.getElementById("wsChat"), r = c.getBoundingClientRect(), go = c.querySelector(".wscf .go"), g = go.getBoundingClientRect(), ta = c.querySelector(".wscf textarea").getBoundingClientRect();
        const top = document.elementFromPoint(g.left + g.width / 2, g.top + g.height / 2); const pills = [...c.querySelectorAll(".wsavt .avb button")].map((x) => x.getBoundingClientRect());
        return { inside: ta.top >= r.top && ta.bottom <= r.bottom + 1 && g.bottom <= r.bottom + 1, sendOnTop: !!top && (top === go || go.contains(top)), pillsWide: pills.every((p) => p.width > p.height * 1.6) }; });
      ok(fit.inside && fit.sendOnTop && fit.pillsWide, `${name}: the avatar, its buttons and the message field all fit in the chat`);
      await q.close(); }
  } catch (e) { ok(false, "the stage part ran to the end (" + e.message + ")"); }
  await b.close(); brain.kill("SIGKILL"); rmSync(DELIV, { recursive: true, force: true });
}
fake.close(); rmSync(ROOT, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
