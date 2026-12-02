/* where does the memory go? idle scene vs recording with chunks discarded vs recording with chunks stored (same scene, 60 s each) */
import { boot, openStage, putClip, startHands, takeOne, sl, rss } from './lib.mjs'; import os from 'node:os';
const S = await boot(); const SECS = +(process.env.SECS || 60);
try {
  await openStage(S); await putClip(S.p); await startHands(S.p); await sl(3000);
  const heap = () => S.p.evaluate(() => +(performance.memory.usedJSHeapSize / 1048576).toFixed(1));
  const snap = async (l) => { const r = rss(); console.log(l.padEnd(34), 'rss', r.rssMB, 'MB', 'heap', await heap(), 'MB', 'load', os.loadavg()[0].toFixed(1)); return r.rssMB; };
  const a0 = await snap('idle start'); await sl(SECS * 1000); const a1 = await snap('idle after ' + SECS + ' s'); console.log('  idle growth', a1 - a0, 'MB');
  for (const [label, q] of [['recording, chunks DISCARDED', '?recdiscard=1'], ['recording, chunks STORED', '']]) {
    await S.p.evaluate((q) => history.replaceState(null, '', location.pathname + q), q);
    const b0 = await snap(label + ' start');
    await S.p.evaluate(() => { HZRec.setOptions({ fmt: '16:9', narration: true }); document.getElementById('bRec').click(); });
    await S.until(() => HZRec.state === 'RECORDING', 40000); await sl(SECS * 1000); const b1 = rss().rssMB;
    await S.p.evaluate(() => document.getElementById('bRec').click()); await S.until(() => HZRec.state === 'READY' || HZRec.state === 'ERROR', 60000);
    const bytes = await S.p.evaluate(() => HZRec.stats().bytes);
    await snap(label + ' at stop (saved)'); await sl(8000); const b2 = await snap(label + ' +8 s');
    console.log('  growth during take', b1 - b0, 'MB; after +8 s', b2 - b0, 'MB; encoded bytes', (bytes / 1048576).toFixed(1), 'MB');
  }
} catch (e) { console.log('EXC', e.stack); }
await S.close();
