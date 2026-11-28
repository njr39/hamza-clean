/* Fix 02 inside the real page: synthetic detections go through the real tracker.publish path (association, One Euro smoothing, anchors, onHands). Needs NOTEST=1 (camera + model started). SYNTHETIC. */
(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<80&&!(window.__hzTrackerState&&window.__hzTrackerState.feed&&window.__hzPerf.counters.inferDone>2);i++)await sl(500);
const st=window.__hzTrackerState;if(!st||!st.feed)return {error:'tracker not started'};
const T0=[[0,0],[-.35,-.2],[-.6,-.45],[-.8,-.65],[-.95,-.85],[-.3,-.95],[-.32,-1.3],[-.33,-1.55],[-.34,-1.75],[0,-1],[0,-1.4],[0,-1.7],[0,-1.9],[.28,-.95],[.3,-1.3],[.31,-1.55],[.32,-1.72],[.52,-.85],[.57,-1.12],[.6,-1.3],[.62,-1.45]];
const bases=[0,0,0,0,0,5,5,5,5,9,9,9,9,13,13,13,13,17,17,17,17];
const lm=(cx,cy,S,curl,mir)=>T0.map((p,i)=>{let x=p[0]*(mir?-1:1),y=p[1];if(i){const b=T0[bases[i]],bx=b[0]*(mir?-1:1);x=bx+(x-bx)*curl;y=b[1]+(y-b[1])*curl;}return {x:cx+S*x,y:cy+S*y,z:0};});
const got=[];const prev=window.__hzHandId.live;let swaps=0,frames=0,maxLabelFlips=0,mapK=[null,null];
const orig=st.hands;
function mk(t,flip){const a=.75-.5*Math.min(1,Math.max(0,(t-.5)/2)),b=.25+.5*Math.min(1,Math.max(0,(t-.5)/2));
 const near=Math.abs(a-b)<.22,lab0=near&&flip?(Math.random()<.5?'Left':'Right'):'Left',lab1=near&&flip?(Math.random()<.5?'Left':'Right'):'Right';
 return {landmarks:[lm(a,.5,.14,1,false),lm(b,.5,.18,.8,true)],worldLandmarks:[],handedness:[[{categoryName:lab0,score:.9}],[{categoryName:lab1,score:.9}]],truth:[a,b]};}
for(let f=0;f<120;f++){const t=f/30,r=mk(t,true);st.feed(r,performance.now());const hs=st.hands||[];frames++;
 hs.forEach(h=>{const k=h.landmarks[0].x>.5?'right-ish':'left-ish';});
 /* the hand that started on the right of the picture (truth 0) must keep one identity for the whole run */
 const wx=h=>h.landmarks[0].x;const truth0=r.truth[0];
 const mine=hs.find(h=>Math.abs(wx(h)-truth0)<.06);if(mine){if(mapK[0]!==null&&mapK[0]!==mine.slot)swaps++;mapK[0]=mine.slot;}
 await sl(33);}
const diag=window.__hzHandId.live&&window.__hzHandId.live.stats;
return {ok:swaps===0&&frames===120,swaps,frames,stats:diag,hasAnchors:!!(st.hands[0]&&st.hands[0].anchors),handed:(st.hands||[]).map(h=>h.handed+':'+h.slot+':idConf'+h.idConf+':q'+h.quality)};})()
