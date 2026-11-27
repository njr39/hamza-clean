/* Spatial reveal, synthetic hands (no camera): default clean stage, one snap = one object, refractory, pinch is not a snap, hold is not a snap, tracking loss never fires,
   two-hand snap = full reveal, unavailable content is skipped with a reason. A SYNTHETIC check of the logic; it says nothing about real-camera snap accuracy. */
(async()=>{const c=window.__ironoj,S=window.__hzStage,N=window.__hzSnap,H=window.__hzHolo,sl=ms=>new Promise(r=>setTimeout(r,ms));
function hand(qx,qy,o){o=o||{};const L=[];for(let i=0;i<21;i++)L.push({x:qx,y:qy+.1,z:0});
 L[0]={x:qx,y:qy+.15,z:0};L[9]={x:qx,y:qy+.05,z:0};L[5]={x:qx+.03,y:qy+.06,z:0};L[17]={x:qx-.03,y:qy+.06,z:0};
 L[4]={x:qx,y:qy-.03,z:0};L[8]={x:qx+.05,y:qy-.1,z:0};L[12]={x:qx-.01,y:qy-.12,z:0};L[16]={x:qx-.06,y:qy-.09,z:0};L[20]={x:qx-.09,y:qy-.03,z:0};
 if(o.contact){L[12]={x:qx,y:qy-.03,z:0};}                       // middle tip on the thumb tip, index clear
 if(o.release){L[12]={x:qx-.01,y:qy+.07,z:0};}                    // middle tip slid into the palm
 if(o.pinch){L[8]={x:qx,y:qy-.03,z:0};}                           // thumb-index pinch
 return {landmarks:L,world:null,handed:o.h||'Right',score:.9,g:{name:'open',size:.15}};}
async function snap(h,x,y,hold){c.feed(h==='Both'?[hand(x,y,{h:'Right'}),hand(1-x,y,{h:'Left'})]:[hand(x,y,{h})]);await sl(120);
 const ct=()=>h==='Both'?[hand(x,y,{h:'Right',contact:1}),hand(1-x,y,{h:'Left',contact:1})]:[hand(x,y,{h,contact:1})];
 c.feed(ct());await sl(hold||50);c.feed(ct());await sl(hold||50);
 c.feed(h==='Both'?[hand(x,y,{h:'Right',release:1}),hand(1-x,y,{h:'Left',release:1})]:[hand(x,y,{h,release:1})]);await sl(150);}
const out={},bad=[];const need=(n,c2)=>{if(!c2)bad.push(n);};
await sl(500);
out.start={shown:S.shown(),holo:H.list.length,coreClean:c.STGC.clean,corePickable:!!c.pickAny(innerWidth/2,innerHeight/2,1.5)};
need('default: zero objects',S.shown().length===0&&H.list.length===0);need('core hidden by default',c.STGC.clean===true&&c.STGC.core===false);need('hidden core not pickable',!out.start.corePickable);
// one snap -> exactly one object; a second snap fired inside the 700 ms refractory period must not add another
const f0=N.stats.fired;await snap('Right',.5,.5);await snap('Right',.5,.5);await sl(700);out.single={shown:S.shown(),firedDelta:N.stats.fired-f0,stats:{...S.stats}};
need('one snap reveals exactly one (refractory blocks the immediate second)',S.shown().length===1&&S.stats.summons===1&&N.stats.fired-f0===1);
// thumb-index pinch is not a snap
await sl(900);const f1=N.stats.fired;for(let k=0;k<3;k++){c.feed([hand(.5,.5,{pinch:1})]);await sl(60);c.feed([hand(.5,.5)]);await sl(60);}await sl(500);out.pinch={firedDelta:N.stats.fired-f1};need('pinch is not a snap',N.stats.fired===f1);
// a held thumb-middle contact is not a snap
c.feed([hand(.5,.5,{contact:1})]);await sl(500);c.feed([hand(.5,.5,{release:1})]);await sl(500);out.hold={fired:N.stats.fired-f1};need('hold is not a snap',N.stats.fired===f1);
// tracking lost in the middle of contact never fires
c.feed([hand(.5,.5)]);await sl(100);c.feed([hand(.5,.5,{contact:1})]);await sl(60);c.feed([]);await sl(500);c.feed([hand(.5,.5,{release:1})]);await sl(300);out.lost={fired:N.stats.fired-f1};need('tracking loss never fires',N.stats.fired===f1);
// next snap reveals the NEXT object
c.feed([]);await sl(900);const before=S.shown().slice();await snap('Right',.5,.5);await sl(600);out.next={before,after:S.shown()};need('second snap adds one more',S.shown().length===before.length+1);
// two-hand snap = full reveal of everything available
S.dismissAll();await sl(1500);out.cleared=S.shown();need('dismiss all clears',S.shown().length===0);
c.feed([]);await sl(900);await snap('Both',.35,.5);await sl(3500);
const shown=S.shown(),avail=S.defs.filter(d=>S.chk[d.id]).map(d=>d.id);out.full={shown,fullCount:S.stats.full,unavailable:S.stats.unavailable};
need('two-hand snap is a full reveal',S.stats.full>=1&&shown.length>=5);need('unavailable content skipped, not faked',!shown.includes('hud')||!!c.HUD.cfg);
const tg=H.list.filter(o=>!o.dying).map(o=>o.target);let minD=9;for(let i=0;i<tg.length;i++)for(let j=i+1;j<tg.length;j++)minD=Math.min(minD,Math.hypot(tg[i].x-tg[j].x,tg[i].y-tg[j].y));out.minTargetDist=Math.round(minD*100)/100;need('holograms do not overlap (targets apart)',minD>.2);
out.report=S.report();
return {ok:bad.length===0,problems:bad,detail:out};})()
