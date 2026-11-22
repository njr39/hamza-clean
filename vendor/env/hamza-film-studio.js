/* hamza-film-studio. Built by Banna on 21 Nov 2026 under MASTER_SPATIAL_CONTRACT as its own world: own id, own radial slot, spring tether to Core (assigned by 16-world.js).
   Source: HAMZA Film Studio v6 (knowledge/library/enviroments-live-references/HAMZA-Film-Studio-v6, README + dist/studio/scarlet.mjs). Its red Scarlet grade is recoloured to ice-cyan.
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
  // ---- HAMZA Film Studio: a soundstage with a 35mm camera, the HAMZA sphere, a truss of lights, a capture frame and a ring of take frames
  var STEPS = [
    { title: 'Choose the capture frame', detail: 'Pick the frame before each take, then open the camera or try with touch.', agent: 'Wasla' },
    { title: 'Pick the asset', detail: '35mm camera, HAMZA sphere, pavilion, stage rig or product showcase.', agent: 'Mansy' },
    { title: 'Grab and open it', detail: 'Pinch a part, hold an open palm to separate, reassemble on demand.', agent: 'Banna' },
    { title: 'Light and grade', detail: 'Six optical presets, four rigs and the film grade, in our ice palette.', agent: 'Haraka' },
    { title: 'Record the pitch', detail: 'Record, stop, download the MP4. Runs in the reference app, not here.', agent: 'Musa' },
    { title: 'Review the take', detail: 'Grandy audits the take. Only Tarek approves it.', agent: 'Grandy' }
  ];
  lights(); floor(4.3, -1.6); dust(120, 4, 5.2);
  // the HAMZA sphere on a plinth
  mesh(new T.CylinderGeometry(.7, .85, .25, 48), metal(SLATE, .3, .7), 0, -1.45, 0);
  var core = mesh(new T.SphereGeometry(.42, 48, 32), emis(CYAN, 2.2), 0, -.2, 0);
  var shell = mesh(new T.SphereGeometry(.85, 64, 48), glassM(0xcfefff, .5), 0, -.2, 0);
  var gz = [0, 1, 2].map(function (i) { var r = mesh(new T.TorusGeometry(1.05 + i * .13, .012, 8, 96), glowM(i == 1 ? CYAN : ICE, .7), 0, -.2, 0); r.rotation.set(i * 1.05, i * .6, 0); return r; });
  tick.push(function (dt, t) { core.scale.setScalar(1 + .06 * Math.sin(t * 2)); gz.forEach(function (r, i) { r.rotation.y += dt * (.25 + i * .12); r.rotation.x += dt * .1; }); });
  // 35mm camera on a tripod, aimed at the sphere
  var cam = new T.Group(); root.add(cam); cam.position.set(-2.5, -.35, 1.7); cam.lookAt(0, -.2, 0);
  function cm(g, m, x, y, z) { var o = new T.Mesh(geo(g), m); o.position.set(x, y, z); cam.add(o); return o; }
  cm(new T.BoxGeometry(.6, .42, .8), metal(0x182a38, .35, .8), 0, 0, 0);
  var lens = cm(new T.CylinderGeometry(.19, .23, .5, 32), metal(0x0b1620, .25, .9), 0, 0, .62); lens.rotation.x = Math.PI / 2;
  var gl = cm(new T.CircleGeometry(.17, 32), glassM(0x7fe9ff, .7), 0, 0, .88);
  [-.2, .2].forEach(function (x, i) { var m = cm(new T.CylinderGeometry(.24, .24, .12, 32), metal(0x182a38, .4, .8), 0, .34, -.12 + i * .02); m.rotation.z = Math.PI / 2; m.position.x = x * 0 ; m.position.z = -.15 + x * 1.1; });
  var rec = cm(new T.SphereGeometry(.035, 12, 8), glowM(CYAN, 1), .22, .24, .41);
  tick.push(function (dt, t) { rec.material.opacity = .35 + .65 * (Math.sin(t * 4) > 0 ? 1 : 0); });
  for (var li = 0; li < 3; li++) { var leg = mesh(new T.CylinderGeometry(.015, .03, 1.2, 8), metal(0x0b1620, .4, .8), cam.position.x + Math.cos(li * 2.094) * .38, -1.0, cam.position.z + Math.sin(li * 2.094) * .38); leg.rotation.z = Math.cos(li * 2.094) * .18; leg.rotation.x = -Math.sin(li * 2.094) * .18; }
  // truss ring with eight spot heads and light cones
  var truss = mesh(new T.TorusGeometry(3.2, .035, 10, 128), metal(0x182a38, .3, .85), 0, 2.6, 0); truss.rotation.x = Math.PI / 2;
  var cones = [];
  for (var s = 0; s < 8; s++) {
    var a = s / 8 * Math.PI * 2, hx = Math.cos(a) * 3.2, hz = Math.sin(a) * 3.2;
    var head = mesh(new T.CylinderGeometry(.09, .15, .3, 16), metal(0x0b1620, .3, .8), hx, 2.5, hz); head.lookAt(0, -.2, 0); head.rotateX(Math.PI / 2);
    var hp = new T.Vector3(hx, 2.4, hz), tp = new T.Vector3(0, -.8, 0), dir = hp.clone().sub(tp), L = dir.length();
    var cone = mesh(new T.ConeGeometry(.55, L, 24, 1, true), glowM(s % 2 ? ICE : CYAN, .05), 0, 0, 0);
    cone.position.copy(hp.clone().add(tp).multiplyScalar(.5)); cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()); cones.push(cone);
  }
  tick.push(function (dt, t) { cones.forEach(function (c, i) { c.material.opacity = .035 + .025 * Math.sin(t * 1.3 + i); }); });
  // 16:9 capture frame with corner brackets, floating before the sphere
  var fr = new T.Group(); root.add(fr); fr.position.set(0, .1, 0);
  var W = 2.4, H = 1.35, tk = .018;
  [[0, H / 2, W, tk], [0, -H / 2, W, tk], [-W / 2, 0, tk, H], [W / 2, 0, tk, H]].forEach(function (b) { var m = new T.Mesh(geo(new T.BoxGeometry(b[2], b[3], .01)), glowM(ICE, .35)); m.position.set(b[0], b[1], 0); fr.add(m); });
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (c) { var h = new T.Mesh(geo(new T.BoxGeometry(.32, .045, .02)), glowM(CYAN, .95)), v = new T.Mesh(geo(new T.BoxGeometry(.045, .32, .02)), glowM(CYAN, .95)); h.position.set(c[0] * (W / 2 - .16), c[1] * H / 2, 0); v.position.set(c[0] * W / 2, c[1] * (H / 2 - .16), 0); fr.add(h); fr.add(v); });
  tick.push(function () { fr.lookAt(ctx.camera.position); });
  // the take loop: a ring of film frames turning around the floor
  var N = 28, frames = [];
  for (var f = 0; f < N; f++) { var fa = f / N * Math.PI * 2, p = mesh(new T.PlaneGeometry(.32, .22), own(new T.MeshStandardMaterial({ color: OBS, emissive: f % 7 === 0 ? CYAN : COBALT, emissiveIntensity: f % 7 === 0 ? 1.6 : .45, roughness: .4, side: T.DoubleSide })), Math.cos(fa) * 2.7, -1.2, Math.sin(fa) * 2.7); p.rotation.y = -fa + Math.PI / 2; frames.push(p); }
  var strip = new T.Group(); frames.forEach(function (p) { root.remove(p); strip.add(p); }); root.add(strip);
  tick.push(function (dt) { strip.rotation.y += dt * .12; });
  label('HAMZA Film Studio', 'soundstage, simulated', 0, 3.3, 0, 1.9);
  stations(STEPS, 3.75, .55);
  return {
    update: function (dt, t) { if (disposed) return; var d = still ? 0 : Math.min(dt, .05); clock += d; for (var i = 0; i < tick.length; i++) tick[i](d, still ? 0 : clock); },
    dispose: function () { disposed = true; ctx.group.remove(root); kill.forEach(function (k) { try { k.dispose(); } catch (e4) {} }); }
  };
});
