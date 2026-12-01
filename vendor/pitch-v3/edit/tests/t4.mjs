/* TEST 4: reload during a take. The chunks stay in storage and the take is offered back. Variants: MP4 on OPFS, WebM on OPFS, MP4 on IndexedDB. */
import { boot, openStage, sl, OUT, analyse } from './lib.mjs';
import fs from 'node:fs'; import path from 'node:path';
const variants = process.env.V ? process.env.V.split(',') : ['mp4-opfs', 'webm-opfs', 'mp4-idb'];
for (const v of variants) {
  const [fmt, st] = v.split('-'); const S = await boot();
  try {
    const q = `?recmime=${fmt}&recstore=${st}`;
    await S.p.goto(`${S.base}/vendor/pitch-studio-v3-next.html${q}`, { waitUntil: 'load' }); await sl(2000); await S.p.click('#live'); await sl(6000);
    await S.p.evaluate(() => HZRec.setOptions({ fmt: '9:16', narration: true }));
    await S.p.evaluate(() => document.getElementById('bRec').click());
    await S.until(() => HZRec.state === 'RECORDING', 40000);
    const T = +(process.env.RUNSEC || 11); await sl(T * 1000);
    const live = await S.p.evaluate(() => HZStore.list().then(l => l.map(x => ({ id: x.id, status: x.meta && x.meta.status, chunks: x.chunks, bytes: x.bytes })))); console.log(v, 'in storage just before reload', JSON.stringify(live), 'recorded for', T, 's');
    await S.p.reload({ waitUntil: 'load' }); await sl(4500);
    const list = await S.p.evaluate(() => HZRec.takes()); console.log(v, 'after reload', JSON.stringify(list.map(t => ({ id: t.id, recoverable: t.recoverable, bytes: t.bytes, dur: +t.dur.toFixed(1), ext: t.ext }))));
    await S.p.screenshot({ path: `${OUT}/t4-${v}-after-reload.png` });
    const id = list.find(t => t.recoverable) && list.find(t => t.recoverable).id;
    if (!id) { console.log(v, 'FAIL: nothing to recover'); await S.close(); continue; }
    const r = await S.p.evaluate((id) => HZRec.recover(id).then(d => ({ name: d.name, ext: d.ext, bytes: d.bytes, dur: d.dur, hdr: d.durationInHeader })), id);
    const [dl] = await Promise.all([S.p.waitForEvent('download', { timeout: 30000 }), S.p.evaluate((id) => HZRec.download(id), id)]);
    const file = path.join(OUT, 'recovered-' + v + '-' + dl.suggestedFilename()); await dl.saveAs(file);
    const a = await analyse(S, file, { shots: [2] });
    console.log(v, 'RECOVERED', JSON.stringify({ ...r, w: a.w, h: a.h, fileDuration: a.duration, audioDur: a.audioDur, frames: a.nFrames, playErr: a.playErr, audioErr: a.audioErr, lostSecApprox: +(T - Math.min(a.duration || 0, a.audioDur || 0)).toFixed(1) }));
    const again = await S.p.evaluate(() => HZRec.takes().then(l => l.map(t => ({ recoverable: t.recoverable, status: t.status })))); console.log(v, 'listed afterwards', JSON.stringify(again));
  } catch (e) { console.log(v, 'EXC', e.stack); }
  await S.close();
}
