/* Deliberate inference exceptions (needs the real model: NOTEST=1). Phase 1: 3 faults, tracking must recover. Phase 2: 20 faults, tracking must shut down in a controlled way. */
(async()=>{const P=window.__hzPerf;if(!P)return {error:'no __hzPerf'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<60&&!(P.counters.inferDone>3);i++)await sleep(500);
if(!(P.counters.inferDone>3))return {error:'model never produced results (inferDone='+P.counters.inferDone+'); cannot test recovery'};
const d0=P.counters.inferDone;P.fault=3;await sleep(4000);
const rec={errors:P.counters.inferErrors,doneAfter:P.counters.inferDone-d0,shutdown:!!P.counters.shutdown};
P.fault=40;await sleep(8000);
const sd={errors:P.counters.inferErrors,shutdown:!!P.counters.shutdown};
const dEnd=P.counters.inferStarted;await sleep(1500);
const stopped=P.counters.inferStarted===dEnd;
const ok=rec.errors===3&&rec.doneAfter>0&&!rec.shutdown&&sd.shutdown&&stopped;
return {ok,recovery:rec,shutdown:sd,noMoreCallsAfterShutdown:stopped};})()
