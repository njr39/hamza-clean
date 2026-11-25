/* UNMADE environment scene (Banna, 17 Nov 2026). Environment id ASSUMED to be "unmade"; confirm against world.json.
   Layout: a horseshoe factory line opening toward the viewer, seven zones, gate chain as a flow line.
   Step wording not confirmed by the SOP is labelled proposed in the workflow file.
   Logo: the real wordmark PNG at the Arrival gate (vendor/env/unmade-logo.png). Fallback: text card, no invented logo.
   Reduced motion: the flow packet stays still. Not run or tested by Banna. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), R = 5.4, SC = 1.2;
  root.scale.setScalar(SC);   // Tarek 25 Nov 2026: Studio bigger (R 5.4, root x1.2) with identical station spacing (equal angle, 2.8 chord)
  ctx.group.add(root);
  var CYAN = 0x5ee1ff, ICE = 0xb4ddff, COBALT = 0x3a6fb0, AMBER = 0xffb454, RED = 0xff7d86;
  var geos = [], mats = [], stations = [], cards = [], pulse = [];

  function mat(c, o) { var m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o == null ? 1 : o }); mats.push(m); return m; }
  function lineMat(c, o) { var m = new T.LineBasicMaterial({ color: c, transparent: true, opacity: o == null ? 1 : o }); mats.push(m); return m; }
  function geo(g) { geos.push(g); return g; }
  /* WS 25 Nov 2026 realism pass: real CC0 Poly Haven concrete (vendor/env/tex/concrete.jpg) drives bump and roughness on the physical materials, so surfaces read as material, not flat colour. */
  var wsTex = null, wsList = [], wsGone = false;
  function wsApply(e) { /* BN 25 Nov 2026 (39: no grey textured geometry): the concrete bump and roughness maps are removed; materials keep their own calibrated roughness */ }
  function wsReal(m, b) { var e = [m, b == null ? 0.6 : b]; wsList.push(e); if (wsTex) wsApply(e); return m; }
  try { if (false) new T.TextureLoader().load('vendor/env/tex/concrete.jpg', function (tx) { if (wsGone) { tx.dispose(); return; } tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(2, 2); wsTex = tx; wsList.forEach(wsApply); }, undefined, function () {}); } catch (wse) {}

  // v1.5 (Banna, 21 Nov 2026): seven stations at EVEN screen spacing (1.25 units in x) on a circle of radius R, the arc opening toward the viewer. The old equal-angle arc bunched the end stations (0.5 apart in x from the front) so their cards overlapped.
  function pos(a) { var r = a * Math.PI / 180; return new T.Vector3(Math.cos(r) * R, 0, -Math.sin(r) * R); }   // Tarek 25 Nov 2026: equal angle steps on the circle = identical straight-line gap (2.8 units) between every neighbouring station
  function wire(g, c, o) { var l = new T.LineSegments(geo(new T.EdgesGeometry(g)), lineMat(c, o)); geos.push(g); return l; }

  var floor = new T.Mesh(geo(new T.RingGeometry(5.45, 6.2, 64, 1, 0, Math.PI)), mat(COBALT, 0.34));
  floor.rotation.x = Math.PI / 2; floor.rotation.z = 0; floor.scale.y = -1; root.add(floor);
  // v1.49 (Banna, 19 Nov 2026, Tarek's live prompt): SPATIAL OVERHAUL. Four layouts (orbital helix, grid depth matrix, constellation force graph, studio gallery arc) driven by
  // window.HamzaScene.get() (35-scene-controller.js; read only, this file never writes it). Every station group (plinth, outline, card, pods, frames, logo) moves with its zone
  // through the registry att(z, obj); z.p is the live position, z.p0 the studio spot. Studio floor: polished obsidian PBR over a Reflector mirror, a soft-shadow key spot and a
  // #5EE1FF rim light. Not run or tested by Banna (no terminal, no browser): see the build record.
  function pmat(c, o, rough, metal) { var m = new T.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: metal, clearcoat: 0.6, clearcoatRoughness: 0.15, transparent: true, opacity: o, envMapIntensity: 1.2 }); wsReal(m, 0.7); mats.push(m); return m; }
  // WS 25 Nov 2026 (39's rebuild directive): no grey concrete slabs. Stations are clear glass pucks with an ice rim; the floor is a faint cobalt-tinted glass disc, no bump map, no grey.
  function gmat(c, o) { var m = new T.MeshPhysicalMaterial({ color: c, roughness: 0.06, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: o, depthWrite: false, envMapIntensity: 1.4, emissive: c, emissiveIntensity: 0.5 }); mats.push(m); return m; }
  var base = new T.Mesh(geo(new T.CylinderGeometry(6.2, 6.2, 0.012, 96)), gmat(0x142632, 0.16));
  base.position.y = -0.06; base.receiveShadow = true; root.add(base);
  // ---------- v1.5 (Banna, 21 Nov 2026, Tarek): LIQUID-GLASS SPHERE SHELL. The circular stage sits inside a refractive-look outer sphere using the stage's own
  // glassShellMaterial (03-shaders.js, handed over as ctx.bnShell): fresnel rim 0x7FE9FF, body 0x3a6fb0 (the stage shell defaults). Back face drawn first, front face last, so the cards read through it.
  // Light-rim rings (equator + two meridians, cobalt/cyan) and a lit platform lip make it read as a sphere, not a disc. Palette: obsidian, cobalt, ice-cyan only.
  var SHR = 4.9, SCY = 0.9, shellMats = [], shellOK = !!ctx.bnShell;
  // Tarek 25 Nov 2026: outer sphere shell removed; the circular platform is the shape.
  function ring(r, rx, rz, c, o) { var p = []; for (var q = 0; q <= 128; q++) { var an = q / 128 * Math.PI * 2; p.push(new T.Vector3(Math.cos(an) * r, Math.sin(an) * r, 0)); }
    var l = new T.LineLoop(geo(new T.BufferGeometry().setFromPoints(p)), lineMat(c, o)); l.rotation.set(rx, 0, rz); l.position.y = SCY; l.userData.noPick = true; root.add(l); return l; }
  var lip = new T.Mesh(geo(new T.TorusGeometry(6.2, 0.04, 10, 160)), mat(0x7fe9ff, 1)); lip.rotation.x = Math.PI / 2; lip.position.y = -0.03; lip.userData.noPick = true; root.add(lip);
  var tl = new T.Mesh(geo(new T.TorusGeometry(6.2, 0.16, 10, 160)), mat(0x3a6fb0, 0.32)); tl.rotation.x = Math.PI / 2; tl.position.y = -0.04; tl.userData.noPick = true; root.add(tl);
  // the world title is parked in front of the platform's lower rim (not at the top of the sphere), so it never meets the NOJARA HAMZA mark or the UNMADE [Back] bar (46-env-legibility.js reads this);
  // the entry frame (26-hamza-control.js hzOrbEnter): the whole shell fits the screen, portrait or landscape, sitting a little low to leave the top bar clear.
  ctx.group.userData.hzLabelAt = { x: 0, y: -0.5, z: 8.0 };
  ctx.group.userData.hzFrame = { R: 7.6, ly: 2.0, th: Math.PI / 2, ph: 1.1, pad: 1.42 };
  var refl = null, reflOK = false;
  try { ctx.need(['Reflector']).then(function () { if (disposed || !T.Reflector) return;
    refl = new T.Reflector(geo(new T.CircleGeometry(6.15, 64)), { textureWidth: 512, textureHeight: 512, color: 0x24465f, clipBias: 0.003 });
    refl.rotation.x = -Math.PI / 2; refl.position.y = -0.045; refl.visible = false; root.add(refl); reflOK = true; }).catch(function (e) { console.warn('UNMADE reflector: ' + e.message); }); } catch (e0) {}
  var keyL = new T.SpotLight(0xeaf6ff, 0.35, 28, 0.65, 0.85, 2); keyL.position.set(-3.4, 9, 7); keyL.target.position.set(0, 0, -1.2);
  keyL.castShadow = true; keyL.shadow.mapSize.set(1024, 1024); keyL.shadow.bias = -0.0004; keyL.shadow.radius = 4; root.add(keyL); root.add(keyL.target);
  var rimL = new T.PointLight(0x5ee1ff, 0.25, 9, 2); rimL.position.set(0, 2.8, -6.2); root.add(rimL);
  var gridH = new T.GridHelper(9.6, 16, ICE, COBALT); gridH.material.transparent = true; gridH.material.opacity = 0; gridH.position.y = -0.035; gridH.visible = false; root.add(gridH);
  // constellation filaments: one pre-sized segment buffer, drawRange picks how many are live this frame
  var EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [3, 5], [2, 4]], NPAIR = 21;
  var filPos = new Float32Array(NPAIR * 6), filCol = new Float32Array(NPAIR * 6), filGeo = new T.BufferGeometry();
  filGeo.setAttribute('position', new T.BufferAttribute(filPos, 3)); filGeo.setAttribute('color', new T.BufferAttribute(filCol, 3)); filGeo.setDrawRange(0, 0);
  var filMat = new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
  var fil = new T.LineSegments(filGeo, filMat); fil.frustumCulled = false; fil.visible = false; root.add(fil);
  function att(z, o) { if (!z.objs) z.objs = []; z.objs.push({ o: o, b: o.position.clone() }); }
  function bezel(c, w, h) {   // physical glass thickness and a cyan outline behind every station card (the card still faces the camera, the bezel rides on it)
    var slab = new T.Mesh(new T.BoxGeometry(w + 0.08, h + 0.08, 0.05), new T.MeshPhysicalMaterial({ color: 0x142632, roughness: 0.08, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.62, depthWrite: false, envMapIntensity: 1.2 }));
    slab.position.z = -0.055; c.add(slab);
    var em = lineMat(CYAN, 0.6), ed = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(w + 0.07, h + 0.07)), em); ed.position.z = -0.03; c.add(ed); c.userData.edgeMat = em; c.userData.slab = slab; }

  var zones = [
    { s: [0], t: 'Arrival', d: 'Profile', a: 180 },
    { s: [1, 2], t: 'Foundation', d: '17 inputs + U19', a: 150 },
    { s: [3], t: 'Concept', d: 'U20', a: 120 },
    { s: [4, 5, 6], t: 'Production', d: 'U21 U22 U23', a: 90 },
    { s: [7], t: 'Client PPM', d: 'U24, 10 sections', a: 60 },
    { s: [8], t: 'Media review', d: 'U25', a: 30 },
    { s: [9], t: 'Handoff', d: 'U26 prepared', a: 0 }
  ];

  var pts = [];
  zones.forEach(function (z) {
    var p = pos(z.a); z.col = [0x5ee1ff,0x6f9ed0,0x89cff0,0xb4ddff,0x4fb3d9,0xe6f6ff,0x7fe9ff][zones.indexOf(z)]; pts.push(p.clone().setY(0.05));
    var plinth = new T.Mesh(geo(new T.CylinderGeometry(0.5, 0.5, 0.04, 56)), gmat(z.col, 0.34));
    plinth.position.copy(p); plinth.rotation.y = -z.a * Math.PI / 180 + Math.PI / 2; root.add(plinth);
    z.plinth = plinth; z.p = p; z.p0 = p.clone(); z.objs = []; z.i = zones.indexOf(z); z.rot = plinth.rotation.y;
    var outline = wire(new T.CylinderGeometry(0.5, 0.5, 0.04, 56), z.col, 0.85); outline.position.copy(p); outline.rotation.copy(plinth.rotation); root.add(outline); z.outline = outline;
    var c = ctx.card(z.t, z.d, { kicker: 'STATION 0' + (zones.indexOf(z) + 1), w: 1.2, h: 0.57 });
    c.position.set(p.x * 1.0, 1.55, p.z * 1.0); c.scale.setScalar(1.08); root.add(c);
    var pad = new T.Mesh(geo(new T.CircleGeometry(0.62, 40)), mat(z.col, 0.4)); pad.rotation.x = -Math.PI / 2; pad.position.set(p.x, 0.012, p.z); root.add(pad); att(z, pad); cards.push(c); bezel(c, 1.2, 0.57); z.card = c;
    att(z, plinth); att(z, outline); att(z, c);
    if (z.s.length === 1 && z.t !== 'Foundation') stations.push({ z: z, items: [plinth] });
    if (ctx.phase) { var meta = { title: z.t, detail: z.d }; ctx.phase(plinth, z.s.map(function (i) { return i + 1; }), meta); ctx.phase(c, z.s.map(function (i) { return i + 1; }), meta); }
  });

  // ---------- v1.62 (Wasla, 24 Nov 2026, Tarek): UNMADE example films play on every station card. portfolio/UNMADE Examples, transcoded to 640px muted loops in vendor/env/unmade-videos/s1..s7.mp4 (one per station, so seven decoders, not seventeen). The film sits in front of the card, the station name stays on a caption strip; if a file fails to load the original text card shows. ----------
  var vids = [];
  zones.forEach(function (z, zi) {
    try {
      var v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.src = 'vendor/env/unmade-videos/s' + (zi + 1) + '.mp4';
      var vt = new T.VideoTexture(v); vt.minFilter = T.LinearFilter; vt.magFilter = T.LinearFilter; vt.generateMipmaps = false;
      var pl = new T.Mesh(new T.PlaneGeometry(1.2, 0.57 - 0.11), new T.MeshBasicMaterial({ map: vt, toneMapped: false, color: 0xe6e6e6 })); pl.position.set(0, 0.055, 0.012); pl.visible = false; z.card.add(pl);
      var cc = document.createElement('canvas'); cc.width = 512; cc.height = 48; var x = cc.getContext('2d'); x.fillStyle = '#142632'; x.fillRect(0, 0, 512, 48); x.fillStyle = '#5ee1ff'; x.font = '600 22px Inter, sans-serif'; x.fillText('STATION 0' + (zi + 1), 12, 31); x.fillStyle = '#eef4f7'; x.font = '600 24px Inter, Cairo, sans-serif'; x.fillText(z.t, 150, 32);
      var ct = new T.CanvasTexture(cc), cm = new T.Mesh(new T.PlaneGeometry(1.2, 0.11), new T.MeshBasicMaterial({ map: ct, toneMapped: false })); cm.position.set(0, -0.23, 0.012); cm.visible = false; z.card.add(cm);
      var on = function () { var a = v.videoWidth / v.videoHeight, fa = 1.2 / 0.46; if (a > fa) { vt.repeat.x = fa / a; vt.offset.x = (1 - vt.repeat.x) / 2; } else { vt.repeat.y = a / fa; vt.offset.y = (1 - vt.repeat.y) / 2; } pl.visible = true; cm.visible = true; };
      v.addEventListener('loadeddata', on);
      var go = function () { var q = v.play(); if (q && q.catch) q.catch(function () {}); }; v.addEventListener('canplay', go); go();
      if (ctx.phase) { var mt = { title: z.t, detail: z.d }; ctx.phase(pl, z.s.map(function (i) { return i + 1; }), mt); ctx.phase(cm, z.s.map(function (i) { return i + 1; }), mt); }
      vids.push({ v: v, vt: vt, pl: pl, cm: cm, ct: ct });
    } catch (e) { console.warn('UNMADE film ' + zi + ': ' + e.message); }
  });

  // ---------- v1.95 (Banna, 24 Nov 2026, 39's Spatial OS overhaul, Part 3): ribbon arc + settings + off-screen video pause. ----------
  // A curved glass ribbon (partial cylinder, custom GLSL: fresnel edge, travelling ice line, soft fade at both ends) follows the studio gallery arc under the seven film cards,
  // so the cards read as one continuous curved reel instead of seven loose rectangles. It fades out when the layout leaves the studio arc. Ribbon idea from the mesh3d
  // WebGPU ribbon carousel, rebuilt in WebGL/GLSL on r128. Values come from vendor/env/unmade.settings.json through ctx.settings(); defaults below if the file is missing.
  var cfg = { ribbonOn: true, ribbonColour: '#5ee1ff', ribbonGlow: 0.8, videoPauseOffscreen: true };
  var ribbon = null, ribbonU = null;
  (function () {
    var rg = new T.CylinderGeometry(R + 0.16, R + 0.16, 0.34, 96, 1, true, Math.PI - 1.45, 2.9); geos.push(rg);
    ribbonU = { uC: { value: new T.Color(cfg.ribbonColour) }, uT: { value: 0 }, uA: { value: 0 }, uG: { value: cfg.ribbonGlow } };
    var rm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: ribbonU,
      vertexShader: 'varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
      fragmentShader: 'uniform vec3 uC;uniform float uT;uniform float uA;uniform float uG;varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);float edge=smoothstep(0.,.12,vUv.y)*smoothstep(1.,.88,vUv.y);float line=smoothstep(.02,0.,abs(vUv.y-.5)-.0);float run=smoothstep(.12,0.,abs(fract(vUv.x*3.-uT*.12)-.5)-.38)*.35;float ends=smoothstep(0.,.08,vUv.x)*smoothstep(1.,.92,vUv.x);float a=(.05+f*.32+run*.25+(1.-edge)*.55)*ends*uA;gl_FragColor=vec4(uC*(1.+uG*(.6+run)),a);}' });
    mats.push(rm); ribbon = new T.Mesh(rg, rm); ribbon.position.y = 1.06; ribbon.renderOrder = -1; ribbon.userData.noPick = true; root.add(ribbon);
  })();
  try { if (ctx.settings) ctx.settings().then(function (st) {
    if (disposedEarly) return; for (var k in cfg) if (st[k] !== undefined) cfg[k] = st[k];
    try { ribbonU.uC.value.set(cfg.ribbonColour); } catch (e) {} ribbonU.uG.value = +cfg.ribbonGlow || 0;
  }); } catch (e) { console.warn('UNMADE settings: ' + e.message); }
  var disposedEarly = false, vidClock = 0, fr = new T.Frustum(), fm4 = new T.Matrix4(), vsph = new T.Sphere(new T.Vector3(), 0.8), vwp = new T.Vector3();
  function vidsVisibility() {   // pause the decoders of cards the camera cannot see (and of the whole world when it is hidden), play the rest
    var up = root, shown = true; while (up) { if (up.visible === false) { shown = false; break; } up = up.parent; }
    ctx.camera.updateMatrixWorld(); fm4.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse); fr.setFromProjectionMatrix(fm4);
    vids.forEach(function (o) { var v = o.v, inView = shown; if (inView && cfg.videoPauseOffscreen) { o.pl.getWorldPosition(vwp); vsph.center.copy(vwp); inView = fr.intersectsSphere(vsph); }
      try { if (inView && v.paused && v.readyState >= 2) { var q = v.play(); if (q && q.catch) q.catch(function () {}); } else if (!inView && !v.paused) v.pause(); } catch (e) {} });
  }

  var fz = zones[1], fp = fz.p, pods = [];
  for (var i = 0; i < 17; i++) {
    var a = i / 17 * Math.PI * 2;
    var pod = new T.Mesh(geo(new T.BoxGeometry(0.1, 0.1, 0.1)), mat(ICE, 0.75));
    pod.position.set(fp.x + Math.cos(a) * 0.62, 0.12, fp.z + Math.sin(a) * 0.62); root.add(pod); pods.push(pod); att(fz, pod);
  }
  var seal = new T.Mesh(geo(new T.CylinderGeometry(0.2, 0.2, 0.08, 6)), mat(ICE, 0.7));
  seal.position.set(fp.x, 0.16, fp.z); root.add(seal); att(fz, seal);

  var pz = zones[3], pp = pz.p, prod = [];
  [-0.55, 0, 0.55].forEach(function (dx) {
    var b = new T.Mesh(geo(new T.CylinderGeometry(0.19, 0.19, 0.035, 40)), gmat(ICE, 0.42));
    b.position.set(pp.x + dx, 0.07, pp.z + 0.1); root.add(b); prod.push(b); att(pz, b);
  });

  var mz = zones[4], mp = mz.p;
  for (var k = 0; k < 10; k++) {
    var col = k % 5, row = Math.floor(k / 5);
    var slot = wire(new T.BoxGeometry(0.14, 0.02, 0.14), ICE, 0.95);
    slot.position.set(mp.x - 0.32 + col * 0.16, 0.14, mp.z - 0.1 + row * 0.18); root.add(slot); att(mz, slot);
  }

  // Logo above the Arrival gate: the real UNMADE wordmark (Drive: 03 UNMADE/Unmade-HQ-26/Branding/Unmade wordmark logo.png, 2048x1152,
  // white wordmark on black with a thin orange line). Additive blending makes the black ground vanish on the dark stage.
  // Needs the PNG copied to vendor/env/unmade-logo.png (Driver COPY). Until it loads, a plain "UNMADE" text card shows; no logo is drawn or invented.
  var ap = zones[0].p;
  var logoPos = new T.Vector3(ap.x * 0.77, 2.65, ap.z * 1.16);
  var fallback = ctx.card('UNMADE', 'Logo file not loaded', { kicker: 'LOGO PENDING', w: 1.2, h: 0.55 });
  fallback.position.copy(logoPos); root.add(fallback); cards.push(fallback); att(zones[0], fallback);
  var logo = null, logoTex = null, disposed = false;
  try {
    new T.TextureLoader().load('vendor/env/unmade-logo.png', function (tex) {
      if (disposed) { tex.dispose(); return; }
      logoTex = tex; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false;
      var lm = new T.MeshBasicMaterial({ map: tex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      logo = new T.Mesh(geo(new T.PlaneGeometry(1.6, 1.6 * 1152 / 2048)), lm); mats.push(lm);
      logo.position.copy(logoPos); root.add(logo); att(zones[0], logo);
      root.remove(fallback); cards.splice(cards.indexOf(fallback), 1); zones[0].objs = zones[0].objs.filter(function (q) { return q.o !== fallback; });
    }, undefined, function () { /* keep the text card; failure is visible as LOGO PENDING */ });
  } catch (e) { /* keep the text card */ }
  var still = false;
  try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e2) {}

  var curve = new T.CatmullRomCurve3(pts);
  var line = new T.Line(geo(new T.BufferGeometry().setFromPoints(curve.getPoints(80))), lineMat(CYAN, 0.85)); root.add(line);
  var packet = new T.Mesh(geo(new T.BoxGeometry(0.16, 0.16, 0.16)), mat(CYAN, 1)); root.add(packet);

  // ---------- v1.5 (Banna, 21 Nov 2026): LUMINOUS FIBRE TETHERS, hub to every station. Same shader as the agent tethers (bnFibreMaterial via ctx.bnFibre), one unit-length
  // bezier per station, laid hub -> station each frame so it follows every layout (studio arc, helix, grid, constellation). Core tether state: idle / working / hold (asking Tarek) / blocked / done.
  var HUBY = 0.14, FL = 3.5, fibres = [], hubMesh = null;
  hubMesh = new T.Mesh(geo(new T.CylinderGeometry(0.36, 0.42, 0.03, 48)), gmat(COBALT, 0.5)); hubMesh.position.y = 0.0; hubMesh.userData.noPick = true; root.add(hubMesh);
  var hubRing = new T.Mesh(geo(new T.TorusGeometry(0.4, 0.02, 8, 64)), mat(0x7fe9ff, 0.9)); hubRing.rotation.x = Math.PI / 2; hubRing.position.y = 0.04; hubRing.userData.noPick = true; root.add(hubRing);
  var XA = new T.Vector3(1, 0, 0), fH = new T.Vector3(0, HUBY, 0), fS = new T.Vector3(), fD = new T.Vector3();
  if (ctx.bnFibre) zones.forEach(function (z) {
    var cv = new T.CubicBezierCurve3(new T.Vector3(0, 0, 0), new T.Vector3(FL * 0.33, 0.16, 0), new T.Vector3(FL * 0.66, 0.16, 0), new T.Vector3(FL, 0, 0));
    var core = ctx.bnFibre(cv, 0.034, 0x5ee1ff), halo = ctx.bnFibre(cv, 0.11, 0x7db4ff);
    core.material.uniforms.uPulseColor.value.setHex(0x8ce6ff); halo.material.uniforms.uGain.value = 0.6; halo.material.uniforms.uCap.value = 0.5;
    [core, halo].forEach(function (m) { m.frustumCulled = false; m.userData.noPick = true; root.add(m); });
    fibres.push({ z: z, core: core, halo: halo, st: '' });
  });
  var TSTATE = { done: 'done', working: 'working', asking: 'hold', stopped: 'blocked', next: 'idle' };
  function bnTethers() {
    fibres.forEach(function (f) {
      var z = f.z, st = TSTATE[stateOf(z)] || 'idle';
      fS.set(z.p.x, z.p.y + 0.14, z.p.z); fD.subVectors(fS, fH); var L = Math.max(0.05, fD.length());
      [f.core, f.halo].forEach(function (m) { m.position.copy(fH); m.quaternion.setFromUnitVectors(XA, fD.clone().multiplyScalar(1 / L)); m.scale.set(L / FL, 1, 1); });
      if (st !== f.st) { f.st = st; ctx.bnFibreState(f.core.material, st, 0x5ee1ff); ctx.bnFibreState(f.halo.material, st, 0x7db4ff);
        if (st === 'idle') { f.core.material.uniforms.uCount.value = 2; f.core.material.uniforms.uDim.value = 0.8; }
        f.halo.material.uniforms.uDim.value = f.halo.material.uniforms.uDim.value * 0.28; f.halo.material.uniforms.uCap.value = 0.5; f.halo.material.uniforms.uGain.value = 0.6; }
    });
  }

  function stateOf(z) {
    var order = { stopped: 5, asking: 4, working: 3, next: 2, done: 1 }, best = 'done', allDone = true;
    z.s.forEach(function (n) {
      var s = ctx.stepState(n);
      if (s !== 'done') allDone = false;
      if ((order[s] || 0) > (order[best] || 0) || (best === 'done' && s !== 'done')) best = s;
    });
    return allDone ? 'done' : best;
  }
  var COL = { done: CYAN, working: CYAN, asking: AMBER, stopped: RED, next: ICE };

  // ---------- the real work, in plain frames (no effects): the brief at Arrival, each agent's first page along the line, the client deck at Handoff ----------
  var FW = 0.5, FH = 0.889, walls = zones.map(function (z) { var g = new T.Group(); g.position.set(z.p.x, 0.12, z.p.z); root.add(g); att(z, g); return { z: z, g: g, items: [], key: '' }; });
  var texLoader = new T.TextureLoader(), texCache = {};
  function paper(lines, o) { o = o || {}; var cv = document.createElement('canvas'); cv.width = 540; cv.height = 960; var x = cv.getContext('2d');
    x.fillStyle = o.bg || '#F2F2F1'; x.fillRect(0, 0, 540, 960); x.fillStyle = o.fg || '#1D1D1B'; var y = 70;
    lines.forEach(function (ln) { x.font = (ln.b ? '600 ' : '') + (ln.s || 26) + 'px Inter, Cairo, sans-serif'; x.fillStyle = ln.c || o.fg || '#1D1D1B';
      var words = String(ln.t || '').split(/\s+/), line = ''; words.forEach(function (w) { if (y > 900) return; if (x.measureText(line + w).width > 460 && line) { x.fillText(line, 40, y); y += (ln.s || 26) * 1.35; line = ''; } line += w + ' '; });
      if (y <= 900) { x.fillText(line, 40, y); y += (ln.s || 26) * 1.35 + (ln.gap || 10); } });
    var tx = new T.CanvasTexture(cv); return tx; }
  function frameMesh(tex, cap) { if (ctx.glass) return ctx.glass(tex, cap, { w: FW, h: FH });   // v1.27 translucent glass slab with depth
    var g = new T.Group();
    var m = new T.Mesh(geo(new T.PlaneGeometry(FW, FH)), new T.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xebebeb, side: T.DoubleSide })); m.position.y = FH / 2 + 0.16; g.add(m);
    var edge = new T.LineSegments(geo(new T.EdgesGeometry(new T.PlaneGeometry(FW + 0.02, FH + 0.02))), lineMat(ICE, 0.7)); edge.position.copy(m.position); g.add(edge);
    var cc = document.createElement('canvas'); cc.width = 512; cc.height = 72; var x = cc.getContext('2d'); x.fillStyle = '#142632'; x.fillRect(0, 0, 512, 72); x.fillStyle = '#eef4f7'; x.font = '600 30px Inter, Cairo, sans-serif'; x.fillText(String(cap || '').slice(0, 30), 14, 46);
    var ct = new T.CanvasTexture(cc), cm = new T.Mesh(geo(new T.PlaneGeometry(FW, FW * 72 / 512)), new T.MeshBasicMaterial({ map: ct, toneMapped: false, side: T.DoubleSide })); cm.position.y = 0.07; g.add(cm);
    g.userData.dispose = function () { m.material.dispose(); if (tex && !tex._hzCached) tex.dispose(); cm.material.dispose(); ct.dispose(); };
    return g; }
  function imgTex(url) { if (texCache[url]) return texCache[url]; var t = texLoader.load(url); t._hzCached = true; t.minFilter = T.LinearFilter; texCache[url] = t; return t; }
  // ---------- v1.60 (Wasla, 24 Nov 2026, Tarek): LIBRARY IMAGES on every station. 54 frames from knowledge/library/UNMADE_IMAGE_LIB (640px web copies in vendor/env/unmade-images/web), dealt across the seven stations and rotating every 14 s. Real task output always wins; these fill the waiting frames. Labelled 'Library reference' (manifest state: unreviewed candidate), never presented as client work. ----------
  var LIBIDS = 'LV-370c2c-0001,LV-370c2c-0002,LV-370c2c-0004,LV-370c2c-0008,LV-370c2c-0014,LV-370c2c-0037,LV-370c2c-0048,LV-370c2c-0074,LV-6ca33b-0004,LV-6ca33b-0105,LV-ad7cac-0086,LV-ad7cac-0087,LV-ad7cac-0088,LV-ad7cac-0097,LV-ad7cac-0102,LV-ad7cac-0117,LV-oF5e2E-0035,LV-oF5e2E-0044,LV-oF5e2E-0047,LV-oF5e2E-0086,LV-oF5e2E-0097,LV-oF5e2E-0098,LV-oF5e2E-0117,LV-oF5e2E-0121,LV-oF5e2E-0128,LV-oHkzk5-0006,LV-oHkzk5-0007,LV-oHkzk5-0008,LV-oHkzk5-0009,LV-oHkzk5-0010,LV-oHkzk5-0011,LV-oHkzk5-0020,LV-oHkzk5-0030,LV-oHkzk5-0034,LV-oHkzk5-0079,LV-oHkzk5-0085,LV-oHkzk5-0090,LV-oNQTah-0002,LV-oNQTah-0024,LV-oNQTah-0038,LV-p25VkZ-0001,LV-p25VkZ-0002,LV-p25VkZ-0014,LV-p25VkZ-0050,LV-p25VkZ-0051,LV-p25VkZ-0071,LV-p25VkZ-0085,LV-p25VkZ-0098,LV-p25VkZ-0108,LV-p6ZQbQ-0002,LV-p6ZQbQ-0005,LV-p6ZQbQ-0007,LV-p6ZQbQ-0010,LV-p6ZQbQ-0020'.split(','), LIBPOOL = zones.map(function (z, zi) { return LIBIDS.filter(function (x, k) { return k % zones.length === zi; }); }), libTick = 0;
  function libTex(id) { var url = 'vendor/env/unmade-images/web/' + id + '.jpg'; if (texCache[url]) return texCache[url];
    var t = texLoader.load(url, function (tx) { var a = tx.image.width / tx.image.height, fa = FW / FH; if (a > fa) { tx.repeat.x = fa / a; tx.offset.x = (1 - tx.repeat.x) / 2; } else { tx.repeat.y = a / fa; tx.offset.y = (1 - tx.repeat.y) / 2; } tx.needsUpdate = true; });
    t._hzCached = true; t.minFilter = T.LinearFilter; texCache[url] = t; return t; }
  var WORD = { done: 'Done', working: 'Working', asking: 'Needs Tarek', stopped: 'Stopped', next: 'Next' }, wallT = 9, libT = 0;
  function fillWalls() {
    var cp = ctx.checkpoint && ctx.checkpoint(), wf = ctx.env.workflow || [], Z = zones.length, plan = walls.map(function () { return []; });
    if (cp && cp.steps) {
      plan[0].push({ kind: 'brief', cp: cp });
      var S = cp.steps.length; cp.steps.forEach(function (st, i) { var zi = -1; if (S === wf.length) zones.forEach(function (z, k) { if (z.s.indexOf(i) >= 0) zi = k; }); /* v1.27 the 10-step run: each step's page hangs at its own station */ if (zi < 0) zi = Math.min(Z - 2, 1 + Math.floor(i * (Z - 2) / Math.max(1, S))); plan[zi].push({ kind: 'step', st: st }); });
      plan[Z - 1].push(cp.deck && cp.deck.thumb ? { kind: 'deck', cp: cp } : { kind: 'wait', title: zones[Z - 1].t, note: 'The client deck lands here' });
    }
    walls.forEach(function (w, zi) { var pool = LIBPOOL[zi], need = 3 - plan[zi].length; if (!plan[zi].length && !pool.length) plan[zi].push({ kind: 'wait', title: w.z.t, note: (wf[w.z.s[0]] && wf[w.z.s[0]].agent ? wf[w.z.s[0]].agent + ': ' : '') + 'waiting for output' });
      for (var q = 0; q < Math.min(3, need) && pool.length; q++) plan[zi].unshift({ kind: 'lib', id: pool[(libTick * 3 + q) % pool.length], title: w.z.t }); });
    walls.forEach(function (w, zi) {
      var items = plan[zi].slice(-3), key = JSON.stringify(items.map(function (it) { return it.kind === 'step' ? [it.st.n, it.st.state, it.st.thumb, it.st.thumb ? 0 : libTick] : it.kind === 'deck' ? it.cp.deck.thumb : it.kind === 'brief' ? it.cp.chainId : it.kind === 'lib' ? it.id : it.title + libTick; }));
      if (key === w.key) return; w.key = key;
      w.items.forEach(function (g) { w.g.remove(g); g.userData.dispose(); }); w.items = [];
      items.forEach(function (it, k) { var tex, cap;
        if (it.kind === 'step') { var lp = LIBPOOL[walls.indexOf(w)] || []; tex = it.st.thumb ? imgTex(ctx.media(it.st.thumb)) : lp.length ? libTex(lp[(it.st.n * 5 + libTick) % lp.length]) : paper([{ t: it.st.name, s: 40, b: 1, c: '#eef4f7' }, { t: WORD[it.st.state] || '', s: 26, c: '#9fb3c2' }, { t: it.st.headline || 'Working on it', s: 24, c: '#eef4f7' }], { bg: '#142632' });   // v1.61: no thumb yet -> library image, status stays in the caption
          cap = String(it.st.n).padStart(2, '0') + ' ' + it.st.name + ' · ' + (WORD[it.st.state] || ''); }
        else if (it.kind === 'deck') { tex = imgTex(ctx.media(it.cp.deck.thumb)); cap = 'Client deck' + (it.cp.deck.pages ? ' · ' + it.cp.deck.pages + ' p' : ''); }
        else if (it.kind === 'brief') { tex = paper([{ t: 'BRIEF', s: 22, b: 1, c: '#D12128' }, { t: it.cp.project || 'UNMADE', s: 36, b: 1, gap: 18 }, { t: String(it.cp.task || '').replace(/^Client brief \(via Unmade intake\):\s*/i, '').slice(0, 900), s: 24 }]); cap = 'Input · the brief'; }
        else if (it.kind === 'lib') { tex = libTex(it.id); cap = it.title + ' · library ' + it.id.replace(/^LV-/, '').slice(-11); }
        else { var lq = LIBPOOL[walls.indexOf(w)] || []; if (lq.length) { tex = libTex(lq[libTick % lq.length]); cap = it.title + ' · waiting'; } else { tex = paper([{ t: it.title, s: 36, b: 1, c: '#eef4f7' }, { t: it.note, s: 24, c: '#9fb3c2' }], { bg: '#1D1D1B' }); cap = it.title + ' · waiting'; } }
        var g = frameMesh(tex, cap); g.position.x = (k - (items.length - 1) / 2) * (FW + 0.28); w.g.add(g); w.items.push(g);
        if (ctx.phase) g.traverse(function (o) { if (o.isMesh) ctx.phase(o, w.z.s.map(function (i) { return i + 1; }), { title: w.z.t, detail: w.z.d }); }); });
    }); }

  // El Generator orchestrates UNMADE: his hologram walks to the working station, builds there, and carries the real output (17 Nov 2026)
  var holo = null, holoGone = false;
  function activeZone() { for (var i = 0; i < zones.length; i++) { var s = stateOf(zones[i]); if (s === 'working' || s === 'asking') return zones[i]; } return null; }
  ctx.template('hologram', { name: 'El Generator', code: 'EG', role: 'Orchestrating UNMADE. Owns every output.', video: 'vendor/env/media/eg-hologram.mp4', height: 1.8, aspect: 0.6083, center: new T.Vector3(0, 0, 0.3), stations: zones.map(function (z) { return z.p; }),
    target: function () { var z = activeZone(); return z ? z.p : null; }, asking: function () { var z = activeZone(); return !!z && stateOf(z) === 'asking'; } })
    .then(function (h) { if (holoGone) h.dispose(); else holo = h; }, function (e) { console.warn('UNMADE hologram: ' + e.message); });

  // ---------- v1.49 layouts: orbital helix, grid depth matrix, constellation force graph, studio gallery arc ----------
  var curMode = '', sim = null, mk = { std: 1, cons: 0, grid: 0 }, tgt = new T.Vector3(), dv = new T.Vector3(), tp = new T.Vector3(), W = zones.length;
  function snap(v) { return Math.round(v / 0.4) * 0.4; }   // 0.4 world unit = the 8px module of the grid scene
  function modeNow() { var m = 'studio'; try { if (window.HamzaScene && window.HamzaScene.getFor) m = window.HamzaScene.getFor('unmade') || 'studio'; else if (window.HamzaScene && window.HamzaScene.get) m = window.HamzaScene.get() || 'studio'; } catch (e) {} return m; }
  function simStep(dt, t) {
    var i, j, k, d, l, f, s = Math.min(dt, 0.033);
    var F = sim.map(function (n, ix) { return new T.Vector3(Math.sin(t * 0.7 + ix * 1.3), Math.sin(t * 0.5 + ix * 2.1) * 0.5, Math.cos(t * 0.6 + ix * 0.9)).multiplyScalar(0.35).addScaledVector(n.p, -0.35).add(new T.Vector3(0, -n.p.y * 0.9 + 0.9, 0)); });
    for (i = 0; i < W; i++) for (j = i + 1; j < W; j++) { d = dv.subVectors(sim[i].p, sim[j].p); l = Math.max(0.4, d.length()); f = 2.2 / (l * l); d.multiplyScalar(f / l); F[i].add(d); F[j].sub(d); }   // repulsion
    EDGES.forEach(function (e) { d = dv.subVectors(sim[e[1]].p, sim[e[0]].p); l = Math.max(0.01, d.length()); f = (l - 2.5) * 1.4; d.multiplyScalar(f / l); F[e[0]].add(d); F[e[1]].sub(d); });   // attraction along related stations
    for (k = 0; k < W; k++) { var n = sim[k]; n.v.addScaledVector(F[k], s).multiplyScalar(Math.exp(-s * 1.8)); n.p.addScaledVector(n.v, s); n.p.clampLength(0, 4.9); }
  }
  function layoutTarget(m, i, t) {
    var z = zones[i];
    if (m === 'orbital') { var dir = i % 2 ? -1 : 1, a = i / W * Math.PI * 2 + dir * t * 0.1, r = 3.9 + (i % 2) * 0.7; return tgt.set(Math.cos(a) * r, -0.2 + (i / (W - 1) - 0.5) * 2.8, Math.sin(a) * r); }   // helix ring, counter-rotating drift
    if (m === 'grid') { var col = i % 3, lay = Math.floor(i / 3); return tgt.set(snap((col - 1) * 2.2), snap(lay * 0.4), snap(2.2 - lay * 2.2)); }   // three Z layers, 0.4-unit module
    if (m === 'constellation') return tgt.copy(sim[i].p);
    return tgt.copy(z.p0);   // studio: the curved gallery arc on the plinth
  }
  function bnLayout(dt, t) {
    var m = modeNow(), i;
    if (m !== curMode) { if (m === 'constellation') sim = zones.map(function (z, ix) { return { p: z.p.clone(), v: new T.Vector3(Math.sin(ix * 12.9) * 0.4, Math.sin(ix * 7.1) * 0.2, Math.cos(ix * 5.3) * 0.4) }; }); curMode = m; }
    if (m === 'constellation' && sim && !still) simStep(dt, t);
    var e = still ? 1 : 1 - Math.exp(-dt * (m === 'constellation' ? 4.4 : 3.2)), ke = still ? 1 : Math.min(1, dt * 3);
    mk.std += ((m === 'studio' ? 1 : 0) - mk.std) * ke; mk.cons += ((m === 'constellation' ? 1 : 0) - mk.cons) * ke; mk.grid += ((m === 'grid' ? 1 : 0) - mk.grid) * ke;
    for (i = 0; i < W; i++) {
      var z = zones[i], tg = layoutTarget(m, i, t); z.p.lerp(tg, e);
      z.objs.forEach(function (q) { q.o.position.set(q.b.x + z.p.x - z.p0.x, q.b.y + z.p.y - z.p0.y, q.b.z + z.p.z - z.p0.z); });
      var dest = m === 'grid' ? 0 : Math.atan2(z.p.x, z.p.z), dd = dest - z.rot; dd -= Math.PI * 2 * Math.round(dd / (Math.PI * 2)); z.rot += dd * e;
      z.plinth.rotation.y = z.rot; z.outline.rotation.y = z.rot; pts[i].set(z.p.x, z.p.y + 0.05, z.p.z);
    }
    var ho = ctx.group.userData.hzHubOff || (ctx.group.userData.hzHubOff = new T.Vector3()); ho.set(0, 0, 0);   // v1.49 (Wasla): cluster centre minus its studio centre; the core tether's far end follows it (16-world.js bnRouteElastic)
    for (i = 0; i < W; i++) ho.add(zones[i].p).sub(zones[i].p0);
    ho.multiplyScalar(1 / W);
    var arr = line.geometry.attributes.position.array; for (i = 0; i <= 80; i++) { curve.getPoint(i / 80, tp); arr[i * 3] = tp.x; arr[i * 3 + 1] = tp.y; arr[i * 3 + 2] = tp.z; }
    line.geometry.attributes.position.needsUpdate = true; line.frustumCulled = false; line.material.opacity = 0.85 * (1 - 0.8 * mk.cons);
    // constellation filaments: chain edges always, plus any pair closer than 2.4; brighter when closer; drawRange = the live count
    var n = 0, c = new T.Color(CYAN), seen = {};
    function seg(a, b, w) { var A = zones[a].p, B = zones[b].p, o = n * 6; filPos[o] = A.x; filPos[o + 1] = A.y + 0.35; filPos[o + 2] = A.z; filPos[o + 3] = B.x; filPos[o + 4] = B.y + 0.35; filPos[o + 5] = B.z;
      filCol[o] = filCol[o + 3] = c.r * w; filCol[o + 1] = filCol[o + 4] = c.g * w; filCol[o + 2] = filCol[o + 5] = c.b * w; n++; }
    if (mk.cons > 0.02) {
      EDGES.forEach(function (ed) { seen[ed[0] * 10 + ed[1]] = 1; seg(ed[0], ed[1], 1); });
      for (i = 0; i < W; i++) for (var j = i + 1; j < W; j++) if (!seen[i * 10 + j]) { var dist = zones[i].p.distanceTo(zones[j].p); if (dist < 3.1) seg(i, j, 0.25 + 0.5 * (1 - dist / 3.1)); }
    }
    filGeo.setDrawRange(0, n * 2); filGeo.attributes.position.needsUpdate = true; filGeo.attributes.color.needsUpdate = true; filMat.opacity = 0.75 * mk.cons; fil.visible = mk.cons > 0.02;
    gridH.visible = mk.grid > 0.02; gridH.material.opacity = 0.32 * mk.grid;
    if (refl) refl.visible = mk.std > 0.5;
    keyL.intensity = 0.8 + 2.4 * mk.std; rimL.intensity = 0.6 + 1.6 * mk.std;
    base.material.opacity = 0.16; base.material.envMapIntensity = 0.9 + 0.5 * mk.std;
  }

  var cam = new T.Vector3(), wp = new T.Vector3();
  // ---------- BN 25 Nov 2026 (Spatial Benchmark v3): authored camera rig, one eased Catmull-Rom take across the seven stations (24 s). The stage plays it through the shared film API (envFilmStart); it moves the camera only, never the work. ----------
  var fV = function (x, y, z) { return new T.Vector3(x, y, z); };
  var FKEYS = [[0, fV(0, 2.6, 11.5), fV(0, 1.0, -2.5), 28], [6, fV(-4.5, 1.9, 5.5), fV(-3.8, 1.4, -1.5), 30], [12, fV(-1.2, 1.9, 1.0), fV(0, 1.4, -5.0), 30], [18, fV(4.2, 1.9, 4.6), fV(3.4, 1.4, -2.0), 30], [24, fV(0, 3.0, 9.5), fV(0, 1.0, -2.5), 28]];
  var fCam = new T.CatmullRomCurve3(FKEYS.map(function (k) { return k[1]; })), fLook = new T.CatmullRomCurve3(FKEYS.map(function (k) { return k[2]; })), FDUR = 24, fpp = new T.Vector3(), fll = new T.Vector3();
  function filmAt(t) {
    t = Math.max(0, Math.min(FDUR, t)); var i = 0; while (i < FKEYS.length - 2 && t > FKEYS[i + 1][0]) i++;
    var a = FKEYS[i], b = FKEYS[i + 1], s = (t - a[0]) / (b[0] - a[0]); s = s * s * (3 - 2 * s);   // smoothstep ease on every leg
    var u = (i + s) / (FKEYS.length - 1); fCam.getPoint(u, fpp); fLook.getPoint(u, fll);
    return { pos: root.localToWorld(fpp.clone()), look: root.localToWorld(fll.clone()), fov: 2 * Math.atan(24 / (2 * (a[3] + (b[3] - a[3]) * s))) * 180 / Math.PI, roll: 0 };
  }
  return {
    film: { duration: FDUR, at: filmAt },
    grade: { warm: -0.35, contrast: 1.14, sat: 1.0, bloom: 0.28 },
    update: function (dt, t) {
      bnLayout(dt, t); bnTethers();
      if (ribbonU) { ribbonU.uT.value = still ? 0 : t; ribbonU.uA.value = cfg.ribbonOn ? Math.max(0, Math.min(1, mk.std)) : 0; ribbon.visible = ribbonU.uA.value > 0.01; }
      vidClock += dt; if (vidClock > 0.5) { vidClock = 0; vidsVisibility(); }
      zones.forEach(function (z) {
        var s = stateOf(z), c = COL[s] || ICE;
        var base = (s === 'asking' || s === 'stopped') ? c : z.col;
        z.plinth.material.color.setHex(base);
        z.plinth.material.emissive.setHex(base).multiplyScalar(s === 'working' ? 1.0 : s === 'done' ? 0.6 : s === 'asking' ? 0.8 : 0.24);   // emissive so the bloom lifts the active stations only
        if (z.card && z.card.userData.edgeMat) z.card.userData.edgeMat.opacity = (s === 'working' || s === 'asking') ? 1 : 0.6;
        z.plinth.material.opacity = s === 'done' ? 0.5 : s === 'working' ? (still ? 0.5 : 0.42 + 0.12 * Math.sin(t * 3)) : 0.32;
      });
      pods.forEach(function (p) { p.material.color.setHex(COL[stateOf(zones[1])] || ICE); });
      var u = still ? 0.5 : (t * 0.08) % 1; packet.position.copy(curve.getPoint(u));
      ctx.camera.getWorldPosition(cam);
      cards.forEach(function (c) { c.getWorldPosition(wp); c.lookAt(cam); });
      if (logo) logo.lookAt(cam);
      if (holo) holo.update(dt, t);
      libT += dt; if (libT > 14) { libT = 0; libTick++; wallT = 9; }
      wallT += dt; if (wallT > 1.5) { wallT = 0; try { fillWalls(); } catch (e) { console.warn('UNMADE frames: ' + e.message); } }
      walls.forEach(function (w) { w.g.getWorldPosition(wp); w.g.rotation.y = Math.atan2(cam.x - wp.x, cam.z - wp.z); });
    },
    dispose: function () {
      holoGone = true; disposedEarly = true; vids.forEach(function (o) { try { o.v.pause(); o.v.removeAttribute('src'); o.v.load(); o.vt.dispose(); o.pl.material.dispose(); o.pl.geometry.dispose(); o.cm.material.dispose(); o.cm.geometry.dispose(); o.ct.dispose(); } catch (e) {} }); if (holo) { holo.dispose(); holo = null; }
      walls.forEach(function (w) { w.items.forEach(function (g) { g.userData.dispose(); }); }); Object.keys(texCache).forEach(function (k) { texCache[k].dispose(); });
      disposed = true; wsGone = true; if (wsTex) wsTex.dispose(); if (logoTex) logoTex.dispose();
      fibres.forEach(function (f) { ctx.bnFibreDrop(f.core); ctx.bnFibreDrop(f.halo); }); shellMats.forEach(function (m) { ctx.bnShellDrop(m); });
      try { if (refl && refl.getRenderTarget) refl.getRenderTarget().dispose(); if (keyL.shadow && keyL.shadow.map) keyL.shadow.map.dispose(); keyL.dispose && keyL.dispose(); gridH.geometry.dispose(); gridH.material.dispose(); filGeo.dispose(); filMat.dispose(); } catch (e3) {}
      ctx.group.remove(root);
      root.traverse(function (o) { if (o.material && o.material.map && o.material.map !== logoTex) o.material.map.dispose(); if (o.material && o.material.dispose && mats.indexOf(o.material) < 0) o.material.dispose(); if (o.geometry && geos.indexOf(o.geometry) < 0) o.geometry.dispose(); });
      geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); });
    }
  };
});
