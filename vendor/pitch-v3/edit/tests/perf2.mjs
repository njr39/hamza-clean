import { boot, openStage, putClip, startHands, takeOne, sl, rss } from './lib.mjs';
import { mp4stats } from './mp4stats.mjs';
const S = await boot();
const QS = process.env.QS || '';
try {
  await openStage(S); await putClip(S.p); await startHands(S.p); await sl(1500);
  await S.p.evaluate(() => document.getElementById('bTp').click()); await sl(500);
  const fps = (ms = 3000) => S.p.evaluate((ms) => new Promise(r => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else r(+(n * 1000 / (performance.now() - t0)).toFixed(1)); })(); }), ms);
  console.log('stage fps before', await fps(), 'load', (await import('node:os')).loadavg().map(x => x.toFixed(1)).join(' '));
  for (const fmt of ['9:16', '16:9']) {
    const t = await takeOne(S, fmt, 12, { flashes: [4, 9] });
    const v = Object.values(mp4stats(t.file).tracks).find(x => x.kind === 'vide');
    console.log(fmt, 'drawn', t.stats.drawn, 'drawMean', t.stats.drawMeanMs, 'drawMax', t.stats.drawMaxMs, 'late', t.stats.late, 'file video', JSON.stringify(v));
  }
} catch (e) { console.log('EXC', e.stack); }
console.log('errs', S.errs); await S.close();
