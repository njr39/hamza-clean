  /* ================= WORLD: environments, sub-agents and skin made through Hamza ================= */
  var PAL={atrium:["#5ee1ff","#ffb454"],ember:["#ff8a3d","#ff5a64"],ice:["#dff6ff","#5ee1ff"],gold:["#ffd27a","#b8862e"],mono:["#eaf0ff","#8d9ab5"],jade:["#59f0a0","#2fa37a"],ocean:["#4f9dff","#223C73"],eea:["#b79aff","#ffc4ab"]};
  var WORLD_EXT=12.2,envGroup=null,envSpin=[],bnRoutes=[];
  // Even radial slots (21 Nov 2026): n worlds sit on ONE ring around the Core, 360/n degrees apart, first slot behind the Core (never between the camera and it).
  // Before this the slots were two stacked columns, so a third world landed on the same side and line as the first.
  function envPos(i,n,rad){n=Math.max(1,n||1);var a=-Math.PI/2+i/n*Math.PI*2;return new THREE.Vector3(Math.cos(a)*rad,0,Math.sin(a)*rad);}
  function applyWorld(w){
    if(!w)return;var pal=PAL[w.skin]||PAL.atrium;
    document.documentElement.style.setProperty("--cyan",pal[0]);
    if(GL_OK&&coreGroup&&coreGroup.userData.mat)coreGroup.userData.mat.uniforms.uColor.value.set(wsSigOf("sphere").core);   // v1.52 WS: the Core takes the SPHERE amber
    if(!GL_OK)return;
    (bnRoutes.wsFlows||[]).forEach(function(m){bnFibreDrop(m);});bnRoutes.forEach(function(r){if(r.userData.bnGlow){bnFibreDrop(r.userData.bnGlow);r.userData.bnGlow=null;}bnFibreDrop(r);});bnRoutes=[];   // v1.49 (Wasla): the glow halo layer is dropped with its route   // v1.37: the old routes' shaders stop ticking when the world is rebuilt
    if(envGroup){scene.remove(envGroup);var og=envGroup;beads=beads.filter(function(b){var p=b.m.parent;while(p&&p!==og)p=p.parent;return !p;});}envGroup=new THREE.Group();scene.add(envGroup);envSpin=[];
    // 4 Dec 2026 (39, stage decision): a world whose entry has stage_slot:false keeps its entry, scene file and code, but takes no slot on the ring and no door, until its scene loads.
    // To put it back, remove stage_slot from world.json. Today only El Batron Talent carries it.
    var wEnvs=(w.environments||[]).filter(function(e){return e.stage_slot!==false;});
    var envList=[];window.__envList=envList;
    try{envLiveIds().forEach(function(k){if(!wEnvs.some(function(e){return (e.id||e.name)===k&&e.scene;}))envDrop(k);});}catch(_){}
    var envN=wEnvs.length,envRad=wEnvs.some(function(e){return e.scene;})?44:27;
    var subs=w.subagents||[];WORLD_EXT=12.2;var prevIds=window.__envIds||null,nowIds=new Set();
    wEnvs.forEach(function(e,i){
      var c=wsSigPal(e)||PAL[e.palette]||PAL.jade,col=new THREE.Color(c[0]),pos=envPos(i,envN,envRad);var g=new THREE.Group();g.position.copy(pos);g.userData.envId=e.id||e.name;g.userData.envName=e.name||e.id;envGroup.add(g);nowIds.add(e.id||e.name);var isNew=prevIds&&!prevIds.has(e.id||e.name),bStart=beads.length,routeMesh=null;
      WORLD_EXT=Math.max(WORLD_EXT,envRad+(GLASS?9:7));
      var hasScene=!!e.scene;
      if(!hasScene)g.add(new THREE.Mesh(new THREE.SphereGeometry(1.3,32,32),new THREE.MeshBasicMaterial({color:col})));
      if(GLASS&&!hasScene){var sh1=new THREE.Mesh(new THREE.SphereGeometry(4.4,64,40),glassShellMaterial(true)),sh2=new THREE.Mesh(new THREE.SphereGeometry(4.4,64,40),glassShellMaterial(false));
        sh1.material.uniforms.uRim.value.set(c[0]);g.add(sh1);g.add(sh2);}
      if(!(hasScene&&e.noGlow)){var bnGs=glowSprite(col.getHex(),hasScene?3:5.5,hasScene?.25:.5);try{bnGs.userData.envGlow=bnGs.material.opacity;}catch(_){}g.add(bnGs);}
      var sh;
      if(hasScene){sh=new THREE.Group();try{envScene(e,sh,c);}catch(err){console.warn(err);}}
      else if(e.shape==="rings"){sh=new THREE.Group();[2.6,3.4].forEach(function(r,j){var t=new THREE.Mesh(new THREE.TorusGeometry(r,.03,8,96),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.6}));t.rotation.x=Math.PI/2+(j?.5:-.3);sh.add(t);});}
      else if(e.shape==="crystal"){sh=new THREE.Mesh(new THREE.OctahedronGeometry(3.2,0),new THREE.MeshBasicMaterial({color:col,wireframe:true,transparent:true,opacity:.45}));}
      else if(e.shape==="particles"){var pg=new THREE.BufferGeometry(),pa=new Float32Array(500*3);for(var q=0;q<500;q++){var r=2.4+Math.random()*1.4,t=Math.random()*6.283,ph=Math.acos(2*Math.random()-1);pa[q*3]=r*Math.sin(ph)*Math.cos(t);pa[q*3+1]=r*Math.cos(ph);pa[q*3+2]=r*Math.sin(ph)*Math.sin(t);}
        pg.setAttribute("position",new THREE.BufferAttribute(pa,3));sh=new THREE.Points(pg,new THREE.PointsMaterial({color:col,size:.09,transparent:true,opacity:.8}));}
      else{sh=new THREE.Mesh(new THREE.IcosahedronGeometry(3.2,1),new THREE.MeshBasicMaterial({color:col,wireframe:true,transparent:true,opacity:.35}));}
      g.add(sh);if(!hasScene)envSpin.push(sh);
      envList.push({id:e.id||e.name,name:e.name,purpose:e.purpose||"",g:g,scene:hasScene,workflow:e.workflow||[],linked:e.linked||[],home:pos.clone()});
      if(window.Elastic)Elastic.addEnvironment("env:"+(e.id||e.name),{home:pos,tetherTo:[{id:"KR",k:40}]});   // Elastic Tether Field: every world is a registered body tethered to the Core
      var lab=labelSprite(e.name,"ENV");lab.position.set(0,hasScene?(e.labelY||4.4):4.6,0);lab.scale.multiplyScalar(1.15);lab.userData.envLabel=lab.scale.clone();g.add(lab);
      // the wire back to the main sphere, alive
      // v1.37 SR-01, 18 Nov 2026, Banna: the route to a world is a thin luminous Bezier fibre (was the v1.33 hanging rope, radius .17, 13% sag).
      // Two pulses travel out from the core in the shader; the bead meshes are gone. It is an indexed tube, so the draw-in below still runs on it.
      var curve=bnFibreCurve(new THREE.Vector3(0,0,0),pos.clone(),.04,i*1.7+.6,.07);   // v1.39: a long route hangs a little less than an agent tether
      // v1.40, 18 Nov 2026, Banna (Tarek's live prompt): the route takes the hue of the world's own agent from the ACOL table (bnRouteHue below), not one cyan for every world.
      var bnRH=bnRouteHue(e,subs);
      // v1.5 Tarek, 21 Nov 2026: outer routes are atmospheric depth in frosted cobalt (#7DB4FF) / ice-cyan (#8CE6FF), never stark white. The EA Awards route was
      // violet (0xb79aff), which the locked palette bans: it keeps its own colour, now ice-cyan, so it still reads apart from the cobalt routes.
      if(e.id==="eea-awards"||e.id==="eea-awards-sphere")bnRH={hue:0x8ce6ff,code:bnRH.code};
      else bnRH={hue:0x7db4ff,code:bnRH.code};var wsSg=wsSigOf(e.id||e.name);if(wsSg)bnRH={hue:wsSigHex(wsSg.core),code:bnRH.code};   // #6CA8FF is "royal blue" to the palette gate (scripts/ui-guard.mjs); #7DB4FF is the same hue, just lighter   // v1.49 (Banna, 19 Nov 2026, Tarek's live prompt): routes share the Hamza filament except worlds with a declared palette
      routeMesh=bnFibreMesh(curve,(wsSg&&wsSg.w)||.06,bnRH.hue);bnTetherState(routeMesh.material,"idle",bnRH.hue);routeMesh.material.uniforms.uCount.value=2;routeMesh.material.uniforms.uDim.value=.7;
      routeMesh.material.uniforms.uPulseColor.value.setHex(wsSg?wsSigHex(wsSg.rim):0x8ce6ff);if(wsSg)wsSigTether(routeMesh,wsSg);routeMesh.material.uniforms.uGain.value=1.15;routeMesh.material.uniforms.uCap.value=.78;routeMesh.userData.bnSp={p:new THREE.Vector3(),v:new THREE.Vector3(),e:new THREE.Vector3(),ev:new THREE.Vector3()};
      // v1.49 (Wasla, 19 Nov 2026, Tarek's zero-stop order): a wide, faint #B4DDFF additive halo rides on the same curve and the same uniforms as the core filament (synced in bnRouteElastic), so the bloom pass has a soft glow to lift.
      var bnGl=bnFibreMesh(curve,(wsSg&&wsSg.hw)||.2,wsSg?wsSigHex(wsSg.core):0x7db4ff);bnGl.material.uniforms.uGain.value=(wsSg&&wsSg.hg)||.6;bnGl.material.uniforms.uCap.value=.5;bnGl.userData.noPick=true;bnGl.frustumCulled=false;routeMesh.userData.bnGlow=bnGl;routeMesh.userData.bnSh=sh;envGroup.add(bnGl);
      routeMesh.userData.bnEnv=e.id||e.name;routeMesh.userData.bnG=g;routeMesh.userData.bnEnd=pos.clone();routeMesh.userData.bnHue=bnRH.hue;routeMesh.userData.bnAgent=bnRH.code;routeMesh.userData.bnState="idle";bnRoutes.push(routeMesh);envGroup.add(routeMesh);
      // sub-agents living in this environment
      var mine=subs.filter(function(x){return x.env===e.id;});
      mine.forEach(function(sa,j){var a=j/Math.max(1,mine.length)*6.283,n=new THREE.Group();n.position.set(Math.cos(a)*4.2,Math.sin(a*2)*.8,Math.sin(a)*4.2);
        n.add(new THREE.Mesh(new THREE.OctahedronGeometry(.42,0),new THREE.MeshBasicMaterial({color:col})));var l=labelSprite(sa.name,sa.parent);l.position.set(0,1,0);l.scale.multiplyScalar(.75);n.add(l);g.add(n);n.userData.sub=true;});
      if(isNew)envBuildStart({name:e.name,g:g,route:routeMesh,label:lab,subs:g.children.filter(function(x){return x.userData&&x.userData.sub;}),beads:beads.slice(bStart)});
    });
    wsSigBuildFlows(envList,envGroup,bnRoutes.wsFlows=(bnRoutes.wsFlows||[]));try{wsSigHud(HZORB?String(HZORB.id||HZORB.name):"");}catch(_){}
    if(innerWidth<=768&&!cameraTouched)cam.tRadius=initialRadius();else if(innerWidth>768)cam.tRadius=Math.max(cam.tRadius,baseRadius());window.__envIds=nowIds;
  }
  // v1.40, 18 Nov 2026, Banna: which agent a world's route belongs to. Candidates in order: the world's own agent, owner or lead field, the
  // agents of its workflow steps, the parents of its sub-agents. The first one that is in the ACOL table and is not Karsa wins (every route
  // starts at Karsa's core, so his hue would not tell two worlds apart); Karsa is used only if he is the one agent named. A world that names
  // no agent with a hue on file keeps the stage cyan. No hue is invented here.
  function bnRouteHue(e,subs){var c=[e.agent,e.owner,e.lead],kr=false;(e.workflow||[]).forEach(function(s){if(s&&s.agent)c.push(s.agent);});
    (subs||[]).forEach(function(s){if(s&&s.env===e.id&&s.parent)c.push(s.parent);});
    for(var i=0;i<c.length;i++){if(!c[i])continue;var k=String(c[i]).trim(),code=ACOL[k.toUpperCase()]?k.toUpperCase():null;
      if(!code)try{code=findCode(k);}catch(_){code=null;}
      if(code&&ACOL[code]){if(code==="KR"){kr=true;continue;}return {hue:ACOL[code],code:code};}}
    return kr?{hue:ACOL.KR,code:"KR"}:{hue:0x5ee1ff,code:""};}
  // The route follows the live work of its world: three fast pulses while a workflow step is working, the amber bead while a step is asking
  // Tarek, the slow idle pulse otherwise. Read from the checkpoints the stage already holds (ENVSTEPS in 29-env-scenes.js). Display only.
  // v1.49 ELASTIC ROUTE (Banna, 19 Nov 2026, Tarek's live prompt): the core-to-world filament is a damped spring, not a rigid beam. Its mid-point (uSway, sin profile in the
  // fibre shader, tips locked) is pulled against the camera's world velocity (window.__sw.v, 18-render-loop.js), so orbiting or zooming makes it lag and bow; the spring is
  // under-damped, so it overshoots and recoils. A scene change (hamza-scene) kicks it with an impulse. Reduced motion: no sway. Display only.
  var BNEL={t:0,tg:new THREE.Vector3(),z:new THREE.Vector3()};
  try{window.addEventListener("hamza-scene",function(){bnRoutes.forEach(function(r){var s=r.userData.bnSp;if(s)s.v.add(new THREE.Vector3(1.4,-8,2.6));});});}catch(_){}
  // v1.53 (Wasla, 24 Nov 2026, Tarek): THE TETHER NEVER LAGS THE WORLD. The far tip is hard-locked every frame to where the world's group really is
  // (its home plus its elastic offset plus the cluster's own drift), so at any speed the tether stays joined and moves in sync. Only the mid-section keeps its spring bow.
  var BNLK=new THREE.Vector3();
  function bnRouteLock(r){var u=r.material.uniforms,g=r.userData.bnG,en=r.userData.bnEnd;if(!u||!u.uEndOffset||!g||!en)return;
    BNLK.copy(g.position).sub(en);var sh=r.userData.bnSh,ho=sh&&sh.userData&&sh.userData.hzHubOff;if(ho)BNLK.add(ho);
    u.uEndOffset.value.copy(BNLK);var s=r.userData.bnSp;if(s&&s.e)s.e.copy(BNLK);
    var bg=r.userData.bnGlow;if(bg&&bg.material.uniforms.uEndOffset)bg.material.uniforms.uEndOffset.value.copy(BNLK);}
  function bnRouteLockAll(){for(var i=0;i<bnRoutes.length;i++)bnRouteLock(bnRoutes[i]);}
  function bnRouteElastic(){var now=performance.now(),dt=Math.min(.05,Math.max(.001,(now-(BNEL.t||now))/1000));BNEL.t=now;var SW=window.__sw;
    BNEL.tg.set(0,0,0);if(SW&&SW.v)BNEL.tg.copy(SW.v).multiplyScalar(-.06).clampLength(0,2.4);
    for(var i=0;i<bnRoutes.length;i++){var r=bnRoutes[i],s=r.userData.bnSp,u=r.material.uniforms;if(!s||!u||!u.uSway)continue;
      var bnHo=r.userData.bnSh&&r.userData.bnSh.userData&&r.userData.bnSh.userData.hzHubOff;   // v1.49 (Wasla): how far the UNMADE cluster's centre has moved from its studio spot (unmade.js)
      if(REDUCED){u.uSway.value.set(0,0,0);bnRouteLock(r);}
      else{
        s.v.addScaledVector(BNEL.tg.clone().sub(s.p),dt*58);s.v.multiplyScalar(Math.exp(-dt*3.6));s.v.clampLength(0,22);s.p.addScaledVector(s.v,dt);s.p.clampLength(0,3.4);   // stiffness 58, damping 3.6: under-damped, so it recoils
        u.uSway.value.copy(s.p);
        // the far end is its own damped spring chasing the cluster: when the layout morphs the tip lags, overshoots and recoils (stretch), the middle follows through pow(uv.x,1.35) in the shader
        bnRouteLock(r);}
      var bnG=r.userData.bnGlow;if(bnG){var gu=bnG.material.uniforms;gu.uSway.value.copy(u.uSway.value);gu.uEndOffset.value.copy(u.uEndOffset.value);gu.uState.value=u.uState.value;gu.uSpeed.value=u.uSpeed.value;gu.uCount.value=u.uCount.value;gu.uPulse.value=u.uPulse.value;gu.uDir.value=u.uDir.value;gu.uPhase.value=u.uPhase.value;gu.uDim.value=u.uDim.value*.28;bnG.geometry.setDrawRange(r.geometry.drawRange.start,r.geometry.drawRange.count);}}}
  function bnRouteTick(){try{bnRouteElastic();}catch(_){}for(var i=0;i<bnRoutes.length;i++){var r=bnRoutes[i],s=ENVSTEPS[r.userData.bnEnv]||[],st=s.indexOf("asking")>=0?"hold":s.indexOf("working")>=0?"working":"idle";
      if(st===r.userData.bnState)continue;r.userData.bnState=st;bnTetherState(r.material,st,r.userData.bnHue);
      if(st==="idle"){r.material.uniforms.uCount.value=2;r.material.uniforms.uDim.value=.7;}}}
  try{window.__hamza=window.__hamza||{};window.__hamza.routes=function(){return bnRoutes.map(function(r){return {env:r.userData.bnEnv,agent:r.userData.bnAgent,hue:"#"+("000000"+r.userData.bnHue.toString(16)).slice(-6),state:r.userData.bnState};});};}catch(_){}
  /* v1.21 a new environment builds itself in front of Tarek: route, sphere, name, agents, each step captioned */
  var ENVB=[];
  function envBuildStart(b){b.t=0;b.stage=-1;b.g.scale.setScalar(.001);b.label.material.opacity=0;b.subs.forEach(function(s){s.scale.setScalar(.001);});b.beads.forEach(function(x){x.on=0;});
    if(b.route&&b.route.geometry.index){b.count=b.route.geometry.index.count;b.route.geometry.setDrawRange(0,0);}
    closeCard();goFree();MAXR=Math.max(70,baseRadius()*1.7);cam.tRadius=Math.min(MAXR,Math.max(cam.tRadius,baseRadius()*1.15));interactT=0;ENVB.push(b);}
  function envBuildTick(dt){for(var i=ENVB.length-1;i>=0;i--){var b=ENVB[i];b.t+=REDUCED?dt*4:dt;var t=b.t,stg=t<.6?0:t<2.8?1:t<4.6?2:t<5.6?3:t<7.4?4:5;
    if(stg!==b.stage){b.stage=stg;var cap=["","Building "+b.name+": laying the route from the core","Building "+b.name+": raising the world","Building "+b.name+": naming it","Building "+b.name+": the agents arrive",b.name+" is live, wired to Hamza"][stg];if(cap)toast(cap);if(stg===1)try{sweep();}catch(e){}if(stg===5)try{chime("KR");}catch(e){}}
    var e=function(x){x=Math.max(0,Math.min(1,x));return 1-Math.pow(1-x,3);},back=function(x){x=Math.max(0,Math.min(1,x));var c=1.4;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);};
    if(b.route&&b.count){var p=e((t-.6)/2.2);b.route.geometry.setDrawRange(0,Math.floor(b.count*p/3)*3);}
    if(t>2.8)b.g.scale.setScalar(Math.max(.001,back((t-2.8)/1.6)));
    if(t>4.6)b.label.material.opacity=e((t-4.6)/.8);
    b.subs.forEach(function(s,k){var st=5.6+k*.35;if(t>st)s.scale.setScalar(Math.max(.001,back((t-st)/.6)));});
    if(t>2.8)b.beads.forEach(function(x){x.on=1;});
    if(t>8){b.g.scale.setScalar(1);if(b.route)b.route.geometry.setDrawRange(0,Infinity);ENVB.splice(i,1);}}}
  function toast(t){var el=$("toast");if(!el){el=document.createElement("div");el.id="toast";document.body.append(el);}el.textContent=t;el.classList.add("show");clearTimeout(el._t);el._t=setTimeout(function(){el.classList.remove("show");},7000);}
