/* encoder isolation: a moving canvas recorded with different codecs and sizes; frames counted from the saved blob */
import { boot, sl, rss, OUT } from './lib.mjs';
import fs from 'node:fs'; import { mp4stats } from './mp4stats.mjs';
const S = await boot();
try {
  await S.p.goto(`${S.base}/__out/blank.html`);
  const cases = [['video/mp4;codecs=avc1.640028,mp4a.40.2', 1080, 1920], ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 1080, 1920], ['video/webm;codecs=vp8,opus', 1080, 1920], ['video/webm;codecs=h264,opus', 1080, 1920], ['video/mp4;codecs=avc1.640028,mp4a.40.2', 1920, 1080], ['video/mp4;codecs=avc1.640028,mp4a.40.2', 720, 1280]];
  for (const [mime, w, h] of cases) {
    const r = await S.p.evaluate(async ([mime, w, h]) => {
      if (!MediaRecorder.isTypeSupported(mime)) return { unsupported: true };
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      const st = c.captureStream(30), ch = [], blobs = []; const mr = new MediaRecorder(st, { mimeType: mime, videoBitsPerSecond: 8e6 }); mr.ondataavailable = e => { if (e.data.size) { ch.push([performance.now(), e.data.size]); blobs.push(e.data); } };
      let n = 0, draws = 0; const t0 = performance.now(); let stop = false;
      (function f(now) { if (stop) return; if (now - (f.l || 0) > 28) { f.l = now; draws++; const t = now / 1000; const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, `hsl(${t * 90 % 360},60%,40%)`); gr.addColorStop(1, `hsl(${t * 40 % 360},70%,25%)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect((Math.sin(t * 2 + i) * .4 + .5) * w, (Math.cos(t * 1.3 + i * 1.7) * .4 + .5) * h, 60, 60); } requestAnimationFrame(f); })(performance.now());
      mr.start(1000); await new Promise(r => setTimeout(r, 8000)); const done = new Promise(r => mr.onstop = r); mr.stop(); await done; stop = true;
      return { draws, chunks: ch.length, firstChunkAt: Math.round(ch[0][0] - t0), bytes: ch.reduce((a, b) => a + b[1], 0), mime: mr.mimeType, b64: await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(',')[1]); fr.readAsDataURL(new Blob(blobs)); }) };
    }, [mime, w, h]);
    if (r.b64) { const f = OUT + '/enc-' + w + 'x' + h + '-' + mime.split('codecs=')[1].split(',')[0] + '.' + (/mp4/.test(mime) ? 'mp4' : 'bin'); fs.writeFileSync(f, Buffer.from(r.b64, 'base64')); delete r.b64; if (/mp4/.test(mime)) { const v = Object.values(mp4stats(f).tracks).find(t => t.kind === 'vide'); r.fileVideo = v; } }
    console.log(mime.split(';')[0], mime.split('codecs=')[1].split(',')[0], w + 'x' + h, JSON.stringify(r), rss());
  }
} catch (e) { console.log('EXC', e.stack); }
await S.close();
