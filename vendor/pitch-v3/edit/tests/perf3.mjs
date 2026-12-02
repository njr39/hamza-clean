import { boot, openStage, putClip, startHands, sl, OUT } from './lib.mjs';
import fs from 'node:fs'; import { mp4stats } from './mp4stats.mjs';
const S = await boot();
try {
  await openStage(S); await putClip(S.p); await startHands(S.p); await sl(1500);
  for (const mode of ['synthetic-only', 'copy-GL-canvas']) {
    const r = await S.p.evaluate(async (mode) => {
      const w = 1080, h = 1920, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { alpha: false });
      const st = c.captureStream(30), blobs = []; const mr = new MediaRecorder(st, { mimeType: 'video/mp4;codecs=avc1.640028', videoBitsPerSecond: 8e6 }); mr.ondataavailable = e => { if (e.data.size) blobs.push(e.data); };
      let draws = 0, stop = false, last = 0; const gl = __ironoj.canvas;
      __ironoj.hook.__old = __ironoj.hook.after;
      const prev = __ironoj.hook.after;
      __ironoj.hook.after = function (now) { prev && prev(now); if (stop || now - last < 28) return; last = now; draws++; if (mode === 'copy-GL-canvas') { g.drawImage(gl, 0, 0, gl.width, gl.height, 0, 0, w, h); } else { g.fillStyle = 'hsl(' + (now / 20 % 360) + ',50%,40%)'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect((now / 5) % w, 400, 100, 100); } };
      mr.start(1000); await new Promise(r => setTimeout(r, 10000)); const done = new Promise(r => mr.onstop = r); mr.stop(); await done; stop = true; __ironoj.hook.after = prev;
      return { draws, b64: await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(',')[1]); fr.readAsDataURL(new Blob(blobs)); }) };
    }, mode);
    const f = OUT + '/perf3-' + mode + '.mp4'; fs.writeFileSync(f, Buffer.from(r.b64, 'base64'));
    console.log(mode, 'draws', r.draws, JSON.stringify(Object.values(mp4stats(f).tracks).find(t => t.kind === 'vide')));
  }
} catch (e) { console.log('EXC', e.stack); }
await S.close();
