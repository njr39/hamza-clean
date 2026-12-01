/* EEA Awards (eea-awards-sphere). REBUILT 29 Nov 2026 by Banna from a glass sphere with orbiting orbs into ARCHITECTURE, in the El Batron method
   (baked-light concrete and stone, additive light shafts, one continuous camera take). The id, workflow, settings and Core tether are unchanged.
   The building: "the Hall of Doors", an axial nave 12 m wide and 17 m long. Two rows of square limestone pylons carry deep cross-beams; the roof is open along the centre
   line in a long skylight slot, so light falls in shafts down the nave onto three station plinths and, at the far end, the trophy on a three-step plinth in front of a tall
   slit window. The trophy is the one reflective object: procedural faceted crystal and chrome lit by a real-time CubeCamera (r128), or the cleared GLB at vendor/env/media/eea-trophy.glb.
   Framing is unchanged: "48 Hours to Doors", a simulated T-2 private prototype. Not a launch date, not an event operation, no endorsement, no investment claim.
   Workflow: the three stations read their step numbers from the 7 steps in eea-awards-sphere.workflow.json (Arrive at T-2, Founder's Vision, Awards Landscape, Build a Brief,
   Workflow preview, Human approval, Next step drafted). Each station's light shaft and plinth edge follow ctx.stepState live (cyan working, amber needs Tarek, red stopped).
   Kit: vendor/lib/arch/arch-kit.js (HamzaArch). No sphere shell, no wire sphere, no orbit ring, no particles, no luminous fibres inside this world. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), disposed = false;
  ctx.group.add(root);
  var CYAN = 0x7fe9ff, ICE = 0x8ce6ff, COBALT = 0x2f7bff, OBS = 0x0b1620, AMBER = 0xffb454, RED = 0xff7d86;
  var geos = [], mats = [], texs = [], stations = [];
  var still = false; try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e0) {}
  var phone = false; try { phone = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || innerWidth < 700; } catch (e1) {}
  function geo(g) { geos.push(g); return g; }
  function mat(m) { mats.push(m); return m; }
  function own(x) { return x.isMaterial ? mat(x) : geo(x); }
  function basic(c, o) { return mat(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o == null ? 1 : o, depthWrite: o == null || o > 0.6 })); }
  function nopick(o) { o.userData.noPick = true; return o; }
  function stateColor(s) { return s === 'asking' ? AMBER : s === 'stopped' ? RED : s === 'done' || s === 'working' ? CYAN : ICE; }
  var WF = ctx.env.workflow || [], ALL = WF.map(function (s, i) { return i + 1; });
  var API = { dispose: function () {} };
  return ctx.need(['arch/arch-kit.js']).then(function () { if (disposed) return API; build(); return API; });

  function build() {
  var Arch = window.HamzaArch, H = 7.2;
  /* LOOK (29 Nov 2026, 39: every world distinct): EEA is a SUNSET GALA hall. Polished black marble with brass-vein, brushed brass trim, honed dark marble floor, low amber sun through the roof slots. Not concrete. */
  var A = Arch.create(T, { kinds: { concrete: 0x2a2d33, steel: 0x9a7a3e, sand: 0x17181c, glow: 0xffd9a0 }, looks: { concrete: { look: 2, gloss: 1.1, sheen: 0xffb070, vein: 0xd9b070, scale: 0.8 }, steel: { look: 5, gloss: 1.3, sheen: 0xffd9a0 }, sand: { look: 2, gloss: 1.4, sheen: 0xff9a50, vein: 0x8a6a3a, scale: 0.5 } }, key: [0.12, 0.9, 0.1], keyColor: 0xffa860, cool: 0x6b5446, ambient: 0.16, rise: 0.6, warmMix: 0.55, fog: 0x140a06, far: 30, height: H, span: 9 });
  A.sky(root, own0, { top: 0x101a33, horizon: 0xff7a2e, ground: 0x0c0705, sun: 0xffb866, sunDir: [-0.25, 0.12, -1], sunSize: 0.006, glow: 1.0, stars: 0.6 });
  // floor slab (dark polished stone) and the solid slab under it, so no gap shows from any angle
  A.slab('sand', 16, 22, 0, 0, 0); A.box('sand', 16, 0.6, 22, 0, -0.31, 0);
  // two rows of square pylons and the deep beams they carry
  var PZ = [6.4, 2.8, -0.8, -4.4], PX = [-3.6, 3.6];
  PX.forEach(function (x) { PZ.forEach(function (z) { A.box('concrete', 0.62, H, 0.62, x, H / 2, z); A.box('concrete', 0.9, 0.18, 0.9, x, 0.09, z); A.box('concrete', 0.9, 0.22, 0.9, x, H - 0.11, z); }); });
  PZ.forEach(function (z) { A.box('concrete', 11, 0.7, 0.5, 0, H - 0.35, z); });
  PX.forEach(function (x) { A.box('concrete', 0.5, 0.55, 17, x, H - 0.3, -0.6); });
  // the roof: two plates either side of a long skylight slot
  for (var rz = -8; rz <= 8; rz += 2) { A.box('concrete', 3.2, 0.4, 2, -3.4, H + 0.2, rz); A.box('concrete', 3.2, 0.4, 2, 3.4, H + 0.2, rz); }
  A.box('concrete', 5, 0.4, 2, 0, H + 0.2, 8.6);                       // the entrance lintel closes the slot at the door end
  // the apse: two massive piers, a tall slit of light between them, a floor-to-roof lintel
  A.box('concrete', 3.0, H, 1.4, -2.7, H / 2, -8.7); A.box('concrete', 3.0, H, 1.4, 2.7, H / 2, -8.7); A.box('concrete', 2.4, 1.0, 1.4, 0, H - 0.5, -8.7);
  A.box('glow', 2.0, H - 1.2, 0.06, 0, (H - 1.2) / 2, -9.35);
  A.box('steel', 0.06, H - 1.2, 0.1, -0.5, (H - 1.2) / 2, -9.25); A.box('steel', 0.06, H - 1.2, 0.1, 0.5, (H - 1.2) / 2, -9.25);
  // three-step plinth for the trophy
  [3.4, 2.6, 1.8].forEach(function (s, i) { A.box('concrete', s, 0.16, s, 0, 0.08 + i * 0.16, -6.1); });
  // station plinths
  var SP = [[-1.4, 4.7], [1.4, 1.0], [-1.4, -2.5]];
  SP.forEach(function (p) { A.box('concrete', 1.7, 0.5, 1.7, p[0], 0.25, p[1]); });
  // low side benches between the pylons, a light line under the beams
  [-1, 1].forEach(function (sx) { for (var bz = 4.6; bz > -5; bz -= 3.6) A.box('concrete', 0.5, 0.42, 1.8, sx * 4.9, 0.21, bz); A.box('glow', 0.05, 0.05, 17, sx * 3.6, H - 0.74, -0.6); });
  A.finish(root, own);
  var sh = Arch.shafts(T, root, own, [{ x: -0.85, y: H + 0.1, z: -5.5, w: 1.4, color: 0xe6f6ff, op: 0.6 },
    { x: -2.2, y: H + 0.1, z: 5.3, w: 0.9, color: 0xffc27a, op: 0.28 }, { x: 2.1, y: H + 0.1, z: -1.5, w: 0.9, color: 0xdff3ff, op: 0.28 }, { x: 0.8, y: H + 0.1, z: 1.0, w: 0.9, color: 0xdff3ff, op: 0.22 }],
    { dir: [0.12, -1, -0.08] });
  // station shafts: top x = bottom x - 0.85, top z = bottom z + 0.57 (dir 0.12,-1,-0.08 over 7.3 m)
  var stSh = SP.map(function (p) { return Arch.shafts(T, root, own, [{ x: p[0] - 0.85, y: H + 0.1, z: p[1] + 0.57, w: 1.0, color: 0xffc27a, op: 0.0, floor: 0.52 }], { dir: [0.12, -1, -0.08] }); });
  // real lights for the physical trophy materials (kept inside this world)
  var key = new T.PointLight(0xdff6ff, 2.2, 16, 2); key.position.set(0, 5.2, -5.2); root.add(key);
  var rim = new T.PointLight(CYAN, 1.2, 12, 2); rim.position.set(0, 1.4, -8.3); root.add(rim);
  var fill = new T.PointLight(COBALT, 0.6, 12, 2); fill.position.set(0, 1.2, 1.5); root.add(fill);

  // ---- the real-time cubemap (CubeCamera, three.js r128: WebGLCubeRenderTarget + CubeCamera)
  var cubeRes = phone ? 128 : 256;
  var cubeRT = new T.WebGLCubeRenderTarget(cubeRes, { format: T.RGBFormat, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  texs.push(cubeRT);
  var cubeCam = new T.CubeCamera(0.05, 60, cubeRT); root.add(cubeCam);
  var envMap = cubeRT.texture;

  // ---- the trophy: obsidian plinth, cobalt collar, faceted crystal flame, chrome reflecting the cubemap
  var trophy = new T.Group(); trophy.position.set(0, 0.5, -6.1); trophy.scale.setScalar(1.35); root.add(trophy);
  var chrome = mat(new T.MeshPhysicalMaterial({ color: 0xdfeef6, metalness: 1, roughness: 0.08, envMap: envMap, envMapIntensity: 1.25, clearcoat: 1, clearcoatRoughness: 0.05 }));
  var crystal = mat(new T.MeshPhysicalMaterial({ color: 0xcff4ff, metalness: 0.15, roughness: 0.02, envMap: envMap, envMapIntensity: 1.6, transmission: 0.55, transparent: true, opacity: 0.92, ior: 1.5, clearcoat: 1, flatShading: true }));
  var obsidian = mat(new T.MeshPhysicalMaterial({ color: OBS, metalness: 0.2, roughness: 0.3, envMap: envMap, envMapIntensity: 0.22, clearcoat: 0.6 }));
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


  // ---- the T-2 badge (simulated clock, labelled), hung at the door end of the nave
  var badge = ctx.card('T−2 · 48 hours to doors', 'Simulated preview clock. Private prototype, not a launch date.', { kicker: 'EEA AWARDS · PROTOTYPE', w: 1.9, h: 0.62 });
  badge.position.set(0, 3.1, 7.4); root.add(badge); if (ctx.phase) ctx.phase(badge, [1], { title: 'Arrive at T−2' });

  // ---- three stations on plinths down the nave; step numbers come from the workflow file (titles matched by name, fallback to the shipped order)
  function stepsFor(names, fb) { var r = []; WF.forEach(function (s, i) { var t = String(s.title || '').toLowerCase(); names.forEach(function (n) { if (t.indexOf(n) >= 0) r.push(i + 1); }); }); return r.length ? r : fb; }
  var ST = [
    { t: "Founder's Vision", d: 'Neutral station. A cleared portrait shows here only after approval. No synthetic voice.', k: 'STATION 01', steps: stepsFor(['founder'], [2]) },
    { t: 'Awards Landscape', d: "Egypt's Entrepreneur Awards, by ievents. Verified context only; categories per the current edition.", k: 'STATION 02', steps: stepsFor(['landscape'], [3]) },
    { t: 'Build a Brief', d: 'Try a fictional 30-second brief: owner, draft, approver, next step. Nothing is sent.', k: 'STATION 03', steps: stepsFor(['build a brief', 'workflow preview', 'human approval', 'next step'], [4, 5, 6, 7]) }
  ];
  var plateGeo = geo(new T.BoxGeometry(1.5, 0.06, 1.5)), edgeGeo = geo(new T.EdgesGeometry(plateGeo)), hitGeo = geo(new T.BoxGeometry(1.7, 2.6, 1.7));
  var trophyFoot = new T.Vector3(0, 0.05, -4.9);
  ST.forEach(function (s, i) {
    var p = SP[i], g = new T.Group(); g.position.set(p[0], 0.5, p[1]); root.add(g);
    var om = mat(new T.MeshPhysicalMaterial({ color: 0x0b1a26, emissive: ICE, emissiveIntensity: 0.28, roughness: 0.3, metalness: 0.3, envMap: envMap, envMapIntensity: 0.35 }));
    var plate = new T.Mesh(plateGeo, om); plate.position.y = 0.03; g.add(plate);
    var edgeM = mat(new T.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.6 })), edge = nopick(new T.LineSegments(edgeGeo, edgeM)); edge.position.y = 0.03; g.add(edge);
    var hit = new T.Mesh(hitGeo, basic(CYAN, 0)); hit.position.y = 1.3; g.add(hit);
    var card = ctx.card(s.t, s.d, { kicker: s.k, w: 1.35, h: 0.66 }); card.position.set(0, 1.9, 0); g.add(card);
    if (i === 0) { // Founder's Vision: only an approved file is ever shown (Mansy names it *.approved.png after clearance)
      new T.TextureLoader().load('vendor/env/media/eea-founder-portrait.approved.png', function (tx) { if (disposed) { tx.dispose(); return; } texs.push(tx);
        var asp = tx.image.width / tx.image.height, ph = 1.1, pw = ph * asp, layers = [];
        [0, 0.06].forEach(function (z, li) { var m = new T.Mesh(geo(new T.PlaneGeometry(pw, ph)), mat(new T.MeshBasicMaterial({ map: tx, transparent: true, opacity: li ? 0.35 : 1 }))); m.position.set(0, 1.0, -0.55 - z); g.add(m); layers.push(m); });
        var lab = ctx.card('2.5D portrait', 'Approved still, layered depth. Not volumetric, no voice.', { kicker: 'FOUNDER’S VISION', w: 1.0, h: 0.4 }); lab.position.set(0, 0.45, 0.85); g.add(lab);
        s.portrait = layers; }, undefined, function () {});
    }
    var line = nopick(new T.Line(geo(new T.BufferGeometry().setFromPoints([new T.Vector3(p[0], 0.03, p[1] - 0.9), trophyFoot])), mat(new T.LineBasicMaterial({ color: ICE, transparent: true, opacity: 0.35 })))); root.add(line);   // floor inlay toward the trophy
    if (ctx.phase) [plate, hit, card].forEach(function (o) { ctx.phase(o, s.steps, { title: s.t + ' · ' + (s.steps.length > 1 ? 'steps ' + s.steps.join(', ') : 'step ' + s.steps[0]) }); });
    stations.push({ g: g, om: om, edge: edgeM, line: line, card: card, s: s, st: '', shaft: stSh[i].items[0] });
  });

  ctx.group.userData.hzLabelAt = { x: 0, y: -0.4, z: 9.5 };
  ctx.group.userData.hzFrame = { R: 11, ly: 3, th: Math.PI / 2, ph: 1.2, pad: 1.1 };

  // ---- cubemap refresh: captured from the trophy's position with the trophy hidden, outside the main render pass
  var GLR = null, GLS = null, frame = 0, refreshed = 0, wp = new T.Vector3(), cp = new T.Vector3(), camL = new T.Vector3();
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
    frame++;
    var near = true; try { ctx.camera.getWorldPosition(cp); trophy.getWorldPosition(wp); near = cp.distanceTo(wp) < 30; camL.copy(cp); root.worldToLocal(camL); } catch (e7) {}
    var every = phone ? 30 : 6;
    if (near && (still ? refreshed < 2 : frame % every === 0)) refreshCube();
    sh.update(camL, t); stSh.forEach(function (x) { x.update(camL, t); });
    acc += dt;
    if (acc > 0.3) { acc = 0;
      stations.forEach(function (st) { var s = 'next'; st.s.steps.forEach(function (n) { var x = ctx.stepState(n) || 'next'; if (x === 'asking') s = 'asking'; else if (x === 'working' && s !== 'asking') s = 'working'; else if (x === 'stopped' && s !== 'asking') s = 'stopped'; else if (x === 'done' && s === 'next') s = 'done'; });
        st.st = s; });
    }
    stations.forEach(function (st) { var s = st.st || 'next', col = stateColor(s);
      st.om.emissive.setHex(col); st.om.emissiveIntensity += ((s === 'next' ? 0.28 : s === 'done' ? 0.7 : 1.6) - st.om.emissiveIntensity) * Math.min(1, dt * 4); st.edge.color.setHex(col); st.edge.opacity = s === 'next' ? 0.35 : 0.95; st.line.material.color.setHex(col); st.line.material.opacity = s === 'next' ? 0.25 : 0.7;
      var want = s === 'working' || s === 'asking' ? 0.55 : s === 'done' ? 0.1 : 0; if (s === 'working' && !still) want *= 0.8 + 0.2 * Math.sin(t * 2.2);
      var u = st.shaft.mm.uniforms; u.uOp.value += (want - u.uOp.value) * Math.min(1, dt * 2); st.shaft.pm.uniforms.uOp.value = u.uOp.value * 1.8; u.uC.value.setHex(s === 'asking' ? AMBER : 0xffc27a); st.shaft.pm.uniforms.uC.value.setHex(s === 'asking' ? AMBER : 0xdff3ff);
      st.card.lookAt(cp); });
    badge.lookAt(cp);
    if (!still) { flame.rotation.y += dt * 0.35; core.rotation.y -= dt * 0.8; halo.rotation.z += dt * 0.2;
      stations.forEach(function (st) { if (st.s.portrait) st.s.portrait[1].position.x = Math.sin(t * 0.6) * 0.03; }); }
  }
  function dispose() {
    if (disposed) return; disposed = true;
    texs.forEach(function (x) { try { x.dispose(); } catch (e11) {} }); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); });
    ctx.group.remove(root);
  }
  API.grade = { warm: -0.15, contrast: 1.16, sat: 0.95, grain: 0.05, vig: 1.15, bloom: 0.5 }; API.focusY = 3; API.update = update; API.dispose = dispose;
  /* Camera film (Banna, 29 Nov 2026): HamzaCine.film, one continuous take down the nave. Settings: camera.filmEnabled, camera.filmSpeed. The parallax mote layers of HamzaCine.depth are NOT used: no particles in this world. */
  (function () {
    var gone = false, d0 = API.dispose;
    var sv2 = function (id, def) { try { var m = ctx.env.settings, o = m && m.objects && m.objects.filter(function (x) { return x.id === id; })[0]; return o && o.value !== undefined ? o.value : def; } catch (e) { return def; } };
    API.dispose = function () { gone = true; if (d0) d0.call(API); };
    ctx.need(['cine/cine-rig.js']).then(function () {
      if (gone || !window.HamzaCine) return;
      if (sv2('camera.filmEnabled', true) !== false) API.film = window.HamzaCine.film(root, [
        { t: 0,  p: [0, 1.5, 13.5], l: [0, 2.2, -6], fov: 46 },
        { t: 5,  p: [0.6, 1.3, 6.2], l: [0, 1.8, -6], fov: 50, roll: 0.02, hap: 'tap' },
        { t: 9.5, p: [-1.2, 3.8, 0.5], l: [0, 3.4, -6], fov: 54, roll: -0.03 },
        { t: 13, p: [3.2, 1.2, -2.6], l: [0, 1.8, -6.2], fov: 40, roll: 0.02, hap: 'pinch' },
        { t: 17, p: [-3.6, 2.0, -1.2], l: [0, 1.8, -6.2], fov: 38, roll: 0 },
        { t: 22, p: [0, 2.6, 11], l: [0, 2, -5], fov: 46, ease: 'settle', hap: 'scene' }], { speed: Number(sv2('camera.filmSpeed', 1)) || 1 });
    }).catch(function (e) { console.warn('eea-awards-sphere cine rig not loaded: ' + e.message); });
  })();
  }
});
