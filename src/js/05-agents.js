  /* ================= BUILD AGENTS ON THE SPHERE ================= */
  var bnNoHue=[];   // v1.37 SR-02: agent codes in the live roster that have no entry in ACOL (00-core.js)
  var WS_TK=.84;   // WS 21 Nov: tether length factor, agents sit at R*WS_TK (a little shorter than before)
  function fib(i,n){var y=1-(i+.5)/n*2,r=Math.sqrt(1-y*y),t=i*Math.PI*(3-Math.sqrt(5));return new THREE.Vector3(Math.cos(t)*r,y,Math.sin(t)*r).normalize();}   // WS: true even Fibonacci spacing (the .82 pole squash made the gaps uneven)
  function build(list){
    agents=list; who.innerHTML="";c1.innerHTML="";c2.innerHTML="";
    list.forEach(function(a){var o=document.createElement("option");o.value=a.code;o.textContent=a.name+" ("+a.code+")";who.append(o);c1.append(o.cloneNode(true));c2.append(o.cloneNode(true));});
    if(!GL_OK) return buildFallback(list);
    Object.keys(nodes).forEach(function(k){var n=nodes[k];if(n.group&&n.group.parent)n.group.parent.remove(n.group);if(n.wire&&n.wire.parent)n.wire.parent.remove(n.wire);
      if(n.wire&&n.wire.userData.bnFibre)bnFibreDrop(n.wire);if(n.coreMat)bnLiveDrop(n.coreMat);(n.shellMats||[]).forEach(function(m){var gi=glassMats.indexOf(m);if(gi>=0)glassMats.splice(gi,1);try{m.dispose();}catch(e){}});});   // v1.37: a rebuilt roster leaves no old tether or node shader ticking
    bnNoHue=[];nodes={};setTimeout(function(){srMirror();},0);pickables=(galleryItems||[]).filter(function(it){return it.panel.userData.media>=0;}).map(function(it){return it.panel;});
    if(window.Elastic)Elastic.reset();   // v1.0 elastic: a rebuilt roster starts the spring network clean
    if(window.Elastic)Elastic.addNode("KR",{home:new THREE.Vector3(0,0,0),mass:2.5,frame:true,maxDrag:R*1.1});   // Core is registered BEFORE the agents: their tethers attach to it (registered after, every link was skipped). It is a draggable frame: only its outer position moves
    var others=list.filter(function(a){return a.code!=="KR"});
    others.forEach(function(a,i){
      var dir=fib(i,others.length), pos=dir.clone().multiplyScalar(R*WS_TK*(i%2?1.07:.94));   /* S2 (25 Nov 2026, ruling 3): two tiers, alternate agents .94 / 1.07 of the radius, so neighbouring names separate in depth; IDs, tethers and camera targets unchanged */
      var group=new THREE.Group();group.position.copy(pos);orbit.add(group);
      var mat=GLASS?new THREE.MeshPhysicalMaterial({color:0x9fc4ff,metalness:.1,roughness:.1,clearcoat:1,clearcoatRoughness:.1,transmission:.6,transparent:true,opacity:.92,emissive:COL.idle,emissiveIntensity:.35,envMapIntensity:.9})
        :new THREE.MeshPhysicalMaterial({color:0x2b3a5c,metalness:.9,roughness:.2,clearcoat:1,clearcoatRoughness:.12,emissive:COL.idle,emissiveIntensity:.35,envMapIntensity:.9});
      var AC=acol(a.code);if(!ACOL[a.code])bnNoHue.push(a.code);   // v1.37 SR-02: an agent with no hue on file is listed, never coloured silently
      // v1.37 SR-02, 18 Nov 2026, Banna: every node carries its own hue in three layers. 1 an emissive heart (shader, its hue, hot centre);
      // 2 a tinted glass body around it (the pick target, as before); 3 a fresnel shell, front and back, rimmed in the same hue, for depth.
      var coreMat=null,shellMats=[];
      if(GLASS){mat.emissive.setHex(AC);mat.color.setHex(AC).lerp(new THREE.Color(0xffffff),.3);mat.transmission=.7;mat.roughness=.08;mat.emissiveIntensity=.5;mat.envMapIntensity=.7;}
      var body=new THREE.Mesh(GLASS?new THREE.SphereGeometry(.36,32,24):new THREE.OctahedronGeometry(.48,0),mat);body.userData.code=a.code;group.add(body);
      var hitTarget=new THREE.Mesh(new THREE.SphereGeometry(1.05,16,12),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false}));
      hitTarget.userData.code=a.code;group.add(hitTarget);
      if(GLASS){coreMat=bnNodeCoreMaterial(AC);body.add(new THREE.Mesh(new THREE.SphereGeometry(.19,24,16),coreMat));
        [true,false].forEach(function(front){var sm2=glassShellMaterial(front);sm2.uniforms.uRim.value.setHex(AC);sm2.uniforms.uBody.value.setHex(AC).multiplyScalar(.55);shellMats.push(sm2);group.add(new THREE.Mesh(new THREE.SphereGeometry(.62,32,24),sm2));});}
      if(GLASS){var cr=new THREE.Mesh(new THREE.RingGeometry(.84,.852,72),new THREE.MeshBasicMaterial({color:0xb4ddff,transparent:true,opacity:.38,side:THREE.DoubleSide,depthWrite:false}));cr.rotation.set(1.2+i*.11,.25,.3);cr.userData.cin=1;group.add(cr);
        var mn=new THREE.Mesh(new THREE.SphereGeometry(.055,12,10),new THREE.MeshBasicMaterial({color:0xe6f6ff}));mn.userData.cinMoon=1;cr.add(mn);mn.position.set(.84,0,0);}   // WS cinematic: thin ring + one moon per node, same light as the shell
      var ring=new THREE.Mesh(new THREE.RingGeometry(.78,.795,64),new THREE.MeshBasicMaterial({color:AC,transparent:true,opacity:0,side:THREE.DoubleSide}));ring.visible=false;group.add(ring);   // v1.21 hidden: one glass bead per agent
      var glow=glowSprite(AC,1.5,.22);group.add(glow);
      var label=labelSprite(a.name,a.code);label.position.set(0,1.1,0);group.add(label);
      
      // v1.37 SR-01, 18 Nov 2026, Banna: the interior tether is a thin luminous Bezier fibre in the agent's hue (was the v1.33 hanging rope, radius .085).
      // The pulses live in the shader (bnFibreMaterial in 03-shaders.js), so the travelling bead meshes are no longer added here.
      var curve=bnFibreCurve(new THREE.Vector3(0,0,0),pos.clone(),.03,i*2.399+.5,.22);   // v1.47: sag .22 (was the .10 default), a visibly slack elastic tether
      var wire=bnFibreMesh(curve,.028,AC),wireMat=wire.material;bnTetherState(wireMat,"idle",AC);wire.userData.mid=curve.getPoint(.5);orbit.add(wire);
      var holo=makeHolo(a.code);holo.group.position.set(0,-1.75,0);group.add(holo.group);
      nodes[a.code]={agent:a,col:AC,group:group,body:body,mat:mat,coreMat:coreMat,shellMats:shellMats,ring:ring,glow:glow,label:label,wire:wire,wireMat:wireMat,curve:curve,holo:holo,
                     dir:dir,state:"idle",out:"",hover:0,pulse:0,phase:Math.random()*6};
      pickables.push(hitTarget);
      if(window.Elastic)Elastic.addNode(a.code,{home:pos,mass:1,tetherTo:[{id:"KR",k:60}]});   // v1.0 elastic: hub-and-spoke tether, matches the existing visual wire to Karsa
    });
    if(bnNoHue.length)try{console.warn("SR-02: no hue on file for "+bnNoHue.join(", ")+". Shown in the default 0x65acff until a hue is approved.");}catch(e){}
    try{window.__hamza=window.__hamza||{};window.__hamza.noHue=function(){return bnNoHue.slice();};}catch(e){}
    nodes.KR={agent:list.find(function(a){return a.code==="KR"})||{name:"Karsa",code:"KR",role:"Orchestration"},state:"idle",out:"",core:true};
    var kl=labelSprite("Karsa","KR");kl.position.set(0,2.6,0);coreGroup.add(kl);
    pickables.push(coreGroup.userData.core);coreGroup.userData.core.userData.code="KR";
  }
  function buildFallback(list){
    var fb=$("fallback");fb.style.display="grid";fb.innerHTML="";$("hint").textContent="3D is not available in this browser: showing the simple view";
    list.forEach(function(a){var d=document.createElement("div");d.className="card";d.innerHTML="<b></b><div style='color:#8d9ab5;font-size:12px'></div>";
      d.querySelector("b").textContent=a.name+"  "+a.code;d.querySelector("div").textContent=a.role;d.onclick=function(){showDetail(a.code)};fb.append(d);
      nodes[a.code]={agent:a,card:d,state:"idle",out:""};});
  }

