/* TEST 1 + 2: record 30 s at 9:16 and 30 s at 16:9, then play both files back in a separate tab */
import { boot, openStage, putClip, startHands, takeOne, analyse, sl, rss, OUT } from './lib.mjs';
const secs = +(process.env.SECS || 30);
const S = await boot();
const res = {};
try {
  await openStage(S); await putClip(S.p); await startHands(S.p); await sl(1500);
  await S.p.evaluate(() => document.getElementById('bTp').click()); await sl(800); await S.p.screenshot({ path: OUT + '/t1-stage.png' });                      /* teleprompter on screen, to prove it is not in the picture */
  console.log('clip on stage', await S.p.evaluate(() => window.__clipOK), 'videos seen by mixer', await S.p.evaluate(() => window.HZMixer.videoCount()));
  for (const fmt of ['9:16', '16:9']) {
    const flashes = [8, secs - 6];
    const t = await takeOne(S, fmt, secs, { flashes });
    console.log('TAKE', fmt, JSON.stringify({ ok: t.ok, state: t.state || t.state, msg: t.msg, take: t.take, stats: t.stats && { ...t.stats, flashes: t.stats.flashes.length }, wallSec: t.wallSec, dl: t.dlName }));
    if (!t.ok) { res[fmt] = t; continue; }
    const a = await analyse(S, t.file, { shots: [3, 12, secs - 3] });
    const fl = a.flashT, bp = a.beepOnsets;
    console.log('FILE', fmt, JSON.stringify({ w: a.w, h: a.h, duration: a.duration, audioDur: a.audioDur, expectedSec: t.take.dur, wallSec: t.wallSec, nFrames: a.nFrames, fps: +a.fps.toFixed(2), medGap: a.medGap, maxGap: a.maxGap, longGaps: a.longGaps, q: a.quality, flashT: fl, beepOnsets: bp, syncDelta: (a.flashSeek || []).map((f, i) => f != null ? +(bp[i] - f).toFixed(3) : null), flashSeek: a.flashSeek, toneFrac440: +a.toneFrac440.toFixed(3), activeFrac: +a.activeFrac.toFixed(3), peak: +a.peak.toFixed(3), audioErr: a.audioErr, playErr: a.playErr }));
    res[fmt] = { t, a };
  }
} catch (e) { console.log('EXC', e.stack); }
console.log('PAGE ERRORS', S.errs.length ? S.errs : 'none');
await S.close();
