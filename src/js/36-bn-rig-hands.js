  /* ================= SPATIAL GLOVES v2 (25 Nov 2026, 39's rebuild directive, section 3) =================
     One skinned mesh per hand (WebXR generic-hand GLB, MIT, vendor/lib/webxr-hands; r128's own GLTFLoader; no second three.js).
     v2 replaces the first solver, which set every joint straight from the camera landmarks and so stretched, twisted and
     folded fingers backward whenever the depth reading was noisy. The hand is now solved as an anatomical chain:
       1. PALM: one rigid frame from landmarks 0, 5, 9, 13, 17. The wrist, the metacarpals and all five knuckle positions
          ride that frame from the model's own bind pose, so the palm never stretches or shears.
       2. BONE LENGTHS ARE LOCKED to the model's bind lengths. Landmarks only give directions, never positions.
       3. JOINT LIMITS: knuckle flexion -20 to 95 degrees with +-18 degrees of splay; middle joint -3 to 115; end joint -3 to 85,
          both hinge-only (no sideways bend). The thumb is cone-limited (55 / 70 / 85 degrees). Nothing can fold backward.
       4. NO TWIST FLIPS: each bone turns from its bind pose by the smallest rotation that reaches its direction, carried
          down the chain, so there is no reference axis to flip when a finger points at the camera.
       5. SMOOTHING: joint angles and the palm rotation ease on a 25 per second response (quaternion slerp for the palm),
          on top of the One Euro filter and dead zone in 36-bn-gloves.js.
     Look: dark glass slate #142632 with an ice rim (#b4ddff) and small ice knuckle points. No skin tones.
     Everything else in 36-bn-gloves.js is unchanged (pinch, raycast, hold-to-open, Hamza's own hands, the pinch ring).
     Off switch: ?hands=glove. ?rigswap=1 swaps left and right meshes for the camera hands. */
  var RIGH={state:/[?&]hands=glove/.test(location.search)?"off":"idle",src:{},mat:null,swap:/[?&]rigswap=1/.test(location.search)};
  var RIGH_FING=[["thumb",["metacarpal","phalanx-proximal","phalanx-distal","tip"],[1,2,3,4]],
    ["index-finger",["metacarpal","phalanx-proximal","phalanx-intermediate","phalanx-distal","tip"],[-1,5,6,7,8]],
    ["middle-finger",["metacarpal","phalanx-proximal","phalanx-intermediate","phalanx-distal","tip"],[-1,9,10,11,12]],
    ["ring-finger",["metacarpal","phalanx-proximal","phalanx-intermediate","phalanx-distal","tip"],[-1,13,14,15,16]],
    ["pinky-finger",["metacarpal","phalanx-proximal","phalanx-intermediate","phalanx-distal","tip"],[-1,17,18,19,20]]];
  var RIGH_DEG=Math.PI/180,RIGH_LIM=[[-20,95,18],[-3,115,0],[-3,85,0]],RIGH_THUMB=[55,70,85];
  var RH=null;
  function rhTmp(){if(RH)return;var V=function(){return new THREE.Vector3();},Q=function(){return new THREE.Quaternion();};RH={a:V(),b:V(),c:V(),d:V(),e:V(),f:V(),g:V(),m:new THREE.Matrix4(),q:Q(),q2:Q(),q3:Q(),L:[]};for(var i=0;i<21;i++)RH.L.push(V());}
  // palm frame from four points: Y forward (wrist to middle knuckle), X across (pinky to index), Z = X x Y
  function rhPalm(w,i5,m9,p17,out){var y=RH.a.subVectors(m9,w).normalize(),x=RH.b.subVectors(i5,p17);x.addScaledVector(y,-x.dot(y)).normalize();var z=RH.c.crossVectors(x,y).normalize();RH.m.makeBasis(x,y,z);return out.setFromRotationMatrix(RH.m);}
  function rhLoad(){
    if(RIGH.state!=="idle")return;RIGH.state="loading";rhTmp();
    var go=function(){if(!THREE.GLTFLoader){RIGH.state="off";return;}RIGH.loader=new THREE.GLTFLoader();
      Promise.all(["left","right"].map(function(side){return fetch("vendor/lib/webxr-hands/"+side+".glb").then(function(r){if(!r.ok)throw new Error(side);return r.arrayBuffer();}).then(function(b){RIGH.src[side]=b;});}))
        .then(function(){RIGH.state="ready";},function(){RIGH.state="off";});};
    if(THREE.GLTFLoader)return go();
    if(typeof envNeed==="function"){envNeed(["GLTFLoader"]).then(go,function(){RIGH.state="off";});return;}
    var s=document.createElement("script");s.src="vendor/lib/three-r128/loaders/GLTFLoader.js";s.onload=go;s.onerror=function(){RIGH.state="off";};document.head.appendChild(s);}
  function rhDot(){if(RIGH.dot)return RIGH.dot;var c=document.createElement("canvas");c.width=c.height=32;var x=c.getContext("2d"),g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.5,"rgba(255,255,255,.7)");g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,32,32);RIGH.dot=new THREE.CanvasTexture(c);return RIGH.dot;}
  function rhMat(){if(RIGH.mat)return RIGH.mat;
    var m=new THREE.MeshPhysicalMaterial({color:0x142632,roughness:.28,metalness:.25,clearcoat:.7,clearcoatRoughness:.25,envMapIntensity:.35,skinning:true,transparent:true,opacity:.92,depthWrite:true,depthTest:true});
    m.onBeforeCompile=function(sh){sh.fragmentShader=sh.fragmentShader.replace("#include <tonemapping_fragment>",
      "float rhRim=pow(1.0-clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.0,1.0),2.6);gl_FragColor.rgb+=vec3(0.706,0.867,1.0)*rhRim*0.5;\n#include <tonemapping_fragment>");};   // ice rim on the silhouette
    RIGH.mat=m;return m;}
  // one rig per glove slot: bind-pose data in the palm's own frame
  function rhBuild(side,root){
    var bones={},mesh=null;root.traverse(function(o){if(o.isBone)bones[o.name]=o;if(o.isSkinnedMesh)mesh=o;});if(!mesh||!bones.wrist)return null;
    var mat=rhMat().clone();mat.onBeforeCompile=RIGH.mat.onBeforeCompile;mesh.material=mat;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=1000;
    mesh.onBeforeRender=function(r){r.clearDepth();};   // drawn over the scene, still self-occluding
    var P=function(n){var b=bones[n];if(!b)throw new Error("missing "+n);return b;},W=P("wrist");
    var palmQ=rhPalm(W.position,P("index-finger-phalanx-proximal").position,P("middle-finger-phalanx-proximal").position,P("pinky-finger-phalanx-proximal").position,new THREE.Quaternion()),inv=palmQ.clone().invert();
    var loc=function(b){return b.position.clone().sub(W.position).applyQuaternion(inv);},lq=function(b){return inv.clone().multiply(b.quaternion);};
    var chains=[],rigid=[{bone:W,p:new THREE.Vector3(),q:lq(W)}],curl=0;
    RIGH_FING.forEach(function(F,fi){var bs=F[1].map(function(n){return P(F[0]+"-"+n);}),thumb=fi===0,start=thumb?0:1;   // fingers: the metacarpal is rigid with the palm
      if(!thumb)rigid.push({bone:bs[0],p:loc(bs[0]),q:lq(bs[0])});
      var seg=[];for(var k=start;k<bs.length-1;k++){var a=loc(bs[k]),b=loc(bs[k+1]),d=b.clone().sub(a),len=d.length();seg.push({bone:bs[k],dir:d.multiplyScalar(1/(len||1)),len:len,q:lq(bs[k]),mpA:F[2][k],mpB:F[2][k+1],flex:0,splay:0,cur:null});}
      var tip=bs[bs.length-1];chains.push({thumb:thumb,origin:loc(bs[start]),seg:seg,tip:tip,tipQ:lq(tip)});
      if(!thumb)curl+=loc(tip).z-loc(bs[1]).z;});
    // which side of the palm is the palm: the bind pose's relaxed fingers and thumb curl toward it
    var palmSign=(curl+ (loc(P("thumb-tip")).z-loc(P("thumb-metacarpal")).z))<0?-1:1;
    var dots=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:0xb4ddff,size:3.5,map:rhDot(),alphaTest:.05,sizeAttenuation:false,transparent:true,opacity:.9,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending}));
    dots.geometry.setAttribute("position",new THREE.BufferAttribute(new Float32Array(10*3),3));dots.frustumCulled=false;dots.renderOrder=1001;
    var holder=new THREE.Group();holder.add(root);holder.add(dots);holder.visible=false;
    return {side:side,holder:holder,W:W,rigid:rigid,chains:chains,palmRest:loc(P("middle-finger-phalanx-proximal")).length(),palmSign:palmSign,mesh:mesh,mat:mat,dots:dots,pq:null,t:0};}
  function rhSide(S,si){var s=si===2?"right":si===3?"left":(String(S.handLabel||"").toLowerCase()==="left"?"left":"right");if(si<2&&(!!RIGH.swap!==!!S.rigFlip))s=s==="left"?"right":"left";return s;}
  function rhFor(S,si){
    if(RIGH.state==="idle")rhLoad();if(RIGH.state!=="ready")return null;
    var side=rhSide(S,si);if(S.rig&&S.rig.side===side)return S.rig;
    if(S.rigWant===side)return null;
    if(S.rig){S.grp.remove(S.rig.holder);S.rig.mesh.geometry.dispose();S.rig.mat.dispose();S.rig.dots.geometry.dispose();S.rig=null;}
    S.rigWant=side;
    try{RIGH.loader.parse(RIGH.src[side].slice(0),"",function(g){if(S.rigWant!==side)return;var R=null;try{R=rhBuild(side,g.scene);}catch(e){R=null;}S.rigWant=null;if(!R){S.rigFail=true;return;}S.grp.add(R.holder);S.rig=R;},function(){S.rigWant=null;S.rigFail=true;});}
    catch(e){S.rigWant=null;S.rigFail=true;}
    return null;}
  function rhClamp(v,a,b){return v<a?a:v>b?b:v;}
  // called from bngDraw with V = the 21 drawn points (camera-local). True = the rig drew this hand.
  function rigHandsDraw(S,V){
    if(RIGH.state==="off"||S.rigFail)return false;var B=BNG,si=B?B.hands.indexOf(S):-1,R=rhFor(S,si);if(!R)return false;
    var u=R.palmRest/Math.max(1e-6,V[0].distanceTo(V[9])),L=RH.L,i;for(i=0;i<21;i++)L[i].copy(V[i]).multiplyScalar(u);
    var now=performance.now(),dt=Math.min(.1,Math.max(.004,(now-(R.t||now-16))/1000)),k=1-Math.exp(-dt*25),fresh=!R.pq||now-R.t>350;R.t=now;
    // 1. palm
    var pq=rhPalm(L[0],L[5],L[9],L[17],RH.q);if(fresh){R.pq=pq.clone();k=1;}else R.pq.slerp(pq,k);var PQ=R.pq,inv=RH.q2.copy(PQ).invert();
    R.rigid.forEach(function(r){r.bone.position.copy(r.p).applyQuaternion(PQ).add(L[0]);r.bone.quaternion.copy(PQ).multiply(r.q);});
    // 2. chains, solved in the palm's frame (X across, Y forward, Z normal), then turned into the world by PQ
    var dp=R.dots.geometry.attributes.position.array,di=0,back=0,fwd=0;
    R.chains.forEach(function(C){
      var pos=RH.d.copy(C.origin),Qc=RH.q3.set(0,0,0,1),par=null;
      C.seg.forEach(function(s,sk){
        var t=RH.e.subVectors(L[s.mpB],L[s.mpA]);if(t.lengthSq()<1e-12)t.copy(s.dir);else t.normalize().applyQuaternion(inv);   // measured direction, palm frame
        var d=RH.f;
        if(C.thumb){var ref=sk===0?s.dir:par,ang=Math.acos(rhClamp(ref.dot(t),-1,1)),lim=RIGH_THUMB[sk]*RIGH_DEG;
          if(ang>lim){var ax=RH.g.crossVectors(ref,t);if(ax.lengthSq()<1e-10)d.copy(ref);else d.copy(ref).applyAxisAngle(ax.normalize(),lim);}else d.copy(t);
          if(!s.cur||fresh)s.cur=d.clone();else s.cur.lerp(d,k).normalize();d.copy(s.cur);}
        else{var lm=RIGH_LIM[sk],ps=R.palmSign,flex,splay=0,w=RH.b;
          if(sk===0){splay=Math.asin(rhClamp(t.x,-1,1));flex=Math.atan2(t.z*ps,t.y);}   // knuckle: sideways splay, and curl measured in the forward / palm plane
          else{var lat=RH.g.set(1,0,0).applyQuaternion(Qc);w.crossVectors(lat,par).multiplyScalar(ps).normalize();flex=Math.atan2(t.dot(w),t.dot(par));}   // hinge joints: the sideways part of the reading is dropped
          if(sk<2){if(flex<0)back+=flex;else fwd+=flex;}
          flex=rhClamp(flex,lm[0]*RIGH_DEG,lm[1]*RIGH_DEG);splay=rhClamp(splay,-lm[2]*RIGH_DEG,lm[2]*RIGH_DEG);
          if(fresh){s.flex=flex;s.splay=splay;}else{s.flex+=(flex-s.flex)*k;s.splay+=(splay-s.splay)*k;}
          if(sk===0){var cs=Math.cos(s.splay);d.set(Math.sin(s.splay),cs*Math.cos(s.flex),cs*Math.sin(s.flex)*ps);}
          else d.copy(par).multiplyScalar(Math.cos(s.flex)).addScaledVector(w,Math.sin(s.flex)).normalize();}
        // smallest rotation that takes this bone from where the chain already carried it to its new direction
        var have=RH.a.copy(s.dir).applyQuaternion(Qc),turn=RH.q.setFromUnitVectors(have,d);Qc.premultiply(turn);
        s.bone.position.copy(pos).applyQuaternion(PQ).add(L[0]);s.bone.quaternion.copy(PQ).multiply(Qc).multiply(s.q);
        if(sk<2&&di<10){dp[di*3]=s.bone.position.x;dp[di*3+1]=s.bone.position.y;dp[di*3+2]=s.bone.position.z;di++;}
        pos.addScaledVector(d,s.len);par=(C.par||(C.par=new THREE.Vector3())).copy(d);});
      C.tip.position.copy(pos).applyQuaternion(PQ).add(L[0]);C.tip.quaternion.copy(PQ).multiply(Qc).multiply(C.tipQ);});
    // wrong-side guard: fingers can only curl toward the palm. If the reading says they curl backward for 0.45 s, the tracker's
    // left / right label is wrong for this hand, so the other mesh is used (camera hands only).
    if(si<2){if(back<-1.6&&fwd<.5)R.bad=(R.bad||0)+dt;else R.bad=Math.max(0,(R.bad||0)-dt*2);if(R.bad>.45){S.rigFlip=!S.rigFlip;R.bad=0;return true;}}
    R.dots.geometry.attributes.position.needsUpdate=true;R.dots.material.opacity=.85*Math.min(1,S.on);
    R.holder.scale.setScalar(1/u);R.holder.visible=true;
    R.mat.opacity=.92*Math.min(1,S.on);R.mat.emissive.setRGB(.03,.12,.16).multiplyScalar(S.contact||0);
    return true;}
  function rigHandsHide(S){if(S&&S.rig)S.rig.holder.visible=false;}
