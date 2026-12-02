/* frame and sample statistics straight from a fragmented MP4 (moov/trak, moof/traf/trun), no decoder involved */
import fs from 'node:fs';
export function mp4stats(file) {
  const b = fs.readFileSync(file), dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const tracks = {}; const out = { tracks: {} };
  function boxes(s, e, fn) { let p = s; while (p + 8 <= e) { let sz = dv.getUint32(p), t = b.toString('latin1', p + 4, p + 8), h = 8; if (sz === 1) { sz = Number(dv.getBigUint64(p + 8)); h = 16; } else if (sz === 0) sz = e - p; if (sz < h) break; fn(t, p + h, p + sz, p); p += sz; } }
  boxes(0, b.length, (t, s, e) => {
    if (t === 'moov') boxes(s, e, (t2, s2, e2) => { if (t2 === 'trak') { let id = 0, hd = '', ts = 0; boxes(s2, e2, (t3, s3, e3) => { if (t3 === 'tkhd') { const v = dv.getUint8(s3); id = dv.getUint32(s3 + (v ? 20 : 12)); } if (t3 === 'mdia') boxes(s3, e3, (t4, s4, e4) => { if (t4 === 'hdlr') hd = b.toString('latin1', s4 + 8, s4 + 12); if (t4 === 'mdhd') { const v = dv.getUint8(s4); ts = dv.getUint32(s4 + (v ? 20 : 12)); } }); }); tracks[id] = { kind: hd, ts, n: 0, dur: 0, durs: [], bytes: 0 }; } });
    if (t === 'moof') boxes(s, e, (t2, s2, e2) => { if (t2 === 'traf') { let id = 0, defDur = 0; boxes(s2, e2, (t3, s3, e3) => { if (t3 === 'tfhd') { const fl = dv.getUint32(s3) & 0xffffff; id = dv.getUint32(s3 + 4); let q = s3 + 8; if (fl & 1) q += 8; if (fl & 2) q += 4; if (fl & 8) { defDur = dv.getUint32(q); } }
        if (t3 === 'trun') { const fl = dv.getUint32(s3) & 0xffffff, n = dv.getUint32(s3 + 4); let q = s3 + 8; if (fl & 1) q += 4; if (fl & 4) q += 4; const T = tracks[id]; if (!T) return; for (let i = 0; i < n; i++) { let d = defDur; if (fl & 0x100) { d = dv.getUint32(q); q += 4; } if (fl & 0x200) { T.bytes += dv.getUint32(q); q += 4; } if (fl & 0x400) q += 4; if (fl & 0x800) q += 4; T.n++; T.dur += d; T.durs.push(d); } } }); } });
  });
  for (const [id, T] of Object.entries(tracks)) { const d = T.durs.map(x => x / T.ts).sort((a, c) => a - c); out.tracks[id] = { kind: T.kind, samples: T.n, seconds: +(T.dur / T.ts).toFixed(3), fps: +(T.n / (T.dur / T.ts)).toFixed(2), medianGap: d.length ? +d[Math.floor(d.length / 2)].toFixed(4) : 0, maxGap: d.length ? +d[d.length - 1].toFixed(3) : 0, over100ms: d.filter(x => x > 0.1).length }; }
  return out;
}
if (process.argv[1].endsWith('mp4stats.mjs') && process.argv[2]) console.log(JSON.stringify(mp4stats(process.argv[2]), null, 1));
