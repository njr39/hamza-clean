  /* ================= CAMERA: drag orbit, zoom, spring ================= */
  var dragging=false,lx=0,ly=0,idleT=0,pinch=0,downX=0,downY=0,camMom={t:0,p:0},lastMoveT=0,lastAudioMoveT=0,touchPoints={},touchPinched=false;

  /* v1.8 (Banna, 21 Nov 2026): ten global camera speed levels. One level (1..10, default 5) scales every camera movement: drag gain, drag resistance (heavier at low levels), momentum, wheel, pinch, spin, stepped moves, hand drags. Same code path in the main stage and inside every sub-environment (HZORB). The number is never spoken or printed unless 39 asks. */
  var BNSPD={L:5,MIN:1,MAX:10};
  function bnSpdF(){return Math.pow(1.3,BNSPD.L-5);}   // level 1 = .35x, 5 = 1x, 10 = 3.7x
  function bnSpdSet(l){BNSPD.L=Math.max(BNSPD.MIN,Math.min(BNSPD.MAX,Math.round(l)));return BNSPD.L;}
  function bnDragD(px,base){var f=bnSpdF(),v=px*base*f,m=.05+.07*f;return Math.max(-m,Math.min(m,v));}   // radians per pointer event; the cap is the drag resistance: a fast flick cannot snap the camera
  function bnDragDamp(){return .9+(BNSPD.MAX-BNSPD.L)*.26;}   // momentum decay per second: low level stops quickly (heavy), high level glides
  function canvasPointer(x,y){var r=$("gl").getBoundingClientRect();mouse.x=(x-r.left)/r.width*2-1;mouse.y=1-(y-r.top)/r.height*2;}
  var nodeDragCode=null,nodeDragPointer=null,downT=0,bnDragPlane=GL_OK?new THREE.Plane():null,bnDragPt=GL_OK?new THREE.Vector3():null,bnDragN=GL_OK?new THREE.Vector3():null;   // v1.0 elastic: node grab-and-drag, layered on top of the existing camera-orbit drag below
  function bnPickNode(e){   // same precedence as pick() below: an environment hit always wins over a node
    canvasPointer(e.clientX,e.clientY);raycaster.setFromCamera(mouse,camera);
    try{if(envPickAt(raycaster))return null;}catch(_){}
    var hit=raycaster.intersectObjects(pickables,false)[0];
    if(!hit||hit.object.userData.media!=null||!hit.object.userData.code)return null;
    return hit.object.userData.code;
  }
  if(GL_OK){
    var cv=$("gl");
    cv.addEventListener("pointerdown",function(e){
      cancelCameraWarp("pointer-down");try{envFilmStop();}catch(_){}
      lastAudioMoveT=performance.now();
      if(e.pointerType==="touch"){
        if(!Object.keys(touchPoints).length)touchPinched=false;
        touchPoints[e.pointerId]={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY};
        if(Object.keys(touchPoints).length>1){
          if(nodeDragCode){Elastic.release(nodeDragCode);nodeDragCode=null;nodeDragPointer=null;}
          touchPinched=true;dragging=false;var pts=Object.values(touchPoints);pinch=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);cv.classList.remove("drag");
          try{cv.setPointerCapture(e.pointerId);}catch(_){}userInput();return;
        }
      }
      if(window.Elastic&&Elastic.enabled&&!e.ctrlKey&&!e.metaKey){
        var bnCode=bnPickNode(e);
        if(bnCode&&nodes[bnCode]&&(nodes[bnCode].group||bnCode==="KR")){
          nodeDragCode=bnCode;nodeDragPointer=e.pointerId;downX=e.clientX;downY=e.clientY;downT=performance.now();
          if(bnCode==="KR")bnDragPt.copy(coreGroup.position);else nodes[bnCode].group.getWorldPosition(bnDragPt);
          camera.getWorldDirection(bnDragN);bnDragPlane.setFromNormalAndCoplanarPoint(bnDragN,bnDragPt);
          try{cv.setPointerCapture(e.pointerId);}catch(_){}cv.classList.add("drag");userInput();return;
        }
      }
      if(e.pointerType==="touch"){
        dragging=true;camMom.t=0;camMom.p=0;lx=downX=e.clientX;ly=downY=e.clientY;cv.classList.add("drag");
        try{cv.setPointerCapture(e.pointerId);}catch(_){}
        userInput();return;
      }
      dragging=true;camMom.t=0;camMom.p=0;lx=downX=e.clientX;ly=downY=e.clientY;cv.classList.add("drag");cv.setPointerCapture(e.pointerId);userInput();
    });
    cv.addEventListener("pointermove",function(e){
      canvasPointer(e.clientX,e.clientY);
      if(nodeDragCode&&e.pointerId===nodeDragPointer){
        if(touchPoints[e.pointerId]){touchPoints[e.pointerId].x=e.clientX;touchPoints[e.pointerId].y=e.clientY;}
        raycaster.setFromCamera(mouse,camera);
        if(raycaster.ray.intersectPlane(bnDragPlane,bnDragPt)){if(nodeDragCode==="KR")Elastic.grab("KR",bnDragPt);else{orbit.updateMatrixWorld();Elastic.grab(nodeDragCode,orbit.worldToLocal(bnDragPt.clone()));}}
        return;
      }
      if(e.pointerType==="touch"&&touchPoints[e.pointerId]){
        touchPoints[e.pointerId].x=e.clientX;touchPoints[e.pointerId].y=e.clientY;
        var ids=Object.keys(touchPoints);
        if(ids.length>1){
          var p1=touchPoints[ids[0]],p2=touchPoints[ids[1]],d=Math.hypot(p1.x-p2.x,p1.y-p2.y);
          if(pinch){if(HZORB)HZORB.r=Math.min(40,Math.max(3,HZORB.r-(d-pinch)*.03*bnSpdF()));else cam.tRadius=Math.min(MAXR,Math.max(11,cam.tRadius-(d-pinch)*.05*bnSpdF()));
            try{var audio=window.CerebroSpaceAudio,at=performance.now();if(audio)audio.updateTouchDrag(Math.abs(d-pinch)/Math.max(8,at-lastAudioMoveT)/1.2);lastAudioMoveT=at;}catch(_){}}
          pinch=d;return;
        }
        if(!dragging)return;
        var tdx=e.clientX-lx,tdy=e.clientY-ly,at=performance.now();lx=e.clientX;ly=e.clientY;
        try{var audio=window.CerebroSpaceAudio;if(audio)audio.updateTouchDrag(Math.hypot(tdx,tdy)/Math.max(8,at-lastAudioMoveT)/1.2);lastAudioMoveT=at;}catch(_){}
        if(mode!=="free"&&Math.hypot(e.clientX-downX,e.clientY-downY)>5){closeCard();goFree();}
        if(HZORB){HZORB.th+=bnDragD(tdx,.006);HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph-bnDragD(tdy,.006)));userInput();return;}
        if(mode==="free"){cam.tTheta+=bnDragD(tdx,.006);cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi-bnDragD(tdy,.006)));}
        userInput();return;
      }
      if(!dragging)return;var dx=e.clientX-lx,dy=e.clientY-ly,at=performance.now();lx=e.clientX;ly=e.clientY;
      try{var audio=window.CerebroSpaceAudio;if(audio)audio.updateTouchDrag(Math.hypot(dx,dy)/Math.max(8,at-lastAudioMoveT)/1.2);lastAudioMoveT=at;}catch(_){}
      if(mode!=="free"&&Math.hypot(e.clientX-downX,e.clientY-downY)>5){closeCard();goFree();}
      if(HZORB){HZORB.th+=bnDragD(dx,.006);HZORB.ph=Math.min(1.5,Math.max(.12,HZORB.ph-bnDragD(dy,.006)));userInput();return;}
      if(mode==="free"){cam.tTheta+=bnDragD(dx,.006);cam.tPhi=Math.min(2.7,Math.max(.35,cam.tPhi-bnDragD(dy,.006)));var nt=performance.now(),dtm=Math.max(8,nt-lastMoveT)/1000;lastMoveT=nt;camMom.t=camMom.t*.6+(bnDragD(dx,.006)/dtm)*.4;camMom.p=camMom.p*.6+(-bnDragD(dy,.006)/dtm)*.4;}userInput();});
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
    cv.addEventListener("pointerup",function(e){
      if(nodeDragCode&&e.pointerId===nodeDragPointer){
        var bnCode=nodeDragCode;nodeDragCode=null;nodeDragPointer=null;cv.classList.remove("drag");try{cv.releasePointerCapture(e.pointerId);}catch(_){}
        Elastic.release(bnCode);
        endTouchPointer(e,false);
        if(Math.hypot(e.clientX-downX,e.clientY-downY)<5&&performance.now()-downT<150){showDetail(bnCode);ripple(bnCode);if(nodes[bnCode])nodes[bnCode].pulse=1;tick(bnCode);}
        return;
      }
      if(endTouchPointer(e,true))return;dragging=false;cv.classList.remove("drag");try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.endTouchDrag();}catch(_){}if(performance.now()-lastMoveT>90){camMom.t=0;camMom.p=0;}camMom.t=Math.max(-2.4,Math.min(2.4,camMom.t));camMom.p=Math.max(-1.6,Math.min(1.6,camMom.p));
      if(Math.hypot(e.clientX-downX,e.clientY-downY)<5)pick(e);});
    cv.addEventListener("pointercancel",function(e){
      if(nodeDragCode&&e.pointerId===nodeDragPointer){var bnCode=nodeDragCode;nodeDragCode=null;nodeDragPointer=null;cv.classList.remove("drag");Elastic.release(bnCode);endTouchPointer(e,false);return;}
      if(endTouchPointer(e,false)){camMom.t=0;camMom.p=0;return;}dragging=false;cv.classList.remove("drag");try{if(window.CerebroSpaceAudio)window.CerebroSpaceAudio.endTouchDrag();}catch(_){}});
    ["touchmove","gesturechange"].forEach(function(type){cv.addEventListener(type,function(e){if(e.cancelable)e.preventDefault();},{passive:false});});
    cv.addEventListener("wheel",function(e){e.preventDefault();try{envFilmStop();}catch(_){}if(mode==="focus"){SR_FZ=Math.min(2.4,Math.max(.45,SR_FZ*(1+e.deltaY*.0012*bnSpdF())));interactT=0;quietT=0;cancelCameraWarp("user-input");return;}if(mode!=="free"){closeCard();goFree();}userInput();if(HZORB){HZORB.r=Math.min(40,Math.max(3,HZORB.r+e.deltaY*.01*bnSpdF()));return;}cam.tRadius=Math.min(MAXR,Math.max(11,cam.tRadius+e.deltaY*.02*bnSpdF()));},{passive:false});
    addEventListener("resize",function(){var hd=hzDpr();if(window.BN95&&BN95.dprMax)hd=Math.min(hd,BN95.dprMax);if(Math.abs(hd-renderer.getPixelRatio())>.01&&!(BN95&&BN95.dprOff===true&&hd>renderer.getPixelRatio())){renderer.setPixelRatio(hd);try{composer&&composer.setPixelRatio(hd);}catch(e){}}renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(window.__bgFit)try{__bgFit();}catch(e){}PHONE_W=innerWidth<640;MAXR=Math.max(70,baseRadius()*1.7);cam.tRadius=initialRadius();if(composer)try{composer.setSize(innerWidth,innerHeight);}catch(e){console.warn("[hamza] composer resize failed",e);composer=null;bloom=null;bokeh=null;lens=null;}if(bokeh)bokeh.uniforms.aspect.value=camera.aspect;if(gloves)gloves.resize();});
  }
  function pick(e){
    canvasPointer(e.clientX,e.clientY);raycaster.setFromCamera(mouse,camera);
    try{if(typeof wsbmPlayAt==="function"&&wsbmPlayAt(raycaster))return;}catch(_){}   // v2.2 WS: a click or pinch on a BANBAN media panel plays its film
    var hit=raycaster.intersectObjects(pickables,false)[0];
    try{var eh=envPickAt(raycaster);if(eh&&(!hit||eh.distance<hit.distance)){envPicked(eh);return;}}catch(_){}   // v1.26 a phase, the hologram, or a whole environment
    if(!hit)return;
    if(hit.object.userData.media!=null){openMedia(hit.object.userData.media);return;}
    var code=hit.object.userData.code;
    showDetail(code);ripple(code);if(nodes[code])nodes[code].pulse=1;tick(code);
  }
  var hovered=null;
  function spring(cur,vel,target,dt){var k=3.8*6,d=.88;var a=(target-cur)*k;vel=(vel+a*dt)*Math.pow(d,dt*60);return[cur+vel*dt,vel];}
  var cameraWarp=null,cameraWarpLastPosition=GL_OK?camera.position.clone():null,cameraWarpFovEnvelope=0,cameraWarpTelemetry={scopeId:"hamza-sphere-core",mode:"ORBIT",destination:"Sphere Core",speedKmS:0,speedAuS:0,headingDeg:0,progress:0,driftEnabled:false},cameraWarpEventAt=0;
  var CAMERA_WARP_DURATION=1.35,CAMERA_WARP_FOV_BOOST=7,CAMERA_WARP_UNITS_TO_KM=15000000;
  function cameraWarpCenter(target,out){if(target&&target.getWorldPosition)return target.getWorldPosition(out);return out.copy(target);}
  function cameraWarpRadius(target){
    if(target&&target.userData&&Number.isFinite(target.userData.boundingRadius)&&target.userData.boundingRadius>0)return target.userData.boundingRadius;
    var box=new THREE.Box3().setFromObject(target);if(!box.isEmpty()){var sphere=box.getBoundingSphere(new THREE.Sphere());return Math.max(.25,sphere.radius);}
    return .6;
  }
  function beginCameraWarp({target=null,position=null,lookAt=null,options={}}){
    if(!GL_OK||!camera)return false;
    var center=new THREE.Vector3();
    if(target)cameraWarpCenter(target,center);else if(lookAt)center.copy(lookAt);else return false;
    var radius=target?cameraWarpRadius(target):.6;
    var minimum=Number.isFinite(options.minStandoff)&&options.minStandoff>0?options.minStandoff:1.6;
    var multiplier=Number.isFinite(options.standoffMultiplier)&&options.standoffMultiplier>0?options.standoffMultiplier:3.2;
    var standoff=Number.isFinite(options.standoff)&&options.standoff>0?options.standoff:Math.max(minimum,radius*multiplier);
    var from=camPos?camPos.clone():camera.position.clone(),direction=new THREE.Vector3(),endPosition=new THREE.Vector3(),endLook=new THREE.Vector3();
    if(position){
      endPosition.copy(position);
      direction.subVectors(endPosition,center);
      standoff=direction.length();
      if(standoff<1e-4){direction.set(0,.25,1);standoff=minimum;}else direction.normalize();
      if(Number.isFinite(options.standoff)&&options.standoff>0)standoff=options.standoff;
    }else{
      direction.subVectors(from,center);
      if(direction.lengthSq()<1e-6)direction.set(0,.25,1);
      direction.normalize();
      endPosition.copy(center).addScaledVector(direction,standoff);
    }
    if(target&&target.userData)target.userData.warpScopeId="hamza-sphere-core";
    endLook.copy(lookAt||center);
    var duration=Number.isFinite(options.duration)&&options.duration>0?options.duration:CAMERA_WARP_DURATION;
    cameraWarp={
      target:target,
      position:position?position.clone():null,
      lookOffset:lookAt?lookAt.clone().sub(center):new THREE.Vector3(),
      startPosition:from,
      startLook:camLook?camLook.clone():camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(5)),
      endPosition:endPosition,
      endLook:endLook,
      direction:direction,
      center:center,
      standoff:standoff,
      duration:duration,
      elapsed:0,
      progress:0
    };
    cameraWarpTelemetry.mode="WARP_TRANSIT";
    cameraWarpTelemetry.destination=options.label||(target&&(target.userData&&target.userData.label||target.name))||"Core Node";
    cameraWarpTelemetry.progress=0;
    delete cameraWarpTelemetry.cancelReason;
    return true;
  }
  function warpCameraToObject(target,options){if(!target||!target.getWorldPosition)return false;return beginCameraWarp({target:target,options:options||{}});}
  function warpCameraToPose(position,lookAt,options){if(!position||!lookAt)return false;return beginCameraWarp({position:position,lookAt:lookAt,options:options||{}});}
  function cancelCameraWarp(reason){
    if(!cameraWarp)return false;
    cameraWarp=null;cameraWarpFovEnvelope=0;cameraWarpTelemetry.mode=mode==="tour"?"TOUR":"ORBIT";cameraWarpTelemetry.progress=0;
    cameraWarpTelemetry.cancelReason=reason||"user-input";return true;
  }
  function updateCameraWarp(dt){
    var w=cameraWarp;if(!w){cameraWarpFovEnvelope=0;return false;}
    w.elapsed+=Math.max(0,Math.min(dt,.1));
    var raw=Math.min(1,w.elapsed/w.duration),t=raw*raw*raw*(raw*(raw*6-15)+10);
    cameraWarpFovEnvelope=Math.sin(Math.PI*raw);
    if(w.target){
      cameraWarpCenter(w.target,w.center);
      w.endPosition.copy(w.center).addScaledVector(w.direction,w.standoff);
      w.endLook.copy(w.center).add(w.lookOffset);
    }
    camPos.lerpVectors(w.startPosition,w.endPosition,t);
    camLook.lerpVectors(w.startLook,w.endLook,t);
    w.progress=raw;cameraWarpTelemetry.progress=raw;cameraWarpTelemetry.mode="WARP_TRANSIT";
    if(raw>=1){
      camPos.copy(w.endPosition);camLook.copy(w.endLook);
      cameraWarp=null;cameraWarpFovEnvelope=0;cameraWarpTelemetry.mode=mode==="tour"?"TOUR":"ORBIT";cameraWarpTelemetry.progress=0;
    }
    return true;
  }
  function updateCameraWarpTelemetry(dt){
    if(!GL_OK||!camera)return;
    var step=Math.max(.001,dt),pos=camera.position;
    if(cameraWarpLastPosition){var kmS=pos.distanceTo(cameraWarpLastPosition)/step*CAMERA_WARP_UNITS_TO_KM;cameraWarpTelemetry.speedKmS=Number(kmS.toFixed(1));cameraWarpTelemetry.speedAuS=Number((kmS/149597870.7).toFixed(4));}
    camera.getWorldDirection(LV);
    cameraWarpTelemetry.headingDeg=Math.round((THREE.MathUtils.radToDeg(Math.atan2(LV.x,LV.z))+360)%360);
    cameraWarpTelemetry.mode=cameraWarp?"WARP_TRANSIT":mode==="tour"?"TOUR":"ORBIT";
    cameraWarpTelemetry.driftEnabled=mode==="tour";
    if(cameraWarpLastPosition)cameraWarpLastPosition.copy(pos);
    var now=performance.now();
    if(now-cameraWarpEventAt>=100){
      cameraWarpEventAt=now;
      try{window.dispatchEvent(new CustomEvent("cerebro:camera-telemetry",{detail:Object.assign({},cameraWarpTelemetry)}));}catch(_){}
    }
  }
  function setCameraDriftEnabled(enabled){
    if(!enabled){cameraWarpTelemetry.driftEnabled=false;if(mode==="tour")stopTour();else cancelCameraWarp("drift-disabled");return false;}
    if(mode!=="tour"){tourStarted=false;startTour();}
    cameraWarpTelemetry.driftEnabled=mode==="tour";return cameraWarpTelemetry.driftEnabled;
  }

