/* YAH BOY, live 3D character (Banna, 29 Nov 2026). Built from the 7 reference images (IMG_1264..1267 street stills, three studio PNGs) and CH's Character Lock Rev 1.
   Observed in IMG_1265 and used for the proportions: face wider than tall, hairline flat across the forehead, about 11 beads across, hair dropping to the top of the ear,
   big forward-facing ears, button nose, two glossy black bead eyes, two short curved brows, one teardrop mark beside the viewer's right eye, a small smile with no teeth.
   Build: smooth caramel balloon head (satin shader, own lighting), ONE InstancedMesh of black bead curls (felt-clay shader with pits), bead eyes with a moving highlight,
   brows, mouth and mark as tubes laid on the face surface, ears, nose, optional balloon knot and string (IMG_1266), optional blush (IMG_1264, off by default).
   Look is generated-character art, not real client work. Name and canon status of the boy are not confirmed by 39 yet: the card says YAH BOY (working title).
   Shaders: one custom GLSL material factory (wrap diffuse, fake subsurface, satin spec, ice rim, micro pits). Post: the stage's own grade pass (grain, bloom) via API.grade.
   Camera: HamzaCine.film (vendor/lib/cine/cine-rig.js), eased single take. Settings: vendor/env/yah-boy.settings.json, read from ctx.env.settings, live through applySetting. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(); ctx.group.add(root);
  var geos = [], mats = [], disposed = false, gone = false;
  function own(x) { (x.isMaterial ? mats : geos).push(x); return x; }
  var S = ctx.env.settings || {};
  function sv(id, d) { var v = S[id]; return v === undefined || v === null ? d : v; }
  function num(id, d) { var n = parseFloat(sv(id, d)); return isFinite(n) ? n : d; }
  function hex(v, d) { return /^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : d; }
  var CFG = {
    scale: num('shader.headScale', 1.35), spin: num('shader.spin', 0.35), tilt: num('shader.tilt', 0.06), bob: num('shader.bob', 0.5),
    rim: num('shader.rimStrength', 1), beads: num('shader.beadSize', 1), smile: num('face.smile', 1),
    skin: hex(sv('shader.skinTone', '#D49A66'), '#D49A66'), hair: hex(sv('shader.hairColor', '#1B1B1D'), '#1B1B1D'),
    blink: sv('face.blink', true) !== false, mark: sv('face.mark', true) !== false, string: sv('balloon.string', true) !== false, blush: sv('face.blush', false) === true,
    label: String(sv('label.text', 'YAH BOY'))
  };

  /* ---------- one custom lit material for everything on the boy ---------- */
  var KEY = new T.Vector3(-0.55, 0.75, 0.62).normalize();
  var VERT = [
    'varying vec3 vN; varying vec3 vW; varying vec3 vO; varying float vJ;',
    '#ifdef HAIR', 'attribute float aJit;', '#endif',
    'void main(){',
    ' vec3 p = position; vO = position; vJ = 0.0;',
    ' mat4 M = modelMatrix; vec3 n = normal;',
    ' #ifdef HAIR', ' p *= uBead; M = modelMatrix * instanceMatrix; vJ = aJit;', ' #endif',
    ' vec4 w = M * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(M) * n);',
    ' gl_Position = projectionMatrix * viewMatrix * w; }'
  ].join('\n');
  var FRAG = [
    'varying vec3 vN; varying vec3 vW; varying vec3 vO; varying float vJ;',
    'float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
    'float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);',
    ' return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),',
    '            mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }',
    'void main(){',
    ' vec3 N = normalize(vN);',
    ' if (uPit > 0.0) { vec3 q = normalize(vO) * uPitFreq + vJ * 7.0; float a = vn(q), b = vn(q + vec3(0.37,0.0,0.0)), c = vn(q + vec3(0.0,0.37,0.0));',
    '   N = normalize(N + uPit * vec3(b - a, c - a, a - 0.5) * 0.9); }',
    ' vec3 V = normalize(cameraPosition - vW); vec3 L = normalize(uKey);',
    ' float nl = dot(N, L); float wrap = clamp((nl + uWrap) / (1.0 + uWrap), 0.0, 1.0);',
    ' vec3 hemi = mix(uGround, uSky, N.y * 0.5 + 0.5);',
    ' vec3 base = uColor * (0.92 + 0.16 * vJ + (uGrain > 0.0 ? (vn(vW * 90.0) - 0.5) * uGrain : 0.0));',
    ' vec3 col = base * (uKeyCol * wrap * 1.15 + hemi * 0.62);',
    ' float term = pow(1.0 - wrap, 2.0) * smoothstep(-0.3, 0.4, nl + 0.35);',
    ' col += base * uSss * term * 0.55;',
    ' vec3 H = normalize(L + V); float spec = pow(max(dot(N, H), 0.0), uPow) * uSpec;',
    ' float ndv = clamp(dot(N, V), 0.0, 1.0); float rim = pow(1.0 - ndv, 3.0) * uRim;',
    ' vec3 L2 = normalize(vec3(0.7, 0.15, -0.6)); float back = pow(max(dot(N, L2), 0.0), 2.0) * 0.25;',
    ' col += uKeyCol * spec + uRimCol * (rim + back * rim) * uRimMul;',
    ' if (uEye > 0.0) { vec3 L3 = normalize(vec3(0.35, 0.55, 0.8)); col += vec3(1.0) * pow(max(dot(N, normalize(L3 + V)), 0.0), 220.0) * 1.4; }',
    ' gl_FragColor = vec4(col, 1.0);',
    ' #include <tonemapping_fragment>', ' #include <encodings_fragment>', '}'
  ].join('\n');
  var UNI_HEAD = 'uniform vec3 uKey; uniform vec3 uKeyCol; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uColor; uniform vec3 uSss; uniform vec3 uRimCol; uniform float uWrap; uniform float uSpec; uniform float uPow; uniform float uRim; uniform float uPit; uniform float uPitFreq; uniform float uGrain; uniform float uEye; uniform float uBead; uniform float uRimMul;\n';
  var shared = {
    uKey: { value: KEY }, uKeyCol: { value: new T.Color(0xfff0dc) }, uSky: { value: new T.Color(0x9fc2e6) }, uGround: { value: new T.Color(0x2a1d16) },
    uRimCol: { value: new T.Color(0x7fe9ff) }, uRim: { value: CFG.rim }, uBead: { value: CFG.beads }
  };
  function shade(color, o, hair) {
    o = o || {};
    var u = {
      uColor: { value: new T.Color(color) }, uSss: { value: new T.Color(o.sss === undefined ? 0xff6a3a : o.sss) },
      uWrap: { value: o.wrap === undefined ? 0.45 : o.wrap }, uSpec: { value: o.spec || 0 }, uPow: { value: o.pow || 40 },
      uPit: { value: o.pit || 0 }, uPitFreq: { value: o.pitFreq || 6 }, uGrain: { value: o.grain || 0 }, uEye: { value: o.eye || 0 }, uRimMul: { value: o.rimMul === undefined ? 0.7 : o.rimMul }
    };
    for (var k in shared) u[k] = shared[k];
    var m = new T.ShaderMaterial({ uniforms: u, vertexShader: UNI_HEAD + VERT, fragmentShader: UNI_HEAD + FRAG, defines: hair ? { HAIR: 1 } : {} });
    m.toneMapped = true; return own(m);
  }
  var skinM = shade(CFG.skin, { spec: 0.16, pow: 32, wrap: 0.5, grain: 0.05 });
  var noseM = shade(0xb87848, { spec: 0.14, pow: 32, wrap: 0.5, grain: 0.05 });
  var earM = shade(0xc48a58, { spec: 0.12, pow: 30, wrap: 0.55, grain: 0.05 });
  var earInM = shade(0xa8703e, { spec: 0.08, pow: 24, wrap: 0.6, grain: 0.05 });
  var inkM = shade(0x0c0c0e, { spec: 0.55, pow: 70, wrap: 0.2, sss: 0x000000 });
  var eyeM = shade(0x050506, { spec: 0.9, pow: 120, wrap: 0.1, sss: 0x000000, eye: 1 });
  var hairM = shade(CFG.hair, { spec: 0.1, pow: 12, wrap: 0.6, pit: 0.35, pitFreq: 5, sss: 0x2a2018, rimMul: 0.3 }, true);
  var stringM = shade(0xe8eef4, { spec: 0.2, pow: 30, wrap: 0.5, sss: 0x000000 });
  var blushM = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: { uC: { value: new T.Color(0xe8837c) } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uC; varying vec2 vU; void main(){ float d = length(vU - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d) * 0.38; gl_FragColor = vec4(uC, a); }' }));

  /* ---------- head, in a unit where the face is about 1 wide ---------- */
  var spin = new T.Group(), head = new T.Group(); root.add(head); head.add(spin); head.position.y = 1.55;
  var FA = 1.0, FB = 0.93, FC = 0.96;
  function ell(r, a, b, c, mat, seg) {
    var g = new T.SphereGeometry(r, seg || 40, seg ? Math.round(seg * 0.75) : 30); g.applyMatrix4(new T.Matrix4().makeScale(a, b, c)); own(g);
    return new T.Mesh(g, mat);
  }
  var face = ell(1, FA, FB, FC, skinM, 64); spin.add(face);
  function onFace(x, y, lift) {   // a point just above the face ellipsoid at (x, y)
    var q = 1 - (x / FA) * (x / FA) - (y / FB) * (y / FB), z = FC * Math.sqrt(Math.max(0.02, q));
    var n = new T.Vector3(x / (FA * FA), y / (FB * FB), z / (FC * FC)).normalize();
    return { p: new T.Vector3(x, y, z).addScaledVector(n, lift || 0), n: n };
  }
  function orient(o, n) { o.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n); }
  function stroke(pts, rad, mat, lift) {   // a rounded-end stroke laid on the face
    var g = new T.Group(), v = pts.map(function (q) { return onFace(q[0], q[1], lift === undefined ? 0.01 : lift).p; });
    var curve = new T.CatmullRomCurve3(v), tg = own(new T.TubeGeometry(curve, 24, rad, 10, false));
    g.add(new T.Mesh(tg, mat));
    [v[0], v[v.length - 1]].forEach(function (p) { var s = new T.Mesh(own(new T.SphereGeometry(rad, 12, 10)), mat); s.position.copy(p); g.add(s); });
    return g;
  }
  // eyes (bead domes)
  var eyes = [];
  [-1, 1].forEach(function (sd) {
    var e = ell(0.098, 1, 1.04, 0.62, eyeM, 24), f = onFace(sd * 0.47, 0.08, 0.012); e.position.copy(f.p); orient(e, f.n); spin.add(e); eyes.push(e);
  });
  // brows: right one a touch higher, as in IMG_1265
  var brows = new T.Group(); spin.add(brows);
  brows.add(stroke([[-0.66, 0.33], [-0.56, 0.385], [-0.46, 0.40], [-0.36, 0.385], [-0.31, 0.355]], 0.024, inkM));
  brows.add(stroke([[0.31, 0.395], [0.40, 0.43], [0.50, 0.435], [0.60, 0.41], [0.66, 0.365]], 0.024, inkM));
  // nose
  var nose = ell(0.08, 1, 0.95, 0.9, noseM, 20), nf = onFace(0.01, -0.2, 0.035); nose.position.copy(nf.p); spin.add(nose);
  // mouth: rebuilt when face.smile changes
  var mouth = null;
  function buildMouth() {
    if (mouth) { spin.remove(mouth); mouth.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
    var k = Math.max(-0.5, Math.min(2, CFG.smile)), pts = [];
    for (var i = 0; i <= 6; i++) { var u = i / 6, c = u * 2 - 1; pts.push([-0.03 - 0.2 + u * 0.4, -0.455 - k * 0.055 * (1 - c * c)]); }
    mouth = stroke(pts, 0.022, inkM); spin.add(mouth);
  }
  buildMouth();
  // beauty mark: black teardrop beside the viewer's right eye, tail up toward the eye
  var mark = new T.Group(), mf = onFace(0.7, -0.035, 0.012); mark.position.copy(mf.p); orient(mark, mf.n); spin.add(mark);
  (function () {
    var inner = new T.Group(); inner.rotation.z = 0.85; mark.add(inner);
    var b = new T.Mesh(own(new T.SphereGeometry(0.03, 14, 12)), inkM); b.scale.set(1, 1.05, 0.45); inner.add(b);
    var t = new T.Mesh(own(new T.ConeGeometry(0.027, 0.085, 14, 1)), inkM); t.position.y = 0.05; t.scale.z = 0.45; inner.add(t);
  })();
  mark.visible = CFG.mark;
  // ears: big, forward-facing, simple inner curl
  [-1, 1].forEach(function (sd) {
    var g = new T.Group(); g.position.set(sd * 1.07, -0.08, 0.02); g.rotation.y = sd * 0.42; g.rotation.z = -sd * 0.12; spin.add(g);
    var o = ell(0.2, 1, 1.78, 0.62, earM, 28); g.add(o);
    var i = ell(0.2, 0.58, 1.12, 0.3, earInM, 24); i.position.set(0, -0.01, 0.1); g.add(i);
  });
  // blush (optional)
  var blush = new T.Group(); spin.add(blush);
  [-1, 1].forEach(function (sd) { var f = onFace(sd * 0.55, -0.28, 0.006), m = new T.Mesh(own(new T.PlaneGeometry(0.34, 0.24)), blushM); m.position.copy(f.p); orient(m, f.n); blush.add(m); });
  blush.visible = CFG.blush;

  /* ---------- hair: ONE InstancedMesh of bead curls, packed in rows like bubbled clay ---------- */
  var HA = 1.05, HB = 0.99, HC = 1.03, BEAD_R = 0.108;
  function cut(d) {   // flat hairline across the forehead, down the sides to the ear top, lower at the back
    var z = d.z, s = (z - 0.15) / 0.65; s = Math.max(0, Math.min(1, s)); s = s * s * (3 - 2 * s);
    var bk = Math.max(0, Math.min(1, -z / 0.8)); bk = bk * bk * (3 - 2 * bk);
    return -0.02 + 0.68 * s - 0.5 * bk;
  }
  var pos = [], sp = BEAD_R * 1.5, rows = Math.ceil(Math.PI / (sp / 1.0));
  for (var r = 0; r <= rows; r++) {
    var th = (r / rows) * Math.PI, cnt = Math.max(1, Math.round(2 * Math.PI * Math.sin(th) / (sp / 1.02))), off = (r % 2) * 0.5;
    for (var c = 0; c < cnt; c++) {
      var ph = ((c + off) / cnt) * Math.PI * 2, d = new T.Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
      if (d.y * HB < cut(d)) continue;
      // the thin column in front of the ear: keep it, but skip beads that would sit on the cheek
      if (d.z > 0.55 && Math.abs(d.x) > 0.75 && d.y < 0.2) continue;
      var edge = Math.max(0, Math.min(1, (d.y * HB - cut(d)) / 0.22)), sz = 0.72 + 0.28 * edge;   // beads shrink toward the hairline and temples
      pos.push({ p: new T.Vector3(d.x * (HA + BEAD_R * 0.05), d.y * (HB + BEAD_R * 0.05), d.z * (HC + BEAD_R * 0.05)), s: sz * (0.94 + Math.random() * 0.12), j: Math.random() });
    }
  }
  var bg = own(new T.IcosahedronGeometry(BEAD_R, 2)), N = pos.length, jit = new Float32Array(N);
  var hair = new T.InstancedMesh(bg, hairM, N), mtx = new T.Matrix4(), qq = new T.Quaternion(), sc = new T.Vector3();
  pos.forEach(function (b, i) {
    qq.setFromEuler(new T.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)); sc.set(b.s, b.s * 0.97, b.s);
    mtx.compose(b.p, qq, sc); hair.setMatrixAt(i, mtx); jit[i] = b.j;
  });
  bg.setAttribute('aJit', new T.InstancedBufferAttribute(jit, 1)); hair.instanceMatrix.needsUpdate = true; hair.frustumCulled = false; spin.add(hair);

  /* ---------- balloon knot and string (IMG_1266) ---------- */
  var knot = new T.Group(); spin.add(knot);
  var kf = onFace(0, -0.9, 0).p;
  (function () {
    var kn = new T.Mesh(own(new T.ConeGeometry(0.075, 0.15, 16, 1, true)), skinM); kn.position.set(kf.x, kf.y - 0.05, kf.z); kn.rotation.x = Math.PI; kn.rotation.z = 0.2; knot.add(kn);
    var tip = new T.Mesh(own(new T.SphereGeometry(0.05, 12, 10)), skinM); tip.position.set(kf.x + 0.01, kf.y - 0.14, kf.z); knot.add(tip);
    var pts = []; for (var i = 0; i < 12; i++) { var u = i / 11; pts.push(new T.Vector3(kf.x + Math.sin(u * 7) * 0.05 * u, kf.y - 0.16 - u * 1.4, kf.z + Math.cos(u * 5) * 0.04 * u)); }
    var st = new T.Mesh(own(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.007, 6, false)), stringM); knot.add(st);
  })();
  knot.visible = CFG.string;

  /* ---------- soft ground glow so the head sits in light, and a caption card ---------- */
  var glowM = own(new T.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uC: { value: new T.Color(0x7fe9ff) }, uI: { value: 0.22 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uI; varying vec2 vU; void main(){ float d = length(vU - 0.5) * 2.0; float a = pow(smoothstep(1.0, 0.0, d), 2.2) * uI; gl_FragColor = vec4(uC, a); }' }));
  var glow = new T.Mesh(own(new T.PlaneGeometry(4.2, 4.2)), glowM); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.02; root.add(glow);
  var card = null;
  function buildCard() {
    if (card) { root.remove(card); if (card.geometry) card.geometry.dispose(); if (card.material) { if (card.material.map) card.material.map.dispose(); card.material.dispose(); } card = null; }
    if (!ctx.card) return;
    try { card = ctx.card(CFG.label, ctx.env.purpose ? 'Generated character, working title' : '', { kicker: 'CHARACTER', w: 1.5, h: 0.6 }); if (card) { card.position.set(0, 0.35, 1.4); root.add(card); } } catch (e) { card = null; }
  }
  buildCard();

  /* ---------- live settings, pose and the loop ---------- */
  function applyTone() { skinM.uniforms.uColor.value.set(CFG.skin); noseM.uniforms.uColor.value.set(CFG.skin).multiplyScalar(0.86); earM.uniforms.uColor.value.set(CFG.skin).multiplyScalar(0.96); earInM.uniforms.uColor.value.set(CFG.skin).multiplyScalar(0.8); }
  applyTone();
  var API = { focusY: 1.5, grade: { bloom: num('shader.bloom', 0.35), grain: num('shader.grain', 0.02) } };
  API.applySetting = function (id, v) {
    var n = parseFloat(v);
    switch (id) {
      case 'shader.headScale': if (isFinite(n)) { CFG.scale = Math.max(0.5, Math.min(2.2, n)); return true; } break;
      case 'shader.spin': if (isFinite(n)) { CFG.spin = n; return true; } break;
      case 'shader.tilt': if (isFinite(n)) { CFG.tilt = n; return true; } break;
      case 'shader.bob': if (isFinite(n)) { CFG.bob = n; return true; } break;
      case 'shader.rimStrength': if (isFinite(n)) { CFG.rim = n; shared.uRim.value = n; return true; } break;
      case 'shader.beadSize': if (isFinite(n)) { CFG.beads = Math.max(0.5, Math.min(1.5, n)); shared.uBead.value = CFG.beads; return true; } break;
      case 'shader.bloom': if (isFinite(n)) { this.grade.bloom = n; return true; } break;
      case 'shader.grain': if (isFinite(n)) { this.grade.grain = n; return true; } break;
      case 'shader.skinTone': if (/^#[0-9a-f]{6}$/i.test(v)) { CFG.skin = v; applyTone(); return true; } break;
      case 'shader.hairColor': if (/^#[0-9a-f]{6}$/i.test(v)) { CFG.hair = v; hairM.uniforms.uColor.value.set(v); return true; } break;
      case 'face.smile': if (isFinite(n)) { CFG.smile = n; buildMouth(); return true; } break;
      case 'face.blink': CFG.blink = v === true || v === 'true'; return true;
      case 'face.mark': CFG.mark = v === true || v === 'true'; mark.visible = CFG.mark; return true;
      case 'face.blush': CFG.blush = v === true || v === 'true'; blush.visible = CFG.blush; return true;
      case 'balloon.string': CFG.string = v === true || v === 'true'; knot.visible = CFG.string; return true;
      case 'label.text': CFG.label = String(v).slice(0, 40); buildCard(); return true;
    }
    return false;
  };
  var nextBlink = 2.2, blinkT = -1, camP = new T.Vector3();
  API.update = function (dt, t) {
    if (disposed) return;
    var k = Math.min(1, dt * 6); head.scale.x += (CFG.scale - head.scale.x) * k; head.scale.y = head.scale.z = head.scale.x;
    head.position.y = 1.55 * (0.6 + 0.4 * head.scale.x / 1.35) + Math.sin(t * 0.9) * 0.07 * CFG.bob;
    spin.rotation.y = Math.sin(t * 0.45) * CFG.spin; spin.rotation.x = Math.sin(t * 0.6 + 1) * 0.04 + CFG.tilt * 0.4; spin.rotation.z = Math.sin(t * 0.5) * 0.03 + CFG.tilt;
    knot.rotation.z = Math.sin(t * 1.1) * 0.05;
    if (CFG.blink && t > nextBlink && blinkT < 0) { blinkT = 0; nextBlink = t + 2.6 + Math.random() * 3; }
    var sy = 1.04;
    if (blinkT >= 0) { blinkT += dt; var b = blinkT / 0.16, q = b < 1 ? Math.abs(Math.sin(b * Math.PI)) : 0; sy = 1.04 * (1 - 0.9 * q); if (b >= 1) blinkT = -1; }
    eyes.forEach(function (e) { e.scale.y = Math.max(0.08, sy / 1.04); });
    glowM.uniforms.uI.value = 0.18 + 0.05 * Math.sin(t * 0.9);
    if (card) { try { ctx.camera.getWorldPosition(camP); card.lookAt(camP); } catch (e) {} }
  };
  API.dispose = function () {
    if (disposed) return; disposed = true; gone = true;
    if (API.film) API.film = null;
    if (card) { if (card.geometry) card.geometry.dispose(); if (card.material) { if (card.material.map) card.material.map.dispose(); card.material.dispose(); } }
    hair.dispose(); ctx.group.remove(root); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); });
  };

  /* Camera film: one eased take around the head, from far to a near three-quarter and back to a settle. The camera is never reset by this file. */
  ctx.need(['cine/cine-rig.js']).then(function () {
    if (gone || !window.HamzaCine) return;
    if (sv('camera.filmEnabled', true) !== false) API.film = window.HamzaCine.film(root, [
      { t: 0, p: [0, 2.4, 8.6], l: [0, 1.5, 0], fov: 44 },
      { t: 4, p: [2.4, 1.9, 5.2], l: [0, 1.5, 0], fov: 34, hap: 'tap' },
      { t: 8, p: [-2.2, 1.7, 4.2], l: [0, 1.5, 0], fov: 30, roll: -0.02, hap: 'tap' },
      { t: 12, p: [0.3, 1.55, 3.6], l: [0, 1.5, 0], fov: 28, ease: 'settle' },
      { t: 15, p: [0, 2.2, 7.4], l: [0, 1.5, 0], fov: 42, ease: 'settle', hap: 'scene' }], { speed: Number(sv('camera.filmSpeed', 1)) || 1 });
  }).catch(function (e) { console.warn('yah-boy cine rig not loaded: ' + e.message); });
  return API;
});
