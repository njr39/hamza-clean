(async()=>{const c=window.__ironoj,G=window.__hzGesture,$=i=>document.getElementById(i),sl=ms=>new Promise(r=>setTimeout(r,ms));
$('bHud').click();await sl(600);
const P=c.HUD.panels[0];
function hand(qx,qy,o){o=o||{};const u=o.s||1,L=[];for(let i=0;i<21;i++)L.push({x:qx,y:qy+.1*u,z:0});
 L[0]={x:qx,y:qy+.15*u,z:0};L[9]={x:qx,y:qy+.05*u,z:0};L[5]={x:qx+.03*u,y:qy+.06*u,z:0};L[17]={x:qx-.03*u,y:qy+.06*u,z:0};
 if(o.pinch){L[4]={x:qx,y:qy-.02*u,z:0};L[8]={x:qx,y:qy-.02*u,z:0};}else{L[4]={x:qx+.08*u,y:qy,z:0};L[8]={x:qx+.04*u,y:qy-.1*u,z:0};}
 L[12]={x:qx-.01*u,y:qy-.12*u,z:0};L[16]={x:qx-.06*u,y:qy-.09*u,z:0};L[20]={x:qx-.09*u,y:qy-.03*u,z:0};
 return {landmarks:L,world:null,handed:o.h||'Right',score:.9,g:{name:o.n||'open',size:.15},slot:o.slot};}
const at=()=>{const r=P.rect;return [1-r.x/innerWidth,r.y/innerHeight];};
const reset=async()=>{c.feed([]);await sl(250);c.HUD.panels.forEach(p=>{p.shut=false;p.ox=p.oy=0;p.fly=false;p.vx=p.vy=0;p.mul=1;p.rz=0;});G.clear();await sl(150);};
const ev=()=>G.log.map(e=>e.type+(e.reason?':'+e.reason:'')+(e.to?'>'+e.to:'')+(e.dir?'/'+e.dir:'')).filter(s=>!/^state|^hover/.test(s));
const out={};
// 1 hover with a pointing finger
await reset();{const[x,y]=at();for(let i=0;i<12;i++){c.feed([hand(x,y,{n:'point'})]);await sl(30);}out.hover=G.log.filter(e=>e.type==='hover').map(e=>e.target+(e.pointing?' pointing':''));}
// 2 pinch select, drag, release with a fast flick
await reset();{const[x,y]=at();c.feed([hand(x,y,{n:'open'})]);await sl(400);c.feed([hand(x,y,{pinch:1,n:'pinch'})]);await sl(300);for(let i=1;i<=8;i++){c.feed([hand(x+i*.03,y,{pinch:1,n:'pinch'})]);await sl(16);}c.feed([hand(x+.26,y,{n:'open'})]);await sl(300);out.pinchDragThrow=ev();}
// 3 lost mid-drag
await reset();{const[x,y]=at();c.feed([hand(x,y,{n:'open'})]);await sl(400);c.feed([hand(x,y,{pinch:1,n:'pinch'})]);await sl(300);for(let i=1;i<=8;i++){c.feed([hand(x+i*.03,y,{pinch:1,n:'pinch'})]);await sl(16);}c.feed([]);await sl(300);out.lostMidDrag=ev();}
// 4 fist hold closes the panel
await reset();{const[x,y]=at();for(let i=0;i<45;i++){c.feed([hand(x,y,{n:'fist'})]);await sl(30);}out.fist=ev();out.fistShut=P.shut===true;G.reopenAll();}
// 5 push: open palm shrinking
await reset();{const[x,y]=at();for(let i=0;i<10;i++){c.feed([hand(x,y,{n:'open'})]);await sl(30);}for(let i=0;i<14;i++){c.feed([hand(x,y,{n:'open',s:1-i*.03})]);await sl(30);}await sl(100);out.push=ev();out.pushStates=G.log.map(e=>e.type+(e.to?'>'+e.to:'')+(e.target?'@'+e.target:'')).slice(0,8);out.pushFly=!!P.fly||Math.abs(P.ox)+Math.abs(P.oy)>5;}
// 6 thumbs up: asks for review only
await reset();{const[x,y]=at();for(let i=0;i<28;i++){c.feed([hand(x,y,{n:'thumbs_up'})]);await sl(30);}out.thumbs=ev();out.review=G.review;}
// 7 swipes
await sl(900);
await reset();{const[x,y]=at();for(let i=0;i<8;i++){c.feed([hand(.8,.3,{n:'open'})]);await sl(30);}for(let i=1;i<=10;i++){c.feed([hand(.8-i*.045,.3,{n:'open'})]);await sl(18);}await sl(200);out.swipeH=ev();}
await sl(900);await reset();{for(let i=0;i<8;i++){c.feed([hand(.5,.2,{n:'open'})]);await sl(30);}for(let i=1;i<=10;i++){c.feed([hand(.5,.2+i*.05,{n:'open'})]);await sl(18);}await sl(200);out.swipeV=ev();}
// 8 two hands on one panel: scale and twist
await reset();{const[x,y]=at();const A=(dx,dy,pin)=>hand(x+dx,y+dy,{h:'Right',pinch:pin,n:pin?'pinch':'open',slot:0}),B=(dx,dy,pin)=>hand(x+dx,y+dy,{h:'Left',pinch:pin,n:pin?'pinch':'open',slot:1});
 c.feed([A(-.03,0),B(.03,0)]);await sl(400);c.feed([A(-.03,0,1),B(.03,0,1)]);await sl(400);const m0=P.mul;for(let i=1;i<=10;i++){c.feed([A(-.03-i*.008,0,1),B(.03+i*.008,0,1)]);await sl(40);}await sl(250);out.twoHand=ev();out.scaleGrew=P.mul>m0;out.mul=+P.mul.toFixed(2);
 c.feed([A(-.11,0,1)]);await sl(300);out.twoHandLostOne=ev().slice(-2);out.mulAfterLoss=+P.mul.toFixed(2);}
return out;})()
