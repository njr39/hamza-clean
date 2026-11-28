/* Fix 02: two-hand identity. SYNTHETIC trajectories with ground truth; says nothing about real-camera accuracy.
   Scenarios: crossing with label flips, overlap, full rotation during a crossing, occlusion of either hand, re-entry, both labels equal, phantom twin, jitter.
   Each scenario is run through the OLD algorithm (nearest wrist to slot, label trusted downstream) and the NEW tracker. Metrics: identity swaps, lost frames, phantom outputs, recovery, jitter.
   Exit 1 when the new tracker fails a hard requirement. */
import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),req=createRequire(import.meta.url);req('../hand-id.js');const HID=globalThis.__hzHandId;
let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};const gauss=()=>{let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
const T0=[[0,0],[-.35,-.2],[-.6,-.45],[-.8,-.65],[-.95,-.85],[-.3,-.95],[-.32,-1.3],[-.33,-1.55],[-.34,-1.75],[0,-1],[0,-1.4],[0,-1.7],[0,-1.9],[.28,-.95],[.3,-1.3],[.31,-1.55],[.32,-1.72],[.52,-.85],[.57,-1.12],[.6,-1.3],[.62,-1.45]];
function lm(cx,cy,S,th,curl,mirror){return T0.map((p,i)=>{let x=p[0]*(mirror?-1:1),y=p[1];if(i>0){const base=[0,0,0,0,0,5,5,5,5,9,9,9,9,13,13,13,13,17,17,17,17][i],b=T0[base];const bx=b[0]*(mirror?-1:1),by=b[1];x=bx+(x-bx)*curl;y=by+(y-by)*curl;}
 const c=Math.cos(th),s=Math.sin(th);return {x:cx+S*(x*c-y*s),y:cy+S*(x*s+y*c),z:0};});}
const FPS=30,DT=1000/FPS;
/* truth hand k (0 = Left, 1 = Right): pos(t), size, rotation(t), curl; visible(t) */
function run(sc,algo){
 const frames=Math.round(sc.sec*FPS),H=algo==='new'?HID.create():null,slots=[null,null];let fk=[{},{}];
 const m={swaps:0,lost:0,phantom:0,frames:0,truthFrames:0,recover:null,jitter:[],maxSwapRun:0};const mapTruth=[null,null];let sinceBack=[null,null];
 for(let f=0;f<frames;f++){
  const t=f*DT+1000,dets=[],truthIdx=[];
  for(let k=0;k<2;k++){const h=sc.hands[k];if(h.vis&&!h.vis(f*DT/1000))continue;const p=h.pos(f*DT/1000),th=h.rot?h.rot(f*DT/1000):0;
   let L=lm(p.x+gauss()*sc.noise,p.y+gauss()*sc.noise,h.S,th,h.curl,k===1);L=L.map(q=>({x:q.x+gauss()*sc.noise*.5,y:q.y+gauss()*sc.noise*.5,z:0}));
   let label=sc.label?sc.label(k,f*DT/1000,sc.hands):(k===0?'Left':'Right');dets.push({landmarks:L,handed:label,score:.9,_k:k});truthIdx.push(k);}
  if(sc.twin&&sc.twin(f*DT/1000)&&dets.length){const d=dets[0],dx=.01;dets.push({landmarks:d.landmarks.map(q=>({x:q.x+dx,y:q.y+dx,z:0})),handed:d.handed,score:.6,_k:-1});}
  /* the page merges overlapping twins before association (same rule as the page) */
  if(dets.length===2){const w0=dets[0].landmarks[0],w1=dets[1].landmarks[0],sp=x=>{let a=9,b=-9,c=9,d=-9;x.forEach(q=>{a=Math.min(a,q.x);b=Math.max(b,q.x);c=Math.min(c,q.y);d=Math.max(d,q.y);});return Math.max(b-a,d-c);};
   if(Math.hypot(w0.x-w1.x,w0.y-w1.y)<.6*Math.max(sp(dets[0].landmarks),sp(dets[1].landmarks)))dets.splice(dets[0].score>=dets[1].score?1:0,1);}
  m.truthFrames+=truthIdx.length;
  let out;   /* out[id] = det assigned to identity id */
  if(algo==='new'){const r=H.update(dets,t);out=r.map(o=>o&&o.d);}
  else{ /* the old algorithm: nearest wrist to slot; identity downstream = MediaPipe label */
   const used=[false,false];out=[null,null];dets.forEach(d=>{const w=d.landmarks[0];let best=-1,bd=9;for(let s=0;s<2;s++){if(used[s]||!slots[s])continue;const dd=Math.hypot(w.x-slots[s].wx,w.y-slots[s].wy);if(dd<bd){bd=dd;best=s;}}
    if(best<0||bd>.35){best=used[0]?1:0;if(used[best])best=used[0]?(used[1]?0:1):0;}used[best]=true;slots[best]={wx:w.x,wy:w.y};d.slot=best;});
   for(let s=0;s<2;s++)if(!used[s])slots[s]=null;
   dets.forEach(d=>{const lab=d.handed.toLowerCase();let k=lab==='left'?0:1;if(out[k])k=1-k;if(!out[k])out[k]=d;});}
  const real=out.filter(Boolean);m.frames++;
  if(real.length>truthIdx.length)m.phantom++;
  if(real.length<dets.length)m.lost+=dets.length-real.length;
  /* identity swap: a truth hand whose output identity differs from the one it had on the previous frame */
  out.forEach((d,id)=>{if(!d||d._k<0)return;const k=d._k;if(mapTruth[k]!==null&&mapTruth[k]!==id){m.swaps++;}mapTruth[k]=id;});
  if(sc.recoverAt!==undefined&&m.recover===null&&f*DT/1000>=sc.recoverAt){const k=sc.recoverHand,d=out.find(o=>o&&o._k===k);if(d)m.recover=(f*DT/1000-sc.recoverAt)*1000;}
 }
 return m;
}
const lin=(a,b,t0,t1)=>t=>{const u=Math.max(0,Math.min(1,(t-t0)/(t1-t0)));return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};};
/* labels follow MediaPipe's habit: right inside a crossing the label is a coin flip, and over an overlap it often reports one label for both */
const crossLabel=(k,t,hs)=>{const a=hs[0].pos(t),b=hs[1].pos(t),close=Math.hypot(a.x-b.x,a.y-b.y)<.22;if(close)return rnd()<.5?'Left':'Right';return k===0?'Left':'Right';};
const base=(extra)=>Object.assign({sec:6,noise:.002,label:crossLabel,hands:[],},extra);
const H=(S,curl,pos,rot,vis)=>({S,curl,pos,rot,vis});
const SC=[
 {name:'A crossing with label flips',s:base({hands:[H(.14,1,lin({x:.75,y:.5},{x:.25,y:.52},1,4)),H(.18,.8,lin({x:.25,y:.5},{x:.75,y:.48},1,4))]}),hard:true},
 {name:'B overlap and separate (same side)',s:base({hands:[H(.14,1,t=>({x:t<2?.82:t<3?.82-.2*(t-2):t<3.6?.62:.62+.2*Math.min(1,(t-3.6)/1.2),y:.5})),H(.18,.8,t=>({x:.6,y:.5+.01*Math.sin(t)}))]}),hard:true},
 {name:'C full rotation during the crossing',s:base({hands:[H(.14,1,lin({x:.75,y:.5},{x:.25,y:.5},1,4),t=>2*Math.PI*Math.max(0,Math.min(1,(t-1)/3))),H(.18,.8,lin({x:.25,y:.5},{x:.75,y:.5},1,4),t=>-2*Math.PI*Math.max(0,Math.min(1,(t-1)/3)))]}),hard:true},
 {name:'D one hand hidden 400 ms mid-crossing',s:base({hands:[H(.14,1,lin({x:.75,y:.5},{x:.25,y:.5},1,4),null,t=>!(t>2.2&&t<2.6)),H(.18,.8,lin({x:.25,y:.5},{x:.75,y:.5},1,4))]}),hard:true},
 {name:'E hand leaves 1.5 s and re-enters',s:base({hands:[H(.14,1,t=>({x:.3,y:.5}),null,t=>!(t>2&&t<3.5)),H(.18,.8,t=>({x:.7,y:.5}))],label:(k)=>k===0?'Left':'Right',recoverAt:3.5,recoverHand:0}),hard:true},
 {name:'F both labels report Right at the start',s:base({hands:[H(.14,1,t=>({x:.7,y:.5})),H(.18,.8,t=>({x:.3,y:.5}))],label:()=>'Right'}),hard:true},
 {name:'G phantom twin for 1 s (second hand undetected, twin takes its place)',s:base({hands:[H(.14,1,t=>({x:.7,y:.5})),H(.18,.8,t=>({x:.3,y:.5}),null,t=>!(t>2&&t<3))],label:(k)=>k===0?'Left':'Right',twin:t=>t>2&&t<3}),hard:true},
 {name:'H static hands, noise only',s:base({hands:[H(.14,1,t=>({x:.7,y:.5})),H(.18,.8,t=>({x:.3,y:.5}))],label:(k)=>k===0?'Left':'Right',noise:.004}),hard:true},
 {name:'I fast crossing (0.6 s) with label flips',s:base({hands:[H(.14,1,lin({x:.8,y:.5},{x:.2,y:.5},2,2.6)),H(.18,.8,lin({x:.2,y:.5},{x:.8,y:.5},2,2.6))]}),hard:true},
];
const rep={kind:'synthetic',scenarios:[]},bad=[];
for(const {name,s,hard} of SC){seed=777;const o=run(s,'old');seed=777;const n=run(s,'new');
 rep.scenarios.push({name,old:{swaps:o.swaps,lost:o.lost,phantom:o.phantom},new:{swaps:n.swaps,lost:n.lost,phantom:n.phantom,recoverMs:n.recover}});
 if(hard&&n.swaps>0)bad.push(name+': identity swaps='+n.swaps);if(hard&&n.phantom>0)bad.push(name+': phantom outputs='+n.phantom);if(hard&&n.lost>0)bad.push(name+': lost frames='+n.lost);
 if(s.recoverAt!==undefined&&(n.recover===null||n.recover>200))bad.push(name+': recovery '+n.recover+' ms');}
/* the new tracker must beat the old one somewhere that matters, otherwise this test proves nothing */
const oldSw=rep.scenarios.reduce((a,x)=>a+x.old.swaps,0),newSw=rep.scenarios.reduce((a,x)=>a+x.new.swaps,0);rep.totals={oldSwaps:oldSw,newSwaps:newSw};
if(!(oldSw>0))bad.push('baseline produced no swaps: the scenarios are too easy to prove anything');
/* anchors: facing flips with the mirrored hand, scale tracks the palm */
const hid=HID.create(),L1=lm(.5,.5,.15,0,1,false),a1=hid.anchors(L1,1,.15,true),a2=hid.anchors(lm(.5,.5,.15,0,1,true),0,.15,true);
rep.anchors={rightFacing:a1.facing,leftMirroredFacing:a2.facing,surfaceSide:a1.surfaceSide,trusted:a1.facingTrusted,fingers:a1.fingers.length};
if(a1.fingers.length!==5)bad.push('anchors: 5 fingers expected');if(a1.facing!==a2.facing)bad.push('anchors: a mirrored hand must face the same way as its twin');
/* surface: a fitted outline scores IoU 1 against itself and fails against a shifted mask (the validation hook works both ways) */
const sil=HID.surface.silhouette(L1,.15),W=160,Hh=90,ra=HID.surface.raster(sil,W,Hh),same=HID.surface.validate(ra,ra),sh=HID.surface.raster(HID.surface.silhouette(lm(.62,.5,.15,0,1,false),.15),W,Hh),diff=HID.surface.validate(ra,sh);
rep.surface={self:same,shifted:diff,meta:HID.surface.meta};if(!same.pass)bad.push('surface: self-validation must pass');if(diff.pass)bad.push('surface: a shifted mask must fail');
/* per-frame cost of the tracker */
{const h=HID.create(),ds=()=>[{landmarks:lm(.3,.5,.14,0,1,false),handed:'Left',score:.9},{landmarks:lm(.7,.5,.18,0,.8,true),handed:'Right',score:.9}];const t0=process.hrtime.bigint();for(let i=0;i<5000;i++)h.update(ds(),i*33);rep.cpuMsPerFrame=Number(process.hrtime.bigint()-t0)/1e6/5000;}
fs.mkdirSync(path.join(HERE,'results'),{recursive:true});fs.writeFileSync(path.join(HERE,'results','hand-id-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'),JSON.stringify(rep,null,1));
for(const r of rep.scenarios)console.log(r.name.padEnd(46),'old swaps',String(r.old.swaps).padStart(3),'| new swaps',r.new.swaps,'lost',r.new.lost,'phantom',r.new.phantom,r.new.recoverMs!=null?'recover '+Math.round(r.new.recoverMs)+' ms':'');
console.log('totals',JSON.stringify(rep.totals),'anchors',JSON.stringify(rep.anchors),'surface self/shifted',rep.surface.self.iou,rep.surface.shifted.iou,'cpu ms/frame',rep.cpuMsPerFrame.toFixed(4));
console.log(bad.length?'FAIL: '+bad.join('; '):'PASS');process.exit(bad.length?1:0);
