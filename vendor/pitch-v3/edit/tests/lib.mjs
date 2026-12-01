import fs from 'node:fs'; import path from 'node:path';
import { launch, serve, sl, OUT, rss } from './h.mjs';
export { launch, serve, sl, OUT, rss };
export async function boot({ headless = false, vw = 1280, vh = 720, ctxOpts, init } = {}) {
  const { srv, port } = await serve();
  const { browser, context } = await launch({ headless, vw, vh, ctxOpts });
  if (init) await context.addInitScript(init);
  const p = await context.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 240)); });
  p.on('pageerror', e => errs.push('pageerror ' + String(e).slice(0, 300)));
  const base = `http://localhost:${port}`;
  const until = async (f, ms = 30000, arg) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(f, arg)) return true; await sl(150); } return false; };
  return { srv, port, browser, context, p, errs, base, until, close: async () => { try { await browser.close(); } catch (e) {} srv.close(); } };
}
export async function openStage(S, file = 'vendor/pitch-studio-v3-next.html') {
  await S.p.goto(`${S.base}/${file}${process.env.QS || ''}`, { waitUntil: 'load' }); await sl(2000);
  await S.p.click('#live'); await sl(6000);
}
/* a 4 s clip with a 440 Hz tone, built inside the page, placed on the first tower screen */
export async function putClip(p) {
  await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d');
    const ac = new AudioContext(), osc = ac.createOscillator(), gn = ac.createGain(), d = ac.createMediaStreamDestination();
    osc.frequency.value = 440; gn.gain.value = 0.3; osc.connect(gn); gn.connect(d); osc.start();
    const st = c.captureStream(30); d.stream.getAudioTracks().forEach(t => st.addTrack(t));
    const mr = new MediaRecorder(st, { mimeType: 'video/webm;codecs=vp8,opus' }), ch = []; mr.ondataavailable = e => ch.push(e.data);
    const t0 = performance.now(), iv = setInterval(() => { const t = (performance.now() - t0) / 1000; g.fillStyle = 'hsl(' + ((t * 60) % 360) + ',55%,30%)'; g.fillRect(0, 0, 640, 360); g.fillStyle = '#fff'; g.font = '64px monospace'; g.fillText(t.toFixed(1), 230, 210); }, 33);
    mr.start(); await new Promise(r => setTimeout(r, 4000)); const done = new Promise(r => mr.onstop = r); mr.stop(); await done; clearInterval(iv); ac.close();
    const f = new File([new Blob(ch, { type: 'video/webm' })], 'clip.webm', { type: 'video/webm' });
    __spatial.setTowers(true); window.__clipOK = await __spatial.fill([f]);
  });
}
export async function startHands(p) {
  await p.evaluate(() => {
    function hand(qx, qy, o) { o = o || {}; const L = []; for (let i = 0; i < 21; i++) L.push({ x: qx, y: qy + .1, z: 0 });
      L[0] = { x: qx, y: qy + .15, z: 0 }; L[9] = { x: qx, y: qy + .05, z: 0 }; L[5] = { x: qx + .03, y: qy + .06, z: 0 }; L[17] = { x: qx - .03, y: qy + .06, z: 0 };
      L[4] = { x: qx, y: qy - .03, z: 0 }; L[8] = { x: qx + .05, y: qy - .1, z: 0 }; L[12] = { x: qx - .01, y: qy - .12, z: 0 }; L[16] = { x: qx - .06, y: qy - .09, z: 0 }; L[20] = { x: qx - .09, y: qy - .03, z: 0 };
      if (o.pinch) L[8] = { x: qx, y: qy - .03, z: 0 };
      return { landmarks: L, world: null, handed: 'Right', score: .9, g: { name: 'open', size: .15 } }; }
    window.__handsIv = setInterval(() => { const t = performance.now() / 1000; __ironoj.feed([hand(.5 + .15 * Math.sin(t * 1.3), .5 + .08 * Math.cos(t * 1.7), { pinch: Math.sin(t * .8) > -.3 })]); }, 33);
  });
}
/* record one take; flashes (seconds from the start) fire the sync marker: a white frame and a 1 kHz beep at the same instant */
export async function takeOne(S, fmt, seconds, { flashes = [], narration = true, sample } = {}) {
  const { p, until } = S;
  await p.evaluate(([f, n]) => { HZRec.setOptions({ fmt: f, narration: n }); window.__flashT = []; }, [fmt, narration]);
  await p.evaluate(() => document.getElementById('bRec').click());
  const ok = await until(() => HZRec.state === 'RECORDING' || HZRec.state === 'ERROR', 40000);
  const st0 = await p.evaluate(() => ({ s: HZRec.state, m: HZRec.message }));
  if (st0.s !== 'RECORDING') return { ok: false, state: st0 };
  const t0 = Date.now(), samples = [];
  await p.evaluate((fl) => { fl.forEach(t => setTimeout(() => HZRec._flash(), t * 1000)); }, flashes);
  while (Date.now() - t0 < seconds * 1000) { await sl(1000); if (sample) samples.push(await sample(Date.now() - t0)); }
  const tStopCall = Date.now();
  await p.evaluate(() => document.getElementById('bRec').click());
  await until(() => HZRec.state === 'READY' || HZRec.state === 'ERROR', 60000);
  const r = await p.evaluate(() => { const l = HZRec.last; return { state: HZRec.state, msg: HZRec.message, stats: HZRec.stats(), take: l && { id: l.id, name: l.name, ext: l.ext, mime: l.mime, w: l.w, h: l.h, dur: l.dur, bytes: l.bytes, hdr: l.durationInHeader } }; });
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.evaluate(() => HZRec.download(HZRec.last.id))]);
  const file = path.join(OUT, dl.suggestedFilename()); await dl.saveAs(file);
  return { ok: true, ...r, file, samples, wallSec: (tStopCall - t0) / 1000, dlName: dl.suggestedFilename() };
}
/* open the saved file in a separate tab and measure it */
export async function analyse(S, file, { shots = [], flashes = true } = {}) {
  const q = await S.context.newPage(); await q.goto(`${S.base}/__out/blank.html`);
  const url = `${S.base}/__out/${path.basename(file)}`;
  const r = await q.evaluate(async ([url, shots]) => {
    const once = (el, ev) => new Promise((ok, no) => { el.addEventListener(ev, ok, { once: true }); el.addEventListener('error', () => no(new Error('video error ' + (el.error && el.error.message))), { once: true }); });
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url; document.body.appendChild(v);
    await once(v, 'loadedmetadata');
    const out = { w: v.videoWidth, h: v.videoHeight, duration: v.duration, controls: v.controls };
    /* audio: decode the same file */
    try {
      const ab = await (await fetch(url)).arrayBuffer(), ac = new AudioContext(), buf = await ac.decodeAudioData(ab.slice(0)); out.audioDur = buf.duration; out.sr = buf.sampleRate;
      const x = buf.getChannelData(0), sr = buf.sampleRate, hop = Math.round(sr * 0.005), win = Math.round(sr * 0.02);
      const goert = (off, f) => { let s1 = 0, s2 = 0, w = 2 * Math.cos(2 * Math.PI * f / sr); for (let i = 0; i < win; i++) { const s = x[off + i] + w * s1 - s2; s2 = s1; s1 = s; } return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - w * s1 * s2)) / win * 2; };
      const rms = off => { let s = 0; for (let i = 0; i < win; i++) s += x[off + i] * x[off + i]; return Math.sqrt(s / win); };
      const on = [], tone = []; let prev = 0, voice = 0, vt = 0, n = 0, voiceWins = 0, quietWins = 0;
      for (let off = 0; off + win < x.length; off += hop) { const g1 = goert(off, 1000), g4 = goert(off, 440), r = rms(off); const beep = g1 > 0.15 && g1 > r * 0.8; if (beep && !prev) on.push(off / sr); prev = beep; if (g4 > 0.01) vt++; n++; if (r > 0.01) voiceWins++; else quietWins++; }
      out.beepOnsets = on; out.toneFrac440 = vt / n; out.activeFrac = voiceWins / n; out.peak = x.reduce((m, y) => Math.max(m, Math.abs(y)), 0);
      ac.close();
    } catch (e) { out.audioErr = String(e.message || e); }
    /* video: play once at 1x, sampling every presented frame */
    const c = document.createElement('canvas'); c.width = 48; c.height = 48; const g = c.getContext('2d', { willReadFrequently: true });
    const frames = []; let cb;
    await new Promise((ok) => {
      const grab = (now, md) => { g.drawImage(v, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1; frames.push([md.mediaTime, s / 2304]); v.requestVideoFrameCallback(grab); };
      v.requestVideoFrameCallback(grab); v.addEventListener('ended', ok, { once: true }); v.play().catch(e => { out.playErr = String(e); ok(); });
    });
    out.nFrames = frames.length; const gaps = []; for (let i = 1; i < frames.length; i++) gaps.push(frames[i][0] - frames[i - 1][0]);
    gaps.sort((a, b) => a - b); out.fps = frames.length / (frames.length ? frames[frames.length - 1][0] - frames[0][0] : 1); out.medGap = gaps[Math.floor(gaps.length / 2)]; out.maxGap = gaps[gaps.length - 1];
    out.longGaps = gaps.filter(g => g > 0.1).length; out.firstFrameT = frames[0] && frames[0][0]; out.lastFrameT = frames.length && frames[frames.length - 1][0];
    const q = v.getVideoPlaybackQuality && v.getVideoPlaybackQuality(); out.quality = q && { total: q.totalVideoFrames, dropped: q.droppedVideoFrames };
    out.flashT = []; let was = false; frames.forEach(f => { const w = f[1] > 245; if (w && !was) out.flashT.push(f[0]); was = w; });
    /* flash frames by seeking: around each beep onset, step 20 ms and find the first white picture (exact to one step, independent of playback load) */
    out.flashSeek = [];
    v.pause(); v.playbackRate = 1;
    const luma = () => { g.drawImage(v, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1; return s / 2304; };
    for (const b of (out.beepOnsets || [])) {
      let found = null;
      for (let t = Math.max(0, b - 0.6); t <= b + 0.4; t += 0.02) { v.currentTime = t; await once(v, 'seeked'); if (luma() > 245) { found = +t.toFixed(3); break; } }
      out.flashSeek.push(found);
    }
    /* stills */
    out.shots = {};
    for (const t of shots) { v.pause(); v.currentTime = Math.min(t, v.duration - 0.1); await once(v, 'seeked'); const cc = document.createElement('canvas'); cc.width = v.videoWidth > v.videoHeight ? 960 : 360; cc.height = v.videoWidth > v.videoHeight ? 540 : 640; cc.getContext('2d').drawImage(v, 0, 0, cc.width, cc.height); out.shots[t] = cc.toDataURL('image/png'); }
    return out;
  }, [url, shots]);
  await q.close();
  for (const [t, d] of Object.entries(r.shots)) fs.writeFileSync(file.replace(/\.(mp4|webm)$/, `-t${t}.png`), Buffer.from(d.split(',')[1], 'base64'));
  delete r.shots; return r;
}
