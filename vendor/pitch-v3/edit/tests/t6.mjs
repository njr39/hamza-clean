/* TEST 6: a 2-minute take: memory, CPU, dropped frames, audio drift. 16:9 by default. */
import { boot, openStage, putClip, startHands, takeOne, analyse, sl, rss, OUT } from './lib.mjs';
import { mp4stats } from './mp4stats.mjs'; import os from 'node:os';
const secs = +(process.env.SECS || 120), fmt = process.env.FMT || '16:9';
const S = await boot();
try {
  await openStage(S); await putClip(S.p); await startHands(S.p); await sl(2000);
  const heap = () => S.p.evaluate(() => performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : -1);
  const fps = (ms = 3000) => S.p.evaluate((ms) => new Promise(r => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else r(+(n * 1000 / (performance.now() - t0)).toFixed(1)); })(); }), ms);
  const idle = { ...rss(), heapMB: await heap(), fps: await fps(), load: +os.loadavg()[0].toFixed(1) }; console.log('BEFORE (idle, scene running)', JSON.stringify(idle));
  const series = [];
  const t = await takeOne(S, fmt, secs, { flashes: [5, secs - 5], sample: async (ms) => { if (Math.round(ms / 1000) % 15 === 0) { const s = { t: Math.round(ms / 1000), ...rss(), heapMB: await heap(), drawn: (await S.p.evaluate(() => HZRec.stats().drawn)), load: +os.loadavg()[0].toFixed(1) }; series.push(s); console.log('  sample', JSON.stringify(s)); } return null; } });
  await sl(5000);
  const after = { ...rss(), heapMB: await heap(), fps: await fps(), load: +os.loadavg()[0].toFixed(1) }; console.log('AFTER (5 s after stop)', JSON.stringify(after));
  console.log('TAKE', JSON.stringify({ ok: t.ok, msg: t.msg, take: t.take, stats: t.stats && { ...t.stats, flashes: undefined }, wallSec: t.wallSec }));
  const a = await analyse(S, t.file, { shots: [10, secs / 2] });
  const m = /mp4$/.test(t.file) ? mp4stats(t.file) : null;
  console.log('FILE', JSON.stringify({ w: a.w, h: a.h, duration: a.duration, audioDur: a.audioDur, wallSec: t.wallSec, frames: a.nFrames, fps: +a.fps.toFixed(2), longGaps: a.longGaps, maxGap: a.maxGap, q: a.quality, flashT: a.flashT, beepOnsets: a.beepOnsets, syncDelta: a.flashSeek.map((f, i) => f != null ? +(a.beepOnsets[i] - f).toFixed(3) : null), flashSeek: a.flashSeek }));
  if (m) console.log('MP4 TRACKS', JSON.stringify(m.tracks));
  const sd = a.flashSeek.map((f, i) => a.beepOnsets[i] - f).filter(x => isFinite(x)); if (sd.length >= 2) console.log('AUDIO DRIFT over the take (sync at end minus at start):', ((sd[sd.length - 1] - sd[0]) * 1000).toFixed(0), 'ms');
} catch (e) { console.log('EXC', e.stack); }
console.log('page errors', S.errs.length ? S.errs : 'none'); await S.close();
