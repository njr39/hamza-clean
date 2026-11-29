/* Pitch Studio V4: 3D ENERGY TETHERS (replaces the skin tattoos). 29 Nov 2026, BN.
   Per hand, five tethers run from the fingertips to what the hand holds (a node) or to the Core. Each is a real 3D tube
   (MeshPhysicalMaterial: satin cobalt body, clear coat, the stage's image light) with a patched shader (onBeforeCompile):
   ice-cyan pulses travel along it, speed and brightness rise with tension, a fresnel rim lights the edge, the ends taper.
   Elastic spring field: every tether point is a mass on a spring toward its ideal curve, fixed 1/120 s steps, so a pinch
   snaps it taut and a release lets it wobble out and settle in about a second.
   Glow: emissive output is above the stage bloom threshold (0.85), so mostly the tethers bloom; the stage's own pass does the blur.
   Values come from vendor/env/pitch-studio-tethers.settings.json (polled, hot-swapped, no reload).
   Library used: three.js r128 only (the page's copy). */
(function () {
  "use strict";
  var I = window.__ironoj, V4X = window.__v4, THREE = window.THREE;
  if (!I || !V4X || !THREE || !I.scene) { console.warn("energy tethers: the stage is not ready, module off"); return; }
  if (window.HZ_ENERGY) { try { window.HZ_ENERGY.dispose(); } catch (e) {} }
  var scene = I.scene, V3 = THREE.Vector3;
  var SETTINGS_URL = "vendor/env/pitch-studio-tethers.settings.json";
  var DEF = { on: true, core: "#2F7BFF", ice: "#7FE9FF", radius: 0.0062, glow: 1.6, pulseSpeed: 0.9, pulseCount: 3, stiffness: 150, damping: 9, sag: 0.18, bodyRoughness: 0.28, clearcoat: 1.0, opacity: 1 };
  var S = {}, k0; for (k0 in DEF) S[k0] = DEF[k0];
  var TIPS = [4, 8, 12, 16, 20], N = 22, RAD = 6, STEP = 1 / 120;
  var ENV = { prefOn: null };

  var uT = { value: 0 }, uIce = { value: new THREE.Color(DEF.ice) }, uGain = { value: DEF.glow }, uSpd = { value: DEF.pulseSpeed }, uCnt = { value: DEF.pulseCount };
  var matCore = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(DEF.core), roughness: DEF.bodyRoughness, metalness: 0.15, clearcoat: DEF.clearcoat, clearcoatRoughness: 0.12,
    envMapIntensity: 1.1, transparent: true, depthTest: false, depthWrite: false
  });
  matCore.onBeforeCompile = function (sh) {
    sh.uniforms.uT = uT; sh.uniforms.uIce = uIce; sh.uniforms.uGain = uGain; sh.uniforms.uSpd = uSpd; sh.uniforms.uCnt = uCnt;
    sh.vertexShader = "attribute float aU;attribute float aT;varying float vU;varying float vT;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvU=aU;vT=aT;");
    sh.fragmentShader = "uniform float uT,uGain,uSpd,uCnt;uniform vec3 uIce;varying float vU;varying float vT;\n" + sh.fragmentShader
      .replace("#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n" +
        "float tens=clamp(vT,0.,1.);\n" +
        "float ph=vU*uCnt-uT*uSpd*(0.6+tens*1.4);\n" +
        "float pulse=pow(0.5+0.5*sin(ph*6.2831853),6.0);\n" +
        "float pulse2=pow(0.5+0.5*sin(ph*5.3407075+1.3),10.0)*0.5;\n" +
        "float fr=pow(1.0-clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),2.2);\n" +
        "float taper=smoothstep(0.0,0.06,vU)*(1.0-smoothstep(0.9,1.0,vU));\n" +
        "totalEmissiveRadiance+=uIce*uGain*taper*(0.22+pulse*(0.9+tens)+pulse2*0.6+fr*(0.7+tens*0.6));")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a*=taper;");
  };
  matCore.customProgramCacheKey = function () { return "hzEnergyTether1"; };

  function applySettings(json) {
    (json.objects || []).forEach(function (o) {
      var key = String(o.id || "").replace(/^tether\./, ""), v = o.value != null ? o.value : o.default;
      if (key in DEF) S[key] = (typeof DEF[key] === "number") ? +v : (typeof DEF[key] === "boolean" ? !!v : String(v));
    });
    matCore.color.set(S.core); uIce.value.set(S.ice); matCore.roughness = S.bodyRoughness; matCore.clearcoat = S.clearcoat;
  }
  var lastText = "";
  function poll() {
    fetch(SETTINGS_URL + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (txt) {
      if (!txt || txt === lastText) return; lastText = txt;
      try { applySettings(JSON.parse(txt)); } catch (e) { console.warn("energy tethers settings:", e.message); }
    }).catch(function () {});
  }

  function Tether() {
    var verts = N * (RAD + 1);
    this.pos = new Float32Array(verts * 3); this.nor = new Float32Array(verts * 3);
    var uv = new Float32Array(verts * 2), au = new Float32Array(verts), idx = [], i, j;
    this.at = new Float32Array(verts);
    for (i = 0; i < N; i++) for (j = 0; j <= RAD; j++) {
      var b = i * (RAD + 1) + j; uv[b * 2] = j / RAD; uv[b * 2 + 1] = i / (N - 1); au[b] = i / (N - 1);
      if (i < N - 1 && j < RAD) idx.push(b, b + RAD + 1, b + 1, b + 1, b + RAD + 1, b + RAD + 2);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("aU", new THREE.BufferAttribute(au, 1)); g.setAttribute("aT", new THREE.BufferAttribute(this.at, 1));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, matCore); this.mesh.frustumCulled = false; this.mesh.renderOrder = 72; this.mesh.visible = false;
    this.p = []; this.v = []; this.ideal = [];
    for (i = 0; i < N; i++) { this.p.push(new V3()); this.v.push(new V3()); this.ideal.push(new V3()); }
    this.seeded = false; this.tension = 0; this.snap = 0; this.lastTip = new V3(); this.hasTip = false;
    scene.add(this.mesh);
  }
  var C1 = new V3(), C2 = new V3(), T = new V3(), U1 = new V3(), U2 = new V3(), UP = new V3(0, 1, 0), D = new V3();
  Tether.prototype.curve = function (a, b, sag, wob) {
    D.subVectors(b, a); var len = D.length();
    C1.copy(a).addScaledVector(D, 0.33); C1.y -= sag * len; C1.z += wob * len * 0.5;
    C2.copy(a).addScaledVector(D, 0.68); C2.y -= sag * len * 0.6; C2.z -= wob * len * 0.35;
    for (var i = 0; i < N; i++) {
      var u = i / (N - 1), m = 1 - u, w = this.ideal[i];
      w.set(0, 0, 0).addScaledVector(a, m * m * m).addScaledVector(C1, 3 * m * m * u).addScaledVector(C2, 3 * m * u * u).addScaledVector(b, u * u * u);
    }
    return len;
  };
  Tether.prototype.step = function (dt, ke, ce) {
    var i, p = this.p, v = this.v, id = this.ideal;
    for (i = 1; i < N - 1; i++) {
      var ax = (id[i].x - p[i].x) * ke - v[i].x * ce, ay = (id[i].y - p[i].y) * ke - v[i].y * ce, az = (id[i].z - p[i].z) * ke - v[i].z * ce;
      ax += (p[i - 1].x + p[i + 1].x - 2 * p[i].x) * ke * 0.35; ay += (p[i - 1].y + p[i + 1].y - 2 * p[i].y) * ke * 0.35; az += (p[i - 1].z + p[i + 1].z - 2 * p[i].z) * ke * 0.35;
      v[i].x += ax * dt; v[i].y += ay * dt; v[i].z += az * dt; p[i].x += v[i].x * dt; p[i].y += v[i].y * dt; p[i].z += v[i].z * dt;
    }
    p[0].copy(id[0]); p[N - 1].copy(id[N - 1]);
  };
  Tether.prototype.build = function (radius, tension) {
    var i, j, p = this.p, pos = this.pos, nor = this.nor, at = this.at;
    for (i = 0; i < N; i++) {
      T.subVectors(p[Math.min(N - 1, i + 1)], p[Math.max(0, i - 1)]); if (T.lengthSq() < 1e-12) T.set(1, 0, 0); T.normalize();
      U1.crossVectors(T, UP); if (U1.lengthSq() < 1e-6) U1.set(1, 0, 0); U1.normalize(); U2.crossVectors(T, U1).normalize();
      var u = i / (N - 1), r = radius * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08))) * (1 + 0.5 * this.snap * Math.sin(u * 9));
      for (j = 0; j <= RAD; j++) {
        var a = (j % RAD) / RAD * 6.2831853, ca = Math.cos(a), sa = Math.sin(a), b = i * (RAD + 1) + j;
        var nx = U1.x * ca + U2.x * sa, ny = U1.y * ca + U2.y * sa, nz = U1.z * ca + U2.z * sa;
        pos[b * 3] = p[i].x + nx * r; pos[b * 3 + 1] = p[i].y + ny * r; pos[b * 3 + 2] = p[i].z + nz * r;
        nor[b * 3] = nx; nor[b * 3 + 1] = ny; nor[b * 3 + 2] = nz; at[b] = tension;
      }
    }
    var g = this.mesh.geometry; g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.aT.needsUpdate = true;
  };

  var HANDS = [0, 1].map(function () { var h = { tethers: [], vis: 0 }; for (var f = 0; f < 5; f++) h.tethers.push(new Tether()); return h; });
  var tgt = new V3(), tip = new V3(), end = new V3(), acc = 0, lastHeld = [0, 0];

  function targetFor(k, out) {
    var tr = I.handT && I.handT[k];
    try { if (tr && tr.down && tr.grab && tr.grab.node != null && I.nodes[tr.grab.node]) { I.nodes[tr.grab.node].g.getWorldPosition(out); return 2; } } catch (e) {}
    var pw = window.HZ_MP && HZ_MP.state && HZ_MP.state.propWorld;
    if (pw && performance.now() - pw.at < 1500 && !(tr && tr.down)) { out.set(pw.x, pw.y, pw.z); return 3; }   /* mp-09: a held-up prop becomes the target */
    I.asm.getWorldPosition(out); return (tr && tr.down) ? 1 : 0;
  }

  function frame(now, dt, t) {
    var want = !!(V4X.V4 && V4X.V4.ink) && S.on;
    if (ENV.prefOn === true) want = S.on; else if (ENV.prefOn === false) want = false;
    var live = I.mode === "core", reduced = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;
    var mood = (window.HZ_MP && HZ_MP.state && HZ_MP.state.moodGlow != null) ? HZ_MP.state.moodGlow : 1;
    uT.value = reduced ? 0 : t; uGain.value = S.glow * mood; uSpd.value = S.pulseSpeed; uCnt.value = S.pulseCount; matCore.opacity = S.opacity;
    var vw = I.VW * I.AX, vh = I.VH * I.AY;
    HANDS.forEach(function (h, k) {
      var hd = V4X.HN[k], on = !!(want && live && hd && hd.vis && hd.lm);
      h.vis += ((on ? 1 : 0) - h.vis) * (1 - Math.exp(-dt * (on ? 14 : 12)));
      if (h.vis < 0.01 && !on) { h.tethers.forEach(function (te) { te.mesh.visible = false; te.seeded = false; te.hasTip = false; }); lastHeld[k] = 0; return; }
      var held = on ? targetFor(k, tgt) : lastHeld[k];
      if (held !== lastHeld[k]) { if (held > lastHeld[k]) h.tethers.forEach(function (te) { te.snap = 1; }); lastHeld[k] = held; }
      h.tethers.forEach(function (te, f) {
        if (on) { var lm = hd.lm[TIPS[f]]; tip.set((0.5 - lm.x) * vw, (0.5 - lm.y) * vh, 0.05); te.lastTip.copy(tip); te.hasTip = true; }
        else if (te.hasTip) tip.copy(te.lastTip); else return;
        var ang = f / 5 * 6.2831853 + t * 0.4;
        end.copy(tgt); end.x += Math.cos(ang) * 0.07; end.y += Math.sin(ang) * 0.07; end.z += 0.03 * Math.sin(ang * 2);
        te.curve(tip, end, S.sag * (held ? 0.55 : 1), 0.12 * Math.sin(f * 1.7 + t * 0.7));
        if (!te.seeded) { for (var i = 0; i < N; i++) { te.p[i].copy(te.ideal[i]); te.v[i].set(0, 0, 0); } te.seeded = true; }
        te.tension += (Math.min(1, (held ? 0.55 : 0.18) + te.snap * 0.45) - te.tension) * Math.min(1, dt * 8);
        te.snap *= Math.exp(-dt / 0.32);
        te.mesh.visible = h.vis > 0.02;
      });
    });
    acc += Math.min(dt, 0.05);
    while (acc >= STEP) { acc -= STEP; HANDS.forEach(function (h) { h.tethers.forEach(function (te) { if (te.seeded) te.step(STEP, S.stiffness, S.damping); }); }); }
    HANDS.forEach(function (h) { h.tethers.forEach(function (te) { if (te.seeded && te.mesh.visible) te.build(S.radius * (0.4 + 0.6 * h.vis), te.tension); }); });
  }

  var prev = I.hook.before;
  I.hook.before = function (now, dt, t) { if (prev) prev(now, dt, t); try { frame(now, dt, t); } catch (e) { if (!frame._e) { frame._e = 1; console.warn("energy tethers frame:", e && e.message); } } };

  var timer;
  window.HZ_ENERGY = {
    S: S, DEF: DEF, settings: applySettings, hands: HANDS, material: matCore, frame: frame,
    set: function (on) { ENV.prefOn = on === null ? null : !!on; },
    reload: function () { lastText = ""; poll(); },
    dispose: function () { HANDS.forEach(function (h) { h.tethers.forEach(function (te) { scene.remove(te.mesh); te.mesh.geometry.dispose(); }); }); matCore.dispose(); if (I.hook.before !== prev) I.hook.before = prev; clearInterval(timer); delete window.HZ_ENERGY; }
  };
  poll(); timer = setInterval(poll, 1500);
})();
