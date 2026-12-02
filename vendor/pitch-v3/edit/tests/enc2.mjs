/* does requestData() make the MP4 recorder emit fragments early, and is a truncated file still playable? */
import { boot, sl, OUT } from './lib.mjs';
const S = await boot();
try {
  await S.p.goto(`${S.base}/__out/blank.html`);
  for (const [mime, rd, kf] of [['video/mp4;codecs=avc1.640028,mp4a.40.2', false, 0], ['video/mp4;codecs=avc1.640028,mp4a.40.2', false, 1000], ['video/mp4;codecs=avc1.640028,mp4a.40.2', true, 1000]]) {
    const r = await S.p.evaluate(async ([mime, rd, kf]) => {
      const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d');
      const ac = new AudioContext(), o = ac.createOscillator(), d = ac.createMediaStreamDestination(); o.connect(d); o.start();
      const st = c.captureStream(30); d.stream.getAudioTracks().forEach(t => st.addTrack(t));
      const mr = new MediaRecorder(st, Object.assign({ mimeType: mime, videoBitsPerSecond: 8e6, audioBitsPerSecond: 128000 }, kf ? { videoKeyFrameIntervalDuration: kf } : {})), ev = [], parts = [], t0 = performance.now();
      mr.ondataavailable = e => { ev.push([Math.round(performance.now() - t0), e.data.size]); if (e.data.size) parts.push(e.data); };
      let stop = false; (function f(n) { if (stop) return; g.fillStyle = 'hsl(' + (n / 15 % 360) + ',50%,40%)'; g.fillRect(0, 0, 1080, 1920); g.fillStyle = '#fff'; g.fillRect((n / 4) % 1000, 800, 80, 80); requestAnimationFrame(f); })(0);
      mr.start(1000); let iv = rd ? setInterval(() => { if (mr.state === 'recording') mr.requestData(); }, 1000) : 0;
      await new Promise(r => setTimeout(r, 9500));
      /* the file as it would be after a reload at 9.5 s: only what had arrived */
      const sofar = parts.slice(); const sofarBytes = sofar.reduce((a, b) => a + b.size, 0);
      const done = new Promise(r => mr.onstop = r); mr.stop(); await done; clearInterval(iv); stop = true; ac.close();
      const trunc = new Blob(sofar, { type: mime.split(';')[0] });
      async function play(b) { if (!b.size) return 'empty'; const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(b); try { await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error('err')); setTimeout(() => no(new Error('timeout')), 4000); }); return { dur: v.duration, w: v.videoWidth }; } catch (e) { return String(e.message); } }
      return { events: ev.length, first: ev, bytesBeforeStop: sofarBytes, truncatedPlays: await play(trunc), fullPlays: await play(new Blob(parts, { type: mime.split(';')[0] })) };
    }, [mime, rd, kf]);
    console.log(mime.split(';')[0], mime.split('codecs=')[1].split(',')[0], 'requestData', rd, 'keyframeMs', kf, JSON.stringify(r));
  }
} catch (e) { console.log('EXC', e.stack); }
await S.close();
