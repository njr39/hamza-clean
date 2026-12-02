/* node vendor/pitch-v3/tests/hand-gesture.test.cjs : unit test of the pure recogniser on synthetic poses (not real hands) */
require('../hand-gesture.js');const HG=globalThis.HandGesture;const assert=require('assert');
const T0=[[0,0],[-.35,-.2],[-.6,-.45],[-.8,-.65],[-.95,-.85],[-.3,-.95],[-.32,-1.3],[-.33,-1.55],[-.34,-1.75],[0,-1],[0,-1.4],[0,-1.7],[0,-1.9],[.28,-.95],[.3,-1.3],[.31,-1.55],[.32,-1.72],[.52,-.85],[.57,-1.12],[.6,-1.3],[.62,-1.45]];
const MC={i:5,m:9,r:13,p:17};
function pose(curl,thumb){const p=T0.map(a=>[a[0],a[1]]);
 for(const k of 'imrp'){if(curl.includes(k)){const b=p[MC[k]];p[MC[k]+1]=[b[0],b[1]-.1];p[MC[k]+2]=[b[0],b[1]+.1];p[MC[k]+3]=[b[0],b[1]+.3];}}
 if(thumb==='in'){p[3]=[-.3,-.2];p[4]=[.1,-.3];}
 if(thumb==='up'){p[3]=[-.7,-.9];p[4]=[-.85,-1.5];}
 if(thumb==='down'){p[3]=[-.7,.3];p[4]=[-.85,.9];}
 if(thumb==='pinch'){p[4]=[p[8][0]+.05,p[8][1]+.04];}
 return p.map(a=>({x:a[0]*100,y:a[1]*100}));}
const cases=[['open',pose('', 'std'),'open'],['fist',pose('imrp','in'),'fist'],['pinch',pose('','pinch'),'pinch'],['point',pose('mrp','in'),'point'],['peace',pose('rp','in'),'peace'],['thumbs_up',pose('imrp','up'),'thumbs_up'],['three',pose('p','in'),'three'],['rock',pose('mr','in'),'rock'],['thumb down is not thumbs_up',pose('imrp','down'),'none']];
for(const [n,lm,want] of cases){assert.strictEqual(HG.classify(lm),want,n+' -> '+HG.classify(lm));}
/* stability: alternating open/fist every frame never changes current; a real change needs 4 frames */
let S=HG.createStabilizer(),t=0;for(let i=0;i<3;i++)S.step('open',t+=33);assert.strictEqual(S.cur,'none','3 frames are not enough');
S=HG.createStabilizer();for(let i=0;i<4;i++)S.step('open',t+=33);assert.strictEqual(S.cur,'open');
for(let i=0;i<41;i++)S.step(i%2?'fist':'open',t+=33);assert.strictEqual(S.cur,'open','flicker must not change the gesture');
for(let i=0;i<3;i++)S.step('fist',t+=33);assert.strictEqual(S.cur,'open');S.step('fist',t+=33);assert.strictEqual(S.cur,'fist');
S.step('open',t+=33);assert.strictEqual(S.cur,'open','within 150 ms the previous gesture returns at once');
console.log('hand-gesture: all',cases.length,'poses and the stabilizer pass');
