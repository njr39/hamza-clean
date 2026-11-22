  /* ================= v1.47 SCENE CONTROLLER + VOID LOCK (Banna, 19 Nov 2026, Tarek's live prompt) ================= */
  // window.HamzaScene.set("orbital" | "grid" | "constellation" | "studio") re-lays the 19 agent nodes live, no reload.
  // The node position is n.dir * n.rad (18-render-loop.js); this file eases n.dir / n.rad toward the layout target each frame.
  // n.sc.rest stays the node's original spot, so the tether tip (uEndOffset * pow(uv.x,1.35) in 03-shaders.js) follows the node wherever it goes.
  // wsScTick and wsVoidLock are the two hooks the render loop already calls (18-render-loop.js, v1.47); the ws names are kept so that call site did not change.
  // v1.50 PER-ENVIRONMENT MODES (Banna, 19 Nov 2026, Tarek's zero-stop order): the mode is no longer one global. BNSC.by maps world id -> mode ("sphere" is the main Karsa core and its 19 nodes).
  // BNSC.id is the SPHERE's own mode: it alone drives the 19-node layout, so a button pressed inside UNMADE never moves the sphere (BNSC.gen only changes when the sphere's mode changes).
  // The active world is the one the camera is inside (HZORB, 26-hamza-control.js); outside every world it is "sphere". Each world file reads only its own mode through HamzaScene.getFor(id).
  var BNSC={id:"studio",list:["orbital","grid","constellation","studio"],gen:1,tgGen:0,tg:null,shell:1,key:"hamza.scene",keyMap:"hamza.scene.byenv",by:{sphere:"orbital",unmade:"studio",elbatron:"orbital"},envSeen:null};
  try{var bnScSaved=localStorage.getItem(BNSC.key);/* sphere-only (21 Nov): saved scene ignored */}catch(_){}   // the old global value becomes the sphere's own
  try{var bnScMap=JSON.parse(localStorage.getItem(BNSC.keyMap)||"null");if(false&&bnScMap)Object.keys(bnScMap).forEach(function(k){if(BNSC.list.indexOf(bnScMap[k])>=0)BNSC.by[k]=bnScMap[k];});}catch(_){}
  BNSC.id=BNSC.by.sphere;
  function bnScEnv(){var h=null;try{h=(typeof HZORB!=="undefined"&&HZORB)?HZORB.id:null;}catch(_){}return h?String(h).toLowerCase():"sphere";}
  function bnScKey(e){e=String(e||"sphere").toLowerCase();if(e in BNSC.by)return e;var ks=Object.keys(BNSC.by);for(var i=0;i<ks.length;i++)if(ks[i]!=="sphere"&&e.indexOf(ks[i])>=0)return ks[i];return e;}   // "elbatron-talent" resolves to the "elbatron" slot
  function bnScGet(e){var k=bnScKey(e);return BNSC.by[k]||"orbital";}
  function bnScTargets(id,keys){
    var out={},N=keys.length;
    keys.forEach(function(k,i){var n=nodes[k],v=new THREE.Vector3();
      if(id==="grid"){var cols=Math.max(1,Math.ceil(Math.sqrt(N*1.5))),rows=Math.max(1,Math.ceil(N/cols)),c=i%cols,r=Math.floor(i/cols);
        v.set((c-(cols-1)/2)*3.6,-5.2,(r-(rows-1)/2)*3.6);}                                   // a flat floor grid under the core
      else if(id==="constellation"){var ga=i*2.399963,rr=R*(.55+.55*((i*.7548776)%1)),yy=(((i*.6180339)%1)-.5)*R*1.1;
        v.set(Math.cos(ga)*rr,yy,Math.sin(ga)*rr);}                                            // an irregular, graph-like cloud, deterministic per index
      else if(id==="studio"){var tier=i%2,cnt=Math.max(1,tier?Math.floor(N/2):Math.ceil(N/2)),j=Math.floor(i/2),a=(j/cnt)*Math.PI*2+tier*Math.PI/cnt,rad=tier?R*1.28:R*.86;
        v.set(Math.cos(a)*rad,tier?2.4:-.6,Math.sin(a)*rad);}                                  // two tiers round the core, like a stage with a gallery
      else v.copy(n.sc.rest);                                                                   // orbital: the Fibonacci sphere it was built on
      out[k]=v;});
    return out;}
  // v1.50 WORLD STYLER (Banna, 19 Nov 2026): every built world that does not read its own mode (unmade.js does, through getFor) is styled here from ITS OWN entry in BNSC.by only.
  // It touches only objects inside that world's group (env.g): stations (objects tagged hzPhase, or glass cards with userData.repaint) move by an eased offset from their own base spot,
  // lights scale their intensity, flat floor meshes / grid helpers scale their opacity. A world in orbital has offset 0 and factor 1, so it is exactly as its scene file built it.
  // Offsets are applied as deltas, so a scene file that nudges a station's y each frame still works. Nothing is shared between worlds; the sphere's nodes are not touched here.
  var BNENV={cache:{},LF:{orbital:1,grid:1.12,constellation:.65,studio:1.35},FF:{orbital:1,grid:1.6,constellation:.3,studio:1.5}};
  function bnEnvScan(en){var c=BNENV.cache[en.id];if(c&&c.g===en.g&&Date.now()-c.at<1500)return c;
    var st=[],li=[],fl=[];en.g.traverse(function(o){var u=o.userData||{};
      if(u.hzPhase||u.repaint)st.push(o);
      else if(o.isLight)li.push(o);
      else if(o.type==="GridHelper"||((o.isMesh||o.isLine)&&o.material&&!Array.isArray(o.material)&&o.material.transparent&&o.geometry&&/^(Ring|Circle|Plane)Geometry$/.test(o.geometry.type)&&Math.abs(Math.abs(o.rotation.x)-Math.PI/2)<.05))fl.push(o);});
    st.forEach(function(o){if(!o.userData.bnB){o.userData.bnB={x:o.position.x,y:o.position.y,z:o.position.z,o:new THREE.Vector3(),fresh:true};}});
    li.forEach(function(o){if(o.userData.bnL==null)o.userData.bnL=o.intensity;});
    fl.forEach(function(o){if(o.userData.bnF==null)o.userData.bnF=o.material.opacity;});
    c=BNENV.cache[en.id]={g:en.g,at:Date.now(),st:st,li:li,fl:fl,mode:null};return c;}
  function bnEnvTick(dt){var list=window.__envList||[],e=REDUCED?1:1-Math.exp(-dt*3.2);
    list.forEach(function(en){if(!en||!en.g||!en.scene)return;var id=String(en.id||en.name).toLowerCase();if(id.indexOf("unmade")>=0)return;   // unmade.js styles itself
      var md=bnScGet(id),c=bnEnvScan(en),N=c.st.length;
      if(c.mode!==md){
        c.mode=md;c.st.forEach(function(o){var b=o.userData.bnB;if(!b)return;o.position.set(b.x,b.y,b.z);b.o.set(0,0,0);b.fresh=true;});
        c.li.forEach(function(o){o.intensity=o.userData.bnL||0;});
        c.fl.forEach(function(o){o.material.opacity=o.userData.bnF==null?o.material.opacity:o.userData.bnF;});
      }
      if(N){var cx=0,cz=0;c.st.forEach(function(o){cx+=o.userData.bnB.x;cz+=o.userData.bnB.z;});cx/=N;cz/=N;
        var r0=0;c.st.forEach(function(o){r0+=Math.hypot(o.userData.bnB.x-cx,o.userData.bnB.z-cz);});r0=Math.max(2,r0/N);
        var cols=Math.max(1,Math.ceil(Math.sqrt(N*1.5))),rows=Math.max(1,Math.ceil(N/cols));
        c.st.forEach(function(o,i){var b=o.userData.bnB,tx=0,tz=0,ty=0,bx=b.x-cx,bz=b.z-cz;
          if(md==="grid"){tx=(i%cols-(cols-1)/2)*2.4-bx;tz=(Math.floor(i/cols)-(rows-1)/2)*2.4-bz;}
          else if(md==="constellation"){var ga=i*2.399963,rr=r0*(.55+.6*((i*.7548776)%1));tx=Math.cos(ga)*rr-bx;tz=Math.sin(ga)*rr-bz;ty=(((i*.6180339)%1)-.5)*1.8;}
          else if(md==="studio"){var tier=i%2,a=Math.atan2(bz,bx),rd=r0*(tier?1.22:.86);tx=Math.cos(a)*rd-bx;tz=Math.sin(a)*rd-bz;ty=tier?.9:-.15;}
          var o2=b.o,k=b.fresh||REDUCED?1:e,nx=o2.x+(tx-o2.x)*k,ny=o2.y+(ty-o2.y)*k,nz=o2.z+(tz-o2.z)*k;b.fresh=false;
          o.position.x+=nx-o2.x;o.position.y+=ny-o2.y;o.position.z+=nz-o2.z;o2.set(nx,ny,nz);});}
      var lf=BNENV.LF[md]||1,ff=BNENV.FF[md]||1;
      c.li.forEach(function(o){var t=o.userData.bnL*lf;if(Math.abs(o.intensity-t)>.002)o.intensity+=(t-o.intensity)*(REDUCED?1:e);});
      c.fl.forEach(function(o){var t=Math.min(1,o.userData.bnF*ff);if(Math.abs(o.material.opacity-t)>.002)o.material.opacity+=(t-o.material.opacity)*(REDUCED?1:e);});});}
  function wsScTick(dt){
    if(GL_OK)try{bnEnvTick(dt);}catch(_){}
    if(!GL_OK||!orbit||!nodes)return;
    var keys=Object.keys(nodes).filter(function(k){return nodes[k].group&&nodes[k].dir;}),fresh=false;
    keys.forEach(function(k){var n=nodes[k];if(!n.sc){var rest=n.dir.clone().multiplyScalar(R*WS_TK);n.sc={rest:rest,cur:rest.clone(),wait:0,fresh:true};}if(n.sc.fresh)fresh=true;});
    if(BNSC.tgGen!==BNSC.gen||fresh){
      BNSC.tg=bnScTargets(BNSC.id,keys);BNSC.tgGen=BNSC.gen;
      keys.forEach(function(k,i){var s=nodes[k].sc;if(s.fresh||REDUCED){s.cur.copy(BNSC.tg[k]);s.wait=0;}else s.wait=i*.03;s.fresh=false;});}
    var e=REDUCED?1:1-Math.exp(-dt*3.2);
    keys.forEach(function(k){var n=nodes[k],s=n.sc,t=BNSC.tg&&BNSC.tg[k];if(!t)return;
      if(s.wait>0)s.wait-=dt;else s.cur.lerp(t,e);
      var len=s.cur.length();if(len>.001){n.dir.copy(s.cur).multiplyScalar(1/len);n.rad=len;}});
    if(BNSC.id!=="orbital"&&!REDUCED){var r=orbit.rotation.y;r-=Math.PI*2*Math.round(r/(Math.PI*2));orbit.rotation.y=r*(1-Math.min(1,dt*2.5));}   // grid / studio hold still, facing the viewer
    if(shell){var ts=BNSC.id==="orbital"?1:.001;BNSC.shell+=(ts-BNSC.shell)*Math.min(1,REDUCED?1:dt*3);shell.scale.setScalar(Math.max(.001,BNSC.shell));shell.visible=BNSC.shell>.02;}
    try{bnScCinema();}catch(_){}
    try{var ce=bnScEnv();if(ce!==BNSC.envSeen){BNSC.envSeen=ce;window.dispatchEvent(new CustomEvent("hamza-scene-env",{detail:{env:ce,id:bnScGet(ce)}}));}}catch(_){}   // a world switch: the rail re-reads that world's own mode, nothing is re-laid
  }
  // v1.49 (Banna, 19 Nov 2026, Tarek's live prompt): the camera and the renderer follow the scene. Each scene has its own lens; Studio (the photoreal showcase) turns on the
  // ACES tone map and PCFSoft shadows (a built-in tone map reaches only the built-in materials in r128, which is why it stays off in the other scenes: v1.37 SR-03 palette note).
  // A lens Hamza chose (HZLENS from 26-hamza-control.js) and the focus / tour lenses are never overridden: the scene lens applies only in the free view and only while the lens is free or ours.
  // Orthographic is NOT used: the stage camera is one shared PerspectiveCamera (08-camera.js), so Grid takes the telephoto perspective the brief allows.
  var BNSC_FOV={orbital:50,grid:34,constellation:50,studio:42};
  function bnScCinema(){
    if(!renderer)return;
    if(!BNSC.cin){BNSC.cin=1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;}
    var env=bnScEnv(),am=bnScGet(env);   // the lens and tone map follow the world the camera is in, and only that world's own mode
    if(BNSC.cinEnv!==env){BNSC.cinEnv=env;if(BNSC.lensSet!=null){if(typeof HZLENS!=="undefined")HZLENS=null;BNSC.lensSet=null;}}
    var want=THREE.AgXToneMapping||THREE.ACESFilmicToneMapping;
    if(renderer.toneMapping!==want){renderer.toneMapping=want;renderer.toneMappingExposure=1.05;}
    if(typeof HZLENS==="undefined"||typeof mode==="undefined")return;
    var f=BNSC_FOV[am]||50,ours=BNSC.lensSet!=null&&HZLENS===BNSC.lensSet;
    if(mode==="free"&&(HZLENS==null||ours)){HZLENS=f;BNSC.lensSet=f;}
    else if(ours){HZLENS=null;BNSC.lensSet=null;}
  }
  // One void in every view, in every scene and world (HAMZA_SPATIAL v2.0: no per-view backdrop). Runs every frame, so a world, a scene file or a grade can never leave a different backdrop behind.
  // ?sky=sunset (02-scene.js) turns the lock off so the v1.41 dome can still be shown on purpose.
  function wsVoidLock(){
    if(!GL_OK||!BN_SKY_VOID)return;
    renderer.setClearColor(BN_VOID,1);
    if(scene.fog&&scene.fog.color.getHex()!==BN_VOID)scene.fog.color.setHex(BN_VOID);
    if(sky&&sky.material&&sky.material.uniforms.uSun.value!==0)sky.material.uniforms.uSun.value=0;
    if(window.__bgMat){var u=window.__bgMat.uniforms;if(u.uTint.value.getHex()!==BN_VOID)u.uTint.value.setHex(BN_VOID);if(!BN_REEL)u.uDim.value=0;}
    if(typeof bnAmbient!=="undefined"&&bnAmbient&&bnAmbient.intensity!==.12)bnAmbient.intensity=.12;
  }
  function bnScResetEnvironment(env){
    var k=bnScKey(env);
    Object.keys(BNENV.cache).forEach(function(id){if(bnScKey(id)!==k)return;var c=BNENV.cache[id];if(!c)return;c.mode=null;
      c.st.forEach(function(o){var b=o.userData.bnB;if(!b)return;o.position.set(b.x,b.y,b.z);b.o.set(0,0,0);b.fresh=true;});
      c.li.forEach(function(o){o.intensity=o.userData.bnL||0;});
      c.fl.forEach(function(o){o.material.opacity=o.userData.bnF==null?o.material.opacity:o.userData.bnF;});});
  }
  window.HamzaScene={
    key:BNSC.key,
    list:function(){return BNSC.list.slice();},
    get:function(){return bnScGet(bnScEnv());},                       // the ACTIVE world's own mode (what the rail highlights)
    getFor:function(env){return bnScGet(env);},                        // a world file reads only its own mode
    env:function(){return bnScEnv();},
    map:function(){var c={};Object.keys(BNSC.by).forEach(function(k){c[k]=BNSC.by[k];});return c;},
    set:function(id,o){id=String(id||"").toLowerCase();if(id!=="orbital")return false;   /* sphere-only: no other scene */
    if(BNSC.list.indexOf(id)<0)return false;
      var env=bnScKey((o&&o.env)||bnScEnv());                          // default target: the active world only
      if(id!==BNSC.by[env]){BNSC.by[env]=id;
        bnScResetEnvironment(env);
        if(env==="sphere"){BNSC.id=id;BNSC.gen++;}                     // only the sphere re-lays its 19 nodes
        if(!(o&&o.persist===false)){try{localStorage.setItem(BNSC.keyMap,JSON.stringify(BNSC.by));if(env==="sphere")localStorage.setItem(BNSC.key,id);}catch(_){}}
        try{window.dispatchEvent(new CustomEvent("hamza-scene",{detail:{id:id,env:env}}));}catch(_){}}
      return true;},
    // v1.47 (Banna): parse(text) names the scene a typed or spoken line asks for, WITHOUT switching (the callers in 13-hamza-voice.js, 25-hamza-chat.js and 32-ws-hud.js then call set).
    // Strict on purpose, so an ordinary sentence is never read as a scene command: "switch to studio", "go to grid", "scene grid", "studio scene", "constellation view", "مشهد شبكة".
    parse:function(t){var s=String(t||"").trim().toLowerCase().replace(/[.!؟?]+$/,"");if(!s||s.length>48)return null;
      var N="(orbital|orbit|grid|constellation|studio)",m=s.match(new RegExp("^(?:switch to|go to|change to|set|show)\\s+(?:the\\s+)?"+N+"(?:\\s+(?:scene|view|layout|mode))?$"))||s.match(new RegExp("^(?:scene|view|layout)\\s+"+N+"$"))||s.match(new RegExp("^"+N+"\\s+(?:scene|view|layout|mode)$"));
      if(m)return m[1]==="orbit"?"orbital":m[1];
      var a=s.match(/^(?:مشهد|منظور)\s+(مداري|شبكة|كوكبة|ستوديو)$/);return a?{"مداري":"orbital","شبكة":"grid","كوكبة":"constellation","ستوديو":"studio"}[a[1]]:null;},
    // for the voice layer: pass any spoken phrase, returns the scene id it switched to, or null
    voice:function(t){t=String(t||"").toLowerCase();var m=[["orbital",/orbit|مدار/],["grid",/grid|شبك/],["constellation",/constellat|كوكب|نجوم/],["studio",/studio|ستوديو|استوديو/]];
      for(var i=0;i<m.length;i++)if(m[i][1].test(t))return window.HamzaScene.set(m[i][0])?m[i][0]:null;return null;}
  };
