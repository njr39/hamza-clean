/* CAMPAIGN OS, REBUILT 29 Nov 2026 (Banna): from a ring of glass gates around a pulsing octahedron into ARCHITECTURE, in the El Batron method (baked-light concrete, additive light shafts, one continuous camera take).
   The building: "the Approval Corridor", a long processional hall 7 m wide and 27 m deep. Eight thick concrete portal frames, one per gate (U19 to U26 from the SOP pp.28-35), stand across a floor inlay rail.
   Each frame holds a door pane that lights by state (ice-cyan working or done, amber needs a person, red stopped) and a shaft of light falls through the roof slot onto it. At the end, the archive vault wall (U26).
   One ice-cyan cue sits on the first gate not yet approved and pulls back when an approval goes stale (GSAP, CustomEase). Gates are read at run time from ctx.env.workflow; the cue is driven only by ctx.stepState,
   i.e. by named human checkpoints. Nothing here approves anything. Kit: vendor/lib/arch/arch-kit.js. GLSL: rail cue inlay, shafts. Post: stage composer via api.grade.
   No sphere, no core, no particles. Settings ids unchanged (campaign-os.settings.json). Not seen rendered by Banna beyond the software-renderer shots in workspace/BN_arch/shots. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), disposed = false, tl = null, cueTw = null, gs = null; ctx.group.add(root);
  var geos = [], mats = [];
  function own(x) { if (x.isMaterial) mats.push(x); else geos.push(x); return x; }
  function nopick(o) { o.userData.noPick = true; return o; }
  var S = (ctx.env && ctx.env.settings) || {};
  function sv(k, d) { var v = S[k]; return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function sv2(id, def) { try { var m = ctx.env.settings, o = m && m.objects && m.objects.filter(function (x) { return x.id === id; })[0]; return o && o.value !== undefined ? o.value : def; } catch (e) { return def; } }
  var CFG = { rail: sv('shader.rail', 1), cueSec: sv('shader.cueSpeed', 1.6), rough: sv('shader.floorRough', 0.3), rim: sv('shader.rimStrength', 1), bloom: sv('shader.bloom', 0.6), grain: sv('shader.grain', 0.02), film: sv('camera.filmSeconds', 14) };
  var CY = new T.Color(0x7fe9ff), CO = new T.Color(0x2f7bff), AMB = new T.Color(0xffb454), RED = new T.Color(0xff7d86), DIM = new T.Color(0x16283e);
  var WF = ctx.env.workflow || [], N = Math.max(1, Math.min(8, WF.length || 8)), H = 7.6, Z0 = 9, ZS = 3.0, Z1 = Z0 - ZS * (N - 1);
  var api = { dispose: function () {} };
  return ctx.need(['arch/arch-kit.js', 'gsap', 'CustomEase']).then(function () { if (disposed) return api; build(); return api; });

  function build() {
    /* LOOK (29 Nov 2026, 39: every world distinct): Campaign OS is a MORNING hall of record. Banded travertine portals, pale polished marble floor, dark bronze frames, cool white morning light and a pale haze (not a dark void). Not concrete. */
    var Arch = window.HamzaArch, A = Arch.create(T, { kinds: { concrete: 0xd6c9b0, steel: 0x4a3a2c, sand: 0xe2ddd2, glow: 0x2f6fb8 }, looks: { concrete: { look: 1, gloss: 0.5, sheen: 0xfff2dc, scale: 0.9 }, steel: { look: 5, gloss: 1.1, sheen: 0xffe3b8 }, sand: { look: 2, gloss: 1.0, sheen: 0xffffff, vein: 0x8d96a0, scale: 0.35 } }, key: [0.12, 0.9, 0.1], keyColor: 0xfff0d8, cool: 0xb9cde6, ambient: 0.82, rise: 0.4, warmMix: 0.25, fog: 0xc9d4de, far: 52, height: H, span: 9 });
    A.sky(root, own, { top: 0x4a86d0, horizon: 0xf6d9bd, ground: 0x8793a0, sun: 0xfff0d0, sunDir: [0.5, 0.35, -1], sunSize: 0.004, glow: 0.9 });
    var LEN = Z0 - Z1 + 10, ZC = (Z0 + Z1) / 2 - 0.5;
    A.slab('sand', 7.4, LEN, 0, 0, ZC); A.box('sand', 7.4, 0.6, LEN, 0, -0.31, ZC);
    // side walls: massive ribbed concrete, with a clerestory slot of light between the ribs and the roof beam
    [-1, 1].forEach(function (sx) {
      for (var wz = Z0 + 3; wz >= Z1 - 6; wz -= 1.8) A.box('concrete', 0.9, H, 1.2, sx * 3.9, H / 2, wz);
      A.box('concrete', 0.9, 1.0, LEN, sx * 3.9, H + 0.5, ZC); A.box('steel', 0.4, 0.2, LEN, sx * 3.0, H + 0.1, ZC);
    });
    // roof: cross beams every 3 m leave open slots; the centre line stays open as a long skylight
    for (var rz = Z0 + 3; rz >= Z1 - 6; rz -= 3) { A.box('concrete', 2.4, 0.5, 0.7, -2.4, H + 0.25, rz); A.box('concrete', 2.4, 0.5, 0.7, 2.4, H + 0.25, rz); }
    // rail inlay frame
    A.box('steel', 0.05, 0.03, Z0 - Z1 + 4, -0.5, 0.02, ZC + 0.5); A.box('steel', 0.05, 0.03, Z0 - Z1 + 4, 0.5, 0.02, ZC + 0.5);
    // eight portal frames, forced perspective: each a little narrower than the last. Door panes are separate (state colour), frames are baked.
    var P = [];
    for (var i = 0; i < N; i++) {
      var z = Z0 - ZS * i, ww = 3.2 - i * 0.12, hh = 4.6 - i * 0.1;
      A.box('concrete', 0.6, hh + 0.6, 0.9, -ww / 2 - 0.3, (hh + 0.6) / 2, z); A.box('concrete', 0.6, hh + 0.6, 0.9, ww / 2 + 0.3, (hh + 0.6) / 2, z); A.box('concrete', ww + 1.2, 0.7, 0.9, 0, hh + 0.35, z);
      A.box('steel', ww, 0.1, 0.5, 0, 0.05, z);   // threshold plate
      P.push({ z: z, w: ww, h: hh });
    }
    // archive vault: the end wall, stacked drawer fronts around a tall sealed door
    var ze = Z1 - 3.4;
    A.box('concrete', 7.4, H + 0.6, 1.0, 0, (H + 0.6) / 2, ze);
    for (var vr = 0; vr < 5; vr++) for (var vc = -3; vc <= 3; vc++) { if (Math.abs(vc) < 1) continue; A.box('steel', 0.8, 0.7, 0.1, vc * 0.95, 0.8 + vr * 0.95, ze + 0.55); }
    A.box('steel', 1.8, 3.8, 0.14, 0, 2.1, ze + 0.56); A.box('glow', 0.06, 3.4, 0.05, 0, 2.1, ze + 0.66);
    A.finish(root, own);

    // rail cue inlay (GLSL strip down the middle): UV.y = 0 at the near end, 1 at the vault
    var U = { uT: { value: 0 }, uCue: { value: 0 }, uRail: { value: CFG.rail } };
    var railLen = Z0 - Z1 + 2, railM = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uCue: U.uCue, uT: U.uT, uRail: U.uRail, uCo: { value: CO }, uCy: { value: CY } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vU; uniform float uCue, uT, uRail; uniform vec3 uCo, uCy;' +
        'void main(){ float u = vU.y, edge = smoothstep(0.5, 0.15, abs(vU.x - 0.5)); float d = u - uCue; float head = exp(-d * d * 900.0); float trail = step(u, uCue) * smoothstep(0.0, 0.9, u / max(uCue, 0.001)) * 0.6;' +
        ' float dash = 0.5 + 0.5 * sin(u * 220.0 - uT * 1.5); vec3 c = (uCo * (0.22 + 0.18 * dash) * (0.3 + trail) + uCy * head * 2.0) * edge * uRail; gl_FragColor = vec4(c, max(max(c.r, c.g), c.b)); }' }));
    var rail = nopick(new T.Mesh(own(new T.PlaneGeometry(0.8, railLen)), railM)); rail.rotation.x = -Math.PI / 2; rail.position.set(0, 0.035, (Z0 + 1 + Z1 - 1) / 2); root.add(rail);   // spans Z0+1 .. Z1-1

    // shafts: one long skylight beam plus one per gate, state driven
    var list = [];
    for (var k = 0; k < N; k++) list.push({ x: -0.85, y: H + 0.1, z: P[k].z + 0.57, w: 1.5, color: 0xdff3ff, op: 0, floor: 0.04 });
    var SHA = Arch.shafts(T, root, own, list, { dir: [0.12, -1, -0.08] });
    var mainSh = Arch.shafts(T, root, own, [{ x: 0.0, y: H + 0.1, z: ze + 2.4, w: 2.0, color: 0xfff2d6, op: 0.4 }], { dir: [0.12, -1, -0.08] });

    var stations = [], hitGeo = own(new T.BoxGeometry(1, 1, 0.8));
    for (var g0 = 0; g0 < N; g0++) (function (i) {
      var w = WF[i] || {}, p = P[i], g = new T.Group(); g.position.set(0, 0, p.z); root.add(g);
      var paneM = own(new T.MeshBasicMaterial({ color: 0x16283e, transparent: true, opacity: 0.04, depthWrite: false, fog: false, side: T.DoubleSide })), pane = new T.Mesh(own(new T.PlaneGeometry(p.w, p.h)), paneM); pane.position.set(0, p.h / 2, 0.05); g.add(pane);
      var barM = own(new T.MeshBasicMaterial({ color: 0x16283e, fog: false })), bar = nopick(new T.Mesh(own(new T.BoxGeometry(p.w, 0.09, 0.08)), barM)); bar.position.set(0, p.h - 0.04, 0.4); g.add(bar);
      var hit = new T.Mesh(hitGeo, own(new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))); hit.scale.set(p.w, p.h, 1); hit.position.set(0, p.h / 2, 0); g.add(hit);
      var card = ctx.card ? ctx.card(w.title || ('Gate ' + (i + 1)), w.detail || '', { kicker: 'CAMPAIGN OS', w: 1.6, h: 0.8 }) : null; if (card) { card.position.set(0, p.h + 1.25, 0.6); g.add(card); }
      if (ctx.phase) [pane, bar, hit].forEach(function (o) { ctx.phase(o, i + 1, { title: w.title || '', detail: w.detail || '' }); });
      stations.push({ pane: paneM, bar: barM, card: card, state: 'next', shaft: SHA.items[i] });
    })(g0);
    ctx.group.userData.hzLabelAt = { x: 0, y: -0.4, z: Z0 + 2.4 };
    ctx.group.userData.hzFrame = { R: 18, ly: 3, th: Math.PI / 2, ph: 1.2, pad: 1.1 };

    function stateColour(st) { return st === 'stopped' ? RED : (st === 'asking' ? AMB : CY); }   // amber only for waiting on 39, red only for stopped

    // GSAP cue: eases to the first gate not approved. A stale approval (an earlier gate leaving 'done') pulls it back.
    var cueObj = { u: 0 }, target = -1, cueEase = 'power2.inOut';
    gs = window.gsap;
    if (gs) { try { if (window.CustomEase) { gs.registerPlugin(window.CustomEase); window.CustomEase.create('cosGlide', 'M0,0 C0.22,0 0.12,1 1,1'); window.CustomEase.create('cosSettle', 'M0,0 C0.4,0 0.2,1.12 0.7,1.02 0.85,0.99 1,1 1,1'); cueEase = 'cosGlide'; } } catch (e) {} }
    function moveCue(idx) { var u = N > 1 ? idx / (N - 1) : 0; if (gs) { if (cueTw) cueTw.kill(); cueTw = gs.to(cueObj, { u: u, duration: CFG.cueSec, ease: cueEase }); } else cueObj.u = u; }
    function cueToUV(u) { var z = Z0 + (Z1 - Z0) * u; return (Z0 + 1 - z) / railLen; }

    // camera film: one continuous take down the corridor, scrubbed by the stage. Never resets the camera outside the film.
    var PP = { px: 0, py: 3.4, pz: Z0 + 9, lx: 0, ly: 2.2, lz: Z1, fov: 46, roll: 0 }, filmReady = false, V = function () { return new T.Vector3(); }, fw = V(), fl = V();
    function cl(x, a, b) { return Math.max(a, Math.min(b, x)); }
    function buildFilm() {
      var k = Math.max(6, CFG.film) / 14, glide = cueEase === 'cosGlide' ? 'cosGlide' : 'power3.inOut', settle = window.CustomEase ? 'cosSettle' : 'power2.out', zm = (Z0 + Z1) / 2;
      tl = gs.timeline({ paused: true });
      tl.to(PP, { duration: 3.2 * k, px: -0.8, py: 2.2, pz: Z0 + 5.5, lx: 0, ly: 2.2, lz: Z0 - 8, fov: 42, ease: glide }, 0)
        .to(PP, { duration: 4.2 * k, px: 0.5, py: 2.0, pz: zm + 6, lx: 0, ly: 2.2, lz: Z1, fov: 40, roll: 0.03, ease: glide }, 3.2 * k)
        .to(PP, { duration: 3.4 * k, px: 0, py: 2.4, pz: Z1 + 5.5, lx: 0, ly: 2.6, lz: ze, fov: 42, roll: 0, ease: glide }, 7.4 * k)
        .to(PP, { duration: 3.4 * k, px: 0, py: 4.4, pz: Z0 + 9.5, lx: 0, ly: 2.0, lz: zm, fov: 48, ease: settle }, 10.8 * k);
      filmReady = true;
      if (sv2('camera.filmEnabled', true) !== false) api.film = { duration: tl.duration(), at: filmAt };
    }
    var hapLast = -1;
    if (gs) buildFilm();
    function filmAt(t) {
      if (!filmReady) return { pos: root.localToWorld(fw.set(0, 3.4, Z0 + 9)), look: root.localToWorld(fl.set(0, 2.2, Z1)), fov: 46, roll: 0 };
      t = cl(t, 0, tl.duration()); tl.time(t);
      try { if (t < hapLast) hapLast = -1; var Hh = window.HamzaHaptics, d = tl.duration(), cuts = [0.23, 0.51, 0.76, 1]; if (Hh) cuts.forEach(function (c, i) { var ct = c * d; if (ct > hapLast && ct <= t) (i === 3 ? Hh.scene : Hh.tap).call(Hh); }); hapLast = t; } catch (e) {}
      return { pos: root.localToWorld(V().set(PP.px, PP.py, PP.pz)), look: root.localToWorld(V().set(PP.lx, PP.ly, PP.lz)), fov: PP.fov, roll: PP.roll };
    }

    var camL = new T.Vector3(), cp = new T.Vector3(), acc = 0, doneN = 0;
    api.focusY = 2.0; api.grade = { bloom: CFG.bloom, grain: CFG.grain };
    api.applySetting = function (id, v) {
      var n = parseFloat(v), m;
      if (id === 'shader.rail' && isFinite(n)) { CFG.rail = n; U.uRail.value = n; return true; }
      if (id === 'shader.cueSpeed' && isFinite(n)) { CFG.cueSec = Math.max(0.3, n); return true; }
      if (id === 'shader.floorRough' && isFinite(n)) { CFG.rough = cl(n, 0, 1); return true; }
      if (id === 'shader.rimStrength' && isFinite(n)) { CFG.rim = n; return true; }
      if (id === 'shader.bloom' && isFinite(n)) { api.grade.bloom = n; return true; }
      if (id === 'shader.grain' && isFinite(n)) { api.grade.grain = n; return true; }
      if ((m = /^gate([1-8])\.bar$/.exec(id)) && /^#[0-9a-f]{6}$/i.test(v) && stations[+m[1] - 1]) { stations[+m[1] - 1].custom = v; return true; }
      return false;
    };
    api.update = function (dt, t) {
      if (disposed) return;
      try { ctx.camera.getWorldPosition(cp); camL.copy(cp); root.worldToLocal(camL); } catch (e) {}
      SHA.update(camL, t); mainSh.update(camL, t); U.uT.value = t; U.uCue.value = cueToUV(cueObj.u);
      acc += dt; if (acc > 0.25) { acc = 0; doneN = 0; var first = N - 1, found = false;
        stations.forEach(function (s, i) { s.state = ctx.stepState(i + 1) || 'next'; if (s.state === 'done') doneN++; });
        for (var j = 0; j < N; j++) if (stations[j].state !== 'done') { first = j; found = true; break; }
        if (!found) first = N - 1;
        if (first !== target) { target = first; moveCue(first); } }
      var pos = cueObj.u * (N - 1);
      stations.forEach(function (s, i) {
        var on = s.state !== 'next', c = stateColour(s.state), near = Math.exp(-Math.pow(pos - i, 2) * 3);
        var col = on ? c : (s.custom ? new T.Color(s.custom) : DIM); if (!on && near > 0.2) col = new T.Color().copy(DIM).lerp(CY, near * 0.7);
        s.bar.color.copy(col);
        var po = (s.state === 'done' ? 0.05 : on ? 0.16 : 0.0 + near * 0.1) * CFG.rim; s.pane.opacity += (po - s.pane.opacity) * Math.min(1, dt * 4); s.pane.color.copy(on ? c : (near > 0.2 ? CY : DIM));
        var want = s.state === 'working' || s.state === 'asking' ? 0.55 : s.state === 'done' ? 0.1 : near * 0.3, uu = s.shaft.mm.uniforms;
        uu.uOp.value += (want - uu.uOp.value) * Math.min(1, dt * 2); s.shaft.pm.uniforms.uOp.value = uu.uOp.value * 1.8; uu.uC.value.setHex(s.state === 'asking' ? 0xffb454 : 0xfff2d6); s.shaft.pm.uniforms.uC.value.copy(uu.uC.value);
        if (s.card) s.card.lookAt(cp);
      });
    };
    api.dispose = function () { if (disposed) return; disposed = true; if (tl) tl.kill(); if (cueTw) cueTw.kill(); ctx.group.remove(root); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); };
  }
});
