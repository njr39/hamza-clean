  /* ================= v1.26 ENVIRONMENT SCENES: any world, not only a sphere ================= */
  // An environment can carry its own scene file, vendor/env/<id>.js, written by Banna or Wasla while Tarek watches. It stays wired
  // to the main sphere, but its world can be a room, a factory, a city, a timeline or a launch pad. The file is a plain script:
  //   HAMZA_ENV(function (ctx) { ...build into ctx.group...; return { update: function (dt, t) {}, dispose: function () {} }; });
  // ctx gives: THREE (r128, the stage's own), group (placed on the wire), env (id, name, purpose, workflow steps), palette (main, accent),
  // radius (world size, about 4.4), need(["GLTFLoader", "gsap", "cannon", "noise", "objects/Sky.js", ...]) to load the shared libraries
  // in vendor/lib, model("jsc-mission-control-room") for the NASA models in vendor/models/nasa (fitted to the world), card(title, detail)
  // for a glass station card, template("room", opts) for the ready templates in vendor/env/_templates, and stepState(n) for the
  // live state of a workflow step (done, working, asking, next) so stations light up while the agents work.
  var ENVBOOT=Date.now();   // templates are fetched fresh once per page load, so Safari never runs an old copy
  var ENVFN={},ENVLIVE={},ENVLOAD={},SCRIPTS={},TEMPLATES=window.HAMZA_TEMPLATES=window.HAMZA_TEMPLATES||{},ENVSTEPS={},ENVCP={};
  window.HAMZA_ENV=function(fn){var s=document.currentScript,id=s&&s.getAttribute("data-env");if(id&&typeof fn==="function")ENVFN[id]=fn;};
  var LIBS={GLTFLoader:"three-r128/loaders/GLTFLoader.js",DRACOLoader:"three-r128/loaders/DRACOLoader.js",OBJLoader:"three-r128/loaders/OBJLoader.js",STLLoader:"three-r128/loaders/STLLoader.js",FBXLoader:"three-r128/loaders/FBXLoader.js",
    SVGLoader:"three-r128/loaders/SVGLoader.js",RGBELoader:"three-r128/loaders/RGBELoader.js",Sky:"three-r128/objects/Sky.js",Water:"three-r128/objects/Water.js",Reflector:"three-r128/objects/Reflector.js",
    Refractor:"three-r128/objects/Refractor.js",Lensflare:"three-r128/objects/Lensflare.js",MarchingCubes:"three-r128/objects/MarchingCubes.js",RoundedBoxGeometry:"three-r128/geometries/RoundedBoxGeometry.js",
    ConvexGeometry:"three-r128/geometries/ConvexGeometry.js",LightningStrike:"three-r128/geometries/LightningStrike.js",ImprovedNoise:"three-r128/math/ImprovedNoise.js",CSS3DRenderer:"three-r128/renderers/CSS3DRenderer.js",
    Line2:["three-r128/lines/LineSegmentsGeometry.js","three-r128/lines/LineGeometry.js","three-r128/lines/LineMaterial.js","three-r128/lines/LineSegments2.js","three-r128/lines/Line2.js"],
    gsap:"gsap.min.js",MotionPathPlugin:"MotionPathPlugin.min.js",CustomEase:"CustomEase.min.js",cannon:"cannon.min.js",noise:"simplex-noise.js"};
  function envScript(src,attrs){if(SCRIPTS[src]&&!attrs)return SCRIPTS[src];var p=new Promise(function(ok,no){var s=document.createElement("script");s.src=src;s.async=false;
      if(attrs)Object.keys(attrs).forEach(function(k){s.setAttribute(k,attrs[k]);});s.onload=function(){ok(src);};s.onerror=function(){no(new Error("Could not load "+src));};document.head.append(s);});
    if(!attrs)SCRIPTS[src]=p;return p;}
  function envNeed(list){var files=[];(list||[]).forEach(function(n){var f=LIBS[n]||n;(Array.isArray(f)?f:[f]).forEach(function(x){if(/^[\w./-]+\.js$/.test(x)&&x.indexOf("..")<0)files.push("vendor/lib/"+x);});});
    return files.reduce(function(p,f){return p.then(function(){return envScript(f);});},Promise.resolve());}
  function envFit(obj,size){var b=new THREE.Box3().setFromObject(obj),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),m=Math.max(s.x,s.y,s.z)||1,k=size/m;
    obj.scale.multiplyScalar(k);obj.position.sub(c.multiplyScalar(k));return obj;}
  var ENVDRACO=null;
  function envModel(name,size){var n=String(name||"").toLowerCase().replace(/[^a-z0-9-]/g,"");return envNeed(["GLTFLoader","DRACOLoader"]).then(function(){return new Promise(function(ok,no){
      if(!ENVDRACO){ENVDRACO=new THREE.DRACOLoader();ENVDRACO.setDecoderPath("vendor/lib/three-r128/libs/draco/gltf/");}   // most NASA models are Draco-compressed
      var gl=new THREE.GLTFLoader();gl.setDRACOLoader(ENVDRACO);gl.load("vendor/models/nasa/"+n+".glb",function(g){var o=g.scene;o.traverse(function(m){if(m.isMesh){m.castShadow=false;m.receiveShadow=false;}});ok(envFit(o,size||6));},undefined,function(e){no(new Error("Model "+n+" did not load: "+((e&&e.message)||e)));});});});}
  function envCard(title,detail,o){o=o||{};var w=o.w||2.2,h=o.h||1.28,c=document.createElement("canvas");c.width=768;c.height=448;var x=c.getContext("2d");
    x.fillStyle="rgba(20,38,50,0.62)";x.fillRect(0,0,768,448);x.strokeStyle=o.edge||"rgba(180,221,255,0.55)";x.lineWidth=3;x.strokeRect(2,2,764,444);
    x.fillStyle=o.kickColor||"#5ee1ff";x.font="600 28px Vonca,GE,sans-serif";x.fillText(String(o.kicker||"").toUpperCase(),36,52);
    x.fillStyle="#eef4f7";x.font="600 40px Vonca,GE,sans-serif";var y=118,line="";String(title||"").split(" ").forEach(function(wd){if(x.measureText(line+wd).width>690&&line){x.fillText(line,36,y);y+=50;line="";}line+=wd+" ";});x.fillText(line,36,y);
    x.fillStyle="#9fb3c2";x.font="24px Vonca,GE,sans-serif";y+=56;line="";String(detail||"").split(" ").forEach(function(wd){if(y>400)return;if(x.measureText(line+wd).width>690&&line){x.fillText(line,36,y);y+=33;line="";}line+=wd+" ";});if(y<=400)x.fillText(line,36,y);
    var t=new THREE.CanvasTexture(c),m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:.96,side:THREE.DoubleSide,depthWrite:false}));
    envGlassBack(m,w,h);m.userData.repaint=function(nt,nd,no){var r=envCard(nt,nd,no);m.material.map.dispose();m.material.map=r.material.map;m.material.needsUpdate=true;r.geometry.dispose();r.material.dispose();};return m;}
  /* v1.27 glass: every screen in a world is a translucent slab with depth, a lit edge and a ghost layer behind it */
  var ENVGLASSMAT=null;
  function envGlassMat(){if(ENVGLASSMAT)return ENVGLASSMAT;ENVGLASSMAT=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{uC:{value:new THREE.Color(0xb4ddff)}},
      vertexShader:"varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform vec3 uC;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);gl_FragColor=vec4(uC*(.05+.55*f),1.);}"});return ENVGLASSMAT;}
  function envGlassBack(m,w,h){var g=new THREE.Group(),d=.035;
    var slab=new THREE.Mesh(new THREE.BoxGeometry(w+.05,h+.05,d),envGlassMat());slab.position.z=-d/2-.004;g.add(slab);
    var edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w+.05,h+.05,d)),new THREE.LineBasicMaterial({color:0xb4ddff,transparent:true,opacity:.5}));edge.position.z=slab.position.z;g.add(edge);
    m.add(g);var od=m.userData.dispose;m.userData.glassDispose=function(){slab.geometry.dispose();edge.geometry.dispose();edge.material.dispose();};return g;}
  function envGlass(tex,cap,o){o=o||{};var W=o.w||.5,H=o.h||.889,g=new THREE.Group(),base=.16;
    var page=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:tex,toneMapped:false,color:0xebebeb,transparent:true,opacity:.93,side:THREE.DoubleSide}));page.position.y=H/2+base;g.add(page);
    var back=envGlassBack(page,W,H);
    var ghost=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:.14,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));ghost.position.set(.035,H/2+base+.03,-.09);g.add(ghost);
    var cc=document.createElement("canvas");cc.width=512;cc.height=72;var x=cc.getContext("2d");x.fillStyle="rgba(20,38,50,0.66)";x.fillRect(0,0,512,72);x.fillStyle="#eef4f7";x.font="600 30px Vonca,GE,sans-serif";x.fillText(String(cap||"").slice(0,30),18,47);
    var ct=new THREE.CanvasTexture(cc),cm=new THREE.Mesh(new THREE.PlaneGeometry(W,W*72/512),new THREE.MeshBasicMaterial({map:ct,toneMapped:false,transparent:true,side:THREE.DoubleSide}));cm.position.y=.07;g.add(cm);
    g.userData.dispose=function(){page.geometry.dispose();page.material.dispose();ghost.geometry.dispose();ghost.material.dispose();if(tex&&!tex._hzCached)tex.dispose();cm.geometry.dispose();cm.material.dispose();ct.dispose();if(page.userData.glassDispose)page.userData.glassDispose();};
    return g;}
  /* v1.27 each world can carry its own grade (warm for El Batron, cool for UNMADE), eased in while the camera is inside it */
  // v1.40, 18 Nov 2026, Banna (Tarek's live prompt): ONE VOID IN EVERY WORLD. A world's grade is capped here, at the source, before the render
  // loop sees it: warm within -.1 to .1, contrast 1 to 1.06, saturation .94 to 1.06, no lift, no extra vignette, grain at most .035, and
  // bloom left to the render loop's own cap. With these limits the void (BN_VOID, 02-scene.js) moves by about one step in 255 between the
  // core view and any world (by arithmetic, not measured). The scene files (vendor/env/*.js) are not edited; their grade rows are read and capped.
  function bnGradeCap(g){if(!g)return null;var c=function(v,d,lo,hi){v=(typeof v==="number"&&isFinite(v))?v:d;return Math.max(lo,Math.min(hi,v));};
    /* 2 Dec 2026 (39: "real things regardless of our colours"): a world whose grade row says cinema:true keeps a real film grade (wider caps) and the void does not neutralise it */
    if(g.cinema)return {warm:c(g.warm,0,-.35,.35),contrast:c(g.contrast,1,.9,1.3),sat:c(g.sat,1,.75,1.2),lift:c(g.lift,0,-.05,.05),vig:c(g.vig,1,.6,1.4),grain:c(g.grain,.04,0,.08),bloom:g.bloom!=null?c(g.bloom,0,0,1):null,capped:true,cinema:true};
    return {warm:c(g.warm,0,-.1,.1),contrast:c(g.contrast,1,1,1.06),sat:c(g.sat,1,.94,1.06),lift:0,vig:1,grain:g.grain!=null?c(g.grain,.025,0,.035):null,bloom:g.bloom!=null?c(g.bloom,0,0,1):null,capped:true};}
  function envGrade(){if(!HZORB)return null;var a=ENVLIVE[HZORB.id],g=bnGradeCap(a&&a.grade||null);if(g&&BN_SKY_VOID&&!g.cinema){g.warm=0;g.contrast=1;g.sat=1;}return g;}   // v1.48: in the obsidian void a world keeps only its grain and bloom; colour grade is neutral, so the backdrop never shifts on entering one (wsVoidLock, 35-scene-controller.js, holds clear colour, fog, sky and reel tint)
  function envTemplate(name,ctx,opts){var n=String(name||"").replace(/[^a-z0-9-]/gi,"");return (TEMPLATES[n]?Promise.resolve():envScript("vendor/env/_templates/"+n+".js?v="+ENVBOOT)).then(function(){
      if(!TEMPLATES[n])throw new Error("No template called "+n);return TEMPLATES[n](ctx,opts||{});});}
  // workflow step states for an environment, from the live checkpoints of its project
  function envStepState(id,n){var s=ENVSTEPS[id];return s&&s[n-1]?s[n-1]:"next";}
  // the live checkpoint of the brief running in an environment (project name contains the environment's name, or the reverse)
  function envOnCheckpoint(e){if(!e||!e.project)return;var pj=String(e.project).toLowerCase();hzEnvList().forEach(function(en){var nm=String(en.name).toLowerCase();if(pj.indexOf(nm)<0&&nm.indexOf(pj)<0)return;
      hqApi("checkpoint","chain="+encodeURIComponent(e.chainId)).then(function(cp){if(cp&&cp.steps){var k=en.id||en.name;ENVSTEPS[k]=cp.steps.map(function(s){return s.state;});ENVCP[k]=cp;}});});}
  function envMedia(u){return u?withT(BASE+u):"";}
  // the newest real work of an environment (live or finished), fetched when its world loads and every 20 seconds while it is on screen
  function envSeed(en){var k=en.id||en.name;try{hqApi("envcp","env="+encodeURIComponent(en.name)).then(function(cp){if(cp&&cp.steps){var cur=ENVCP[k];if(!cur||String(cp.at||"")>=String(cur.at||"")){ENVCP[k]=cp;ENVSTEPS[k]=cp.steps.map(function(s){return s.state;});}}},function(){});}catch(_){}}
  setInterval(function(){try{Object.keys(ENVLIVE).forEach(function(k){var en=hzEnvList().find(function(x){return (x.id||x.name)===k;});if(en)envSeed(en);});}catch(_){}},20000);
  // called by the world for an environment that has a scene file
  function envScene(e,g,pal){var id=e.id||e.name;g.userData.envId=id;envDrop(id);if(!e.scene||!GL_OK)return;var tag=ENVLOAD[id]=Date.now();
    var ctx={THREE:THREE,group:g,camera:camera,env:{id:id,name:e.name,purpose:e.purpose||"",workflow:e.workflow||[]},palette:{main:pal[0],accent:pal[1]},radius:4.4,
      need:envNeed,model:envModel,phase:function(obj,nums,meta){obj.userData.hzPhase={env:id,nums:[].concat(nums||[]),meta:meta||{}};},checkpoint:function(){return ENVCP[id]||null;},media:envMedia,card:envCard,glass:envGlass,fit:envFit,stepState:function(n){return envStepState(id,n);},template:function(n,o){return envTemplate(n,ctx,o);},
      /* v1.5 (Banna, 21 Nov 2026) the stage's own liquid-glass shell and luminous fibre, handed to scenes so they reuse the shared shaders (03-shaders.js) instead of copying them */
      bnShell:function(front){return glassShellMaterial(front);},bnShellDrop:function(m){var i=glassMats.indexOf(m);if(i>=0)glassMats.splice(i,1);try{m.dispose();}catch(_){}},
      bnFibre:function(curve,radius,hue){return bnFibreMesh(curve,radius,hue);},bnFibreState:function(m,st,hue){return bnTetherState(m,st,hue);},bnFibreDrop:function(mesh){return bnFibreDrop(mesh);}};
    wsTwSettings(id).then(function(m){ctx.env.settings=m;}).then(function(){return envScript(e.scene,{"data-env":id});}).then(function(){if(ENVLOAD[id]!==tag)return;var fn=ENVFN[id];if(!fn)throw new Error("The scene file did not call HAMZA_ENV");
      return Promise.resolve(fn(ctx)).then(function(api){if(ENVLOAD[id]!==tag){try{api&&api.dispose&&api.dispose();}catch(_){}return;}ENVLIVE[id]=api||{};envSeed(e);try{bnMatHook(id,g,ENVLIVE[id],ctx.env.settings);}catch(_){}try{wsSigApply(g,id);}catch(_){}});})
      .catch(function(err){console.warn("Environment "+e.name+": "+err.message);try{toast(L("Environment ","البيئة ")+e.name+L(" could not load its scene: "," مااتحمّلتش: ")+err.message);}catch(_){}});}
  /* v1.62 (Banna, 29 Nov 2026) PBR preset library: vendor/env/materials.js is fetched once and calibrates the materials of whichever world just loaded (values from <id>.settings.json mat.*; off switch mat.enabled; originals are kept and restored). A failure here never stops the world. */
  function bnMatHook(id,g,api,settings){if(!api)return;envScript("vendor/env/materials.js?v="+ENVBOOT).then(function(){if(!window.HZ_MATERIALS||ENVLIVE[id]!==api)return;
      return window.HZ_MATERIALS.attach({THREE:THREE,id:id,group:g,api:api,settings:settings||{},renderer:(typeof renderer!=="undefined"?renderer:null),fetchJson:function(p){return fetch(withT(BASE+"/"+p+"?v="+Date.now()),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;});}});}).catch(function(err){console.warn("Materials "+id+": "+(err&&err.message));});}
  function envLiveIds(){return Object.keys(ENVLIVE).concat(Object.keys(ENVLOAD)).filter(function(k,i,a){return a.indexOf(k)===i;});}
  /* v1.27 an environment can carry a camera film (El Batron Talent): it plays once on arrival, any touch hands the camera back */
  var ENVFILM=null;
  function envFilmStart(id){var a=ENVLIVE[id];if(!a||!a.film||REDUCED)return false;ENVFILM={id:id,t:0};try{if(typeof bnHap!=="undefined"&&bnHap)bnHap.scene();}catch(_){}return true;}   // v1.cine: the take starts with the scene haptic
  function envFilmStop(force){if(!ENVFILM)return;if(ENVFILM.walk&&!force)return;var f=ENVFILM;ENVFILM=null;envFilmLand(f.id);}   // 30 Nov 2026: a walk is locked against touch; only stop, pause or leaving ends it
  function envFilmLand(id){var a=ENVLIVE[id];if(!HZORB||!a)return;var d=camPos.clone().sub(HZORB.P),r=Math.max(3,Math.min(40,d.length()));d.normalize();
    HZORB.r=r;HZORB.th=Math.atan2(d.z,d.x);HZORB.ph=Math.min(1.5,Math.max(.12,Math.acos(Math.max(-1,Math.min(1,d.y)))));HZORB.ly=a.focusY||.3;}
  function envFilmApply(dt){if(!ENVFILM)return null;if(ENVFILM.glide){var G=ENVFILM.glide;ENVFILM.t+=dt;var u=Math.min(1,ENVFILM.t/G.d),e=u*u*u*(u*(u*6-15)+10),gf={pos:G.p0.clone().lerp(G.p1,e),look:G.l0.clone().lerp(G.l1,e),fov:G.f0+(G.f1-G.f0)*e,roll:0};if(u>=1){var gid=ENVFILM.id;ENVFILM=null;camPos.copy(gf.pos);camLook.copy(gf.look);envFilmLand(gid);}return gf;}   // 2 Dec 2026 (BN): click-to-station glide, any touch hands the camera back (envFilmStop)
    var a=ENVLIVE[ENVFILM.id],F=a&&(ENVFILM.walk?a.walk:a.film);if(!HZORB||HZORB.id!==ENVFILM.id||!F){ENVFILM=null;return null;}
    if(!ENVFILM.paused)ENVFILM.t+=dt;if(ENVFILM.stopAt!=null&&ENVFILM.t>=ENVFILM.stopAt)ENVFILM.t=ENVFILM.stopAt;
    var f=F.at(Math.min(ENVFILM.t,F.duration));if(ENVFILM.t>=F.duration){var id=ENVFILM.id;ENVFILM=null;camPos.copy(f.pos);camLook.copy(f.look);envFilmLand(id);return f;}return f;}
  /* 30 Nov 2026 (39): the narrated WALK inside a world. start = glides through every station by itself; step = glides to a station and waits for next. */
  function envWalkCtl(op,n){op=String(op||"start").toLowerCase().replace(/[\s-]+/g,"_");if(!HZORB)return "Go into an environment first.";
    var id=HZORB.id,a=ENVLIVE[id];if(!a||!a.walk||!a.walkStations)return HZORB.name+" has no walk yet.";
    var S=a.walkStations,W=ENVFILM&&ENVFILM.walk?ENVFILM:null,at=function(i){return S[Math.max(0,Math.min(S.length-1,i))];};
    var cur=function(){if(!W)return 0;for(var i=0;i<S.length;i++)if(W.t<=S[i].c+1e-6)return i;return S.length-1;};
    var say=function(i,x){var s=at(i);return "Walking "+HZORB.name+": station "+s.n+" of "+S.length+", "+s.title+(x?"; "+x:"")+".";};
    if(/^(start|auto|step|manual|goto|go_to|from|station)$/.test(op)){var k=parseInt(n,10),i0=isFinite(k)&&k>=1?Math.min(S.length,k)-1:0,st=/^(step|manual)$/.test(op);
      ENVFILM={id:id,t:i0?at(i0).a:0,walk:true,paused:false,step:st,stopAt:st?at(i0).c:null};try{if(typeof bnHap!=="undefined"&&bnHap)bnHap.scene();}catch(_){}
      return say(i0,st?"it glides there and waits; call walk next for the following station":"it glides on by itself, about "+Math.round(at(0).c-at(0).a)+" seconds a station");}
    if(!W)return "No walk running. Use walk start or walk step.";
    if(op==="pause"||op==="hold"){W.paused=true;return "Walk paused at station "+at(cur()).n+".";}
    if(op==="resume"||op==="play"||op==="continue"){W.paused=false;if(W.step)W.stopAt=at(cur()).c;return say(cur(),"moving again");}
    if(op==="next"){var c=cur();if(c>=S.length-1&&W.t>=at(c).b)return "Already at the last station.";var i=Math.min(S.length-1,W.t<at(c).b?c:c+1);W.t=Math.max(W.t,i>c?at(c).c:W.t);W.paused=false;if(W.step)W.stopAt=at(i).c;return say(i,"gliding there");}
    if(op==="prev"||op==="back"){var j=Math.max(0,cur()-1);W.t=at(j).a;W.paused=false;if(W.step)W.stopAt=at(j).c;return say(j);}
    if(op==="stop"||op==="end"){envFilmStop(true);return "Walk stopped; the camera is free.";}
    if(op==="status"||op==="where")return say(cur(),W.paused?"paused":(W.stopAt!=null&&W.t>=W.stopAt?"waiting here for next":"moving"));
    return "Walk: start, step, next, prev, pause, resume, stop.";}
  function envCollide(pos){var a=HZORB&&ENVLIVE[HZORB.id];if(!a||!a.collide)return;try{var q=a.collide(pos);if(q)pos.copy(q);}catch(_){}}   // Rev 1: a world may keep the camera out of its solids
  function envDrop(id){var a=ENVLIVE[id];delete ENVLIVE[id];delete ENVLOAD[id];if(a&&a.dispose)try{a.dispose();}catch(_){}}
  function envTick(dt,t){Object.keys(ENVLIVE).forEach(function(k){var a=ENVLIVE[k];if(a&&a.update)try{a.update(dt,t);}catch(err){console.warn("Environment "+k+": "+err.message);delete ENVLIVE[k];}});}
  try{window.__hamza=window.__hamza||{};Object.assign(window.__hamza,{envLive:function(){return Object.keys(ENVLIVE);},envSteps:function(id,states){if(Array.isArray(states))ENVSTEPS[id]=states.map(String);return ENVSTEPS[id]||[];},envCheckpoint:function(id,cp){if(cp)ENVCP[id]=cp;return ENVCP[id]||null;},envNeed:envNeed,envModel:envModel});}catch(_){}

  /* ---------- v1.26 inside an environment: click a phase, see its output; the progress bar; the way back ---------- */
  function envPickAt(rc){if(!envGroup)return null;var hits=rc.intersectObject(envGroup,true).filter(function(h){var o=h.object;while(o){if(o.visible===false||(o.userData&&o.userData.noPick))return false;o=o.parent;}return true;});   // v1.27 hidden parts (a world's sky, its city) never catch a click
    for(var i=0;i<hits.length;i++){var o=hits[i].object,ph=null,eid=null;while(o){if(!ph&&o.userData&&o.userData.hzPhase)ph=o.userData.hzPhase;if(o.userData&&o.userData.envId){eid=o.userData.envId;break;}o=o.parent;}
      if(ph)return {kind:"phase",env:ph.env,phase:ph,distance:hits[i].distance};
      if(eid)return {kind:"env",env:eid,distance:hits[i].distance};}
    // the environment's own wrapper group (no scene yet): find which env the hit belongs to
    for(var j=0;j<hits.length;j++){var en=hzEnvList().find(function(x){var p=hits[j].object;while(p){if(p===x.g)return true;p=p.parent;}return false;});if(en)return {kind:"env",env:en.id||en.name,distance:hits[j].distance};}
    return null;}
  function envGlideTo(id,num){try{var a=ENVLIVE[id];if(!a||!a.stationShot||REDUCED||!HZORB||HZORB.id!==id)return false;var sh=a.stationShot(num);if(!sh)return false;
    ENVFILM={id:id,t:0,glide:{d:1.7,p0:camPos.clone(),l0:camLook.clone(),p1:sh.pos,l1:sh.look,f0:camera.fov,f1:sh.fov||44}};return true;}catch(_){return false;}}   // 2 Dec 2026 (BN): eased glide from wherever the camera is to the clicked station
  function envPicked(h){var en=hzEnvList().find(function(x){return (x.id||x.name)===h.env;});if(!en)return;try{if(typeof bnHap!=="undefined"&&bnHap)bnHap.tap();}catch(_){}
    if(!HZORB||HZORB.id!==(en.id||en.name)){if(en.scene)hzOrbEnter(en);else hzFly(en.name);}
    if(h.kind==="phase"){try{envGlideTo(en.id||en.name,(h.phase.nums||[])[0]);}catch(_){}envPhaseOpen(en,h.phase);}}
  function envEl(id,cls){var el=$(id);if(!el){el=document.createElement("div");el.id=id;el.className=cls||"";document.body.append(el);}return el;}
  function envHudShow(o){var el=envEl("envhud");el.classList.remove("show");return;   /* 30 Nov 2026 (39): the world header card (name, progress, Back, "Tap a station") never shows in any environment. Leave with the Worlds menu, a palm swipe or "leave". */
    if(!o){el.classList.remove("show");return;}
    el.innerHTML='<div class="eh"><b></b><span class="st"></span><button type="button" class="bk">'+L("Back","ارجع للمسرح")+'</button></div>'+
      '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="'+L("Progress","التقدم")+'"><i></i></div>'+   // v2.0 the bar envHudTick fills (it was never drawn, so the tick threw before writing the status)
      '<div class="hint">'+L("Tap a station to see its steps","دوس على أي محطة عشان تشوف خطواتها")+'</div>';
    el.querySelector("b").textContent=o.name;el.querySelector(".bk").onclick=function(){hzOrbLeave();};el.classList.add("show");envHudTick();}
  function envHudTick(){var el=$("envhud");if(!el||!el.classList.contains("show")||!HZORB)return;var cp=ENVCP[HZORB.id],st=el.querySelector(".st"),bar=el.querySelector(".bar"),fill=bar&&bar.querySelector("i");if(!st)return;
    var pct=cp&&cp.total?Math.round(100*cp.done/cp.total):0,cur=cp&&cp.steps?cp.steps.find(function(s){return s.state==="working"||s.state==="asking";}):null;
    st.textContent=cp?(cp.done+" / "+cp.total+L(" done"," خلص")+(cur?" · "+cur.name+(cur.state==="asking"?L(" needs you"," محتاجك"):L(" working"," شغال")):"")):L("No brief running here yet","مفيش brief شغال هنا لسه");
    if(fill){fill.style.width=pct+"%";bar.setAttribute("aria-valuenow",pct);bar.classList.toggle("ask",!!cur&&cur.state==="asking");}}
  setInterval(function(){try{envHudTick();}catch(_){}},1000);
  var ENVREFREQ=0;
  var UNMADE_QUESTIONS=[
    ["What do you already have?","ما المتوفر لديك بالفعل؟"],
    ["What are we creating this campaign for?","ما العلامة أو المنتج الذي ننشئ هذه الحملة له؟"],
    ["What should this campaign achieve?","ما الذي يجب أن تحققه هذه الحملة؟"],
    ["Who should this speak to?","من الجمهور الذي يجب أن تخاطبه؟"],
    ["What should people understand or remember?","ما الذي تريد أن يفهمه الناس أو يتذكروه؟"],
    ["What kind of campaign world should we build?","ما نوع العالم الذي تريد بناءه للحملة؟"],
    ["Which creative energy feels right?","ما الطابع الإبداعي المناسب؟"],
    ["How should the story be told?","كيف ينبغي أن تُروى القصة؟"],
    ["How should the film look and move?","كيف ينبغي أن يبدو الفيلم ويتحرك؟"],
    ["Choose the visual feel.","اختر الإحساس البصري."],
    ["What should appear in the world?","ما الذي ينبغي أن يظهر في العالم؟"],
    ["Who should appear in the campaign?","من ينبغي أن يظهر في الحملة؟"],
    ["How should the people feel visually?","كيف تريد أن يبدو الأشخاص بصرياً؟"],
    ["What environment should the campaign live in?","ما البيئة المناسبة للحملة؟"],
    ["Choose your brand look.","اختر الشكل البصري لعلامتك."],
    ["What do you want to receive?","ما المخرجات التي تريد استلامها؟"],
    ["When do you need the first concept?","متى تحتاج إلى التصور الأول؟"]
  ];
  function envPhaseClose(){ENVREFREQ++;var el=$("envph");if(el)el.classList.remove("show");}
  function envReferences(el,en,nums,request){
    if(!((en.id==="unmade"&&nums.indexOf(6)>=0)||(en.id==="elgenerator"&&nums.indexOf(5)>=0)))return;
    var box=document.createElement("details");box.className="envrefs";
    var sum=document.createElement("summary");sum.textContent=L("Reference library · unreviewed candidates","مكتبة المراجع · مرشحات غير مراجعة");box.append(sum);
    var content=document.createElement("div");box.append(content);el.querySelector(".mwbody").append(box);
    var loaded=false;
    box.addEventListener("toggle",function(){if(!box.open||loaded)return;loaded=true;content.textContent=L("Loading references…","جارٍ تحميل المراجع…");
      fetch(BASE+"/vendor/env/unmade-images.manifest.json",{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(function(data){
        if(request!==ENVREFREQ)return;
        if(!data||!Array.isArray(data.assets))throw new Error("Invalid manifest");
        var matches=data.assets.filter(function(a){return Array.isArray(a.targets)&&a.targets.some(function(t){return t.environment===en.id&&nums.indexOf(t.step)>=0;});});
        content.textContent="";var note=document.createElement("p");note.textContent=L("Candidates only; not approved or assigned to a creative use.","مرشحات فقط؛ لم تُعتمد أو تُخصص لاستخدام إبداعي.");content.append(note);
        if(!matches.length){note.textContent=L("No references are mapped to this node.","لا توجد مراجع مرتبطة بهذه العقدة.");return;}
        var grid=document.createElement("div");grid.className="envrefgrid";content.append(grid);
        matches.forEach(function(a){if(typeof a.url!=="string"||a.url.indexOf("/vendor/env/unmade-images/")!==0)return;
          var link=document.createElement("a");link.href=BASE+a.url;link.target="_blank";link.rel="noopener noreferrer";
          var img=document.createElement("img");img.loading="lazy";img.alt="";
          var label=document.createElement("span");label.textContent=a.label||a.filename;img.onerror=function(){img.remove();label.textContent=a.filename+" · "+L("unavailable; run the library sync","غير متاحة؛ شغّل مزامنة المكتبة");};img.src=BASE+a.url;link.append(img,label);grid.append(link);
        });
      }).catch(function(err){if(request!==ENVREFREQ)return;loaded=false;content.textContent=L("Reference library unavailable: ","مكتبة المراجع غير متاحة: ")+err.message;});
    });
  }
  function envPhaseOpen(en,ph){if(en.id==="elbatron-talent"&&window.__hamza&&__hamza.batronGame){try{__hamza.batronGame({op:"open",phase:(ph.nums||[])[0]});var o=$("envph");if(o)o.classList.remove("show");return;}catch(_){}}   // 29 Nov 2026 WS: El Batron stations open the game screens, not the text panel
  var el=envEl("envph","mw hq"),cp=ENVCP[en.id||en.name],wf=en.workflow||[],m=ph.meta||{};
    var refRequest=++ENVREFREQ;
    var word={done:L("Done","خلص"),working:L("Working","شغال"),asking:L("Needs you","محتاجك"),stopped:L("Stopped","وقف"),blocked:L("Blocked","معطّل"),next:L("Next","الجاي")};
    var rows=ph.nums.map(function(n){var w=wf[n-1]||{},s=cp&&cp.steps?cp.steps[n-1]:null,state=s?s.state:"next";
      return '<div class="pr k-'+state+'"><div class="th">'+(s&&s.thumb?'<img alt="" src="'+hqE(withT(BASE+s.thumb))+'">':'<i>'+n+'</i>')+'</div><div class="tx"><b>'+hqE(w.title||("Step "+n))+'</b><small>'+hqE((w.agent?w.agent+" · ":"")+(word[state]||word.next))+'</small>'+
        (s&&s.headline?'<p>'+hqE(s.headline)+'</p>':w.detail?'<p>'+hqE(w.detail)+'</p>':'')+(s&&s.pdf?'<button type="button" class="hqbtn op" data-pdf="'+hqE(s.pdf)+'">'+L("Open the output","افتح الشغل")+'</button>':'')+'</div></div>';}).join("");
    var pct=cp&&cp.total?Math.round(100*cp.done/cp.total):0;
    el.innerHTML='<header class="mwh"><div class="tt"><b></b><span class="sub"></span></div><button type="button" class="mwb x" aria-label="'+L("Close","اقفل")+'">×</button></header>'+
      '<div class="mwbody"><div class="envbar"><i style="width:'+pct+'%"></i></div><div class="envrows">'+rows+'</div></div>';
    el.querySelector(".tt b").textContent=m.title||en.name;el.querySelector(".sub").textContent=en.name+" · "+pct+"%";
    el.querySelector(".x").onclick=envPhaseClose;
    el.querySelectorAll(".op").forEach(function(b){b.onclick=function(){hqOpen("viewer",{file:{name:(m.title||"output")+".pdf",url:b.getAttribute("data-pdf")},project:(cp&&cp.project)||en.name},"tarek");};});
    if(en.id==="unmade"&&ph.nums.indexOf(2)>=0){var q=document.createElement("details");q.className="envquestions";
      var qs=document.createElement("summary");qs.textContent=L("17 intake questions · draft","أسئلة البداية الـ١٧ · مسودة");q.append(qs);
      var qnote=document.createElement("p");qnote.textContent=L("Atlas wording; not yet compared with the SOP. Arabic is a proposed translation. Answers are not collected here.","نص الأطلس لم يُقارن بعد بإجراءات العمل. الترجمة العربية مقترحة. لا تُجمع الإجابات هنا.");q.append(qnote);
      var list=document.createElement("ol");UNMADE_QUESTIONS.forEach(function(item,i){var li=document.createElement("li");li.textContent="UB"+String(i).padStart(2,"0")+" · "+L(item[0],item[1]);list.append(li);});q.append(list);el.querySelector(".mwbody").append(q);}
    envReferences(el,en,ph.nums,refRequest);
    el.classList.add("show");}
  try{Object.assign(window.__hamza,{envPickAt:envPickAt,envPicked:envPicked,envPhaseOpen:function(id,n){var en=hzEnvList().find(function(x){return (x.id||x.name)===id;});if(en)envPhaseOpen(en,{nums:[].concat(n),meta:{}});},orbLeave:function(){hzOrbLeave();},playFilm:function(){return HZORB?envFilmStart(HZORB.id):false;},filmOn:function(){return !!ENVFILM;},envScreen:function(){return hzEnvList().map(function(e){var v=e.g.getWorldPosition(new THREE.Vector3());v.y+=.5;v.project(camera);return {name:e.name,x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight,z:v.z};});},filmSeek:function(t){if(ENVFILM)ENVFILM.t=+t||0;return !!ENVFILM;}});}catch(_){}
  // Hamza opens a phase by its step number or its name: envPhaseCmd("UNMADE", "storyboard") or ("UNMADE", 5)
  function envPhaseCmd(envName,which){var en=hzFindEnv(envName)||(HZORB?hzEnvList().find(function(x){return (x.id||x.name)===HZORB.id;}):null);if(!en)return "Say which environment.";
    var wf=en.workflow||[],q=String(which==null?"":which).toLowerCase().trim(),n=parseInt(q,10);
    if(!(n>=1&&n<=wf.length)){n=0;wf.some(function(w,i){var t=String(w.title||"").toLowerCase();if(q&&(t.indexOf(q)>=0||q.indexOf(t)>=0||(w.agent&&String(w.agent).toLowerCase()===q))){n=i+1;return true;}return false;});}
    if(!n)return "No phase called "+which+" in "+en.name+". Phases: "+wf.map(function(w,i){return (i+1)+". "+w.title;}).join(", ");
    if(en.scene&&(!HZORB||HZORB.id!==(en.id||en.name)))hzOrbEnter(en);
    envPhaseOpen(en,{nums:[n],meta:{title:wf[n-1].title}});var cp=ENVCP[en.id||en.name],s=cp&&cp.steps?cp.steps[n-1]:null;
    return "Phase "+n+" of "+en.name+": "+wf[n-1].title+(s?" ("+s.state+(s.headline?": "+s.headline:"")+")":" (not started)")+". Its card is open on screen.";}
