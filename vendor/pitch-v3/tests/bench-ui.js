/* fix 32: the in-app benchmark. Needs the real model and the fake camera (NOTEST=1). Runs a short normal and a short stress benchmark and checks the report. SYNTHETIC: the report must say so. */
(async()=>{const B=window.__hzBench,sl=ms=>new Promise(r=>setTimeout(r,ms));const problems=[];
if(!B)return {error:'no __hzBench'};
if(!document.getElementById('bBench'))problems.push('no Camera benchmark button');
if(document.getElementById('benchP').classList.contains('open'))problems.push('panel open by default');
for(let i=0;i<80&&!(window.__ironoj.camVideo&&window.__ironoj.camVideo.videoWidth>0&&window.__hzPerf.counters.inferDone>3);i++)await sl(500);
B.cfg={warm:1500,meas:6000,stress:6000};
const rep=await B.run('normal');
if(!rep)return {ok:false,problems:['no report returned']};
if(rep.schema!=='hamza-v3-camera-benchmark/1')problems.push('schema');
if(!(rep.targets&&rep.targets.length===4))problems.push('targets');
if(!rep.targets.some(t=>t.id==='input_to_action_latency_p95'&&t.result==='NOT_MEASURED'))problems.push('latency must stay NOT_MEASURED');
if(!(rep.inference.done>0)||!(rep.inference.fps>0))problems.push('no inference numbers');
if(!(rep.render.fps>0))problems.push('no render fps');
if(!(rep.evidence.cameraLooksSynthetic||rep.evidence.gpuLooksSoftware))problems.push('synthetic run not labelled synthetic');
if(!/SYNTHETIC/.test(rep.evidence.note))problems.push('evidence note');
if(!(rep.fpsPerSecond.length>=4))problems.push('per-second series');
const rep2=await B.run('stress');if(!rep2||rep2.kind!=='stress')problems.push('stress run');
let parsed=null;try{parsed=JSON.parse(B.exportJson());}catch(e){problems.push('export is not JSON');}
if(!parsed||parsed.runs.length!==2)problems.push('export should hold both runs');
if(B.running)problems.push('still running');
if(window.__hzStage.shown().length)problems.push('stress scene not cleaned up: '+window.__hzStage.shown().join(','));
return {ok:!problems.length,problems,summary:{render:rep.render.fps,inference:rep.inference.fps,thread:rep.config.thread,delegate:rep.config.delegate,evidence:rep.evidence.note,targets:rep.targets.map(t=>t.id+':'+t.result)}};})()
