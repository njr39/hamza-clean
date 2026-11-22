/* young-and-human. Built by Banna on 21 Nov 2026 under MASTER_SPATIAL_CONTRACT as its own world: own id, own radial slot, spring tether to Core (assigned by 16-world.js).
   Source: Young and Human (docs/knowledge/yah/YAH.md pitch deck, EXPERIENCE_ARCHITECTURE.md). Brand artwork is absent from the source, so none is used.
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
  // ---- Young and Human: a Gen-Z "multi-tainment" creative block party. Five verticals around a Talent OS seal, on a city block.
  var STEPS = [
    { title: 'Enter the block party', detail: 'A seal and a short entrance. By youth, for youth.', agent: 'Wasla' },
    { title: 'Choose a vertical', detail: 'Music, fashion, gaming, creating or edu-tainment.', agent: 'Fakir' },
    { title: 'Co-create', detail: 'Audiences are collaborators, not spectators.', agent: 'Katib' },
    { title: 'Talent OS', detail: 'The assessment and the People view, kept private. Original artwork slots are empty.', agent: 'Banna' },
    { title: 'Cairo Design Week', detail: 'The festival programme the deck positions it for.', agent: 'Rasma' },
    { title: 'Review', detail: 'Grandy audits. Only Tarek approves.', agent: 'Grandy' }
  ];
  lights(); floor(4.3, -1.6); dust(130, 4.2, 5.4, ICE);
  // the city block: low towers on the outer rim
  var bl = []; for (var c = 0; c < 36; c++) { var a = c / 36 * Math.PI * 2, h = .25 + (Math.sin(c * 12.9898) * 43758.5453 % 1 + 1) % 1 * .8; var bx = mesh(new T.BoxGeometry(.2, h, .2), metal(c % 5 === 0 ? 0x1c3a5a : SLATE, .35, .6), Math.cos(a) * 4.0, -1.55 + h / 2, Math.sin(a) * 4.0); bx.rotation.y = -a; if (c % 4 === 0) mesh(new T.BoxGeometry(.205, .02, .205), glowM(CYAN, .8), bx.position.x, bx.position.y + h / 2, bx.position.z).rotation.y = -a; }
  // the Talent OS seal at the centre
  var seal = mesh(new T.CylinderGeometry(.6, .6, .12, 64), metal(SLATE, .25, .85), 0, -1.35, 0);
  var sr = mesh(new T.TorusGeometry(.5, .03, 12, 64), glowM(CYAN, .9), 0, -1.27, 0); sr.rotation.x = Math.PI / 2;
  var kn = mesh(new T.TorusKnotGeometry(.3, .07, 128, 16, 2, 3), emis(CYAN, 2), 0, -.4, 0);
  mesh(new T.SphereGeometry(.62, 48, 32), glassM(0xcfefff, .4), 0, -.4, 0);
  tick.push(function (dt) { kn.rotation.y += dt * .5; kn.rotation.x += dt * .2; });
  var VN = ['Musictainment', 'Fashiontainment', 'Gametainment', 'Creatainment', 'Edutainment'];
  var vp = []; for (var i = 0; i < 5; i++) { var g = new T.Group(); var va = i / 5 * Math.PI * 2 - Math.PI / 2; g.position.set(Math.cos(va) * 2.5, -1.45, Math.sin(va) * 2.5); root.add(g); vp.push(g);
    var pad = new T.Mesh(geo(new T.CylinderGeometry(.55, .6, .08, 40)), metal(SLATE, .3, .75)); g.add(pad);
    var pr = new T.Mesh(geo(new T.TorusGeometry(.58, .012, 8, 64)), glowM(ICE, .7)); pr.rotation.x = Math.PI / 2; pr.position.y = .05; g.add(pr);
    var tg = new T.Line(geo(new T.BufferGeometry().setFromPoints([new T.Vector3(Math.cos(va) * 2.5, -1.3, Math.sin(va) * 2.5), new T.Vector3(0, -1.3, 0)])), own(new T.LineBasicMaterial({ color: CYAN, transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false }))); root.add(tg);
    label(VN[i], '', Math.cos(va) * 2.5, 1.05, Math.sin(va) * 2.5, 1.5); }
  function pa(i, g, m, x, y, z) { var o = new T.Mesh(geo(g), m); o.position.set(x || 0, y || 0, z || 0); vp[i].add(o); return o; }
  // music: equalizer bars
  var bars = []; for (var k = 0; k < 7; k++) bars.push(pa(0, new T.BoxGeometry(.08, 1, .08), emis(k % 2 ? ICE : CYAN, 1.5), -.3 + k * .1, .5, 0));
  tick.push(function (dt, t) { bars.forEach(function (b, k) { var h = .25 + .7 * Math.abs(Math.sin(t * 2.2 + k * .9)); b.scale.y = h; b.position.y = .04 + h / 2; }); });
  // fashion: a mannequin form, a turning cone dress on a pole
  var dress = pa(1, new T.ConeGeometry(.3, .8, 32, 1, true), glassM(0xb4ddff, .55), 0, .55, 0); dress.material.side = T.DoubleSide; dress.rotation.x = Math.PI;
  pa(1, new T.SphereGeometry(.1, 20, 16), metal(0x1c3a5a, .3, .8), 0, 1.1, 0); pa(1, new T.CylinderGeometry(.015, .015, .6, 8), metal(0x182a38), 0, .4, 0);
  tick.push(function (dt) { dress.rotation.y += dt * .6; });
  // game: a cube with a glowing d-pad
  var cube = pa(2, new T.BoxGeometry(.5, .5, .5), metal(0x1c3a5a, .3, .7), 0, .55, 0);
  pa(2, new T.BoxGeometry(.52, .52, .52), own(new T.MeshBasicMaterial({ color: CYAN, wireframe: true, transparent: true, opacity: .5, blending: T.AdditiveBlending })), 0, .55, 0);
  var dpad = [new T.BoxGeometry(.28, .07, .02), new T.BoxGeometry(.07, .28, .02)].map(function (g) { return pa(2, g, glowM(ICE, .95), 0, .55, .26); });
  tick.push(function (dt, t) { cube.rotation.y += dt * .5; cube.parent.children.forEach(function (c) { if (c !== cube && c.material && c.material.wireframe) c.rotation.y = cube.rotation.y; }); dpad.forEach(function (d) { d.visible = Math.cos(cube.rotation.y) > 0; }); });
  // create: a scribble knot that redraws
  var scr = pa(3, new T.TorusKnotGeometry(.28, .035, 160, 10, 3, 4), emis(CYAN, 1.8), 0, .6, 0);
  tick.push(function (dt, t) { scr.rotation.y += dt * .7; scr.rotation.z = Math.sin(t) * .3; });
  // edu: a stack of glass plates opening like a book
  var plates = []; for (var p = 0; p < 4; p++) plates.push(pa(4, new T.BoxGeometry(.6, .03, .42), glassM(0xcfefff, .5), 0, .15 + p * .12, 0));
  tick.push(function (dt, t) { plates.forEach(function (o, p) { o.rotation.y = Math.sin(t * .8 + p * .6) * .35; }); });
  label('Young and Human', 'multi-tainment block party', 0, 3.2, 0, 2.0);
  stations(STEPS, 3.75, .55);
  return {
    update: function (dt, t) { if (disposed) return; var d = still ? 0 : Math.min(dt, .05); clock += d; for (var i = 0; i < tick.length; i++) tick[i](d, still ? 0 : clock); },
    dispose: function () { disposed = true; ctx.group.remove(root); kill.forEach(function (k) { try { k.dispose(); } catch (e4) {} }); }
  };
});
