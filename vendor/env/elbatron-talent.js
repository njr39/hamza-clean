/* EL BATRON TALENT environment. Rebuild 2 (25 Nov 2026, 39): the concrete silo is removed. What stays: the seven stations on glass pucks,
   their cards, the clip wall, the live work frames and the camera film. The world is an obsidian glass floor with a fading cobalt/ice grid.
   Custom GLSL: floor grid, station light columns. Camera film: 31 s glide across the stations. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(); ctx.group.add(root);
  var geos = [], mats = [], disposed = false;
  function own(x) { (x.isMaterial ? mats : geos).push(x); return x; }
  var still = false; try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e0) {}
  var CYAN = 0x5ee1ff, AMBER = 0xffb454, RED = 0xff7d86, ICE = 0xb4ddff;

  // ---------- rebuild 2 (25 Nov 2026, 39): the grey concrete silo is gone ----------
  // No columns, beams, roofs, walls or stone texture. The world is an obsidian glass floor with a cobalt/ice grid that fades to the
  // void, and each station stands on a translucent glass disc with a rim ring that takes the workflow colour.
  var C = function (h) { return new T.Color(h); };
  var H = 8, CC = new T.Vector3(0, 1.2, -0.4), rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(39);
  var floorMat = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { uT: { value: 0 }, uCob: { value: C(0x3a6fb0) }, uIce: { value: C(0xb4ddff) }, uBase: { value: C(0x05090e) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uT; uniform vec3 uCob; uniform vec3 uIce; uniform vec3 uBase; varying vec2 vP;' +
      'void main(){ float r = length(vP); vec2 g = abs(fract(vP * 0.5) - 0.5); float line = 1.0 - smoothstep(0.0, 0.03, min(g.x, g.y));' +
      ' float ring = 1.0 - smoothstep(0.0, 0.035, abs(fract(r * 0.25) - 0.5) * 2.0 - 0.0);' +
      ' float fade = 1.0 - smoothstep(4.0, 11.0, r); float pulse = 0.5 + 0.5 * sin(r * 0.9 - uT * 0.8);' +
      ' vec3 c = uBase + uCob * line * 0.28 * fade + uIce * line * 0.10 * fade * pulse;' +
      ' float a = (0.82 * fade + 0.12) ; gl_FragColor = vec4(c, a * fade + 0.0); }' }));
  var floorM = new T.Mesh(own(new T.CircleGeometry(12, 96)), floorMat); floorM.rotation.x = -Math.PI / 2; floorM.userData.noPick = true; root.add(floorM);
  var concTex = null, matV = { uniforms: {} };

  // ---------- sky and Cairo, only near the building ----------
  var outside = new T.Group(); root.add(outside);
  var skyMat = own(new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { top: { value: C(0x05090e) }, mid: { value: C(0x05090e) }, hor: { value: C(0x05090e) } },   /* v1.37 SR-03, Banna: the near dome is the stage void #05090e at every height (was 0x04060b / 0x0a1620 / 0x1b3344, a lighter horizon band). A scene file cannot read the stage's BN_VOID, so the value is repeated here; change both together. */   // 18 Nov 2026, Banna, on Tarek's live prompt: night void with a cool horizon. Was a daylight dome with a warm horizon that filled the frame once the camera came within 26 units
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float y = vP.y; vec3 c = y > 0.18 ? mix(mid, top, smoothstep(0.18, 0.7, y)) : mix(hor, mid, smoothstep(-0.05, 0.18, y)); gl_FragColor = vec4(c, 1.0); }' }));
  var sky = new T.Mesh(own(new T.SphereGeometry(70, 32, 16)), skyMat); sky.position.copy(CC); sky.userData.noPick = true; outside.add(sky); outside.userData.noPick = true;   // the sky and the city are scenery: a click through them must reach what is behind
  // 19 Nov 2026, Banna, Tarek's order: the 46 procedural windowed background towers are removed; the pavilion stands in open void. cityG stays as an empty group so nothing downstream breaks.
  var cityG = new T.Group(); outside.add(cityG); var city = []; var winT = { dispose: function () {} }; var rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(39);
  outside.visible = false;

  // ---------- light: shafts, floor pools, dust ----------
  var shaftMat = function (c, op) { return own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: { uC: { value: C(c) }, uOp: { value: op }, uT: { value: 0 }, uSeed: { value: rnd() * 10 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uOp; uniform float uT; uniform float uSeed; varying vec2 vU; void main(){ float x = 1.0 - abs(vU.x * 2.0 - 1.0); float a = pow(x, 1.6) * mix(0.45, 1.0, vU.y) * smoothstep(1.0, 0.9, vU.y) * smoothstep(0.0, 0.06, vU.y); a *= 0.86 + 0.14 * sin(uT * 0.6 + vU.y * 7.0 + uSeed); gl_FragColor = vec4(uC * a * uOp, 1.0); }' })); };
  var D = new T.Vector3(0.55, -1, -0.25).normalize(), shafts = [];
  function shaft(top, width, c, op, station) {
    var len = top.y / -D.y, bottom = top.clone().addScaledVector(D, len), m = new T.Mesh(own(new T.PlaneGeometry(1, 1)), shaftMat(c, op));
    m.matrixAutoUpdate = false; root.add(m);
    var pool = new T.Mesh(own(new T.PlaneGeometry(width * 2.4, width * 1.3)), own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uC: { value: C(c) }, uOp: { value: op * 1.8 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uC; uniform float uOp; varying vec2 vU; void main(){ float d = length((vU - 0.5) * vec2(1.0, 1.6)); gl_FragColor = vec4(uC * smoothstep(0.5, 0.05, d) * uOp, 1.0); }' })));
    pool.rotation.x = -Math.PI / 2; pool.rotation.z = Math.atan2(D.z, D.x); pool.position.set(bottom.x, 0.02, bottom.z); root.add(pool);
    var s = { m: m, pool: pool, top: top, bottom: bottom, mid: top.clone().add(bottom).multiplyScalar(0.5), len: top.distanceTo(bottom), w: width, op: op, station: station };
    shafts.push(s); return s;
  }
  // the cathedral's shafts through the steel grid (cool white), and a few warm ones through the broken front roof
  var NDUST = still ? 0 : 520, dPos = new Float32Array(NDUST * 3), dGeo = own(new T.BufferGeometry());
  for (var di = 0; di < NDUST; di++) { dPos[di * 3] = -6 + rnd() * 12; dPos[di * 3 + 1] = rnd() * 3.6; dPos[di * 3 + 2] = -8 + rnd() * 9; }
  dGeo.setAttribute('position', new T.BufferAttribute(dPos, 3));
  var dust = new T.Points(dGeo, own(new T.PointsMaterial({ color: 0xb4ddff, size: 0.03, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }))); root.add(dust);

  // ---------- El Batron's stations ----------
  var wf = ctx.env.workflow || [];
  var ST = [
    { t: 'Conversation', d: 'Story, 10-year goal', p: new T.Vector3(-4, 0, 6) },
    { t: 'Diagnosis', d: 'State, blocker', p: new T.Vector3(2, 0, 4) },
    { t: 'Strategy + DNA', d: 'The touchstone', p: new T.Vector3(0, 0, 3.1) },
    { t: 'Image + concepts', d: 'On the crown', p: new T.Vector3(-1.7, 0, -1.3) },
    { t: 'Representation', d: 'Contact, rights', p: new T.Vector3(-4, 0, -4) },
    { t: 'Growth + deals', d: 'Collabs, labels', p: new T.Vector3(4, 0, -4) },
    { t: 'Regional stage', d: 'Phase 1', p: new T.Vector3(0, 0, -6.7) }
  ];
  var COL = { done: CYAN, working: CYAN, asking: AMBER, stopped: RED, next: ICE }, cards = [];
  ST.forEach(function (s, i) {
    // WS 25 Nov 2026 (39's rebuild directive): the grey block under each station is a clear glass puck with an ice rim
    var slab = new T.Mesh(own(new T.CylinderGeometry(0.66, 0.66, 0.03, 56)), own(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uBase: { value: C(0x142632) }, uRim: { value: C(0xb4ddff) }, uCy: { value: C(0x5ee1ff) } },   // BN 25 Nov 2026: custom GLSL glass puck, #142632 body, ice #b4ddff Fresnel rim, cyan lift on the top face
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uBase; uniform vec3 uRim; uniform vec3 uCy; varying vec3 vN; varying vec3 vV; void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float nv = clamp(dot(n, normalize(vV)), 0.0, 1.0); float fr = pow(1.0 - nv, 2.4); float top = smoothstep(0.7, 1.0, n.y);' +
        ' vec3 c = uBase * (0.8 + 0.4 * nv) + uRim * fr * 0.95 + uCy * top * 0.10; gl_FragColor = vec4(c, clamp(0.34 + 0.6 * fr + top * 0.1, 0.0, 0.92)); }' }))); slab.position.copy(s.p).setY(s.p.y + 0.02); root.add(slab);
    var edgeM = own(new T.LineBasicMaterial({ color: ICE, transparent: true, opacity: 0.5 })), edge = new T.LineSegments(own(new T.EdgesGeometry(own(new T.CylinderGeometry(0.66, 0.66, 0.03, 56)))), edgeM);
    edge.position.copy(slab.position); root.add(edge); s.edge = edgeM;
    var c = ctx.card(s.t, s.d, { kicker: 'EL BATRON', w: 1.3, h: 0.62 }); c.position.copy(s.p).setY(s.p.y + 2.45); root.add(c); cards.push(c);
    if (s.p.y < 1) s.light = shaft(s.p.clone().addScaledVector(D, -(H + 0.1) / -D.y).setY(H + 0.1), 0.7, 0xf3f6fa, 0.0, i);   // each station has its own shaft: the light finds the work
    if (ctx.phase) { var meta = { title: s.t, detail: (wf[i] && wf[i].detail) || s.d }; ctx.phase(slab, [i + 1], meta); ctx.phase(c, [i + 1], meta); }
  });

  // the clip wall at the door: El Batron's music videos, as cards (the four Legecy clips wait for Tarek to confirm the rights)
  var CLIPS = [['Ysecne x El Waili', 'Bs Ana Fanan'], ['Marwan Pablo', 'Ghaba'], ['Arsenik x Dafenci x Tasnem', 'Meen Yat7da'], ['Double Zuksh', "Ha3ml Ely fe Nefsy"],
    ['3enba x Double Zuksh x Molotof', 'Madint el Mosta2bl'], ['Molotof x Shab Jdeed', 'Jaw Ard'], ['Zaid Khaled x El Waili', 'Sout']];
  var clipCards = []; CLIPS.forEach(function (cl, i) { var c = ctx.card(cl[1], cl[0], { kicker: 'EL BATRON CLIP', w: 1.0, h: 0.48 }); c.position.set(-5.4 + (i % 4) * 1.08, 1.0 + Math.floor(i / 4) * 0.56, 7.3); root.add(c); clipCards.push(c); });
  var sign = ctx.card('EL BATRON', 'Talent: from the conversation to the stage', { kicker: 'NOJARA', w: 2.2, h: 0.9 }); sign.position.set(2.6, 2.4, 7.6); root.add(sign);

  // ---------- the real work in the frames (same rules as UNMADE: plain frames, no effects) ----------
  var FW = 0.5, FH = 0.889, texLoader = new T.TextureLoader(), texCache = {};
  var walls = ST.map(function (s) { var g = new T.Group(); g.position.copy(s.p).add(new T.Vector3(0, 0.1, 0)); root.add(g); return { s: s, g: g, items: [], key: '' }; });
  function paper(lines, o) { o = o || {}; var cv = document.createElement('canvas'); cv.width = 540; cv.height = 960; var x = cv.getContext('2d');
    x.fillStyle = o.bg || '#F2F2F1'; x.fillRect(0, 0, 540, 960); var y = 70;
    lines.forEach(function (ln) { x.font = (ln.b ? '600 ' : '') + (ln.s || 26) + 'px Inter, Cairo, sans-serif'; x.fillStyle = ln.c || o.fg || '#1D1D1B';
      var words = String(ln.t || '').split(/\s+/), line = ''; words.forEach(function (w) { if (y > 900) return; if (x.measureText(line + w).width > 460 && line) { x.fillText(line, 40, y); y += (ln.s || 26) * 1.35; line = ''; } line += w + ' '; });
      if (y <= 900) { x.fillText(line, 40, y); y += (ln.s || 26) * 1.35 + (ln.gap || 10); } });
    return new T.CanvasTexture(cv); }
  function frameMesh(tex, cap) { if (ctx.glass) return ctx.glass(tex, cap, { w: FW, h: FH });   // v1.27 translucent glass slab with depth
    var g = new T.Group();
    var m = new T.Mesh(new T.PlaneGeometry(FW, FH), new T.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xebebeb, side: T.DoubleSide })); m.position.y = FH / 2 + 0.16; g.add(m);
    var cc = document.createElement('canvas'); cc.width = 512; cc.height = 72; var x = cc.getContext('2d'); x.fillStyle = '#142632'; x.fillRect(0, 0, 512, 72); x.fillStyle = '#eef4f7'; x.font = '600 30px Inter, Cairo, sans-serif'; x.fillText(String(cap || '').slice(0, 30), 18, 47);
    var ct = new T.CanvasTexture(cc), cm = new T.Mesh(new T.PlaneGeometry(FW, FW * 72 / 512), new T.MeshBasicMaterial({ map: ct, toneMapped: false, side: T.DoubleSide })); cm.position.y = 0.07; g.add(cm);
    g.userData.dispose = function () { m.geometry.dispose(); m.material.dispose(); if (tex && !tex._hzCached) tex.dispose(); cm.geometry.dispose(); cm.material.dispose(); ct.dispose(); };
    return g; }
  function imgTex(url) { if (texCache[url]) return texCache[url]; var t = texLoader.load(url); t._hzCached = true; t.minFilter = T.LinearFilter; texCache[url] = t; return t; }
  var WORD = { done: 'Done', working: 'Working', asking: 'Needs Tarek', stopped: 'Stopped', next: 'Next' }, wallT = 9;
  function fillWalls() {
    var cp = ctx.checkpoint && ctx.checkpoint(), plan = walls.map(function () { return []; });
    if (cp && cp.steps) {
      plan[0].push({ kind: 'brief', cp: cp });
      cp.steps.forEach(function (st, i) { plan[Math.min(walls.length - 1, i)].push({ kind: 'step', st: st }); });
      if (cp.deck && cp.deck.thumb) plan[walls.length - 1].push({ kind: 'deck', cp: cp });
    }
    walls.forEach(function (w, i) { if (!plan[i].length) plan[i].push({ kind: 'wait', title: w.s.t, note: (wf[i] && wf[i].agent ? wf[i].agent + ': ' : '') + 'waiting for the first talent' }); });
    walls.forEach(function (w, zi) {
      var items = plan[zi].slice(-3), key = JSON.stringify(items.map(function (it) { return it.kind === 'step' ? [it.st.n, it.st.state, it.st.thumb] : it.kind === 'deck' ? it.cp.deck.thumb : it.kind === 'brief' ? it.cp.chainId : it.title; }));
      if (key === w.key) return; w.key = key;
      w.items.forEach(function (g) { w.g.remove(g); g.userData.dispose(); }); w.items = [];
      items.forEach(function (it, k) { var tex, cap;
        if (it.kind === 'step') { tex = it.st.thumb ? imgTex(ctx.media(it.st.thumb)) : paper([{ t: it.st.name, s: 40, b: 1, c: '#eef4f7' }, { t: WORD[it.st.state] || '', s: 26, c: '#9fb3c2' }, { t: it.st.headline || 'Working on it', s: 24, c: '#eef4f7' }], { bg: '#1D1D1B' });
          cap = String(it.st.n).padStart(2, '0') + ' ' + it.st.name + ' · ' + (WORD[it.st.state] || ''); }
        else if (it.kind === 'deck') { tex = imgTex(ctx.media(it.cp.deck.thumb)); cap = 'Talent package' + (it.cp.deck.pages ? ' · ' + it.cp.deck.pages + ' p' : ''); }
        else if (it.kind === 'brief') { tex = paper([{ t: 'THE TALENT', s: 22, b: 1, c: '#D12128' }, { t: it.cp.project || 'El Batron', s: 36, b: 1, gap: 18 }, { t: String(it.cp.task || '').slice(0, 900), s: 24 }]); cap = 'Input · the brief'; }
        else { tex = paper([{ t: it.title, s: 36, b: 1, c: '#eef4f7' }, { t: it.note, s: 24, c: '#9fb3c2' }], { bg: '#1D1D1B' }); cap = it.title + ' · waiting'; }
        var g = frameMesh(tex, cap); g.position.x = (k - (items.length - 1) / 2) * (FW + 0.08) + 0.75; w.g.add(g); w.items.push(g);
        if (ctx.phase) g.traverse(function (o) { if (o.isMesh) ctx.phase(o, [zi + 1], { title: w.s.t, detail: w.s.d }); }); });
    }); }

  // ---------- the camera film: five beats, one continuous take ----------
  var V = function (x, y, z) { return new T.Vector3(x, y, z); };
  var KEYS = [   // t, camera, look, lens (mm), roll. Rebuild 2: no building, a slow glide across the seven glass stations
    [0, V(0, 2.4, 10.5), V(0, 0.9, 3), 28, 0],
    [5, V(-3.2, 1.9, 7.2), V(-1, 0.9, 2.5), 28, 0],
    [10, V(3.6, 2.2, 3.0), V(0, 1.0, -1.5), 30, 0],
    [15, V(5.2, 2.6, -2.2), V(0, 1.0, -3), 30, 0],
    [20, V(-4.6, 2.5, -1.2), V(0, 1.0, -4.4), 30, 0],
    [26, V(0, 2.1, 0.5), V(0, 1.2, -6.4), 30, 0],
    [31, V(0, 1.7, -3.0), V(0, 1.3, -6.7), 32, 0]
  ];
  var camCurve = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[1]; })), lookCurve = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[2]; }));
  var FILM = KEYS[KEYS.length - 1][0], fp = new T.Vector3(), fl = new T.Vector3();
  function lensFov(mm) { return 2 * Math.atan(24 / (2 * mm)) * 180 / Math.PI; }
  function filmAt(t) {
    t = Math.max(0, Math.min(FILM, t)); var i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
    var a = KEYS[i], b = KEYS[i + 1], s = (t - a[0]) / Math.max(0.001, b[0] - a[0]);
    if (i === 0) s = s * s * (3 - 2 * s) * 0.5 + s * 0.5;   // ease out of the first frame
    var u = (i + s) / (KEYS.length - 1);
    camCurve.getPoint(u, fp); lookCurve.getPoint(u, fl);
    return { pos: root.localToWorld(fp.clone()), look: root.localToWorld(fl.clone()), fov: lensFov(a[3] + (b[3] - a[3]) * s), roll: a[4] + (b[4] - a[4]) * s };
  }

  // ---------- every frame ----------
  var camW = new T.Vector3(), camL = new T.Vector3(), cw = new T.Vector3(), side = new T.Vector3(), nrm = new T.Vector3(), basis = new T.Matrix4();
  function stateOf(i) { return ctx.stepState(i + 1); }
  return {
    film: { duration: FILM, at: filmAt },
    grade: { warm: 0.0, contrast: 1.1, sat: 0.95, lift: -0.02, grain: 0.04, vig: 1.0, bloom: 0.28 },
    focusY: 1.2,
    update: function (dt, t) {
      ctx.camera.getWorldPosition(camW); camL.copy(camW); root.worldToLocal(camL);
      floorMat.uniforms.uT.value = t; outside.visible = camL.distanceTo(CC) < 26; cityG.visible = false;   // Cairo only from the roof; below, the slots glow with the sky
      shafts.forEach(function (s) {
        cw.copy(camL).sub(s.mid); side.crossVectors(D, cw).normalize(); nrm.crossVectors(side, D).normalize();
        basis.makeBasis(side.clone().multiplyScalar(s.w), D.clone().multiplyScalar(-s.len), nrm); basis.setPosition(s.mid); s.m.matrix.copy(basis);
        s.m.material.uniforms.uT.value = t;
        if (s.station != null) { var st = stateOf(s.station), want = st === 'working' || st === 'asking' ? 0.7 : st === 'done' ? 0.12 : 0.0;
          if (st === 'working' && !still) want *= 0.8 + 0.2 * Math.sin(t * 2.2);
          s.m.material.uniforms.uOp.value += (want - s.m.material.uniforms.uOp.value) * Math.min(1, dt * 2); s.pool.material.uniforms.uOp.value = s.m.material.uniforms.uOp.value * 1.8;
          s.pool.material.uniforms.uC.value.setHex(st === 'asking' ? AMBER : 0xf3f6fa); s.m.material.uniforms.uC.value.setHex(st === 'asking' ? AMBER : 0xf3f6fa); }
      });
      if (NDUST) { var a = dGeo.attributes.position.array; for (var i = 0; i < NDUST; i++) { a[i * 3 + 1] += dt * (0.04 + (i % 7) * 0.006); a[i * 3] += Math.sin(t * 0.3 + i) * dt * 0.02; if (a[i * 3 + 1] > 3.7) a[i * 3 + 1] = 0.05; } dGeo.attributes.position.needsUpdate = true; }
      ST.forEach(function (s, i) { var st = stateOf(i); s.edge.color.setHex(COL[st] || ICE); s.edge.opacity = st === 'next' ? 0.35 : 0.9; });
      var filming = false; try { filming = !!(window.__hamza && window.__hamza.filmOn && window.__hamza.filmOn()); } catch (e1) {}
      cards.forEach(function (c) { c.visible = !filming; c.lookAt(camW); }); sign.visible = !filming; clipCards.forEach(function (c) { c.visible = !filming; }); sign.lookAt(camW);   // the film runs clean, like the reference
      wallT += dt; if (wallT > 1.5) { wallT = 0; try { fillWalls(); } catch (e) { console.warn('El Batron frames: ' + e.message); } }
      walls.forEach(function (w) { w.g.getWorldPosition(cw); w.g.rotation.y = Math.atan2(camW.x - cw.x, camW.z - cw.z); });
    },
    dispose: function () {
      disposed = true; walls.forEach(function (w) { w.items.forEach(function (g) { g.userData.dispose(); }); }); Object.keys(texCache).forEach(function (k) { texCache[k].dispose(); });
      city.forEach(function (tx) { tx.dispose(); }); winT.dispose();
      ctx.group.remove(root);
      root.traverse(function (o) { if (o.material && o.material.map) o.material.map.dispose(); if (o.material && o.material.dispose && mats.indexOf(o.material) < 0) o.material.dispose(); if (o.geometry && geos.indexOf(o.geometry) < 0) o.geometry.dispose(); });
      geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); });
    }
  };
});
