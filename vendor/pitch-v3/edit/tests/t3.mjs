/* TEST 3: microphone denied / missing / lost. The recorder must refuse with a clear message and must not record silent video. */
import { boot, openStage, takeOne, sl } from './lib.mjs';
const init = () => {
  window.__mrCount = 0; const MR = window.MediaRecorder;
  window.MediaRecorder = function (...a) { window.__mrCount++; return new MR(...a); }; window.MediaRecorder.isTypeSupported = MR.isTypeSupported.bind(MR); window.MediaRecorder.prototype = MR.prototype;
  const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = (c) => {
    const m = window.__micMode;
    if (c && c.audio && !c.video && m === 'denied') return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    if (c && c.audio && !c.video && m === 'missing') return Promise.reject(new DOMException('Requested device not found', 'NotFoundError'));
    if (c && c.audio && !c.video && m === 'busy') return Promise.reject(new DOMException('Could not start audio source', 'NotReadableError'));
    return g(c);
  };
};
const S = await boot({ init }); const out = {};
try {
  await openStage(S);
  const before = await S.p.evaluate(() => HZRec.takes().then(l => l.length));
  for (const mode of ['denied', 'missing', 'busy']) {
    await S.p.evaluate((m) => { window.__micMode = m; window.__mrCount = 0; }, mode);
    await S.p.evaluate(() => document.getElementById('bRec').click());
    await S.until(() => HZRec.state !== 'PREPARING', 15000);
    const r = await S.p.evaluate(() => ({ state: HZRec.state, msg: HZRec.message, mr: window.__mrCount, ui: document.getElementById('rcMsg').textContent, label: document.getElementById('recT').textContent, mic: HZRec.info().mic }));
    const n = await S.p.evaluate(() => HZRec.takes().then(l => l.length));
    out[mode] = { ...r, takesBefore: before, takesAfter: n }; console.log(mode, JSON.stringify(out[mode]));
    await S.p.screenshot({ path: S.base ? `${process.cwd()}/vendor/pitch-v3/edit/tests/out/t3-${mode}.png` : 't3.png' });
    await S.p.evaluate(() => HZRec.dismiss());
  }
  /* narration switched off on purpose: allowed, and says so */
  await S.p.evaluate(() => { window.__micMode = 'denied'; });
  const t = await takeOne(S, '16:9', 5, { narration: false });
  console.log('narration off, mic blocked:', JSON.stringify({ ok: t.ok, state: t.state, msg: t.msg, take: t.take && { dur: t.take.dur, bytes: t.take.bytes } }));
  /* mic lost in the middle of a take: stop, keep, say so */
  await S.p.evaluate(() => { window.__micMode = ''; });
  await S.p.evaluate(() => HZRec.setOptions({ fmt: '16:9', narration: true }));
  await S.p.evaluate(() => document.getElementById('bRec').click()); await S.until(() => HZRec.state === 'RECORDING', 30000); await sl(3500);
  await S.p.evaluate(() => { const t = HZMixer.micStream.getAudioTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
  await S.until(() => HZRec.state === 'ERROR' || HZRec.state === 'READY', 30000);
  console.log('mic lost mid-take:', JSON.stringify(await S.p.evaluate(() => ({ state: HZRec.state, msg: HZRec.message, last: HZRec.last && { dur: +HZRec.last.dur.toFixed(2), bytes: HZRec.last.bytes } }))));
  await S.p.screenshot({ path: `${process.cwd()}/vendor/pitch-v3/edit/tests/out/t3-lost.png` });
} catch (e) { console.log('EXC', e.stack); }
console.log('page errors', S.errs.length ? S.errs : 'none'); await S.close();
