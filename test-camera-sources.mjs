// Camera start over a slow online door (25 Nov 2026). Windows Chrome showed "stopped at: wasm (hand engine)" and "model download failed: TypeError: Failed to fetch";
// the door sent about 75 KB/s. The hand engine and model now come from public servers with byte-identical copies first, this Mac second, and a dropped
// download is tried once more. This drives the real loader (hands.js) in Chromium with a fake camera. The public servers are simulated from the local files,
// so the test needs no network. Needs Playwright and the hand model in vendor/models/hand_landmarker.task (not in git).  Run: node test-camera-sources.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs"; import os from "node:os"; import path from "node:path";
import { createHash } from "node:crypto";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log("ok  ", m); } else { fail++; console.log("FAIL", m); } };
const read = (p) => readFileSync(p, "utf8");

// static: the version on the public server is the vendored one, the watchdog waits on progress only
const hj = read("hands.js"), bn = read("src/js/37-bn-mobile.js");
const vend = (read("vendor/mediapipe/README.txt").match(/Tasks Vision (\d+\.\d+\.\d+)/) || [])[1];
ok(vend && hj.includes(`MP_VERSION = "${vend}"`), `the public engine is the vendored version (${vend})`);
ok(/MP_CDN \+ String\(p\)\.split\("\/"\)\.pop\(\), p\]/.test(hj), "the engine files: public copy first, this Mac second");
ok(/modelUrls = \[MODEL_REMOTE, "\.\/vendor\/models\/hand_landmarker\.task"/.test(hj), "the model: public address first, this Mac second");
const watch = bn.slice(bn.indexOf("function bnmHandWatch"), bn.indexOf("function bnmHandWatch") + 900);
ok(!/150000/.test(watch) && /idle<lim/.test(watch) && /\?75000:30000/.test(watch), "the watchdog has no total limit, only time without progress (30 s, 75 s while the model starts)");
ok(/!HANDS\|\|HANDS\.error\)return/.test(watch), "the watchdog leaves the tracker's own error on screen");

let chromium, devices; try { ({ chromium, devices } = await import("playwright")); } catch { try { ({ chromium, devices } = createRequire(import.meta.url)("playwright")); } catch {} }
const MODEL = "vendor/models/hand_landmarker.task";
if (!chromium || !existsSync(MODEL)) { console.log(`SKIP browser part: ${!chromium ? "Playwright is not installed" : MODEL + " is missing"}.`); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0); }

const PORT = 8797, DELIV = mkdtempSync(path.join(os.tmpdir(), "camsrc-"));
const env = { ...process.env, PORT: String(PORT), CEREBRO_STUB: "1", CEREBRO_DELIVERABLES: DELIV }; delete env.CEREBRO_ONLINE;
const brain = spawn("node", ["brain.mjs"], { env }); let log = ""; brain.stdout.on("data", (d) => log += d); brain.stderr.on("data", (d) => log += d);
for (let i = 0; i < 300 && !log.includes("listening"); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const sha = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 16);

// one camera start in a fresh browser (empty cache). pub: "up" | "down"; dropLocalModel: how many local model requests to drop
async function start({ pub = "up", dropLocalModel = 0, localModel = "up" } = {}) {
  const ctx = await b.newContext({ ...devices["iPad Pro 11"], permissions: ["camera"] });   // iPad: the CPU starts first, which this software renderer handles
  const hits = { cdn: 0, google: 0, localWasm: 0, localModel: 0 }; let dropped = 0;
  await ctx.route("https://cdn.jsdelivr.net/**", (r) => { hits.cdn++; if (pub === "down") return r.abort("failed");
    const name = r.request().url().split("/").pop(); return r.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*" }, body: readFileSync("vendor/mediapipe/wasm/" + name) }); });
  await ctx.route("https://storage.googleapis.com/**", (r) => { hits.google++; if (pub === "down") return r.abort("failed");
    return r.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*" }, body: readFileSync(MODEL) }); });
  await ctx.route(/\/vendor\/mediapipe\/wasm\//, (r) => { hits.localWasm++; return r.continue(); });
  await ctx.route(/\/vendor\/(models|mediapipe)\/hand_landmarker\.task/, (r) => { hits.localModel++;
    if (localModel === "down") return r.abort("failed"); if (dropped < dropLocalModel) { dropped++; return r.abort("connectionreset"); } return r.continue(); });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: "load" });
  await p.waitForFunction(() => window.CerebroHands && window.CerebroHands.startTracker, null, { timeout: 60000 });
  const r = await p.evaluate(() => new Promise((res) => { const seen = []; let s = null, done = false;
    const end = (why) => { if (done) return; done = true; try { s.stop(); } catch (e) {} res({ why, seen, source: s.source || {}, error: s.error, step: s.step }); };
    s = window.CerebroHands.startTracker({ numHands: 1, onStatus: (t) => { if (seen[seen.length - 1] !== t && !/ MB$/.test(t)) seen.push(t); if (/^Hands off: /.test(t)) end("error"); if (/^Hands on/.test(t)) setTimeout(() => end("ready"), 300); } });
    setTimeout(() => end("timeout"), 170000); }));
  await ctx.close(); return { ...r, hits, dropped, errs };
}
try {
  // the public copies are the same bytes as this Mac's
  ok(existsSync("vendor/mediapipe/wasm/vision_wasm_internal.wasm") && sha(readFileSync(MODEL)) === "fbc2a30080c3c557", "the local model is the public one (sha256 fbc2a300…)");

  const up = await start();
  ok(up.why === "ready", `public servers up: the camera starts (${up.why}${up.error ? ": " + up.error : ""})`);
  ok(up.hits.cdn >= 2 && up.hits.google === 1 && up.hits.localWasm === 0 && up.hits.localModel === 0, `public servers up: nothing big comes from this Mac (public ${up.hits.cdn}+${up.hits.google}, Mac ${up.hits.localWasm}+${up.hits.localModel})`);
  ok(up.source["wasm (hand engine)"] === "cdn.jsdelivr.net" && up.source["model download"] === "storage.googleapis.com", "the tracker records where each file came from");

  const down = await start({ pub: "down" });
  ok(down.why === "ready", `public servers blocked: the camera still starts from this Mac (${down.why}${down.error ? ": " + down.error : ""})`);
  ok(down.hits.localWasm >= 2 && down.hits.localModel >= 1 && down.source["model download"] === "this site", "public servers blocked: the engine and the model come from this Mac");
  ok(down.seen.some((t) => /\(second source\)/.test(t)), "the status line says when it switches to the second source");

  const drop = await start({ pub: "down", dropLocalModel: 1 });
  ok(drop.why === "ready" && drop.dropped === 1, `a dropped model download is tried once more and the camera starts (${drop.why}${drop.error ? ": " + drop.error : ""})`);
  ok(drop.seen.some((t) => /\(trying again\)/.test(t)) && /second try/.test(drop.source["model download"] || ""), "the status line says it is trying again");

  const dead = await start({ pub: "down", localModel: "down" });
  ok(dead.why === "error" && /^model download failed: /.test(dead.error) && /storage\.googleapis\.com: /.test(dead.error) && /this site: /.test(dead.error) && /again: /.test(dead.error),
    "when every source fails, the error names each try: " + String(dead.error).slice(0, 200));
  ok([up, down, drop, dead].every((x) => x.errs.length === 0), "no page errors" + [up, down, drop, dead].flatMap((x) => x.errs).slice(0, 2).map((e) => ": " + e).join(""));
} catch (e) { ok(false, "the camera test ran to the end (" + e.message + ")"); }
try { await b.close(); } catch {} brain.kill("SIGKILL"); rmSync(DELIV, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
