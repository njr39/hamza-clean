import { boot, openStage, putClip, startHands, sl, rss, OUT } from './lib.mjs';
const S = await boot();
const fps = (ms = 3000) => S.p.evaluate((ms) => new Promise(r => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else r(+(n * 1000 / (performance.now() - t0)).toFixed(1)); })(); }), ms);
try {
  await openStage(S);
  console.log('plain stage fps', await fps(), rss());
  await putClip(S.p); await startHands(S.p); await sl(1500);
  console.log('stage + clip + hands fps', await fps(), rss());
  await S.p.evaluate(() => document.getElementById('bTp').click()); await sl(500);
  console.log('+ prompter fps', await fps(), rss());
  for (const fmt of ['9:16', '16:9']) {
    await S.p.evaluate((f) => HZRec.setOptions({ fmt: f }), fmt);
    await S.p.evaluate(() => document.getElementById('bRec').click());
    await S.until(() => HZRec.state === 'RECORDING', 30000); await sl(2000);
    console.log('recording ' + fmt + ' fps', await fps(4000), JSON.stringify(await S.p.evaluate(() => HZRec.stats())), rss(), 'canvas', await S.p.evaluate(() => [__ironoj.canvas.width, __ironoj.canvas.height, devicePixelRatio]));
    await S.p.evaluate(() => document.getElementById('bRec').click()); await S.until(() => HZRec.state === 'READY' || HZRec.state === 'ERROR', 60000);
  }
} catch (e) { console.log('EXC', e.stack); }
await S.close();
