/* Fix 03: the gesture state machine, one test per gesture plus the safety rules. SYNTHETIC landmark sequences (30 fps virtual clock); no camera, no wall-clock timers.
   Says nothing about real-camera accuracy. Exit 1 on any failure. */
import {createRequire} from 'node:module';const req=createRequire(import.meta.url);req('../gesture-sm.js');const G=globalThis.__hzGestureSM;
const T0=[[0,0],[-.35,-.2],[-.6,-.45],[-.8,-.65],[-.95,-.85],[-.3,-.95],[-.32,-1.3],[-.33,-1.55],[-.34,-1.75],[0,-1],[0,-1.4],[0,-1.7],[0,-1.9],[.28,-.95],[.3,-1.3],[.31,-1.55],[.32,-1.72],[.52,-.85],[.57,-1.12],[.6,-1.3],[.62,-1.45]];
const MCP=[5,9,13,17];
function hand({cx=.5,cy=.5,P=.15,kind='open',r=.15,grow=1}){
 const pts=T0.map(p=>[p[0],p[1]]);
 const curl=(k,mode)=>{const m=pts[MCP[k]],tipx=pts[MCP[k]+3][0];
  if(mode==='fist'){pts[MCP[k]+1]=[m[0],m[1]-.1];pts[MCP[k]+2]=[m[0],m[1]+.1];pts[MCP[k]+3]=[m[0],m[1]+.3];}
  if(mode==='claw'){pts[MCP[k]+1]=[m[0]+(tipx-m[0])*.3,m[1]-.12];pts[MCP[k]+2]=[m[0]+(tipx-m[0])*.6,m[1]-.2];pts[MCP[k]+3]=[tipx,m[1]-.28];}};
 if(kind==='fist')[0,1,2,3].forEach(k=>curl(k,'fist'));
 if(kind==='point')[1,2,3].forEach(k=>curl(k,'fist'));
 if(kind==='claw')[0,1,2,3].forEach(k=>curl(k,'claw'));
 if(kind==='pinch'){[1,2,3].forEach(k=>curl(k,'claw'));pts[4]=[pts[8][0]+r,pts[8][1]];}
 return pts.map(p=>({x:cx+P*grow*p[0],y:cy+P*grow*p[1],z:0}));
}
/* run a script: fn(t) -> array of {id,kind,cx,cy,P,r,target,snapping} or [] ; returns events and the machine */
function run(fn,ms,opts){const M=G.create(opts),ev=[];for(let t=0;t<=ms;t+=1000/30){const hs=fn(t)||[];const frame=hs.map(h=>({id:h.id,lm:hand(h),target:h.target===undefined?null:h.target,snapping:h.snapping}));M.step(frame,1000+t).forEach(e=>ev.push(e));}return {M,ev};}
const types=ev=>ev.map(e=>e.type),has=(ev,t)=>ev.some(e=>e.type===t),count=(ev,t)=>ev.filter(e=>e.type===t).length;
const bad=[],need=(n,c)=>{if(!c)bad.push(n);},results=[];
const T=(name,f)=>{const before=bad.length;try{f();}catch(e){bad.push(name+': threw '+e.message);}results.push([name,bad.length===before?'ok':'FAIL']);};
const H=(o)=>Object.assign({id:0},o);
/* 1 pinch -> hold -> drag -> release (slow) */
T('pinch, hold, drag, release',()=>{const {M,ev}=run(t=>{if(t<200)return [H({kind:'open'})];if(t<1000)return [H({kind:'pinch',target:'A'})];if(t<1400)return [H({kind:'pinch',cx:.5+.5*(t-1000)/400*.15*3,target:'A'})];if(t<1700)return [H({kind:'pinch',cx:.725,target:'A'})];return [H({kind:'open',cx:.725})];},2100);
 need('pinch',count(ev,'pinch')===1);need('hold',count(ev,'hold')===1);need('drag_start',count(ev,'drag_start')===1);need('drag events',count(ev,'drag')>3);need('release',count(ev,'release')===1&&ev.find(e=>e.type==='release').reason==='released');need('no throw on a slow release',!has(ev,'throw'));need('ownership cleared',Object.keys(M.owners).length===0);
 const order=types(ev).filter(x=>['pinch','hold','drag_start','release'].includes(x)).join(',');need('order pinch,hold,drag_start,release ('+order+')',order==='pinch,hold,drag_start,release');});
/* 2 grasp / grab */
T('grasp (fist on an object), move, release',()=>{const {ev,M}=run(t=>t<200?[H({kind:'open'})]:t<1200?[H({kind:'fist',cx:.5+(t-200)/1000*.1,target:'B'})]:[H({kind:'open'})],1600);
 need('grasp',count(ev,'grasp')===1);need('grasp_move',count(ev,'grasp_move')>5);need('release released',ev.some(e=>e.type==='release'&&e.reason==='released'));need('no fist event while grasping an object',!has(ev,'fist'));need('ownership cleared',Object.keys(M.owners).length===0);});
/* 3 flick / throw vs slow release */
T('flick throws only above the release speed',()=>{const fast=run(t=>t<300?[H({kind:'open'})]:t<700?[H({kind:'pinch',target:'C'})]:t<1000?[H({kind:'pinch',cx:.5+(t-700)/300*.55,target:'C'})]:[H({kind:'open',cx:1.05})],1300);
 need('fast release = throw',has(fast.ev,'throw')&&fast.ev.some(e=>e.type==='release'&&e.reason==='throw'));
 const slow=run(t=>t<300?[H({kind:'open'})]:t<700?[H({kind:'pinch',target:'C'})]:t<1300?[H({kind:'pinch',cx:.5+(t-700)/600*.12,target:'C'})]:[H({kind:'open',cx:.62})],1700);
 need('slow release = plain release',!has(slow.ev,'throw')&&slow.ev.some(e=>e.type==='release'&&e.reason==='released'));});
/* 4 swipe, once per cooldown */
T('swipe: once, with direction',()=>{const {ev}=run(t=>t<300?[H({kind:'open',cx:.3})]:t<700?[H({kind:'open',cx:.3+(t-300)/400*.9})]:[H({kind:'open',cx:1.2})],1200);
 need('one swipe',count(ev,'swipe')===1);need('direction right',ev.find(e=>e.type==='swipe')&&ev.find(e=>e.type==='swipe').dir==='right');});
T('slow lateral movement is not a swipe',()=>{const {ev}=run(t=>[H({kind:'open',cx:.3+t/3000*.2})],2500);need('no swipe',!has(ev,'swipe'));});
/* 5 push */
T('push: palm growing toward the camera',()=>{const {ev}=run(t=>t<400?[H({kind:'open'})]:t<650?[H({kind:'open',grow:1+(t-400)/250*.6})]:[H({kind:'open',grow:1.6})],1100);need('one push',count(ev,'push')===1);});
/* 6 point and hover */
T('point then hover over another target',()=>{const {ev}=run(t=>t<500?[H({kind:'point',target:'X'})]:[H({kind:'point',target:'Y'})],1000);need('point',count(ev,'point')===1);need('hover on the new target',ev.some(e=>e.type==='hover'&&e.target==='Y'));need('no pinch from a point',!has(ev,'pinch'));});
/* 7 claw -> fist = summon; fist alone is not */
T('claw to fist summons; a plain fist does not',()=>{const a=run(t=>t<500?[H({kind:'open'})]:t<900?[H({kind:'claw'})]:[H({kind:'fist'})],1500);need('summon',count(a.ev,'summon')===1);
 const b=run(t=>t<500?[H({kind:'open'})]:[H({kind:'fist'})],1200);need('fist alone: no summon',!has(b.ev,'summon')&&has(b.ev,'fist'));
 const c=run(t=>t<500?[H({kind:'open'})]:t<2000?[H({kind:'claw'})]:[H({kind:'fist'})],2500);need('claw held too long then fist: no summon',!has(c.ev,'summon'));});
/* 8 two-hand scale and rotate on one object */
T('two hands: scale and rotate one object, ownership shared then released',()=>{const {ev,M}=run(t=>{const o=t<300?0:Math.min(1,(t-300)/900);if(t<300)return [H({id:0,kind:'open',cx:.4}),H({id:1,kind:'open',cx:.6})];
  const rot=o*Math.PI/3,sep=.2+o*.3,cx=.5,cy=.5,dx=Math.cos(rot)*sep/2,dy=Math.sin(rot)*sep/2;return t<1400?[H({id:0,kind:'pinch',cx:cx-dx,cy:cy-dy,target:'D'}),H({id:1,kind:'pinch',cx:cx+dx,cy:cy+dy,target:'D'})]:[H({id:0,kind:'open',cx:.2}),H({id:1,kind:'open',cx:.8})];},1900);
 need('pair_start',count(ev,'pair_start')===1);need('second hand joined, not refused',!has(ev,'claim_refused'));const sr=ev.filter(e=>e.type==='pair_scale_rotate'),last=sr[sr.length-1];if(process.env.DBG)console.log(sr.map(e=>e.scale.toFixed(2)+'/'+e.rotate.toFixed(2)).join(' '));need('scale grows to about 2.5',last&&last.scale>2.1&&last.scale<2.9);need('rotation about +60 degrees (got '+(last&&last.rotate.toFixed(3))+' rad, first '+(sr[0]&&sr[0].rotate.toFixed(3))+', n='+sr.length+')',last&&Math.abs(last.rotate-Math.PI/3)<.15);need('pair_end',count(ev,'pair_end')===1);need('both released',count(ev,'release')===2&&Object.keys(M.owners).length===0);});
T('a second hand cannot take an object another hand already owns unless it joins as a pair',()=>{const {ev}=run(t=>t<300?[H({id:0,kind:'open'}),H({id:1,kind:'open',cx:.8})]:[H({id:0,kind:'pinch',target:'E'}),H({id:1,kind:'pinch',cx:.8,target:'F'})],900);need('different objects: both claim',count(ev,'pinch')===2);
 const o=run(t=>t<300?[H({id:0,kind:'open'})]:[H({id:0,kind:'pinch',target:'E'})],900);need('single owner',count(o.ev,'pinch')===1);});
/* 9 clap / reset */
T('clap: two open palms closing fast; not while a hand owns an object',()=>{const c=run(t=>{if(t<400)return [H({id:0,kind:'open',cx:.2}),H({id:1,kind:'open',cx:.8})];const u=Math.min(1,(t-400)/200);return [H({id:0,kind:'open',cx:.2+.28*u}),H({id:1,kind:'open',cx:.8-.28*u})];},900);need('one clap',count(c.ev,'clap')===1);
 const n=run(t=>{if(t<400)return [H({id:0,kind:'pinch',cx:.2,target:'G'}),H({id:1,kind:'open',cx:.8})];const u=Math.min(1,(t-400)/200);return [H({id:0,kind:'pinch',cx:.2+.28*u,target:'G'}),H({id:1,kind:'open',cx:.8-.28*u})];},900);need('no clap while one hand owns an object',!has(n.ev,'clap'));
 const s=run(t=>[H({id:0,kind:'open',cx:.4}),H({id:1,kind:'open',cx:.6})],900);need('hands resting close together: no clap',!has(s.ev,'clap'));});
/* 10 tracking loss */
T('tracking loss: release with reason, no throw, recovery cooldown',()=>{const {ev}=run(t=>{if(t<300)return [H({kind:'open'})];if(t<700)return [H({kind:'pinch',target:'H'})];if(t<900)return [H({kind:'pinch',cx:.5+(t-700)/200*.6,target:'H'})];if(t<1000)return [];if(t<1500)return [H({kind:'pinch',cx:1.1,target:'H'})];return [H({kind:'open',cx:1.1})];},1900);
 need('released as tracking_lost',ev.some(e=>e.type==='release'&&e.reason==='tracking_lost'));need('no throw after loss',!has(ev,'throw'));
 const pinches=ev.filter(e=>e.type==='pinch');need('re-pinch only after the recovery cooldown ('+pinches.map(e=>Math.round(e.t)).join(',')+')',pinches.length===2&&pinches[1].t-ev.find(e=>e.type==='tracking_found'&&e.t>1900-1000+0).t>=0);
 const back=ev.filter(e=>e.type==='tracking_found').pop();need('no action within the recovery window',!ev.some(e=>e.t>back.t&&e.t<back.t+240&&['pinch','grasp','swipe','push','summon','clap'].includes(e.type)));});
/* 11 ambiguity and competing actions */
T('a snap in progress blocks pinch; a pinch blocks swipe and push',()=>{const a=run(t=>t<300?[H({kind:'open'})]:[H({kind:'pinch',target:'S',snapping:true})],900);need('snapping blocks pinch',!has(a.ev,'pinch'));
 const b=run(t=>t<300?[H({kind:'open'})]:t<600?[H({kind:'pinch',target:'S'})]:[H({kind:'pinch',cx:.5+(t-600)/300*.6,target:'S',grow:1+(t-600)/300*.5})],1200);need('owner cannot swipe or push',!has(b.ev,'swipe')&&!has(b.ev,'push'));});
T('pinch on empty space claims nothing and fires no object action',()=>{const {ev,M}=run(t=>t<300?[H({kind:'open'})]:[H({kind:'pinch',target:null})],900);need('pinch_empty',has(ev,'pinch_empty'));need('no pinch/drag/release',!has(ev,'pinch')&&!has(ev,'drag_start')&&!has(ev,'release'));need('nothing owned',Object.keys(M.owners).length===0);});
T('partial claw never becomes fist or grasp',()=>{const {ev}=run(t=>t<300?[H({kind:'open'})]:[H({kind:'claw',target:'K'})],1000);need('no fist, no grasp, no pinch',!has(ev,'fist')&&!has(ev,'grasp')&&!has(ev,'pinch'));});
/* 12 hysteresis and debounce */
T('hysteresis: pinch ratio wobbling inside the band does not release or re-trigger',()=>{const {ev}=run(t=>t<300?[H({kind:'open'})]:t<600?[H({kind:'pinch',r:.15,target:'W'})]:[H({kind:'pinch',r:.2+.2*Math.abs(Math.sin(t/90)),target:'W'})],1800);need('one pinch',count(ev,'pinch')===1);need('no release inside the band',!has(ev,'release'));
 const rel=run(t=>t<300?[H({kind:'open'})]:t<600?[H({kind:'pinch',r:.15,target:'W'})]:[H({kind:'pinch',r:.6,target:'W'})],1200);need('release once past the leave threshold',count(rel.ev,'release')===1);});
T('debounce: one noisy pinch frame does nothing',()=>{let n=0;const {ev}=run(t=>{n++;return n===12?[H({kind:'pinch',target:'N'})]:[H({kind:'open'})];},1000);need('no pinch from one frame',!has(ev,'pinch'));});
/* 13 determinism */
T('deterministic: the same input gives the same events',()=>{const f=t=>t<300?[H({kind:'open'})]:t<800?[H({kind:'pinch',target:'Z'})]:t<1200?[H({kind:'pinch',cx:.5+(t-800)/400*.4,target:'Z'})]:[H({kind:'open',cx:.9})];const a=JSON.stringify(run(f,1800).ev),b=JSON.stringify(run(f,1800).ev);need('identical',a===b&&a.length>10);});
for(const [n,r] of results)console.log((r==='ok'?'ok   ':'FAIL ')+n);
console.log(bad.length?'FAIL: '+bad.join('; '):'PASS');process.exit(bad.length?1:0);
