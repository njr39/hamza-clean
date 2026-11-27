(async()=>{const c=window.__ironoj,G=window.__hzGesture,sl=ms=>new Promise(r=>setTimeout(r,ms));const fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
document.getElementById('bHud').click();await sl(800);const P=c.HUD.panels[0];
function hand(qx,qy,o){o=o||{};const L=[];for(let i=0;i<21;i++)L.push({x:qx,y:qy+.1,z:0});L[0]={x:qx,y:qy+.15,z:0};L[9]={x:qx,y:qy+.05,z:0};L[5]={x:qx+.03,y:qy+.06,z:0};L[17]={x:qx-.03,y:qy+.06,z:0};
 if(o.pinch){L[4]={x:qx,y:qy-.02,z:0};L[8]={x:qx,y:qy-.02,z:0};}else{L[4]={x:qx+.08,y:qy,z:0};L[8]={x:qx+.04,y:qy-.1,z:0};}L[12]={x:qx-.01,y:qy-.12,z:0};L[16]={x:qx-.06,y:qy-.09,z:0};L[20]={x:qx-.09,y:qy-.03,z:0};
 return {landmarks:L,world:null,handed:'Right',score:.9,g:{name:o.n||'open',size:.15}};}
const out={};
for(const mode of ['flick','lost']){c.feed([]);await sl(300);P.ox=P.oy=0;P.fly=false;P.vx=P.vy=0;G.clear();await fr();const r=P.rect,x=1-r.x/innerWidth,y=r.y/innerHeight;
 c.feed([hand(x,y)]);for(let i=0;i<4;i++)await fr();c.feed([hand(x,y-.02,{pinch:1,n:'pinch'})]);for(let i=0;i<4;i++)await fr();
 for(let i=1;i<=5;i++){c.feed([hand(x+i*.07,y-.02,{pinch:1,n:'pinch'})]);await fr();}
 if(mode==='flick')c.feed([hand(x+.2,y-.02)]);else c.feed([]);
 for(let i=0;i<4;i++)await fr();out[mode]={ev:G.log.filter(e=>/grab|release|throw/.test(e.type)).map(e=>e.type+(e.reason?':'+e.reason:'')+(e.speed?'@'+e.speed:'')),fly:P.fly};}
return out;})()
