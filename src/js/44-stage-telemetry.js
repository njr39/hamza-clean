  /* ================= v1.5 STAGE TELEMETRY for Hamza's stage_state (Tarek, 21 Nov 2026) =================
     Hamza kept answering "nothing on the stage" because the page only reported which panels were open, and only when a panel changed.
     Now every report (23-hq-panels.js hqReport) carries a light snapshot of the 3D stage itself: the scene and camera, every agent node
     with its world position and state, every environment world with its position and size, and which worlds overlap. It is sent when
     anything in it changes (checked every 2.5 s) and at once when the brain asks for it (a stage_state call from Hamza). */
  var STT={sig:"",t:null};
  function stR(v){return Math.round(v*10)/10;}
  function stSnap(){var s={view:{},nodes:[],envs:[],overlaps:[],open:{}},V=GL_OK?new THREE.Vector3():null;
    try{s.view={scene:(typeof BNSC!=="undefined"&&BNSC.id)||null,mode:mode,focus:focusCode||null,camera_radius:stR(cam.tRadius)};}catch(e){}
    if(GL_OK){
      try{Object.keys(nodes).forEach(function(k){var n=nodes[k];if(!n)return;var o=n.group||(k==="KR"?coreGroup:null);if(!o)return;o.getWorldPosition(V);s.nodes.push({code:k,state:n.state||"idle",pos:[stR(V.x),stR(V.y),stR(V.z)]});});}catch(e){}
      try{if(envGroup){var box=new THREE.Box3(),sph=new THREE.Sphere();envGroup.children.forEach(function(g){if(!g.userData||!g.userData.envId||g.visible===false)return;
        g.getWorldPosition(V);var r=0;try{var gp=V.clone(),C=new THREE.Vector3(),SC=new THREE.Vector3();   // v1.5 real size: meshes only; a sky dome or dust cloud (> 40 units) does not count
          g.traverse(function(o){if(!o.isMesh||o.visible===false||!o.geometry)return;if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();var bs=o.geometry.boundingSphere;if(!bs)return;
            o.getWorldScale(SC);var rad=bs.radius*Math.max(SC.x,SC.y,SC.z);if(rad>40)return;o.localToWorld(C.copy(bs.center));r=Math.max(r,C.distanceTo(gp)+rad);});}catch(_){}if(!r)r=4.4;
        s.envs.push({id:g.userData.envId,name:g.userData.envName,pos:[stR(V.x),stR(V.y),stR(V.z)],radius:stR(r)});});}}catch(e){}
      for(var i=0;i<s.envs.length;i++)for(var j=i+1;j<s.envs.length;j++){var a=s.envs[i],b=s.envs[j],dx=a.pos[0]-b.pos[0],dy=a.pos[1]-b.pos[1],dz=a.pos[2]-b.pos[2],d=Math.sqrt(dx*dx+dy*dy+dz*dz),gap=d-a.radius-b.radius;
        if(gap<0)s.overlaps.push({a:a.name,b:b.name,overlap_by:stR(-gap)});}}
    try{s.open.hamza=$("hzw").classList.contains("show");}catch(e){}
    try{if(WSH&&WSH.on){s.open.agent_chat=WSH.open||null;s.open.decision_card=!WSH.bmin;}}catch(e){}
    try{s.open.references=document.body.classList.contains("refson");}catch(e){}
    return s;}
  // only a real change is reported: positions are rounded, so a slow orbit alone does not flood the brain
  setInterval(function(){try{if(document.hidden||!ws||ws.readyState!==1)return;var sn=stSnap();sn.view.camera_radius=Math.round(sn.view.camera_radius);var sig=JSON.stringify([sn.nodes.map(function(n){return n.code+n.state;}),sn.envs,sn.overlaps,sn.open,sn.view]);
    if(sig!==STT.sig){STT.sig=sig;hqReport();}}catch(e){}},2500);
  function stOnEvent(e){if(e&&e.type==="stage_state_request")try{hqReport();}catch(_){}}
