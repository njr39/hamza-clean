/* Drop 1 test harness: static server with Range support, real Chrome (H.264/AAC available) or Playwright Chromium, fake camera and a speech-like fake microphone. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process';
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../../../..');
import os from 'node:os';
export const OUT = process.env.OUT || path.join(os.tmpdir(), 'hz-drop1-out');   /* takes are big: they go to the temp folder, not into the repo */
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'blank.html'), '<!doctype html><meta charset="utf-8"><title>take playback</title><body style="background:#000;margin:0">\n');
const { chromium } = createRequire(ROOT + '/')('playwright');
const mime = { '.mjs': 'text/javascript', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm', '.otf': 'font/otf', '.woff2': 'font/woff2', '.tflite': 'application/octet-stream' };
export function serve(extra = {}) {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    let f = u.startsWith('/__out/') ? path.join(OUT, u.slice(7)) : path.join(ROOT, u);
    const base = u.startsWith('/__out/') ? OUT : ROOT;
    if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    const st = fs.statSync(f), t = mime[path.extname(f)] || 'application/octet-stream', rg = q.headers.range;
    if (st.size === 0) { r.writeHead(200, { 'content-type': t, 'content-length': 0 }); r.end(); return; }
    if (rg) { const m = /bytes=(\d*)-(\d*)/.exec(rg); let a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : st.size - 1; r.writeHead(206, { 'content-type': t, 'content-range': `bytes ${a}-${b}/${st.size}`, 'accept-ranges': 'bytes', 'content-length': b - a + 1 }); fs.createReadStream(f, { start: a, end: b }).pipe(r); }
    else { r.writeHead(200, { 'content-type': t, 'content-length': st.size, 'accept-ranges': 'bytes' }); fs.createReadStream(f).pipe(r); }
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ srv, port: srv.address().port })));
}
/* a 60 s mono WAV that sounds like speech to a level meter: a 140 Hz voice with formants, syllable bursts 4 per second, pauses every 3 s */
export function makeWav(file) {
  const sr = 48000, n = sr * 60, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / sr, ph = t % 3, speak = ph < 2.2 ? 1 : 0, syl = Math.max(0, Math.sin(2 * Math.PI * 4 * t)) ** 0.6;
    let v = 0; for (let h = 1; h <= 14; h++) { const f = 140 * h; v += Math.sin(2 * Math.PI * f * t) * (1 / h) * (Math.exp(-((f - 700) ** 2) / 2e5) + 0.6 * Math.exp(-((f - 1700) ** 2) / 4e5) + 0.1); }
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * 0.22 * speak * syl)) * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, b);
}
export async function launch({ vw = 1280, vh = 720, headless = true, chrome = true, args = [], wav = true, ctxOpts = {} } = {}) {
  const wavFile = path.join(OUT, 'fake-mic.wav'); if (wav && !fs.existsSync(wavFile)) makeWav(wavFile);
  const a = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion', ...(wav ? ['--use-file-for-fake-audio-capture=' + wavFile] : []), ...args];
  if (headless) a.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist');
  const opts = { headless, args: a }; if (chrome) opts.channel = 'chrome';
  const browser = await chromium.launch(opts);
  const context = await browser.newContext({ viewport: { width: vw, height: vh }, acceptDownloads: true, ...ctxOpts });
  return { browser, context };
}
export const sl = ms => new Promise(r => setTimeout(r, ms));
export function rss() {   /* summed resident memory (MB) and CPU % of this run's browser processes */
  try {
    const o = execSync("ps -axo rss=,pcpu=,command= | grep -E 'playwright|Chrome' | grep -v grep | grep -E 'playwright_chromiumdev_profile|playwright_chrome' ", { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
    let r = 0, c = 0; o.forEach(l => { const m = /^\s*(\d+)\s+([\d.]+)/.exec(l); if (m) { r += +m[1]; c += +m[2]; } });
    return { rssMB: Math.round(r / 1024), cpuPct: Math.round(c), procs: o.length };
  } catch (e) { return { rssMB: -1, cpuPct: -1, procs: 0 }; }
}
