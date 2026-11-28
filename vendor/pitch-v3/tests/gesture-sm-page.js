/* Fix 03 inside the real page, shadow mode: scripted hands (virtual clock, core.vstep) must produce sm_* events in the real gesture log. SYNTHETIC. */
(async()=>{const c=window.__ironoj,G=window.__hzGesture,sl=ms=>new Promise(r=>setTimeout(r,ms));if(!c||!G||!window.__hzGestureSM||!window.__hzGestureSM.live)return {error:'no gesture log or state machine'};
const T0=[[0,0],[-.35,-.2],[-.6,-.45],[-.8,-.65],[-.95,-.85],[-.3,-.95],[-.32,-1.3],[-.33,-1.55],[-.34,-1.75],[0,-1],[0,-1.4],[0,-1.7],[0,-1.9],[.28,-.95],[.3,-1.3],[.31,-1.55],[.32,-1.72],[.52,-.85],[.57,-1.12],[.6,-1.3],[.62,-1.45]],MC=[5,9,13,17];
const hand=(kind,cx,cy,P)=>{const pts=T0.map(p=>[p[0],p[1]]),curl=(k,m)=>{const b=pts[MC[k]],tx=pts[MC[k]+3][0];if(m==='fist'){pts[MC[k]+1]=[b[0],b[1]-.1];pts[MC[k]+2]=[b[0],b[1]+.1];pts[MC[k]+3]=[b[0],b[1]+.3];}if(m==='claw'){pts[MC[k]+1]=[b[0]+(tx-b[0])*.3,b[1]-.12];pts[MC[k]+2]=[b[0]+(tx-b[0])*.6,b[1]-.2];pts[MC[k]+3]=[tx,b[1]-.28];}};
 if(kind==='fist')[0,1,2,3].forEach(k=>curl(k,'fist'));if(kind==='point')[1,2,3].forEach(k=>curl(k,'fist'));if(kind==='claw')[0,1,2,3].forEach(k=>curl(k,'claw'));
 const L=pts.map(p=>({x:cx+P*p[0],y:cy+P*p[1],z:0}));return {landmarks:L,world:null,handed:'Right',score:.9,g:{name:kind==='point'?'point':kind==='fist'?'fist':'open',size:P}};};
let T=200000;const step=(k,ms)=>{for(let u=0;u<ms;u+=33){T+=33;c.vstep([hand(k,.5,.55,.15)],T);}};
await sl(600);G.clear();
step('open',400);step('point',500);step('open',300);step('claw',300);step('fist',400);step('open',300);c.vstep([],T+=100);await sl(200);
const ty=G.log.map(e=>e.type),sm=ty.filter(t=>/^sm_/.test(t)),has=t=>sm.includes(t);const problems=[];
['sm_tracking_found','sm_point','sm_summon','sm_fist','sm_tracking_lost'].forEach(t=>{if(!has(t))problems.push('missing '+t);});
if(sm.filter(t=>t==='sm_summon').length!==1)problems.push('summon should fire once, got '+sm.filter(t=>t==='sm_summon').length);
return {ok:!problems.length,problems,sm:[...new Set(sm)].join(',')};})()
