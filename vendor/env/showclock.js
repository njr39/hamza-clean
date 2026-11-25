/* SHOW CLOCK (25 Nov 2026, Banna). Event control room: six stations on a truss arc, one amber cue that travels brief to debrief.
   Subject is assumption A1 (05 Events model, HAMZA_20_Project_Models_QA_v0.1.txt lines 167-194). Stage names from that file (A2 closed by Rasma).
   Custom GLSL: haze cones, floor cue-sweep ring, fresnel station status rim. Camera/cue rig: GSAP (ctx.need gsap), eased. Post: stage composer, driven by returned grade (bloom, grain).
   Values come from ctx.env.settings when the stage supplies it, else the defaults below, which mirror showclock.settings.json. Amber cue is a flagged token, 3D only. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(); ctx.group.add(root);
  var geos = [], mats = [], disposed = false, tl = null, gs = null;
  function own(x) { if (x.isMaterial) mats.push(x); else geos.push(x); return x; }
  var S = (ctx.env && ctx.env.settings) || {};
  function sv(k, d) { var v = S[k]; return (typeof v === 'number' && isFinite(v)) ? v : d; }
  var CFG = { haze: sv('shader.haze', 0.55), cueSec: sv('shader.cueSpeed', 3.2), rough: sv('shader.floorRough', 0.35), rim: sv('shader.rimStrength', 1), bloom: sv('shader.bloom', 0.6), grain: sv('shader.grain', 0.02) };
  var CY = new T.Color(0x5ee1ff), ICE = new T.Color(0xb4ddff), AMB = new T.Color(0xffb454), RED = new T.Color(0xff7d86), DIM = new T.Color(0x142632);
  var R = 3.2, N = 6, ARC = 200 * Math.PI / 180, A0 = -ARC / 2;
  var wf = ctx.env.workflow || [];
  var U = { uT: { value: 0 }, uCue: { value: 0 }, uHaze: { value: CFG.haze } };   // shared uniforms

  /* lights */
  var hemi = new T.HemisphereLight(0xb4ddff, 0x05090e, 0.35), key = new T.DirectionalLight(0xe6f6ff, 0.5); key.position.set(0, 5, 4);
  root.add(hemi); root.add(key);

  /* floor: calibrated gloss, plus the cue-sweep ring shader */
  var floorM = own(new T.MeshStandardMaterial({ color: 0x05090e, roughness: CFG.rough, metalness: 0.55 }));
  var floor = new T.Mesh(own(new T.CircleGeometry(4.4, 64)), floorM); floor.rotation.x = -Math.PI / 2; root.add(floor);
  var ringM = own(new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uCue: U.uCue, uT: U.uT, uA: { value: new T.Color(0xffb454) }, uC: { value: CY }, uA0: { value: A0 }, uR: { value: R }, uArc: { value: ARC } },
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vP; uniform float uCue,uT,uA0,uArc,uR; uniform vec3 uA,uC;' +
      'void main(){ float r=length(vP); float a=atan(vP.x,-vP.y); float u=clamp((a-uA0)/uArc,0.,1.); ' +
      'float ring=smoothstep(.04,0.,abs(r-uR));' +
      'float d=abs(u-uCue); float head=exp(-d*d*180.); float tail=smoothstep(.25,0.,uCue-u)*step(u,uCue)*.35;' +
      'float inside=step(0.,a-uA0)*step(a,uA0+uArc); vec3 c=uC*.25*ring+uA*(head+tail)*ring*inside*1.6; ' +
      'float disc=smoothstep(.02,0.,abs(r-.55))*.5; c+=uC*disc*.5; gl_FragColor=vec4(c,max(max(c.r,c.g),c.b)); }'
  }));
  var ring = new T.Mesh(own(new T.RingGeometry(0.4, R + 0.3, 128)), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; root.add(ring);
  // show-clock disc hands: a rotating hand tied to the cue
  var hand = new T.Mesh(own(new T.BoxGeometry(0.03, 0.01, 0.5)), own(new T.MeshBasicMaterial({ color: 0xffb454 }))); hand.position.y = 0.02; root.add(hand);
  var disc = new T.Mesh(own(new T.CylinderGeometry(0.58, 0.6, 0.03, 48)), own(new T.MeshStandardMaterial({ color: 0x142632, roughness: 0.4, metalness: 0.7 }))); disc.position.y = 0.015; root.add(disc);

  /* truss arc: box truss as a tube of segments, matte painted */
  var trussM = own(new T.MeshStandardMaterial({ color: 0x142632, roughness: 0.7, metalness: 0.3 }));
  var truss = new T.Group(); truss.position.y = 2.4; root.add(truss);
  for (var s = 0; s < 40; s++) {
    var a = A0 - 0.12 + (ARC + 0.24) * s / 39, seg = new T.Mesh(own(new T.BoxGeometry(0.1, 0.1, (ARC * R) / 39 + 0.02)), trussM);
    seg.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); seg.rotation.y = a; truss.add(seg);
  }

  /* haze cone shader */
  var hazeM = own(new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: { uT: U.uT, uHaze: U.uHaze, uCol: { value: ICE }, uAct: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vH; void main(){ vH=position.y; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; varying float vH; uniform float uT,uHaze,uAct; uniform vec3 uCol;' +
      'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }' +
      'float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }' +
      'void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6); float along=clamp((vH+1.)*.5,0.,1.); float fog=.6+.4*n(vec2(along*6.,uT*.25)+vH);' +
      'float a=f*along*fog*uHaze*(.12+.28*uAct); gl_FragColor=vec4(uCol*a,a); }'
  }));
  var coneG = own(new T.CylinderGeometry(0.02, 0.5, 2.4, 24, 1, true));   // narrow at top (y=+), wide at floor after flip

  /* stations: console plate + light bar + fresnel status rim shader; fixture + haze above */
  var stations = [], hit = [];
  function rimMat() {
    return own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uC: { value: new T.Color(0x142632) }, uK: { value: 0.0 }, uS: { value: CFG.rim } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 uC; uniform float uK,uS; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2); float a=(f*1.4+.06)*(.25+uK)*uS; gl_FragColor=vec4(uC*a,a); }' }));
  }
  for (var i = 0; i < N; i++) {
    var ang = A0 + ARC * i / (N - 1), w = wf[i] || {}, g = new T.Group();
    g.position.set(Math.sin(ang) * R, 0, Math.cos(ang) * R); g.rotation.y = ang + Math.PI; root.add(g);
    var plateM = own(new T.MeshStandardMaterial({ color: 0x1b2f40, roughness: 0.38, metalness: 0.85 }));
    var plate = new T.Mesh(own(new T.BoxGeometry(1.0, 0.55, 0.12)), plateM); plate.position.y = 0.55; plate.rotation.x = -0.35; g.add(plate);
    var barM = own(new T.MeshStandardMaterial({ color: 0x142632, emissive: 0x000000, emissiveIntensity: 1, roughness: 0.3, metalness: 0.2 }));
    var bar = new T.Mesh(own(new T.BoxGeometry(0.9, 0.035, 0.03)), barM); bar.position.set(0, 0.84, 0.03); bar.rotation.x = -0.35; g.add(bar);
    var rim = new T.Mesh(own(new T.BoxGeometry(1.04, 0.59, 0.16)), rimMat()); rim.position.copy(plate.position); rim.rotation.copy(plate.rotation); g.add(rim);
    var card = ctx.card ? ctx.card((i + 1) + '  ' + (w.title || ''), w.detail || '', { kicker: 'SHOW CLOCK', w: 1.0, h: 0.5 }) : null;
    if (card) { card.position.set(0, 1.25, 0); g.add(card); }
    ctx.phase(plate, i + 1, { title: w.title || '', detail: w.detail || '' }); ctx.phase(bar, i + 1, { title: w.title || '', detail: w.detail || '' });
    var fix = new T.Mesh(own(new T.CylinderGeometry(0.07, 0.1, 0.18, 12)), trussM); fix.position.set(0, 2.4, 0); g.add(fix);
    var cone = new T.Mesh(coneG, own(hazeM.clone())); cone.position.set(0, 1.2, 0.0); cone.rotation.x = Math.PI; g.add(cone);
    cone.material.uniforms = { uT: U.uT, uHaze: U.uHaze, uCol: { value: ICE }, uAct: { value: 0 } };
    stations.push({ g: g, bar: barM, rim: rim.material, cone: cone, state: 'next', k: 0, ang: ang, card: card });
  }

  function stateColour(st) { return st === 'stopped' ? RED : (st === 'asking' ? AMB : CY); }   // amber only for waiting on 39, red only for stopped
  function applyState(s, st) { s.state = st; var c = stateColour(st), on = (st !== 'next') ? 1 : 0; s.bar.emissive.copy(c).multiplyScalar(on ? 1 : 0.0); s.rim.uniforms.uC.value.copy(on ? c : DIM); s.rim.uniforms.uK.value = on ? 1 : 0.1; s.cone.material.uniforms.uAct.value = on; }

  /* GSAP cue rig: eased travel along the arc, loop optional. The camera is shared and never reset here: the rig moves the cue and the focus value only. */
  var cueObj = { u: 0 }, focusIdx = 0;
  ctx.need(['gsap']).then(function () {
    if (disposed) return; gs = window.gsap; if (!gs) return;
    tl = gs.timeline({ repeat: -1, repeatDelay: 1.2, yoyo: false });
    for (var k = 0; k < N; k++) tl.to(cueObj, { u: k / (N - 1), duration: k ? CFG.cueSec : 0.01, ease: 'power2.inOut', onStart: (function (kk) { return function () { focusIdx = kk; }; })(k) }, k ? '+=0.9' : 0);
  }).catch(function () {});

  var live = 0;
  return {
    focusY: 1.1,
    grade: { bloom: CFG.bloom, grain: CFG.grain },
    /* WS 25 Nov: live setting hook for the double-click tweaks panel (src/js/56-ws-tweaks.js). Returns true when the value changed something on screen. */
    applySetting: function (id, v) {
      var n = parseFloat(v), m;
      if (id === 'shader.haze' && isFinite(n)) { CFG.haze = n; U.uHaze.value = n; return true; }
      if (id === 'shader.cueSpeed' && isFinite(n)) { CFG.cueSec = Math.max(0.5, n); return true; }
      if (id === 'shader.floorRough' && isFinite(n)) { floorM.roughness = Math.max(0, Math.min(1, n)); return true; }
      if (id === 'shader.bloom' && isFinite(n)) { this.grade.bloom = n; return true; }
      if (id === 'shader.grain' && isFinite(n)) { this.grade.grain = n; return true; }
      if ((m = /^station([1-6])\.bar$/.exec(id)) && /^#[0-9a-f]{6}$/i.test(v)) { var b = stations[+m[1] - 1].bar; b.color.set(v); b.emissive.set(v); return true; }
      return false;
    },
    update: function (dt, t) {
      if (disposed) return;
      U.uT.value = t; if (!gs) cueObj.u = (t / (CFG.cueSec * 1.3)) % 1;
      U.uCue.value = cueObj.u;
      var ca = A0 + ARC * cueObj.u; hand.rotation.y = ca; hand.position.set(Math.sin(ca) * 0.3, 0.02, Math.cos(ca) * 0.3);
      for (var i = 0; i < N; i++) {
        var s = stations[i], ns = ctx.stepState(i + 1); if (ns !== s.state) applyState(s, ns);
        var near = Math.exp(-Math.pow(cueObj.u * (N - 1) - i, 2) * 3);   // dependencies light before the cue arrives, bar pulses as it passes
        var base = s.state === 'next' ? 0.05 : 1.1;
        s.bar.emissiveIntensity = base + near * 1.2; if (s.state === 'next') s.bar.emissive.copy(AMB).multiplyScalar(near * 0.6);
        s.cone.material.uniforms.uAct.value = Math.max(s.state !== 'next' ? 1 : 0, near);
      }
    },
    dispose: function () { disposed = true; if (tl) tl.kill(); ctx.group.remove(root); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); }
  };
});
