/* HZ_MATERIALS: PBR preset loader (Banna, 29 Nov 2026). Plain script, no import/export. Works in the browser (window.HZ_MATERIALS) and in node (module.exports).
   Reads vendor/env/materials.library.json and, per environment, the mat.* values of <id>.settings.json (so the double-click tweaks panel and Lock work).
   It never renames an environment or an object and never touches the camera. It swaps MeshStandard / Physical / Phong / Lambert materials for calibrated
   MeshPhysicalMaterial presets, remembers the originals, and puts every original back on mat.enabled=false or when the world is disposed.
   Engine: three r128 (no ior, thickness, sheenRoughness or anisotropy; see "engine" in the library). The rim/heat GLSL is injected with onBeforeCompile. */
(function (root) {
  'use strict';
  var SAFE = { MeshStandardMaterial: 1, MeshPhysicalMaterial: 1, MeshPhongMaterial: 1, MeshLambertMaterial: 1 };
  var LIB = null, LIBP = null;
  var DEFAULTS = { enabled: true, roughnessScale: 1, clearcoatBoost: 0, envIntensity: 1, sheenBoost: 0, emissiveScale: 1, rim: 1, sweep: 1, hdr: 1, bloom: 0.35, emissiveColor: '#7FE9FF' };
  var BANNED_HEX = /^#(ff[0-9a-f]{2}00|d4af37|b87333|8b4513|a0522d)/i;      // gold, copper, brown never reach a surface

  function clamp(v, a, b) { v = +v; if (!isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
  function loadLib(fetchJson) {
    if (LIB) return Promise.resolve(LIB);
    if (!LIBP) LIBP = Promise.resolve(fetchJson('vendor/env/materials.library.json')).then(function (j) { if (!j || !j.presets) throw new Error('materials.library.json unreadable'); LIB = j; return j; });
    return LIBP;
  }
  function resolvePreset(lib, id) { var p = lib.presets[id]; var n = 0; while (p && p.status === 'hold' && p.fallback && n++ < 3) { id = p.fallback; p = lib.presets[id]; } return p && p.status !== 'hold' ? { id: id, p: p } : null; }

  /* part table: a row is {part, preset, sweep?, when:{tag, type, metalnessMin/Max, roughnessMin/Max, emissiveMin/Max, transparent, opacityMax, sizeMin/Max}}; size = longest side of the mesh in its own units times its scale */
  function meshSize(mesh) {
    try { if (!mesh || !mesh.geometry) return 0; var g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox(); var b = g.boundingBox, sc = mesh.scale || { x: 1, y: 1, z: 1 };
      return Math.max((b.max.x - b.min.x) * Math.abs(sc.x), (b.max.y - b.min.y) * Math.abs(sc.y), (b.max.z - b.min.z) * Math.abs(sc.z)); } catch (e) { return 0; }
  }
  function partRule(rows, m, em, mesh) {
    var size = null;
    for (var i = 0; i < rows.length; i++) {
      var w = rows[i].when || {}, ok = true;
      if (w.tag && !(m.userData && m.userData.hzPart === w.tag)) ok = false;
      if (ok && w.type && m.type !== w.type) ok = false;
      if (ok && w.metalnessMin != null && !((m.metalness || 0) >= w.metalnessMin)) ok = false;
      if (ok && w.metalnessMax != null && !((m.metalness || 0) <= w.metalnessMax)) ok = false;
      if (ok && w.roughnessMin != null && !((m.roughness == null ? 0.5 : m.roughness) >= w.roughnessMin)) ok = false;
      if (ok && w.roughnessMax != null && !((m.roughness == null ? 1 : m.roughness) <= w.roughnessMax)) ok = false;
      if (ok && w.emissiveMin != null && !(em >= w.emissiveMin)) ok = false;
      if (ok && w.emissiveMax != null && !(em <= w.emissiveMax)) ok = false;
      if (ok && w.transparent != null && !!m.transparent !== w.transparent) ok = false;
      if (ok && w.opacityMax != null && !((m.opacity == null ? 1 : m.opacity) <= w.opacityMax)) ok = false;
      if (ok && (w.sizeMin != null || w.sizeMax != null)) { if (size === null) size = meshSize(mesh); if (w.sizeMin != null && !(size >= w.sizeMin)) ok = false; if (w.sizeMax != null && !(size <= w.sizeMax)) ok = false; }
      if (ok) return rows[i];
    }
    return null;
  }
  /* which preset an existing material gets, from the library's own rules */
  function classify(lib, m, opt) {
    if (!m || !SAFE[m.type] || m.onBeforeCompile && m.onBeforeCompile.toString().length > 40 || m.userData && (m.userData.hzNoMat || m.userData.hzMatMine)) return null;
    if (m.blending !== undefined && m.blending !== 1 && m.blending !== 0) return null;                    // additive light shafts and glows stay as they are
    if (m.transparent && m.depthWrite === false && (m.opacity === undefined || m.opacity < 0.6) && !m.transmission && !(m.userData && m.userData.hzPart)) return null;   // a tagged part is chosen on purpose, so it passes
    var em = 0; if (m.emissive) { em = Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * (m.emissiveIntensity == null ? 1 : m.emissiveIntensity); }
    if (opt && opt.env && lib.bindings && lib.bindings.parts && lib.bindings.parts[opt.env]) {      // v2 (30 Nov 2026): per-environment part table, first matching row wins, then the generic rules below
      var pr = partRule(lib.bindings.parts[opt.env], m, em, opt.mesh); if (pr) { opt.hit = pr; return pr.preset; }
    }
    var rules = (lib.bindings && lib.bindings.rules) || [];
    for (var i = 0; i < rules.length; i++) {
      var w = rules[i].when, ok = true;
      if (w.emissiveMin != null && !(em >= w.emissiveMin)) ok = false;
      if (w.transmissionOrTransparent && !((m.transmission || 0) > 0 || (m.transparent && (m.opacity == null || m.opacity < 0.95)))) ok = false;
      if (w.metalnessMin != null && !((m.metalness || 0) >= w.metalnessMin)) ok = false;
      if (w.roughnessMax != null && !((m.roughness == null ? 1 : m.roughness) <= w.roughnessMax)) ok = false;
      if (w.roughnessMin != null && !((m.roughness == null ? 0.5 : m.roughness) >= w.roughnessMin)) ok = false;
      if (ok) return rules[i].preset;
    }
    return null;
  }

  function brushedTexture(THREE) {
    try {
      if (typeof document === 'undefined') return null;
      var c = document.createElement('canvas'); c.width = 256; c.height = 256; var g = c.getContext('2d'); if (!g) return null;
      g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
      for (var y = 0; y < 256; y++) { var v = 110 + Math.random() * 70; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.globalAlpha = 0.55; g.fillRect(0, y, 256, 1); }
      var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
    } catch (e) { return null; }
  }
  function stripEnv(THREE, renderer, spec) {
    try {
      if (!renderer || !THREE.PMREMGenerator) return null;
      var sc = new THREE.Scene(); sc.background = new THREE.Color(spec && spec.bg ? spec.bg : 0x05090e);
      var mk = function (col, w, h, x, y, z, ry, hdr) { var c = new THREE.Color(col); if (hdr && hdr !== 1) c.multiplyScalar(hdr); var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false })); m.position.set(x, y, z); m.rotation.y = ry; sc.add(m); return m; };
      if (spec && spec.strips && spec.strips.length) spec.strips.forEach(function (q) { mk(q.color, q.w, q.h, q.x, q.y, q.z, q.ry || 0, q.hdr || 1); });   // HDR softboxes: colour x hdr goes above 1.0 and the half-float PMREM keeps it
      else { mk(0xe6f7ff, 14, 1.2, 0, 7, -6, 0); mk(0x7fe9ff, 1.1, 12, -9, 1, 2, Math.PI / 2); mk(0x2f7bff, 1.1, 12, 9, 1, 2, Math.PI / 2); mk(0xb4ddff, 10, 0.8, 0, -3, 8, 0); }
      var pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.04); pm.dispose();
      sc.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      return rt;
    } catch (e) { return null; }
  }
  function col(THREE, hex, fb) { var h = String(hex || fb || '#ffffff'); if (BANNED_HEX.test(h)) h = fb || '#7FE9FF'; try { return new THREE.Color(h); } catch (e) { return new THREE.Color(fb || '#7FE9FF'); } }

  /* the rim / heat GLSL: a fresnel emissive term added after three's own emissive chunk; the heat variant ramps cobalt to cyan with a slow pulse */
  function addRimShader(THREE, mat, P, S, shaders) {
    var u = { hzRimColor: { value: col(THREE, P.emissive, '#7FE9FF') }, hzHotColor: { value: col(THREE, P.emissiveHot || P.emissive, '#7FE9FF') }, hzRim: { value: (P.rim || 1) * S.rim }, hzRimPower: { value: P.rimPower || 2.2 }, hzTime: { value: 0 }, hzHeat: { value: P.shader === 'heat' ? 1 : 0 } };
    mat.userData.hzU = u;
    mat.onBeforeCompile = function (sh) {
      for (var k in u) sh.uniforms[k] = u[k];
      sh.fragmentShader = 'uniform vec3 hzRimColor;uniform vec3 hzHotColor;uniform float hzRim;uniform float hzRimPower;uniform float hzTime;uniform float hzHeat;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' +
        'float hzF = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), hzRimPower);\n' +
        'float hzPulse = 0.5 + 0.5 * sin(hzTime * 1.6 + vViewPosition.y * 0.8);\n' +
        'vec3 hzC = mix(hzRimColor, hzHotColor, hzHeat * (0.35 + 0.65 * hzPulse) * hzF);\n' +
        'totalEmissiveRadiance += hzC * hzRim * (0.15 + hzF);');
    };
    mat.customProgramCacheKey = function () { return 'hzrim' + (P.shader === 'heat' ? 'h' : 'r'); };
    shaders.push(u);
  }

  /* v2 custom GLSL: a slow ice-cyan light band travelling along the set (world z), strongest at grazing angles, added to emissive; the stage bloom lifts it */
  function addSweepShader(THREE, mat, S, shaders) {
    var u = { hzSwCol: { value: new THREE.Color('#7FE9FF') }, hzSwAmt: { value: 0.35 * S.sweep }, hzTime: { value: 0 } };
    mat.userData.hzS = u;
    mat.onBeforeCompile = function (sh) {
      for (var k in u) sh.uniforms[k] = u[k];
      sh.vertexShader = 'varying vec3 hzW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nhzW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 hzW;uniform vec3 hzSwCol;uniform float hzSwAmt;uniform float hzTime;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' +
        'float hzPh = fract(hzW.z * 0.07 - hzTime * 0.06);\n' +
        'float hzBand = pow(max(1.0 - abs(hzPh * 2.0 - 1.0), 0.0), 10.0);\n' +
        'float hzFr = 0.25 + pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);\n' +
        'totalEmissiveRadiance += hzSwCol * hzSwAmt * hzBand * hzFr;');
    };
    mat.customProgramCacheKey = function () { return 'hzsweep'; };
    shaders.push(u);
  }

  function attach(o) {
    var THREE = o.THREE, id = o.id, group = o.group, api = o.api || {}, settings = o.settings || {}, S = {}, state = { parts: {}, orig: new Map(), made: new Map(), mine: [], shaders: [], seen: new WeakSet(), env: null, brushed: null, on: false, touched: 0, bloomSet: false, t: 0, acc: 0 };
    var reduced = false; try { reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    function readS() { S = {}; Object.keys(DEFAULTS).forEach(function (k) { var v = settings['mat.' + k]; if (v === undefined || v === null || v === '') v = DEFAULTS[k]; S[k] = typeof DEFAULTS[k] === 'number' ? +v : (typeof DEFAULTS[k] === 'boolean' ? (v === true || v === 'true') : String(v)); }); }
    readS();
    return loadLib(o.fetchJson).then(function (lib) {
      if (!lib.bindings.environments || lib.bindings.environments.indexOf(id) < 0) return { id: id, skipped: 'not bound' };
      function style(mat, P) {
        mat.color.copy(col(THREE, P.color, '#142632'));
        if (P.metalness != null) mat.metalness = P.metalness; if (P.roughness != null) mat.roughness = clamp(P.roughness * S.roughnessScale, 0, 1);
        mat.clearcoat = clamp((P.clearcoat || 0) + S.clearcoatBoost, 0, 1); mat.clearcoatRoughness = P.clearcoatRoughness != null ? P.clearcoatRoughness : 0.05;
        if (P.ior) mat.reflectivity = clamp((P.ior - 1) * 0.5, 0, 1);        // r128 has reflectivity, not ior: 1.45 -> 0.23, 1.31 -> 0.16
        if (P.transmission != null && 'transmission' in mat) { mat.transmission = P.transmission; mat.transparent = true; mat.opacity = P.opacity != null ? P.opacity : 0.4; }
        if (P.sheen != null) { var sc = col(THREE, P.sheenColor, '#B4DDFF'); var sv = clamp(P.sheen + S.sheenBoost, 0, 1); if (mat.sheen === null || (mat.sheen && mat.sheen.isColor)) { mat.sheen = sc.multiplyScalar(sv); mat.needsUpdate = true; } else mat.sheen = sv; }   // r128: sheen is a colour (null = off); newer three: a number
        if (P.emissive) { var ec = S.emissiveColor && S.emissiveColor.toUpperCase() !== DEFAULTS.emissiveColor.toUpperCase() ? S.emissiveColor : P.emissive; mat.emissive.copy(col(THREE, ec, '#7FE9FF')); mat.emissiveIntensity = P.emissiveIntensity * S.emissiveScale * 0.35; }   // 0.35: the stage tone map and bloom pass add the rest
        if (P.shader) { if (!mat.userData.hzU) addRimShader(THREE, mat, P, S, state.shaders); else { mat.userData.hzU.hzRim.value = (P.rim || 1) * S.rim; mat.userData.hzU.hzRimColor.value.copy(mat.emissive); } mat.needsUpdate = true; }
        if (P.brushed) { if (!state.brushed) state.brushed = brushedTexture(THREE); if (state.brushed) { mat.roughnessMap = state.brushed; } }
        if (P.envMapIntensity != null) mat.envMapIntensity = P.envMapIntensity * S.envIntensity * ((P.class === 'metal' || P.class === 'paint') ? S.hdr : 1);
        if (P.class === 'metal' || P.class === 'paint') { if (state.env && !mat.userData.hzOwnEnv) mat.envMap = state.env.texture; }
      }
      function convert(mesh) {
        var om = mesh.material; if (Array.isArray(om) || !om) return;
        var opt = { env: id, mesh: mesh }; var pid = classify(lib, om, opt); if (!pid) return; var r = resolvePreset(lib, pid); if (!r) return;
        var nm = state.made.get(om.uuid);
        if (!nm) {
          nm = new THREE.MeshPhysicalMaterial({ side: om.side, map: om.map || null, normalMap: om.normalMap || null, emissiveMap: om.emissiveMap || null, aoMap: om.aoMap || null, vertexColors: om.vertexColors, flatShading: !!om.flatShading, fog: om.fog });
          nm.userData.hzMatMine = r.id; nm.userData.hzOwnEnv = !!om.envMap; if (om.envMap) nm.envMap = om.envMap; if (om.normalScale) nm.normalScale.copy(om.normalScale);
          if (om.map && om.color) { /* a textured surface keeps its own colour */ nm.userData.keepColor = true; }
          style(nm, r.p); if (nm.userData.keepColor) nm.color.copy(om.color);
          if (opt.hit) { nm.userData.hzPartName = opt.hit.part; state.parts[opt.hit.part + ':' + r.id] = (state.parts[opt.hit.part + ':' + r.id] || 0) + 1; if (opt.hit.sweep && !nm.userData.hzU && !nm.userData.hzS) { addSweepShader(THREE, nm, S, state.shaders); nm.needsUpdate = true; } }
          state.made.set(om.uuid, nm); state.mine.push(nm); state.orig.set(nm.uuid, om);
        }
        mesh.userData.hzMatOrig = om; mesh.material = nm; state.touched++;
      }
      function sweep(max) {
        var n = 0; group.traverse(function (ch) { if (n >= max || !ch.isMesh || state.seen.has(ch)) return; state.seen.add(ch); n++; if (!ch.userData || ch.userData.hzNoMat) return; convert(ch); });
        return n;
      }
      function restore() {
        group.traverse(function (ch) { if (ch.isMesh && ch.userData && ch.userData.hzMatOrig) { ch.material = ch.userData.hzMatOrig; delete ch.userData.hzMatOrig; } });
        state.mine.forEach(function (m) { try { m.dispose(); } catch (e) {} }); state.mine.length = 0; state.made.clear(); state.orig.clear(); state.shaders.length = 0; state.seen = new WeakSet(); state.touched = 0; state.parts = {};
        if (state.bloomSet && api.grade) { api.grade.bloom = null; state.bloomSet = false; }
      }
      function bloom() { var any = state.shaders.length > 0; if (!any) return; if (!api.grade) api.grade = {}; if (api.grade.bloom == null || state.bloomSet) { api.grade.bloom = clamp(S.bloom, 0, 1); state.bloomSet = true; } }
      function enable() {
        if (!state.env && o.renderer) state.env = stripEnv(THREE, o.renderer, lib.hdr && lib.hdr[id]);
        state.on = true; state.seen = new WeakSet(); sweep(4000); bloom();
      }
      function disable() { state.on = false; restore(); }
      function restyle() { state.mine.forEach(function (m) { if (m.userData.hzS) m.userData.hzS.hzSwAmt.value = 0.35 * S.sweep; var r = resolvePreset(lib, m.userData.hzMatMine); if (!r) return; var keep = m.userData.keepColor, c = m.color.clone(); style(m, r.p); if (keep) m.color.copy(c); m.needsUpdate = true; }); bloom(); }

      var prevSet = api.applySetting, prevUpd = api.update, prevDisp = api.dispose;
      api.applySetting = function (k, v) {
        if (String(k).indexOf('mat.') !== 0) return prevSet ? prevSet.call(api, k, v) : false;
        var key = String(k).slice(4); if (!(key in DEFAULTS)) return false;
        settings[k] = v; var was = state.on; readS();
        if (key === 'enabled') { if (S.enabled && !was) enable(); else if (!S.enabled && was) disable(); } else if (state.on) restyle();
        return true;
      };
      api.update = function (dt, t) {
        if (prevUpd) prevUpd.call(api, dt, t);
        if (!state.on) return;
        state.t += dt; state.acc += dt;
        if (!reduced) for (var i = 0; i < state.shaders.length; i++) state.shaders[i].hzTime.value = state.t;
        if (state.acc > 0.6) { state.acc = 0; sweep(120); }        // late-loaded models and cards get the same treatment
      };
      api.dispose = function () { try { disable(); } catch (e) {} if (state.env) { try { state.env.dispose(); } catch (e) {} } if (state.brushed) { try { state.brushed.dispose(); } catch (e) {} } api.dispose = prevDisp; if (prevDisp) return prevDisp.apply(api, arguments); };
      api.__hzMat = { state: state, enable: enable, disable: disable, sweep: sweep, restyle: restyle, status: function () { return { env: id, on: state.on, converted: state.mine.length, meshes: state.touched, shaders: state.shaders.length, parts: state.parts, hdrEnv: !!state.env }; } };
      if (S.enabled) enable();
      return api.__hzMat.status();
    });
  }

  var API = { attach: attach, classify: classify, loadLib: loadLib, resolvePreset: resolvePreset, DEFAULTS: DEFAULTS, version: 1 };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HZ_MATERIALS = API;
})(typeof window !== 'undefined' ? window : globalThis);
