  /* ================= SHADERS ================= */
  // --- CRB_NJR_26 look: MAT_LIQUID_GLASS_SHELL (fresnel rim #7FE9FF / body #2F7BFF, soft wave) and MAT_CARDIAC_CONNECTOR ---
  function glassShellMaterial(front){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:front?THREE.FrontSide:THREE.BackSide,
      uniforms:{uTime:{value:0},uRim:{value:new THREE.Color(0x7fe9ff)},uBody:{value:new THREE.Color(0x2f7bff)},uTint:{value:new THREE.Color(0xe8f2ff)},uA:{value:front?1:.45}},
      vertexShader:"uniform float uTime;varying vec3 vN;varying vec3 vV;varying vec3 vW;void main(){vec3 p=position;float w=sin(p.x*.65+uTime*1.15)*cos(p.y*.65+uTime*.9)*sin(p.z*.65+uTime*1.05);p+=normal*w*.06;"+
        "vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vW=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform float uTime,uA;uniform vec3 uRim,uBody,uTint;varying vec3 vN;varying vec3 vV;varying vec3 vW;void main(){"+
        "float fr=pow(1.-clamp(abs(dot(vN,vV)),0.,1.),3.);float wv=.5+.5*sin(uTime*.55);vec3 rim=mix(uBody,uRim,wv);"+
        "vec3 rv=reflect(-vV,vN);float spec=pow(max(dot(rv,normalize(vec3(-.4,.8,.45))),0.),40.);"+
        "float g1=smoothstep(.9965,.9990,dot(rv,normalize(vec3(.12,.93,.35))));float g2=smoothstep(.9955,.9985,dot(rv,normalize(vec3(-.62,-.55,.56))));float gl=(g1+g2*.8)*uA;"+   /* WS 21 Nov 2026, IMG_3616: two hard specular glints per shell */
        "float edge=pow(1.-clamp(abs(dot(vN,vV)),0.,1.),2.2);"+
        "vec3 c=uTint*.03+rim*(fr*.8+edge*.35)+vec3(.85,.93,1.)*spec*.2+vec3(.95,.98,1.)*gl*1.6;float a=(.03+fr*.5+edge*.12+spec*.12)*uA+gl*.9;gl_FragColor=vec4(c,clamp(a,0.,1.));}"});
    glassMats.push(m);return m;
  }
  function goldRim(r,rot){var pts=[];for(var i=0;i<=96;i++){var a=i/96*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,0));}
    var l=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xd4af37,transparent:true,opacity:.5}));l.rotation.set(rot[0],rot[1],rot[2]);return l;}
  /* v1.18 every agent has a colour (hat, ring, connector, label) and a coded 3D head as its node */
  function acol(code){return ACOL[code]||0x65acff;}
  function acss(code){return "#"+("000000"+acol(code).toString(16)).slice(-6);}
  function cardiacMaterial(color,speed){
    // v1.21 cinematic connector: soft bed of light, one comet of light travelling out to the agent,
    // and uSway bends the middle of the tube so wires trail the camera like strands in water.
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
      uniforms:{uTime:{value:0},uDimFactor:{value:.45},uSpeed:{value:speed||.4},uColor:{value:new THREE.Color(color||0x65acff)},uPulseColor:{value:new THREE.Color(0xfff1d4)},uSway:{value:new THREE.Vector3()},uPhase:{value:Math.random()*6.28},uAmp:{value:1}},
      vertexShader:"uniform vec3 uSway;uniform float uTime,uPhase,uAmp;varying vec2 vUv;varying vec3 vW;varying vec3 vN;void main(){vUv=uv;float b=sin(uv.x*3.14159);float b2=sin(uv.x*6.2831+uTime*.4+uPhase);float b3=sin(uv.x*12.566-uTime*.9+uPhase*2.);"+
        "vec3 p=position+uSway*b+(vec3(sin(uTime*.7+uPhase),cos(uTime*.53+uPhase*1.3),sin(uTime*.61+uPhase*.7))*.07*b+vec3(cos(uTime*.31+uPhase),sin(uTime*.27+uPhase*.6),cos(uTime*.23+uPhase*1.7))*.05*b2+vec3(sin(uTime*1.1+uPhase*.4),0.,cos(uTime*1.3+uPhase))*.02*b3)*uAmp;"+   /* v1.27 three strands of drift so a long route moves like a ribbon in water */
        "vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader:"uniform float uTime,uDimFactor,uSpeed,uPhase;uniform vec3 uColor,uPulseColor;varying vec2 vUv;varying vec3 vW;varying vec3 vN;void main(){"+
        "float ph=fract(vUv.x-uTime*uSpeed*.55-uPhase*.1);float comet=exp(-pow((ph-.5)*9.,2.))*smoothstep(.02,.5,ph);"+
        "float bed=.32+.18*sin(vUv.x*6.2831-uTime*.8+uPhase);float ends=smoothstep(0.,.08,vUv.x)*(1.-.45*smoothstep(.85,1.,vUv.x));"+
        "float rim=pow(1.-clamp(abs(dot(normalize(vN),normalize(cameraPosition-vW))),0.,1.),1.6);"+
        "vec3 b=mix(uColor*.75,uPulseColor,comet*.85)+uPulseColor*rim*.25;"+
        "float a=clamp((bed*.35+comet*.9+rim*.2)*ends*uDimFactor*1.4,0.,.9);gl_FragColor=vec4(b*(.8+comet*.9),a);}"});
    cardiacMats.push(m);return m;
  }
  function addBead(curve,parent,speed,offset){var m=new THREE.Mesh(new THREE.SphereGeometry(.07,10,10),new THREE.MeshBasicMaterial({color:0xb4ddff,transparent:true,opacity:.95}));   // v1.33 ice, not warm cream
    parent.add(m);var b={m:m,curve:curve,speed:speed||.18,off:offset||Math.random(),on:1};beads.push(b);return b;}
  function hu0(n){return n.holo.mat.uniforms.uOpacity.value;}
  function flowMaterial(){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(COL.wire)},uSpeed:{value:.15},uInt:{value:.45},uBlink:{value:0},uPulse:{value:0},uPhase:{value:Math.random()*10}},
      vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"uniform float uTime,uSpeed,uInt,uBlink,uPhase,uPulse;uniform vec3 uColor;varying vec2 vUv;void main(){"+
        "float b=fract(vUv.x*3.-uTime*uSpeed+uPhase);float pulse=smoothstep(0.,.06,b)*smoothstep(.32,.06,b);"+
        "float breathe=.75+.25*sin(uTime*1.6+uPhase);float blink=mix(1.,.15+.85*step(0.,sin(uTime*9.)),uBlink);"+
        "float k=(.28*breathe+pulse*1.9*uPulse)*uInt*blink;vec3 g=mix(vec3(.37,.88,1.),uColor,smoothstep(.1,.95,vUv.x));gl_FragColor=vec4(g*k*1.6,clamp(k,0.,1.));}"});
    flowMats.push(m);return m;
  }
  // (history) 18 Nov 2026: two rope builds replaced the glowing wire with a thick dark hanging rope (v1.33: three twisted strands). Both are superseded by v1.37 below.
  // v1.37 SR-01, 18 Nov 2026, Banna: LUMINOUS FIBRE TETHERS. The v1.33 obsidian rope is removed from every tether, outer and inner
  // (tube radius .17 and .085, 13-20% sag, twist bump, near-black physical material: obsidianRopeMaterial, bnRopeTex, bnRopeCurve are deleted).
  // Every tether is now a thin cubic Bezier spline drawn by one GLSL material with a uniforms block. The pulses are computed in the
  // fragment shader from uTime; no geometry is rebuilt per frame. uState: 0 idle, 1 queued, 2 running, 3 hold, 4 blocked, 5 done.
  // Each state has its own pattern, so it never reads by colour alone:
  //   idle    faint fibre, one slow pulse from the core out to the node
  //   queued  dashed fibre, no pulse
  //   running bright fibre, three fast pulses from the core out to the node
  //   hold    breathing fibre with one still bead at the midpoint (amber: waiting on 39)
  //   blocked fibre broken at the midpoint, slow blink (red)
  //   done    solid fibre, one pulse travelling back from the node to the core
  // Reduced motion (uMotion 0): pulses, blink, breath and drift stop; the fibre, the dashes, the gap and the bead stay visible.
  // Row: [uState, uDim, uSpeed, uCount, uPulse, uDir]
  var BN_TETHER={idle:[0,.55,.16,1,.45,1],queued:[1,.75,0,1,0,1],working:[2,1.15,1.2,3,1,1],running:[2,1.15,1.2,3,1,1],
    hold:[3,.95,0,1,0,1],asking:[3,.95,0,1,0,1],waiting:[3,.95,0,1,0,1],blocked:[4,1.05,0,1,0,1],stopped:[4,1.05,0,1,0,1],done:[5,.9,.3,1,.7,-1]};
  var bnLiveMats=[];   // every SR-01 / SR-02 shader that needs uTime (and uMotion, when it has one); ticked once in the render loop
  function bnFibreMaterial(hue){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
      uniforms:{uTime:{value:0},uMotion:{value:REDUCED?0:1},uState:{value:0},uDim:{value:.55},uSpeed:{value:.16},uCount:{value:1},uPulse:{value:.45},uDir:{value:1},
        uColor:{value:new THREE.Color(hue||0x5ee1ff)},uColor2:{value:new THREE.Color(hue||0x5ee1ff)},uAlt:{value:new THREE.Color(hue||0x5ee1ff)},uStyle:{value:0},uPulseColor:{value:new THREE.Color(0x8ce6ff)},uAlert:{value:new THREE.Color(0xffb454)},uSway:{value:new THREE.Vector3()},uEndOffset:{value:new THREE.Vector3()},uGain:{value:1.6},uCap:{value:.9},uPhase:{value:Math.random()*6.28}},
      // v1.47 (Banna, 19 Nov 2026, Tarek's live prompt): TIP LOCK. uEndOffset is the live gap between the node's resting spot and where it is now; it is
      // weighted by pow(uv.x,1.35), so the core end never moves and the node end follows the node exactly, with the middle flexing elastically. uSway keeps only the camera trail.
      vertexShader:"uniform vec3 uSway,uEndOffset;uniform float uTime,uPhase,uMotion;varying vec2 vUv;varying vec3 vW;varying vec3 vN;void main(){vUv=uv;float b=sin(uv.x*3.14159);float t=uTime*uMotion;"+
        "vec3 p=position+uSway*b+uEndOffset*pow(uv.x,1.35)+vec3(sin(t*.7+uPhase),cos(t*.53+uPhase*1.3),sin(t*.61+uPhase*.7))*.045*b;"+
        "vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader:"uniform float uTime,uMotion,uState,uDim,uSpeed,uCount,uPulse,uDir,uPhase,uGain,uCap;uniform vec3 uColor,uColor2,uAlt,uPulseColor,uAlert;uniform float uStyle;varying vec2 vUv;varying vec3 vW;varying vec3 vN;"+
        "float bnSt(float s){return step(s-.5,uState)*step(uState,s+.5);}"+
        "void main(){float x=vUv.x;float t=uTime*uMotion;float ends=smoothstep(0.,.03,x)*(1.-smoothstep(.97,1.,x));"+
        "float q=bnSt(1.);float hold=bnSt(3.);float blk=bnSt(4.);float bed=1.;"+
        "bed*=mix(1.,step(.45,fract(x*26.-t*.2)),q);"+                         // queued: dashes
        "bed*=mix(1.,smoothstep(.035,.06,abs(x-.5)),blk);"+                    // blocked: a gap at the midpoint
        "bed*=mix(1.,.62+.38*sin(t*1.7+uPhase),hold*uMotion);"+                // hold: slow breath
        "bed*=mix(1.,.3+.7*step(0.,sin(t*7.)),blk*uMotion);"+                  // blocked: slow blink, about 1.1 per second
        "float d=(fract(x*uDir*uCount-t*uSpeed+uPhase)-.5)/uCount;"+           // distance to the nearest pulse head, in units of the tether length
        "float comet=d<0.?exp(-d*d/.0045):exp(-d*d/.00018);float pulse=comet*uPulse*uMotion;"+   // soft tail behind, sharp head in front
        "float dx=x-.5;float bead=hold*exp(-dx*dx/.0006)*(.75+.25*sin(t*3.));"+   // hold: one still bead at the midpoint
        "float nv=clamp(abs(dot(normalize(vN),normalize(cameraPosition-vW))),0.,1.);"+
        "float ge=abs(dx)-.06;float edge=blk*exp(-ge*ge/.0005);"+               // v1.40 blocked: the two broken ends at the gap glow in the alert colour
        "vec3 uc=mix(uColor,uColor2,smoothstep(0.,1.,x));float fx=0.;float vy=vUv.y;"+
        "if(uStyle>.5){if(uStyle<1.5){pulse*=1.+.7*sin(t*3.);fx=pow(nv,4.)*.8;}"+
        "else if(uStyle<2.5){bed*=step(.3,fract(x*20.-t*.5));float mk=abs(fract(x*5.+.5)-.5)/5.;fx=exp(-mk*mk/.00008)*1.2;}"+
        "else if(uStyle<3.5){float pa=step(.86,fract(x*48.-t*2.4+floor(vy*6.)*.37));bed*=.18;fx=pa*1.1;pulse*=1.4;}"+
        "else if(uStyle<4.5){bed*=.85;float fr=pow(1.-nv,2.);uc=vec3(uc.r*(1.+fr*.5),uc.g*(1.-fr*.35),uc.b*(1.+fr*.2));}"+
        "else if(uStyle<5.5){float ph=vy*6.2832+x*38.-t*1.4;float hx=max(smoothstep(.6,1.,sin(ph)),smoothstep(.6,1.,sin(ph+3.1416)));bed*=.25+.9*hx;uc=mix(uc,uAlt,.5+.5*sin(x*9.+t*.8));}"+
        "else if(uStyle<6.5){bed*=.65+.35*sin(x*34.-t*3.);float hh=x-.5;fx=.8*exp(-hh*hh/.004)*(.6+.4*sin(t*4.));}"+
        "else{bed*=1.1;fx=pow(max(0.,sin(x*120.+t*2.5+vy*18.)),14.)*1.4+pow(nv,6.)*.5;uc=mix(uc,vec3(.97,.98,1.),.25);}}"+
        "vec3 c=uc*bed*(.35+.75*nv)+mix(uc,uPulseColor,.65)*pulse*2.4+uPulseColor*fx+uAlert*(bead*1.8+edge*1.6);"+   // v1.40: the fibre is always the agent's hue; only the bead and the broken ends carry amber or red
        "c*=uGain;float mx=max(max(c.r,c.g),c.b);c*=min(1.,uCap/max(mx,.0001));"+   // v1.5 Tarek, 21 Nov 2026: hue-keeping cap. The brightest channel stops at uCap, so a cyan fibre stays cyan instead of clipping to white
        "float a=clamp((bed*.5+pulse+bead+edge+fx*.6)*ends*uDim*(.7+.3*uGain),0.,1.);gl_FragColor=vec4(c,a);}"});   // v1.47: emissive gain 1.6 and a higher alpha floor, so the fibre reads sharp against the obsidian void
    m.userData.bnHue=hue||0x5ee1ff;bnLiveMats.push(m);return m;
  }
  // setState calls this. hue is the agent's own colour.
  // v1.40, 18 Nov 2026, Banna (Tarek's live prompt): the fibre keeps the agent's own hue in EVERY state. Before this, hold turned the whole
  // fibre amber and blocked turned it red, so the hue was lost exactly when Tarek had to find the agent. Now only the hold bead (amber,
  // waiting on 39) and the two broken ends of a blocked fibre (red) take the alert colour, through uAlert.
  function bnTetherState(m,state,hue){
    if(!m||!m.uniforms||!m.uniforms.uState)return;var u=m.uniforms,k=BN_TETHER[state]||BN_TETHER.idle;if(hue)m.userData.bnHue=hue;
    u.uState.value=k[0];u.uDim.value=k[1];u.uSpeed.value=k[2];u.uCount.value=k[3];u.uPulse.value=k[4];u.uDir.value=k[5];
    u.uColor.value.setHex(m.userData.bnHue);if(u.uAlert)u.uAlert.value.setHex(k[0]===4?0xff7d86:0xffb454);
    m.userData.bnBaseDim=k[1];   // v1.41, 19 Nov 2026, Banna (Tarek's live prompt, Obsidian.md graph reference): the state machine's own
    // uDim stays the source of truth; the render loop multiplies a separate focus/cluster factor on top each frame (see 18-render-loop.js),
    // so hovering or focusing a node can dim everyone else's fibre without fighting the idle/queued/running/hold/blocked/done pattern above.
  }
  // v1.39, 18 Nov 2026, Banna (Tarek's live prompt): LOOSE CATENARY. The fibre stays thin and luminous, but it now hangs like a slack line:
  // a cubic Bezier whose two control points drop under gravity (world down, less the part along the chord, so a vertical tether hangs straight),
  // plus the shallow S so 19 fibres never lie on one spoke. sag is the midpoint drop as a fraction of the length (default about .10, varied per seed).
  // The lift argument is kept for the callers and no longer raises the line.
  function bnFibreCurve(a,b,lift,seed,sag){
    var ch=new THREE.Vector3().subVectors(b,a),L0=ch.length()||1,dn=ch.clone().multiplyScalar(1/L0),sd=new THREE.Vector3().crossVectors(dn,new THREE.Vector3(0,1,0));
    if(sd.lengthSq()<.01)sd.set(1,0,0);sd.normalize();seed=seed||0;
    var g=new THREE.Vector3(0,-1,0);g.addScaledVector(dn,-g.dot(dn));   // gravity across the chord; its length is how level the tether runs
    var drop=((typeof sag==="number"?sag:.10)+.025*Math.sin(seed*2.3))*L0/.75;   // both control points offset by d moves the midpoint by .75 d
    var s1=Math.sin(seed)*.06*L0,s2=Math.cos(seed*1.7)*.06*L0;
    var c1=a.clone().addScaledVector(ch,.3).addScaledVector(sd,s1).addScaledVector(g,drop),c2=a.clone().addScaledVector(ch,.7).addScaledVector(sd,-s2).addScaledVector(g,drop);
    return new THREE.CubicBezierCurve3(a.clone(),c1,c2,b.clone());
  }
  function bnFibreMesh(curve,radius,hue){
    var m=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(64,Math.round(curve.getLength()*4)),radius,6,false),bnFibreMaterial(hue));m.userData.bnFibre=true;return m;
  }
  function bnLiveDrop(m){var i=bnLiveMats.indexOf(m);if(i>=0)bnLiveMats.splice(i,1);try{m.dispose();}catch(e){}}
  function bnFibreDrop(mesh){if(!mesh)return;try{mesh.geometry.dispose();}catch(e){}bnLiveDrop(mesh.material);}
  // v1.37 SR-02: the emissive heart of an agent node. Its own hue, hottest where it faces the camera, so the bloom pass has something to lift.
  function bnNodeCoreMaterial(hue){
    var m=new THREE.ShaderMaterial({uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(hue)},uGain:{value:.72},uPhase:{value:Math.random()*6.28}},
      vertexShader:"varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform vec3 uColor;uniform float uGain,uTime,uPhase;varying vec3 vN;varying vec3 vV;void main(){float nv=clamp(dot(normalize(vN),normalize(vV)),0.,1.);float hot=nv*nv*nv;"+
        "vec3 c=uColor*(.5+1.1*nv)+mix(uColor,vec3(1.),.6)*hot*.7;c*=uGain*(.94+.06*sin(uTime*2.+uPhase));gl_FragColor=vec4(c,1.);}"});
    bnLiveMats.push(m);return m;
  }
  function holoMaterial(color){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(color||0x5ee1ff)},uOpacity:{value:.4}},
      vertexShader:"varying vec3 vN;varying vec3 vV;varying float vY;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vY=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*mv;}",
      fragmentShader:"uniform vec3 uColor;uniform float uTime,uOpacity;varying vec3 vN;varying vec3 vV;varying float vY;void main(){"+
        "float fr=pow(1.-abs(dot(vN,vV)),2.);float scan=.62+.38*sin(vY*46.-uTime*7.);float flick=.93+.07*sin(uTime*41.);"+
        "float a=(.3+fr*.9)*scan*flick*uOpacity;gl_FragColor=vec4(uColor*(.7+fr*1.8),a);}"});
    holoMats.push(m);return m;
  }
  function holoTextMaterial(tex){
    var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{uTime:{value:0},uMap:{value:tex},uOpacity:{value:0}},
      vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"uniform sampler2D uMap;uniform float uTime,uOpacity;varying vec2 vUv;void main(){vec4 t=texture2D(uMap,vUv);"+
        "float scan=.7+.3*sin(vUv.y*220.-uTime*6.);float flick=.94+.06*sin(uTime*33.);float edge=smoothstep(0.,.04,vUv.x)*smoothstep(1.,.96,vUv.x)*smoothstep(0.,.05,vUv.y)*smoothstep(1.,.95,vUv.y);"+
        "vec3 c=vec3(.37,.88,1.)*(t.r*1.6+.06);gl_FragColor=vec4(c*scan*flick,(t.r*.95+.08)*edge*uOpacity);}"});
    holoMats.push(m);return m;
  }

