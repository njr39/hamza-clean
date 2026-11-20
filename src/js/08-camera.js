  /* ================= CAMERA: drag orbit, zoom, spring ================= */
  var dragging=false,lx=0,ly=0,idleT=0,pinch=0,downX=0,downY=0,camMom={t:0,p:0},lastMoveT=0,lastAudioMoveT=0,touchPoints={},touchPinched=false;
  if(GL_OK){
    var cv=$("gl");
    cv.addEventListener("pointerdown",function(e){
      try{envFilmStop();}catch(_){}
      lastAudioMoveT=performance.now();
      if(e.pointerType==="touch"){
        if(!Object.keys(touchPoints).length)touchPinched=false;
        touchPoints[e.pointerId]={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY};
        if(Object.keys(touchPoints).length>1){touchPinched=true;dragging=false;pinch=0;cv.classList.remove("drag");}
        else{dragging=true;camMom.t=0;camMom.p=0;lx=downX=e.clientX;ly=downY=e.clientY;cv.classList.add("drag");}
        try{cv.setPointerCapture(e.pointerId);}catch(_){}
        userInput();return;
      }
      dragging=true;camMom.t=0;camMom.p=0;lx=downX=e.clientX;ly=downY=e.clientY;cv.classList.add("drag");cv.setPointerCapture(e.pointerId);userInput();
    });
    cv.addEventListener("pointermove",function(e){
      mouse.x=e.clientX/innerWidth*2-1;mouse.y=-(e.clientY/innerHeight)*2+1;
      if(e.pointerType==="touch"&&touchPoints[e.pointerId]){
        touchPoints[e.pointerId].x=e.clientX;touchPoints[e.pointerId].y=e.clientY;
        var ids=Object.keys(touchPoints);
        if(ids.length>1){
          var p1=touchPoints[ids[0]],p2=touchPoints[ids[1]],d=Math.hypot(p1.x-p2.x,p1.y-p2.y);
          if(pinch){if(HZORB)HZORB.r=Math.min(40,Math.max(3,HZORB.r-(d-pinch)*.03));else cam.tRadius=Math.min(MAXR,Math.max(11,cam.tRadius-(d-pinch)*.05));
            try{var audio=window.CerebroSpaceAudio,at=performance.now();if(audio)audio.updateTouchDrag(Math.abs(d-pinch)/Math.max(8,at-lastAudioMoveT)/1.2);lastAudioMoveT=at;}catch(_){}}
          pinch=d;return;
        }
        if(!dragging)return;
        var tdx=e.clientX-lx,tdy=e.clientY-ly,at=performance.now();lx=e.clientX;ly=e.clientY;
        try{var audio=window.CerebroSpaceAudio;if(audio)audio.updateTouchDrag(Math.hypot(tdx,tdy)/Math.max(8,at-lastAudioMoveT)/1.2);lastAudioMoveT=at;}catch(_){}
        if(mode!=="free"&&Math.hypot(e.clientX-downX,e.clientY-downY)>5){closeCard();goFree();}
        if(HZORB){HZORB.th+=tdx*.006;HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph-tdy*.006));userInput();return;}
        if(mode==="free"){cam.tTheta+=tdx*.006;cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi-tdy*.006));}
        userInput();return;
      }
      if(!dragging)return;var dx=e.clientX-lx,dy=e.clientY-ly,at=performance.now();lx=e.clientX;ly=e.clientY;
      try{var audio=window.CerebroSpaceAudio;if(audio)audio.updateTouchDrag(Math.hypot(dx,dy)/Math.max(8,at-lastAudioMoveT)/1.2);lastAudioMoveT=at;}catch(_){}
      if(mode!=="free"&&Math.hypot(e.clientX-downX,e.clientY-downY)>5){closeCard();goFree();}
      if(HZORB){HZORB.th+=dx*.006;HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph-dy*.006));userInput();return;}
      if(mode==="free"){cam.tTheta+=dx*.006;cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi-dy*.006));var nt=performance.now(),dtm=Math.max(8,nt-lastMoveT)/1000;lastMoveT=nt;camMom.t=camMom.t*.6+(dx*.006/dtm)*.4;camMom.p=camMom.p*.6+(-dy*.006/dtm)*.4;}userInput();});
    function endTouchPointer(e,allowPick){
      var p=touchPoints[e.pointerId];if(!p)return false;
      var wasOnly=Object.keys(touchPoints).length===1;delete touchPoints[e.pointerId];pinch=0;
      var ids=Object.keys(touchPoints);
      if(ids.length){var remain=touchPoints[ids[0]];lx=downX=remain.x;ly=downY=remain.y;dragging=ids.length===1;cv.classList.toggle("drag",dragging);return true;}
      dragging=false;cv.classList.remove("drag");
      try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.endTouchDrag();}catch(_){}
      if(allowPick&&wasOnly&&!touchPinched&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<5)pick(e);
      touchPinched=false;return true;
    }
    cv.addEventListener("pointerup",function(e){if(endTouchPointer(e,true))return;dragging=false;cv.classList.remove("drag");try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.endTouchDrag();}catch(_){}if(performance.now()-lastMoveT>90){camMom.t=0;camMom.p=0;}camMom.t=Math.max(-2.4,Math.min(2.4,camMom.t));camMom.p=Math.max(-1.6,Math.min(1.6,camMom.p));
      if(Math.hypot(e.clientX-downX,e.clientY-downY)<5)pick(e);});
    cv.addEventListener("pointercancel",function(e){if(endTouchPointer(e,false)){camMom.t=0;camMom.p=0;return;}dragging=false;cv.classList.remove("drag");try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.endTouchDrag();}catch(_){}});
    cv.addEventListener("wheel",function(e){e.preventDefault();try{envFilmStop();}catch(_){}if(mode!=="free"){closeCard();goFree();}userInput();if(HZORB){HZORB.r=Math.min(40,Math.max(3,HZORB.r+e.deltaY*.01));return;}cam.tRadius=Math.min(MAXR,Math.max(11,cam.tRadius+e.deltaY*.02));},{passive:false});
    addEventListener("resize",function(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(window.__bgFit)try{__bgFit();}catch(e){}PHONE_W=innerWidth<640;MAXR=Math.max(70,baseRadius()*1.7);cam.tRadius=initialRadius();if(composer)composer.setSize(innerWidth,innerHeight);if(bokeh)bokeh.uniforms.aspect.value=camera.aspect;if(gloves)gloves.resize();});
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

