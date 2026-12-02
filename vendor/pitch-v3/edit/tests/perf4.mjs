import { boot, openStage, putClip, startHands, takeOne, sl } from './lib.mjs';
import { mp4stats } from './mp4stats.mjs';
const S = await boot();
try {
  await openStage(S); await putClip(S.p); await startHands(S.p); await sl(1500);
  for (const v of ['default', 'requestFrame', 'both', 'requestFrame', 'both', 'default']) {
    await S.p.evaluate((q) => history.replaceState(null, '', location.pathname + q), v === 'requestFrame' ? '?recreq=1' : v === 'both' ? '?recreq=2' : '');
    const t = await takeOne(S, '9:16', 10, {});
    const f = Object.values(mp4stats(t.file).tracks).find(x => x.kind === 'vide');
    console.log(v.padEnd(13), 'drawn/s', (t.stats.drawn / 10).toFixed(1), 'file fps', f.fps, 'kept', Math.round(100 * f.samples / t.stats.drawn) + '%', 'over100ms', f.over100ms);
  }
} catch (e) { console.log('EXC', e.stack); }
await S.close();
