/* DR. WONDER environment v2: the water city (Banna, 18 Nov 2026). PROPOSED draft for Tarek's review, not approved, not run.
   Built from Tarek's reference image (i.pinimg.com/736x/54/c2/ff/54c2ffdc3dd45fbe1334ac0bc5468dc5.jpg, opened 18 Nov 2026):
   a soft future city on glowing water. Back: a hazy skyline with three tall towers, one carrying a shield emblem. Middle: a wide
   curved central hall with a glass dome, a left island (house, glass globe, coin, small robot), a right island (house, round badge).
   Front: a jewel ring half sunk in the water, a voxel dog on a pad, a voxel egg, two voxel cushions, a flying courier overhead.
   Layout, shapes and camera reading follow the reference. COLOUR DOES NOT: the reference's pastel palette uses hues the stage
   palette gate bans and the Dr. Wonder brief locks out (see BN_dr-wonder/BUILD_RECORD_v2.md). Every colour here is a blend of the
   stage tokens only. The reference's hazard trefoil on the egg and cushion is replaced by a question mark
   (a child platform guided by questions). The garbled text in the reference is not copied.
   Link to the main sphere: the stage draws the live wire to this group's origin; a conduit carries it down into the hall dome.
   No lights, no textures, no network, no storage, no DOM. Reduced motion: everything stands still. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(); ctx.group.add(root);
  root.position.y = -1.2;   // the water lies below the wire; the stage wire lands at (0, 1.2, 0) in this root's space
  var geos = [], mats = [];
  function own(x) { (x.isMaterial ? mats : geos).push(x); return x; }
  var still = false; try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e0) {}
  var CYAN = 0x5ee1ff, ICE = 0xb4ddff, COBALT = 0x3a6fb0, SURFACE = 0x142632, AMBER = 0xffb454, RED = 0xff7d86, TEXT = 0xeef4f7, DIM = 0x9fb3c2;
  var COL = { done: CYAN, working: CYAN, asking: AMBER, stopped: ICE, blocked: RED, next: ICE };
  var HEX = { done: '#5ee1ff', working: '#5ee1ff', asking: '#ffb454', stopped: '#b4ddff', blocked: '#ff7d86', next: '#b4ddff' };
  var WORD = { done: 'DONE', working: 'WORKING', asking: 'NEEDS TAREK', stopped: 'STOPPED', blocked: 'BLOCKED', next: 'NEXT' };
  var PI = Math.PI;

  // ---------- colours: only blends of the stage tokens ----------
  function mix(a, b, k) { return new T.Color(a).lerp(new T.Color(b), k); }
  var cCyan = new T.Color(CYAN), cIce = new T.Color(ICE), cText = new T.Color(TEXT), cCobalt = new T.Color(COBALT);
  var WHITE = mix(ICE, TEXT, 0.65), WALL = mix(ICE, TEXT, 0.3), GROUND = mix(SURFACE, COBALT, 0.55), LAWN = mix(COBALT, CYAN, 0.32),
    DARK = mix(SURFACE, DIM, 0.3), HAZE = mix(COBALT, ICE, 0.55), LEAF = mix(SURFACE, CYAN, 0.45), TOWER = mix(COBALT, ICE, 0.45);
  var seed = 39; function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function jit(col, k) { return col.clone().lerp(cText, rnd() * k); }

  // ---------- two baked meshes carry almost the whole city: a soft-lit one and a self-lit one ----------
  var VS = 'attribute vec3 aC; varying vec3 vC; varying vec3 vN; varying vec3 vP; void main(){ vC = aC; vN = normalize((modelMatrix * vec4(normal, 0.0)).xyz); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  var matteM = own(new T.ShaderMaterial({ uniforms: { uHaze: { value: HAZE.clone() } }, vertexShader: VS,
    fragmentShader: 'uniform vec3 uHaze; varying vec3 vC; varying vec3 vN; varying vec3 vP; void main(){ vec3 n = normalize(vN); float k = 0.5 + 0.5 * dot(n, normalize(vec3(-0.4, 0.8, 0.45))); vec3 c = vC * (0.38 + 0.72 * k) + uHaze * 0.07 * max(n.y, 0.0); float h = smoothstep(2.7, 4.4, length(vP.xz)) * 0.5; gl_FragColor = vec4(mix(c, uHaze, h), 1.0); }' }));
  var glowM = own(new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec3 vC; varying vec3 vN; varying vec3 vP; void main(){ gl_FragColor = vec4(vC, 1.0); }' }));
  function glass(hex, base, rim) {
    return own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      uniforms: { uC: { value: new T.Color(hex) }, uB: { value: base }, uR: { value: rim } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uC; uniform float uB; uniform float uR; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0); gl_FragColor = vec4(uC * (uB + uR * f), 1.0); }' }));
  }
  function lineMat(hex, op) { return own(new T.LineBasicMaterial({ color: hex, transparent: true, opacity: op })); }

  var _e = new T.Euler(), _q = new T.Quaternion();
  function M(x, y, z, ry, sx, sy, sz, rx, rz) { _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); return new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), _q, new T.Vector3(sx || 1, sy || 1, sz || 1)); }
  function at(P, m) { return P.clone().multiply(m); }
  function Batch() { return { p: [], n: [], c: [] }; }
  function put(b, geo, m, col) {
    var g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose();
    if (m) g.applyMatrix4(m);
    var P = g.attributes.position.array, N = g.attributes.normal.array, c = (col && col.isColor) ? col : new T.Color(col), i;
    for (i = 0; i < P.length; i += 3) { b.p.push(P[i], P[i + 1], P[i + 2]); b.n.push(N[i], N[i + 1], N[i + 2]); b.c.push(c.r, c.g, c.b); }
    g.dispose();
  }
  function box(b, w, h, d, m, col) { put(b, new T.BoxGeometry(w, h, d), m, col); }
  function cyl(b, rt, rb, h, seg, m, col) { put(b, new T.CylinderGeometry(rt, rb, h, seg), m, col); }
  function bake(b, mat) {
    var g = own(new T.BufferGeometry());
    g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(b.c, 3));
    return new T.Mesh(g, mat);
  }
  function vox(b, cells, s, PM) { cells.forEach(function (c) { box(b, s * 0.95, s * 0.95, s * 0.95, at(PM, M(c[0] * s, c[1] * s, c[2] * s)), c[3]); }); }
  var S = Batch(), G = Batch();   // S: soft-lit solids, G: self-lit strips, windows and gems

  // ---------- the sky haze behind the skyline (the reference's bright sky, in ice light) ----------
  var skyM = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending,
    uniforms: { uA: { value: cIce.clone() }, uB: { value: cCobalt.clone() } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uA; uniform vec3 uB; varying vec2 vU; void main(){ float e = smoothstep(0.0, 0.2, vU.x) * smoothstep(1.0, 0.8, vU.x); float g = pow(1.0 - vU.y, 2.2); gl_FragColor = vec4(mix(uB, uA, g) * g * 0.5 * e, 1.0); }' }));
  var sky = new T.Mesh(own(new T.CylinderGeometry(4.36, 4.36, 4.2, 48, 1, true, PI * 0.45, PI * 1.1)), skyM);
  sky.position.y = 2.1; sky.renderOrder = -2; sky.userData.noPick = true; root.add(sky);

  // ---------- the water: glowing, slow ripples, rings spreading from the jewel ring and the egg ----------
  var waterM = own(new T.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uDeep: { value: mix(SURFACE, COBALT, 0.45) }, uShal: { value: mix(COBALT, CYAN, 0.55) }, uHaze: { value: HAZE.clone() }, uGlow: { value: cCyan.clone() },
      uR1: { value: new T.Vector2(-0.2, -2.0) }, uR2: { value: new T.Vector2(2.05, -2.45) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uT; uniform vec3 uDeep; uniform vec3 uShal; uniform vec3 uHaze; uniform vec3 uGlow; uniform vec2 uR1; uniform vec2 uR2; varying vec3 vP;' +
      'float rip(vec2 c, float t){ float d = length(vP.xy - c); return sin(d * 15.0 - t * 2.0) * exp(-d * 1.5); }' +
      'void main(){ float r = length(vP.xy) / 4.3; float w = sin(vP.x * 3.1 + uT * 0.6) * sin(vP.y * 4.3 - uT * 0.5) * 0.5 + 0.5;' +
      ' float rp = rip(uR1, uT) + 0.7 * rip(uR2, uT + 1.3); vec3 c = mix(uDeep, uShal, clamp(0.28 + 0.2 * w + 0.22 * rp, 0.0, 1.0));' +
      ' c = mix(c, uHaze, 0.32 * smoothstep(-1.0, 4.0, vP.y)); c += uGlow * 0.1 * max(rp, 0.0);' +
      ' gl_FragColor = vec4(c, smoothstep(1.0, 0.84, r) * 0.95); }' }));
  var water = new T.Mesh(own(new T.CircleGeometry(4.3, 72)), waterM); water.rotation.x = -PI / 2; water.renderOrder = -1; root.add(water);

  // ---------- the skyline: a dense arc of soft towers, each with a lit strip ----------
  var HERO = [[1.5, -3.1], [2.75, -2.6], [-3.3, -1.9]];
  for (var ti = 0; ti < 34; ti++) {
    var ta = PI * (0.14 + 0.72 * (ti + rnd() * 0.8) / 34), tR = 3.45 + rnd() * 0.7, tx = tR * Math.cos(ta), tz = -tR * Math.sin(ta);
    var tw = 0.22 + rnd() * 0.24, td = 0.2 + rnd() * 0.2, th = 0.7 + rnd() * rnd() * 2.0 + (ti % 5 === 0 ? 0.7 : 0), tk = rnd(), clash = false;
    HERO.forEach(function (h) { if (Math.abs(h[0] - tx) < 0.6 && Math.abs(h[1] - tz) < 0.6) clash = true; });
    if (clash) continue;
    var TM0 = M(tx, 0, tz, Math.atan2(tx, tz));
    box(S, tw, th, td, at(TM0, M(0, th / 2, 0)), mix(COBALT, ICE, 0.25 + tk * 0.5));
    if (tk > 0.25) box(G, 0.03, th * (0.3 + 0.4 * rnd()), 0.02, at(TM0, M((rnd() - 0.5) * tw * 0.6, th * 0.55, -td / 2 - 0.006)), tk > 0.6 ? cCyan : cIce);
    if (tk > 0.7) cyl(S, 0.012, 0.012, 0.3, 5, at(TM0, M(0, th + 0.15, 0)), WHITE);
  }
  // hero tower A, right of centre: the tallest, with the shield emblem (station 7 lives here)
  var TA = M(1.5, 0, -3.1, Math.atan2(1.5, -3.1));
  box(S, 0.62, 3.3, 0.5, at(TA, M(0, 1.65, 0)), TOWER); box(S, 0.4, 0.25, 0.34, at(TA, M(0, 3.42, 0)), WHITE);
  [-0.31, 0.31].forEach(function (sx) { box(G, 0.028, 3.2, 0.028, at(TA, M(sx, 1.65, -0.25)), cCyan); });
  cyl(G, 0.18, 0.18, 0.02, 6, at(TA, M(0, 2.72, -0.262, 0, 1, 1, 1, PI / 2)), cIce);
  box(G, 0.2, 0.055, 0.012, at(TA, M(0, 2.72, -0.28)), cCobalt); box(G, 0.055, 0.2, 0.012, at(TA, M(0, 2.72, -0.28)), cCobalt);
  box(G, 0.3, 0.9, 0.012, at(TA, M(0, 1.5, -0.256)), mix(COBALT, CYAN, 0.35));
  // hero tower B, far right: banded
  var TB = M(2.75, 0, -2.6, Math.atan2(2.75, -2.6));
  box(S, 0.55, 2.7, 0.5, at(TB, M(0, 1.35, 0)), mix(COBALT, ICE, 0.6)); box(S, 0.3, 0.3, 0.3, at(TB, M(0, 2.85, 0)), TOWER);
  for (var bi = 0; bi < 5; bi++) box(G, 0.56, 0.03, 0.02, at(TB, M(0, 0.8 + bi * 0.4, -0.25)), bi % 2 ? cIce : cCyan);
  // hero tower C, far left
  var TC = M(-3.3, 0, -1.9, Math.atan2(-3.3, -1.9));
  box(S, 0.6, 1.9, 0.55, at(TC, M(0, 0.95, 0)), mix(COBALT, ICE, 0.65)); box(G, 0.3, 0.5, 0.02, at(TC, M(0, 1.3, -0.28)), cCyan);
  box(G, 0.028, 1.8, 0.028, at(TC, M(0.3, 0.95, -0.275)), cIce);

  function tree(x, y, z, s) {
    cyl(S, 0.02 * s, 0.025 * s, 0.14 * s, 5, M(x, y + 0.07 * s, z), DARK);
    put(S, new T.IcosahedronGeometry(0.13 * s, 0), M(x, y + 0.22 * s, z, rnd() * 3), jit(LEAF, 0.12));
    put(S, new T.IcosahedronGeometry(0.09 * s, 0), M(x + 0.07 * s, y + 0.16 * s, z + 0.04 * s, rnd() * 3), jit(LEAF, 0.12));
  }

  // ---------- the central hall: wide, low and curved, with a glass dome (station 3; the main sphere's wire comes in here) ----------
  var HX = 0.5, HZ = -1.3;
  cyl(S, 1.25, 1.3, 0.1, 40, M(HX, 0.05, HZ, 0, 1.5, 1, 0.85), GROUND);
  cyl(S, 1.2, 1.2, 0.02, 40, M(HX, 0.11, HZ, 0, 1.5, 1, 0.85), LAWN);
  cyl(S, 1.0, 1.0, 0.32, 40, M(HX, 0.28, HZ, 0, 1.45, 1, 0.72), WALL);
  cyl(G, 1.006, 1.006, 0.035, 40, M(HX, 0.19, HZ, 0, 1.45, 1, 0.72), cCyan);
  put(G, new T.CylinderGeometry(1.008, 1.008, 0.09, 24, 1, true, -0.6, 1.2), M(HX, 0.34, HZ, 0, 1.45, 1, 0.72), cText);   // the sign band on the front
  cyl(S, 1.03, 1.03, 0.03, 40, M(HX, 0.455, HZ, 0, 1.45, 1, 0.72), WHITE);
  cyl(S, 0.78, 0.8, 0.2, 40, M(HX + 0.15, 0.57, HZ - 0.05, 0, 1.35, 1, 0.7), WHITE);
  cyl(G, 0.8, 0.8, 0.025, 40, M(HX + 0.15, 0.56, HZ - 0.05, 0, 1.35, 1, 0.7), cIce);
  var DOMEX = HX - 0.35, DOMEY = 0.67, DOMEZ = HZ - 0.02;
  put(S, new T.TorusGeometry(0.4, 0.025, 6, 40), M(DOMEX, DOMEY + 0.01, DOMEZ, 0, 1, 1, 1, PI / 2), WHITE);
  var dome = new T.Mesh(own(new T.SphereGeometry(0.4, 32, 16, 0, PI * 2, 0, PI / 2)), glass(ICE, 0.12, 0.85)); dome.position.set(DOMEX, DOMEY, DOMEZ); root.add(dome);
  var core = new T.Mesh(own(new T.OctahedronGeometry(0.12, 0)), own(new T.MeshBasicMaterial({ color: CYAN }))); core.position.set(DOMEX, DOMEY + 0.19, DOMEZ); root.add(core);
  box(S, 0.2, 0.06, 0.1, M(-0.3, 0.15, -0.55, 0.3), WHITE); box(S, 0.1, 0.04, 0.09, M(-0.3, 0.2, -0.55, 0.3), DARK);            // the small car
  box(S, 0.08, 0.08, 0.08, M(0.0, 0.16, -0.45), cText); box(S, 0.06, 0.06, 0.06, M(0.0, 0.23, -0.45), cText);                    // the small critter
  box(S, 0.02, 0.03, 0.02, M(-0.02, 0.275, -0.45), cText); box(S, 0.02, 0.03, 0.02, M(0.02, 0.275, -0.45), cText);
  tree(1.7, 0.12, -0.75, 1); tree(1.95, 0.12, -1.1, 0.8); tree(-0.9, 0.12, -1.0, 0.9); tree(0.9, 0.12, -0.5, 0.7);

  // ---------- the left island: a house, a glass globe, a coin and a small robot (stations 1 and 2) ----------
  var LX = -2.5, LZ = 0.3;
  cyl(S, 0.95, 1.0, 0.12, 36, M(LX, 0.06, LZ, 0, 1.2, 1, 1), GROUND); cyl(S, 0.9, 0.9, 0.02, 36, M(LX, 0.13, LZ, 0, 1.2, 1, 1), LAWN);
  var LH = M(-2.8, 0.14, 0.15, 0.25);
  box(S, 0.9, 0.5, 0.6, at(LH, M(0, 0.25, 0)), WALL); box(S, 1.0, 0.05, 0.7, at(LH, M(0, 0.525, 0)), WHITE);
  box(S, 0.5, 0.3, 0.02, at(LH, M(0.1, 0.25, 0.305)), DARK); box(G, 0.46, 0.05, 0.02, at(LH, M(0.1, 0.13, 0.312)), cIce);
  box(G, 0.03, 0.3, 0.02, at(LH, M(-0.32, 0.25, 0.306)), cCyan); box(G, 0.03, 0.3, 0.02, at(LH, M(-0.39, 0.25, 0.306)), cCyan);
  box(S, 0.3, 0.03, 0.12, at(LH, M(0.1, 0.015, 0.38)), WHITE); box(S, 0.3, 0.02, 0.12, at(LH, M(0.1, 0.0, 0.5)), WHITE);
  var GLX = -1.75, GLZ = -0.2;
  cyl(S, 0.16, 0.2, 0.14, 20, M(GLX, 0.21, GLZ), WHITE);
  var globe = new T.Mesh(own(new T.SphereGeometry(0.34, 32, 20)), glass(ICE, 0.1, 0.9)); globe.position.set(GLX, 0.6, GLZ); root.add(globe);
  box(G, 0.16, 0.2, 0.02, M(GLX, 0.6, GLZ, 0.4), cIce);
  cyl(S, 0.2, 0.2, 0.05, 28, M(-1.75, 0.36, 0.8, 0, 1, 1, 1, PI / 2, 0.3), WHITE); cyl(G, 0.14, 0.14, 0.056, 28, M(-1.75, 0.36, 0.8, 0, 1, 1, 1, PI / 2, 0.3), mix(ICE, CYAN, 0.4));   // the coin
  var RB = M(-2.05, 0.14, 0.95, 0.5);                                                                                               // the small robot
  box(S, 0.04, 0.08, 0.05, at(RB, M(-0.035, 0.04, 0)), WHITE); box(S, 0.04, 0.08, 0.05, at(RB, M(0.035, 0.04, 0)), WHITE);
  box(S, 0.13, 0.15, 0.1, at(RB, M(0, 0.155, 0)), WHITE); box(S, 0.11, 0.1, 0.1, at(RB, M(0, 0.29, 0)), cText);
  box(G, 0.075, 0.025, 0.012, at(RB, M(0, 0.3, 0.052)), cCyan); box(S, 0.03, 0.11, 0.04, at(RB, M(-0.085, 0.16, 0)), DARK); box(S, 0.03, 0.11, 0.04, at(RB, M(0.085, 0.16, 0)), DARK);
  tree(-3.2, 0.14, 0.75, 1); tree(-3.35, 0.14, 0.1, 0.9); tree(-2.2, 0.14, -0.35, 0.8); tree(-1.95, 0.14, 0.3, 0.7);

  // ---------- the right island: a house with lit strips and a round badge on the water (station 4) ----------
  var RX = 2.75, RZ = -0.4;
  cyl(S, 0.95, 1.0, 0.12, 36, M(RX, 0.06, RZ), GROUND); cyl(S, 0.9, 0.9, 0.02, 36, M(RX, 0.13, RZ), LAWN);
  var RH = M(2.9, 0.14, -0.6, -0.3);
  box(S, 1.0, 0.55, 0.7, at(RH, M(0, 0.275, 0)), WALL); box(S, 1.1, 0.05, 0.8, at(RH, M(0, 0.575, 0)), WHITE);
  box(S, 0.4, 0.35, 0.4, at(RH, M(-0.6, 0.175, 0.2)), WHITE);
  box(S, 0.45, 0.3, 0.02, at(RH, M(0.15, 0.28, 0.355)), DARK); box(G, 0.4, 0.05, 0.02, at(RH, M(0.15, 0.16, 0.362)), cIce);
  box(G, 0.03, 0.34, 0.02, at(RH, M(-0.2, 0.28, 0.356)), cCyan); box(G, 0.03, 0.34, 0.02, at(RH, M(-0.27, 0.28, 0.356)), cCyan);
  box(G, 0.02, 0.2, 0.03, at(RH, M(-0.805, 0.2, 0.2)), cCyan);
  box(S, 0.3, 0.03, 0.12, at(RH, M(0.15, 0.015, 0.43)), WHITE);
  tree(3.4, 0.14, 0.1, 1); tree(2.1, 0.14, -0.95, 0.9); tree(2.15, 0.14, 0.2, 0.8);
  cyl(S, 0.03, 0.03, 0.2, 8, M(3.3, 0.1, 1.0), WHITE);                                                                              // the round badge
  cyl(S, 0.3, 0.3, 0.06, 32, M(3.3, 0.48, 1.0, 0, 1, 1, 1, PI / 2, 0.5), mix(COBALT, ICE, 0.3));
  cyl(G, 0.2, 0.2, 0.066, 32, M(3.3, 0.48, 1.0, 0, 1, 1, 1, PI / 2, 0.5), mix(COBALT, CYAN, 0.5));
  cyl(G, 0.09, 0.09, 0.072, 20, M(3.3, 0.48, 1.0, 0, 1, 1, 1, PI / 2, 0.5), cText);

  // ---------- the voxel dog on its pad (station 5) ----------
  var DP = M(1.9, 0, 0.9, 0.1);
  box(S, 1.15, 0.08, 0.95, at(DP, M(0, 0.04, 0)), WHITE); box(G, 1.15, 0.012, 0.02, at(DP, M(0, 0.05, 0.48)), cCyan); box(G, 0.02, 0.012, 0.95, at(DP, M(-0.58, 0.05, 0)), cCyan);
  var DOGC = mix(CYAN, TEXT, 0.3), dog = [], dx, dy, dz;
  for (dx = 0; dx <= 5; dx++) for (dy = 2; dy <= 4; dy++) for (dz = 0; dz <= 2; dz++) dog.push([dx, dy, dz, jit(DOGC, 0.25)]);
  [0, 5].forEach(function (lx) { [0, 2].forEach(function (lz) { dog.push([lx, 0, lz, jit(DOGC, 0.2)]); dog.push([lx, 1, lz, jit(DOGC, 0.2)]); }); });
  for (dx = -3; dx <= -1; dx++) for (dy = 3; dy <= 5; dy++) for (dz = 0; dz <= 2; dz++) dog.push([dx, dy, dz, (dx === -3 && dy === 4 && dz !== 1) ? DARK : jit(DOGC, 0.25)]);
  dog.push([-2, 6, 0, DOGC], [-2, 6, 2, DOGC], [-4, 3, 1, DARK], [6, 4, 1, DOGC], [6, 5, 1, DOGC]);
  dog.forEach(function (c) { c[0] -= 1.5; c[2] -= 1; });
  vox(S, dog, 0.085, M(1.9, 0.12, 0.9, 0.4));

  // ---------- the voxel egg and the two voxel cushions in the foreground ----------
  var QM = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'];   // a question mark, in place of the reference's hazard sign
  function qAt(col, row) { return row >= 0 && row < 7 && col >= 0 && col < 5 && QM[row].charAt(col) === '#'; }
  function inEgg(x, y, z) { return (x * x) / 22.1 + (y * y) / 38.4 + (z * z) / 22.1 <= 1; }
  var EGGA = mix(TEXT, CYAN, 0.3), EGGB = mix(COBALT, ICE, 0.25), egg = [], ex, ey, ez;
  for (ex = -5; ex <= 5; ex++) for (ey = -6; ey <= 6; ey++) for (ez = -5; ez <= 5; ez++) {
    if (!inEgg(ex, ey, ez)) continue;
    if (inEgg(ex + 1, ey, ez) && inEgg(ex - 1, ey, ez) && inEgg(ex, ey + 1, ez) && inEgg(ex, ey - 1, ez) && inEgg(ex, ey, ez + 1) && inEgg(ex, ey, ez - 1)) continue;
    var mark = ez > 0 && !inEgg(ex, ey, ez + 1) && qAt(ex + 2, 3 - ey);
    egg.push([ex, ey, ez, mark ? cCobalt : (ey < -3 ? jit(EGGB, 0.2) : jit(EGGA, 0.3))]);
  }
  vox(S, egg, 0.075, M(2.05, 0.3, 2.45, -0.35));
  var CUSH = mix(COBALT, ICE, 0.4), cush = [], cx, cz;
  for (cx = -4; cx <= 4; cx++) for (cz = -4; cz <= 4; cz++) {
    if (Math.abs(cx) + Math.abs(cz) > 6) continue;
    cush.push([cx, 0, cz, jit(CUSH, 0.25)]);
    if (Math.abs(cx) <= 3 && Math.abs(cz) <= 3 && Math.abs(cx) + Math.abs(cz) < 6) cush.push([cx, 1, cz, jit(CUSH, 0.35)]);
  }
  vox(S, cush, 0.085, M(-2.6, 0.08, 2.35, 0.5, 1, 1, 1, 0, 0.1));
  var PADC = mix(SURFACE, COBALT, 0.6), pad2 = [];
  for (cx = -3; cx <= 3; cx++) for (cz = -4; cz <= 4; cz++) pad2.push([cx, 0, cz, qAt(cx + 2, cz + 3) ? EGGA : jit(PADC, 0.15)]);
  vox(S, pad2, 0.085, M(-1.55, 0.03, 3.2, -0.3));

  // ---------- the jewel ring, half sunk in the water (station 6; the reference's jewel, in cyan glass) ----------
  var JX = -0.2, JY = 0.2, JZ = 2.0, JR = 0.72;
  put(S, new T.TorusGeometry(JR, 0.035, 8, 64), M(JX, JY + 0.17, JZ, 0, 1, 1, 1, PI / 2), WHITE);
  put(S, new T.TorusGeometry(JR, 0.035, 8, 64), M(JX, JY - 0.17, JZ, 0, 1, 1, 1, PI / 2), WHITE);
  var band = new T.Mesh(own(new T.CylinderGeometry(JR, JR, 0.34, 64, 1, true)), glass(CYAN, 0.24, 0.8)); band.position.set(JX, JY, JZ); root.add(band);
  var inner = new T.Mesh(own(new T.CylinderGeometry(JR - 0.08, JR - 0.08, 0.3, 64, 1, true)), glass(ICE, 0.06, 0.35)); inner.position.set(JX, JY, JZ); root.add(inner);
  for (var gi = 1; gi < 16; gi++) { var ga = gi / 16 * PI * 2;
    put(G, new T.OctahedronGeometry(0.062, 0), M(JX + Math.sin(ga) * (JR + 0.02), JY, JZ + Math.cos(ga) * (JR + 0.02), ga), mix(CYAN, TEXT, 0.18));
    cyl(S, 0.075, 0.075, 0.02, 10, M(JX + Math.sin(ga) * (JR - 0.005), JY, JZ + Math.cos(ga) * (JR - 0.005), 0, 1, 1, 1, PI / 2, -ga), WHITE); }
  for (var pi2 = 0; pi2 < 44; pi2++) { var pa = pi2 / 44 * PI * 2; put(G, new T.OctahedronGeometry(0.022, 0), M(JX + Math.sin(pa) * JR, JY + 0.205, JZ + Math.cos(pa) * JR), cText); }
  [[-0.19, 0], [0.19, 0], [0, 0.15], [0, -0.15]].forEach(function (o) { box(S, o[0] ? 0.03 : 0.38, o[0] ? 0.33 : 0.03, 0.05, M(JX + o[0], JY + o[1], JZ + JR + 0.03), WHITE); });
  var gemG = own(new T.OctahedronGeometry(0.17, 0)), gem = new T.Group(); gem.position.set(JX, JY, JZ + JR + 0.06); gem.scale.set(1, 0.8, 0.7); root.add(gem);
  gem.add(new T.Mesh(gemG, glass(CYAN, 0.4, 0.9))); gem.add(new T.LineSegments(own(new T.EdgesGeometry(gemG)), lineMat(TEXT, 0.9)));

  // ---------- light lines on the water and two glass panels, as in the reference ----------
  box(G, 2.2, 0.01, 0.03, M(-2.9, 0.012, 1.75, 0.12), cCyan); box(G, 1.8, 0.01, 0.03, M(2.9, 0.012, 2.6, -0.5), cCyan); box(G, 1.6, 0.01, 0.025, M(-0.7, 0.012, 0.6), cIce);
  var panG = new T.BoxGeometry(0.7, 0.02, 0.5), panM = glass(ICE, 0.1, 0.5), panL = lineMat(ICE, 0.6); own(panG); var panE = own(new T.EdgesGeometry(panG));
  [[3.05, 1.75, 0.3], [2.3, 3.2, -0.2]].forEach(function (p) { var pm = new T.Mesh(panG, panM); pm.position.set(p[0], 0.03, p[1]); pm.rotation.y = p[2]; root.add(pm);
    var pe = new T.LineSegments(panE, panL); pe.position.copy(pm.position); pe.rotation.copy(pm.rotation); root.add(pe); });

  var city = bake(S, matteM), lights = bake(G, glowM); root.add(city); root.add(lights);

  // ---------- the flying courier overhead (the reference's flying creature; it carries a light, not a needle) ----------
  var CS = Batch(), CG = Batch(), CDARK = mix(SURFACE, DIM, 0.45);
  put(CS, new T.SphereGeometry(0.2, 20, 14), M(0, 0, 0, 0, 1.35, 1, 1), CDARK); put(CS, new T.SphereGeometry(0.14, 18, 12), M(-0.3, 0.07, 0), CDARK);
  [-0.07, 0.07].forEach(function (z) { put(CS, new T.ConeGeometry(0.045, 0.1, 6), M(-0.33, 0.21, z), CDARK); box(CG, 0.012, 0.03, 0.035, M(-0.432, 0.09, z * 0.75), cCyan); });
  [[-0.14, -0.08], [-0.14, 0.08], [0.14, -0.08], [0.14, 0.08]].forEach(function (l) { cyl(CS, 0.04, 0.035, 0.1, 8, M(l[0], -0.2, l[1]), CDARK); });
  for (var si = 0; si < 5; si++) box(CS, 0.065, 0.065, 0.065, M(0.3 + si * 0.065, 0.04 + si * 0.05, 0, 0, 1, 1, 1, 0, 0.6), si % 2 ? WHITE : CDARK);
  cyl(CS, 0.018, 0.018, 0.34, 8, M(-0.44, -0.1, 0.13, 0, 1, 1, 1, 0, PI / 2), WHITE); put(CG, new T.OctahedronGeometry(0.05, 0), M(-0.65, -0.1, 0.13), cCyan);
  var courier = new T.Group(); courier.add(bake(CS, matteM)); courier.add(bake(CG, glowM)); courier.position.set(0.35, 2.6, -0.35); courier.rotation.y = -0.25; root.add(courier);

  // ---------- the link with the main sphere: the stage wire lands at this group's origin; this conduit runs it into the hall dome ----------
  var link = new T.CatmullRomCurve3([new T.Vector3(0, 1.2, 0), new T.Vector3(0.06, 1.55, -0.7), new T.Vector3(DOMEX, DOMEY + 0.4, DOMEZ), new T.Vector3(DOMEX, DOMEY + 0.19, DOMEZ)], false, 'catmullrom', 0.4);
  root.add(new T.Mesh(own(new T.TubeGeometry(link, 64, 0.022, 6, false)), own(new T.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.75 }))));
  var bead = new T.Mesh(own(new T.OctahedronGeometry(0.06, 0)), own(new T.MeshBasicMaterial({ color: TEXT }))); bead.position.copy(link.getPointAt(0.5)); root.add(bead);

  // ---------- the title, top left as in the reference ----------
  var sign = ctx.card('Dr. Wonder', 'A learning city for children, guided by questions. Proposed draft: no child screen is built or approved yet.', { kicker: 'HAMZA SYSTEMS FACTORY', w: 1.8, h: 0.95 });
  sign.position.set(-2.5, 3.1, -1.7); root.add(sign);

  // ---------- seven stations: one landmark per build step, a dock light on the water, a card above ----------
  var wf = ctx.env.workflow || [];
  var DEF = [
    { t: 'Source audit', d: 'Open every input. Name what is missing.', b: [-2.2, 0.03, 1.5], c: [-2.9, 1.3, 0.2] },
    { t: 'Guardian and privacy model', d: 'Age bands, consent, the real guardian gate.', b: [-1.05, 0.03, -0.2], c: [-1.75, 1.55, -0.2] },
    { t: 'Learning path', d: 'D01 to D09 with the 12 screens. Hints, never the answer.', b: [0.3, 0.03, -0.05], c: [1.1, 1.75, -1.3] },
    { t: 'Screens and assets', d: '12 tactile screens, each with a visible reward.', b: [1.6, 0.03, -0.1], c: [2.95, 1.45, -0.6] },
    { t: 'Build on the shared engine', d: 'Sound and haptics on, guardian switch, fallbacks.', b: [1.15, 0.03, 0.9], c: [1.9, 1.5, 0.9] },
    { t: 'Real tablet test', d: 'PASS, FAIL, BLOCKED or NOT TESTED per check.', b: [0.75, 0.03, 1.95], c: [-0.2, 1.05, 2.0] },
    { t: 'Audit and Tarek\'s approval', d: 'Prepared only. Nothing deploys without Tarek.', b: [1.5, 3.0, -3.1], c: [1.5, 3.95, -3.1], r: 0.5 }
  ];
  var CW = 1.05, CH = 0.6, stations = [];
  function kickOf(n, state, agent) { return n + '  ' + WORD[state] + (agent ? '  ·  ' + String(agent).toUpperCase() : ''); }
  DEF.forEach(function (s, i) {
    var n = i + 1, w = wf[i] || {}, title = w.title || s.t, state = ctx.stepState(n);
    var bm = own(new T.MeshBasicMaterial({ color: COL[state] || ICE, transparent: true, opacity: 0.95 }));
    var beacon = new T.Mesh(own(new T.TorusGeometry(s.r || 0.17, 0.016, 6, 40)), bm); beacon.rotation.x = PI / 2; beacon.position.set(s.b[0], s.b[1], s.b[2]); root.add(beacon);
    var card = ctx.card(title, s.d, { kicker: kickOf(n, state, w.agent), kickColor: HEX[state], w: CW, h: CH });
    card.position.set(s.c[0], s.c[1], s.c[2]); root.add(card);
    var meta = { title: title, detail: w.detail || s.d };
    if (ctx.phase) { ctx.phase(beacon, [n], meta); ctx.phase(card, [n], meta); }
    stations.push({ n: n, title: title, d: s.d, agent: w.agent, state: state, mat: bm, beacon: beacon, card: card });
  });
  // the route across the water, dock light to dock light, then up to the shield tower; one marker travels it
  var pts = DEF.slice(0, 6).map(function (s) { return new T.Vector3(s.b[0], 0.03, s.b[2]); });
  pts.push(new T.Vector3(1.2, 2.1, -0.4), new T.Vector3(1.42, 3.0, -2.6));
  var curve = new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.4);
  root.add(new T.Mesh(own(new T.TubeGeometry(curve, 160, 0.016, 6, false)), own(new T.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.5 }))));
  var marker = new T.Mesh(own(new T.OctahedronGeometry(0.07, 0)), own(new T.MeshBasicMaterial({ color: TEXT }))); marker.position.copy(curve.getPointAt(0)); root.add(marker);

  var cards = stations.map(function (s) { return s.card; }).concat([sign]);
  function dropCard(c) { try { if (c.userData.glassDispose) c.userData.glassDispose(); if (c.material.map) c.material.map.dispose(); c.material.dispose(); c.geometry.dispose(); } catch (e1) {} }

  // ---------- every frame ----------
  var camW = new T.Vector3(), poll = 0;
  return {
    focusY: 0.2,
    update: function (dt, t) {
      ctx.camera.getWorldPosition(camW);
      cards.forEach(function (c) { c.lookAt(camW); });
      poll += dt;
      if (poll > 1) { poll = 0; stations.forEach(function (s) {
        var ns = ctx.stepState(s.n); if (ns === s.state) return; s.state = ns; s.mat.color.setHex(COL[ns] || ICE);
        if (s.card.userData.repaint) s.card.userData.repaint(s.title, s.d, { kicker: kickOf(s.n, ns, s.agent), kickColor: HEX[ns], w: CW, h: CH });
      }); }
      stations.forEach(function (s) {
        var live = s.state === 'working' || s.state === 'asking', p = (live && !still) ? Math.abs(Math.sin(t * 2.4)) : 0;
        s.mat.opacity = s.state === 'next' ? 0.45 : (live && !still ? 0.6 + 0.4 * p : 0.95);
        s.beacon.scale.setScalar(1 + 0.25 * p);
      });
      if (still) return;
      waterM.uniforms.uT.value = t;
      gem.rotation.y += dt * 0.5; core.rotation.y += dt * 0.7;
      courier.position.y = 2.6 + 0.08 * Math.sin(t * 1.3); courier.rotation.z = 0.06 * Math.sin(t * 0.9);
      marker.position.copy(curve.getPointAt((t * 0.04) % 1)); marker.rotation.y += dt * 1.2;
      bead.position.copy(link.getPointAt((t * 0.3) % 1));
    },
    dispose: function () {
      cards.forEach(dropCard);
      ctx.group.remove(root);
      geos.forEach(function (g) { try { g.dispose(); } catch (e2) {} });
      mats.forEach(function (m) { try { m.dispose(); } catch (e3) {} });
    }
  };
});
