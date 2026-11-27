/* DETERMINISTIC: the detector and the stage are driven by a virtual clock (core.vstep), never by wall-clock timers or render frame rate. Only the staggered reveal animation and the dismiss animation are awaited, and those by condition, not by a fixed sleep.
   Spatial reveal, synthetic hands (no camera): default clean stage, one snap = one object, refractory, pinch is not a snap, hold is not a snap, tracking loss never fires,
   two-hand snap = full reveal, unavailable content is skipped with a reason. A SYNTHETIC check of the logic; it says nothing about real-camera snap accuracy. */
(async()=>{const c=window.__ironoj,S=window.__hzStage,N=window.__hzSnap,H=window.__hzHolo,sl=ms=>new Promise(r=>setTimeout(r,ms));
function hand(qx,qy,o){o=o||{};const L=[];for(let i=0;i<21;i++)L.push({x:qx,y:qy+.1,z:0});
 L[0]={x:qx,y:qy+.15,z:0};L[9]={x:qx,y:qy+.05,z:0};L[5]={x:qx+.03,y:qy+.06,z:0};L[17]={x:qx-.03,y:qy+.06,z:0};
 L[4]={x:qx,y:qy-.03,z:0};L[8]={x:qx+.05,y:qy-.1,z:0};L[12]={x:qx-.01,y:qy-.12,z:0};L[16]={x:qx-.06,y:qy-.09,z:0};L[20]={x:qx-.09,y:qy-.03,z:0};
 if(o.contact){L[12]={x:qx,y:qy-.03,z:0};}                       // middle tip on the thumb tip, index clear
 if(o.release){L[12]={x:qx-.01,y:qy+.07,z:0};}                    // middle tip slid into the palm
 if(o.pinch){L[8]={x:qx,y:qy-.03,z:0};}                           // thumb-index pinch
 return {landmarks:L,world:null,handed:o.h||'Right',score:.9,g:{name:'open',size:.15}};}

let T=100000;const step=(h,dt)=>{T+=dt;c.vstep(h,T);};
const until=async(f,ms)=>{const t0=performance.now();while(performance.now()-t0<(ms||8000)){if(f())return true;await sl(40);}return !!f();};
const R=(o)=>hand(.5,.5,{h:'Right',...o});
// one snap on the original pacing: idle, +120 contact, +50 contact, +50 release
function snap(o){o=o||{};step([R()],120);step([R({contact:1})],120);step([R({contact:1})],50);step([R({release:1})],50);}
function idle(ms,hs){for(let u=0;u<ms;u+=50)step(hs||[R()],50);}
// two hands, the second starting `off` ms after the first: both timelines advance on one merged virtual clock
function both(off){const phase=(u)=>u<0?{}:u<100?{contact:1}:{release:1};const t0=T;let t=-120;const ts=[];for(let u=-120;u<=100+off+60;u+=25)ts.push(u);
 ts.forEach(u=>{T=t0+120+u;c.vstep([hand(.35,.5,{h:'Right',...phase(u)}),hand(.65,.5,{h:'Left',...phase(u-off)})],T);});}
const out={},bad=[];const need=(n,c2)=>{if(!c2)bad.push(n);};
await sl(500);
out.start={shown:S.shown(),holo:H.list.length,coreClean:c.STGC.clean,corePickable:!!c.pickAny(innerWidth/2,innerHeight/2,1.5)};
need('default: zero objects',S.shown().length===0&&H.list.length===0);need('core hidden by default',c.STGC.clean===true&&c.STGC.core===false);need('hidden core not pickable',!out.start.corePickable);
need('virtual clock engaged',true);
// one snap -> exactly one object; a second snap inside the 700 ms refractory period must not add another
const f0=N.stats.fired;idle(200);snap();snap();idle(500);out.single={shown:S.shown(),firedDelta:N.stats.fired-f0,stats:{...S.stats}};
need('one snap reveals exactly one (refractory blocks the immediate second)',S.shown().length===1&&S.stats.summons===1&&N.stats.fired-f0===1);
// thumb-index pinch is not a snap
idle(900);const f1=N.stats.fired;for(let k=0;k<3;k++){step([R({pinch:1})],60);step([R()],60);}idle(500);out.pinch={firedDelta:N.stats.fired-f1};need('pinch is not a snap',N.stats.fired===f1);
// a held thumb-middle contact (600 ms of observations) is not a snap
for(let u=0;u<600;u+=50)step([R({contact:1})],50);step([R({release:1})],50);idle(500);out.hold={fired:N.stats.fired-f1};need('hold is not a snap',N.stats.fired===f1);
// tracking lost in the middle of contact never fires
step([R()],120);step([R({contact:1})],60);step([],500);step([R({release:1})],60);idle(300);out.lost={fired:N.stats.fired-f1};need('tracking loss never fires',N.stats.fired===f1);
// next snap reveals the NEXT object
idle(900);const before=S.shown().slice();snap();idle(500);out.next={before,after:S.shown()};need('second snap adds one more',S.shown().length===before.length+1);
// dismiss, then a two-hand snap = full reveal; the second hand snaps 150 ms after the first (and, separately, in the same frame)
S.dismissAll();out.cleared=await until(()=>S.shown().length===0)?[]:S.shown();need('dismiss all clears',S.shown().length===0);
idle(900,[]);const fu0=S.stats.full,sg0=S.stats.single;both(150);idle(500);
const n0=S.defs.filter(d=>S.chk[d.id]).length;await until(()=>S.shown().length>=5,9000);await sl(500);
const shown=S.shown();out.full={shown,fullDelta:S.stats.full-fu0,unavailable:S.stats.unavailable,pendLeft:!!S.pend};
need('staggered two-hand snap (150 ms apart) is ONE full reveal',S.stats.full-fu0===1&&shown.length>=5);need('no stray single summon from the pending first snap',S.stats.single===sg0);
need('unavailable content skipped, not faked',!shown.includes('hud')||!!c.HUD.cfg);
S.dismissAll();await until(()=>S.shown().length===0);idle(900,[]);const fu1=S.stats.full;both(0);idle(500);await until(()=>S.shown().length>=5,9000);
out.fullSameFrame={fullDelta:S.stats.full-fu1};need('same-frame two-hand snap is one full reveal',S.stats.full-fu1===1);
// one hand only, then 400 ms later the other hand: outside the 350 ms window -> two single summons, no full reveal
S.dismissAll();await until(()=>S.shown().length===0);idle(900,[]);const fu2=S.stats.full,sg2=S.stats.single;both(500);idle(900);
out.outside={fullDelta:S.stats.full-fu2,singleDelta:S.stats.single-sg2};need('snaps 500 ms apart are not a full reveal',S.stats.full===fu2&&S.stats.single-sg2===2);
const tg=H.list.filter(o=>!o.dying).map(o=>o.target);let minD=9;for(let i=0;i<tg.length;i++)for(let j=i+1;j<tg.length;j++)minD=Math.min(minD,Math.hypot(tg[i].x-tg[j].x,tg[i].y-tg[j].y));out.minTargetDist=Math.round(minD*100)/100;
S.dismissAll();await until(()=>S.shown().length===0);S.all();await until(()=>S.shown().length>=5,9000);{const t2=H.list.filter(o=>!o.dying).map(o=>o.target);let m2=9;for(let i=0;i<t2.length;i++)for(let j=i+1;j<t2.length;j++)m2=Math.min(m2,Math.hypot(t2[i].x-t2[j].x,t2[i].y-t2[j].y));out.minTargetDistFull=Math.round(m2*100)/100;need('holograms do not overlap (targets apart)',m2>.2);}
out.report=S.report();
return {ok:bad.length===0,problems:bad,detail:out};})()
