/* Elgenerator (elgenerator), renamed from UNMADE Sphere by Tarek on 21 Nov 2026. Built under MASTER_SPATIAL_CONTRACT: its own id, slot and tether.
   The UNMADE production workflow as one glass sphere. Source: knowledge/library/enviroments-live-references/UNMADE-Sphere
   (site/dist/sphere.js geometry and the 14 STEPS, work/core.json agents and six procedures, site/dist/data.js). Recoloured from the
   reference's signal orange, bone and copper to obsidian, cobalt 0x3a6fb0 (3D only) and ice-cyan 0x7fe9ff / 0x8ce6ff. No gold, purple or violet.
   - a glass sphere (the stage's own liquid-glass shader) with an ice wire and four latitude bands, one per phase; click a band for its steps;
   - the 14 production steps on an internal spiral, side-by-side steps sharing a row; the four delivery gates ringed; click a step for its card;
   - dependency flows between steps (the stage's luminous fibre), each strand from a step to the core;
   - the knotted core filament (torus knot + the reference's three-lobed loop); the core is Karsa's: click it for the whole workflow;
   - the 19 core agents as aliases scoped to this world, on a crew ring: each shows its role, the steps it owns, their phase and live state.
   Live state comes from ctx.stepState; the Elastic tether to Core and the radial slot come from 16-world.js like every world. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), disposed = false;
  ctx.group.add(root);
  var CYAN = 0x7fe9ff, ICE = 0x8ce6ff, COBALT = 0x3a6fb0, DIM = 0x4b6a86, AMBER = 0xffb454, RED = 0xff7d86, TEXT = '#eef4f7', TEXT2 = '#8ce6ff';
  var R = 3.1, RS = 2.45, RC = 4.15, geos = [], mats = [], texs = [], fibres = [], shellMats = [], nodes = [], crew = [], flows = [];
  var still = false; try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e0) {}
  function geo(g) { geos.push(g); return g; }
  function mat(m) { mats.push(m); return m; }
  /* WS 25 Nov 2026 realism pass: real CC0 Poly Haven concrete (vendor/env/tex/concrete.jpg) drives bump and roughness on the physical materials, so surfaces read as material, not flat colour. */
  var wsTex = null, wsList = [], wsGone = false;
  function wsApply(e) { /* BN 25 Nov 2026 (39: no grey textured geometry): the concrete bump and roughness maps are removed; materials keep their own calibrated roughness */ }
  function wsReal(m, b) { var e = [m, b == null ? 0.6 : b]; wsList.push(e); if (wsTex) wsApply(e); return m; }
  try { if (false) new T.TextureLoader().load('vendor/env/tex/concrete.jpg', function (tx) { if (wsGone) { tx.dispose(); return; } tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(2, 2); wsTex = tx; wsList.forEach(wsApply); }, undefined, function () {}); } catch (wse) {}

  function basic(c, o, add) { return mat(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending })); }
  function lineM(c, o) { return mat(new T.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending })); }
  function nopick(o) { o.userData.noPick = true; return o; }
  // a small text tag on a frosted pill (canvas sprite), for step numbers and agent codes
  function tag(text, w, color) {
    var c = document.createElement('canvas'); c.width = 128; c.height = 64; var g = c.getContext('2d');
    g.fillStyle = 'rgba(20,38,50,.78)'; g.beginPath(); var r = 26, x = 4, y = 6, W = 120, H = 52;
    g.moveTo(x + r, y); g.lineTo(x + W - r, y); g.arc(x + W - r, y + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x + r, y + H); g.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); g.fill();
    g.strokeStyle = 'rgba(180,221,255,.35)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = color || TEXT; g.font = "600 30px 'JetBrains Mono', ui-monospace, monospace"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 33);
    var t = new T.CanvasTexture(c); t.minFilter = T.LinearFilter; texs.push(t);
    var s = new T.Sprite(mat(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false }))); s.scale.set(w || 0.42, (w || 0.42) / 2, 1); return s;
  }

  // ---- the 14 steps, four phases, dependencies (sphere.js STEPS), and who owns each one (derived: step owner role -> agent contract role)
  var PH = ['The idea', 'Pre-production', 'The shoot', 'The edit'];
  var STEPS = [
    { t: 'The brief', ph: 0, after: [] }, { t: 'What we understood', ph: 0, after: [0], gate: 1 }, { t: 'Creative concepts', ph: 0, after: [1], gate: 1, d: 1 },
    { t: 'Storyboard', ph: 1, after: [2] }, { t: 'Cast and locations', ph: 1, after: [2] }, { t: 'The look', ph: 1, after: [2] }, { t: 'PPM', ph: 1, after: [3, 4, 5], gate: 1, d: 2 },
    { t: 'Shot list', ph: 2, after: [6] }, { t: 'Shooting', ph: 2, after: [7] }, { t: 'Shots for approval', ph: 2, after: [8], gate: 1, d: 3 },
    { t: 'The cut', ph: 3, after: [9] }, { t: 'Sound and finish', ph: 3, after: [10] }, { t: 'Final check', ph: 3, after: [11] }, { t: 'The film', ph: 3, after: [12], gate: 1, d: 4 }
  ];
  var CREW = [ // core.json agents, scoped to this world; steps are 1-based
    ['GD', 'Grandy', 'auditor above delivery', [10, 13]], ['ZB', 'Zebda', 'note taker: decisions, approvals, stops', [13, 14]],
    ['FK', 'Fakir', 'creative direction and concept', [3, 4, 8, 10]], ['KT', 'Katib', 'copy and the Arabic voice', [2, 3, 7]],
    ['BL', 'Bilal', 'research, evidence, strategy', [1, 2]], ['DW', 'DAWWAR', 'economic research and business cases', [7]],
    ['BI', 'Billion', 'investment banking, facing outward', [7]], ['HS', 'Hesab', 'budgets, costs, pricing', [7]],
    ['EG', 'El Generator', 'prompts, generation, shot records', [4, 6, 9]], ['MU', 'Musa', 'media curation and frames', [5, 9, 11]],
    ['RS', 'Rasma', 'visual design and layout', [6, 7, 12]], ['HR', 'Haraka', 'motion, animation, sequences', [8, 11, 12]],
    ['WS', 'Wasla', 'front end and UX: review and delivery links', [10, 14]], ['BN', 'Banna', 'builder: pipeline and delivery', [9, 14]],
    ['MN', 'Mansy', 'assets and the client brand package', [5, 14]], ['DR', 'Driver', 'Drive retriever, read only', [5]],
    ['SM', 'Samna', 'music intelligence', [12]], ['AM', 'Account Manager', 'client register and the job brief', [1, 14]]
  ];
  var ALL = STEPS.map(function (s, i) { return i + 1; });

  // ---- glass shell, ice wire, four phase bands (click a band: its phase)
  // Tarek 25 Nov 2026: outer glass sphere and ice wire removed.
  var wire = { rotation: { y: 0 } };
  var bandY = [1.75, 0.6, -0.6, -1.75];
  bandY.forEach(function (y, bi) {
    var rr = Math.sqrt(Math.max(0.01, R * R - y * y)), p = [];
    for (var k = 0; k <= 120; k++) { var a = k / 120 * Math.PI * 2; p.push(new T.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr)); }
    root.add(nopick(new T.LineLoop(geo(new T.BufferGeometry().setFromPoints(p)), lineM(bi % 2 ? COBALT : CYAN, 0.3))));
    var hit = new T.Mesh(geo(new T.TorusGeometry(rr, 0.04, 6, 64)), basic(CYAN, 0)); hit.rotation.x = Math.PI / 2; hit.position.y = y; root.add(hit);   // invisible, wide enough to click
    var nums = []; STEPS.forEach(function (s, i) { if (s.ph === bi) nums.push(i + 1); });
    if (ctx.phase) ctx.phase(hit, nums, { title: 'Phase ' + (bi + 1) + ': ' + PH[bi] });
  });

  // ---- light (physical materials need it)
  var key = new T.PointLight(0xeaf6ff, 0.9, 16, 2); key.position.set(-3, 4, 5); root.add(key);
  var rimL = new T.PointLight(CYAN, 0.8, 14, 2); rimL.position.set(3, -1, -4); root.add(rimL);
  var fillL = new T.PointLight(COBALT, 0.6, 14, 2); fillL.position.set(0, -4, 3); root.add(fillL);

  // ---- the knotted core filament: torus knot + the reference's three-lobed loop. The core is Karsa's (orchestrator): click it for every step.
  var knotMat = mat(wsReal(new T.MeshPhysicalMaterial({ color: 0x0a141c, emissive: CYAN, emissiveIntensity: 1.5, roughness: 0.55, metalness: 0.75, clearcoat: 0.8 }), 0.5));
  var knot = new T.Mesh(geo(new T.TorusKnotGeometry(0.8, 0.026, 220, 8, 2, 3)), knotMat); root.add(knot);
  var loopPts = []; for (var li = 0; li < 360; li++) { var la = li / 360 * Math.PI * 2, lr = 1.04 + 0.24 * Math.cos(3 * la); loopPts.push(new T.Vector3(Math.cos(2 * la) * lr, Math.sin(2 * la) * lr, 0.33 * Math.sin(3 * la))); }
  var loop = nopick(new T.LineLoop(geo(new T.BufferGeometry().setFromPoints(loopPts)), lineM(ICE, 0.6))); root.add(loop);
  var core = new T.Mesh(geo(new T.SphereGeometry(0.32, 32, 24)), mat(new T.MeshPhysicalMaterial({ color: 0x0b1a26, emissive: ICE, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.2, clearcoat: 1 })));
  root.add(core);
  var krTag = tag('KR', 0.5, TEXT2); krTag.position.set(0, 0.62, 0); root.add(krTag);
  if (ctx.phase) [knot, core, krTag].forEach(function (o) { ctx.phase(o, ALL, { title: 'Karsa (KR) · orchestrator: routes every step' }); });

  // ---- the 14 steps on an internal spiral (inside the glass); rows as in sphere.js, side-by-side steps fan out
  var ROWS = [[0], [1], [2], [3, 4, 5], [6], [7], [8], [9], [10], [11], [12], [13]], posOf = [];
  ROWS.forEach(function (row, ri) {
    var y = 2.0 - ri * (4.0 / (ROWS.length - 1)), th0 = ri / ROWS.length * Math.PI * 2.2 + 0.3, r = Math.sqrt(Math.max(0.6, RS * RS - y * y)) + 0.35;
    row.forEach(function (i, j) { var th = th0 + (j - (row.length - 1) / 2) * 0.7; posOf[i] = new T.Vector3(Math.cos(th) * r, y, Math.sin(th) * r); });
  });
  function stateColor(s) { return s === 'done' ? ICE : s === 'working' ? CYAN : s === 'asking' ? AMBER : s === 'stopped' ? RED : DIM; }
  var orbGeo = geo(new T.SphereGeometry(0.15, 28, 20)), hitGeo = geo(new T.SphereGeometry(0.38, 12, 10)), ringGeo = geo(new T.RingGeometry(0.28, 0.3, 48)), ring2Geo = geo(new T.RingGeometry(0.38, 0.39, 48));
  var WF = Array.isArray(ctx.env.workflow) ? ctx.env.workflow : [];
  STEPS.forEach(function (s, i) {
    var g = new T.Group(); g.position.copy(posOf[i]); root.add(g);
    var big = s.d ? 1.3 : 1, om = mat(wsReal(new T.MeshPhysicalMaterial({ color: 0x0b1a26, emissive: DIM, emissiveIntensity: 0.8, roughness: 0.5, metalness: 0.7, clearcoat: 0.9 }), 0.8));
    var orb = new T.Mesh(orbGeo, om); orb.scale.setScalar(big); g.add(orb);
    var hit = new T.Mesh(hitGeo, basic(CYAN, 0)); g.add(hit);
    var ring = new T.Mesh(ringGeo, basic(CYAN, s.gate ? 0.75 : 0, true)); ring.material.side = T.DoubleSide; g.add(ring);
    var ring2 = new T.Mesh(ring2Geo, basic(ICE, s.d ? 0.35 : 0, true)); ring2.material.side = T.DoubleSide; g.add(ring2);
    var num = tag(String(i + 1), 0.36); num.position.set(0, 0.34, 0); g.add(num);
    var title = (i + 1) + '. ' + s.t + ' · ' + PH[s.ph] + (s.gate ? ' · approval gate' : '');
    if (ctx.phase) [orb, hit, ring, num].forEach(function (o) { ctx.phase(o, [i + 1], { title: title }); });
    nodes[i] = { g: g, orb: orb, om: om, ring: ring, ring2: ring2, seed: i * 1.37, st: 'next', wf: WF[i] || null };
  });

  // ---- luminous fibre: each step to the core, and the dependency flows between steps
  function addFibre(curve, rad, hue, count) {
    if (!ctx.bnFibre) return null;
    var m = ctx.bnFibre(curve, rad, hue); try { ctx.bnFibreState(m.material, 'idle', hue); m.material.uniforms.uCount.value = count; m.material.uniforms.uCap.value = 0.75; } catch (e2) {}
    nopick(m); m.frustumCulled = false; root.add(m); fibres.push(m); return m;
  }
  STEPS.forEach(function (s, i) {
    var p = posOf[i], mid = p.clone().multiplyScalar(0.5); mid.x += Math.sin(i * 2.1) * 0.22; mid.z += Math.cos(i * 1.7) * 0.22;
    addFibre(new T.QuadraticBezierCurve3(new T.Vector3(0, 0, 0), mid, p.clone().multiplyScalar(0.92)), 0.01, COBALT, 1);
    s.after.forEach(function (a) { var A = posOf[a], B = posOf[i], c = A.clone().add(B).multiplyScalar(0.5); c.setLength(Math.max(A.length(), B.length()) + 0.45);
      var fm = addFibre(new T.QuadraticBezierCurve3(A.clone(), c, B.clone()), 0.016, CYAN, 2); if (fm) flows.push({ a: a, b: i, m: fm }); });
  });

  // ---- the crew ring: the 19 agents as aliases scoped to this world (Karsa sits in the core); click one: its role, its steps, phase, state
  var crewG = new T.Group(); crewG.rotation.x = 0.18; root.add(crewG);
  var octGeo = geo(new T.OctahedronGeometry(0.11, 0)), chitGeo = geo(new T.SphereGeometry(0.3, 10, 8));
  CREW.forEach(function (c, k) {
    var a = k / CREW.length * Math.PI * 2, p = new T.Vector3(Math.cos(a) * RC, Math.sin(a * 3) * 0.18, Math.sin(a) * RC);
    var g = new T.Group(); g.position.copy(p); crewG.add(g);
    var om = mat(wsReal(new T.MeshPhysicalMaterial({ color: 0x0b1a26, emissive: ICE, emissiveIntensity: 0.6, roughness: 0.5, metalness: 0.7 }), 0.8));
    var oct = new T.Mesh(octGeo, om); g.add(oct); var hit = new T.Mesh(chitGeo, basic(CYAN, 0)); g.add(hit);
    var lab = tag(c[0], 0.36, TEXT2); lab.position.set(0, 0.26, 0); g.add(lab);
    var phases = []; c[3].forEach(function (n) { var ph = PH[STEPS[n - 1].ph]; if (phases.indexOf(ph) < 0) phases.push(ph); });
    if (ctx.phase) [oct, hit, lab].forEach(function (o) { ctx.phase(o, c[3], { title: c[1] + ' (' + c[0] + ') · ' + c[2] + ' · ' + phases.join(', ') }); });
    // a faint thread from the alias to the first step it owns
    var tp = posOf[c[3][0] - 1], line = nopick(new T.Line(geo(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()])), lineM(COBALT, 0.16)));
    root.add(line); crew.push({ g: g, om: om, steps: c[3], line: line, to: tp, st: '' });
  });

  // ---- framing and label (read by the stage)
  // ---- custom GLSL floor (WS 25 Nov 2026 cinematic pass): obsidian pool with slow ice ripples, fresnel-soft edge and film grain; additive, no depth write, inside radius 4.4
  var fUni = { uT: { value: 0 }, uC: { value: new T.Color(0x5ee1ff) }, uI: { value: new T.Color(0xb4ddff) } };
  var floorMat = mat(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: fUni,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float uT;uniform vec3 uC;uniform vec3 uI;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){float r=length(vUv-.5)*2.;if(r>1.)discard;float fall=pow(1.-r,2.2);float w=sin(r*34.-uT*.55)*.5+.5;float rings=smoothstep(.93,1.,w)*(1.-r);float edge=smoothstep(.9,1.,r)*(1.-smoothstep(.985,1.,r))*.35;vec3 c=uC*(rings*.5+fall*.16)+uI*edge;float g=(h(vUv*512.+floor(uT*24.))-.5)*.02;c+=g*fall;gl_FragColor=vec4(c,clamp(fall*.5+rings*.45+edge,0.,1.));}' }));
  var floorDisc = nopick(new T.Mesh(geo(new T.CircleGeometry(4.3, 96)), floorMat)); floorDisc.rotation.x = -Math.PI / 2; floorDisc.position.y = -3.35; floorDisc.renderOrder = -1; root.add(floorDisc);

  ctx.group.userData.hzLabelAt = { x: 0, y: -RC - 0.7, z: 0 };
  ctx.group.userData.hzFrame = { R: RC + 0.8, ly: 0, th: Math.PI / 2, ph: 1.2, pad: 1.2 };

  var acc = 0, wp = new T.Vector3();
  function update(dt, t) {
    fUni.uT.value = t;
    if (disposed) return;
    acc += dt;
    if (acc > 0.4) { acc = 0;
      var states = STEPS.map(function (s, i) { return ctx.stepState(i + 1) || 'next'; });
      STEPS.forEach(function (s, i) { var st = states[i], n = nodes[i]; if (n.st === st) return; n.st = st; var col = stateColor(st);
        n.om.emissive.setHex(col); n.om.emissiveIntensity = st === 'next' ? 0.6 : 1.8; n.ring.material.color.setHex(col); if (!s.gate) n.ring.material.opacity = st === 'next' ? 0 : 0.7; });
      crew.forEach(function (c) { var st = 'next'; c.steps.forEach(function (n) { var x = states[n - 1]; if (x === 'asking') st = 'asking'; else if (x === 'working' && st !== 'asking') st = 'working'; else if (x === 'done' && st === 'next') st = 'done'; });
        if (st === c.st) return; c.st = st; c.om.emissive.setHex(st === 'next' ? ICE : stateColor(st)); c.om.emissiveIntensity = st === 'next' ? 0.6 : 1.6; });
    }
    if (!still) { knot.rotation.y += dt * 0.25; knot.rotation.x += dt * 0.11; loop.rotation.z += dt * 0.08; core.scale.setScalar(1 + Math.sin(t * 1.4) * 0.05);
      wire.rotation.y += dt * 0.012; crewG.rotation.y += dt * 0.03;
      nodes.forEach(function (n, i) { n.orb.scale.setScalar((1 + Math.sin(t * 1.1 + n.seed) * 0.06) * (STEPS[i].d ? 1.3 : 1)); n.ring.rotation.z += dt * 0.2; n.ring2.rotation.z -= dt * 0.14; }); }
    crew.forEach(function (c) { c.g.getWorldPosition(wp); root.worldToLocal(wp); var a = c.line.geometry.attributes.position;
      a.setXYZ(0, wp.x, wp.y, wp.z); a.setXYZ(1, c.to.x, c.to.y, c.to.z); a.needsUpdate = true; });
  }
  function dispose() {
    if (disposed) return; disposed = true; wsGone = true; if (wsTex) wsTex.dispose();
    fibres.forEach(function (m) { try { ctx.bnFibreDrop(m); } catch (e3) {} });
    shellMats.forEach(function (m) { try { ctx.bnShellDrop(m); } catch (e4) {} });
    texs.forEach(function (t) { t.dispose(); }); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); });
    ctx.group.remove(root);
  }
  return { grade: { warm: 0, contrast: 1.03, sat: 1, grain: 0.02, bloom: 0.3 }, focusY: 0, update: update, dispose: dispose };
});
