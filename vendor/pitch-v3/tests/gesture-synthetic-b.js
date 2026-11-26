(async()=>{const c=window.__ironoj,G=window.__hzGesture,$=i=>document.getElementById(i),sl=ms=>new Promise(r=>setTimeout(r,ms));
$('bHud').click();await sl(600);const P=c.HUD.panels[0];
let f=0;const t0=performance.now();(function r(){f++;requestAnimationFrame(r)})();await sl(1000);const fps=f;
function hand(qx,qy,o){o=o||{};const u=o.s||1,L=[];for(let i=0;i<21;i++)L.push({x:qx,y:qy+.1*u,z:0});
 L[0]={x:qx,y:qy+.15*u,z:0};L[9]={x:qx,y:qy+.05*u,z:0};L[5]={x:qx+.03*u,y:qy+.06*u,z:0};L[17]={x:qx-.03*u,y:qy+.06*u,z:0};
 L[4]={x:qx+.08*u,y:qy,z:0};L[8]={x:qx+.04*u,y:qy-.1*u,z:0};L[12]={x:qx-.01*u,y:qy-.12*u,z:0};L[16]={x:qx-.06*u,y:qy-.09*u,z:0};L[20]={x:qx-.09*u,y:qy-.03*u,z:0};
 return {landmarks:L,world:null,handed:'Right',score:.9,g:{name:'open',size:.15}};}
const fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
const r0=P.rect,x=1-r0.x/innerWidth,y=r0.y/innerHeight;G.clear();const out={fps};
for(let i=0;i<8;i++){c.feed([hand(x,y)]);await fr();}
for(const s of [.85,.7,.6,.55,.55]){c.feed([hand(x,y,{s})]);await fr();}
out.push=G.log.map(e=>e.type);
c.feed([]);await sl(1200);G.clear();
for(let i=0;i<6;i++){c.feed([hand(.5,.15)]);await fr();}
for(let i=1;i<=6;i++){c.feed([hand(.5,.15+i*.12)]);await fr();}
await sl(300);out.swipeV=G.log.map(e=>e.type+(e.dir||''));
return out;})()