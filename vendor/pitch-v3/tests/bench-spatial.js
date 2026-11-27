/* bench probe, run by load.mjs via PROBE=. Durations come from the harness (BENCH_WARMUP_MS default 10000, BENCH_MS default 60000; stress = 120000).
   Returns ok:false when no frames were measured or the percentiles are inconsistent. It never reports a result it did not measure.
   With the fake camera + SwiftShader this is a SYNTHETIC plumbing check; real device numbers need KIND=hardware on a real browser. */
(async()=>{const P=window.__hzPerf;if(!P)return {error:'no __hzPerf'};
const W=+(window.__BENCH_WARMUP||10000),M=+(window.__BENCH_MS||60000);
await new Promise(r=>setTimeout(r,W));P.reset();await new Promise(r=>setTimeout(r,M));
const s=P.summary(),fi=s.frame_interval_ms||{n:0},pass=[];
const chk=(n,c)=>{if(!c)pass.push(n);};
chk('no frames measured',fi.n>0);chk('p95<=max',fi.n>0&&fi.p95<=fi.max);
for(const k in s){const m=s[k];if(m&&m.n&&m.p95!=null)chk(k+' p95<=max',m.p95<=m.max);}
return {ok:pass.length===0,problems:pass,warmup_ms:W,measure_ms:M,summary:s};})()
