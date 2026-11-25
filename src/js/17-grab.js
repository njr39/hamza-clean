  /* ================= GRAB, LIFT AND 360 ROTATE (Advanced Spatial Gestures, 25 Nov 2026, approved by 39, private preview) =================
     One gesture, one owner. A curled hand (hands.js classify: curl under 0.45, steady 170 ms) that starts ON an agent takes that
     agent. Until it opens past 0.60 nothing else reads the hand: no orbit, no pinch tap, no fist hold-to-close.
       One hand : the hand centre (midpoint of thumb tip 4 and middle base 9) lifts the agent in X and Y; the hand coming closer to
                  or further from the camera pushes and pulls it in Z; turning the wrist turns the agent (palm basis 0->9 up,
                  5->17 across, as a quaternion delta, so it never gimbal-locks and can be ratcheted past 360 by re-grabbing).
       Two hands: when the second hand also grabs near the same agent, the line between the two hands turns it on all three axes,
                  their midpoint moves it, and their spread scales it (0.6x to 1.8x).
     Layout stays locked: the agent rides the existing Elastic spring (40-elastic.js), so on release it springs home, and its
     rotation and scale ease back. Node IDs, tethers and camera targets are never changed.
     A curled hand over empty space is still a fist (hold to close), so the older gesture keeps working.
     Tracking lost mid-grab: ownership clears at once, zero velocity (no throw), a 0.9 s cool-down so nothing clicks by accident. */
  var GRB={own:null,hands:[{on:false,cand:0,since:0,n:0},{on:false,cand:0,since:0,n:0}],ret:{},raf:0,
    tv:null,tq:null,pl:null,rc:null};
  function grbInit(){if(GRB.tv)return true;if(!GL_OK||!camera)return false;GRB.tv=[0,1,2,3,4,5].map(function(){return new THREE.Vector3();});GRB.tq=[0,1,2].map(function(){return new THREE.Quaternion();});GRB.pl=new THREE.Plane();GRB.rc=new THREE.Raycaster();return true;}
  // curl hysteresis per hand: enter under .45 held 170 ms (2 readings), leave over .60 (2 readings)
  function grbCurl(i,g,now){var H=GRB.hands[i],c=g&&g.curl!=null?g.curl:9,bad=g&&(g.name==="thumbs_up"||g.name==="thumbs_down"||g.name==="pinch"||g.name==="open");
    if(!H.on){if(c<.45&&!bad){if(!H.cand){H.cand=1;H.since=now;H.n=1;}else H.n++;if(H.n>=2&&now-H.since>=170)H.on=true;}else{H.cand=0;H.n=0;}}
    else{if(c>.60){H.n=H.n>0?-1:H.n-1;if(H.n<=-2){H.on=false;H.cand=0;H.n=0;}}else H.n=Math.max(0,H.n);}
    return H.on;}
  function grbScreen(h){var a=gloves.toScreen(h.landmarks[4]),b=gloves.toScreen(h.landmarks[9]);return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
  function grbSize(h){var a=h.landmarks[0],b=h.landmarks[9];return Math.hypot(a.x-b.x,a.y-b.y)||1e-4;}
  // the agent under a screen point: ray first, then the nearest projected agent within 70 px (Karsa's core is not grabbable)
  function grbTarget(p){var r=$("gl").getBoundingClientRect(),m=new THREE.Vector2((p.x-r.left)/r.width*2-1,1-(p.y-r.top)/r.height*2);GRB.rc.setFromCamera(m,camera);
    var hit=GRB.rc.intersectObjects(pickables,false)[0],code=hit&&hit.object.userData.code;if(code&&code!=="KR"&&nodes[code]&&nodes[code].group)return code;
    var best=70,bc=null;Object.keys(nodes).forEach(function(k){if(k==="KR")return;var n=nodes[k];if(!n.group)return;n.group.getWorldPosition(GRB.tv[0]);GRB.tv[0].project(camera);
      var x=r.left+(GRB.tv[0].x+1)/2*r.width,y=r.top+(1-GRB.tv[0].y)/2*r.height,dd=Math.hypot(x-p.x,y-p.y);if(dd<best){best=dd;bc=k;}});return bc;}
  // screen point + depth ratio -> world point on the camera-facing plane through the agent's start position
  function grbWorld(p,s,out,s0){var O=GRB.own,r=$("gl").getBoundingClientRect(),m=new THREE.Vector2((p.x-r.left)/r.width*2-1,1-(p.y-r.top)/r.height*2);GRB.rc.setFromCamera(m,camera);
    if(!GRB.rc.ray.intersectPlane(GRB.pl,out))out.copy(O.p0);
    var k=Math.max(-.6,Math.min(.45,1-(s0||O.s0)/s));camera.getWorldDirection(GRB.tv[5]);out.addScaledVector(GRB.tv[5],-O.D*k);return out;}   // closer hand = bigger palm = agent comes toward you
  // wrist orientation in camera space (world landmarks when the tracker has them), mirrored like the view and made right-handed again
  function grbWristQ(h,out){var w=h.world&&h.world.length>=21?h.world:h.landmarks,P=function(k,v){return v.set(-w[k].x,-w[k].y,-(w[k].z||0));};
    var up=P(9,GRB.tv[1]).sub(P(0,GRB.tv[2])).normalize(),ac=P(17,GRB.tv[2]).sub(P(5,GRB.tv[3])).normalize(),fw=GRB.tv[3].crossVectors(ac,up).normalize();ac.crossVectors(up,fw).normalize();
    var M=new THREE.Matrix4().makeBasis(ac,up,fw);out.setFromRotationMatrix(M);return out.premultiply(camera.quaternion);}   // camera space -> world
  function grbStart(code,i,h,p){var n=nodes[code];n.group.updateMatrixWorld();var p0=n.group.getWorldPosition(new THREE.Vector3());
    camera.getWorldDirection(GRB.tv[4]);GRB.pl.setFromNormalAndCoplanarPoint(GRB.tv[4],p0);
    GRB.own={code:code,hand:i,two:null,p0:p0,s0:grbSize(h),D:camera.position.distanceTo(p0),grabOff:null,q0:n.group.quaternion.clone(),sc0:n.group.scale.x,wq:grbWristQ(h,new THREE.Quaternion())};
    var hp=grbWorld(p,GRB.own.s0,new THREE.Vector3());GRB.own.grabOff=p0.clone().sub(hp);GRB.own.last=p0.clone();delete GRB.ret[code];
    if(typeof endPinch==="function")endPinch(false);hst.p=false;hst.hold=null;hst.holdT=0;gest(L("holding ","ماسك ")+nodes[code].agent.name);}
  function grbEnd(lost){var O=GRB.own;if(!O)return;GRB.own=null;var n=nodes[O.code];
    try{if(lost)Elastic.release(O.code,new THREE.Vector3());else Elastic.release(O.code);}catch(_){}   // tracking lost: zero velocity, no throw
    if(n&&n.group){GRB.ret[O.code]={q:O.q0,s:O.sc0};grbReturnLoop();}
    hst.cool=NOW+900;hst.coolMsg=lost?L("hand lost, released","الإيد اختفت، سبته"):L("released","سبته");hst.palm=[];hst.holdT=0;hst.p=false;}
  // rotation and scale ease back home (the position already springs home through Elastic)
  function grbReturnLoop(){if(GRB.raf)return;var last=performance.now();(function step(){var now=performance.now(),dt=Math.min(.05,(now-last)/1000),k=1-Math.pow(.02,dt);last=now;var left=0;
    Object.keys(GRB.ret).forEach(function(c){var R=GRB.ret[c],n=nodes[c];if(!n||!n.group||(GRB.own&&GRB.own.code===c)){delete GRB.ret[c];return;}
      n.group.quaternion.slerp(R.q,k);var s=n.group.scale.x+(R.s-n.group.scale.x)*k;n.group.scale.setScalar(s);
      if(n.group.quaternion.angleTo(R.q)<.002&&Math.abs(s-R.s)<.001){n.group.quaternion.copy(R.q);n.group.scale.setScalar(R.s);delete GRB.ret[c];}else left++;});
    GRB.raf=left?requestAnimationFrame(step):0;})();}
  function grbParentQ(n,out){n.group.parent.updateMatrixWorld();return n.group.parent.getWorldQuaternion(out);}
  // world-space delta rotation dq applied to the agent, whose parent (the orbit) may itself be turning
  function grbRotate(n,dq){var pq=grbParentQ(n,GRB.tq[2]),inv=pq.clone().invert();n.group.quaternion.premultiply(inv.multiply(dq).multiply(pq));n.group.quaternion.normalize();}
  /* Called first in handsFrame. Returns true while a grab owns the frame (the rest of handsFrame is skipped). */
  function grabFrame(hs){
    if(!window.Elastic||!gloves||!gloves.toScreen||!grbInit())return false;
    var now=NOW,on=[0,1].map(function(i){var h=hs[i];return !!(h&&h.landmarks&&h.g)&&grbCurl(i,h.g,now);});
    var O=GRB.own;
    if(O){var H=hs[O.hand];
      if(!H||!H.landmarks){grbEnd(true);return true;}                // tracking lost
      if(!on[O.hand]){grbEnd(false);return true;}                    // hand opened past .60
      var n=nodes[O.code];if(!n||!n.group){grbEnd(true);return false;}
      var oi=1-O.hand,H2=hs[oi],p=grbScreen(H),P=GRB.tv[0],s=grbSize(H);
      // second hand joins when it also grabs within reach of the same agent
      if(!O.two&&H2&&on[oi]){var p2=grbScreen(H2),c2=grbTarget(p2);if(c2===O.code||Math.hypot(p2.x-p.x,p2.y-p.y)<innerWidth*.45){
        var s2=grbSize(H2),a=grbWorld(p,s,new THREE.Vector3()),b=grbWorld(p2,s2,new THREE.Vector3(),s2*O.s0/s),L0=O.hand===0?b.clone().sub(a):a.clone().sub(b);   // vector left->right is fixed by slot, the sign only has to stay consistent
        O.two={v:L0.normalize(),d:Math.hypot(p2.x-p.x,p2.y-p.y)||1,sc:n.group.scale.x,s2:s2*O.s0/s,off:O.last.clone().sub(a.add(b).multiplyScalar(.5))};gest(L("two hands: twist","بإيدين: لف"));}}
      if(O.two&&!(H2&&on[oi])){O.two=null;O.grabOff=O.last.clone().sub(grbWorld(p,s,new THREE.Vector3()));}   // second hand let go: back to one-hand control, no jump in rotation
      if(O.two){var p2b=grbScreen(H2),A=grbWorld(p,s,GRB.tv[1]),B=grbWorld(p2b,grbSize(H2),GRB.tv[2],O.two.s2),v=(O.hand===0?GRB.tv[3].subVectors(B,A):GRB.tv[3].subVectors(A,B)).normalize();
        grbRotate(n,GRB.tq[0].setFromUnitVectors(O.two.v,v));O.two.v.copy(v);
        var dd=Math.hypot(p2b.x-p.x,p2b.y-p.y)||1;n.group.scale.setScalar(Math.max(.6*O.sc0,Math.min(1.8*O.sc0,O.two.sc*dd/O.two.d)));
        P.copy(A).add(B).multiplyScalar(.5).add(O.two.off);
        O.wq=grbWristQ(H,O.wq);gest(L("two hands: twist and scale","بإيدين: لف وكبّر"));}
      else{grbWorld(p,s,P).add(O.grabOff);
        var wq=grbWristQ(H,GRB.tq[1]),dq=GRB.tq[0].copy(wq).multiply(O.wq.clone().invert());if(2*Math.acos(Math.min(1,Math.abs(dq.w)))<1.2)grbRotate(n,dq);O.wq.copy(wq);   // a jump over ~70 degrees in one frame is tracker noise, ignored
        gest(L("holding ","ماسك ")+n.agent.name);}
      O.last.copy(P);orbit.updateMatrixWorld();Elastic.grab(O.code,orbit.worldToLocal(P.clone()));
      return true;}
    // no owner yet: a grab that STARTS on an agent takes it; a curled hand over empty space stays a fist
    for(var i=0;i<2;i++){var h=hs[i];if(!on[i]||GRB.hands[i].used)continue;GRB.hands[i].used=true;var sp=grbScreen(h),code=grbTarget(sp);if(code){grbStart(code,i,h,sp);return true;}}
    [0,1].forEach(function(i){if(!on[i])GRB.hands[i].used=false;});   // re-arm once the hand opens
    return false;}
  function grabLost(){if(GRB.own)grbEnd(true);GRB.hands.forEach(function(H){H.on=false;H.cand=0;H.n=0;H.used=false;});}
  function grabHeld(i){return !!(GRB.own&&(GRB.own.hand===i||(GRB.own.two&&1-GRB.own.hand===i)));}
  /* Anchor tethers (drawn by 36-bn-gloves.js inside the glove root, camera space): five amber lines from the fingertips to the held
     agent's surface, plus the spark at the hand centre. One LineSegments per hand, 10 vertices, no per-frame allocation. */
  function grabTethers(S,V,si){
    if(si>1)return;var held=grabHeld(si),O=GRB.own;
    if(!S.teth){var g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(30),3));
      S.teth=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xffb454,transparent:true,opacity:0,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending}));
      S.teth.frustumCulled=false;S.teth.renderOrder=1003;S.grp.add(S.teth);}
    if(S.spark&&!S.sparkCol)S.sparkCol=S.spark.material.color.clone();
    if(!held||!nodes[O.code]||!nodes[O.code].group){S.teth.material.opacity=Math.max(0,S.teth.material.opacity-.12);if(S.spark&&S.sparkCol)S.spark.material.color.copy(S.sparkCol);return;}
    var n=nodes[O.code],c=n.group.getWorldPosition(GRB.tv[4]);camera.worldToLocal(c);var rad=.55*n.group.scale.x,a=S.teth.geometry.attributes.position.array,T=[4,8,12,16,20];
    for(var k=0;k<5;k++){var t=V[T[k]],e=GRB.tv[5].copy(t).sub(c);var l=e.length()||1;e.multiplyScalar(rad/l).add(c);a[k*6]=t.x;a[k*6+1]=t.y;a[k*6+2]=t.z;a[k*6+3]=e.x;a[k*6+4]=e.y;a[k*6+5]=e.z;}
    S.teth.geometry.attributes.position.needsUpdate=true;S.teth.material.opacity=Math.min(.7,S.teth.material.opacity+.15);
    if(S.spark){S.spark.position.copy(V[4]).add(V[9]).multiplyScalar(.5);S.spark.material.color.setHex(0xffb454);S.spark.material.opacity=.85*S.on;}}
