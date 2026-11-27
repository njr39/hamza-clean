(async()=>{const c=window.__ironoj,G=window.__hzGesture,H=window.__hzHolo,sl=ms=>new Promise(r=>setTimeout(r,ms));
const fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
let f=0;(function r(){f++;requestAnimationFrame(r)})();await sl(1000);const fps=f;
function hand(qx,qy,o){o=o||{};const L=[];for(let i=0;i<21;i++)L.push({x:qx,y:qy+.1,z:0});
 L[0]={x:qx,y:qy+.15,z:0};L[9]={x:qx,y:qy+.05,z:0};L[5]={x:qx+.03,y:qy+.06,z:0};L[17]={x:qx-.03,y:qy+.06,z:0};
 if(o.pinch){L[4]={x:qx,y:qy-.02,z:0};L[8]={x:qx,y:qy-.02,z:0};}else{L[4]={x:qx+.08,y:qy,z:0};L[8]={x:qx+.04,y:qy-.1,z:0};}
 L[12]={x:qx-.01,y:qy-.12,z:0};L[16]={x:qx-.06,y:qy-.09,z:0};L[20]={x:qx-.09,y:qy-.03,z:0};
 return {landmarks:L,world:null,handed:o.h||'Right',score:.9,g:{name:o.n||'open',size:.15},slot:o.slot};}
document.getElementById('bGlobe').click();
while(H.list[0].ft<.7)await sl(200);
const o=H.list[0];const scr=()=>{const v=o.g.position.clone().project(c.camera);return [1-((v.x+1)/2),(1-v.y)/2];};
const out={fps};
// A: pinch the globe, drag, release with a flick
G.clear();let [x,y]=scr();c.feed([hand(x,y,{n:'open'})]);for(let i=0;i<4;i++)await fr();c.feed([hand(x,y-.02,{pinch:1,n:'pinch'})]);for(let i=0;i<4;i++)await fr();
const p0=o.g.position.toArray();for(let i=1;i<=6;i++){c.feed([hand(x+i*.03,y-.02,{pinch:1,n:'pinch'})]);await fr();}
const mid=o.g.position.toArray();c.feed([hand(x+.2,y-.02,{n:'open'})]);for(let i=0;i<10;i++)await fr();
out.A={moved:+(mid[0]-p0[0]).toFixed(2),ev:G.log.filter(e=>/grab|release|throw/.test(e.type)).map(e=>e.type+(e.reason?':'+e.reason:'')+(e.speed?'@'+e.speed:'')+(e.target?' '+e.target:'')),vel:o.vel.toArray().map(v=>+v.toFixed(2))};
// B: lost mid-drag => no throw
o.vel.set(0,0,0);o.g.position.set(0,0,.2);o.target.copy(o.g.position);await fr();G.clear();[x,y]=scr();
c.feed([hand(x,y,{n:'open'})]);for(let i=0;i<4;i++)await fr();c.feed([hand(x,y-.02,{pinch:1,n:'pinch'})]);for(let i=0;i<4;i++)await fr();
for(let i=1;i<=6;i++){c.feed([hand(x-i*.04,y-.02,{pinch:1,n:'pinch'})]);await fr();}c.feed([]);for(let i=0;i<6;i++)await fr();
out.B=G.log.filter(e=>/grab|release|throw|lost/.test(e.type)).map(e=>e.type+(e.reason?':'+e.reason:''));out.Bvel=o.vel.length();
// C: two hands scale + twist, then lose one
o.vel.set(0,0,0);o.g.position.set(0,0,.2);o.target.copy(o.g.position);o.scaleT=.95;await sl(800);G.clear();[x,y]=scr();
const A=(dx,p,dy)=>hand(x+dx,y+(dy||0),{h:'Right',pinch:p,n:p?'pinch':'open',slot:0}),B=(dx,p,dy)=>hand(x+dx,y+(dy||0),{h:'Left',pinch:p,n:p?'pinch':'open',slot:1});
c.feed([A(-.04,0),B(.04,0)]);for(let i=0;i<4;i++)await fr();c.feed([A(-.04,1),B(.04,1)]);for(let i=0;i<5;i++)await fr();
const s0=o.scaleT,q0=o.q.clone();for(let i=1;i<=6;i++){c.feed([A(-.04-i*.012,1,-i*.01),B(.04+i*.012,1,i*.01)]);await fr();}
out.C={scale0:+s0.toFixed(2),scaleT:+o.scaleT.toFixed(2),twistDeg:+(2*Math.acos(Math.min(1,Math.abs(q0.dot(o.q))))*57.3).toFixed(1),ev:G.log.filter(e=>/two_hand_start|two_hand_end/.test(e.type)).map(e=>e.type+(e.kind?':'+e.kind:''))};
c.feed([A(-.12,1)]);for(let i=0;i<6;i++)await fr();out.C.afterLoss=+o.scaleT.toFixed(2);out.C.end=G.log.filter(e=>/two_hand_end/.test(e.type)).map(e=>e.kind+' lost='+e.lost);
return out;})()
