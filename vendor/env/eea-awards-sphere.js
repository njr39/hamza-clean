/* EEA Awards Sphere (eea-awards-sphere). Built by Claude for Banna on 21 Nov 2026 under MASTER_SPATIAL_CONTRACT: its own id, own radial slot,
   spring tether to Core (assigned by 16-world.js from world.json). Replaces the retired 'eea-awards' world (purple shell, files kept in _bak).
   Framing: "48 Hours to Doors", a simulated T-2 private prototype. Not a launch date, not an event operation, no endorsement, no investment claim.
   - a liquid-glass sphere (the stage's own shell shader, ctx.bnShell) with an ice wire;
   - the centrepiece trophy: procedural faceted crystal on an obsidian plinth, chrome-reflective through a real-time CubeCamera
     (three.js visual guide, demos/cameras/cube.html: a 6-face cubemap rendered from the trophy's position). If a cleared GLB is placed at
     vendor/env/media/eea-trophy.glb it replaces the crystal and gets the same cubemap; nothing is drawn as a claim of the real trophy;
   - the T-2 badge: a simulated clock card ("T-2 · 48 hours to doors"), labelled prototype;
   - three orbiting stations, each clickable for its steps: Founder's Vision (neutral unless vendor/env/media/eea-founder-portrait.approved.png
     exists; then a 2.5D layered portrait, labelled 2.5D, no voice), Awards Landscape (verified high-level context only), Build a Brief
     (a fictional 30-second brief previewed as owner, draft, approver, next step; nothing is recorded, sent or published);
   - luminous fibres from the trophy to each station, coloured by live step state (ctx.stepState).
   Palette: obsidian, cobalt 0x3a6fb0 (3D only), ice-cyan 0x7fe9ff / 0x8ce6ff, amber only for "needs Tarek". No purple, violet or gold.
   Performance: the cubemap is 128 px on phones and 256 on desktop, refreshed every 6th frame (every 30th on phones), only while the camera is near;
   reduced motion freezes the orbit and refreshes the cubemap once. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), disposed = false;
  ctx.group.add(root);
  var CYAN = 0x7fe9ff, ICE = 0x8ce6ff, COBALT = 0x3a6fb0, OBS = 0x0b1620, AMBER = 0xffb454, RED = 0xff7d86, TEXT = '#eef4f7';
  var R = 3.2, RS = 2.35, geos = [], mats = [], texs = [], fibres = [], shellMats = [], stations = [];
  var still = false; try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e0) {}
  var phone = false; try { phone = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || innerWidth < 700; } catch (e1) {}
  function geo(g) { geos.push(g); return g; }
  function mat(m) { mats.push(m); return m; }
  /* WS 25 Nov 2026 realism pass: real CC0 Poly Haven concrete (vendor/env/tex/concrete.jpg) drives bump and roughness on the physical materials, so surfaces read as material, not flat colour. */
  var wsTex = null, wsList = [], wsGone = false;
  function wsApply(e) { /* BN 25 Nov 2026 (39: no grey textured geometry): the concrete bump and roughness maps are removed; materials keep their own calibrated roughness */ }
  function wsReal(m, b) { var e = [m, b == null ? 0.6 : b]; wsList.push(e); if (wsTex) wsApply(e); return m; }
  try { if (false) new T.TextureLoader().load('vendor/env/tex/concrete.jpg', function (tx) { if (wsGone) { tx.dispose(); return; } tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(2, 2); wsTex = tx; wsList.forEach(wsApply); }, undefined, function () {}); } catch (wse) {}

  function basic(c, o) { return mat(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o == null ? 1 : o, depthWrite: o == null || o > 0.6 })); }
  function lineM(c, o) { return mat(new T.LineBasicMaterial({ color: c, transparent: true, opacity: o })); }
  function nopick(o) { o.userData.noPick = true; return o; }
  function stateColor(s) { return s === 'asking' ? AMBER : s === 'stopped' ? RED : s === 'done' || s === 'working' ? CYAN : ICE; }
  var WF = ctx.env.workflow || [], ALL = WF.map(function (s, i) { return i + 1; });

  // ---- light (physical materials need it); kept inside this world
  var key = new T.PointLight(0xdff6ff, 1.4, 14, 2); key.position.set(2.2, 3.2, 2.6); root.add(key);
  var rim = new T.PointLight(CYAN, 1.1, 10, 2); rim.position.set(-2.4, 1.2, -2.2); root.add(rim);
  var fill = new T.PointLight(COBALT, 0.8, 10, 2); fill.position.set(0, -2.2, 1.5); root.add(fill);

  // ---- glass shell and ice wire
  // Tarek 25 Nov 2026: outer glass sphere and ice wire removed.
  var wire = { rotation: { y: 0 } };
  // the orbit ring the stations ride on
  [[RS, 0.004, 0.25, -0.12]].forEach(function (r, ri) {
    var m = nopick(new T.Mesh(geo(new T.TorusGeometry(r[0], r[1], 6, 160)), basic(CYAN, r[2]))); m.rotation.x = Math.PI / 2 + r[3]; root.add(m); });

  // ---- the real-time cubemap (CubeCamera, three.js r128: WebGLCubeRenderTarget + CubeCamera)
  var cubeRes = phone ? 128 : 256;
  var cubeRT = new T.WebGLCubeRenderTarget(cubeRes, { format: T.RGBFormat, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  texs.push(cubeRT);
  var cubeCam = new T.CubeCamera(0.05, 60, cubeRT); root.add(cubeCam);
  var envMap = cubeRT.texture;

  // ---- the trophy: obsidian plinth, cobalt collar, faceted crystal flame, chrome reflecting the cubemap
  var trophy = new T.Group(); trophy.position.y = -1.05; root.add(trophy);
  var chrome = mat(new T.MeshPhysicalMaterial({ color: 0xdfeef6, metalness: 1, roughness: 0.08, envMap: envMap, envMapIntensity: 1.25, clearcoat: 1, clearcoatRoughness: 0.05 }));
  var crystal = mat(new T.MeshPhysicalMaterial({ color: 0xcff4ff, metalness: 0.15, roughness: 0.02, envMap: envMap, envMapIntensity: 1.6, transmission: 0.55, transparent: true, opacity: 0.92, ior: 1.5, clearcoat: 1, flatShading: true }));
  var obsidian = mat(wsReal(new T.MeshPhysicalMaterial({ color: OBS, metalness: 0.6, roughness: 0.5, envMap: envMap, envMapIntensity: 0.6, clearcoat: 0.8 }), 0.9));
  var plinth = new T.Mesh(geo(new T.CylinderGeometry(0.62, 0.72, 0.42, 48)), obsidian); plinth.position.y = 0.21; trophy.add(plinth);
  var collar = new T.Mesh(geo(new T.TorusGeometry(0.6, 0.025, 8, 64)), mat(new T.MeshBasicMaterial({ color: CYAN }))); collar.rotation.x = Math.PI / 2; collar.position.y = 0.43; trophy.add(collar);
  var stem = new T.Mesh(geo(new T.CylinderGeometry(0.09, 0.16, 0.9, 24)), chrome); stem.position.y = 0.88; trophy.add(stem);
  var cup = new T.Mesh(geo(new T.CylinderGeometry(0.42, 0.12, 0.34, 32, 1, true)), chrome); cup.position.y = 1.48; trophy.add(cup);
  // the crystal flame: a stretched icosahedron, flat-shaded so every facet catches the cubemap
  var flameGeo = geo(new T.IcosahedronGeometry(0.42, 0)); flameGeo.scale(0.82, 1.7, 0.82);
  var flame = new T.Mesh(flameGeo, crystal); flame.position.y = 2.05; trophy.add(flame);
  var core = new T.Mesh(geo(new T.OctahedronGeometry(0.13, 0)), mat(new T.MeshBasicMaterial({ color: ICE }))); core.position.y = 2.05; trophy.add(core);
  var halo = nopick(new T.Mesh(geo(new T.TorusGeometry(0.78, 0.008, 6, 120)), basic(CYAN, 0.55))); halo.position.y = 2.05; halo.rotation.x = Math.PI / 2.4; trophy.add(halo);
  var trophyHit = new T.Mesh(geo(new T.CylinderGeometry(0.75, 0.75, 2.8, 12)), basic(CYAN, 0)); trophyHit.position.y = 1.3; trophy.add(trophyHit);
  var reflectives = [plinth, stem, cup, flame];
  if (ctx.phase) [plinth, stem, cup, flame, core, trophyHit].forEach(function (o) { ctx.phase(o, ALL, { title: 'EEA Awards · 48 Hours to Doors (simulated T−2 prototype)' }); });
  // a cleared trophy GLB replaces the crystal (Mansy places it only after clearance); a missing file leaves the procedural trophy
  try { ctx.need(['GLTFLoader']).then(function () { if (disposed || !T.GLTFLoader) return;
    new T.GLTFLoader().load('vendor/env/media/eea-trophy.glb', function (g) { if (disposed) return; var o = g.scene; ctx.fit(o, 2.3); o.position.y += 1.15;
      o.traverse(function (m) { if (m.isMesh && m.material) { m.material.envMap = envMap; m.material.envMapIntensity = 1.3; m.material.needsUpdate = true; if (ctx.phase) ctx.phase(m, ALL, { title: 'EEA Awards · cleared trophy model' }); } });
      [stem, cup, flame, core, halo].forEach(function (m) { m.visible = false; }); trophy.add(o); reflectives.push(o); }, undefined, function () {}); }); } catch (e3) {}

  // ---- the T-2 badge (simulated clock, labelled)
  var badge = ctx.card('T−2 · 48 hours to doors', 'Simulated preview clock. Private prototype, not a launch date.', { kicker: 'EEA AWARDS · PROTOTYPE', w: 1.9, h: 0.62 });
  badge.position.set(0, 1.95, 0.2); root.add(badge); if (ctx.phase) ctx.phase(badge, [1], { title: 'Arrive at T−2' });

  // ---- three orbiting stations
  var ST = [
    { t: "Founder's Vision", d: 'Neutral station. A cleared portrait shows here only after approval. No synthetic voice.', k: 'STATION 01', steps: [2] },
    { t: 'Awards Landscape', d: "Egypt's Entrepreneur Awards, by ievents. Verified context only; categories per the current edition.", k: 'STATION 02', steps: [3] },
    { t: 'Build a Brief', d: 'Try a fictional 30-second brief: owner, draft, approver, next step. Nothing is sent.', k: 'STATION 03', steps: [4, 5, 6, 7] }
  ];
  var orbit = new T.Group(); orbit.rotation.x = -0.12; root.add(orbit);
  var nodeGeo = geo(new T.IcosahedronGeometry(0.17, 1)), ringGeo = geo(new T.TorusGeometry(0.3, 0.008, 6, 64)), hitGeo = geo(new T.SphereGeometry(0.42, 10, 8));
  ST.forEach(function (s, i) {
    var a = Math.PI / 2 + i * Math.PI * 2 / 3, p = new T.Vector3(Math.cos(a) * RS, 0.25 + (i === 1 ? 0.35 : 0), Math.sin(a) * RS);
    var g = new T.Group(); g.position.copy(p); orbit.add(g);
    var om = mat(wsReal(new T.MeshPhysicalMaterial({ color: 0x0b1a26, emissive: ICE, emissiveIntensity: 0.8, roughness: 0.45, metalness: 0.7, envMap: envMap, envMapIntensity: 1 }), 0.7));
    var orb = new T.Mesh(nodeGeo, om); g.add(orb);
    var ring = nopick(new T.Mesh(ringGeo, basic(CYAN, 0.55))); g.add(ring);
    var hit = new T.Mesh(hitGeo, basic(CYAN, 0)); g.add(hit);
    var card = ctx.card(s.t, s.d, { kicker: s.k, w: 1.35, h: 0.66 }); card.position.set(0, 0.62, 0); g.add(card);
    var extra = null;
    if (i === 0) { // Founder's Vision: only an approved file is ever shown (Mansy names it *.approved.png after clearance)
      new T.TextureLoader().load('vendor/env/media/eea-founder-portrait.approved.png', function (tx) { if (disposed) { tx.dispose(); return; } texs.push(tx);
        var asp = tx.image.width / tx.image.height, ph = 0.9, pw = ph * asp, layers = [];
        [0, 0.06].forEach(function (z, li) { var m = new T.Mesh(geo(new T.PlaneGeometry(pw, ph)), mat(new T.MeshBasicMaterial({ map: tx, transparent: true, opacity: li ? 0.35 : 1 }))); m.position.set(0, -0.62, z); g.add(m); layers.push(m); });
        var lab = ctx.card('2.5D portrait', 'Approved still, layered depth. Not volumetric, no voice.', { kicker: 'FOUNDER’S VISION', w: 1.0, h: 0.4 }); lab.position.set(0, -1.2, 0); g.add(lab);
        extra = layers; s.portrait = layers; }, undefined, function () {});
    }
    if (ctx.phase) [orb, hit, card].forEach(function (o) { ctx.phase(o, s.steps, { title: s.t + ' · ' + (s.steps.length > 1 ? 'steps ' + s.steps.join(', ') : 'step ' + s.steps[0]) }); });
    stations.push({ g: g, om: om, ring: ring, card: card, s: s, st: '' });
  });

  // ---- luminous fibres: trophy to each station
  function addFibre(curve, rad, hue) {
    if (!ctx.bnFibre) return null;
    var m = ctx.bnFibre(curve, rad, hue); try { ctx.bnFibreState(m.material, 'idle', hue); m.material.uniforms.uCount.value = 2; m.material.uniforms.uCap.value = 0.75; } catch (e4) {}
    nopick(m); m.frustumCulled = false; root.add(m); fibres.push(m); return m;
  }
  stations.forEach(function (st) { var p = st.g.position.clone(); var mid = p.clone().multiplyScalar(0.5); mid.y += 0.6;
    st.fibre = addFibre(new T.QuadraticBezierCurve3(new T.Vector3(0, 0.95, 0), mid, p.clone().multiplyScalar(0.9)), 0.012, CYAN); });

  // ---- custom GLSL floor (WS 25 Nov 2026 cinematic pass): obsidian pool with slow ice ripples, fresnel-soft edge and film grain; additive, no depth write, inside radius 4.4
  var fUni = { uT: { value: 0 }, uC: { value: new T.Color(0x5ee1ff) }, uI: { value: new T.Color(0xb4ddff) } };
  var floorMat = mat(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: fUni,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float uT;uniform vec3 uC;uniform vec3 uI;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){float r=length(vUv-.5)*2.;if(r>1.)discard;float fall=pow(1.-r,2.2);float w=sin(r*34.-uT*.55)*.5+.5;float rings=smoothstep(.93,1.,w)*(1.-r);float edge=smoothstep(.9,1.,r)*(1.-smoothstep(.985,1.,r))*.35;vec3 c=uC*(rings*.5+fall*.16)+uI*edge;float g=(h(vUv*512.+floor(uT*24.))-.5)*.02;c+=g*fall;gl_FragColor=vec4(c,clamp(fall*.5+rings*.45+edge,0.,1.));}' }));
  var floorDisc = nopick(new T.Mesh(geo(new T.CircleGeometry(4.2, 96)), floorMat)); floorDisc.rotation.x = -Math.PI / 2; floorDisc.position.y = -1.08; floorDisc.renderOrder = -1; root.add(floorDisc);

  // ---- framing and label (read by the stage)
  ctx.group.userData.hzLabelAt = { x: 0, y: -R - 0.6, z: 0 };
  ctx.group.userData.hzFrame = { R: R + 0.7, ly: 0, th: Math.PI / 2, ph: 1.25, pad: 1.15 };

  // ---- cubemap refresh: captured from the trophy's position with the trophy hidden, outside the main render pass
  var GLR = null, GLS = null, frame = 0, refreshed = 0, wp = new T.Vector3(), cp = new T.Vector3();
  flame.onBeforeRender = function (renderer, scene) { GLR = renderer; GLS = scene; };
  function refreshCube() {
    if (!GLR || !GLS) return;
    trophy.getWorldPosition(wp); wp.y += 1.4; cubeCam.position.copy(wp); root.worldToLocal(cubeCam.position);
    try { cubeRT.texture.encoding = GLR.outputEncoding; } catch (e5) {}
    var vis = reflectives.map(function (m) { var v = m.visible; m.visible = false; return v; });
    try { cubeCam.update(GLR, GLS); refreshed++; } catch (e6) {}
    reflectives.forEach(function (m, i) { m.visible = vis[i]; });
  }

  var acc = 0;
  function update(dt, t) {
    if (disposed) return;
    fUni.uT.value = t;
    frame++;
    // refresh only when the camera is close enough to see the reflections
    var near = true; try { ctx.camera.getWorldPosition(cp); trophy.getWorldPosition(wp); near = cp.distanceTo(wp) < 26; } catch (e7) {}
    var every = phone ? 30 : 6;
    if (near && (still ? refreshed < 2 : frame % every === 0)) refreshCube();
    acc += dt;
    if (acc > 0.4) { acc = 0;
      stations.forEach(function (st) { var s = 'next'; st.s.steps.forEach(function (n) { var x = ctx.stepState(n) || 'next'; if (x === 'asking') s = 'asking'; else if (x === 'working' && s !== 'asking') s = 'working'; else if (x === 'done' && s === 'next') s = 'done'; });
        if (s === st.st) return; st.st = s; var col = stateColor(s); st.om.emissive.setHex(col); st.om.emissiveIntensity = s === 'next' ? 0.8 : 1.8; st.ring.material.color.setHex(col);
        if (st.fibre) try { ctx.bnFibreState(st.fibre.material, s === 'asking' ? 'hold' : s === 'working' ? 'working' : s === 'done' ? 'done' : 'idle', col); } catch (e8) {} });
    }
    if (!still) {
      orbit.rotation.y += dt * 0.06; flame.rotation.y += dt * 0.35; core.rotation.y -= dt * 0.8; halo.rotation.z += dt * 0.2; wire.rotation.y += dt * 0.01;
      stations.forEach(function (st, i) { st.ring.rotation.z += dt * 0.3; st.g.children[0].rotation.y += dt * 0.4; st.g.position.y = st.g.position.y + Math.sin(t * 0.9 + i * 2) * 0.0008;
        if (st.s.portrait) st.s.portrait[1].position.x = Math.sin(t * 0.6) * 0.03; });
    }
  }
  function dispose() {
    if (disposed) return; disposed = true; wsGone = true; if (wsTex) wsTex.dispose();
    fibres.forEach(function (m) { try { ctx.bnFibreDrop(m); } catch (e9) {} });
    shellMats.forEach(function (m) { try { ctx.bnShellDrop(m); } catch (e10) {} });
    texs.forEach(function (x) { try { x.dispose(); } catch (e11) {} }); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); });
    ctx.group.remove(root);
  }
  return { grade: { warm: 0, contrast: 1.04, sat: 1, grain: 0.02, bloom: 0.3 }, focusY: 0, update: update, dispose: dispose };
});
