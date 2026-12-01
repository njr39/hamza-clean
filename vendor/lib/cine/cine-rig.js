/* HamzaCine v1 (Banna, 29 Nov 2026). Shared cinematic rig for environment scenes on three r128. No dependencies, no imports.
   Language drawn from 2025-26 WebGL showcase practice (long single-take push-ins, lens breathing, parallax depth layers; see workspace/BN_cine/cine-references.md).
   HamzaCine.film(root, beats, opts) -> { duration, at(t) }  the shape the stage's envFilmApply reads (pos, look, fov, roll). Beats are in the scene's local space.
     beat: { t, p:[x,y,z], l:[x,y,z], fov, roll, ease:'glide'|'settle'|'snap'|'linear', hap:'tap'|'scene'|'pinch' }
     Every beat with hap fires the stage's haptic utility (window.HamzaHaptics = bnHap) once when the film crosses it; the stage already skips films under reduced motion.
   HamzaCine.depth(T, root, opts) -> { update(dt,t), dispose() }  three parallax mote layers (near, mid, far) in a custom shader; they slide against each other as the camera moves.
   Never moves the camera outside a film. Never touches the DOM or network. */
(function () {
  var EASE = {
    linear: function (x) { return x; },
    glide: function (x) { return x * x * x * (x * (x * 6 - 15) + 10); },
    snap: function (x) { return 1 - Math.pow(1 - x, 4); },
    settle: function (x) { var c = 1.35; var y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y; }
  };
  function lerp(a, b, k) { return a + (b - a) * k; }
  function hap(kind) { try { var H = window.HamzaHaptics; if (H && typeof H[kind] === 'function') H[kind](); } catch (e) {} }
  function film(root, beats, opts) {
    opts = opts || {};
    var k = Math.max(0.5, Math.min(2, opts.speed || 1));
    var B = beats.map(function (b) { return { t: b.t * k, p: b.p, l: b.l, fov: b.fov || 46, roll: b.roll || 0, ease: b.ease || 'glide', hap: b.hap || null }; });
    var duration = B[B.length - 1].t, last = -1, T3 = null;
    function at(t) {
      t = Math.max(0, Math.min(duration, t));
      if (t < last) last = -1;                                   // replay: re-arm the haptic beats
      for (var h = 0; h < B.length; h++) if (B[h].hap && B[h].t > last && B[h].t <= t) hap(B[h].hap);
      last = t;
      var i = 0; while (i < B.length - 2 && t > B[i + 1].t) i++;
      var a = B[i], b = B[i + 1], u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1, e = (EASE[b.ease] || EASE.glide)(Math.max(0, Math.min(1, u)));
      // breathing: a slow sub-pixel sway so the take never reads as a dolly on rails
      var br = opts.breath === 0 ? 0 : (opts.breath || 0.012), s1 = Math.sin(t * 0.9) * br, s2 = Math.sin(t * 1.3 + 1.7) * br;
      var o = root.userData && root.userData.__cineV;
      if (!o) { var V = root.position.constructor; o = { p: new V(), l: new V() }; root.userData = root.userData || {}; root.userData.__cineV = o; }
      o.p.set(lerp(a.p[0], b.p[0], e) + s1, lerp(a.p[1], b.p[1], e) + s2, lerp(a.p[2], b.p[2], e));
      o.l.set(lerp(a.l[0], b.l[0], e), lerp(a.l[1], b.l[1], e), lerp(a.l[2], b.l[2], e));
      root.updateMatrixWorld(true);
      return { pos: root.localToWorld(o.p.clone()), look: root.localToWorld(o.l.clone()), fov: lerp(a.fov, b.fov, e), roll: lerp(a.roll, b.roll, e) };
    }
    return { duration: duration, at: at, beats: B };
  }
  function depth(T, root, o) {
    o = o || {};
    var col = new T.Color(o.color || 0xb4ddff), geos = [], mats = [], pts = [], R = o.radius || 4.4;
    var layers = [{ n: o.near || 60, r0: R * 0.35, r1: R * 0.8, size: 5.2, a: 0.5, spd: 0.020 }, { n: o.mid || 120, r0: R * 0.8, r1: R * 1.5, size: 3.4, a: 0.38, spd: 0.011 }, { n: o.far || 200, r0: R * 1.5, r1: R * 2.6, size: 2.2, a: 0.26, spd: 0.005 }];
    var vs = 'attribute float aS; attribute float aP; uniform float uT, uSize, uPx; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float tw = 0.65 + 0.35 * sin(uT * 0.8 + aP * 6.2831); vA = tw * smoothstep(0.5, 3.0, -mv.z); gl_PointSize = uSize * aS * uPx / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }';
    var fs = 'uniform vec3 uC; uniform float uA; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); float m = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(uC, m * m * uA * vA); }';
    var px = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2) * 120;
    layers.forEach(function (L) {
      var g = new T.BufferGeometry(), pos = new Float32Array(L.n * 3), s = new Float32Array(L.n), ph = new Float32Array(L.n);
      for (var i = 0; i < L.n; i++) {
        var r = L.r0 + Math.random() * (L.r1 - L.r0), th = Math.random() * 6.2832, y = (Math.random() - 0.5) * R * 1.4;
        pos[i * 3] = Math.cos(th) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(th) * r; s[i] = 0.5 + Math.random(); ph[i] = Math.random();
      }
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aS', new T.BufferAttribute(s, 1)); g.setAttribute('aP', new T.BufferAttribute(ph, 1));
      var m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: { value: 0 }, uC: { value: col }, uA: { value: L.a }, uSize: { value: L.size }, uPx: { value: px } }, vertexShader: vs, fragmentShader: fs });
      var p = new T.Points(g, m); p.frustumCulled = false; p.userData.noPick = true; p.raycast = function () {}; p.userData.spd = L.spd; root.add(p); geos.push(g); mats.push(m); pts.push(p);
    });
    return {
      update: function (dt, t) { mats.forEach(function (m) { m.uniforms.uT.value = t; }); if (!o.still) pts.forEach(function (p) { p.rotation.y += dt * p.userData.spd; }); },
      dispose: function () { pts.forEach(function (p) { root.remove(p); }); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); }
    };
  }
  window.HamzaCine = { film: film, depth: depth, EASE: EASE };
})();
