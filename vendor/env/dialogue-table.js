/* DIALOGUE TABLE environment, realistic rebuild (24 Nov 2026, Wasla). Tarek: "a realistic space with realistic colours, full renders, not holographic only".
   Source: the reference photo Tarek attached (deliverables/_inbox/...2409d21a7ec86704435723b9a8bb7d16.jpg): a white room, honey parquet floor, tall
   French window, small framed pictures, a red lacquered table with a navy sloped underside and navy legs, four navy floor cushions, four seated people.
   Built as a lit room: PBR materials (lacquer clearcoat, matte plaster, satin wood), procedural parquet and fabric textures (DataTexture, no DOM),
   window light with shadows, baked soft contact shadows. The people are plain stylised mannequins, not portraits. Camera-facing walls are
   single-sided, so the room is a cut-away from outside and a closed room from inside. Four seats = four workflow steps, shown by a small inlaid
   lamp on the table (no floating cards). Tap a seat to open its step. Colours are natural by Tarek's order; the stage palette is flagged on the receipt. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(); ctx.group.add(root);
  var geos = [], mats = [], texs = [], disposed = false;
  function own(x) { if (x.isMaterial) mats.push(x); else if (x.isTexture) texs.push(x); else geos.push(x); return x; }
  var CY = 0x5ee1ff, AMB = 0xffb454, RED = 0xff7d86;
  var COL = { done: CY, working: CY, asking: AMB, stopped: RED, next: 0x000000 };
  function std(c, r, m, o) { var p = { color: c, roughness: r, metalness: m || 0 }; if (o) for (var k in o) p[k] = o[k]; return new T.MeshStandardMaterial(p); }
  function add(g, m, x, y, z, parent, shadow) { var o = new T.Mesh(own(g), own(m)); o.position.set(x, y, z); o.castShadow = shadow !== false; o.receiveShadow = true; (parent || root).add(o); return o; }
  function srgb(t) { t.encoding = T.sRGBEncoding; return t; }
  // tiny deterministic noise
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  /* ---------- textures (procedural, no DOM) ---------- */
  function parquetTex() {
    var W = 256, H = 256, d = new Uint8Array(W * H * 4), planks = 8, pw = W / planks;
    for (var p = 0; p < planks; p++) {
      var base = 0.82 + rnd() * 0.3, hue = rnd() * 0.06, off = (rnd() * 90) | 0;
      for (var y = 0; y < H; y++) {
        var seam = ((y + off) % 128) < 1;   // butt joints along each plank
        for (var x = 0; x < pw; x++) {
          var g = 0.94 + 0.06 * Math.sin((x + p * 13) * 0.9 + Math.sin(y * 0.05 + p) * 2.0) + (rnd() - 0.5) * 0.05;
          var edge = (x === 0 || x === pw - 1) ? 0.72 : 1, k = base * g * edge * (seam ? 0.6 : 1);
          var i = (y * W + p * pw + x) * 4;
          d[i] = Math.min(255, 196 * k * (1 + hue)); d[i + 1] = Math.min(255, 132 * k); d[i + 2] = Math.min(255, 76 * k * (1 - hue)); d[i + 3] = 255;
        }
      }
    }
    var t = new T.DataTexture(d, W, H, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3.4, 3.4); t.anisotropy = 8;
    t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return own(srgb(t));
  }
  function weaveTex(r, g, b) {   // cushion cloth
    var W = 64, d = new Uint8Array(W * W * 4);
    for (var y = 0; y < W; y++) for (var x = 0; x < W; x++) {
      var v = 0.86 + 0.14 * ((x + y) % 2) + (rnd() - 0.5) * 0.08, i = (y * W + x) * 4;
      d[i] = r * v; d[i + 1] = g * v; d[i + 2] = b * v; d[i + 3] = 255;
    }
    var t = new T.DataTexture(d, W, W, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(10, 10); t.needsUpdate = true; return own(srgb(t));
  }
  function blobTex() {   // soft contact shadow
    var W = 64, d = new Uint8Array(W * W * 4);
    for (var y = 0; y < W; y++) for (var x = 0; x < W; x++) {
      var dx = (x - 31.5) / 32, dy = (y - 31.5) / 32, a = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy)); a = a * a * (3 - 2 * a);
      var i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = 255 * a;
    }
    var t = new T.DataTexture(d, W, W, T.RGBAFormat); t.needsUpdate = true; return own(t);
  }
  var shadowTex = blobTex();
  function contact(x, z, sx, sz, op, parent) {
    var m = new T.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: op, depthWrite: false });
    var o = add(new T.PlaneGeometry(sx, sz), m, x, 0.004, z, parent, false); o.rotation.x = -Math.PI / 2; o.receiveShadow = false; o.renderOrder = 1; return o;
  }

  /* ---------- lighting: soft daylight through the window ---------- */
  var hemi = new T.HemisphereLight(0xb4ddff, 0x1c2a3a, 0.9);
  var sun = new T.DirectionalLight(0xe6f6ff, 1.0); sun.position.set(-1.5, 4.2, -5.5); sun.target.position.set(0, 0.4, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006;
  var sc = sun.shadow.camera; sc.left = -4.5; sc.right = 4.5; sc.top = 4.5; sc.bottom = -4.5; sc.near = 0.5; sc.far = 14;
  var fill = new T.PointLight(0x89cff0, 0.6, 11); fill.position.set(0, 2.6, 1.2);
  var amb = new T.AmbientLight(0x89cff0, 0.18);
  [hemi, sun, sun.target, fill, amb].forEach(function (l) { root.add(l); });

  /* ---------- room: 6.6 x 6.6, 3.2 high. Planes face inward, so near walls vanish from outside ---------- */
  var RW = 3.3, RH = 3.2;
  var floorM = new T.MeshPhysicalMaterial({ map: parquetTex(), roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.45 }); own(floorM);
  var floor = add(new T.PlaneGeometry(RW * 2, RW * 2), floorM, 0, 0, 0, root, false); floor.rotation.x = -Math.PI / 2;
  var plaster = std(0x26364a, 0.95, 0), skirtM = std(0x172230, 0.6, 0);
  function wall(x, z, ry, w, h) { var o = add(new T.PlaneGeometry(w, h), plaster, x, h / 2, z, root, false); o.rotation.y = ry; return o; }
  wall(0, -RW, 0, RW * 2, RH); wall(0, RW, Math.PI, RW * 2, RH); wall(-RW, 0, Math.PI / 2, RW * 2, RH); wall(RW, 0, -Math.PI / 2, RW * 2, RH);
  var ceil = add(new T.PlaneGeometry(RW * 2, RW * 2), std(0x0f1822, 1, 0), 0, RH, 0, root, false); ceil.rotation.x = Math.PI / 2;
  // skirting boards
  [[0, -RW + 0.02, 0], [0, RW - 0.02, 0], [-RW + 0.02, 0, 1], [RW - 0.02, 0, 1]].forEach(function (s) {
    add(s[2] ? new T.BoxGeometry(0.04, 0.16, RW * 2) : new T.BoxGeometry(RW * 2, 0.16, 0.04), skirtM, s[0], 0.08, s[1], root, false); });

  // French window on the back wall: sky glow, frame, mullions, sill
  var skyM = new T.MeshBasicMaterial({ color: 0x89cff0 }); own(skyM);
  var WZ = -RW + 0.015, winW = 1.7, winH = 2.5;
  add(new T.PlaneGeometry(winW, winH), skyM, 0, 0.1 + winH / 2 + 0.05, WZ + 0.005, root, false);
  var frameM = std(0x3a5a80, 0.45, 0);
  function bar(w, h, x, y) { add(new T.BoxGeometry(w, h, 0.07), frameM, x, y, WZ + 0.03, root, false); }
  var wy = 0.15 + winH / 2;
  bar(0.07, winH + 0.1, -winW / 2, wy); bar(0.07, winH + 0.1, winW / 2, wy); bar(0.07, winH + 0.1, 0, wy);
  bar(winW + 0.07, 0.07, 0, 0.15); bar(winW + 0.07, 0.07, 0, 0.15 + winH + 0.05); bar(winW, 0.04, 0, wy + 0.5); bar(winW, 0.04, 0, wy - 0.45);
  add(new T.BoxGeometry(winW + 0.3, 0.05, 0.16), frameM, 0, 0.12, WZ + 0.06, root, false);
  // framed pictures (paper, thin line work, honey wood frame)
  function picture(x, y, z, ry, w, h) {
    var g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; root.add(g);
    add(new T.BoxGeometry(w + 0.07, h + 0.07, 0.03), std(0xb98a4e, 0.55, 0), 0, 0, 0.015, g, false);
    add(new T.PlaneGeometry(w, h), std(0x9fb3c2, 0.9, 0), 0, 0, 0.032, g, false);
    var ln = std(0x3a4a66, 0.8, 0);
    for (var i = 0; i < 3; i++) { var l = add(new T.PlaneGeometry(w * (0.3 + rnd() * 0.4), 0.008), ln, (rnd() - 0.5) * w * 0.3, (rnd() - 0.5) * h * 0.5, 0.034, g, false); l.rotation.z = (rnd() - 0.5) * 1.2; }
  }
  picture(-RW + 0.02, 1.55, -1.6, Math.PI / 2, 0.3, 0.36); picture(RW - 0.02, 1.6, -1.0, -Math.PI / 2, 0.34, 0.3);
  picture(RW - 0.02, 1.6, 0.6, -Math.PI / 2, 0.22, 0.3); picture(1.9, 1.55, -RW + 0.02, 0, 0.3, 0.3);

  /* ---------- the table: red lacquer top with four cut-outs, navy sloped underside, navy legs ---------- */
  var TY = 0.8, R = 1.5;
  var top = new T.Shape(); top.moveTo(-R, -R); top.lineTo(R, -R); top.lineTo(R, R); top.lineTo(-R, R); top.closePath();
  [[0, 0.78, 0.46, 0.27], [0, -0.78, 0.46, 0.27], [0.78, 0, 0.27, 0.46], [-0.78, 0, 0.27, 0.46]].forEach(function (h) {
    var p = new T.Path(); p.absellipse(h[0], h[1], h[2], h[3], 0, Math.PI * 2, true, 0); top.holes.push(p); });
  var topG = new T.ExtrudeGeometry(top, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 32 });
  var lacquer = new T.MeshPhysicalMaterial({ color: 0xc8342b, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  var tt = add(topG, lacquer, 0, TY, 0); tt.rotation.x = -Math.PI / 2;   // extrudes upward from TY - depth
  tt.position.y = TY - 0.07;
  var navy = new T.MeshPhysicalMaterial({ color: 0x2a4a8a, roughness: 0.42, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4, side: T.DoubleSide });
  var skirt = add(new T.CylinderGeometry(R * 1.414, R * 0.7 * 1.414, 0.3, 4, 1, true), navy, 0, TY - 0.07 - 0.15, 0); skirt.rotation.y = Math.PI / 4;
  [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]].forEach(function (p) { add(new T.CylinderGeometry(0.085, 0.085, TY - 0.2, 28), navy, p[0], (TY - 0.2) / 2, p[1]); });
  contact(0, 0, 4.6, 4.6, 0.55);

  /* ---------- people: plain stylised mannequins sitting cross-legged on the cushions ---------- */
  function limb(a, b, r0, r1, m, parent) {
    var d = new T.Vector3().subVectors(b, a), len = d.length(), g = new T.CylinderGeometry(r1, r0, len, 14);
    var o = add(g, m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, parent);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return o;
  }
  function V(x, y, z) { return new T.Vector3(x, y, z); }
  function person(parent, o) {
    var skin = std(o.skin, 0.62, 0), top = std(o.top, 0.85, 0), pants = std(o.pants, 0.9, 0), hair = std(o.hair, 0.8, 0);
    var yh = 0.2;
    var torso = add(new T.CylinderGeometry(0.17, 0.2, 0.52, 20), top, 0, yh + 0.3, 0, parent); torso.scale.set(1.2, 1, 0.78);
    add(new T.SphereGeometry(0.2, 20, 12), top, 0, yh + 0.56, 0, parent).scale.set(1.12, 0.5, 0.74);   // shoulders
    add(new T.CylinderGeometry(0.045, 0.05, 0.1, 12), skin, 0, yh + 0.68, 0, parent);
    var head = add(new T.SphereGeometry(0.105, 24, 18), skin, 0, yh + 0.83, 0.01, parent); head.scale.set(0.93, 1.1, 1);
    var cap = add(new T.SphereGeometry(0.112, 24, 14, 0, Math.PI * 2, 0, Math.PI * (o.long ? 0.62 : 0.52)), hair, 0, yh + 0.84, o.cap || -0.012, parent); cap.scale.set(0.95, 1.1, 1.02);
    if (o.long) add(new T.BoxGeometry(0.22, 0.22, 0.07), hair, 0, yh + 0.74, -0.075, parent);
    // arms reach forward to rest on the table edge
    [-1, 1].forEach(function (s) {
      var sh = V(s * 0.22, yh + 0.52, 0), el = V(s * 0.26, yh + 0.3, 0.2), ha = V(s * 0.19, yh + 0.34, 0.46);
      limb(sh, el, 0.045, 0.04, top, parent); limb(el, ha, 0.04, 0.032, o.sleeve ? top : skin, parent);
      add(new T.SphereGeometry(0.034, 12, 8), skin, ha.x, ha.y, ha.z, parent);
    });
    // crossed legs: knees out, shins crossing in front
    [-1, 1].forEach(function (s) {
      var hip = V(s * 0.1, yh + 0.03, 0.02), knee = V(s * 0.3, yh + 0.03, 0.3), foot = V(-s * 0.08, yh + 0.03, 0.4);
      limb(hip, knee, 0.085, 0.07, pants, parent); limb(knee, foot, 0.07, 0.05, pants, parent);
      add(new T.SphereGeometry(0.055, 12, 8), o.shoe || skin, foot.x, foot.y, foot.z + 0.02, parent);
    });
  }
  var CUSH = [0x3a6fb0, 0x2f5a94, 0x3a6fb0, 0x2f5a94];
  var weave = weaveTex(30, 40, 86);
  var PEOPLE = [
    { skin: 0xd9a37f, top: 0x5a86b8, pants: 0x7a7d82, hair: 0x2b2118, cap: -0.01, sleeve: false },                   // cobalt sleeveless, grey trousers
    { skin: 0xe2b592, top: 0x89a9cc, pants: 0x575b66, hair: 0x9c9fa6, sleeve: true },                                // ice-blue tee, silver hair
    { skin: 0xc99772, top: 0x7a8bb0, pants: 0x2d3446, hair: 0x241a14 },                                              // blue shirt
    { skin: 0xd0a07a, top: 0x6e2540, pants: 0x4a2230, hair: 0x1c1512, long: true, cap: -0.02 }                      // burgundy dress, long dark hair
  ];
  var SEATS = [{ x: 0, z: 2.05 }, { x: 2.05, z: 0 }, { x: 0, z: -2.05 }, { x: -2.05, z: 0 }];
  var wf = ctx.env.workflow || [], steps = [];
  var cushShape = new T.Shape(), cw = 0.5, cr = 0.12;
  cushShape.moveTo(-cw + cr, -cw); cushShape.lineTo(cw - cr, -cw); cushShape.quadraticCurveTo(cw, -cw, cw, -cw + cr); cushShape.lineTo(cw, cw - cr);
  cushShape.quadraticCurveTo(cw, cw, cw - cr, cw); cushShape.lineTo(-cw + cr, cw); cushShape.quadraticCurveTo(-cw, cw, -cw, cw - cr);
  cushShape.lineTo(-cw, -cw + cr); cushShape.quadraticCurveTo(-cw, -cw, -cw + cr, -cw);
  var cushG = new T.ExtrudeGeometry(cushShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 8 });
  SEATS.forEach(function (s, i) {
    var g = new T.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = Math.atan2(-s.x, -s.z); root.add(g);
    var cm = std(0x8ea4c0, 0.95, 0, { map: weave }); cm.color.setHex(CUSH[i]);
    var cu = add(cushG, cm, 0, 0.0, 0, g); cu.rotation.x = -Math.PI / 2; cu.position.y = 0.05; cu.scale.set(1, 1, 1);
    contact(0, 0, 1.5, 1.5, 0.5, g);
    person(g, PEOPLE[i]);
    // step lamp inlaid in the table top, in front of each seat
    var lamp = new T.MeshStandardMaterial({ color: 0x3a5570, roughness: 0.3, metalness: 0.2, emissive: 0x000000, emissiveIntensity: 0.9 }); own(lamp);
    var lp = new T.Mesh(own(new T.CylinderGeometry(0.045, 0.045, 0.012, 20)), lamp);
    var lx = s.x * 0.58, lz = s.z * 0.58; lp.position.set(lx, TY + 0.006, lz); root.add(lp);
    var st = ctx.stepState(i + 1), w = wf[i] || {};
    var tag = { env: ctx.env.id };
    ctx.phase(cu, i + 1, { title: w.title || '', detail: w.detail || '' }); ctx.phase(lp, i + 1, { title: w.title || '', detail: w.detail || '' });
    steps.push({ n: i + 1, lamp: lamp, state: st, hi: false });
  });
  // dust motes in the window light (small, slow)
  var NM = 60, mp = new Float32Array(NM * 3), mg = new T.BufferGeometry();
  for (var q = 0; q < NM; q++) { mp[q * 3] = (rnd() - 0.5) * 3; mp[q * 3 + 1] = 0.4 + rnd() * 2.2; mp[q * 3 + 2] = -2.6 + rnd() * 3.4; }
  mg.setAttribute('position', new T.BufferAttribute(mp, 3));
  var motes = new T.Points(own(mg), own(new T.PointsMaterial({ color: 0xb4ddff, size: 0.018, transparent: true, opacity: 0.55, depthWrite: false })));
  root.add(motes);

  function applyState(s, ns) {
    s.state = ns; var c = COL[ns] || 0; s.lamp.emissive.setHex(c); s.lamp.color.setHex(c ? c : 0x3a5570);
  }
  steps.forEach(function (s) { applyState(s, s.state); });
  var API = {
    focusY: 0.9,
    update: function (dt, t) {
      if (disposed) return;
      steps.forEach(function (s, i) {
        var ns = ctx.stepState(s.n); if (ns !== s.state) applyState(s, ns);
        s.lamp.emissiveIntensity = s.state === 'working' ? 0.8 + 0.5 * Math.sin(t * 3 + i) : 0.9;
      });
      var p = mg.attributes.position.array;
      for (var k = 0; k < NM; k++) { p[k * 3 + 1] += dt * 0.02; if (p[k * 3 + 1] > 2.7) p[k * 3 + 1] = 0.4; p[k * 3] += Math.sin(t * 0.3 + k) * dt * 0.01; }
      mg.attributes.position.needsUpdate = true;
    },
    dispose: function () { disposed = true; ctx.group.remove(root); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); texs.forEach(function (x) { x.dispose(); }); }
  };
  /* v1.cine (Banna, 29 Nov 2026): this world's own camera film and parallax depth, from vendor/lib/cine/cine-rig.js (HamzaCine). Settings: camera.filmEnabled, camera.filmSpeed. */
  (function () {
    var cd = null, gone = false, u = API.update, d = API.dispose;
    var sv2 = function (id, def) { try { var m = ctx.env.settings, o = m && m.objects && m.objects.filter(function (x) { return x.id === id; })[0]; return o && o.value !== undefined ? o.value : def; } catch (e) { return def; } };
    API.update = function (dt, t) { if (u) u.call(API, dt, t); if (cd) cd.update(dt, t); };
    API.dispose = function () { gone = true; if (cd) { cd.dispose(); cd = null; } if (d) d.call(API); };
    ctx.need(['cine/cine-rig.js']).then(function () {
      if (gone || !window.HamzaCine) return;
      cd = window.HamzaCine.depth(T, root, { color: 0x7fe9ff, radius: 4.4, still: false });
      if (sv2('camera.filmEnabled', true) !== false) API.film = window.HamzaCine.film(root, [
      { t: 0,  p: [0, 3.2, 8.4], l: [0, 0.5, 0], fov: 44 },
      { t: 4,  p: [2.49, 1.00, 4.56], l: [0, 0.55, 0], fov: 32, hap: 'tap' },
      { t: 8,  p: [4.35, 0.95, -1.49], l: [0, 0.55, 0], fov: 30, roll: 0.02, hap: 'tap' },
      { t: 12, p: [-0.73, 0.90, -4.54], l: [0, 0.55, 0], fov: 28, roll: -0.02, hap: 'tap' },
      { t: 16, p: [-4.80, 1.05, -0.06], l: [0, 0.55, 0], fov: 30, roll: 0, hap: 'tap' },
      { t: 20, p: [-1.84, 1.90, 6.34], l: [0, 0.6, 0], fov: 38, ease: 'settle' },
      { t: 23, p: [0, 2.6, 7.6], l: [0, 0.6, 0], fov: 44, ease: 'settle', hap: 'scene' }], { speed: Number(sv2('camera.filmSpeed', 1)) || 1 });
    }).catch(function (e) { console.warn('dialogue-table cine rig not loaded: ' + e.message); });
  })();
  return API;
});
