/* HamzaArch v1 (Banna, 29 Nov 2026). Shared architecture kit for environment scenes on three r128, loaded with ctx.need(['arch/arch-kit.js']).
   Why: the El Batron silo works because the room is real architecture (columns, slabs, beams, apertures) lit by baked light and additive shafts, not a glowing core with particles.
   This file gives every other world the same method with its own materials, proportions and light:
     var A = HamzaArch.create(T, { kinds:{concrete:0x8a8378, steel:0x2c2a27, sand:0x6e6455, glow:0xffffff}, key:[x,y,z], keyColor:0xe8c08a, cool:0xa9b6c2, ambient:0.1, fog:0x14110e, far:22, height:8 });
     A.box(kind,w,h,d,x,y,z,ry)  A.cyl(kind,rTop,rBot,h,seg,x,y,z,open)  A.put(kind,geometry,x,y,z,rx,ry,rz)  A.slab(kind,w,d,x,y,z)
     A.finish(root, own)  -> merges every part per kind into one mesh each (4 draw calls total) and returns the materials for uniform edits
   HamzaArch.shafts(T, root, own, list, opts) -> { update(camLocal, t), items }   additive volumetric light shafts with a floor pool each
   No DOM, no network, no particles. Palette of the 3D scene is the world's own (3D aesthetic rule of 29 Nov 2026). */
(function () {
  var NOISE = 'float hz(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }' +
    'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hz(i), hz(i + vec2(1.0, 0.0)), f.x), mix(hz(i + vec2(0.0, 1.0)), hz(i + vec2(1.0, 1.0)), f.x), f.y); }' +
    'float fbm(vec2 p){ return 0.55 * vn(p) + 0.3 * vn(p * 2.3 + 7.1) + 0.15 * vn(p * 5.7 + 3.3); }';
  function smooth(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function create(T, o) {
    o = o || {};
    var K = o.kinds || {}, H = o.height || 8, parts = {}, col = {};  // v2 options: looks:{concrete:{look,gloss,sheen,vein,scale},steel:{...},sand:{...}}, warmMix (0.4), sky via A.sky()
    ['concrete', 'steel', 'sand', 'glow'].forEach(function (k) { parts[k] = []; col[k] = new T.Color(K[k] != null ? K[k] : 0x888888); });
    var key = new T.Vector3().fromArray(o.key || [0.3, 0.85, 0.45]).normalize(), warm = new T.Color(o.keyColor || 0xe8c08a), cool = new T.Color(o.cool || 0xa9b6c2);
    var amb = o.ambient == null ? 0.1 : o.ambient, tmp = new T.Color(), nv = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), S1 = new T.Vector3(1, 1, 1);
    var span = o.span || 9;
    function bake(g, kind) {
      var p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), base = col[kind];
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), y = p.getY(i), z = p.getZ(i); nv.set(n.getX(i), n.getY(i), n.getZ(i));
        if (kind === 'glow') { c[i * 3] = base.r; c[i * 3 + 1] = base.g; c[i * 3 + 2] = base.b; continue; }
        var h = smooth(0, H, y), k = amb + (o.rise == null ? 0.5 : o.rise) * h * h + 0.45 * Math.max(0, nv.dot(key)) * (0.25 + 0.75 * h);
        tmp.copy(base).lerp(warm, (o.warmMix == null ? 0.4 : o.warmMix) * h).lerp(cool, 0.25 * (1 - h));
        var edge = 1 - 0.3 * smooth(span * 0.55, span, Math.max(Math.abs(x), Math.abs(z) * 0.8));
        tmp.multiplyScalar(k * edge); c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b;
      }
      g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
    }
    function put(kind, g, x, y, z, rx, ry, rz) { E.set(rx || 0, ry || 0, rz || 0); Q.setFromEuler(E); M.compose(new T.Vector3(x, y, z), Q, S1); g.applyMatrix4(M); parts[kind].push(bake(g, kind)); }
    function merge(list) {
      var vn = 0, inn = 0; list.forEach(function (g) { vn += g.attributes.position.count; inn += g.index ? g.index.count : g.attributes.position.count; });
      var P = new Float32Array(vn * 3), C = new Float32Array(vn * 3), N = new Float32Array(vn * 3), I = new Uint32Array(inn), ov = 0, oi = 0;
      list.forEach(function (g) { P.set(g.attributes.position.array, ov * 3); C.set(g.attributes.color.array, ov * 3); N.set(g.attributes.normal.array, ov * 3);
        var idx = g.index ? g.index.array : null, n = idx ? idx.length : g.attributes.position.count; for (var k = 0; k < n; k++) I[oi + k] = (idx ? idx[k] : k) + ov;
        ov += g.attributes.position.count; oi += n; g.dispose(); });
      var m = new T.BufferGeometry(); m.setAttribute('position', new T.BufferAttribute(P, 3)); m.setAttribute('color', new T.BufferAttribute(C, 3)); m.setAttribute('normal', new T.BufferAttribute(N, 3)); m.setIndex(new T.BufferAttribute(I, 1)); return m;
    }
    var api = {
      put: put,
      box: function (kind, w, h, d, x, y, z, ry) { put(kind, new T.BoxGeometry(w, h, d), x, y, z, 0, ry || 0, 0); },
      cyl: function (kind, rt, rb, h, seg, x, y, z, open) { put(kind, new T.CylinderGeometry(rt, rb, h, seg || 24, 1, !!open), x, y, z); },
      slab: function (kind, w, d, x, y, z) { put(kind, new T.PlaneGeometry(w, d, Math.max(1, Math.round(w)), Math.max(1, Math.round(d))), x, y, z, -Math.PI / 2, 0, 0); },
      finish: function (root, own) {
        var fogC = new T.Color(o.fog || 0x101418), mats = [], looks = o.looks || {}, out = {};
        var vsrc = 'varying vec3 vC; varying vec3 vP; varying vec3 vN; varying vec3 vNv; varying vec3 vMv; varying float vD; void main(){ vC = color; vP = position; vN = normal; vNv = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vMv = mv.xyz; vD = -mv.z; gl_Position = projectionMatrix * mv; }';
        // surface looks (v2, 29 Nov 2026): 0 concrete, 1 travertine bands, 2 polished marble with veins, 3 matte rubber/black paint, 4 timber, 5 brushed metal, 6 smooth plaster, 7 glazed tile
        var fsrc = 'uniform vec3 uFog; uniform float uFar; uniform float uNear; uniform float uGrain; uniform float uH; uniform float uLook; uniform float uGloss; uniform vec3 uSheen; uniform vec3 uVein; uniform float uScale; varying vec3 vC; varying vec3 vP; varying vec3 vN; varying vec3 vNv; varying vec3 vMv; varying float vD;' + NOISE +
          'void main(){ vec3 n = abs(normalize(vN)); vec2 q = (n.y > 0.6 ? vP.xz : (n.x > n.z ? vP.zy : vP.xy)) * uScale; vec3 c = vC; float sh = 0.0;' +
          ' if (uLook < 0.5) { float grain = fbm(q * 3.1); float stain = fbm(vec2((vP.x + vP.z) * 1.7, vP.y * 0.32)); c = vC * mix(1.0, 0.7 + 0.55 * grain, uGrain) * mix(1.0, 0.78 + 0.4 * stain, uGrain); }' +
          ' else if (uLook < 1.5) { float band = fbm(vec2(q.x * 0.5, q.y * 8.0 + fbm(q * 1.4) * 2.2)); float pit = step(0.92, vn(q * 13.0)) * 0.3; float joint = smoothstep(0.012, 0.0, abs(fract(q.y * 0.9) - 0.5) - 0.488) * 0.4; c = vC * (0.8 + 0.4 * band) * (1.0 - pit) * (1.0 - joint); sh = 0.25; }' +
          ' else if (uLook < 2.5) { float w = fbm(q * 1.6); float v = abs(sin((q.x * 1.1 + q.y * 0.8) * 2.0 + w * 7.0)); float vein = smoothstep(0.10, 0.0, v) * (0.35 + 0.65 * fbm(q * 4.0)); c = vC * (0.8 + 0.4 * w) + uVein * vein * 0.55; sh = 1.0; }' +
          ' else if (uLook < 3.5) { float sp = vn(q * 70.0); float scuff = vn(vec2(q.x * 3.0, q.y * 45.0)); c = vC * (0.82 + 0.3 * sp) * (0.9 + 0.2 * scuff); sh = 0.15; }' +
          ' else if (uLook < 4.5) { float plank = floor(q.x * 1.6); float g = vn(vec2(q.x * 1.6 * 3.0 + plank * 7.0, q.y * 55.0)); float seam = smoothstep(0.03, 0.0, abs(fract(q.x * 1.6) - 0.5) - 0.47); c = vC * (0.72 + 0.5 * g) * (0.85 + 0.3 * hz(vec2(plank, 3.0))) * (1.0 - 0.6 * seam); sh = 0.35; }' +
          ' else if (uLook < 5.5) { float st = vn(vec2(q.x * 2.0, q.y * 120.0)); c = vC * (0.75 + 0.5 * st); sh = 0.85; }' +
          ' else if (uLook < 6.5) { float soft = fbm(q * 0.9); c = vC * (0.93 + 0.14 * soft); sh = 0.2; }' +
          ' else { vec2 tq = q * 2.2; vec2 f = fract(tq); float grout = smoothstep(0.05, 0.0, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y))); c = vC * (0.88 + 0.2 * hz(floor(tq))) * (1.0 - 0.7 * grout); sh = 0.9 * (1.0 - grout); }' +
          ' if (n.y < 0.6 && uLook < 0.5) c *= 0.55 + 0.45 * smoothstep(0.0, 1.4, vP.y);' +
          ' vec3 V = normalize(-vMv); float fr = pow(1.0 - abs(dot(normalize(vNv), V)), 3.0); c += uSheen * fr * sh * uGloss;' +
          ' c = mix(c, uFog, smoothstep(uNear, uFar, vD) * 0.8);' +
          ' gl_FragColor = vec4(c, 1.0); }';
        function solidMat(kind) {
          var L = looks[kind]; var look = (L && L.look != null) ? L.look : 0;
          return new T.ShaderMaterial({ vertexColors: true, side: T.DoubleSide, uniforms: { uFog: { value: fogC }, uFar: { value: o.far || 22 }, uNear: { value: o.near || 3 }, uGrain: { value: o.grain == null ? 1 : o.grain }, uH: { value: H },
            uLook: { value: look }, uGloss: { value: (L && L.gloss != null) ? L.gloss : 0.6 }, uSheen: { value: new T.Color((L && L.sheen != null) ? L.sheen : (o.cool || 0xa9b6c2)) }, uVein: { value: new T.Color((L && L.vein != null) ? L.vein : 0xffffff) }, uScale: { value: (L && L.scale) || 1 } },
            vertexShader: vsrc, fragmentShader: fsrc });
        }
        var matG = new T.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }); if (own) own(matG); mats.push(matG);
        Object.keys(parts).forEach(function (k) { if (!parts[k].length) return; var g = merge(parts[k]); if (own) own(g); var mt = k === 'glow' ? matG : solidMat(k); if (k !== 'glow') { if (own) own(mt); mats.push(mt); out[k] = mt; } var m = new T.Mesh(g, mt); m.userData.noPick = true; root.add(m); });
        out.solid = out.concrete || out.steel || out.sand; out.glow = matG; return out;
      },
      // sky dome (v2): time of day as a gradient with a sun disc and glow; visible through slots and above. sky = {top, horizon, ground, sun, sunDir:[x,y,z], sunSize, glow, stars}
      sky: function (root, own, sk) {
        sk = sk || {}; var R = sk.radius || 90;
        var mm = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { uTop: { value: new T.Color(sk.top != null ? sk.top : 0x0a1220) }, uHor: { value: new T.Color(sk.horizon != null ? sk.horizon : 0x2a3b55) }, uGnd: { value: new T.Color(sk.ground != null ? sk.ground : 0x05080c) }, uSun: { value: new T.Color(sk.sun != null ? sk.sun : 0xffe2b0) }, uDir: { value: new T.Vector3().fromArray(sk.sunDir || [0.3, 0.3, -1]).normalize() }, uSize: { value: sk.sunSize || 0.0035 }, uGlow: { value: sk.glow == null ? 0.6 : sk.glow }, uStars: { value: sk.stars || 0 } },
          vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform vec3 uTop, uHor, uGnd, uSun, uDir; uniform float uSize, uGlow, uStars; varying vec3 vD;' + NOISE +
            'void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = h > 0.0 ? mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(uHor, uGnd, smoothstep(0.0, 0.35, -h));' +
            ' float s = max(dot(d, normalize(uDir)), 0.0); c += uSun * (pow(s, 6.0) * 0.35 * uGlow + pow(s, 60.0) * 0.5 * uGlow + smoothstep(1.0 - uSize, 1.0 - uSize * 0.5, s) * 1.6);' +
            ' if (uStars > 0.0 && h > 0.05) { vec2 sp = vec2(atan(d.z, d.x) * 60.0, h * 120.0); float st = step(0.9965, hz(floor(sp))); c += vec3(st) * uStars * smoothstep(0.05, 0.4, h); }' +
            ' gl_FragColor = vec4(c, 1.0); }' });
        var dome = new T.Mesh(new T.SphereGeometry(R, 32, 16), mm); dome.renderOrder = -10; dome.frustumCulled = false; dome.userData.noPick = true; root.add(dome);
        if (own) { own(mm); own(dome.geometry); } return dome;
      }
    };
    return api;
  }
  function shafts(T, root, own, list, o) {
    o = o || {};
    var D = new T.Vector3().fromArray(o.dir || [0.55, -1, -0.25]).normalize(), out = [];
    var vs = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
    list.forEach(function (s, i) {
      var top = new T.Vector3(s.x, s.y, s.z), len = top.y / -D.y, bottom = top.clone().addScaledVector(D, len), c = new T.Color(s.color || o.color || 0xe8eff5), op = s.op == null ? 0.5 : s.op;
      var mm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uC: { value: c.clone() }, uOp: { value: op }, uT: { value: 0 }, uSeed: { value: i * 1.7 } }, vertexShader: vs,
        fragmentShader: 'uniform vec3 uC; uniform float uOp; uniform float uT; uniform float uSeed; varying vec2 vU; void main(){ float x = 1.0 - abs(vU.x * 2.0 - 1.0); float a = pow(x, 1.6) * mix(0.45, 1.0, vU.y) * smoothstep(0.0, 0.12, vU.y); a *= 0.8 + 0.2 * sin(uT * 0.5 + uSeed + vU.y * 4.0); gl_FragColor = vec4(uC * a * uOp, 1.0); }' });
      var m = new T.Mesh(new T.PlaneGeometry(1, 1), mm); m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.noPick = true; root.add(m);
      var pm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uC: { value: c.clone() }, uOp: { value: op * 1.8 } }, vertexShader: vs,
        fragmentShader: 'uniform vec3 uC; uniform float uOp; varying vec2 vU; void main(){ float d = length((vU - 0.5) * vec2(1.0, 1.6)); gl_FragColor = vec4(uC * smoothstep(0.5, 0.05, d) * uOp, 1.0); }' });
      var pool = new T.Mesh(new T.PlaneGeometry((s.w || 0.8) * 2.4, (s.w || 0.8) * 1.3), pm); pool.rotation.x = -Math.PI / 2; pool.rotation.z = Math.atan2(D.z, D.x); pool.position.set(bottom.x, s.floor == null ? 0.02 : s.floor, bottom.z); pool.userData.noPick = true; root.add(pool);
      if (own) { own(mm); own(pm); own(m.geometry); own(pool.geometry); }
      out.push({ m: m, pool: pool, mid: top.clone().add(bottom).multiplyScalar(0.5), len: top.distanceTo(bottom), w: s.w || 0.8, op: op, mm: mm, pm: pm, tag: s.tag });
    });
    var cw = new T.Vector3(), side = new T.Vector3(), nrm = new T.Vector3(), basis = new T.Matrix4();
    return { items: out, dir: D, update: function (camLocal, t) {
      out.forEach(function (s) {
        cw.copy(camLocal).sub(s.mid); side.crossVectors(D, cw).normalize(); nrm.crossVectors(side, D).normalize();
        basis.makeBasis(side.clone().multiplyScalar(s.w), D.clone().multiplyScalar(-s.len), nrm); basis.setPosition(s.mid); s.m.matrix.copy(basis); s.mm.uniforms.uT.value = t; });
    } };
  }
  window.HamzaArch = { create: create, shafts: shafts, NOISE: NOISE, smooth: smooth };
})();
