  /* ================= CAMERA: drag orbit, zoom, spring ================= */
  var dragging=false,lx=0,ly=0,idleT=0,pinch=0,downX=0,downY=0,camMom={t:0,p:0},lastMoveT=0;
  if(GL_OK){
    var cv=$("gl");
    cv.addEventListener("pointerdown",function(e){try{envFilmStop();}catch(_){}dragging=true;camMom.t=0;camMom.p=0;lx=downX=e.clientX;ly=downY=e.clientY;cv.classList.add("drag");cv.setPointerCapture(e.pointerId);userInput();});
    cv.addEventListener("pointermove",function(e){
      mouse.x=e.clientX/innerWidth*2-1;mouse.y=-(e.clientY/innerHeight)*2+1;
      if(!dragging)return;var dx=e.clientX-lx,dy=e.clientY-ly;lx=e.clientX;ly=e.clientY;
      if(mode!=="free"&&Math.hypot(e.clientX-downX,e.clientY-downY)>5){closeCard();goFree();}
      if(HZORB){HZORB.th+=dx*.006;HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph-dy*.006));userInput();return;}
      if(mode==="free"){cam.tTheta+=dx*.006;cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi-dy*.006));var nt=performance.now(),dtm=Math.max(8,nt-lastMoveT)/1000;lastMoveT=nt;camMom.t=camMom.t*.6+(dx*.006/dtm)*.4;camMom.p=camMom.p*.6+(-dy*.006/dtm)*.4;}userInput();});
    cv.addEventListener("pointerup",function(e){dragging=false;cv.classList.remove("drag");if(performance.now()-lastMoveT>90){camMom.t=0;camMom.p=0;}camMom.t=Math.max(-2.4,Math.min(2.4,camMom.t));camMom.p=Math.max(-1.6,Math.min(1.6,camMom.p));
      if(Math.hypot(e.clientX-downX,e.clientY-downY)<5)pick(e);});
    cv.addEventListener("wheel",function(e){e.preventDefault();try{envFilmStop();}catch(_){}if(mode!=="free"){closeCard();goFree();}userInput();if(HZORB){HZORB.r=Math.min(40,Math.max(3,HZORB.r+e.deltaY*.01));return;}cam.tRadius=Math.min(MAXR,Math.max(11,cam.tRadius+e.deltaY*.02));},{passive:false});
    cv.addEventListener("touchmove",function(e){if(e.touches.length===2){var d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
      if(pinch){if(HZORB)HZORB.r=Math.min(40,Math.max(3,HZORB.r-(d-pinch)*.03));else cam.tRadius=Math.min(MAXR,Math.max(11,cam.tRadius-(d-pinch)*.05));}pinch=d;}},{passive:true});
    cv.addEventListener("touchend",function(){pinch=0;});
    addEventListener("resize",function(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(window.__bgFit)try{__bgFit();}catch(e){}PHONE_W=innerWidth<640;MAXR=Math.max(70,baseRadius()*1.7);cam.tRadius=baseRadius();if(composer)composer.setSize(innerWidth,innerHeight);if(bokeh)bokeh.uniforms.aspect.value=camera.aspect;if(gloves)gloves.resize();});
  }
  function pick(e){
    mouse.x=e.clientX/innerWidth*2-1;mouse.y=-(e.clientY/innerHeight)*2+1;raycaster.setFromCamera(mouse,camera);
    var hit=raycaster.intersectObjects(pickables,false)[0];
    try{var eh=envPickAt(raycaster);if(eh&&(!hit||eh.distance<hit.distance)){envPicked(eh);return;}}catch(_){}   // v1.26 a phase, the hologram, or a whole environment
    if(!hit)return;
    if(hit.object.userData.media!=null){openMedia(hit.object.userData.media);return;}
    var code=hit.object.userData.code;
    showDetail(code);ripple(code);if(nodes[code])nodes[code].pulse=1;tick(code);
  }
  var hovered=null;
  function spring(cur,vel,target,dt){var k=3.8*6,d=.88;var a=(target-cur)*k;vel=(vel+a*dt)*Math.pow(d,dt*60);return[cur+vel*dt,vel];}

