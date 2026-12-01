/* TEST B: the mixer. Gain, mute, meters, ducking under the mic, limiter, the voice channel, the video channel, and proof that the mic never reaches a speaker output. */
import { boot, openStage, putClip, sl, OUT } from './lib.mjs';
const init = () => {   /* spy: every connect() that ends at an audio destination */
  window.__destConnects = []; const orig = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (d) { try { if (typeof AudioDestinationNode !== 'undefined' && d instanceof AudioDestinationNode) window.__destConnects.push({ from: this.constructor.name, ctx: d.context, via: new Error().stack.split('\n')[2] }); } catch (e) {} return orig.apply(this, arguments); };
};
const S = await boot({ init }); const { p } = S;
try {
  await openStage(S); await putClip(p); await sl(1500);
  await p.evaluate(async () => { await HZMixer.ensure(); const ms = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } }); HZMixer.setMic(ms); HZMixer.start(); });
  const peak = (name, ms = 700) => p.evaluate(([n, ms]) => new Promise(r => { const P = [], D = []; const t0 = performance.now(); const iv = setInterval(() => { const l = HZMixer.levels()[n]; P.push(l.peak); D.push(l.db); if (performance.now() - t0 > ms) { clearInterval(iv); const med = a => { const b = a.filter(x => x > 0.001).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; }; const mp = med(P); r({ medianPeak: +mp.toFixed(3), medianDb: mp ? +(20 * Math.log10(mp / Math.SQRT2)).toFixed(1) : -120 }); } }, 20); }), [name, ms]);
  const beepAndRead = async (n, setup) => { await p.evaluate(setup); await sl(250); await p.evaluate((n) => HZMixer.beep(n, 1000, 500, 0.5), n); return peak(n); };
  console.log('meter, gain 1.0      ', JSON.stringify(await beepAndRead('effects', () => HZMixer.set('effects', { gain: 1, mute: false }))));
  console.log('meter, gain 0.5      ', JSON.stringify(await beepAndRead('effects', () => HZMixer.set('effects', { gain: 0.5, mute: false }))), '(about 6 dB lower)');
  console.log('meter, muted         ', JSON.stringify(await beepAndRead('effects', () => HZMixer.set('effects', { gain: 1, mute: true }))));
  await p.evaluate(() => HZMixer.set('effects', { gain: 1, mute: false }));
  /* ducking: the fake mic speaks 2.2 s of every 3 s; the video bus must fall while it does and recover after */
  const duck = await p.evaluate(() => new Promise(r => { const rows = []; const t0 = performance.now(); const iv = setInterval(() => { const l = HZMixer.levels().mic, d = HZMixer.duckGains(); rows.push([l.db, d.video, d.music, d.effects, HZMixer.speaking]); if (performance.now() - t0 > 7000) { clearInterval(iv); r(rows); } }, 100); }));
  const sp = duck.filter(x => x[4]), si = duck.filter(x => !x[4]);
  const mean = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null;
  console.log('ducking: mic speaking samples', sp.length, 'video bus gain min', Math.min(...duck.map(x => x[1])).toFixed(2), 'mean while speaking', mean(sp.map(x => x[1])), '| mic silent samples', si.length, 'video bus gain max', Math.max(...duck.map(x => x[1])).toFixed(2), ' music min', Math.min(...duck.map(x => x[2])).toFixed(2), 'effects min', Math.min(...duck.map(x => x[3])).toFixed(2));
  /* mic meter */
  console.log('mic meter', JSON.stringify(await peak('mic', 2500)));
  /* limiter: a very loud signal into the output; record the mixed track and read its peak */
  const lim = await p.evaluate(async () => {
    const mr = new MediaRecorder(HZMixer.stream, { mimeType: 'audio/webm;codecs=opus' }), ch = []; mr.ondataavailable = e => ch.push(e.data); mr.start();
    HZMixer.set('effects', { gain: 1.5, mute: false }); HZMixer.beep('effects', 1000, 800, 4.0); HZMixer.beep('effects', 300, 800, 4.0);
    await new Promise(r => setTimeout(r, 1500)); const done = new Promise(r => mr.onstop = r); mr.stop(); await done;
    const ac = new AudioContext(), buf = await ac.decodeAudioData(await new Blob(ch).arrayBuffer()); const x = buf.getChannelData(0); let pk = 0; for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i])); ac.close(); HZMixer.set('effects', { gain: 1, mute: false });
    return { peak: +pk.toFixed(3), inputLinear: '4.0 x 1.5 on two tones' };
  });
  console.log('limiter: loud input (about +15 dBFS before the limiter) leaves the output at peak', JSON.stringify(lim), '(1.0 = full scale)');
  /* voice channel: an element played into the voice bus */
  const voice = await p.evaluate(async () => {
    const sr = 22050, n = sr * 2, b = new ArrayBuffer(44 + n * 2), v = new DataView(b); const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(2 * Math.PI * 600 * i / sr) * 9000, true);
    const a = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); a.loop = true; await a.play(); HZMixer.addElement('voice', a);
    await new Promise(r => setTimeout(r, 400)); let m = -120; for (let i = 0; i < 10; i++) { m = Math.max(m, HZMixer.levels().voice.db); await new Promise(r => setTimeout(r, 40)); } a.pause(); return +m.toFixed(1);
  });
  console.log('voice channel (an element routed into the voice bus): level', voice, 'dBFS');
  /* video channel: the on-stage clip */
  const vid = await p.evaluate(async () => { let m = -120; for (let i = 0; i < 40; i++) { m = Math.max(m, HZMixer.levels().video.db); await new Promise(r => setTimeout(r, 50)); } return { videosSeen: HZMixer.videoCount(), maxDb: +m.toFixed(1) }; });
  console.log('video channel (on-stage clip, unmuted into the mix while the mixer runs):', JSON.stringify(vid));
  /* no feedback: what ends at a speaker output */
  const feeds = await p.evaluate(() => { const mc = HZMixer.ctx; return { mixerCtxFeeds: window.__destConnects.filter(x => x.ctx === mc).map(x => x.from + ' @ ' + (x.via || '').trim().slice(0, 60)), declared: HZMixer.destinationFeeds(), otherContexts: window.__destConnects.filter(x => x.ctx !== mc).length }; });
  console.log('connections that reach a speaker output of the mixer context:', JSON.stringify(feeds));
  console.log('graph', JSON.stringify(await p.evaluate(() => HZMixer.graph())));
} catch (e) { console.log('EXC', e.stack); }
console.log('page errors', S.errs.length ? S.errs : 'none'); await S.close();
