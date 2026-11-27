/* bench:spatial probe: run by load.mjs via PROBE=. Samples window.__hzPerf for BENCH_MS (default 12000) and returns the JSON summary. Synthetic camera + SwiftShader: a plumbing check, NOT a device benchmark. */
(async()=>{const P=window.__hzPerf;if(!P)return {error:'no __hzPerf'};P.reset();await new Promise(r=>setTimeout(r,12000));
const s=P.summary();const fi=s.frame_interval_ms||{};return {ok:!!fi.n&&fi.p95<=fi.max&&(!s.cpu_render_submit_ms.n||s.cpu_render_submit_ms.p95<=s.cpu_render_submit_ms.max),summary:s};})()
