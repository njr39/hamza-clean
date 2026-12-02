/* SHOW CLOCK, REBUILT 29 Nov 2026 (Banna): from a truss arc with haze cones into ARCHITECTURE, in the El Batron method (baked-light concrete and steel, additive light shafts, one continuous camera take).
   The building: "the Show Floor", a black-box event hall 13 m wide and 20 m long. Concrete walls with ribbed bays, a steel truss grid overhead with hanging fixtures, flight cases along both walls,
   a stage riser with a tall LED-wall slot at the far end. One aisle runs from the load-in door to the stage: the run of show. Six station desks stand along it (brief to debrief), read at run time
   from ctx.env.workflow, never hard-coded. One amber cue block travels the aisle inlay, station to station; dependencies light before it arrives.
   Subject is assumption A1 (05 Events model, HAMZA_20_Project_Models_QA_v0.1.txt lines 167-194). Safety sign-off, permits and site checks stay with people: nothing here approves anything.
   Kit: vendor/lib/arch/arch-kit.js (HamzaArch). GLSL: aisle cue-sweep inlay, additive shafts. GSAP: cue easing. Post: stage composer via API.grade. Settings ids unchanged (showclock.settings.json).
   No sphere, no core, no particles, no haze cones. Not seen rendered by Banna. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), disposed = false, tl = null, gs = null;
  ctx.group.add(root);
  var geos = [], mats = [];
  function own(x) { if (x.isMaterial) mats.push(x); else geos.push(x); return x; }
  function nopick(o) { o.userData.noPick = true; return o; }
  var S = (ctx.env && ctx.env.settings) || {};
  function sv(k, d) { var v = S[k]; return (typeof v === 'number' && isFinite(v)) ? v : d; }
  var CFG = { haze: sv('shader.haze', 0.55), cueSec: sv('shader.cueSpeed', 3.2), rough: sv('shader.floorRough', 0.35), rim: sv('shader.rimStrength', 1), bloom: sv('shader.bloom', 0.6), grain: sv('shader.grain', 0.02) };
  var CY = new T.Color(0x5ee1ff), ICE = new T.Color(0xb4ddff), AMB = new T.Color(0xffb454), RED = new T.Color(0xff7d86), DIM = new T.Color(0x1b2f40);
  var WF = ctx.env.workflow || [], N = Math.max(1, Math.min(6, WF.length || 6)), H = 7;
  var still = false; try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e0) {}
  var API = { dispose: function () {} };
  return ctx.need(['arch/arch-kit.js', 'gsap']).then(function () { if (disposed) return API; build(); return API; });

  function build() {
    /* LOOK (29 Nov 2026, 39: every world distinct): Show Clock is a MIDNIGHT black-box event hall. Matte black painted walls with scuffs, brushed steel truss, black rubber dance floor with a wet sheen, tungsten spots and blue LED wash. Not concrete. */
    var Arch = window.HamzaArch, A = Arch.create(T, { kinds: { concrete: 0x2b2e36, steel: 0x4b515c, sand: 0x0a0b0f, glow: 0x3f7fb0 }, looks: { concrete: { look: 3, gloss: 0.5, sheen: 0x5a82ff }, steel: { look: 5, gloss: 0.7, sheen: 0xffc890 }, sand: { look: 3, gloss: 2.2, sheen: 0x3a6cff, scale: 0.6 } }, key: [0.12, 0.9, 0.1], keyColor: 0xffc08a, cool: 0x16204d, ambient: 0.12, rise: 0.4, warmMix: 0.5, grain: 0.6, fog: 0x02030a, far: 26, height: H, span: 9 });
    A.sky(root, own, { top: 0x01020a, horizon: 0x0a1230, ground: 0x010103, sun: 0x9ab4ff, sunDir: [0, 0.5, 1], sunSize: 0.0008, glow: 0.2, stars: 1.4 });
    var Z0 = 7.5, Z1 = -7.5, ZS = (Z0 - Z1) / (N - 1);
    // floor: dark polished slab plus the solid under it
    A.slab('sand', 13, 20, 0, 0, -0.5); A.box('sand', 13, 0.6, 20, 0, -0.31, -0.5);
    // side walls: ribbed concrete bays, 3 m apart, open slots between them where light comes in
    [-1, 1].forEach(function (sx) {
      for (var wz = 8.5; wz >= -9.5; wz -= 2.0) { A.box('concrete', 0.7, H + 0.4, 1.3, sx * 6.6, (H + 0.4) / 2, wz); }
      A.box('concrete', 0.6, 0.9, 20, sx * 6.6, H + 0.2, -0.5);
      // flight cases along the wall: stacked road boxes with steel corners
      for (var cz = 7.2; cz > -8.5; cz -= 2.6) { var cw = 0.9 + ((cz * 7) % 3 + 3) % 3 * 0.12; A.box('steel', 0.95, 0.8, cw, sx * 5.7, 0.4, cz); A.box('concrete', 0.9, 0.06, cw - 0.06, sx * 5.7, 0.83, cz); if (Math.round(cz * 3) % 2 === 0) { A.box('steel', 0.9, 0.7, 0.9, sx * 5.7, 1.2, cz); } }
    });
    // far end: stage riser, a wide LED-wall slot (glow) flanked by concrete piers, steps in front
    A.box('concrete', 9, 0.9, 3.2, 0, 0.45, -8.4); A.box('steel', 9.2, 0.08, 3.4, 0, 0.92, -8.4);
    [-1, 1].forEach(function (sx) { A.box('concrete', 1.6, H, 1.0, sx * 4.2, H / 2, -10.2); });
    A.box('concrete', 8.8, 1.4, 1.0, 0, H - 0.7, -10.2); A.box('glow', 6.4, 4.4, 0.08, 0, 3.4, -10.15);
    [-2.1, 0, 2.1].forEach(function (mx) { A.box('steel', 0.07, 4.4, 0.12, mx, 3.4, -10.05); }); [1.2, 3.4, 5.6].forEach(function (my) { A.box('steel', 6.4, 0.06, 0.12, 0, my, -10.05); });
    for (var st = 0; st < 3; st++) A.box('concrete', 3.6 - st * 0.4, 0.3, 0.7, 0, 0.15 + st * 0.3, -6.6 + st * 0.2);   // three steps up to the riser
    // load-in door at the near end: a concrete lintel and two piers framing an opening
    [-1, 1].forEach(function (sx) { A.box('concrete', 1.4, H, 1.0, sx * 5.4, H / 2, 10.2); }); A.box('concrete', 9.4, 1.6, 1.0, 0, H - 0.8, 10.2);
    // overhead truss grid: four long chords, cross trusses every 2.5 m, hanging fixture cans
    [-4.4, -1.5, 1.5, 4.4].forEach(function (x) { A.box('steel', 0.14, 0.14, 20, x, H - 0.7, -0.5); A.box('steel', 0.14, 0.14, 20, x, H - 1.4, -0.5); });
    for (var tz = 9; tz >= -10; tz -= 2.5) { A.box('steel', 9.2, 0.12, 0.12, 0, H - 0.7, tz); A.box('steel', 9.2, 0.12, 0.12, 0, H - 1.4, tz);
      for (var dx = -4.4; dx < 4.4; dx += 1.1) { A.put('steel', new T.BoxGeometry(0.05, 0.95, 0.05), dx + 0.55, H - 1.05, tz, 0, 0, ((Math.round((dx + 4.4) / 1.1)) % 2) ? 0.62 : -0.62); } }
    [-4.4, -1.5, 1.5, 4.4].forEach(function (x) { for (var fz = 8; fz > -10; fz -= 2.5) { A.cyl('steel', 0.1, 0.13, 0.32, 10, x, H - 1.75, fz); A.box('steel', 0.03, 0.2, 0.03, x, H - 1.5, fz); } });
    // aisle inlay frame (steel rails either side of the cue strip)
    A.box('steel', 0.05, 0.03, 15.4, -0.42, 0.02, 0); A.box('steel', 0.05, 0.03, 15.4, 0.42, 0.02, 0);
    A.finish(root, own);

    // aisle cue-sweep inlay: GLSL strip along z, amber head with a tail, cyan idle line
    var U = { uT: { value: 0 }, uCue: { value: 0 } };
    var stripM = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uCue: U.uCue, uT: U.uT, uA: { value: AMB }, uC: { value: CY } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vU; uniform float uCue, uT; uniform vec3 uA, uC;' +
        'void main(){ float u = vU.y; float edge = smoothstep(0.5, 0.2, abs(vU.x - 0.5)); float d = abs(u - uCue); float head = exp(-d * d * 520.0); float tail = smoothstep(0.2, 0.0, uCue - u) * step(u, uCue) * 0.35;' +
        ' float dash = 0.5 + 0.5 * sin(u * 150.0 - uT * 0.6); vec3 c = uC * (0.16 + 0.1 * dash) * edge + uA * (head + tail) * edge * 1.7; gl_FragColor = vec4(c, max(max(c.r, c.g), c.b)); }' }));
    var strip = nopick(new T.Mesh(own(new T.PlaneGeometry(0.7, 15, 1, 1)), stripM)); strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.035, 0); root.add(strip);  
    // cue block: the amber token that rides the strip
    var cueM = own(new T.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.95, fog: false })), cue = nopick(new T.Mesh(own(new T.BoxGeometry(0.46, 0.05, 0.5)), cueM)); cue.position.set(0, 0.07, Z0); root.add(cue);

    // station desks along the aisle, alternating sides, plus a light shaft each
    var plateGeo = own(new T.BoxGeometry(1.7, 0.8, 0.9)), topGeo = own(new T.BoxGeometry(1.76, 0.06, 0.95)), barGeo = own(new T.BoxGeometry(1.5, 0.05, 0.03)), hitGeo = own(new T.BoxGeometry(2.0, 2.4, 1.6)), rackGeo = own(new T.BoxGeometry(0.5, 1.7, 0.5));
    var stations = [], shaftList = [];
    for (var i = 0; i < N; i++) { var sxn = (i % 2 === 0) ? -1 : 1; shaftList.push({ x: sxn * 2.6 - 0.85, y: H + 0.1, z: Z0 - i * ZS + 0.57, w: 1.1, color: 0x7fa8ff, op: 0, floor: 0.04 }); }
    var SHA = Arch.shafts(T, root, own, shaftList, { dir: [0.12, -1, -0.08] });
    var mainSh = Arch.shafts(T, root, own, [{ x: -0.8, y: H + 0.1, z: -9.4, w: 2.2, color: 0xffb36a, op: 0.5 }, { x: 0.9, y: H + 0.1, z: 3.6, w: 1.2, color: 0xff9a50, op: 0.32 }], { dir: [0.12, -1, -0.08] });
    for (var k = 0; k < N; k++) (function (i) {
      var w = WF[i] || {}, sx = (i % 2 === 0) ? -1 : 1, g = new T.Group(); g.position.set(sx * 2.6, 0, Z0 - i * ZS); root.add(g);
      var pm = own(new T.MeshStandardMaterial({ color: 0x050608, roughness: 0.95, metalness: 0.0 })), plate = new T.Mesh(plateGeo, pm); plate.userData.hzNoMat = true; plate.position.y = 0.4; g.add(plate);
      var top = new T.Mesh(topGeo, own(new T.MeshStandardMaterial({ color: 0x07090c, roughness: 0.3, metalness: 0.3 }))); top.userData.hzNoMat = true; top.position.y = 0.83; g.add(top);
      var barM = own(new T.MeshBasicMaterial({ color: 0x1b2f40, fog: false })), bar = nopick(new T.Mesh(barGeo, barM)); bar.position.set(0, 0.62, 0.46); g.add(bar);
      var rack = new T.Mesh(rackGeo, own(new T.MeshStandardMaterial({ color: 0x040507, roughness: 0.95, metalness: 0.0 }))); rack.userData.hzNoMat = true; rack.position.set(-sx * 1.55, 0.85, -0.1); g.add(rack);
      var hit = new T.Mesh(hitGeo, own(new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))); hit.position.y = 1.2; g.add(hit);
      var card = ctx.card ? ctx.card((i + 1) + '  ' + (w.title || ''), w.detail || '', { kicker: 'SHOW CLOCK', w: 1.5, h: 0.74 }) : null; if (card) { card.position.set(0, 2.0, 0); g.add(card); }
      if (ctx.phase) [plate, hit, bar].forEach(function (o) { ctx.phase(o, i + 1, { title: w.title || '', detail: w.detail || '' }); });
      stations.push({ g: g, pm: pm, bar: barM, state: 'next', card: card, shaft: SHA.items[i], z: Z0 - i * ZS, k: 0 });
    })(k);
    ctx.group.userData.hzLabelAt = { x: 0, y: -0.4, z: 10.8 };
    ctx.group.userData.hzFrame = { R: 12, ly: 3, th: Math.PI / 2, ph: 1.2, pad: 1.1 };

    function stateColour(s) { return s === 'blocked' ? RED : (s === 'asking' ? AMB : CY); }   // amber only for waiting on 39, red only for stopped
    // GSAP cue rig: eased travel down the aisle, station to station. The camera is never reset here.
    var cueObj = { u: 0 };
    gs = window.gsap;
    if (gs) { tl = gs.timeline({ repeat: -1, repeatDelay: 1.2 });
      for (var q = 0; q < N; q++) tl.to(cueObj, { u: N > 1 ? q / (N - 1) : 0, duration: q ? CFG.cueSec : 0.01, ease: 'power2.inOut' }, q ? '+=0.9' : 0); }
    var camL = new T.Vector3(), cp = new T.Vector3(), acc = 0;
    API.focusY = 1.2; API.grade = { bloom: CFG.bloom, grain: CFG.grain };
    API.applySetting = function (id, v) {
      var n = parseFloat(v), m;
      if (id === 'shader.haze' && isFinite(n)) { CFG.haze = n; return true; }
      if (id === 'shader.cueSpeed' && isFinite(n)) { CFG.cueSec = Math.max(0.5, n); return true; }
      if (id === 'shader.floorRough' && isFinite(n)) { CFG.rough = n; return true; }
      if (id === 'shader.rimStrength' && isFinite(n)) { CFG.rim = n; return true; }
      if (id === 'shader.bloom' && isFinite(n)) { this.grade.bloom = n; return true; }
      if (id === 'shader.grain' && isFinite(n)) { this.grade.grain = n; return true; }
      if ((m = /^station([1-6])\.bar$/.exec(id)) && /^#[0-9a-f]{6}$/i.test(v) && stations[+m[1] - 1]) { stations[+m[1] - 1].custom = v; return true; }
      return false;
    };
    API.update = function (dt, t) {
      if (disposed) return;
      U.uT.value = t; if (!gs) cueObj.u = (t / (CFG.cueSec * 1.3)) % 1;
      var u = cueObj.u; U.uCue.value = u;   // strip UV.y = 0 at the near end (z=Z0) and 1 at the stage, so it matches the cue block
      cue.position.z = Z0 + (Z1 - Z0) * u; cueM.opacity = 0.7 + (still ? 0.25 : 0.25 * Math.sin(t * 6));
      try { ctx.camera.getWorldPosition(cp); camL.copy(cp); root.worldToLocal(camL); } catch (e) {}
      SHA.update(camL, t); mainSh.update(camL, t);
      acc += dt; if (acc > 0.3) { acc = 0; stations.forEach(function (s, i) { s.state = ctx.stepState(i + 1) || 'next'; }); }
      stations.forEach(function (s, i) {
        var near = Math.exp(-Math.pow(u * (N - 1) - i, 2) * 3), on = s.state !== 'next', c = stateColour(s.state);
        var col = on ? c : (s.custom ? new T.Color(s.custom) : DIM);
        if (!on && near > 0.15) { col = new T.Color().copy(DIM).lerp(AMB, near * 0.8); }
        s.bar.color.copy(col); s.pm.emissive.copy(on ? c : (near > 0.15 ? AMB : DIM)); s.pm.emissiveIntensity += (((on ? 0.14 : near * 0.12)) * CFG.rim - s.pm.emissiveIntensity) * Math.min(1, dt * 4);
        var want = (on ? 0.55 : near * 0.5) * (CFG.haze / 0.55), uu = s.shaft.mm.uniforms; uu.uOp.value += (want - uu.uOp.value) * Math.min(1, dt * 2); s.shaft.pm.uniforms.uOp.value = uu.uOp.value * 1.8;
        var sc = on ? c : AMB; uu.uC.value.copy(on ? sc : new T.Color(0x7fa8ff)); s.shaft.pm.uniforms.uC.value.copy(uu.uC.value);
        if (s.card) s.card.lookAt(cp);
      });
    };
    API.dispose = function () { if (disposed) return; disposed = true; if (tl) tl.kill(); ctx.group.remove(root); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); };

    /* Camera film (Banna, 29 Nov 2026): HamzaCine.film, one continuous take down the aisle. Parallax mote layers of HamzaCine.depth are NOT used: no particles. Settings: camera.filmEnabled, camera.filmSpeed. */
    var gone = false, d0 = API.dispose; API.dispose = function () { gone = true; d0.call(API); };
    var sv2 = function (id, def) { try { var m = ctx.env.settings, o = m && m.objects && m.objects.filter(function (x) { return x.id === id; })[0]; return o && o.value !== undefined ? o.value : def; } catch (e) { return def; } };
    ctx.need(['cine/cine-rig.js']).then(function () {
      if (gone || !window.HamzaCine) return;
      if (sv2('camera.filmEnabled', true) !== false) API.film = window.HamzaCine.film(root, [
        { t: 0, p: [0, 3.0, 13.5], l: [0, 1.6, 0], fov: 46 },
        { t: 5, p: [-0.4, 1.7, 9.6], l: [0, 1.5, 3], fov: 40, hap: 'tap' },
        { t: 10, p: [0.9, 1.9, 3.4], l: [-1, 1.2, -2], fov: 36, hap: 'tap' },
        { t: 15, p: [-0.6, 2.1, -0.8], l: [1, 1.3, -6], fov: 36, hap: 'tap' },
        { t: 20, p: [0, 2.8, -2.6], l: [0, 3.0, -10], fov: 40, hap: 'tap' },
        { t: 26, p: [0, 4.2, 12.5], l: [0, 1.5, -1], fov: 48, ease: 'settle', hap: 'scene' }], { speed: Number(sv2('camera.filmSpeed', 1)) || 1 });
    }).catch(function (e) { console.warn('showclock cine rig not loaded: ' + e.message); });
  }
});
