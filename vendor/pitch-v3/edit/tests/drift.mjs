import { boot, openStage, putClip, startHands, takeOne, sl, rss } from './lib.mjs';
const S = await boot();
const fps = (ms = 4000) => S.p.evaluate((ms) => new Promise(r => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else r(+(n * 1000 / (performance.now() - t0)).toFixed(1)); })(); }), ms);
try {
  await openStage(S); await putClip(S.p); await startHands(S.p); await sl(1500);
  const L = () => S.p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1);
  const os = await import('node:os');
  for (let i = 0; i < 4; i++) { console.log('idle', i, 'fps', await fps(), 'heapMB', await L(), 'load', os.loadavg()[0].toFixed(1)); await sl(8000); }
  for (let i = 0; i < 3; i++) { const t = await takeOne(S, '9:16', 8, {}); console.log('take', i, 'drawn/s', (t.stats.drawn / 8).toFixed(1), '| idle fps after', await fps(), 'heapMB', await L(), 'load', os.loadavg()[0].toFixed(1)); }
} catch (e) { console.log('EXC', e.stack); }
await S.close();
