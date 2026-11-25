  /* ================= RENDER LOOP ================= */
  var last=performance.now(),T=0,autoOrbit=true;
  var camPos=GL_OK?(function(){var r=initialRadius();return new THREE.Vector3(r*Math.sin(1.05)*Math.cos(.6),r*Math.cos(1.05),r*Math.sin(1.05)*Math.sin(.6));})():null,camVel={x:0,y:0,z:0},camLook=GL_OK?new THREE.Vector3():null,lookVel={x:0,y:0,z:0};
  function frame(now){
    requestAnimationFrame(frame);
    if(hzpPaused()){last=now;return;}   // v1.96: hidden tab, frame scrolled out of view, or lost GL context: no work at all
    var hzpIdle=!HZP.moving&&mode==="free"&&!HZORB&&!HANDS&&!ENVB.length&&!document.body.classList.contains("hzon")&&now-HZP.lastInput>4000&&!Object.keys(nodes).some(function(k){var s=nodes[k].state;return s!=="idle"&&s!=="done";});
    try{var avs=window.__hamza&&window.__hamza.avatar&&window.__hamza.avatar.state();if(avs&&avs.speaking)hzpIdle=false;}catch(_){}
    HZP.throttled=hzpIdle;if(hzpIdle&&now-HZP.lastRender<38)return;HZP.lastRender=now;   // v1.96: calm stage renders at ~24fps, any input/SSE/camera move wakes it
    var real=Math.min(1,Math.max(0,(now-last)/1000)),dt=Math.min(.05,real);last=now;T+=dt;interactT+=real;quietT+=real;
    if(GL_OK&&!window.__handsManual)handsFrame(real);parallax();
    var typing=/INPUT|SELECT|TEXTAREA/.test(document.activeElement&&document.activeElement.tagName);
    document.body.classList.toggle("quiet",quietT>5&&!typing&&!document.body.classList.contains("wsk"));   // v1.46: an open Workspace is never quieted
    var working=Object.keys(nodes).some(function(k){return nodes[k].state==="working"});
    if(mode==="focus"&&!working&&interactT>20){closeCard();goFree();}
    if(mode==="tour"){
      tourT+=real;
      if(tourPhase==="overview"&&tourT>=1.5){focusCode=tourOrder[tourIdx];tourPhase="focus";tourT=0;warpToAgent(focusCode,true);}
      else if(tourPhase==="focus"&&tourT>=1.25){openCard(tourOrder[tourIdx],"tour");tourPhase="showcase";tourT=0;}
      else if(tourPhase==="showcase"&&tourT>=2.8){closeCard();tourPhase="between";tourT=0;}
      else if(tourPhase==="between"&&tourT>=.65){tourIdx=(tourIdx+1)%tourOrder.length;focusCode=tourOrder[tourIdx];tourPhase="focus";tourT=0;warpToAgent(focusCode,true);}
    }
    if(!GL_OK)return;
    if(!REDUCED){
      if(BNRATE>0&&!dragging){if(HZORB)HZORB.th+=dt*BNRATE;else if(mode==="free")cam.tTheta+=dt*BNRATE;}   // v1.7 (Banna): controllable continuous spin
      if(autoOrbit)orbit.rotation.y+=dt*(mode==="tour"?.08:mode==="free"?.02:.008);
      if(!dragging&&mode==="free"){cam.tTheta+=camMom.t*dt;cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi+camMom.p*dt));var dmp=Math.exp(-dt*bnDragDamp());camMom.t*=dmp;camMom.p*=dmp;
        var ao=autoOrbit?Math.min(1,Math.max(0,(interactT-2.5)/4)):0;cam.tTheta+=dt*.045*ao*HZSPIN;cam.tPhi+=(1.12+Math.sin(T*.07)*.07-cam.tPhi)*dt*.15*ao;}
    }
    // where the camera wants to be
    var want=new THREE.Vector3(),look=new THREE.Vector3(),narrow=innerWidth<=768;
    var fc=mode==="free"?null:focusCode, fn=fc&&nodes[fc];
    if(fn&&fn.group){
      var P=new THREE.Vector3();fn.group.getWorldPosition(P);var d=P.clone().normalize(),up=new THREE.Vector3(0,1,0),
          rt=new THREE.Vector3().crossVectors(d,up);if(rt.lengthSq()<.01)rt.set(1,0,0);rt.normalize();
      var dist=(mode==="tour"?(narrow?17:20):(narrow?16:13))*(mode==="focus"?SR_FZ:1);want.copy(P).addScaledVector(d,dist).addScaledVector(up,mode==="tour"?3.2:(narrow?4:2.2));
      look.copy(P);if(narrow)look.addScaledVector(up,-5.2);else look.addScaledVector(rt,mode==="tour"?-3.1:-4.6);
    }else if(fc==="KR"){
      var r0=baseRadius()*.62*(mode==="focus"?SR_FZ:1);want.set(r0*Math.sin(1.15)*Math.cos(cam.tTheta),r0*Math.cos(1.15),r0*Math.sin(1.15)*Math.sin(cam.tTheta));
      if(narrow)look.set(0,-2.4,0);else{var rt2=new THREE.Vector3().crossVectors(want.clone().normalize(),new THREE.Vector3(0,1,0)).normalize();look.copy(rt2).multiplyScalar(-3.2);}
    }else{
      want.set(cam.tRadius*Math.sin(cam.tPhi)*Math.cos(cam.tTheta),cam.tRadius*Math.cos(cam.tPhi),cam.tRadius*Math.sin(cam.tPhi)*Math.sin(cam.tTheta));if(window.BN95&&BN95.bp&&mode==="free"&&!HZORB)want.multiplyScalar(2.4);   // v1.95 blueprint: long-lens dolly, same camera
      if(narrow&&mode==="free"){look.x+=.35;look.y-=.3;}
      if(narrow&&document.body.classList.contains("carding"))look.y-=7.5;   // lift the sphere above the card sheet
      if(ENVB.length&&!(mode==="tour"&&tourPhase==="overview")){var em=ENVB[0].g.getWorldPosition(new THREE.Vector3()).multiplyScalar(.5);look.copy(em);want.add(em);}
      else if(HZORB){hzOrbWant(want,look);}   // v1.26 orbiting inside an environment
      else if(HZCAM){want.copy(HZCAM.want);look.copy(HZCAM.look);}   // v1.26 Hamza flew the camera somewhere (an environment, a team)   // frame the core and the new world together while it builds
    }
    var warpActive=updateCameraWarp(dt);HZP.moving=!!warpActive||tourT>0&&mode==="tour"||Math.abs(camVel.x)+Math.abs(camVel.y)+Math.abs(camVel.z)>.02||Math.abs(lookVel.x)+Math.abs(lookVel.y)+Math.abs(lookVel.z)>.02;
    if(warpActive){["x","y","z"].forEach(function(k){camVel[k]=0;lookVel[k]=0;});}
    else{var sx,steps=Math.min(16,Math.max(1,Math.round(real/.016))),sdt=Math.min(real,.25)/steps;   // substeps keep the camera on time on slower machines
      for(var st=0;st<steps;st++)["x","y","z"].forEach(function(k){sx=spring(camPos[k],camVel[k],want[k],sdt);camPos[k]=sx[0];camVel[k]=sx[1];
        sx=spring(camLook[k],lookVel[k],look[k],sdt);camLook[k]=sx[0];lookVel[k]=sx[1];});}
    if(mode!=="free"&&!REDUCED){camLook.x+=Math.sin(T*.61)*.012;camLook.y+=Math.sin(T*.83+1.3)*.01;}   // handheld drift
    var FM=null;try{FM=envFilmApply(Math.min(real,.1));}catch(_){FM=null;}
    if(FM){camPos.copy(FM.pos);camLook.copy(FM.look);["x","y","z"].forEach(function(k){camVel[k]=0;lookVel[k]=0;});}   // v1.27 an environment's camera film
    camera.position.copy(camPos);camera.lookAt(camLook);try{srFrame(want,look,warpActive,FM);}catch(_){}if(HZROLL)camera.rotateZ(HZROLL);if(FM&&FM.roll)camera.rotateZ(FM.roll);camera.updateMatrixWorld();   // v1.26 Hamza's dutch angle
    // lens: wide when free, normal on focus, long lens on the tour
    var tf=(FM&&FM.fov)||(window.BN95&&BN95.bp&&mode==="free"&&!HZORB?20:0)||HZLENS||(mode==="tour"&&tourPhase!=="overview"?19:mode==="focus"?30:46);/* v1.26 a lens Hamza chose holds */tf+=cameraWarpFovEnvelope*CAMERA_WARP_FOV_BOOST;if(Math.abs(camera.fov-tf)>.01){camera.fov+=(tf-camera.fov)*Math.min(1,real*1.6);camera.updateProjectionMatrix();}
    updateCameraWarpTelemetry(real);
    var fpt=fn&&fn.group?fn.group.getWorldPosition(new THREE.Vector3()):camLook,fdist=camera.position.distanceTo(fpt);
    if(bokeh){bokeh.uniforms.focus.value=fdist;var ap=mode==="tour"?.0034:mode==="focus"?.0024:.0007;bokeh.uniforms.aperture.value+=(ap-bokeh.uniforms.aperture.value)*Math.min(1,dt*2);bokeh.uniforms.maxblur.value=.012;}
    if(window.__bgMat){var bu=window.__bgMat.uniforms.uDim;bu.value+=(((HZORB||!BN_REEL)?0:(PHONE_W?.3:.58))-bu.value)*Math.min(1,dt*1.5);}   // v1.27 the reel stays behind the sphere: quieter on phones, gone inside a world. v1.40: off by default so the void is the same in every view; ?reel=1 brings it back (02-scene.js)
    if(lens){lens.uniforms.uTime.value=T%100;var EG=null;try{EG=envGrade();}catch(_){}EG=EG||{};var gk=Math.min(1,dt*1.5),U=lens.uniforms;   // v1.27 a world's grade eases in and out
      if(!lens._g0)lens._g0={grain:U.uGrain.value,bloom:bloom?bloom.strength:0};var g0=lens._g0;
      /* v1.40, 18 Nov 2026, Banna (Tarek's live prompt): ONE VOID. The grade is capped twice, in envGrade (29-env-scenes.js) and again here: warm -.1 to .1, contrast 1 to 1.06, saturation .94 to 1.06, no lift from a world, vignette fixed at 1, grain at most .01 over the stage's own. */
      U.uWarm.value+=(Math.max(-.1,Math.min(.1,EG.warm||0))-U.uWarm.value)*gk;U.uCon.value+=(Math.max(1,Math.min(1.06,EG.contrast||1))-U.uCon.value)*gk;U.uSat.value+=(Math.max(.94,Math.min(1.06,EG.sat||1))-U.uSat.value)*gk;U.uLift.value+=((U.uCon.value-1)*.47-U.uLift.value)*gk;/* v1.38: a world's contrast is capped at 1.12 and pivots on the void (about .03), not on mid grey, so extra contrast no longer crushes the void to pure black in one view and not in another *//* v1.37 SR-03: a world may deepen the blacks but never lift them, so the void stays one dark value in every view */
      U.uGrain.value+=((EG.grain!=null?Math.min(EG.grain,g0.grain+.01):g0.grain)-U.uGrain.value)*gk;U.uVig.value+=(1-U.uVig.value)*gk;if(bloom)bloom.strength+=((EG.bloom!=null?Math.min(.30,EG.bloom,g0.bloom+.12):g0.bloom)-bloom.strength)*gk;/* v1.37 SR-03: a world may add a little bloom, not swing the exposure of the whole frame */}if(sky)sky.material.uniforms.uTime.value=T;
    if(flare)flare.material.opacity=.11+.04*Math.sin(T*.6);
    if(coreGroup.userData.head){coreGroup.userData.head.lookAt(camera.position);if(!REDUCED){coreGroup.userData.head.rotateZ(Math.sin(T*.8)*.05);if(coreGroup.userData.av)coreGroup.userData.av.tick(T);}}
    if(!REDUCED){coreGroup.userData.cage.rotation.y+=dt*.25;coreGroup.userData.cage.rotation.x+=dt*.1;shell.rotation.y+=dt*.01;
      (coreGroup.userData.rings||[]).forEach(function(r){r.rotation.z+=dt*r.userData.spin;});gallery.rotation.y-=dt*.02;}
    // v1.38, 18 Nov 2026, Banna: the core's pulse follows the number of agents working (idea: HAMZA_CAN_BUILD section 03B). Three or more working is the full pulse. Still under reduced motion.
    var bnWc=0;Object.keys(nodes).forEach(function(k){if(nodes[k].state==="working")bnWc++;});window.__bnLoad=(window.__bnLoad||0)+(Math.min(1,bnWc/3)-(window.__bnLoad||0))*Math.min(1,dt*2);var bnLoad=REDUCED?0:window.__bnLoad;
    var hzl=hzFrame(dt);coreGroup.userData.core.scale.setScalar(1+Math.sin(T*.9)*.018+hzl*.22+bnLoad*.035*Math.sin(T*(2.2+bnLoad*2.4)));if(coreGroup.userData.cage)coreGroup.userData.cage.scale.setScalar(1+hzl*.08);coreGroup.userData.mat.uniforms.uTime.value=T;
    bnLiveMats.forEach(function(m){m.uniforms.uTime.value=T;if(m.uniforms.uMotion)m.uniforms.uMotion.value=REDUCED?0:1;});   // v1.37 SR-01 and SR-02: one time uniform drives every tether pulse and node heart; reduced motion stops the pulses, the fibres stay
    if(!REDUCED){if(window.wsCinStars)window.wsCinStars.rotation.y=T*.004;var cgr=coreGroup.userData.cinRings;if(cgr){cgr.rotation.y=T*.05;cgr.rotation.z=T*.02;}
      for(var wk in nodes){var nn2=nodes[wk];if(nn2&&nn2.group)nn2.group.children.forEach(function(c){if(c.userData&&c.userData.cin)c.rotation.z+=dt*.25;});}}   // WS cinematic: slow, subtle drift only; off under reduced motion
    flowMats.forEach(function(m){m.uniforms.uTime.value=T;});glassMats.forEach(function(m){m.uniforms.uTime.value=T;});cardiacMats.forEach(function(m){m.uniforms.uTime.value=T;});
    beads.forEach(function(b){var u=((T*b.speed+b.off)%1);b.m.position.copy(b.curve.getPointAt(u));b.m.visible=b.on>0;});holoMats.forEach(function(m){m.uniforms.uTime.value=T;});
    if(outHolo){outHolo.born=Math.min(1,outHolo.born+dt*1.5);outHolo.mesh.material.uniforms.uOpacity.value=outHolo.born;outHolo.mesh.lookAt(camera.position);}
    try{envTick(dt,T);}catch(_){}try{bnRouteTick();}catch(_){}   // v1.40: each world's route follows the live state of its workflow (16-world.js)
    if(envSpin.length&&!REDUCED)envSpin.forEach(function(m,i){m.rotation.y+=dt*(.12+i*.03);});tickGifs(dt);galleryItems.forEach(function(it,i){it.edge.material.opacity=.45+.35*Math.sin(T*1.2+i);it.g.lookAt(camera.position);});
    // hover
    var GT=(HANDS||handList.length||GEL)?updateGloves(handList,dt):null;
    raycaster.setFromCamera(mouse,camera);var h=raycaster.intersectObjects(pickables,false)[0],hc=h?(h.object.userData.code||null):null;$("gl").classList.toggle("hover",!!h);
    if(GT&&GT.touch){if(GT.touch!==hovered&&nodes[GT.touch])nodes[GT.touch].pulse=1;hc=GT.touch;}
    if(hc!==hovered){hovered=hc;$("gl").classList.toggle("hover",!!hc);if(hc)tick(hc);}
    // v1.21 fluid connectors: wires trail the camera's motion (soft lag), then settle
    if(!window.__sw){window.__sw={p:camera.position.clone(),v:new THREE.Vector3(),s:new THREE.Vector3(),inv:new THREE.Matrix4()};}
    var SW=window.__sw;SW.v.copy(camera.position).sub(SW.p).multiplyScalar(1/Math.max(dt,.008));SW.p.copy(camera.position);
    SW.v.clampLength(0,40);SW.inv.copy(orbit.matrixWorld).invert();var sv=SW.v.clone().transformDirection(SW.inv).multiplyScalar(Math.min(1.2,SW.v.length()*.035));
    SW.s.lerp(REDUCED?sv.set(0,0,0):sv,Math.min(1,dt*2.4));
    var occ=[];["acard","dock","live","hzw","hold","refs"].forEach(function(id){var el=$(id);if(el&&el.offsetParent!==null){var r=el.getBoundingClientRect();if(r.width>40&&r.height>40&&getComputedStyle(el).opacity>.2)occ.push(r);}});
    var LS=window.__lsv||(window.__lsv=new THREE.Vector3());
    // v1.41, 19 Nov 2026, Banna (Tarek's live prompt, Obsidian.md graph reference): FOCUS & CLUSTER ILLUMINATION.
    // Hovering or focusing one node is the only thing that should dim the rest -- the core hub is never dimmed, it reaches every node.
    try{wsScTick(dt);}catch(_){}try{wsVoidLock();}catch(_){}   // v1.47: the scene controller glides the nodes; the void lock keeps one backdrop in every view
    var bnFocusKey=hovered||focusCode||null,bnFocusActive=!!bnFocusKey;
    Object.keys(nodes).forEach(function(k){var n=nodes[k];if(!n.group)return;
      var bnIsFocused=bnFocusActive&&k===bnFocusKey;
      n.bnDim=(n.bnDim==null?1:n.bnDim)+((bnFocusActive?(bnIsFocused?1:.32):1)-(n.bnDim==null?1:n.bnDim))*Math.min(1,dt*8);
      var bob=REDUCED?0:Math.sin(T*1.2+n.phase)*.12;n.pushv=(n.pushv||0)+(((GT&&GT.push.indexOf(k)>=0)?1.1:0)-(n.pushv||0))*Math.min(1,dt*5);n.group.position.copy(n.dir).multiplyScalar((n.rad||R)+bob+n.hover*.4+n.pushv);   // v1.47: n.rad is set by the scene controller (35-scene-controller.js); R when none
      if(window.Elastic){Elastic.setHome(k,n.group.position);var bnEo=Elastic.offset(k);if(bnEo)n.group.position.add(bnEo);}   // v1.0 elastic: a draggable spring offset on top of the home this line just computed -- every line below keeps reading n.group.position as it always has
      // v1.41: ELASTIC TETHERS. The fibre curve is still the static Bezier built in 05-agents.js, but uSway (already trailing the camera,
      // v1.37) now also carries the live gap between the node's resting spot and where it actually is right now -- the bob, the hover
      // growth, a hand push -- so the tether visibly flexes toward a moving node instead of staying glued to its rest position.
      if(n.wireMat&&n.wireMat.uniforms&&n.wireMat.uniforms.uSway){var bnRest=n.sc?n.sc.rest:(n._bnRest||(n._bnRest=n.dir.clone().multiplyScalar(R))),bnOff=n.group.position.clone().sub(bnRest);
        n.wireMat.uniforms.uSway.value.copy(SW.s).multiplyScalar(-1);if(n.wireMat.uniforms.uEndOffset){n.wireMat.uniforms.uEndOffset.value.copy(bnOff);   // v1.47: the tip is locked to the node (pow(uv.x,1.35) in the shader)
          /* v1.48 elastic mid-section: a damped spring chases the node's offset; its lag and overshoot bow the middle of the fibre (uSway, sin profile) while the tip stays locked */
          var bnS=n.bnSp||(n.bnSp={p:new THREE.Vector3(),v:new THREE.Vector3()});
          if(REDUCED)bnS.p.copy(bnOff);else{bnS.v.addScaledVector(bnOff.clone().sub(bnS.p),dt*70).multiplyScalar(Math.exp(-dt*7.5));bnS.p.addScaledVector(bnS.v,dt);}
          n.wireMat.uniforms.uSway.value.addScaledVector(bnS.p.clone().sub(bnOff),.9);}
        if(n.wireMat.uniforms.uDim){var bnBase=n.wireMat.userData.bnBaseDim!=null?n.wireMat.userData.bnBaseDim:n.wireMat.uniforms.uDim.value;n.wireMat.uniforms.uDim.value=bnBase*n.bnDim;}}
      n.hover+=((k===hovered?1:0)-n.hover)*Math.min(1,dt*10);n.pulse=Math.max(0,n.pulse-dt*1.5);
      var sc=1+n.hover*.06+n.pulse*.3+(n.state==="working"&&!REDUCED?Math.sin(T*6)*.08:0);n.body.scale.setScalar(sc);
      if(n.head){n.head.scale.setScalar(.95*sc);n.head.lookAt(camera.position);if(n.av&&!REDUCED)n.av.tick(T);if(!REDUCED){n.head.rotateZ(Math.sin(T*(n.state==="working"?5:.9)+n.phase)*(n.state==="working"?.13:.05));n.head.rotateX(n.state==="working"?Math.sin(T*3.1+n.phase)*.1:0);}}
      if(n.label){n.group.getWorldPosition(LV);var ld=camera.position.distanceTo(LV),lo=(k===focusCode&&document.body.classList.contains("carding"))?0:Math.max(0,Math.min(1,(ld-6)/6));
        // v1.25 phone: names only on the near side, or for agents working, blocked or touched, so they never pile up
        var bnLive=!(n.state==="idle"||n.state==="done")||n.hover>.1||k===focusCode;   // v1.38: working, queued, waiting and blocked agents keep their name in front
        if(PHONE_W&&lo>0&&!bnLive&&ld>cam.radius-R*.35)lo=0;
        var kk=Math.max(.45,Math.min(1.6,ld*Math.tan(camera.fov*Math.PI/360)/(PHONE_W?7.5:9.5)))*1.16;
        // v1.38 label depth (idea: HAMZA_CAN_BUILD section 03B): names on the far side of the sphere drop to .18 opacity and .88 scale, so the front reads first
        var bnF=bnLive?1:Math.max(0,Math.min(1,(LV.dot(camera.position)/(Math.max(.001,LV.length())*Math.max(.001,camera.position.length()))+.3)/.6));lo*=.72+.28*bnF;kk*=.88+.12*bnF;if(n.uiHide)lo*=.12;   // v1.50: far-side names floor at .72 opacity, never fade into the grid
        var bnAct=(k===focusCode||n.hover>.1||n.state==="working")?1:0;
        n.label.scale.set(3.2*kk,kk,1);n.label.position.y=.55+.45*kk;
        if(occ.length&&lo>0){LS.copy(LV).project(camera);var sx2=(LS.x+1)/2*innerWidth,sy2=(1-LS.y)/2*innerHeight;for(var oi=0;oi<occ.length;oi++){var o=occ[oi];if(sx2>o.left-30&&sx2<o.right+30&&sy2>o.top-16&&sy2<o.bottom+16){lo=0;break;}}}
        n.label.material.opacity+=(lo-n.label.material.opacity)*Math.min(1,dt*10);
        if(n.label.userData&&n.label.userData.ring){var bnRm=n.label.userData.ring.material;bnRm.opacity+=(bnAct*n.label.material.opacity-bnRm.opacity)*Math.min(1,dt*10);}}
      n.ring.lookAt(camera.position);
      var bnWait=n.state==="hold"||n.state==="asking"||n.state==="waiting";   // v1.38: waiting on Tarek is its own look (slow amber breath), not the red blink of blocked
      var lit=n.state==="working"?1:(k===focusCode||k===hovered)?1:(n.state==="blocked"||bnWait)?.6:0;n.holo.group.visible=hu0(n)>.15||lit>0;
      var hu=n.holo.mat.uniforms;hu.uOpacity.value+=(lit-hu.uOpacity.value)*Math.min(1,dt*4);
      n.holo.update(REDUCED?0:T,n.state==="working"?2.2:1);n.holo.group.lookAt(camera.position);
      var rp=n.state==="working"?.6+.4*Math.sin(T*8):n.state==="blocked"?(Math.sin(T*9)>0?1:.15):n.state==="done"?.85:bnWait?(REDUCED?.8:.6+.3*Math.sin(T*1.7+n.phase)):n.state==="queued"?.5:.45+.2*Math.sin(T*1.4+n.phase);
      n.ring.material.opacity=rp*n.bnDim;n.mat.emissiveIntensity=(n.state==="idle"?.5:.9)*(.7+.3*rp)*(.4+.6*n.bnDim);   // v1.41: cluster illumination dims a non-focused node's ring and glass heart, never to black
      if(n.coreMat)n.coreMat.uniforms.uGain.value=(n.state==="idle"?.72:1.05)*(.85+.15*rp)*(.5+.5*n.bnDim);});   // v1.37 SR-02: an idle node is dimmed, never grey; its heart keeps its hue. v1.41: further dimmed when a sibling is focused
    if(window.Elastic){Elastic.step(dt);
      // The Core's sprung offset moves the whole network as one rigid body (Core, agents, their tethers, worlds, shell, gallery); nothing inside the Core changes.
      var kro=Elastic.offset("KR");if(kro){coreGroup.position.copy(kro);orbit.position.copy(kro);shell.position.copy(kro);gallery.position.copy(kro);if(envGroup)envGroup.position.copy(kro);}
      (window.__envList||[]).forEach(function(en){var id="env:"+en.id;if(!Elastic.has(id))Elastic.addEnvironment(id,{home:en.home,tetherTo:[{id:"KR",k:40}]});Elastic.setHome(id,en.home);var eo=Elastic.offset(id);if(eo)en.g.position.copy(en.home).add(eo);});try{bnRouteLockAll();}catch(_){}}   // v1.0 elastic: once per frame, after every node's home for THIS frame is set -- next frame reads the settled offsets
    for(var i=packets.length-1;i>=0;i--){var p=packets[i];p.t+=dt/p.dur;var u=p.inward?1-p.t:p.t;
      if(p.t>=1){orbit.remove(p.g);packets.splice(i,1);continue;}p.g.position.copy(p.curve.getPoint(Math.max(0,Math.min(1,u))));}
    for(var j=ripples.length-1;j>=0;j--){var r=ripples[j];r.t+=dt;r.m.scale.setScalar(1+r.t*3);r.m.material.opacity=Math.max(0,.9-r.t*1.4);
      if(r.t>.7){scene.remove(r.m);ripples.splice(j,1);}}
    if(ENVB.length)envBuildTick(Math.min(.25,real));
    try{bn95Frame(dt);}catch(_){}updateListener();if(composer){try{composer.render();if(!HZP.fbChk&&++HZP.fbN>2){HZP.fbChk=1;var gl=renderer.getContext();renderer.setRenderTarget(composer.readBuffer);var fs=gl.checkFramebufferStatus(gl.FRAMEBUFFER);renderer.setRenderTarget(null);if(fs!==gl.FRAMEBUFFER_COMPLETE)throw new Error("framebuffer incomplete "+fs);}}catch(e){console.warn("[hamza] composer failed, rendering direct",e);try{renderer.setRenderTarget(null);}catch(_){}composer=null;bloom=null;bokeh=null;lens=null;renderer.render(scene,camera);}}else renderer.render(scene,camera);
  }
  requestAnimationFrame(frame);

