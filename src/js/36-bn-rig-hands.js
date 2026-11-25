  /* ================= RIGGED HANDS (S4 step 3, 25 Nov 2026, approved by 39; SPATIAL_BENCHMARK_v3 §3) =================
     One skinned mesh per hand replaces the drawn primitives of the BN glove (about 84 meshes plus a particle skin per hand).
     Mesh: @webxr-input-profiles/assets 1.0.20 generic-hand left/right.glb, MIT (c) 2019 Amazon, in vendor/lib/webxr-hands/ (see vendor/LIBRARIES.txt).
     Loader: r128's own GLTFLoader. No second three.js. Prototype and maths: hands-rig-lab.html (bind-pose round trip within 0.05 degrees).
     Everything else in 36-bn-gloves.js stays as it was: One Euro filtering, rigid bone lengths, pinch, fingertip raycast, the
     0.8 s hold that opens a card, Hamza's own hands (slots 2 and 3), the pinch ring and spark. Only the drawing changes.
     Off switch: ?hands=glove brings back the old glove. ?rigswap=1 swaps left and right meshes for the camera hands.
     If the meshes fail to load, the old glove keeps drawing: nothing breaks. */
  var RIGH={state:/[?&]hands=glove/.test(location.search)?"off":"idle",src:{},mat:null,swap:/[?&]rigswap=1/.test(location.search)};
  var RIGH_FING=[["thumb",["metacarpal","phalanx-proximal","phalanx-distal","tip"],[1,2,3,4]],
    ["index-finger",["metacarpal","phalanx-proximal","phalanx-intermediate","phalanx-distal","tip"],[-1,5,6,7,8]],
    ["middle-finger",["metacarpal","phalanx-proximal","phalanx-intermediate","phalanx-distal","tip"],[-1,9,10,11,12]],
    ["ring-finger",["metacarpal","phalanx-proximal","phalanx-intermediate","phalanx-distal","tip"],[-1,13,14,15,16]],
    ["pinky-finger",["metacarpal","phalanx-proximal","phalanx-intermediate","phalanx-distal","tip"],[-1,17,18,19,20]]];
  var RH_X=null,RH_Y=null,RH_Z=null,RH_A=null,RH_B=null,RH_M=null,RH_N=null,RH_Q=null;
  function rhTmp(){if(RH_X)return;RH_X=new THREE.Vector3();RH_Y=new THREE.Vector3();RH_Z=new THREE.Vector3();RH_A=new THREE.Vector3();RH_B=new THREE.Vector3();RH_M=new THREE.Matrix4();RH_N=new THREE.Vector3();RH_Q=new THREE.Quaternion();}
  // -Z from this joint toward the next one (the previous one for tips), +Y follows the hand normal
  function rhBasis(p,next,prev,n,out){if(next)RH_Z.subVectors(p,next);else RH_Z.subVectors(prev,p);RH_Z.normalize();
    RH_Y.copy(n).addScaledVector(RH_Z,-n.dot(RH_Z));if(RH_Y.lengthSq()<1e-10)RH_Y.set(0,1,0);RH_Y.normalize();RH_X.crossVectors(RH_Y,RH_Z).normalize();
    RH_M.makeBasis(RH_X,RH_Y,RH_Z);return out.setFromRotationMatrix(RH_M);}
  function rhNormal(w,i5,i17,out){RH_A.subVectors(i5,w);RH_B.subVectors(i17,w);return out.crossVectors(RH_A,RH_B).normalize();}
  function rhLoad(){
    if(RIGH.state!=="idle")return;RIGH.state="loading";rhTmp();
    // keep the raw files: every slot parses its own copy (r128 has no SkeletonUtils.clone in core, and a skinned mesh cannot be shared)
    var go=function(){if(!THREE.GLTFLoader){RIGH.state="off";return;}RIGH.loader=new THREE.GLTFLoader();
      Promise.all(["left","right"].map(function(side){return fetch("vendor/lib/webxr-hands/"+side+".glb").then(function(r){if(!r.ok)throw new Error(side);return r.arrayBuffer();}).then(function(b){RIGH.src[side]=b;});}))
        .then(function(){RIGH.state="ready";},function(){RIGH.state="off";});};
    if(THREE.GLTFLoader)return go();
    if(typeof envNeed==="function"){envNeed(["GLTFLoader"]).then(go,function(){RIGH.state="off";});return;}
    var s=document.createElement("script");s.src="vendor/lib/three-r128/loaders/GLTFLoader.js";s.onload=go;s.onerror=function(){RIGH.state="off";};document.head.appendChild(s);}
  // one rig per glove slot: its own clone of the mesh and skeleton, rest offsets measured from the GLB's bind pose
  function rhBuild(side,root){
    var bones={},mesh=null;root.traverse(function(o){if(o.isBone)bones[o.name]=o;if(o.isSkinnedMesh)mesh=o;});if(!mesh)return null;
    if(!RIGH.mat)RIGH.mat=new THREE.MeshPhysicalMaterial({color:0x24323f,roughness:.42,metalness:.1,clearcoat:.15,clearcoatRoughness:.5,envMapIntensity:.45,skinning:true,transparent:true,opacity:1,depthWrite:true,depthTest:true});
    var mat=RIGH.mat.clone();mesh.material=mat;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=1000;
    mesh.onBeforeRender=function(r){r.clearDepth();};   // drawn last and over the scene, but still self-occluding within the hand
    var J=[],W={bone:bones.wrist,mp:0};if(!W.bone)return null;J.push(W);
    for(var f=0;f<RIGH_FING.length;f++){var F=RIGH_FING[f],prev=W;for(var i=0;i<F[1].length;i++){var b=bones[F[0]+"-"+F[1][i]];if(!b)return null;var j={bone:b,mp:F[2][i],prev:prev};if(!prev.next)prev.next=j;J.push(j);prev=j;}}
    J.forEach(function(j){j.rest=j.bone.position.clone();j.restQ=j.bone.quaternion.clone();j.live=new THREE.Vector3();if(j.mp===9)W.next=j;});
    var mp=function(k){for(var q=0;q<J.length;q++)if(J[q].mp===k)return J[q].rest;},rn=rhNormal(mp(0),mp(5),mp(17),new THREE.Vector3()),bq=new THREE.Quaternion();
    J.forEach(function(j){rhBasis(j.rest,j.next&&j.next.rest,j.prev&&j.prev.rest,rn,bq);j.offset=bq.clone().invert().multiply(j.restQ);if(j===W)W.frame=bq.clone();});
    var wInv=W.frame.clone().invert();J.forEach(function(j){if(j.mp<0)j.metaOff=j.rest.clone().sub(W.rest).applyQuaternion(wInv);});
    var holder=new THREE.Group();holder.add(root);holder.visible=false;
    return {side:side,holder:holder,J:J,palmRest:mp(0).distanceTo(mp(9)),mesh:mesh,mat:mat};}
  // which mesh a slot needs: camera hands follow the tracker's label (the raw camera image is not mirrored, so the label already matches the mirrored view);
  // Hamza's slots are fixed (2 = right, 3 = left)
  function rhSide(S,si){var s=si===2?"right":si===3?"left":(String(S.handLabel||"").toLowerCase()==="left"?"left":"right");if(si<2&&RIGH.swap)s=s==="left"?"right":"left";return s;}
  function rhFor(S,si){
    if(RIGH.state==="idle")rhLoad();if(RIGH.state!=="ready")return null;
    var side=rhSide(S,si);if(S.rig&&S.rig.side===side)return S.rig;
    if(S.rigWant===side)return null;   // still parsing
    if(S.rig){S.grp.remove(S.rig.holder);S.rig.mesh.geometry.dispose();S.rig.mat.dispose();S.rig=null;}
    S.rigWant=side;
    try{RIGH.loader.parse(RIGH.src[side].slice(0),"",function(g){if(S.rigWant!==side)return;var R=rhBuild(side,g.scene);S.rigWant=null;if(!R){S.rigFail=true;return;}S.grp.add(R.holder);S.rig=R;},function(){S.rigWant=null;S.rigFail=true;});}
    catch(e){S.rigWant=null;S.rigFail=true;}
    return null;}
  // called from bngDraw with V = the 21 drawn points (camera-local, after compact scale and hit correction). True = the rig drew this hand.
  function rigHandsDraw(S,V){
    if(RIGH.state==="off"||S.rigFail)return false;var B=BNG,si=B?B.hands.indexOf(S):-1,R=rhFor(S,si);if(!R)return false;
    var J=R.J,u=R.palmRest/Math.max(1e-6,V[0].distanceTo(V[9]));
    J.forEach(function(j){if(j.mp>=0)j.live.copy(V[j.mp]).multiplyScalar(u);});
    // hand normal from the index (5) and pinky (17) bases, exactly as in the bind pose
    RH_A.copy(V[5]).multiplyScalar(u);RH_B.copy(V[17]).multiplyScalar(u);rhNormal(J[0].live,RH_A,RH_B,RH_N);
    rhBasis(J[0].live,J[0].next.live,null,RH_N,RH_Q);
    J.forEach(function(j){if(j.mp<0)j.live.copy(j.metaOff).applyQuaternion(RH_Q).add(J[0].live);});
    J.forEach(function(j){rhBasis(j.live,j.next&&j.next.live,j.prev&&j.prev.live,RH_N,RH_Q);j.bone.quaternion.copy(RH_Q).multiply(j.offset);j.bone.position.copy(j.live);});
    R.holder.scale.setScalar(1/u);R.holder.visible=true;
    R.mat.opacity=Math.min(1,S.on);R.mat.emissive.setRGB(.02,.09,.12).multiplyScalar(S.contact||0);   // contact over an agent: a faint cyan lift, no glow pass
    return true;}
  function rigHandsHide(S){if(S&&S.rig)S.rig.holder.visible=false;}
