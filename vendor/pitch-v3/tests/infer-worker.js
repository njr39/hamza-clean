/* fix 01: Worker inference. Needs the real model (NOTEST=1) and ?worker=1. Checks: the worker started (or reported why not), results flow, only one frame is ever in flight, input is downscaled, and 3 injected faults recover. SYNTHETIC. */
(async()=>{const P=window.__hzPerf;if(!P)return {error:'no __hzPerf'};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<80&&!(P.counters.inferDone>5);i++)await sleep(500);
const c=P.counters;if(!(c.inferDone>5))return {error:'no results (inferDone='+c.inferDone+', fallback='+c.workerFallback+')'};
const problems=[];if(c.worker!==true)problems.push('worker did not start: '+c.workerFallback);
if(!/worker/.test(c.inputDims||''))problems.push('input not sent through the worker path: '+c.inputDims);
if(c.inferStarted-c.inferDone>1)problems.push('more than one frame in flight: started '+c.inferStarted+' done '+c.inferDone);
const d0=c.inferDone;P.fault=3;await sleep(5000);const rec={errors:c.inferErrors,doneAfter:c.inferDone-d0,shutdown:!!c.shutdown};
if(rec.errors!==3||!(rec.doneAfter>0)||rec.shutdown)problems.push('no recovery after 3 faults: '+JSON.stringify(rec));
return {ok:!problems.length,problems,worker:c.worker,delegate:c.delegate,inputDims:c.inputDims,rec};})()
