/* wonderlab. Built by Banna on 21 Nov 2026 under MASTER_SPATIAL_CONTRACT as its own world: own id, own radial slot, spring tether to Core (assigned by 16-world.js).
   Source: wonderlab-learn-magic (README, roadmap.md, src/routes/home.tsx, worlds.tsx). Its pastel sky colours are recoloured to obsidian, cobalt and ice-cyan.
   Locked defaults: obsidian, cobalt 0x2f7bff, ice-cyan 0x7fe9ff / 0x8ce6ff, physical materials, real lights; the stage supplies bloom, grain and tone mapping. Reduced motion freezes every loop. */
HAMZA_ENV(function (ctx) {
  var disposed = false;
  var T = ctx.THREE, root = new T.Group(), kill = [], tick = [], clock = 0;
  ctx.group.add(root);
  var CYAN = 0x7fe9ff, ICE = 0x8ce6ff, COBALT = 0x2f7bff, OBS = 0x0b1620, SLATE = 0x142632;
  var still = false; try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e0) {}
  function own(x) { kill.push(x); return x; }
  function geo(g) { return own(g); }
  function metal(c, r, m) { return own(new T.MeshPhysicalMaterial({ color: c, metalness: m == null ? .85 : m, roughness: r == null ? .32 : r, clearcoat: .6, clearcoatRoughness: .25, envMapIntensity: 1.1 })); }
  function glassM(c, op) { return own(new T.MeshPhysicalMaterial({ color: c || 0xcfefff, metalness: 0, roughness: .06, transmission: .9, ior: 1.42, transparent: true, opacity: op == null ? .55 : op, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.3, depthWrite: false })); }
  function glowM(c, o) { return own(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o == null ? .9 : o, blending: T.AdditiveBlending, depthWrite: false })); }
  function emis(c, k) { return own(new T.MeshStandardMaterial({ color: OBS, emissive: c, emissiveIntensity: k == null ? 1.6 : k, roughness: .4, metalness: .2 })); }
  function mesh(g, m, x, y, z) { var o = new T.Mesh(geo(g), m); o.position.set(x || 0, y || 0, z || 0); root.add(o); return o; }
  function lineLoop(pts, c, o) { var g = geo(new T.BufferGeometry().setFromPoints(pts)); var l = new T.LineLoop(g, own(new T.LineBasicMaterial({ color: c, transparent: true, opacity: o == null ? .6 : o, blending: T.AdditiveBlending, depthWrite: false }))); root.add(l); return l; }
  function ringPts(r, n, y) { var p = []; for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; p.push(new T.Vector3(Math.cos(a) * r, y || 0, Math.sin(a) * r)); } return p; }
  function lights() {
    root.add(new T.HemisphereLight(0xdff2ff, 0x142632, 1.1));
    var k = new T.DirectionalLight(0xffffff, 1.2); k.position.set(3, 6, 4); root.add(k);
    var p = new T.PointLight(CYAN, 1.6, 12); p.position.set(0, 2.2, 0); root.add(p);
    var p2 = new T.PointLight(COBALT, 1.2, 12); p2.position.set(-3, -.5, -3); root.add(p2);
  }
  // obsidian floor disc, cobalt grid, ice rim
  function floor(R, y) {
    var d = mesh(new T.CylinderGeometry(R, R + .25, .14, 96), metal(OBS, .28, .6), 0, y - .08, 0);
    var g = new T.GridHelper(R * 2, 24, COBALT, COBALT); g.material.transparent = true; g.material.opacity = .22; g.position.y = y; root.add(g); own(g.geometry); own(g.material);
    var r = mesh(new T.RingGeometry(R - .06, R, 128), glowM(ICE, .7), 0, y + .005, 0); r.rotation.x = -Math.PI / 2; return d;
  }
  function dust(n, R, H, c) {
    var a = new Float32Array(n * 3); for (var i = 0; i < n; i++) { var r = Math.sqrt(Math.random()) * R, t = Math.random() * 6.283; a[i * 3] = Math.cos(t) * r; a[i * 3 + 1] = Math.random() * H - 1.5; a[i * 3 + 2] = Math.sin(t) * r; }
    var g = geo(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(a, 3));
    var p = new T.Points(g, own(new T.PointsMaterial({ color: c || ICE, size: .035, transparent: true, opacity: .6, blending: T.AdditiveBlending, depthWrite: false }))); root.add(p);
    tick.push(function (dt) { p.rotation.y += dt * .02; }); return p;
  }
  // workflow stations: frosted cards on a ring, live from ctx.stepState
  var COL = { done: '#7fe9ff', working: '#7fe9ff', asking: '#ffb454', stopped: '#ff7d86', next: '#b4ddff' };
  var WORD = { done: 'DONE', working: 'WORKING', asking: 'NEEDS TAREK', stopped: 'STOPPED', next: 'NEXT' };
  function stations(steps, R, y) {
    var st = steps.map(function (s, i) {
      var a = i / steps.length * Math.PI * 2 - Math.PI / 2, n = i + 1, state = ctx.stepState(n);
      var card = ctx.card(s.title, s.detail || s.agent || '', { kicker: n + '  ' + WORD[state], kickColor: COL[state], w: 1.7, h: 1.0 });
      card.position.set(Math.cos(a) * R, y + (i % 2) * .3, Math.sin(a) * R); root.add(card);
      var dot = mesh(new T.SphereGeometry(.08, 16, 12), glowM(0x7fe9ff, .95), card.position.x * .96, -1.45, card.position.z * .96);
      if (ctx.phase) [card, dot].forEach(function (o) { ctx.phase(o, [n], { title: s.title }); });   // v2.0 tapping a station opens its step
      return { card: card, dot: dot, state: state, s: s, n: n };
    });
    var poll = 0;
    tick.push(function (dt, t) {
      poll += dt;
      st.forEach(function (x) {
        x.card.lookAt(ctx.camera.position);
        if (x.state === 'working' || x.state === 'asking') x.dot.scale.setScalar(1 + .45 * Math.abs(Math.sin(t * 3)));
      });
      if (poll > 1) { poll = 0; st.forEach(function (x) { var ns = ctx.stepState(x.n); if (ns !== x.state) { x.state = ns; try { x.card.userData.repaint(x.s.title, x.s.detail || x.s.agent || '', { kicker: x.n + '  ' + WORD[ns], kickColor: COL[ns], w: 1.7, h: 1.0 }); } catch (e1) {} x.dot.material.color.set(COL[ns]); x.dot.scale.setScalar(1); } }); }
    });
    kill.push({ dispose: function () { st.forEach(function (x) { try { x.card.geometry.dispose(); x.card.material.map.dispose(); x.card.material.dispose(); } catch (e2) {} }); } });
    return st;
  }
  function label(text, sub, x, y, z, w) {
    var c = ctx.card(text, sub || '', { kicker: '', w: w || 1.3, h: .5 }); c.position.set(x, y, z); root.add(c);
    tick.push(function () { c.lookAt(ctx.camera.position); });
    kill.push({ dispose: function () { try { c.geometry.dispose(); c.material.map.dispose(); c.material.dispose(); } catch (e3) {} } }); return c;
  }
  // ---- Wonderlab: a child learning world. A Wonder orb (Tito's voice, opt-in) with three worlds around it and a guardian-gated Parent Space.
  var STEPS = [
    { title: 'Arrive and see it', detail: 'A visual welcome, no form and no text wall. Touch anything to begin.', agent: 'Wasla' },
    { title: 'Pick a world', detail: 'The Lab, the Library or the Math Planet. Every tap gives a reward.', agent: 'Wasla' },
    { title: 'Tap to discover', detail: 'Ocean, space and jungle things answer with a fact and a sparkle.', agent: 'Banna' },
    { title: 'Tito, by voice', detail: 'Voice is opt-in. Sound and haptics have a guardian switch.', agent: 'Banna' },
    { title: 'Parent Space', detail: 'Behind the guardian gate. Real guardian sign-in is still open.', agent: 'Banna' },
    { title: 'Audit the build', detail: 'Grandy audits. Published voice and every-button audit are not done.', agent: 'Grandy' }
  ];
  lights(); floor(4.2, -1.6); dust(150, 4, 5.4, CYAN);
  // the Wonder orb
  var orbCore = mesh(new T.IcosahedronGeometry(.4, 3), emis(CYAN, 2.4), 0, .1, 0);
  var orbShell = mesh(new T.SphereGeometry(.82, 64, 48), glassM(0xcfefff, .5), 0, .1, 0);
  var halo = mesh(new T.TorusGeometry(1.12, .014, 8, 128), glowM(ICE, .55), 0, .1, 0); halo.rotation.x = Math.PI / 2;
  mesh(new T.CylinderGeometry(.55, .75, .2, 40), metal(SLATE, .3, .7), 0, -1.45, 0);
  tick.push(function (dt, t) { orbCore.rotation.y += dt * .5; orbCore.scale.setScalar(1 + .07 * Math.sin(t * 1.6)); halo.scale.setScalar(1 + .04 * Math.sin(t * 1.6 + 1)); });
  // three worlds, each a floating object on a slot
  var worlds = [];
  function slot(i) { var a = i / 3 * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * 2.3, Math.sin(a) * 2.3]; }
  // the Lab: a glass flask with a glowing liquid
  var lab = new T.Group(); root.add(lab); var s0 = slot(0); lab.position.set(s0[0], -.2, s0[1]);
  function add(grp, g, m, x, y, z) { var o = new T.Mesh(geo(g), m); o.position.set(x || 0, y || 0, z || 0); grp.add(o); return o; }
  add(lab, new T.SphereGeometry(.42, 40, 28), glassM(0xcfefff, .5), 0, 0, 0);
  add(lab, new T.CylinderGeometry(.12, .12, .5, 24, 1, true), glassM(0xcfefff, .5), 0, .5, 0);
  add(lab, new T.SphereGeometry(.3, 32, 20), glowM(CYAN, .45), 0, -.1, 0);
  var bub = []; for (var b = 0; b < 4; b++) bub.push(add(lab, new T.SphereGeometry(.04, 10, 8), glowM(ICE, .9), 0, 0, 0));
  tick.push(function (dt, t) { bub.forEach(function (o, i) { var u = (t * .3 + i / 4) % 1; o.position.set(Math.sin(t + i * 2) * .1, -.1 + u * .9, Math.cos(t * 1.1 + i) * .1); o.material.opacity = 1 - u; }); });
  // the Library: three leaning book slabs
  var lib = new T.Group(); root.add(lib); var s1 = slot(1); lib.position.set(s1[0], -.35, s1[1]);
  [[-.28, .0, .12], [0, .03, 0], [.28, -.02, -.12]].forEach(function (b, i) { var bk = add(lib, new T.BoxGeometry(.24, .75 - i * .08, .5), metal(i == 1 ? 0x1c3a5a : SLATE, .35, .6), b[0], .2, 0); bk.rotation.z = b[2]; add(lib, new T.BoxGeometry(.02, .6 - i * .08, .46), glowM(ICE, .6), b[0] + .13 * Math.cos(b[2]), .2, 0).rotation.z = b[2]; });
  // the Math Planet: a ringed sphere with orbiting solids
  var mp = new T.Group(); root.add(mp); var s2 = slot(2); mp.position.set(s2[0], -.1, s2[1]);
  add(mp, new T.SphereGeometry(.42, 48, 32), metal(0x1c3a5a, .28, .75), 0, 0, 0);
  var mr = add(mp, new T.TorusGeometry(.7, .02, 8, 96), glowM(ICE, .75), 0, 0, 0); mr.rotation.x = 1.2;
  var sol = [new T.TetrahedronGeometry(.1), new T.BoxGeometry(.14, .14, .14), new T.OctahedronGeometry(.11)].map(function (g, i) { return add(mp, g, emis(i == 1 ? ICE : CYAN, 1.8), 0, 0, 0); });
  tick.push(function (dt, t) { sol.forEach(function (o, i) { var a = t * .9 + i * 2.094; o.position.set(Math.cos(a) * .7, Math.sin(a) * .7 * Math.sin(1.2) , Math.sin(a) * .7 * Math.cos(1.2)); o.rotation.x += dt; o.rotation.y += dt * 1.3; }); mp.rotation.y += dt * .3; });
  [lab, lib, mp].forEach(function (g, i) { worlds.push({ g: g, y: g.position.y }); });
  var wn = ['The Lab', 'The Library', 'The Math Planet'];
  worlds.forEach(function (w, i) { label(wn[i], ['experiments', 'letters and stories', 'numbers and puzzles'][i], w.g.position.x, 1.0, w.g.position.z, 1.35); });
  tick.push(function (dt, t) { worlds.forEach(function (w, i) { w.g.position.y = w.y + Math.sin(t * .9 + i * 2) * .07; }); });
  // reward stars: a small burst that replays
  var stars = []; for (var q = 0; q < 14; q++) stars.push(mesh(new T.OctahedronGeometry(.05), glowM(q % 3 ? ICE : CYAN, 1), 0, 0, 0));
  tick.push(function (dt, t) { stars.forEach(function (o, i) { var u = (t * .22 + i / 14) % 1, a = i * 2.4, r = .9 + u * 1.5; o.position.set(Math.cos(a) * r, .1 + Math.sin(i) * .4 + u * .8, Math.sin(a) * r); o.scale.setScalar(1 - u); o.rotation.y += dt * 3; }); });
  // Parent Space: a guardian gate arch, dim cobalt, with a lock block
  var gate = new T.Group(); root.add(gate); gate.position.set(0, -.5, -3.55);
  add(gate, new T.BoxGeometry(.14, 1.9, .14), metal(0x182a38, .3, .8), -.65, .45, 0); add(gate, new T.BoxGeometry(.14, 1.9, .14), metal(0x182a38, .3, .8), .65, .45, 0);
  var arch = add(gate, new T.TorusGeometry(.65, .07, 12, 48, Math.PI), metal(0x182a38, .3, .8), 0, 1.4, 0);
  add(gate, new T.PlaneGeometry(1.2, 1.9), glowM(COBALT, .12), 0, .45, 0);
  add(gate, new T.BoxGeometry(.3, .24, .1), emis(COBALT, 1.4), 0, .35, .05); add(gate, new T.TorusGeometry(.09, .02, 8, 24, Math.PI), glowM(ICE, .9), 0, .5, .05);
  label('Parent Space', 'guardian gate', 0, 2.1, -3.55, 1.3);
  stations(STEPS, 3.7, .55);
  return {
    update: function (dt, t) { if (disposed) return; var d = still ? 0 : Math.min(dt, .05); clock += d; for (var i = 0; i < tick.length; i++) tick[i](d, still ? 0 : clock); },
    dispose: function () { disposed = true; ctx.group.remove(root); kill.forEach(function (k) { try { k.dispose(); } catch (e4) {} }); }
  };
});
