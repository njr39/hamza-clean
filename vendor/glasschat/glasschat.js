/* HAMZA glass chat v1 (28 Nov 2026, BN). A floating liquid-glass chat on the main stage for Hamza and every roster agent.
   Glass: own WebGL layer (three r128 ShaderMaterial) that samples the stage picture behind it, bends it at the rim, splits colour at the rim only (cobalt / ice-cyan),
   adds a drifting top-edge light, a soft glow under the active bubble (in-shader bloom approximation, not a composer pass), film grain and a vignette.
   Motion: spring-eased float, tilt that follows the camera's turn and the pointer, an open that condenses from an orb. The camera is only read, never moved.
   Content: replies are drawn by the shared renderer (vendor/viz/viz.js) and personas come from assets/agents/personas.json, the same two sources the backstage room uses.
   Values: vendor/env/glasschat.settings.json, with drafts kept on this device until 39 presses Lock. Fallback: CSS glass with no WebGL; reduced motion switches float, tilt and the open animation off. */
(function(){
 if(window.HZGLASS||!document.body)return;
 var rooms,rmnote,D={},S={},DEF={},drafts={},undo=[],B=function(){return window.HZGLASS_BRIDGE||null;},
  reduce=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches),
  st={room:(function(){try{return localStorage.getItem("hz-glass-room")||"main";}catch(_){return "main";}})(),open:false,code:"HM",tab:"chat",sig:"",tx:0,ty:0,cx:0,cy:0,vx:0,vy:0,yaw0:null,yawS:0,mx:0,my:0,t0:performance.now(),lastBg:0,gl:null,glow:[.5,.8],phase:"idle"},
  P={},root,slab,cv,thread,pane,input,send,strip,hdr,sample=document.createElement("canvas");
 function $(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
 function num(id){return +(S[id]!=null?S[id]:DEF[id]);}
 function hex(id){return String(S[id]||DEF[id]||"#7FE9FF");}
 function loadSettings(){return fetch("vendor/env/glasschat.settings.json?"+Date.now()).then(function(r){return r.json();}).then(function(j){(j.objects||[]).forEach(function(o){DEF[o.id]=o.default;});}).catch(function(){})
  .then(function(){try{drafts=JSON.parse(localStorage.getItem("hz-glass-draft")||"{}")||{};}catch(_){drafts={};}for(var k in DEF)S[k]=drafts[k]!=null?drafts[k]:DEF[k];});}
 function loadPersonas(){return fetch("assets/agents/personas.json").then(function(r){return r.json();}).then(function(j){(j.agents||[]).forEach(function(a){P[a.code]=a;});}).catch(function(){});}
 function meta(code){var m=window.HAMZA_VIZ?HAMZA_VIZ.meta(code):{name:code,role:"",col:"#9fb3c2",face:""};return m;}
 var CSS="\
.hzg{position:fixed;right:22px;bottom:92px;width:var(--w,380px);height:var(--h,560px);z-index:57;perspective:1100px;font:400 14px/1.45 'Vonca','GE',sans-serif;color:#eef4f7;pointer-events:none;max-height:calc(100vh - 120px)}\
.hzg *{box-sizing:border-box}.hzg [dir=rtl],.hzg .ar{font-family:'GE','Vonca',sans-serif}\
.hzg-slab{position:absolute;inset:0;border-radius:30px;transform-style:preserve-3d;pointer-events:auto;display:flex;flex-direction:column;overflow:hidden;will-change:transform;\
 box-shadow:0 34px 70px -18px rgba(3,10,22,.7),0 10px 28px rgba(14,40,90,.28),inset 0 1px 0 rgba(255,255,255,.18),inset 0 -1px 0 rgba(127,233,255,.12)}\
.hzg.nogl .hzg-slab{background:linear-gradient(160deg,rgba(24,44,64,.82),rgba(10,22,36,.9));backdrop-filter:blur(22px) saturate(150%);border:1px solid rgba(180,221,255,.22)}\
.hzg-gl{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}\
.hzg-in{position:relative;z-index:1;display:flex;flex-direction:column;height:100%;padding:16px 16px 14px;transform:translateZ(18px)}\
.hzg-h{display:flex;align-items:center;gap:11px}\
.hzg-av{width:42px;height:42px;border-radius:50%;flex:0 0 42px;background:#12202c center/cover no-repeat;box-shadow:0 0 0 2px rgba(127,233,255,.55),0 0 18px rgba(127,233,255,.28)}\
.hzg-nm{font-weight:700;font-size:16px;letter-spacing:.01em}.hzg-role{display:inline-block;margin-top:2px;padding:2px 9px;border-radius:99px;font:500 10px/1.4 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:#b4ddff;background:rgba(58,111,176,.28);border:1px solid rgba(127,233,255,.28)}\
.hzg-x{margin-left:auto;width:32px;height:32px;border-radius:50%;border:1px solid rgba(180,221,255,.25);background:rgba(255,255,255,.06);color:#dfeaf2;font-size:17px;cursor:pointer}\
.hzg-orb{position:relative;width:12px;height:12px;border-radius:50%;margin-left:6px;background:#7FE9FF;box-shadow:0 0 10px #7FE9FF;flex:0 0 12px}\
.hzg[data-s=thinking] .hzg-orb{background:#3A6FB0;box-shadow:0 0 12px #3A6FB0;animation:hzgp .9s ease-in-out infinite}.hzg[data-s=speaking] .hzg-orb{background:#ffb454;box-shadow:0 0 12px #ffb454;animation:hzgp .55s ease-in-out infinite}.hzg[data-s=listening] .hzg-orb{animation:hzgp 1.4s ease-in-out infinite}\
@keyframes hzgp{50%{transform:scale(1.7);opacity:.55}}\
.hzg-strip{display:flex;gap:7px;overflow-x:auto;padding:12px 2px 6px;scrollbar-width:none}.hzg-strip::-webkit-scrollbar{display:none}\
.hzg-sb{flex:0 0 34px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(180,221,255,.2);background:#12202c center/cover;cursor:pointer;opacity:.62;color:#b4ddff;font:600 10px 'JetBrains Mono',monospace}\
.hzg-sb.on{opacity:1;box-shadow:0 0 0 2px #7FE9FF,0 0 14px rgba(127,233,255,.45)}\
.hzg-tabs{display:flex;margin:6px 0 8px;padding:3px;border-radius:99px;background:rgba(255,255,255,.07);border:1px solid rgba(180,221,255,.16)}\
.hzg-tab{flex:1;border:0;background:none;color:#a8bccb;padding:7px 0;border-radius:99px;font:600 12px 'Vonca','GE',sans-serif;cursor:pointer;transition:background .25s,color .25s}\
.hzg-tab.on{background:linear-gradient(135deg,rgba(255,255,255,.2),rgba(255,255,255,.08));color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.3)}\
.hzg-body{flex:1;min-height:0;overflow-y:auto;padding:4px 2px;scrollbar-width:thin;scrollbar-color:rgba(127,233,255,.3) transparent}\
.hzg-m{max-width:88%;margin:8px 0;padding:10px 14px;border-radius:20px 20px 20px 8px;background:rgba(255,255,255,.1);border:1px solid rgba(180,221,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);word-wrap:break-word;opacity:0;transform:translateY(10px) scale(.96);animation:hzgin .5s cubic-bezier(.2,.8,.2,1) forwards}\
.hzg-m.me{margin-left:auto;border-radius:20px 20px 8px 20px;background:linear-gradient(135deg,#3A6FB0,#4e9fc0);border-color:rgba(127,233,255,.4);color:#fff}\
.hzg-m.bad{border-color:rgba(255,125,134,.6)}\
.hzg-m time{display:block;margin-top:4px;font:500 10px 'JetBrains Mono',monospace;opacity:.55}\
@keyframes hzgin{to{opacity:1;transform:none}}\
.hzg-pill{flex:0 0 auto!important;display:flex;align-items:center;gap:8px;margin-top:10px;padding:6px 6px 6px 16px;border-radius:99px;background:rgba(10,18,30,.55);backdrop-filter:blur(14px) saturate(140%);-webkit-backdrop-filter:blur(14px) saturate(140%);border:1px solid rgba(180,221,255,.22);box-shadow:0 10px 26px -8px rgba(2,8,18,.65),inset 0 1px 0 rgba(255,255,255,.12);transform:translateZ(10px)}\
.hzg-pill:focus-within{border-color:rgba(58,111,176,.9);box-shadow:0 0 0 2px rgba(58,111,176,.35),0 10px 26px -8px rgba(2,8,18,.65)}\
.hzg-pill input{flex:1;min-width:0;min-height:30px;border:0!important;background:transparent!important;box-shadow:none!important;height:auto!important;padding:6px 0!important;outline:0;color:#F4F7FB;caret-color:#7FE9FF;font:500 14px 'Vonca','GE',sans-serif}.hzg-pill input::placeholder{color:#9fb3c2;opacity:1}\
.hzg-pill input:-webkit-autofill{-webkit-box-shadow:0 0 0 40px #0a121e inset!important;-webkit-text-fill-color:#F4F7FB!important}\
.hzg-rooms{display:flex;gap:6px;margin:4px 0 6px;overflow-x:auto;scrollbar-width:none}.hzg-rooms::-webkit-scrollbar{display:none}\
.hzg-rm{flex:0 0 auto;min-height:44px;padding:0 14px;border-radius:99px;border:1px solid rgba(180,221,255,.2);background:rgba(10,18,30,.5);color:#a8bccb;font:600 12px 'Vonca','GE',sans-serif;cursor:pointer;transition:background .25s,color .25s,border-color .25s}\
.hzg-rm.on{color:#F4F7FB;border-color:rgba(58,111,176,.95);background:linear-gradient(135deg,rgba(58,111,176,.55),rgba(127,233,255,.16))}\
.hzg-rm:focus-visible{outline:2px solid #7FE9FF;outline-offset:2px}\
.hzg-rmnote{margin:0 0 6px;font:500 11px 'Vonca','GE',sans-serif;color:#9fb3c2}\
.hzg-go{width:42px;height:42px;border-radius:50%;border:0;cursor:pointer;color:#fff;font-size:18px;background:linear-gradient(135deg,#3A6FB0,#5EE1FF);box-shadow:0 6px 16px -4px rgba(58,111,176,.8),inset 0 1px 0 rgba(255,255,255,.4)}\
.hzg-go:disabled{opacity:.45;cursor:default}\
.hzg-pers{padding:6px 4px}.hzg-pers h4{margin:12px 0 4px;font:600 10px 'JetBrains Mono',monospace;letter-spacing:.16em;color:#7FE9FF;text-transform:uppercase}.hzg-pers p{margin:0;color:#dbe7f0}\
.hzg-fs{font:500 11px 'JetBrains Mono',monospace;color:#9fb3c2;margin-top:4px}.hzg-file:focus-visible{outline:2px solid #5ee1ff;outline-offset:2px}.hzg-file{min-height:44px}\
.hzg-empty{margin:26px 8px;color:#9fb3c2;text-align:center}\
.hzg-fab{position:fixed;right:26px;bottom:96px;width:58px;height:58px;border-radius:50%;z-index:57;border:1px solid rgba(180,221,255,.35);cursor:pointer;color:#eaf6ff;font:700 12px 'JetBrains Mono',monospace;background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.4),rgba(47,123,255,.35) 45%,rgba(11,23,34,.85));box-shadow:0 14px 34px -10px rgba(47,123,255,.7),inset 0 1px 0 rgba(255,255,255,.4);display:none}\
.hzg-fab.show{display:block;animation:hzgin .5s ease both}\
.hzg.closed{pointer-events:none}.hzg.closed .hzg-slab{pointer-events:none}\
@media(max-width:700px){.hzg{left:10px;right:10px;width:auto;bottom:84px;height:min(var(--h,560px),calc(100vh - 150px))}.hzg-fab{right:14px;bottom:88px}.hzg-go{width:44px;height:44px}}\
@media(prefers-reduced-motion:reduce){.hzg-m{animation-duration:.01s}}";
 var VS="varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
 var FS="precision highp float;varying vec2 vUv;uniform sampler2D uBg;uniform vec2 uRes;uniform float uT,uRef,uRim,uFrost,uGrain,uGlow,uRad,uAlpha;uniform vec3 uTint,uCob,uIce;uniform vec2 uGP;\
float sdb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}\
float h21(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\
void main(){vec2 px=(vUv-.5)*uRes;vec2 hb=uRes*.5;float d=sdb(px,hb,uRad);float aa=1.-smoothstep(-1.,1.,d);if(aa<=0.){gl_FragColor=vec4(0.);return;}\
 float e=2.;vec2 g=vec2(sdb(px+vec2(e,0.),hb,uRad)-sdb(px-vec2(e,0.),hb,uRad),sdb(px+vec2(0.,e),hb,uRad)-sdb(px-vec2(0.,e),hb,uRad));g=normalize(g+1e-5);\
 float edge=1.-smoothstep(0.,uRad*1.5,-d);edge=pow(edge,2.2);\
 vec2 uv=vec2(vUv.x,1.-vUv.y);vec2 off=-g*edge*uRef*3.2;\
 vec3 c;c.r=texture2D(uBg,uv+off*(1.+.35*edge)).r;c.g=texture2D(uBg,uv+off).g;c.b=texture2D(uBg,uv+off*(1.-.35*edge)).b;\
 vec3 bl=(texture2D(uBg,uv+vec2(.012,0.)).rgb+texture2D(uBg,uv-vec2(.012,0.)).rgb+texture2D(uBg,uv+vec2(0.,.012)).rgb+texture2D(uBg,uv-vec2(0.,.012)).rgb)*.25;\
 c=mix(c,bl,.55);c=mix(c,uTint,uFrost);\
 float rim=smoothstep(-2.5,0.,d)*(1.-smoothstep(0.,1.5,d));float rimW=smoothstep(-7.,0.,d);\
 vec3 rc=mix(uCob,uIce,.5+.5*sin(vUv.x*5.+vUv.y*3.+uT*.5));\
 float topl=smoothstep(.0,.5,exp(-pow((vUv.x-fract(uT*.07))*5.,2.)))*smoothstep(.9,1.,vUv.y);\
 float spec=pow(max(0.,dot(g,normalize(vec2(-.4,.9)))),3.)*edge;\
 c+=rc*rimW*uRim*.55+vec3(1.)*rim*uRim*.5+uIce*topl*uRim*.7+vec3(.8,.95,1.)*spec*uRim*.35;\
 float gd=distance(px/uRes+.5,uGP);c+=uCob*uGlow*exp(-gd*gd*14.)*.45+uIce*uGlow*exp(-gd*gd*60.)*.22;\
 c*=1.-.28*smoothstep(.35,.85,distance(vUv,vec2(.5)));\
 c+=(h21(vUv*uRes+uT)-.5)*uGrain;\
 gl_FragColor=vec4(c*aa,mix(.78,.93,uFrost)*aa*uAlpha);}";
 function c3(h){var n=parseInt(String(h).replace("#",""),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];}
 function initGL(){if(!window.THREE)return false;try{var T=THREE,r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true,premultipliedAlpha:true});r.setClearColor(0,0);
   var tex=new T.CanvasTexture(sample);tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;
   var u={uBg:{value:tex},uRes:{value:new T.Vector2(380,560)},uT:{value:0},uRef:{value:.045},uRim:{value:.9},uFrost:{value:.58},uGrain:{value:.035},uGlow:{value:.55},uRad:{value:30},uAlpha:{value:1},
    uTint:{value:new T.Vector3()},uCob:{value:new T.Vector3()},uIce:{value:new T.Vector3()},uGP:{value:new T.Vector2(.5,.8)}};
   var m=new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:FS,transparent:true,depthTest:false,depthWrite:false}),sc=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1),pl=new T.Mesh(new T.PlaneGeometry(2,2),m);
   sc.add(pl);sample.width=96;sample.height=144;sample.getContext("2d").fillStyle="#0a1520";sample.getContext("2d").fillRect(0,0,96,144);
   st.gl={r:r,sc:sc,cam:cam,u:u,tex:tex,m:m,pl:pl};return true;}catch(e){st.gl=null;return false;}}
 function uni(){var g=st.gl,u=g.u;u.uRef.value=num("slab.refraction");u.uRim.value=num("slab.rim");u.uFrost.value=num("slab.frost");u.uGrain.value=num("slab.grain");u.uGlow.value=num("slab.bloom");
  u.uTint.value.fromArray(c3(hex("slab.tint")));u.uCob.value.fromArray(c3(hex("slab.cobalt")));u.uIce.value.fromArray(c3(hex("slab.ice")));}
 function size(){var w=slab.offsetWidth,h=slab.offsetHeight;if(!w||!h)return;var dpr=Math.min(devicePixelRatio||1,2);if(st.gl){st.gl.r.setPixelRatio(dpr);st.gl.r.setSize(w,h,false);st.gl.u.uRes.value.set(w,h);}
  root.style.setProperty("--w",num("slab.width")+"px");root.style.setProperty("--h",num("slab.height")+"px");root.style.translate=num("slab.offx")+"px "+num("slab.offy")+"px";}
 /* called by the stage every frame, right after the picture is drawn */
 function frame(now,stageCv,camera){if(!root)return;var t=(now-st.t0)/1000,dt=Math.min(.05,(now-(st.last||now))/1000||.016);st.last=now;
  if(camera&&camera.position){var yaw=Math.atan2(camera.position.x,camera.position.z);if(st.yaw0===null)st.yaw0=yaw;var dy=yaw-st.yaw0;st.yaw0=yaw;st.yawS+=(dy*60-st.yawS)*.08;}   // the camera's turn this moment, eased; read only
  var k=num("motion.tilt"),tx=reduce?0:Math.max(-k,Math.min(k,st.my*-k*.6+Math.sin(t*.4)*k*.12)),ty=reduce?0:Math.max(-k,Math.min(k,st.mx*k*.8+st.yawS*k*30));
  var sp=90,dm=2*Math.sqrt(sp);st.vx+=((tx-st.cx)*sp-st.vx*dm)*dt;st.cx+=st.vx*dt;st.vy+=((ty-st.cy)*sp-st.vy*dm)*dt;st.cy+=st.vy*dt;   // critically damped spring
  var fl=reduce?0:Math.sin(t*6.2832/Math.max(2,num("motion.period")))*num("motion.float");
  if(st.phase!=="idle"){}
  slab.style.transform="translateY("+fl.toFixed(2)+"px) rotateX("+st.cx.toFixed(2)+"deg) rotateY("+st.cy.toFixed(2)+"deg)";
  if(!st.open||!st.gl)return;
  if(now-st.lastBg>110&&stageCv&&stageCv.width){st.lastBg=now;try{var r=slab.getBoundingClientRect(),kx=stageCv.width/innerWidth,ky=stageCv.height/innerHeight;
    sample.getContext("2d").drawImage(stageCv,Math.max(0,(r.left-30)*kx),Math.max(0,(r.top-30)*ky),Math.max(1,(r.width+60)*kx),Math.max(1,(r.height+60)*ky),0,0,96,144);st.gl.tex.needsUpdate=true;}catch(_){}}
  uni();var u=st.gl.u;u.uT.value=t;u.uGP.value.set(st.glow[0],st.glow[1]);st.gl.r.render(st.gl.sc,st.gl.cam);}
 function tx(el,s){el.textContent=s;return el;}
 function clock(ts){var d=new Date(ts||Date.now());return ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2);}
 function msgs(){var b=B();if(!b)return [];return st.code==="HM"?b.hamza():b.hist(st.code);}
 function structured(t){return /\n\s*#{1,4}\s|\nVISUALS\b|\nSOURCES\b/.test(t)||t.length>420;}
 function setHeader(){var m=meta(st.code),p=P[st.code]||{};hdr.av.style.backgroundImage=m.face?"url("+m.face+")":"none";hdr.av.textContent=m.face?"":st.code;hdr.nm.textContent=m.name;hdr.rl.textContent=m.role||p.role||"";
  hdr.rl.style.display=hdr.rl.textContent?"":"none";[].forEach.call(strip.children,function(b){b.classList.toggle("on",b.dataset.c===st.code);});}
 function buildStrip(){var b=B();if(!b)return;var list=["HM","KR"].concat(b.roster().filter(function(c){return c!=="KR";}));if(strip.dataset.n===list.join())return;strip.dataset.n=list.join();strip.textContent="";
  list.forEach(function(c){var m=meta(c),x=$("button","hzg-sb");x.type="button";x.dataset.c=c;x.title=m.name;if(m.face)x.style.backgroundImage="url("+m.face+")";else x.textContent=c;x.onclick=function(){st.code=c;st.sig="";render(true);};strip.appendChild(x);});}
 function render(force){if(!st.open||!root)return;if(roomRender())return;var b=B(),list=msgs(),sig=st.code+"|"+st.tab+"|"+(st.tab==="files"&&b&&b.files?b.files(st.code).length:0)+"|"+list.length+"|"+(list.length?list[list.length-1].t.length:0);if(sig===st.sig&&!force)return;st.sig=sig;
  buildStrip();setHeader();[].forEach.call(hdr.tabs.children,function(x){x.classList.toggle("on",x.dataset.t===st.tab);});pane.textContent="";
  var m=meta(st.code);
  if(st.tab==="files"){var fl=b.files?b.files(st.code):[];if(!fl.length){pane.appendChild(tx($("p","hzg-empty"),"No files from "+m.name+" yet."));return;}
   fl.slice(0,40).forEach(function(f){var d=$("button","hzg-m hzg-file");d.type="button";d.style.cssText="display:block;width:100%;max-width:100%;text-align:start;cursor:pointer;color:inherit;font:inherit";
    d.appendChild(tx($("strong"),f.name));d.appendChild(tx($("div","hzg-fs"),(f.kind==="file"?"File":"Output")+(f.project?" · "+f.project:"")+(f.status?" · "+f.status:"")+" · "+clock(f.ts)));
    d.onclick=function(){if(f.kind==="file"){if(!b.openFile(f))window.open(b.fileUrl(f),"_blank");}else{pane.textContent="";var bk=$("button","hzg-tab","Back to files");bk.type="button";bk.onclick=function(){st.sig="";render(true);};pane.appendChild(bk);var o=$("div","hzg-m");o.style.maxWidth="100%";o.innerHTML=HAMZA_VIZ.replyHTML(f.text,st.code,{at:f.ts,meta:{name:m.name,role:m.role}});pane.appendChild(o);}};pane.appendChild(d);});return;}
  if(st.tab==="persona"){var p=P[st.code]||{},w=$("div","hzg-pers");w.appendChild(tx($("h4"),"Role"));w.appendChild(tx($("p"),m.role||p.role||""));
   [["in","Takes in"],["out","Hands out"]].forEach(function(f){if(p[f[0]]){w.appendChild(tx($("h4"),f[1]));w.appendChild(tx($("p"),p[f[0]]));}});pane.appendChild(w);return;}
  if(st.tab==="output"){var last=null;for(var i=list.length-1;i>=0;i--)if(!list[i].me&&structured(list[i].t)){last=list[i];break;}
   if(!last){pane.appendChild(tx($("p","hzg-empty"),"No finished output from "+m.name+" yet."));return;}var o=$("div","hzg-m");o.style.maxWidth="100%";o.innerHTML=HAMZA_VIZ.replyHTML(last.t,st.code,{at:last.ts,meta:{name:m.name,role:m.role}});pane.appendChild(o);return;}
  if(!list.length){pane.appendChild(tx($("p","hzg-empty"),"Nothing from "+m.name+" yet. Write below."));st.glow=[.5,.8];return;}
  list.slice(-40).forEach(function(x,i){var d=$("div","hzg-m"+(x.me?" me":"")+(x.bad?" bad":""));d.style.animationDelay=Math.min(i,12)*45+"ms";
   if(x.ux&&window.WSUX){d.className+=" hzg-cardmsg hzg-uxmsg";d.style.maxWidth="100%";d.appendChild(window.WSUX.render());}
   else if(x.card&&window.WSDC){d.className+=" hzg-cardmsg";d.style.maxWidth="100%";d.appendChild(window.WSDC.render(x.card));}
   else if(!x.me&&window.HAMZA_VIZ&&structured(x.t))d.innerHTML=HAMZA_VIZ.replyHTML(x.t,st.code,{at:x.ts,meta:{name:m.name,role:m.role}});
   else{var s=$("span",/[؀-ۿ]/.test(x.t)?"ar":"",x.t);if(/[؀-ۿ]/.test(x.t))d.dir="rtl";d.appendChild(s);}
   d.appendChild(tx($("time"),clock(x.ts)));pane.appendChild(d);});
  pane.scrollTop=pane.scrollHeight;st.glow=[.5,.78];}
 var ROOMS=[["main","Stage main"],["pm","PM Group"],["g1","Group 1"],["g2","Group 2"],["review","Review 48h"]],RK=function(id){return "hz-glass-room-"+id;};
 function roomGet(id){try{return JSON.parse(localStorage.getItem(RK(id))||"[]");}catch(_){return [];}}
 function roomAdd(id,t){var l=roomGet(id);l.push({me:true,t:t,ts:Date.now()});try{localStorage.setItem(RK(id),JSON.stringify(l.slice(-200)));}catch(_){}}

 /* 1 Dec 2026 (WS) BATCHED APPROVAL LIST in the Review room: one list, cards in order. Like / Send back = creative look only, kept as a local draft.
    Spoken-approve items (live, route, spend, logo) get NO button: Tarek says approve out loud. Nothing here approves, sends or publishes. */
 var WSB={d:null,k:"hz-glass-batch-marks"};
 function wsbMarks(){try{return JSON.parse(localStorage.getItem(WSB.k)||"{}");}catch(_){return {};}}
 function wsbSpoken(it){return /SPOKEN/.test(String(it.approval||""));}
 function wsbRender(nm){hdr.nm.textContent="Review: last 48 hours";hdr.rl.textContent="Batched approval";hdr.rl.style.display="";hdr.av.style.backgroundImage="none";hdr.av.textContent="REV";
  rmnote.textContent="Like keeps the look only. Items marked Say approve out loud need your voice. Marks are a local draft, nothing is sent.";
  if(!WSB.d){pane.textContent="";pane.appendChild(tx($("p","hzg-empty"),"Loading the list..."));fetch("/vendor/approvals/batch-48h.json?_="+Date.now(),{cache:"no-store"}).then(function(r){return r.json();}).then(function(j){WSB.d=j;if(st.open&&st.room==="review")render(true);},function(){pane.textContent="";pane.appendChild(tx($("p","hzg-empty"),"The batch list could not load."));});return;}
  var m=wsbMarks(),its=WSB.d.items||[],n=its.length,sp=its.filter(wsbSpoken).length,gr=its.filter(function(i){return !i.file;}).length;pane.textContent="";
  var top=$("div","hzg-m");top.appendChild(tx($("span"),n+" requests. "+sp+" need your spoken approve. "+gr+" have nothing to look at yet."));var a=$("a","hzg-tab","Open full board");a.href="/vendor/approvals/batch-board.html";a.target="_blank";a.rel="noopener";a.style.cssText="display:inline-block;margin-top:6px;min-height:44px;line-height:44px;padding:0 14px";top.appendChild(a);pane.appendChild(top);
  its.forEach(function(it,ix){var c=$("div","hzg-m"),mk=m[it.id];c.style.cssText="border:1px solid rgba(180,221,255,.22);border-radius:14px;padding:10px;margin:8px 0;"+(it.broken?"opacity:.7;":"");
   c.appendChild(tx($("b"),(ix+1)+". "+it.asked));c.appendChild($("br"));
   c.appendChild(tx($("small"),it.owner+" · "+it.date+" · "+it.state+(it.file?"":" · Nothing to look at yet")));
   if(wsbSpoken(it)){var bar=$("div");bar.style.cssText="margin-top:6px;padding:6px 8px;border-left:3px solid #ffb454;color:#ffb454;font-weight:600";bar.textContent="Say approve out loud";c.appendChild(bar);}
   if(it.file){var f=$("a","hzg-tab","Open "+it.file);f.href="/"+String(it.file).replace(/^\/+/,"");f.target="_blank";f.rel="noopener";f.style.cssText="display:inline-block;margin-top:6px;min-height:44px;line-height:44px;padding:0 12px";c.appendChild(f);}
   var row=$("div");row.style.cssText="display:flex;gap:8px;margin-top:8px";
   function mkb(lbl,v){var b=$("button","hzg-tab",lbl);b.type="button";b.style.cssText="min-height:44px;padding:0 16px"+(mk===v?";outline:2px solid #5ee1ff":"");b.onclick=function(){var q=wsbMarks();q[it.id]=q[it.id]===v?undefined:v;try{localStorage.setItem(WSB.k,JSON.stringify(q));}catch(_){}render(true);};return b;}
   if(!it.broken&&/^LIKE/.test(String(it.approval||"")))row.appendChild(mkb("Like","like"));
   row.appendChild(mkb("Send back","back"));
   if(it.broken||wsbSpoken(it)||true)c.appendChild(row);
   if(mk)c.appendChild(tx($("small"),mk==="like"?" Marked like (draft).":" Marked send back (draft). Owner: "+it.owner));
   pane.appendChild(c);});
  st.glow=[.5,.78];}
 function roomRender(){var rid=st.room,nm=(ROOMS.filter(function(r){return r[0]===rid;})[0]||[])[1]||rid;
  [].forEach.call(rooms.children,function(x){var on=x.dataset.r===rid;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on?"true":"false");});
  var grp=rid!=="main";strip.style.display=grp?"none":"";hdr.tabs.style.display=grp?"none":"";rmnote.style.display=grp?"":"none";
  if(!grp)return false;
  if(rid==="review"){wsbRender(nm);return true;}
  hdr.nm.textContent=nm;hdr.rl.textContent="Group room";hdr.rl.style.display="";hdr.av.style.backgroundImage="none";hdr.av.textContent=nm.replace(/[^A-Z0-9]/g,"").slice(0,3)||"G";
  pane.textContent="";var l=roomGet(rid);rmnote.textContent="Room "+rid+". Team activity shows here live. Your notes stay on this screen and are not sent to an agent.";
  if(!l.length)pane.appendChild(tx($("p","hzg-empty"),"No messages in "+nm+" yet. Write below."));
  l.slice(-60).forEach(function(x){var d=$("div",x.me===false?"hzg-m":"hzg-m me"),ar=/[؀-ۿ]/.test(x.t);if(ar)d.dir="rtl";d.appendChild($("span",ar?"ar":"",(x.me===false&&x.who?x.who+": ":"")+x.t));d.appendChild(tx($("time"),clock(x.ts)));pane.appendChild(d);});
  pane.scrollTop=pane.scrollHeight;st.glow=[.5,.78];return true;}
 window.addEventListener("hz-team-files",function(){if(st.open&&st.tab==="files"&&st.room==="main"){st.sig="";render(true);}});
 window.addEventListener("hz-room-feed",function(ev){if(st.open&&st.room!=="main"&&ev.detail&&ev.detail.room===st.room){st.sig="";render(true);}});
 function setRoom(id){st.room=id;try{localStorage.setItem("hz-glass-room",id);}catch(_){}st.sig="";render(true);}
 function submit(){var t=input.value.trim(),b=B();if(st.room&&st.room!=="main"){if(!t)return;roomAdd(st.room,t);input.value="";send.disabled=true;st.sig="";render(true);return;}if(!t||!b)return;if(b.send(st.code,t)){input.value="";send.disabled=true;st.sig="";setTimeout(function(){render(true);},120);}}
 function open(v){st.open=v!==false;root.classList.toggle("closed",!st.open);fab.classList.toggle("show",!st.open);
  if(st.open){var T=num("motion.open");if(!reduce){slab.style.transition="none";slab.style.opacity="0";slab.style.clipPath="circle(28px at calc(100% - 30px) calc(100% - 30px))";void slab.offsetWidth;
    slab.style.transition="opacity "+T*.6+"s ease,clip-path "+T+"s cubic-bezier(.2,.8,.2,1)";slab.style.opacity="1";slab.style.clipPath="circle(150% at calc(100% - 30px) calc(100% - 30px))";setTimeout(function(){slab.style.clipPath="";slab.style.transition="";},T*1000+60);}else slab.style.opacity="1";
   size();st.sig="";render(true);}else{slab.style.opacity="0";}
  try{localStorage.setItem("hz-glass-open",st.open?"1":"0");}catch(_){}}
 var fab;
 function build(){var s=document.createElement("style");s.id="hzg-css";s.textContent=CSS;document.head.appendChild(s);
  root=$("div","hzg closed");root.setAttribute("role","dialog");root.setAttribute("aria-label","Chat");root.dataset.s="idle";slab=$("div","hzg-slab");cv=$("canvas","hzg-gl");cv.setAttribute("aria-hidden","true");slab.appendChild(cv);
  var inn=$("div","hzg-in");hdr={};var h=$("div","hzg-h");hdr.av=$("div","hzg-av");var nb=$("div");hdr.nm=$("div","hzg-nm");hdr.rl=$("span","hzg-role");nb.appendChild(hdr.nm);nb.appendChild(hdr.rl);
  var orb=$("span","hzg-orb");var x=$("button","hzg-x","–");x.type="button";x.setAttribute("aria-label","Minimise");x.onclick=function(){open(false);};h.appendChild(hdr.av);h.appendChild(nb);h.appendChild(orb);h.appendChild(x);inn.appendChild(h);
  rooms=$("div","hzg-rooms");rooms.setAttribute("role","tablist");rooms.setAttribute("aria-label","Chat rooms");ROOMS.forEach(function(r){var b=$("button","hzg-rm",r[1]);b.type="button";b.dataset.r=r[0];b.setAttribute("role","tab");b.onclick=function(){setRoom(r[0]);};rooms.appendChild(b);});inn.appendChild(rooms);rmnote=$("p","hzg-rmnote");rmnote.style.display="none";inn.appendChild(rmnote);
  strip=$("div","hzg-strip");inn.appendChild(strip);
  hdr.tabs=$("div","hzg-tabs");[["chat","Chat"],["output","Output"],["files","Files"],["persona","Persona"]].forEach(function(t){var b=$("button","hzg-tab",t[1]);b.type="button";b.dataset.t=t[0];b.onclick=function(){st.tab=t[0];st.sig="";render(true);};hdr.tabs.appendChild(b);});inn.appendChild(hdr.tabs);
  pane=$("div","hzg-body");pane.setAttribute("role","log");pane.setAttribute("aria-live","polite");inn.appendChild(pane);
  var pill=$("form","hzg-pill");pill.noValidate=true;input=$("input");input.type="text";input.placeholder=String(S["text.title"]||"Message");input.setAttribute("aria-label","Message");input.autocomplete="off";
  send=$("button","hzg-go","↑");send.type="submit";send.disabled=true;send.setAttribute("aria-label","Send");pill.appendChild(input);pill.appendChild(send);
  pill.onsubmit=function(e){e.preventDefault();submit();};input.oninput=function(){send.disabled=!input.value.trim();};input.addEventListener("keydown",function(e){e.stopPropagation();});inn.appendChild(pill);
  slab.appendChild(inn);root.appendChild(slab);document.body.appendChild(root);
  fab=$("button","hzg-fab","HZ");fab.type="button";fab.setAttribute("aria-label","Open chat");fab.onclick=function(){open(true);};document.body.appendChild(fab);
  window.addEventListener("pointermove",function(e){st.mx=(e.clientX/innerWidth-.5)*2;st.my=(e.clientY/innerHeight-.5)*2;},{passive:true});
  window.addEventListener("resize",size);
  var ok=initGL();if(!ok)root.classList.add("nogl");}
 function setVal(id,v,isUndo){if(!(id in DEF))return false;if(!isUndo)undo.push([id,S[id]]);S[id]=v;drafts[id]=v;try{localStorage.setItem("hz-glass-draft",JSON.stringify(drafts));}catch(_){}if(id==="text.title"&&input)input.placeholder=String(v);size();return true;}
 function boot(){if(!B()){setTimeout(boot,500);return;}Promise.all([loadSettings(),loadPersonas(),window.HAMZA_VIZ&&HAMZA_VIZ.ready||0]).then(function(){build();size();
   var was=null;try{was=localStorage.getItem("hz-glass-open");}catch(_){}var want=was!==null?was==="1":(!!S["toggle.openOnLoad"]&&innerWidth>900);open(want);
   setInterval(function(){try{render(false);var s=B().state();root.dataset.s=s==="speaking"?"speaking":s==="thinking"?"thinking":s==="listening"?"listening":"idle";send&&0;}catch(_){}},600);
   window.addEventListener("hz-glass-line",function(){st.sig="";setTimeout(function(){render(true);},80);});});}
 window.HZGLASS={frame:frame,open:open,select:function(c){st.code=c;st.sig="";render(true);},set:function(id,v){return setVal(id,v);},get:function(id){return S[id];},
  undo:function(){var u=undo.pop();return u?setVal(u[0],u[1],true):false;},reset:function(id){delete drafts[id];S[id]=DEF[id];try{localStorage.setItem("hz-glass-draft",JSON.stringify(drafts));}catch(_){}size();return true;},
  objects:function(){return Object.keys(DEF);},state:st};
 boot();
})();
