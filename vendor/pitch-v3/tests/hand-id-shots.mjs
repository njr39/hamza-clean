/* Fix 02 visual evidence: synthetic hands cross, overlap and rotate through the REAL page path (tracker.publish: association, smoothing, anchors, gloves) with the diagnostics overlay on.
   Screenshots: vendor/pitch-v3/shots/hands-1-apart.png, -2-overlap.png, -3-crossed.png. SYNTHETIC input; real camera pending. Exit 1 on an identity swap. */
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const HERE=path.dirname(fileURLToPath(import.meta.url)),ROOT=path.resolve(HERE,'../../..'),req=createRequire(import.meta.url);const {chromium}=req('playwright');
const mime={'.mjs':'text/javascript','.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.task':'application/octet-stream','.glb':'model/gltf-binary','.png':'image/png','.mp4':'video/mp4'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('nf');}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(0);
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto(`http://localhost:${srv.address().port}/vendor/pitch-studio-v3.html?worker=1&delegate=cpu&diag`,{waitUntil:'load'});await p.waitForTimeout(2500);await p.click('#live');
await p.waitForFunction(()=>window.__hzTrackerState&&window.__hzTrackerState.feed&&window.__hzPerf.counters.inferDone>2,null,{timeout:120000});await p.waitForTimeout(1500);
await p.evaluate(()=>{const T0=[[0,0],[-.35,-.2],[-.6,-.45],[-.8,-.65],[-.95,-.85],[-.3,-.95],[-.32,-1.3],[-.33,-1.55],[-.34,-1.75],[0,-1],[0,-1.4],[0,-1.7],[0,-1.9],[.28,-.95],[.3,-1.3],[.31,-1.55],[.32,-1.72],[.52,-.85],[.57,-1.12],[.6,-1.3],[.62,-1.45]],bases=[0,0,0,0,0,5,5,5,5,9,9,9,9,13,13,13,13,17,17,17,17];
 const lm=(cx,cy,S,th,curl,mir)=>T0.map((p,i)=>{let x=p[0]*(mir?-1:1),y=p[1];if(i){const bb=T0[bases[i]],bx=bb[0]*(mir?-1:1);x=bx+(x-bx)*curl;y=bb[1]+(y-bb[1])*curl;}const c=Math.cos(th),s=Math.sin(th);return {x:cx+S*(x*c-y*s),y:cy+S*(x*s+y*c),z:0};});
 window.__hzHandsPaused=true;const world=(L,S)=>{const c=L[9];return L.map(q=>({x:(q.x-c.x)*0.09/S,y:(q.y-c.y)*0.09/S,z:0}));};const st=window.__hzTrackerState,t0=performance.now(),R={swaps:0,frames:0,map:null,flips:0};window.__hzSim=R;
 const sm=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
 window.__hzSimTimer=setInterval(()=>{const t=(performance.now()-t0)/1000,u=sm(t,3,9),a=.78-.56*u,bx=.22+.56*u,near=Math.abs(a-bx)<.2;
  const l0=lm(a,.62,.12,6.28*u,1,false),l1=lm(bx,.64,.15,-6.28*u,.8,true),r={landmarks:[l0,l1],worldLandmarks:[world(l0,.12),world(l1,.15)],handedness:[[{categoryName:near&&Math.random()<.5?'Right':'Left',score:.9}],[{categoryName:near&&Math.random()<.5?'Left':'Right',score:.9}]]};
  st.feed(r,performance.now());R.frames++;const mine=(st.hands||[]).find(h=>Math.abs(h.landmarks[0].x-a)<.05);if(mine){if(R.map!==null&&R.map!==mine.slot)R.swaps++;R.map=mine.slot;}},33);});
const shots=[[4000,'1-apart'],[3500,'2-overlap'],[4500,'3-crossed']],SH=path.join(HERE,'../shots');
for(const [ms,n] of shots){await p.waitForTimeout(ms);await p.screenshot({path:path.join(SH,`hands-${n}.png`)});}
const R=await p.evaluate(()=>{clearInterval(window.__hzSimTimer);return {...window.__hzSim,stats:window.__hzHandId.live.stats};});
await b.close();srv.close();console.log(JSON.stringify(R));const ok=R.swaps===0&&R.frames>40&&!errs.length;console.log(ok?'PASS':'FAIL: swaps='+R.swaps+' frames='+R.frames+' errors='+errs.join('|'));process.exit(ok?0:1);
