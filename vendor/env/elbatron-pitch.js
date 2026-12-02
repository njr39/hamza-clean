/* El Batron Talent, PITCH COPY (Banna, 2 Dec 2026): an independent instance of elbatron-talent.js for Pitch Studio, same pattern as unmade-pitch. The original file is untouched. Lead agent: Samna. */
/* EL BATRON TALENT environment (17 Nov 2026). The building is the concrete grain silo of the reference Tarek chose
   (Marwan Pablo, "Ghaba"): a forest of square columns, a great pier under crossed beams, a broken roof, a crown of arched
   windows over Cairo at golden hour, and a back hall cut by white light shafts. Architecture and camera rhythm only:
   no frame of the video is used. Scene grade is warm on purpose (Tarek, 17 Nov: "1-A"); the stage interface keeps its palette.
   Lighting is baked into vertex colours and additive shafts, so nothing here lights the rest of the stage and phones stay smooth.
   The camera film (31 s, five beats, one continuous take: the cut at 0:20 became a drop through the roof hatch) plays on arrival. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(); ctx.group.add(root);
  var geos = [], mats = [], disposed = false;
  function own(x) { (x.isMaterial ? mats : geos).push(x); return x; }
  var still = false; try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e0) {}
  var CYAN = 0x5ee1ff, AMBER = 0xffb454, RED = 0xff7d86, ICE = 0xb4ddff;

  // ---------- baked light ----------
  var C = function (h) { return new T.Color(h); };
  var CONCRETE = C(0x8a8378), SAND = C(0x6e6455), STEEL = C(0x2c2a27), WARM = C(0xe8c08a), COOL = C(0xa9b6c2), SKYWARM = C(0xf0d3a4);
  var Lfront = new T.Vector3(0.3, 0.85, 0.45).normalize(), Lsun = new T.Vector3(-0.55, 0.42, -0.72).normalize(), Lback = new T.Vector3(-0.45, 0.85, 0.25).normalize();
  var tmpC = new T.Color(), nv = new T.Vector3();
  function smooth(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function bake(g, base) {
    var p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3);
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i); nv.set(n.getX(i), n.getY(i), n.getZ(i));
      var k, tint;
      if (y > 8.3) { k = 0.55 + 0.55 * Math.max(0, nv.dot(Lsun)) + 0.1 * Math.max(0, nv.y); tint = SKYWARM; tmpC.copy(base).lerp(tint, 0.35); }   // the crown: golden hour
      else if (z > 0) { var h = smooth(0, 8, y), hh = h * h; k = 0.07 + 0.55 * hh + 0.45 * Math.max(0, nv.dot(Lfront)) * hh; tmpC.copy(base).lerp(WARM, 0.45 * hh); }   // forest hall: dark floor, warm light high up
      else { var h2 = smooth(0, 8, y); k = 0.09 + 0.26 * h2 * h2 + 0.3 * Math.max(0, nv.dot(Lback)) * (0.3 + 0.7 * h2); tmpC.copy(base).lerp(COOL, 0.4); }   // cathedral: cool, darker, lit by the shafts
      var edge = 1 - 0.25 * smooth(5, 8.5, Math.max(Math.abs(x) * 1.3, Math.abs(z)));   // darker toward the walls
      tmpC.multiplyScalar(k * edge); col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
  }
  var M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), S1 = new T.Vector3(1, 1, 1);
  var parts = { concrete: [], pier: [], steel: [], sand: [] };   // 2 Dec 2026: the pier is its own kind (own concrete maps, the painted logo)
  function put(kind, g, x, y, z, rx, ry, rz) { E.set(rx || 0, ry || 0, rz || 0); Q.setFromEuler(E); M.compose(new T.Vector3(x, y, z), Q, S1); g.applyMatrix4(M); parts[kind].push(bake(g, kind === 'steel' ? STEEL : kind === 'sand' ? SAND : CONCRETE)); }
  function box(kind, w, h, d, x, y, z, ry) { put(kind, new T.BoxGeometry(w, h, d), x, y, z, 0, ry || 0, 0); }
  function merge(list) {
    var vn = 0, inn = 0; list.forEach(function (g) { vn += g.attributes.position.count; inn += g.index ? g.index.count : g.attributes.position.count; });
    var P = new Float32Array(vn * 3), Cc = new Float32Array(vn * 3), Nn = new Float32Array(vn * 3), I = new Uint32Array(inn), ov = 0, oi = 0;
    list.forEach(function (g) { P.set(g.attributes.position.array, ov * 3); Cc.set(g.attributes.color.array, ov * 3); Nn.set(g.attributes.normal.array, ov * 3);
      var idx = g.index ? g.index.array : null, n = idx ? idx.length : g.attributes.position.count; for (var k = 0; k < n; k++) I[oi + k] = (idx ? idx[k] : k) + ov;
      ov += g.attributes.position.count; oi += n; g.dispose(); });
    var m = new T.BufferGeometry(); m.setAttribute('position', new T.BufferAttribute(P, 3)); m.setAttribute('color', new T.BufferAttribute(Cc, 3)); m.setAttribute('normal', new T.BufferAttribute(Nn, 3)); m.setIndex(new T.BufferAttribute(I, 1)); m.computeBoundingSphere(); return own(m);
  }

  // ---------- the building (12 m x 16 m, 8 m to the roof) ----------
  var STP = [[-4, 6], [2, 4], [0, 3.1], [-4, -4], [4, -4], [0, -6.7]];
  function ST_CLEAR(x, z) { return STP.some(function (p) { return Math.abs(p[0] - x) < 1.1 && Math.abs(p[1] - z) < 1.1; }); }   // a column never stands on a station slab
  var H = 8, COLS_X = [-6.6, -3.3, 3.3, 6.6], COLS_Z = [-8.4, -4.2, 0, 4.2, 8.4];   // 28 Nov 2026 Rev 1: every column pitch x1.2 (2.75 to 3.3 m across, 3.5 to 4.2 m along); the shell grows with it: walls at 7.9 m, back wall at -10.1 m
  var WALLX = 7.9, BACKZ = -10.1;   // 28 Nov 2026: spacing widened from 2 m to 2.75 m / 3.5 m, the open aisles of the Ghaba silo
  put('sand', new T.PlaneGeometry(18, 22, 18, 22), 0, 0, 0, -Math.PI / 2, 0, 0);   // 28 Nov 2026: floor larger than the walls
  box('sand', 18, 0.6, 22, 0, -0.31, 0);   // and a solid slab under it, so no gap shows from any angle
  COLS_X.forEach(function (x) { COLS_Z.forEach(function (z) { if (Math.abs(x) < 3 && z >= -0.4 && z <= 3.6) return; if (ST_CLEAR(x, z)) return; box('concrete', 0.55, H, 0.55, x, H / 2, z); }); });   // the forest
  box('pier', 2.4, H - 0.6, 2.4, 0, (H - 0.6) / 2, 1.2);   // the great pier
  // deep beams under the front roof, and the X crossing over the pier
  COLS_Z.filter(function (z) { return z >= 0; }).forEach(function (z) { box('concrete', 16, 0.6, 0.4, 0, H - 0.6, z); });
  COLS_X.forEach(function (x) { box('concrete', 0.4, 0.6, 8.4, x, H - 0.6, 4.2); });
  [[1, 1], [1, -1]].forEach(function (s) { box('concrete', 10, 0.75, 0.55, 0, H - 0.7, 1.2, Math.atan2(s[1] * 6, s[0] * 7.2)); });
  // the broken front roof: 2 m tiles with openings (one in front of the pier, which the camera rises through)
  var OPEN = { '1,3': 1, '-3,1': 1, '3,5': 1, '-5,7': 1, '5,1': 1, '-1,7': 1 };
  for (var tx = -7; tx <= 7; tx += 2) for (var tz = 1; tz <= 9; tz += 2) { if (OPEN[tx + ',' + tz]) continue; box('concrete', 2, 0.4, 2, tx, H + 0.2, tz); }
  // chipped edge of the slab at the opening the camera passes
  for (var ch = 0; ch < 7; ch++) box('concrete', 0.28, 0.25 + (ch % 3) * 0.12, 0.3, 0.1 + ch * 0.28, H + 0.45, 2.05);
  // the back roof: a steel grid, open to the sky, solid only in places
  for (var gz = -8; gz <= 0; gz += 1) box('steel', 12, 0.18, 0.12, 0, H + 0.1, gz);
  for (var gx = -6; gx <= 6; gx += 2) box('steel', 0.14, 0.3, 8, gx, H + 0.05, -4);
  [[-4, -6.5], [2, -2.5], [4, -7], [-2, -4.5]].forEach(function (pl) { box('concrete', 2, 0.3, 1, pl[0], H + 0.25, pl[1]); });
  // walls: ruined bays, tall dark slots
  [-WALLX, WALLX].forEach(function (wx) { for (var wz = -7; wz <= 7; wz += 2) if ((wz + 7) % 4 === 0) box('concrete', 0.35, H, 1.6, wx, H / 2, wz); });
  for (var bx = -7; bx <= 7; bx += 2) box('concrete', 1.5, H, 0.35, bx, H / 2, BACKZ);
  // the crown: a round deck on the roof, an 18-arch steel window ring, silo caps, the hatch
  var CC = new T.Vector3(0, H + 0.4, -0.4), CR = 3.2, HATCH = new T.Vector3(0.4, H + 0.4, -2.5);
  var deckShape = new T.Shape(); deckShape.absarc(0, 0, CR + 0.15, 0, Math.PI * 2, false);
  var hole = new T.Path(), hx = HATCH.x - CC.x, hy = -(HATCH.z - CC.z); hole.absarc(hx, hy, 0.48, 0, Math.PI * 2, true); deckShape.holes.push(hole);
  put('concrete', new T.ShapeGeometry(deckShape, 40), CC.x, CC.y, CC.z, -Math.PI / 2, 0, 0);
  put('concrete', new T.CylinderGeometry(CR + 0.15, CR + 0.15, 0.4, 48, 1, true), CC.x, CC.y - 0.2, CC.z);
  var NA = 18, ARCH_H = 2.1;
  for (var a = 0; a < NA; a++) {
    var ang = a / NA * Math.PI * 2, ang2 = (a + 0.5) / NA * Math.PI * 2, px = CC.x + CR * Math.cos(ang), pz = CC.z + CR * Math.sin(ang);
    box('steel', 0.07, ARCH_H, 0.07, px, CC.y + ARCH_H / 2, pz);
    var rArc = CR * Math.sin(Math.PI / NA);
    put('steel', new T.TorusGeometry(rArc, 0.035, 5, 14, Math.PI), CC.x + CR * Math.cos(ang2) * Math.cos(Math.PI / NA), CC.y + ARCH_H, CC.z + CR * Math.sin(ang2) * Math.cos(Math.PI / NA), 0, Math.PI / 2 - ang2, 0);
  }
  [0.55, 1.05, 1.55].forEach(function (ry) { put('steel', new T.TorusGeometry(CR, 0.022, 4, 72), CC.x, CC.y + ry, CC.z, Math.PI / 2, 0, 0); });
  put('steel', new T.TorusGeometry(CR - 0.35, 0.025, 4, 64), CC.x, CC.y + 0.85, CC.z, Math.PI / 2, 0, 0);   // the inner railing
  put('concrete', new T.CylinderGeometry(0.75, 0.8, 0.55, 24), -1.3, CC.y + 0.27, 0.4);
  put('concrete', new T.CylinderGeometry(0.62, 0.62, 0.6, 24, 1, true), HATCH.x, HATCH.y + 0.3, HATCH.z);   // the open silo cap over the hatch
  put('steel', new T.TorusGeometry(0.62, 0.04, 5, 24), HATCH.x, HATCH.y + 0.6, HATCH.z, Math.PI / 2, 0, 0);
  box('steel', 0.04, 1.3, 0.04, HATCH.x + 0.35, HATCH.y + 0.9, HATCH.z + 0.25); box('steel', 0.04, 1.3, 0.04, HATCH.x - 0.35, HATCH.y + 0.9, HATCH.z + 0.25);
  box('steel', 0.74, 0.04, 0.04, HATCH.x, HATCH.y + 1.5, HATCH.z + 0.25);
  var NOISE = 'float hz(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }' +
    'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hz(i), hz(i + vec2(1.0, 0.0)), f.x), mix(hz(i + vec2(0.0, 1.0)), hz(i + vec2(1.0, 1.0)), f.x), f.y); }' +
    'float fbm(vec2 p){ return 0.55 * vn(p) + 0.3 * vn(p * 2.3 + 7.1) + 0.15 * vn(p * 5.7 + 3.3); }';
  var matV = own(new T.ShaderMaterial({ vertexColors: true, side: T.DoubleSide, uniforms: { uFog: { value: C(0x14110e) }, uFar: { value: 19.0 }, uTex: { value: null }, uHas: { value: 0 } },
    vertexShader: 'varying vec3 vC; varying vec3 vP; varying vec3 vN; varying float vD; void main(){ vC = color; vP = position; vN = normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uFog; uniform float uFar; uniform sampler2D uTex; uniform float uHas; varying vec3 vC; varying vec3 vP; varying vec3 vN; varying float vD;' + NOISE +
      'void main(){ vec3 n = abs(normalize(vN)); vec2 q = n.y > 0.6 ? vP.xz : (n.x > n.z ? vP.zy : vP.xy);' +
      ' float grain = fbm(q * 3.1); float stain = fbm(vec2((vP.x + vP.z) * 1.7, vP.y * 0.32)); float chip = 0.0;' +   /* 28 Nov 2026: no pitted dots (a // here would swallow the whole one-line shader) */
      ' vec3 c = vC * (0.7 + 0.55 * grain) * (0.78 + 0.4 * stain) * (1.0 - 0.18 * chip);' +
      ' if (false) { vec3 tx = texture2D(uTex, q * 0.23).rgb; c *= mix(1.0, dot(tx, vec3(0.299, 0.587, 0.114)) * 1.75, 0.8); }' +
      ' if (n.y < 0.6) c *= 0.5 + 0.5 * smoothstep(0.0, 1.4, vP.y);' +
      ' c = mix(c, uFog, smoothstep(3.0, uFar, vD) * (vP.y > 8.3 ? 0.25 : 0.8));' +
      ' gl_FragColor = vec4(c, 1.0); }' }));
  Object.keys(parts).forEach(function (k) { if (parts[k].length) { var mm = new T.Mesh(merge(parts[k]), matV); mm.userData.kind = k; root.add(mm); } });
  // ---------- 2 Dec 2026, 15:20 (39: "fix the materials of El Batron, make it realistic, the shaders and the lighting, same as UNMADE"): REAL MATERIALS, REAL LIGHT, REAL LOGO ----------
  // CC0 Poly Haven 1K maps in vendor/env/elbatron-tex (LICENSE.txt there): pier = concrete_wall_008, columns = concrete_wall_006, floor = concrete_floor_worn_001, beams/steel = rough_concrete.
  // The baked vertex light is switched off on these meshes: real lights do that work now. The HDRI is for reflections only. The architecture, stations, hooks and the camera film are untouched.
  var EBT = 'vendor/env/elbatron-tex/', ebl = new T.TextureLoader(), ebTex = [], ebMats = [], MOB = Math.min(innerWidth, innerHeight) < 700, ebFog = C(0x14110e);
  function ebTx(fn, srgb, rep) { var t = ebl.load(EBT + fn); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.encoding = T.sRGBEncoding; if (rep) t.repeat.set(rep, rep); ebTex.push(t); return t; }
  function ebUV(g, scale) { var p = g.attributes.position, nr = g.attributes.normal, uv = new Float32Array(p.count * 2), i, ax, ay, az;
    for (i = 0; i < p.count; i++) { ax = Math.abs(nr.getX(i)); ay = Math.abs(nr.getY(i)); az = Math.abs(nr.getZ(i));
      if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i) * scale; uv[i * 2 + 1] = p.getZ(i) * scale; } else if (ax >= az) { uv[i * 2] = p.getZ(i) * scale; uv[i * 2 + 1] = p.getY(i) * scale; } else { uv[i * 2] = p.getX(i) * scale; uv[i * 2 + 1] = p.getY(i) * scale; } }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('uv2', new T.BufferAttribute(uv, 2)); }
  function ebMat(set, rough, tint, nrm) { var m = new T.MeshStandardMaterial({ color: tint, map: ebTx(set + '_diff.jpg', true), normalMap: ebTx(set + '_nor.jpg'), normalScale: new T.Vector2(nrm, nrm), roughnessMap: ebTx(set + '_rough.jpg'), aoMap: ebTx(set + '_ao.jpg'), aoMapIntensity: 0.9, roughness: rough, metalness: 0, envMapIntensity: 0.35 });
    m.onBeforeCompile = function (sh) { sh.uniforms.uFogC = { value: ebFog }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vEbD; varying float vEbY;').replace('#include <project_vertex>', '#include <project_vertex>\nvEbD = -mvPosition.z; vEbY = (modelMatrix * vec4(transformed, 1.0)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEbD; varying float vEbY; uniform vec3 uFogC;').replace('#include <dithering_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, smoothstep(5.0, 24.0, vEbD) * (vEbY > 8.3 ? 0.25 : 0.65));\n#include <dithering_fragment>'); };
    own(m); ebMats.push(m); return m; }
  var EBM = { concrete: ebMat('column', 0.9, 0x9a948c, 0.9), pier: ebMat('pier', 0.88, 0xa39d94, 1.0), steel: ebMat('beam', 0.95, 0x6f6a63, 0.8), sand: ebMat('floor', 0.92, 0x8e877c, 0.6) };
  root.children.forEach(function (mesh) { var k = mesh.userData && mesh.userData.kind; if (!k || !EBM[k]) return; ebUV(mesh.geometry, k === 'sand' ? 0.33 : 0.5); mesh.material = EBM[k]; mesh.castShadow = k !== 'sand'; mesh.receiveShadow = true; });
  // real lights (local to the building): one shadow-casting golden-hour sun through the crown, cool sky fill through the broken roof, the cathedral shafts as spots, tungsten practicals at the stations, warm bounce under the pier
  var sun = new T.DirectionalLight(0xffc58a, 1.6); sun.position.set(-14, 10.5, 6); sun.target.position.set(0, 2, 0); root.add(sun); root.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(MOB ? 1024 : 2048, MOB ? 1024 : 2048); sun.shadow.camera.left = -14; sun.shadow.camera.right = 14; sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14; sun.shadow.camera.near = 1; sun.shadow.camera.far = 42; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  root.add(new T.HemisphereLight(0x9fb6cc, 0x3a3229, 0.35));
  var bounce = new T.PointLight(0xffb98a, 0.35, 9, 2); bounce.position.set(0, 1.0, 3.6); root.add(bounce);
  var ebLights = [sun, bounce];
  [[-4, -1.2], [0, -1.6], [-4.5, -4], [1.5, -3.6]].forEach(function (p) { var sp = new T.SpotLight(0xe8eff5, 0.55, 15, 0.38, 0.7, 1.5); sp.position.set(p[0], H + 0.1, p[1]); sp.target.position.set(p[0] + 0.55 * 8.1, 0, p[1] - 0.25 * 8.1); root.add(sp); root.add(sp.target); ebLights.push(sp); });
  var bulbMat = own(new T.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false })), standMat = own(new T.MeshStandardMaterial({ color: 0x1c1a17, roughness: 0.5, metalness: 0.8 }));
  STP.forEach(function (p) { var sx = p[0] + 0.95, sz = p[1] + 0.95;
    var st = new T.Mesh(own(new T.CylinderGeometry(0.02, 0.025, 2.1, 8)), standMat); st.position.set(sx, 1.05, sz); root.add(st);
    var bl = new T.Mesh(own(new T.SphereGeometry(0.06, 10, 8)), bulbMat); bl.position.set(sx, 2.14, sz); root.add(bl);
    if (!MOB) { var pl = new T.PointLight(0xffb46b, 0.7, 6.5, 2); pl.position.set(sx, 2.1, sz); root.add(pl); ebLights.push(pl); } });
  // the real El Batron wordmark: painted on the pier's front face in white mineral paint (the file itself, never redrawn), and a black steel cut-out in the crown, backlit by the sun
  var logoW = ebl.load('vendor/env/elbatron-logo-white.png', function (t) { t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true; }); ebTex.push(logoW);
  var paint = new T.Mesh(own(new T.PlaneGeometry(2.1, 2.1)), own(new T.MeshStandardMaterial({ map: logoW, transparent: true, color: 0xeeeae2, roughness: 0.78, metalness: 0, normalMap: EBM.pier.normalMap, normalScale: new T.Vector2(0.6, 0.6), envMapIntensity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })));
  paint.position.set(0, 4.15, 2.4 + 0.015); paint.receiveShadow = true; root.add(paint); ebMats.push(paint.material);
  var logoK = ebl.load('vendor/env/elbatron-logo-black.png'); ebTex.push(logoK);
  var cut = new T.Mesh(own(new T.PlaneGeometry(4, 4)), own(new T.MeshBasicMaterial({ map: logoK, transparent: true, color: 0x0b0a09, side: T.DoubleSide, toneMapped: false })));
  cut.position.set(0, H + 2.5, 1.2); root.add(cut);
  var spill = new T.PointLight(0xffc58a, 0.6, 6, 2); spill.position.set(0, H + 2.5, -0.6); root.add(spill); ebLights.push(spill);
  try { ctx.need(['RGBELoader']).then(function () { new T.RGBELoader().load(EBT + 'sky_1k.hdr', function (tx) { if (disposed) { tx.dispose(); return; } tx.mapping = T.EquirectangularReflectionMapping; ebTex.push(tx); ebMats.forEach(function (m) { m.envMap = tx; m.needsUpdate = true; }); }, undefined, function () { console.warn('El Batron: sky HDRI not loaded'); }); }).catch(function () {}); } catch (e3) {}
  // real CC0 concrete from Poly Haven when scripts/get-textures.mjs has fetched it; until then the procedural grain carries it
  var concTex = null; try { new T.TextureLoader().load('vendor/env/tex/concrete.jpg', function (tx) { if (disposed) { tx.dispose(); return; } concTex = tx; tx.wrapS = tx.wrapT = T.RepeatWrapping; /* 28 Nov 2026: concrete.jpg carries a pattern of ring marks (tactile paving); not applied to the walls */ tx.dispose(); }, undefined, function () {}); } catch (et) {}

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
  [[-4, -1.2], [-2, -2.6], [0, -1.6], [-4.5, -4], [-1, -5.2], [1.5, -3.6], [-3, -6.4], [3.2, -1.4]].forEach(function (p, i) { shaft(new T.Vector3(p[0], H + 0.1, p[1]), 0.6 + (i % 3) * 0.3, 0xe8eff5, 0.55); });
  [[1, 3], [-3, 1], [3, 5], [-1, 7]].forEach(function (p) { shaft(new T.Vector3(p[0] - 0.4, H, p[1]), 0.9, 0xffd49a, 0.22); });
  var NDUST = still ? 0 : 520, dPos = new Float32Array(NDUST * 3), dGeo = own(new T.BufferGeometry());
  for (var di = 0; di < NDUST; di++) { dPos[di * 3] = -6 + rnd() * 12; dPos[di * 3 + 1] = rnd() * 7.5; dPos[di * 3 + 2] = -8 + rnd() * 9; }
  dGeo.setAttribute('position', new T.BufferAttribute(dPos, 3));
  var dust = new T.Points(dGeo, own(new T.PointsMaterial({ color: 0xdfe6ee, size: 0.03, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }))); root.add(dust);

  // ---------- El Batron's stations ----------
  var wf = ctx.env.workflow || [];
  var ST = [
    { t: 'Conversation', d: 'Story, 10-year goal', p: new T.Vector3(-4, 0, 6) },
    { t: 'Diagnosis', d: 'State, blocker', p: new T.Vector3(2, 0, 4) },
    { t: 'Strategy + DNA', d: 'The touchstone', p: new T.Vector3(0, 0, 3.1) },
    { t: 'Image + concepts', d: 'On the crown', p: new T.Vector3(-1.7, H + 0.42, -1.3) },
    { t: 'Representation', d: 'Contact, rights', p: new T.Vector3(-4, 0, -4) },
    { t: 'Growth + deals', d: 'Collabs, labels', p: new T.Vector3(4, 0, -4) },
    { t: 'Regional stage', d: 'Phase 1', p: new T.Vector3(0, 0, -6.7) }
  ];
  var COL = { done: CYAN, working: CYAN, asking: AMBER, stopped: ICE, blocked: RED, next: ICE }, cards = [];
  ST.forEach(function (s, i) {
    var slab = new T.Mesh(own(new T.BoxGeometry(1.3, 0.08, 1.3)), own(new T.MeshBasicMaterial({ color: 0x3a3631 }))); slab.position.copy(s.p).setY(s.p.y + 0.04); root.add(slab);
    var edgeM = own(new T.LineBasicMaterial({ color: ICE, transparent: true, opacity: 0.5 })), edge = new T.LineSegments(own(new T.EdgesGeometry(own(new T.BoxGeometry(1.3, 0.08, 1.3)))), edgeM);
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
  var WORD = { done: 'Done', working: 'Working', asking: 'Needs Tarek', stopped: 'Stopped', blocked: 'Blocked', next: 'Next' }, wallT = 9;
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
  var KEYS = [   // t, camera, look, lens (mm), roll
    [0, V(0, 1.15, 7.6), V(0, 1.7, 3), 26, 0],                 // forest of pillars: low push between the columns
    [5, V(0, 1.45, 4.1), V(0, 3.6, 2.4), 28, 0],               // the great pier fills the frame
    [8.5, V(0.25, 4.6, 3.5), V(0, 8.2, 1.3), 28, 0.1],         // rising, tilting up into the X of the beams
    [11, V(0.8, 7.6, 3.3), V(0.4, 9.8, 2.2), 28, 0.05],         // the broken edge of the roof, rising through the opening
    [12.3, V(0.9, 9.6, 3.7), V(-0.8, 9.8, 0.4), 30, 0],        // out above the roof, beside the crown
    [13.6, V(1.1, 9.6, 2.1), V(-1.8, 9.7, -1.6), 32, 0],       // stepping in between the arches
    [16.5, V(1.6, 9.2, 0.5), V(-2.6, 9.8, -1.6), 35, 0],       // arches and Cairo at golden hour, slow orbit right
    [19.3, V(0.9, 9.75, -1.6), V(0.4, 8.5, -2.5), 35, 0],      // over the hatch, looking down
    [20.5, V(0.42, 9.3, -2.45), V(0.4, 6.5, -2.6), 32, 0],     // straight above the hatch
    [21.9, V(0.4, 7.4, -2.55), V(0.2, 3.5, -3.4), 30, 0],      // the drop through the hatch (the cut in the video, made continuous)
    [23.7, V(0.1, 3.8, -2.9), V(-1.6, 1.4, -5.0), 28, 0],      // into the cathedral of light
    [27, V(-4.0, 1.7, -2.2), V(-0.8, 1.3, -6.0), 28, 0],       // trucking behind the columns
    [31, V(0, 1.5, -4.4), V(0, 1.4, -6.9), 30, 0]              // push in to the stage
  ];
  var camCurve = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[1]; })), lookCurve = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[2]; }));
  var FILM = KEYS[KEYS.length - 1][0], fp = new T.Vector3(), fl = new T.Vector3();
  function lensFov(mm) { return 2 * Math.atan(24 / (2 * mm)) * 180 / Math.PI; }
  var hapLast = -1;   // v1.cine (Banna, 29 Nov 2026): one haptic per key the take crosses, the scene pulse on the last; re-arms on replay
  function hapBeat(t) { try { if (t < hapLast) hapLast = -1; var H = window.HamzaHaptics; if (H) for (var h = 2; h < KEYS.length; h += 3) if (KEYS[h][0] > hapLast && KEYS[h][0] <= t) (h >= KEYS.length - 2 ? H.scene : H.tap).call(H); hapLast = t; } catch (e) {} }
  function filmAt(t) {
    t = Math.max(0, Math.min(FILM, t)); hapBeat(t); var i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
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
    // Rev 1: camera collision. The stage calls this each frame with the camera's world position; it returns a position pushed out of every column, the great pier and the shell walls (0.5 m margin).
    collide: function (wp) {
      var l = root.worldToLocal(wp.clone()), M = 0.5, hc = 0.275 + M, moved = false;
      if (l.y > H + 0.2 || l.y < -0.3) return null;
      function push(cx, cz, hx, hz) { var dx = l.x - cx, dz = l.z - cz;
        if (Math.abs(dx) < hx && Math.abs(dz) < hz) { moved = true; if (hx - Math.abs(dx) < hz - Math.abs(dz)) l.x = cx + (dx < 0 ? -hx : hx); else l.z = cz + (dz < 0 ? -hz : hz); } }
      COLS_X.forEach(function (x) { COLS_Z.forEach(function (z) { if (Math.abs(x) < 3 && z >= -0.4 && z <= 3.6) return; if (ST_CLEAR(x, z)) return; push(x, z, hc, hc); }); });
      push(0, 1.2, 1.2 + M, 1.2 + M);
      var wl = WALLX - 0.175 - M; if (l.z > BACKZ - 3 && l.z < 10 && Math.abs(l.x) > wl && Math.abs(l.x) < WALLX + 0.4) { l.x = (l.x < 0 ? -1 : 1) * wl; moved = true; }
      return moved ? root.localToWorld(l) : null;
    },
    grade: { cinema: true, warm: 0.3, contrast: 1.15, sat: 0.95, lift: -0.02, grain: 0.05, vig: 1.2, bloom: 0.35 },   // 2 Dec 2026: real-light grade (was the baked warm 0.75 / 1.2)
    focusY: 4,
    update: function (dt, t) {
      ctx.camera.getWorldPosition(camW); camL.copy(camW); root.worldToLocal(camL);
      outside.visible = camL.distanceTo(CC) < 26; cityG.visible = camL.y > H - 0.6;   // Cairo only from the roof; below, the slots glow with the sky
      shafts.forEach(function (s) {
        cw.copy(camL).sub(s.mid); side.crossVectors(D, cw).normalize(); nrm.crossVectors(side, D).normalize();
        basis.makeBasis(side.clone().multiplyScalar(s.w), D.clone().multiplyScalar(-s.len), nrm); basis.setPosition(s.mid); s.m.matrix.copy(basis);
        s.m.material.uniforms.uT.value = t;
        if (s.station != null) { var st = stateOf(s.station), want = st === 'working' || st === 'asking' ? 0.7 : st === 'done' ? 0.12 : 0.0;
          if (st === 'working' && !still) want *= 0.8 + 0.2 * Math.sin(t * 2.2);
          s.m.material.uniforms.uOp.value += (want - s.m.material.uniforms.uOp.value) * Math.min(1, dt * 2); s.pool.material.uniforms.uOp.value = s.m.material.uniforms.uOp.value * 1.8;
          s.pool.material.uniforms.uC.value.setHex(st === 'asking' ? AMBER : 0xf3f6fa); s.m.material.uniforms.uC.value.setHex(st === 'asking' ? AMBER : 0xf3f6fa); }
      });
      if (NDUST) { var a = dGeo.attributes.position.array; for (var i = 0; i < NDUST; i++) { a[i * 3 + 1] += dt * (0.04 + (i % 7) * 0.006); a[i * 3] += Math.sin(t * 0.3 + i) * dt * 0.02; if (a[i * 3 + 1] > 7.6) a[i * 3 + 1] = 0.05; } dGeo.attributes.position.needsUpdate = true; }
      ST.forEach(function (s, i) { var st = stateOf(i); s.edge.color.setHex(COL[st] || ICE); s.edge.opacity = st === 'next' ? 0.35 : 0.9; });
      var filming = false; try { filming = !!(window.__hamza && window.__hamza.filmOn && window.__hamza.filmOn()); } catch (e1) {}
      cards.forEach(function (c) { c.visible = !filming; c.lookAt(camW); }); sign.visible = !filming; clipCards.forEach(function (c) { c.visible = !filming; }); sign.lookAt(camW);   // the film runs clean, like the reference
      wallT += dt; if (wallT > 1.5) { wallT = 0; try { fillWalls(); } catch (e) { console.warn('El Batron frames: ' + e.message); } }
      walls.forEach(function (w) { w.g.getWorldPosition(cw); w.g.rotation.y = Math.atan2(camW.x - cw.x, camW.z - cw.z); });
    },
    dispose: function () {
      disposed = true; walls.forEach(function (w) { w.items.forEach(function (g) { g.userData.dispose(); }); }); Object.keys(texCache).forEach(function (k) { texCache[k].dispose(); });
      city.forEach(function (tx) { tx.dispose(); }); winT.dispose(); if (concTex) concTex.dispose(); ebTex.forEach(function (t) { t.dispose(); }); ebLights.forEach(function (l) { if (l.shadow && l.shadow.map) l.shadow.map.dispose(); });
      ctx.group.remove(root);
      root.traverse(function (o) { if (o.material && o.material.map) o.material.map.dispose(); if (o.material && o.material.dispose && mats.indexOf(o.material) < 0) o.material.dispose(); if (o.geometry && geos.indexOf(o.geometry) < 0) o.geometry.dispose(); });
      geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); });
    }
  };
});
