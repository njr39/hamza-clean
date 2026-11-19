/* glove3d.js - Hamza chrome gloves, 3D, driven by all 21 hand points per hand (42 for two hands).
   Look: dark gunmetal chrome plates, darker joint knuckles, a green light on every one of the 21 points,
   matched to Tarek's approved renders (assets/gloves/*.webp).
   Size stays fixed on screen. Every finger joint follows the real hand: directions come from MediaPipe's
   3D "world" points, lengths come from one fixed glove, so the glove bends like the hand but never grows or shrinks.
   API (same shape as CerebroHands.makeGloves):
     var G = CerebroGlove3D.make(canvas, THREE);
     G.draw(hands, video, timeSeconds, dtSeconds)   hands: [{ landmarks, world, g }]  (or { world, screen:{x,y} } for demos)
     G.toScreen(p)  G.resize()  G.tip(i)  -> screen point of glove i's index tip (what it touches)
     CerebroGlove3D.demoHand(pose, t, side) -> { world, landmarks } synthetic hand for tests and the lab
     CerebroGlove3D.solve(world, out) -> fixed-size joints (pure, testable in Node) */
(function (root) {
  "use strict";
  // One fixed glove, right hand, palm toward the viewer, fingers up. Units: wrist to middle fingertip = 0.83.
  var C = [[0, 0, 0], [-.13, .08, .03], [-.23, .18, .05], [-.30, .28, .06], [-.35, .37, .06],
    [-.10, .42, 0], [-.11, .58, 0], [-.115, .68, 0], [-.12, .77, 0],
    [0, .44, 0], [0, .62, 0], [0, .73, 0], [0, .83, 0],
    [.09, .41, 0], [.10, .57, 0], [.105, .67, 0], [.11, .75, 0],
    [.17, .36, 0], [.19, .48, 0], [.20, .56, 0], [.21, .63, 0]];
  var PARENT = [-1, 0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19];
  var LEN = C.map(function (p, i) { if (!i) return 0; var q = C[PARENT[i]]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); });
  // radius of the segment that ends at joint i
  var RAD = [.08, .068, .064, .060, .056, .058, .056, .053, .049, .060, .058, .055, .050, .056, .054, .051, .047, .050, .048, .045, .042];
  var SEGS = [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16], [17, 18], [18, 19], [19, 20]];

  // MediaPipe world points (metres, x right, y down, z away from camera is +) -> glove space (x mirrored like the screen, y up, z toward viewer)
  function conv(p) { return [-(p.x || 0), -(p.y || 0), -(p.z || 0)]; }
  // Fixed-size joints from a hand's 21 world points. out: array of 21 [x,y,z]
  function solve(world, out) {
    out = out || C.map(function () { return [0, 0, 0]; });
    var v = world.map(conv);
    out[0][0] = out[0][1] = out[0][2] = 0;
    for (var i = 1; i < 21; i++) {
      var a = v[PARENT[i]], b = v[i], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1e-9, o = out[PARENT[i]];
      out[i][0] = o[0] + dx / l * LEN[i]; out[i][1] = o[1] + dy / l * LEN[i]; out[i][2] = o[2] + dz / l * LEN[i];
    }
    return out;
  }

  // Synthetic hand for the lab and tests. pose: open | point | pinch | fist | thumbs_up | {curls}
  var POSES = {
    open: { t: [0, .1, .1], f: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], s: [.0, 0, .06, .12], p: 0, u: 0 },
    point: { t: [.9, .6, .5], f: [[0, 0, 0], [1.5, 1.7, 1.0], [1.5, 1.7, 1.0], [1.4, 1.7, 1.0]], s: [0, 0, 0, 0], p: 0, u: 0 },
    pinch: { t: [.4, .3, .3], f: [[.7, .8, .5], [.3, .35, .25], [.25, .3, .2], [.2, .25, .2]], s: [0, 0, .05, .12], p: 1, u: 0 },
    fist: { t: [1.0, .7, .6], f: [[1.55, 1.75, 1.1], [1.55, 1.75, 1.1], [1.5, 1.75, 1.1], [1.45, 1.7, 1.1]], s: [0, 0, 0, 0], p: 0, u: 0 },
    thumbs_up: { t: [0, 0, 0], f: [[1.55, 1.75, 1.1], [1.55, 1.75, 1.1], [1.5, 1.75, 1.1], [1.45, 1.7, 1.1]], s: [0, 0, 0, 0], p: 0, u: 1 }
  };
  function rotX(p, a) { var c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }
  function rotY(p, a) { var c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }
  function rotZ(p, a) { var c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; }
  function mixPose(a, b, k) { a = a || POSES.open; b = b || POSES.open; var m = function (x, y) { return x.map(function (v, i) { return Array.isArray(v) ? m(v, y[i]) : v + (y[i] - v) * k; }); };
    return { t: m(a.t, b.t), f: m(a.f, b.f), s: m(a.s, b.s), p: (a.p || 0) + ((b.p || 0) - (a.p || 0)) * k, u: (a.u || 0) + ((b.u || 0) - (a.u || 0)) * k }; }
  function demoHand(pose, t, side, yaw, roll, pitch) {
    var P = typeof pose === "string" ? POSES[pose] || POSES.open : pose;
    var J = C.map(function (p) { return p.slice(); });
    // fingers: bend each joint toward the palm (curl turns the finger around the x axis, toward -z = into the palm, which faces the viewer here)
    [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]].forEach(function (ch, fi) {
      var curls = P.f[fi], spread = P.s[fi], acc = 0, base = J[ch[0]];
      for (var k = 1; k < 4; k++) {
        acc += curls[k - 1];
        var d = [C[ch[k]][0] - C[ch[k - 1]][0], C[ch[k]][1] - C[ch[k - 1]][1], C[ch[k]][2] - C[ch[k - 1]][2]];
        d = rotZ(d, -spread); d = rotX(d, acc);
        J[ch[k]] = [J[ch[k - 1]][0] + d[0], J[ch[k - 1]][1] + d[1], J[ch[k - 1]][2] + d[2]];
      }
    });
    // thumb: swings across the palm and bends
    var tc = P.t, acc = 0;
    for (var k = 2; k < 5; k++) {
      acc += tc[k - 2];
      var d = [C[k][0] - C[k - 1][0], C[k][1] - C[k - 1][1], C[k][2] - C[k - 1][2]];
      d = rotY(d, acc * .5); d = rotX(d, acc * .55); d = rotZ(d, -acc * .6);
      J[k] = [J[k - 1][0] + d[0], J[k - 1][1] + d[1], J[k - 1][2] + d[2]];
    }
    // pinch: the thumb reaches for the index tip; thumbs up: the thumb stands straight up
    var pw = P.p || 0, uw = P.u || 0;
    if (pw > .001 || uw > .001) for (var q = 2; q < 5; q++) {
      var prev = J[q - 1], cur = [J[q][0] - prev[0], J[q][1] - prev[1], J[q][2] - prev[2]], lc = Math.hypot(cur[0], cur[1], cur[2]) || 1;
      var tgt = [J[8][0] - prev[0], J[8][1] - prev[1], J[8][2] - prev[2] + .02], lt = Math.hypot(tgt[0], tgt[1], tgt[2]) || 1;
      var upv = [-.15, 1, .25], lu = Math.hypot(upv[0], upv[1], upv[2]);
      var dd = [0, 1, 2].map(function (k2) { return cur[k2] / lc * (1 - pw - uw) + tgt[k2] / lt * pw + upv[k2] / lu * uw; }), ld = Math.hypot(dd[0], dd[1], dd[2]) || 1;
      for (var r = q; r < 5; r++) { /* keep later joints attached */ }
      var L = LEN[q]; J[q] = [prev[0] + dd[0] / ld * L, prev[1] + dd[1] / ld * L, prev[2] + dd[2] / ld * L];
    }
    if (side === "left") J = J.map(function (p) { return [-p[0], p[1], p[2]]; });
    J = J.map(function (p) { var q = rotY(p, yaw || 0); q = rotX(q, pitch || 0); return rotZ(q, roll || 0); });
    // back to MediaPipe world (inverse of conv), around the hand centre
    var world = J.map(function (p) { return { x: -p[0] * .19, y: -(p[1] - .4) * .19, z: -p[2] * .19 }; });
    var landmarks = J.map(function (p) { return { x: .5 - p[0] * .3, y: .62 - p[1] * .3, z: -p[2] * .3 }; });
    return { world: world, landmarks: landmarks };
  }

  var api = { solve: solve, demoHand: demoHand, POSES: POSES, mixPose: mixPose, LEN: LEN, C: C, PARENT: PARENT };
  if (typeof window === "undefined") { if (typeof module !== "undefined") module.exports = api; return; }

  api.make = function (canvas, THREE, opts) {
    opts = opts || {};
    var R = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(innerWidth, innerHeight); R.setClearColor(0x000000, 0);
    R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .82;
    var scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, innerWidth, 0, -innerHeight, -4000, 4000);
    cam.position.z = 1000;
    // studio reflections for the chrome
    try { var pm = new THREE.PMREMGenerator(R); var env = THREE.RoomEnvironment ? new THREE.RoomEnvironment() : null; if (env) scene.environment = pm.fromScene(env, .02).texture; } catch (e) {}
    var key = new THREE.DirectionalLight(0xffffff, .9); key.position.set(-.4, 1, .9); scene.add(key);
    var rim = new THREE.DirectionalLight(0xbfe6ff, .45); rim.position.set(.8, -.2, .5); scene.add(rim);

    var M = {
      // satin gunmetal panels with polished chrome rims, like the renders
      plate: new THREE.MeshStandardMaterial({ color: 0x575c63, metalness: .92, roughness: .46, envMapIntensity: .42 }),
      rim: new THREE.MeshStandardMaterial({ color: 0xb4bac3, metalness: 1, roughness: .08, envMapIntensity: .95 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x6d737b, metalness: 1, roughness: .14, envMapIntensity: .8 }),
      inset: new THREE.MeshStandardMaterial({ color: 0x45494f, metalness: .85, roughness: .55, envMapIntensity: .35, side: THREE.DoubleSide }),
      led: new THREE.MeshBasicMaterial({ color: 0x3dff6e, toneMapped: false }),
      pad: new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: .25, roughness: .82, envMapIntensity: .3, side: THREE.DoubleSide }),
      cuff: new THREE.MeshStandardMaterial({ color: 0x51565c, metalness: .92, roughness: .46, envMapIntensity: .42 })
    };
    var glowTex = (function () { var c = document.createElement("canvas"); c.width = c.height = 64; var x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(90,255,130,.95)"); g.addColorStop(.3, "rgba(40,230,90,.35)"); g.addColorStop(1, "rgba(40,230,90,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

    // a rounded, slightly waisted finger plate along +Y, length L, radius r, with a groove ring
    var segGeo = {};
    function segGeometry(L, r) {
      var key = L.toFixed(3) + ":" + r.toFixed(3); if (segGeo[key]) return segGeo[key];
      var pts = [], n = 7, i;
      for (i = 0; i <= n; i++) { var a = -Math.PI / 2 + (i / n) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r * .92, r * .92 + Math.sin(a) * r * .92)); }
      var body = [[.25, 1.0], [.75, 1.0]];
      body.forEach(function (b) { pts.push(new THREE.Vector2(r * b[1], L * b[0])); });
      for (i = 0; i <= n; i++) { var a2 = (i / n) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a2) * r * .9, L - r * .9 + Math.sin(a2) * r * .9)); }
      pts[pts.length - 1].x = 0;
      return (segGeo[key] = new THREE.LatheGeometry(pts, 22));
    }
    var sphere = new THREE.SphereGeometry(1, 20, 14), ledGeo = new THREE.SphereGeometry(1, 10, 8);
    var cuffGeo = new THREE.CylinderGeometry(.15, .165, .16, 36, 1, true);
    var cuffRing = new THREE.TorusGeometry(.158, .014, 10, 48);
    var rimGeo = new THREE.TorusGeometry(1, .09, 8, 32);

    function palmMesh(mat) { var g = new THREE.BufferGeometry(); var m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; }

    function makeGlove() {
      var grp = new THREE.Group(); grp.visible = false; scene.add(grp);
      var segs = SEGS.map(function (s) { var L = LEN[s[1]], r = RAD[s[1]], m = new THREE.Mesh(segGeometry(Math.max(.01, L * .98), r), M.plate); grp.add(m);
        // polished chrome rims at both ends of every plate
        var r1 = new THREE.Mesh(rimGeo, M.rim), r2 = new THREE.Mesh(rimGeo, M.rim); r1.scale.setScalar(r * 1.02); r2.scale.setScalar(r * 1.02); r1.rotation.x = r2.rotation.x = Math.PI / 2;
        r1.position.y = L * .2; r2.position.y = L * .8; m.add(r1); m.add(r2);
        // the palm side gets a dark grip pad, the back gets a raised chrome ridge: that is what makes a right hand read as a right hand
        var pad = new THREE.Mesh(sphere, M.pad), ridge = new THREE.Mesh(sphere, M.rim); grp.add(pad); grp.add(ridge);
        return { a: s[0], b: s[1], m: m, r: r, L: L, pad: pad, ridge: ridge }; });
      var kbar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 18, 1), M.rim); grp.add(kbar);
      var knuck = C.map(function (p, i) { var m = new THREE.Mesh(sphere, M.dark); var r = (i === 0 ? .06 : RAD[i] * .97); m.scale.setScalar(r); grp.add(m); return m; });
      var leds = C.map(function () { var m = new THREE.Mesh(ledGeo, M.led); m.scale.setScalar(.012); grp.add(m);
        var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(.05); grp.add(s); return { m: m, s: s }; });
      var palmRim = new THREE.Mesh(new THREE.BufferGeometry(), M.rim); palmRim.frustumCulled = false;
      var palm = palmMesh(M.plate), inA = palmMesh(M.inset), inB = palmMesh(M.inset); grp.add(palm); grp.add(inA); grp.add(inB); grp.add(palmRim);
      var cuff = new THREE.Group(); var cb = new THREE.Mesh(cuffGeo, M.cuff); cuff.add(cb); var cr1 = new THREE.Mesh(cuffRing, M.rim); cr1.rotation.x = Math.PI / 2; cr1.position.y = .075; cuff.add(cr1);
      var cr2 = cr1.clone(); cr2.position.y = -.075; cuff.add(cr2); var cr3 = cr1.clone(); cr3.position.y = .03; cr3.scale.setScalar(1.005); cuff.add(cr3); grp.add(cuff);
      return { grp: grp, segs: segs, knuck: knuck, leds: leds, palm: palm, inA: inA, inB: inB, palmRim: palmRim, cuff: cuff, kbar: kbar, right: true, B: new THREE.Vector3(0, 0, -1), J: C.map(function () { return [0, 0, 0]; }), S: null, pos: null, on: 0 };
    }
    var gloves = [makeGlove(), makeGlove()];

    // ---- palm: a pillowed chrome plate through wrist, thumb base and the four knuckles, rebuilt every frame ----
    var V = function (a) { return new THREE.Vector3(a[0], a[1], a[2]); };
    function chaikin(pts, it) { for (var k = 0; k < it; k++) { var o = []; for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length];
      o.push(a.clone().lerp(b, .25), a.clone().lerp(b, .75)); } pts = o; } return pts; }
    function buildPalm(gl) {
      var J = gl.J, p0 = V(J[0]), p1 = V(J[1]), p2 = V(J[2]), p5 = V(J[5]), p9 = V(J[9]), p13 = V(J[13]), p17 = V(J[17]);
      var side = p5.clone().sub(p17).normalize(), fwd = p9.clone().sub(p0).normalize(), n = new THREE.Vector3().crossVectors(side, fwd).normalize();
      // in screen (mirrored) space, side x forward points out of the BACK of a real right hand, out of the palm of a real left hand
      gl.B.copy(n).multiplyScalar(gl.right ? 1 : -1);
      gl.inA.material = gl.right ? M.inset : M.pad; gl.inB.material = gl.right ? M.pad : M.inset;
      var kb = p5.clone().addScaledVector(side, .02).add(p17.clone().addScaledVector(side, -.02)).multiplyScalar(.5).addScaledVector(gl.B, .062).addScaledVector(fwd, -.015);
      gl.kbar.position.copy(kb); gl.kbar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), side); gl.kbar.scale.set(.03, p5.distanceTo(p17) + .08, .03);
      var out = [p0.clone().addScaledVector(side, .13).addScaledVector(fwd, -.01), p1.clone().lerp(p2, .3).addScaledVector(side, .02), p5.clone().addScaledVector(side, .05).addScaledVector(fwd, .03),
        p9.clone().addScaledVector(fwd, .045), p13.clone().addScaledVector(fwd, .04), p17.clone().addScaledVector(side, -.05).addScaledVector(fwd, .02), p0.clone().addScaledVector(side, -.13).addScaledVector(fwd, -.01)];
      out = chaikin(out, 2);
      var c = new THREE.Vector3(); out.forEach(function (o) { c.add(o); }); c.multiplyScalar(1 / out.length);
      var t = .06, N = out.length, pos = [], idx = [];
      function push(v) { pos.push(v.x, v.y, v.z); return pos.length / 3 - 1; }
      var cT = push(c.clone().addScaledVector(n, t * 1.15)), cB = push(c.clone().addScaledVector(n, -t * 1.15));
      var rings = [[.86, t], [1, t * .55], [1, -t * .55], [.86, -t]].map(function (r) { return out.map(function (o) { return push(c.clone().lerp(o, r[0]).addScaledVector(n, r[1])); }); });
      for (var i = 0; i < N; i++) { var j = (i + 1) % N;
        idx.push(cT, rings[0][i], rings[0][j]); idx.push(cB, rings[3][j], rings[3][i]);
        for (var r = 0; r < 3; r++) { var a = rings[r][i], b = rings[r][j], d = rings[r + 1][j], e = rings[r + 1][i]; idx.push(a, e, b, b, e, d); } }
      var g = gl.palm.geometry; g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      // inset plates on both faces
      [[gl.inA, 1], [gl.inB, -1]].forEach(function (q) { var ip = [], ii = [], cc = c.clone().addScaledVector(n, (t * 1.15 + .004) * q[1]);
        ip.push(cc.x, cc.y, cc.z); out.forEach(function (o) { var v = c.clone().lerp(o, .58).addScaledVector(n, (t * 1.02 + .004) * q[1]); ip.push(v.x, v.y, v.z); });
        for (var i2 = 0; i2 < N; i2++) ii.push(0, 1 + i2, 1 + (i2 + 1) % N);
        var g2 = q[0].geometry; g2.setAttribute("position", new THREE.Float32BufferAttribute(ip, 3)); g2.setIndex(ii); g2.computeVertexNormals(); });
      try { var rc = new THREE.CatmullRomCurve3(out.map(function (o) { return c.clone().lerp(o, 1.0); }), true);
        var old = gl.palmRim.geometry; gl.palmRim.geometry = new THREE.TubeGeometry(rc, 56, .012, 6, true); old.dispose(); } catch (e) {}
      // cuff sits below the wrist, along the forearm
      gl.cuff.position.copy(p0).addScaledVector(fwd, -.09);
      gl.cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fwd);
    }

    var up = new THREE.Vector3(0, 1, 0), tA = new THREE.Vector3(), tB = new THREE.Vector3();
    function place(gl) {
      var J = gl.J;
      gl.segs.forEach(function (s) { tA.set(J[s.a][0], J[s.a][1], J[s.a][2]); tB.set(J[s.b][0], J[s.b][1], J[s.b][2]);
        var d = tB.clone().sub(tA), l = d.length() || 1e-6; d.multiplyScalar(1 / l);
        s.m.position.copy(tA).addScaledVector(d, s.r * .25); s.m.quaternion.setFromUnitVectors(up, d); });
      gl.knuck.forEach(function (m, i) { m.position.set(J[i][0], J[i][1], J[i][2]); });
      // lights face the viewer so all 21 points stay visible
      buildPalm(gl);
      var B = gl.B, z = new THREE.Vector3(), x = new THREE.Vector3(), mtx = new THREE.Matrix4();
      gl.segs.forEach(function (s) { tA.set(J[s.a][0], J[s.a][1], J[s.a][2]); tB.set(J[s.b][0], J[s.b][1], J[s.b][2]);
        var d = tB.clone().sub(tA).normalize(), mid = tA.clone().lerp(tB, .5);
        z.copy(B).addScaledVector(d, -B.dot(d)); if (z.lengthSq() < 1e-6) z.set(0, 0, 1); z.normalize(); x.crossVectors(d, z);
        mtx.makeBasis(x, d, z);
        s.pad.quaternion.setFromRotationMatrix(mtx); s.pad.position.copy(mid).addScaledVector(z, -s.r * .7); s.pad.scale.set(s.r * .78, s.L * .34, s.r * .36);
        s.ridge.quaternion.copy(s.pad.quaternion); s.ridge.position.copy(mid).addScaledVector(z, s.r * .72); s.ridge.scale.set(s.r * .42, s.L * .3, s.r * .3); });
      gl.leds.forEach(function (L, i) { var r = i === 0 ? .075 : RAD[i] * 1.05; var p = new THREE.Vector3(J[i][0], J[i][1], J[i][2]);
        if (i === 0) { L.m.position.copy(p).addScaledVector(B, .09); } else L.m.position.copy(p).addScaledVector(B, r);
        // facing the camera = the back is toward you: full light; palm toward you: the light sits just in front so the point still shows, smaller
        var backToCam = B.z > 0; if (!backToCam) { L.m.position.copy(p); L.m.position.z += r * .9; }
        L.m.scale.setScalar(backToCam ? .013 : .008); L.s.scale.setScalar(backToCam ? .055 : .03); L.s.position.copy(L.m.position); L.s.position.z += .01; });
    }

    // ---- smoothing: fast when the hand moves, steady when it rests (a simple one-euro style filter) ----
    function smooth(gl, target, dt) {
      if (!gl.S) { gl.S = target.map(function (p) { return p.slice(); }); return gl.S; }
      for (var i = 0; i < 21; i++) { var a = gl.S[i], b = target[i], sp = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / Math.max(dt, 1e-3);
        var k = 1 - Math.exp(-dt * (14 + sp * 30)); a[0] += (b[0] - a[0]) * k; a[1] += (b[1] - a[1]) * k; a[2] += (b[2] - a[2]) * k; }
      return gl.S;
    }

    var map = { s: 1, ox: 0, oy: 0 };
    function fit(vw, vh) { var s = Math.max(innerWidth / vw, innerHeight / vh); map = { s: s, ox: (innerWidth - vw * s) / 2, oy: (innerHeight - vh * s) / 2, vw: vw, vh: vh }; }
    function toScreen(p) { var vw = map.vw || 640, vh = map.vh || 480; return { x: (1 - p.x) * vw * map.s + map.ox, y: p.y * vh * map.s + map.oy, z: p.z || 0 }; }
    function sizePx() { return opts.size ? opts.size() : Math.round(Math.max(170, Math.min(320, innerHeight * (innerWidth < 640 ? .26 : .32)))); }
    var tmpW = C.map(function () { return [0, 0, 0]; });

    var G = {
      swapHands: false,
      toScreen: toScreen,
      resize: function () { R.setSize(innerWidth, innerHeight); cam.right = innerWidth; cam.bottom = -innerHeight; cam.updateProjectionMatrix(); if (map.vw) fit(map.vw, map.vh); },
      tip: function (i) { var gl = gloves[i]; if (!gl || !gl.grp.visible) return null; var J = gl.J, s = gl.grp.scale.x; return { x: gl.grp.position.x + J[8][0] * s, y: -(gl.grp.position.y + J[8][1] * s) }; },
      draw: function (hands, video, t, dt) {
        dt = Math.min(.1, dt || 1 / 60);
        if (video && video.videoWidth && map.vw !== video.videoWidth) fit(video.videoWidth, video.videoHeight);
        var S = sizePx() / .83;
        gloves.forEach(function (gl, gi) {
          var h = hands && hands[gi];
          if (!h || !(h.world || h.landmarks)) { gl.on = Math.max(0, gl.on - dt * 5); gl.grp.scale.setScalar(S * (.9 + .1 * gl.on)); gl.grp.visible = gl.on > .02; if (!gl.grp.visible) { gl.S = null; gl.pos = null; } return; }
          var world = h.world && h.world.length === 21 ? h.world : h.landmarks.map(function (p) { return { x: p.x * 1.33, y: p.y, z: p.z || 0 }; });
          var J = smooth(gl, solve(world, tmpW), dt); for (var i = 0; i < 21; i++) { gl.J[i][0] = J[i][0]; gl.J[i][1] = J[i][1]; gl.J[i][2] = J[i][2]; }
          // where the glove sits: its index tip on the real index tip when pointing or pinching, its palm on the real palm otherwise
          var name = h.g && h.g.name, anchorJ, anchorS;
          if (h.screen) { anchorS = h.screen; anchorJ = [(gl.J[0][0] + gl.J[9][0]) / 2, (gl.J[0][1] + gl.J[9][1]) / 2]; }
          else {
            var L = h.landmarks, sc = function (j) { return toScreen(L[j]); };
            if (name === "pinch") { var a = sc(4), b = sc(8); anchorS = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; anchorJ = [(gl.J[4][0] + gl.J[8][0]) / 2, (gl.J[4][1] + gl.J[8][1]) / 2]; }
            else if (name === "point") { anchorS = sc(8); anchorJ = [gl.J[8][0], gl.J[8][1]]; }
            else { var w = sc(0), m = sc(9); anchorS = { x: (w.x + m.x) / 2, y: (w.y + m.y) / 2 }; anchorJ = [(gl.J[0][0] + gl.J[9][0]) / 2, (gl.J[0][1] + gl.J[9][1]) / 2]; }
          }
          var tx = anchorS.x - anchorJ[0] * S, ty = -anchorS.y - anchorJ[1] * S;
          if (!gl.pos) gl.pos = { x: tx, y: ty };
          var k = 1 - Math.exp(-dt * 16); gl.pos.x += (tx - gl.pos.x) * k; gl.pos.y += (ty - gl.pos.y) * k;
          // MediaPipe labels hands as if the picture were mirrored; our camera frames are not, so its "Left" is the real right hand
          var lab = h.handed || "Left"; gl.right = (lab === "Left") !== !!G.swapHands;
          gl.on = Math.min(1, gl.on + dt * 6); gl.grp.visible = true;
          gl.grp.position.set(gl.pos.x, gl.pos.y, 0); gl.grp.scale.setScalar(S * (.9 + .1 * gl.on));
          place(gl);
        });
        R.render(scene, cam);
      }
    };
    return G;
  };
  root.CerebroGlove3D = api;
})(typeof window !== "undefined" ? window : this);
