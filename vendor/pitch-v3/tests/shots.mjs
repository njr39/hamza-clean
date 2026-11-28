/* CLEAN-STAGE ACCEPTANCE GATE (the failed cluttered-camera screenshot is the baseline). Real page, real model, fake camera, SwiftShader: SYNTHETIC picture, REAL layout and logic.
   For desktop (1280x720) and mobile (390x844): default (zero objects, Core hidden, Elements closed), Elements open, single reveal, full reveal, dismiss all, reload.
   Screenshots go to vendor/pitch-v3/shots/gate-<viewport>-<state>.png and a JSON report to tests/results/. Exit 1 when any assertion fails. */
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const HERE=path.dirname(fileURLToPath(import.meta.url)),ROOT=path.resolve(HERE,'../../..'),req=createRequire(import.meta.url);
let chromium;try{({chromium}=req('playwright'));}catch(e){console.log('FAIL: playwright not installed');process.exit(2);}
const mime={'.mjs':'text/javascript','.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.task':'application/octet-stream','.glb':'model/gltf-binary','.png':'image/png','.mp4':'video/mp4'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('nf');}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(0);
const port=srv.address().port,SH=path.join(HERE,'../shots');fs.mkdirSync(SH,{recursive:true});
const VPS=[['desktop',1280,720],['mobile',390,844]],out={kind:'synthetic-picture-real-layout',viewports:{}},bad=[];
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const need=(vp,n,ok)=>{if(!ok){bad.push(vp+': '+n);}};
for(const [vp,W,H] of VPS){
 const ctx=await b.newContext({viewport:{width:W,height:H},hasTouch:vp==='mobile',isMobile:vp==='mobile'}),p=await ctx.newPage();const R=out.viewports[vp]={};
 const state=()=>p.evaluate(()=>{const S=window.__hzStage,c=window.__ironoj,pn=document.getElementById('elPanel'),r=pn?pn.getBoundingClientRect():null;
  return {shown:S.shown(),holo:window.__hzHolo.list.filter(o=>!o.dying).length,coreClean:c.STGC.clean,coreVisible:c.STGC.core,panelOpen:!!pn&&pn.classList.contains('open'),panelH:r?Math.round(r.height):0,panelFrac:r?Math.round(100*r.height/innerHeight):0,pending:!!S.pend,timers:S.timers.length};});
 const press=async sel=>{const hit=await p.evaluate(s=>{window.dispatchEvent(new PointerEvent('pointermove',{bubbles:true}));document.body.classList.remove('chromeoff');const e=document.querySelector(s);e.scrollIntoView({block:'center',inline:'center'});const b=e.getBoundingClientRect(),t=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2),ok=t===e||e.contains(t);e.click();return ok;},sel);need(vp,'control is the real hit target (not covered): '+sel,hit);await p.waitForTimeout(300);};   /* SwiftShader frames are slow, so Playwright's own click would outlast the 2.2 s chrome auto-fade; this wakes the chrome, checks the hit target and clicks in one step */
 const shot=async n=>{console.log(vp,n);await p.screenshot({path:path.join(SH,`gate-${vp}-${n}.png`),timeout:120000});};
 const boot=async()=>{await p.goto(`http://localhost:${port}/vendor/pitch-studio-v3.html`,{waitUntil:'load',timeout:60000});await p.waitForTimeout(2500);await p.click('#live');await p.waitForTimeout(12000);};
 await boot();
 R.default=await state();await shot('1-default');
 need(vp,'default: zero optional objects',R.default.shown.length===0&&R.default.holo===0); need(vp,'default: Core hidden',R.default.coreVisible===false);need(vp,'default: Elements collapsed',!R.default.panelOpen);
 await press('#bEl');await p.waitForTimeout(400);R.elementsOpen=await state();await shot('2-elements-open');need(vp,'Elements opens',R.elementsOpen.panelOpen);need(vp,'Elements panel <= 75% of the screen height',R.elementsOpen.panelFrac<=75);
 await press('#bEl');await p.waitForTimeout(300);
 await p.keyboard.press('Shift+N');await p.waitForTimeout(2500);R.single=await state();await shot('3-single');need(vp,'single reveal = exactly one',R.single.shown.length===1);
 await p.keyboard.press('Shift+X');await p.waitForTimeout(2500);
 await p.keyboard.press('Shift+A');await p.waitForFunction(()=>window.__hzStage.shown().length>=(innerWidth<700?2:5),null,{timeout:20000}).catch(()=>{});await p.waitForTimeout(2500);R.full=await state();await shot('4-full');need(vp,vp==='mobile'?'full reveal on a phone shows what fits (1 to 3 holograms, no data panels or towers)':'full reveal shows the ticked elements',vp==='mobile'?(R.full.shown.length>=1&&R.full.shown.length<=3&&!R.full.shown.includes('hud')&&!R.full.shown.includes('towers')):R.full.shown.length>=5);
 R.full.minTargetDist=await p.evaluate(()=>{const t=window.__hzHolo.list.filter(o=>!o.dying).map(o=>o.target);let m=9;for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++)m=Math.min(m,Math.hypot(t[i].x-t[j].x,t[i].y-t[j].y));return Math.round(m*100)/100;});need(vp,'full reveal: holograms do not overlap',R.full.minTargetDist>.2);
 // Dismiss All in the middle of a staggered reveal: nothing may reappear
 await p.keyboard.press('Shift+X');await p.waitForTimeout(2500);await p.keyboard.press('Shift+A');await p.waitForTimeout(500);await p.keyboard.press('Shift+X');await p.waitForTimeout(6000);
 R.dismissed=await state();await shot('5-dismissed');need(vp,'dismiss all mid-reveal: nothing reappears',R.dismissed.shown.length===0&&R.dismissed.holo===0&&R.dismissed.timers===0&&!R.dismissed.pending);
 need(vp,'dismiss all: Core stays hidden',R.dismissed.coreVisible===false);
 await boot();R.reload=await state();await shot('6-reload');need(vp,'reload: zero objects, Elements collapsed',R.reload.shown.length===0&&R.reload.holo===0&&!R.reload.panelOpen);
 await ctx.close();
}
await b.close();srv.close();out.problems=bad;out.verdict=bad.length?'FAIL':'PASS';
fs.mkdirSync(path.join(HERE,'results'),{recursive:true});fs.writeFileSync(path.join(HERE,'results','gate-shots-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'),JSON.stringify(out,null,1));
console.log(JSON.stringify(out).slice(0,1800));console.log(bad.length?'FAIL: '+bad.join('; '):'PASS');process.exit(bad.length?1:0);
