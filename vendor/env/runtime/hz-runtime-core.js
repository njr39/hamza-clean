/* HAMZA-CORE-RUNTIME-001 — persistent runtime core (BN, 28 Nov 2026).
   One file, no import/export, no build step of its own. Works in the browser (global HZRT) and in node (module.exports) so the
   acceptance tests run the same code. It never creates a renderer, never reloads a page, never touches the camera.
   It owns: event schema + validation, dedupe/order/idempotency, asset registry with ref counts, GLB pipeline, environment
   patches with rollback, image/video/stream handling, allowlisted panels, and a reconnecting WebSocket transport.
   Limits in DEFAULTS are configuration defaults, not measured values (Mizan has not supplied budgets). */
(function (root) {
  'use strict';
  var SCHEMA_VERSION = 1;
  var EVENT_TYPES = ['asset.ready', 'asset.insert', 'asset.update', 'asset.replace', 'asset.remove', 'texture.update', 'image.update', 'video.update',
    'stream.attach', 'stream.detach', 'panel.mount', 'panel.update', 'panel.unmount', 'ui.config.update', 'stage.update', 'environment.patch', 'agent.state.update', 'scene.sync'];
  var DEFAULTS = {
    maxGlbBytes: 64 * 1024 * 1024, maxImageBytes: 24 * 1024 * 1024, dedupeWindow: 4000, gapWaitMs: 1500, gpuBudgetBytes: null,
    supportedGlbExt: ['KHR_draco_mesh_compression', 'KHR_materials_unlit', 'KHR_materials_emissive_strength', 'KHR_materials_clearcoat', 'KHR_materials_transmission', 'KHR_materials_ior', 'KHR_materials_volume',
      'KHR_materials_specular', 'KHR_materials_pbrSpecularGlossiness', 'KHR_texture_transform', 'KHR_mesh_quantization', 'KHR_lights_punctual', 'EXT_meshopt_compression_NOT_SUPPORTED_PLACEHOLDER'],
    // KHR_texture_basisu (KTX2) needs KTX2Loader, which three r128 does not ship; it is refused with a clear reason rather than half-loaded.
    refusedGlbExt: { 'KHR_texture_basisu': 'KTX2 needs KTX2Loader, absent from three r128', 'EXT_meshopt_compression': 'meshopt decoder not installed' }
  };
  /* colour names the back-end may use; hex is never accepted (Rasma allowlist). Palette gate: no purple/violet/gold/brown/bright green. */
  var TOKENS = { text: 0xeef4f7, dim: 0x9fb3c2, cyan: 0x5ee1ff, ice: 0xb4ddff, cobalt: 0x3a6fb0, surface: 0x142632, waiting: 0xffb454, blocked: 0xff7d86 };
  var AGENT_STATES = { idle: 'ice', working: 'cyan', waiting: 'waiting', blocked: 'blocked', done: 'cobalt' };
  var PANEL_TYPES = ['text', 'stat', 'barlist', 'donut', 'flow', 'compare', 'quote', 'media', 'model', 'agentchip', 'progress', 'status'];
  var PANEL_MAXLEN = { title: 60, kicker: 40, text: 240, label: 40, value: 24, note: 120 };

  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function num(x) { return typeof x === 'number' && isFinite(x); }
  function vec3ok(v) { return Array.isArray(v) && v.length === 3 && v.every(num); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function cleanText(s, max) { return String(s == null ? '' : s).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }   // plain text only: no HTML survives

  /* ---------- 1. event schema ---------- */
  var NEEDS_ASSET = { 'asset.ready': 1, 'asset.insert': 1, 'asset.update': 1, 'asset.replace': 1, 'asset.remove': 1 };
  var NEEDS_TARGET = { 'texture.update': 1, 'image.update': 1, 'video.update': 1, 'stream.attach': 1, 'stream.detach': 1, 'panel.mount': 1, 'panel.update': 1, 'panel.unmount': 1 };
  function validateEvent(e) {
    var er = [];
    if (!isObj(e)) return { ok: false, errors: ['event is not an object'] };
    if (e.v !== SCHEMA_VERSION) er.push('schema version must be ' + SCHEMA_VERSION);
    if (typeof e.id !== 'string' || !/^[\w.:-]{6,96}$/.test(e.id)) er.push('id must be a unique string of 6 to 96 safe characters');
    if (EVENT_TYPES.indexOf(e.type) < 0) er.push('unknown event type ' + cleanText(e.type, 40));
    if (typeof e.session !== 'string' || !e.session) er.push('session is required');
    if (typeof e.ts !== 'number' && typeof e.ts !== 'string') er.push('timestamp is required');
    if (e.seq != null && !(Number.isInteger(e.seq) && e.seq >= 0)) er.push('seq must be a non-negative integer');
    if (!Array.isArray(e.perm) || !e.perm.every(function (p) { return typeof p === 'string'; })) er.push('perm must be a list of permission names');
    if (e.payload != null && !isObj(e.payload)) er.push('payload must be an object');
    if (NEEDS_ASSET[e.type] && !(isObj(e.asset) && typeof e.asset.id === 'string' && Number.isInteger(e.asset.rev))) er.push('asset {id, rev} is required for ' + e.type);
    if (NEEDS_TARGET[e.type] && typeof e.target !== 'string') er.push('target id is required for ' + e.type);
    if (e.type === 'scene.sync' && !(e.payload && Array.isArray(e.payload.assets))) er.push('scene.sync needs payload.assets');
    if (e.type === 'environment.patch' && !(e.payload && Array.isArray(e.payload.ops))) er.push('environment.patch needs payload.ops');
    return { ok: !er.length, errors: er };
  }

  /* ---------- 2. url / media policy ---------- */
  function makeUrlPolicy(o) {
    var origin = o.origin || '', allow = o.allowOrigins || [], prefixes = o.allowPaths || null;
    return function (u) {
      if (typeof u !== 'string' || !u || u.length > 2048) return { ok: false, why: 'missing or oversized url' };
      if (/^(javascript|data|file|ftp):/i.test(u.trim())) return { ok: false, why: 'scheme not allowed' };
      var url; try { url = new URL(u, origin || 'http://localhost/'); } catch (x) { return { ok: false, why: 'unparseable url' }; }
      if (!/^https?:$/.test(url.protocol)) return { ok: false, why: 'scheme not allowed' };
      var same = origin && url.origin === new URL(origin).origin;
      if (!same && allow.indexOf(url.origin) < 0) return { ok: false, why: 'origin not on the allowlist: ' + url.origin };
      if (prefixes && same && !prefixes.some(function (p) { return url.pathname.indexOf(p) === 0; })) return { ok: false, why: 'path not allowed' };
      return { ok: true, href: url.href };
    };
  }

  /* ---------- 3. GLB validation ---------- */
  function glbInspect(buf, opt) {
    opt = opt || {};
    if (!(buf instanceof ArrayBuffer)) return { ok: false, why: 'not an ArrayBuffer' };
    if (buf.byteLength < 28) return { ok: false, why: 'too small to be a GLB' };
    if (buf.byteLength > (opt.maxBytes || DEFAULTS.maxGlbBytes)) return { ok: false, why: 'over the size limit' };
    var dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546C67) return { ok: false, why: 'bad magic (not glTF binary)' };
    if (dv.getUint32(4, true) !== 2) return { ok: false, why: 'only glTF 2 is supported' };
    if (dv.getUint32(8, true) !== buf.byteLength) return { ok: false, why: 'truncated or padded: header length differs from payload (incomplete transfer)' };
    var jl = dv.getUint32(12, true); if (dv.getUint32(16, true) !== 0x4E4F534A || 20 + jl > buf.byteLength) return { ok: false, why: 'first chunk is not valid JSON' };
    var json; try { json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))); } catch (x) { return { ok: false, why: 'JSON chunk does not parse' }; }
    var req = json.extensionsRequired || [], ok = opt.supported || DEFAULTS.supportedGlbExt, ref = DEFAULTS.refusedGlbExt;
    for (var i = 0; i < req.length; i++) { if (ref[req[i]]) return { ok: false, why: req[i] + ': ' + ref[req[i]] }; if (ok.indexOf(req[i]) < 0) return { ok: false, why: 'required extension not supported: ' + req[i] }; }
    return { ok: true, json: json, ext: req, draco: req.indexOf('KHR_draco_mesh_compression') >= 0 };
  }
  function sha256hex(buf) {
    var c = root.crypto && root.crypto.subtle; if (!c) return Promise.reject(new Error('no subtle crypto'));
    return c.digest('SHA-256', buf).then(function (d) { return Array.prototype.map.call(new Uint8Array(d), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); });
  }

  /* ---------- 4. the runtime ---------- */
  function createRuntime(cfg) {
    var THREE = cfg.THREE, group = cfg.group, log = [], O = Object.assign({}, DEFAULTS, cfg.limits || {});
    var policy = makeUrlPolicy({ origin: cfg.origin, allowOrigins: cfg.allowOrigins, allowPaths: cfg.allowPaths });
    var grants = new Set(cfg.grants || []), session = cfg.session || 'local', emitOut = cfg.emit || function () {}, fetchFn = cfg.fetch || root.fetch;
    var envId = cfg.envId || 'hamza-runtime', frames = 0, stream = cfg.streamSession || 'hub';
    var assets = new Map(), objects = new Map(), resources = new Map(), panels = new Map(), agents = new Map(), streams = new Map();
    var seen = [], seenSet = new Set(), expect = Object.create(null), held = Object.create(null), gapTimer = Object.create(null), lastAck = Object.create(null);
    var stats = { received: 0, applied: 0, duplicates: 0, stale: 0, rejected: 0, failed: 0, buffered: 0, gaps: 0 };
    var loaders = { gltf: null };
    var pending = Object.create(null);   // asset.update coalescing per target

    function note(kind, msg, extra) { var r = Object.assign({ t: Date.now(), kind: kind, msg: msg }, extra || {}); log.push(r); if (log.length > 500) log.shift(); return r; }
    function out(type, e, extra) { var m = Object.assign({ v: SCHEMA_VERSION, type: type, session: session, ref: e && e.id, job: e && e.job, ts: Date.now() }, extra || {}); try { emitOut(m); } catch (x) {} return m; }

    /* --- resource ownership: geometry, material, texture are shared by count; disposed at zero --- */
    function retain(r) { if (!r || !r.dispose) return; resources.set(r, (resources.get(r) || 0) + 1); }
    function release(r) { if (!r || !resources.has(r)) return false; var n = resources.get(r) - 1; if (n > 0) { resources.set(r, n); return false; } resources.delete(r); try { r.dispose(); } catch (x) {} return true; }
    var TEXKEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'envMap', 'lightMap'];
    function eachResource(obj, fn) { obj.traverse(function (o) { if (o.geometry) fn(o.geometry); var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(function (m) { fn(m); TEXKEYS.forEach(function (k) { if (m[k] && m[k].isTexture) fn(m[k]); }); }); }); }
    function retainTree(obj) { var seenL = new Set(); eachResource(obj, function (r) { if (!seenL.has(r)) { seenL.add(r); retain(r); } }); return seenL; }
    function releaseSet(set) { var freed = 0; set.forEach(function (r) { if (release(r)) freed++; }); return freed; }
    function gpuBytes(set) { var b = 0; set.forEach(function (r) { if (r.isBufferGeometry) { for (var k in r.attributes) { var a = r.attributes[k]; b += (a.array ? a.array.byteLength : 0); } if (r.index) b += r.index.array.byteLength; } else if (r.isTexture && r.image && r.image.width) b += r.image.width * r.image.height * 4; }); return b; }
    function totalBytes() { var s = new Set(); resources.forEach(function (v, r) { s.add(r); }); return gpuBytes(s); }

    function perms(e) { var miss = (e.perm || []).filter(function (p) { return !grants.has(p) && !grants.has('*'); }); return miss; }
    function rec(id) { return assets.get(id); }
    function upsert(id, patch) { var r = assets.get(id) || { id: id, type: 'asset', rev: -1, env: envId, parent: null, status: 'new', transfer: 'none', transform: null, refs: [], createdAt: Date.now(), error: null, url: null, playback: null }; Object.assign(r, patch, { updatedAt: Date.now() }); assets.set(id, r); return r; }

    /* --- loaders --- */
    function gltfLoader() {
      if (loaders.gltf) return loaders.gltf;
      if (!THREE.GLTFLoader) throw new Error('GLTFLoader is not loaded (ctx.need)');
      var l = new THREE.GLTFLoader();
      if (THREE.DRACOLoader) { var d = new THREE.DRACOLoader(); d.setDecoderPath(cfg.dracoPath || 'vendor/lib/three-r128/libs/draco/gltf/'); l.setDRACOLoader(d); loaders.draco = d; }
      return (loaders.gltf = l);
    }
    function fetchBuffer(url, maxBytes) {
      var p = policy(url); if (!p.ok) return Promise.reject(new Error('blocked: ' + p.why));
      return fetchFn(p.href, { credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var cl = +r.headers.get('content-length'); if (cl && cl > maxBytes) throw new Error('over the size limit');
        return r.arrayBuffer();
      }).then(function (b) { if (b.byteLength > maxBytes) throw new Error('over the size limit'); return { buf: b, href: p.href }; });
    }
    function parseGlb(buf) {
      return new Promise(function (res, rej) { gltfLoader().parse(buf, '', function (g) { res(g); }, function (er) { rej(er instanceof Error ? er : new Error(er && er.message || 'parse failed')); }); });
    }
    /* complete valid GLB only: fetch, validate, integrity, parse. Nothing in the scene changes until this resolves. */
    function loadGlb(e) {
      var a = e.asset, pl = e.payload || {};
      return fetchBuffer(pl.url, O.maxGlbBytes).then(function (f) {
        var v = glbInspect(f.buf, { maxBytes: O.maxGlbBytes }); if (!v.ok) throw new Error('GLB rejected: ' + v.why);
        if (pl.bytes != null && pl.bytes !== f.buf.byteLength) throw new Error('GLB rejected: size differs from the event (' + f.buf.byteLength + ' vs ' + pl.bytes + ')');
        var chk = pl.sha256 ? sha256hex(f.buf).then(function (h) { if (h !== String(pl.sha256).toLowerCase()) throw new Error('GLB rejected: sha256 mismatch'); }) : Promise.resolve();
        return chk.then(function () { return parseGlb(f.buf); }).then(function (g) { return { gltf: g, bytes: f.buf.byteLength, draco: v.draco, href: f.href }; });
      });
    }

    /* --- mounting --- */
    function applyTransform(o, p) {
      if (!p) return; if (vec3ok(p.position)) o.position.fromArray(p.position); if (vec3ok(p.rotation)) o.rotation.set(p.rotation[0], p.rotation[1], p.rotation[2]);
      if (num(p.scale)) o.scale.setScalar(p.scale); else if (vec3ok(p.scale)) o.scale.fromArray(p.scale);
    }
    function parentOf(id) { return (id && objects.get(id)) || group; }
    function register(id, obj, assetId) {
      obj.userData.hzId = id; obj.userData.hzAsset = assetId; obj.userData.hzPick = true; objects.set(id, obj);
      if (cfg.onRegister) try { cfg.onRegister(id, obj, assetId); } catch (x) {}   // raycast / gesture / selection systems hook in here; the registration is not proof it works until tested
    }
    function unregister(id, obj) { if (objects.get(id) !== obj) return; objects.delete(id); if (cfg.onUnregister) try { cfg.onUnregister(id, obj); } catch (x) {} }
    function easeIn(obj) { if (cfg.reduced || !obj.scale) return; var s = obj.scale.clone(); obj.userData.hzEase = { t: 0, s: s }; obj.scale.multiplyScalar(0.001); }   // Fikra: ~0.6s scale-in, driven from tick()

    function mountLoaded(e, L) {
      var a = e.asset, pl = e.payload || {}, prev = rec(a.id);
      var inst = L.gltf.scene.clone(true); inst.name = pl.name || a.id; var fitK = 1;
      if (num(pl.fit) && pl.fit > 0) {   // fit: longest side in world units; the model is centred on x/z and stands on y=0, inside a holder so the registered object scales as one
        var bx = new THREE.Box3().setFromObject(inst), sz = bx.getSize(new THREE.Vector3()), ct = bx.getCenter(new THREE.Vector3()), mx = Math.max(sz.x, sz.y, sz.z) || 1;
        inst.position.set(-ct.x, -bx.min.y, -ct.z); var holder = new THREE.Group(); holder.name = inst.name; holder.add(inst); inst = holder; fitK = clamp(pl.fit / mx, 1e-6, 1e6);
      }
      var objId = pl.objectId || a.id;
      if (objects.has(objId) && !(prev && prev.object && prev.object.userData.hzId === objId)) throw new Error('object id already used by another asset: ' + objId);
      var set = retainTree(inst), b = gpuBytes(set);
      if (O.gpuBudgetBytes != null && totalBytes() > O.gpuBudgetBytes) { releaseSet(set); throw new Error('GPU budget exceeded'); }
      applyTransform(inst, pl.transform); if (fitK !== 1) inst.scale.multiplyScalar(fitK); register(objId, inst, a.id); parentOf(pl.parent).add(inst); easeIn(inst);
      return { inst: inst, set: set, bytes: b, objId: objId };
    }
    function unmount(r) {
      if (!r.object) return 0; var o = r.object; unregister(r.objectId, o); if (o.parent) o.parent.remove(o);
      var n = releaseSet(r.refs); r.object = null; r.refs = new Set(); return n;
    }
    // template cache keyed by versioned url: two assets that point at the same file share geometry, materials and textures. A template lives while any asset uses it.
    var templates = new Map();   // key -> {gltf, held, users:Set}
    function tkey(e) { var pl = e.payload || {}; return String(pl.url) + '#' + (pl.sha256 || ''); }
    function template(e) {
      var k = tkey(e), t = templates.get(k);
      if (t) return Promise.resolve({ key: k, tp: t });
      return loadGlb(e).then(function (L) { var cur = templates.get(k); if (cur) return { key: k, tp: cur }; var tp = { gltf: L.gltf, bytes: L.bytes, href: L.href, draco: L.draco, users: new Set() }; tp.held = retainTree(tp.gltf.scene); templates.set(k, tp); return { key: k, tp: tp }; });
    }
    function tplUse(assetId, key) { var r = rec(assetId); if (r && r.tplKey && r.tplKey !== key) tplUnuse(assetId, r.tplKey); var tp = templates.get(key); if (tp) tp.users.add(assetId); }
    function tplUnuse(assetId, key) { var tp = templates.get(key); if (!tp) return; tp.users.delete(assetId); if (!tp.users.size) { releaseSet(tp.held); templates.delete(key); } }

    function doReady(e, mount) {
      var a = e.asset, r = rec(a.id);
      if (r && r.rev >= a.rev && r.status !== 'failed') { stats.stale++; return Promise.resolve({ noop: 'revision ' + a.rev + ' already at ' + r.rev }); }
      var pl = e.payload || {};
      upsert(a.id, { status: 'loading', transfer: 'https', url: pl.url, error: null, objectId: pl.objectId || a.id });
      return template(e).then(function (T) {
        var tp = T.tp, old = rec(a.id), prevMounted = old && old.object;
        var m = mountLoaded(e, { gltf: tp.gltf });
        if (prevMounted) { unmount(old); }   // previous valid asset stays until the replacement is fully built, then goes
        tplUse(a.id, T.key);
        upsert(a.id, { rev: a.rev, status: 'mounted', object: m.inst, objectId: m.objId, refs: m.set, parent: pl.parent || null, transform: pl.transform || null, bytes: tp.bytes, mountedAt: Date.now(), tplKey: T.key });
        if (cfg.onMounted) try { cfg.onMounted(a.id, m.inst); } catch (x) {}
        out('asset.mounted', e, { asset: { id: a.id, rev: a.rev }, object: m.objId, registered: objects.has(m.objId), bytes: tp.bytes });
        return { mounted: m.objId };
      }, function (er) { var o = rec(a.id); upsert(a.id, { status: o && o.object ? 'mounted' : 'failed', error: er.message, failedRev: a.rev }); throw er; });
    }
    function doInsert(e) {
      var a = e.asset, r = rec(a.id), pl = e.payload || {};
      if (r && r.object && r.rev >= a.rev) { stats.stale++; return Promise.resolve({ noop: 'already mounted' }); }
      if (pl.url) return doReady(e, true);
      if (r && r.status === 'ready') return doReady(e, true);
      throw new Error('asset.insert needs payload.url or a previously ready asset');
    }
    function doReplace(e) {
      var a = e.asset, r = rec(a.id); if (!r || !r.object) { return doReady(e, true); }   // nothing to replace yet: behaves as a first mount
      if (r.rev >= a.rev) { stats.stale++; return Promise.resolve({ noop: 'stale revision' }); }
      var pl = Object.assign({ transform: r.transform, parent: r.parent, objectId: r.objectId }, e.payload || {});
      var e2 = Object.assign({}, e, { payload: pl }); return doReady(e2, true);
    }
    function doRemove(e) {
      var a = e.asset, r = rec(a.id); if (!r) return Promise.resolve({ noop: 'unknown asset' });
      if (r.rev > a.rev) { stats.stale++; return Promise.resolve({ noop: 'stale revision' }); }
      unmount(r); if (r.tplKey) tplUnuse(a.id, r.tplKey); assets.delete(a.id); out('asset.removed', e, { asset: { id: a.id, rev: a.rev } }); return Promise.resolve({ removed: a.id });
    }
    function doUpdate(e) {
      var r = rec(e.asset.id); if (!r || !r.object) throw new Error('asset not mounted: ' + e.asset.id);
      var pl = e.payload || {}; if (pl.transform && !(pl.transform.position ? vec3ok(pl.transform.position) : true)) throw new Error('bad transform');
      pending[r.id] = { r: r, pl: pl, e: e };   // coalesced: only the latest update per object in a frame is applied (throttle)
      if (!cfg.deferFlush) flushPending(); return Promise.resolve({ queued: r.id });
    }
    function flushPending() {
      Object.keys(pending).forEach(function (k) { var p = pending[k]; delete pending[k]; var o = p.r.object; if (!o) return;
        applyTransform(o, p.pl.transform); if (p.pl.visible != null) o.visible = !!p.pl.visible; if (p.pl.name) o.name = cleanText(p.pl.name, 60);
        p.r.transform = Object.assign({}, p.r.transform, p.pl.transform); p.r.updatedAt = Date.now(); });
    }

    /* --- images, textures, video, streams --- */
    function loadImageBitmap(url, maxBytes) {
      return fetchBuffer(url, maxBytes || O.maxImageBytes).then(function (f) {
        if (cfg.decodeImage) return cfg.decodeImage(f.buf);
        if (root.createImageBitmap) return root.createImageBitmap(new Blob([f.buf]));
        throw new Error('no image decoder in this context');
      });
    }
    function materialsOf(o) { var out2 = []; o.traverse(function (x) { if (x.material) (Array.isArray(x.material) ? x.material : [x.material]).forEach(function (m) { if (out2.indexOf(m) < 0) out2.push(m); }); }); return out2; }
    function doTexture(e) {
      var t = objects.get(e.target); if (!t) throw new Error('target not found: ' + e.target);
      var pl = e.payload || {}, slot = TEXKEYS.indexOf(pl.map || 'map') >= 0 ? (pl.map || 'map') : null; if (!slot || slot === 'envMap') throw new Error('map slot not allowed');
      var key = 'rev:' + e.target + ':' + slot, ar = e.asset && e.asset.rev; if (ar != null && t.userData[key] != null && t.userData[key] >= ar) { stats.stale++; return Promise.resolve({ noop: 'stale revision' }); }
      return loadImageBitmap(pl.url).then(function (img) {   // the old texture stays on the object until this has decoded
        var tex; if (cfg.makeTexture) tex = cfg.makeTexture(img); else { tex = new THREE.Texture(img); tex.needsUpdate = true; }
        if (THREE.sRGBEncoding && (slot === 'map' || slot === 'emissiveMap')) tex.encoding = THREE.sRGBEncoding;
        var ms = materialsOf(t), swapped = 0;
        ms.forEach(function (m) { if (!(slot in m)) return; var old = m[slot]; retain(tex); m[slot] = tex; m.needsUpdate = true; if (old && old.isTexture) release(old); swapped++; });   // geometry, transform, other material settings untouched
        if (!swapped) { try { tex.dispose(); } catch (x) {} throw new Error('target has no material with slot ' + slot); }
        if (ar != null) t.userData[key] = ar; return { swapped: swapped };
      });
    }
    function mediaEl() { return root.document ? root.document.createElement('video') : null; }
    var videos = new Map();   // target -> {el, tex}
    function doVideo(e) {
      var t = objects.get(e.target); if (!t) throw new Error('target not found: ' + e.target);
      var pl = e.payload || {}, p = policy(pl.url); if (!p.ok) throw new Error('blocked: ' + p.why);
      var el = (cfg.makeVideo || mediaEl)(); if (!el) throw new Error('no video support in this context');
      el.crossOrigin = 'anonymous'; el.playsInline = true; el.muted = pl.muted !== false; el.loop = pl.loop !== false; el.preload = 'auto'; el.src = p.href;
      return new Promise(function (res, rej) { var done = false; el.addEventListener('canplay', function () { if (!done) { done = true; res(); } }); el.addEventListener('error', function () { if (!done) { done = true; rej(new Error('video failed to load')); } }); if (el.readyState >= 3 && !done) { done = true; res(); } })
        .then(function () {   // prepared off to the side; only this surface swaps; every other video keeps its own element and timecode
          var tex = cfg.makeVideoTexture ? cfg.makeVideoTexture(el) : new THREE.VideoTexture(el), old = videos.get(e.target);
          var ms = materialsOf(t); ms.forEach(function (m) { if ('map' in m) { var o = m.map; retain(tex); m.map = tex; m.needsUpdate = true; if (o && o.isTexture) release(o); } });
          videos.set(e.target, { el: el, tex: tex });
          if (old) { try { old.el.pause(); old.el.removeAttribute('src'); old.el.load && old.el.load(); } catch (x) {} }
          if (pl.autoplay !== false) { var pr = el.play(); if (pr && pr.catch) pr.catch(function (er) { note('media', 'autoplay blocked, user gesture needed: ' + er.name, { target: e.target }); }); }
          return { video: e.target };
        });
    }
    function doStreamAttach(e) {
      var t = objects.get(e.target); if (!t) throw new Error('target not found: ' + e.target); var pl = e.payload || {};
      var d = streams.get(pl.streamId); if (!d) throw new Error('stream descriptor not authorized: ' + pl.streamId);   // a descriptor must be registered by the host (authorized); a name in an event is not enough
      var el = (cfg.makeVideo || mediaEl)(); if (!el) throw new Error('no video support in this context');
      el.muted = true; el.playsInline = true; el.srcObject = d.stream; var tex = cfg.makeVideoTexture ? cfg.makeVideoTexture(el) : new THREE.VideoTexture(el);
      materialsOf(t).forEach(function (m) { if ('map' in m) { var o = m.map; retain(tex); m.map = tex; m.needsUpdate = true; if (o && o.isTexture) release(o); } });
      var old = videos.get(e.target); videos.set(e.target, { el: el, tex: tex, stream: pl.streamId }); if (old && old.el) try { old.el.pause(); } catch (x) {}
      var pr = el.play && el.play(); if (pr && pr.catch) pr.catch(function () {});
      d.onended = d.onended || null; if (d.stream && d.stream.addEventListener) d.stream.addEventListener('inactive', function () { out('stream.ended', e, { target: e.target, streamId: pl.streamId }); });
      return Promise.resolve({ attached: pl.streamId });
    }
    function doStreamDetach(e) {
      var v = videos.get(e.target); if (!v) return Promise.resolve({ noop: 'nothing attached' });
      try { v.el.pause(); v.el.srcObject = null; } catch (x) {} var t = objects.get(e.target); if (t) materialsOf(t).forEach(function (m) { if (m.map === v.tex) { m.map = null; m.needsUpdate = true; } }); release(v.tex); videos.delete(e.target);   // tracks are NOT stopped here: the host owns the camera/mic session
      return Promise.resolve({ detached: e.target });
    }

    /* --- panels: allowlisted component types, plain text only --- */
    function sanitizePanel(pl) {
      if (!isObj(pl)) throw new Error('panel payload must be an object'); if (PANEL_TYPES.indexOf(pl.component) < 0) throw new Error('panel component not on the allowlist: ' + cleanText(pl.component, 30));
      var allowed = ['component', 'title', 'kicker', 'text', 'value', 'label', 'note', 'items', 'percent', 'color', 'assetRef', 'position', 'visible', 'agent', 'steps'], bad = Object.keys(pl).filter(function (k) { return allowed.indexOf(k) < 0; });
      if (bad.length) throw new Error('panel fields not allowed: ' + bad.join(', '));
      var o = { component: pl.component };
      ['title', 'kicker', 'text', 'value', 'label', 'note'].forEach(function (k) { if (pl[k] != null) o[k] = cleanText(pl[k], PANEL_MAXLEN[k]); });
      if (pl.color != null) { if (!(pl.color in TOKENS)) throw new Error('colour must be a token name, never a hex value'); o.color = pl.color; }
      if (pl.percent != null) { if (!num(pl.percent)) throw new Error('percent must be a number'); o.percent = clamp(pl.percent, 0, 100); }
      if (pl.items != null) { if (!Array.isArray(pl.items) || pl.items.length > 8) throw new Error('items: at most 8'); o.items = pl.items.map(function (it) { return isObj(it) ? { label: cleanText(it.label, 40), value: num(it.value) ? it.value : cleanText(it.value, 24) } : cleanText(it, 40); }); }
      if (pl.steps != null) { if (!Array.isArray(pl.steps) || pl.steps.length > 8) throw new Error('steps: at most 8'); o.steps = pl.steps.map(function (s) { return cleanText(s, 40); }); }
      if (pl.assetRef != null) { if (typeof pl.assetRef !== 'string' || !/^[\w.:-]{1,96}$/.test(pl.assetRef)) throw new Error('media is named by registry id, never a url'); o.assetRef = pl.assetRef; }
      if (pl.agent != null) o.agent = cleanText(pl.agent, 20);
      if (pl.position != null) { if (!vec3ok(pl.position)) throw new Error('position must be [x,y,z]'); o.position = pl.position; }
      if (pl.visible != null) o.visible = !!pl.visible; return o;
    }
    var host = cfg.panelHost || { mount: function () { return null; }, update: function () {}, unmount: function () {} };
    function doPanelMount(e) {
      var spec = sanitizePanel(e.payload), old = panels.get(e.target);
      if (old) { if ((e.asset && e.asset.rev != null && old.rev >= e.asset.rev) || (old.sig === JSON.stringify(spec))) { stats.stale++; return Promise.resolve({ noop: 'panel already mounted' }); } return doPanelUpdate(e); }   // idempotent: same id never mounts twice
      var h = host.mount(e.target, spec); panels.set(e.target, { id: e.target, spec: spec, rev: e.asset && e.asset.rev || 0, handle: h, sig: JSON.stringify(spec), mountedAt: Date.now() });
      out('panel.mounted', e, { target: e.target }); return Promise.resolve({ mounted: e.target });
    }
    function doPanelUpdate(e) {
      var p = panels.get(e.target); if (!p) throw new Error('panel not mounted: ' + e.target);
      var spec = sanitizePanel(Object.assign({}, p.spec, e.payload)); host.update(e.target, spec, p.handle); p.spec = spec; p.sig = JSON.stringify(spec); p.rev = Math.max(p.rev, e.asset && e.asset.rev || 0); return Promise.resolve({ updated: e.target });
    }
    function doPanelUnmount(e) { var p = panels.get(e.target); if (!p) return Promise.resolve({ noop: 'not mounted' }); host.unmount(e.target, p.handle); panels.delete(e.target); out('panel.unmounted', e, { target: e.target }); return Promise.resolve({ unmounted: e.target }); }
    function doUiConfig(e) {
      var pl = e.payload || {}; if (pl.tokens) Object.keys(pl.tokens).forEach(function (k) { if (!(k in TOKENS)) throw new Error('unknown theme token ' + k); if (!(pl.tokens[k] in TOKENS)) throw new Error('theme token values are token names, not hex'); });
      var ps = pl.panels || []; if (!Array.isArray(ps) || ps.length > 24) throw new Error('ui.config.update: panels list invalid');
      ps.forEach(function (p) { if (typeof p.id !== 'string') throw new Error('panel id missing'); sanitizePanel(p.spec); });   // validate everything before touching anything
      var chain = Promise.resolve(); ps.forEach(function (p) { chain = chain.then(function () { return doPanelMount({ target: p.id, payload: p.spec, asset: e.asset }); }); });
      return chain.then(function () { if (pl.tokens && cfg.onTokens) cfg.onTokens(pl.tokens); return { panels: ps.length }; });
    }

    /* --- environment patch: validate all ops, snapshot, apply, roll back on any failure --- */
    var LIGHT_PROPS = { intensity: [0, 20], distance: [0, 200], angle: [0, 1.57], penumbra: [0, 1] };
    var MAT_PROPS = { roughness: [0, 1], metalness: [0, 1], opacity: [0, 1], emissiveIntensity: [0, 10], transmission: [0, 1] };
    function validateOp(op) {
      if (!isObj(op) || typeof op.target !== 'string') return 'op needs a target id';
      var o = objects.get(op.target); if (!o) return 'target not found: ' + op.target; var s = op.set; if (!isObj(s)) return 'op.set missing for ' + op.target;
      var known = ['position', 'rotation', 'scale', 'visible', 'material', 'light', 'color', 'userLabel'], bad = Object.keys(s).filter(function (k) { return known.indexOf(k) < 0; }); if (bad.length) return 'unknown fields ' + bad.join(',') + ' on ' + op.target;
      if (s.position && !vec3ok(s.position)) return 'bad position on ' + op.target; if (s.rotation && !vec3ok(s.rotation)) return 'bad rotation on ' + op.target;
      if (s.scale != null && !(num(s.scale) || vec3ok(s.scale))) return 'bad scale on ' + op.target;
      if (s.color != null && !(s.color in TOKENS)) return 'colour must be a token name on ' + op.target;
      if (s.material) { var ks = Object.keys(s.material); for (var i = 0; i < ks.length; i++) { var k = ks[i]; if (k === 'color' || k === 'emissive') { if (!(s.material[k] in TOKENS)) return 'material.' + k + ' must be a token name'; } else if (MAT_PROPS[k]) { if (!num(s.material[k]) || s.material[k] < MAT_PROPS[k][0] || s.material[k] > MAT_PROPS[k][1]) return 'material.' + k + ' out of range'; } else return 'material.' + k + ' not allowed'; } if (!materialsOf(o).length) return op.target + ' has no material'; }
      if (s.light) { if (!o.isLight) return op.target + ' is not a light'; var lk = Object.keys(s.light); for (var j = 0; j < lk.length; j++) { var q = lk[j]; if (q === 'color') { if (!(s.light.color in TOKENS)) return 'light.color must be a token name'; } else if (LIGHT_PROPS[q]) { if (!num(s.light[q]) || s.light[q] < LIGHT_PROPS[q][0] || s.light[q] > LIGHT_PROPS[q][1]) return 'light.' + q + ' out of range'; } else return 'light.' + q + ' not allowed'; } }
      return null;
    }
    function snapshotObj(o) {
      var s = { position: o.position.clone(), rotation: o.rotation.clone(), scale: o.scale.clone(), visible: o.visible, mats: [], light: null };
      materialsOf(o).forEach(function (m) { var r = { m: m }; ['roughness', 'metalness', 'opacity', 'emissiveIntensity', 'transmission'].forEach(function (k) { if (k in m) r[k] = m[k]; }); if (m.color) r.color = m.color.clone(); if (m.emissive) r.emissive = m.emissive.clone(); s.mats.push(r); });
      if (o.isLight) { s.light = { intensity: o.intensity, color: o.color.clone() }; ['distance', 'angle', 'penumbra'].forEach(function (k) { if (k in o) s.light[k] = o[k]; }); } return s;
    }
    function restoreObj(o, s) { o.position.copy(s.position); o.rotation.copy(s.rotation); o.scale.copy(s.scale); o.visible = s.visible;
      s.mats.forEach(function (r) { ['roughness', 'metalness', 'opacity', 'emissiveIntensity', 'transmission'].forEach(function (k) { if (k in r) r.m[k] = r[k]; }); if (r.color) r.m.color.copy(r.color); if (r.emissive) r.m.emissive.copy(r.emissive); r.m.needsUpdate = false; });
      if (s.light) { o.intensity = s.light.intensity; o.color.copy(s.light.color); ['distance', 'angle', 'penumbra'].forEach(function (k) { if (k in s.light) o[k] = s.light[k]; }); } }
    function applyOp(op) {
      var o = objects.get(op.target), s = op.set;
      if (s.position) o.position.fromArray(s.position); if (s.rotation) o.rotation.set(s.rotation[0], s.rotation[1], s.rotation[2]);
      if (s.scale != null) { if (num(s.scale)) o.scale.setScalar(s.scale); else o.scale.fromArray(s.scale); } if (s.visible != null) o.visible = !!s.visible;
      if (s.material) materialsOf(o).forEach(function (m) { Object.keys(s.material).forEach(function (k) { var v = s.material[k]; if (k === 'color' || k === 'emissive') { if (m[k]) m[k].setHex(TOKENS[v]); } else if (k in m) { m[k] = v; if (k === 'opacity') m.transparent = v < 1 || m.transparent; } }); });
      if (s.light) Object.keys(s.light).forEach(function (k) { if (k === 'color') o.color.setHex(TOKENS[s.light.color]); else o[k] = s.light[k]; });
      if (s.color != null && o.material && o.material.color) o.material.color.setHex(TOKENS[s.color]);
    }
    function doPatch(e) {
      var ops = e.payload.ops; if (ops.length > 64) throw new Error('patch has too many ops (max 64)');
      var errs = []; ops.forEach(function (op) { var er = validateOp(op); if (er) errs.push(er); }); if (errs.length) { var x = new Error('patch rejected before applying: ' + errs.join('; ')); x.prevalidation = true; throw x; }
      if (cfg.failPatchAt != null && ops.length) { /* test hook only */ }
      var snaps = new Map(); ops.forEach(function (op) { var o = objects.get(op.target); if (!snaps.has(o)) snaps.set(o, snapshotObj(o)); });
      try { ops.forEach(function (op, i) { if (cfg.failPatchAt === i) throw new Error('forced failure at op ' + i); applyOp(op); }); }
      catch (er) { snaps.forEach(function (s, o) { restoreObj(o, s); }); var x2 = new Error('patch rolled back: ' + er.message); x2.rolledBack = true; throw x2; }
      out('environment.patched', e, { ops: ops.length, targets: Array.from(new Set(ops.map(function (o) { return o.target; }))) }); return Promise.resolve({ applied: ops.length });
    }
    function doStage(e) {
      var pl = e.payload || {}, s = cfg.stage || {}; var changed = [];
      if (pl.camPresets) { if (!isObj(pl.camPresets)) throw new Error('camPresets must be an object'); Object.keys(pl.camPresets).forEach(function (k) { var p = pl.camPresets[k]; if (!(vec3ok(p.position) && vec3ok(p.look))) throw new Error('camera preset ' + k + ' invalid'); }); s.camPresets = Object.assign(s.camPresets || {}, pl.camPresets); changed.push('camPresets'); }   // stored only: this contract never moves the camera by itself
      if (pl.grade) { ['bloom', 'grain'].forEach(function (k) { if (pl.grade[k] != null) { if (!num(pl.grade[k])) throw new Error('grade.' + k + ' must be a number'); if (cfg.onGrade) cfg.onGrade(k, clamp(pl.grade[k], 0, 1)); changed.push('grade.' + k); } }); }
      cfg.stage = s; return Promise.resolve({ changed: changed });
    }
    function doAgentState(e) {
      var pl = e.payload || {}, a = cleanText(pl.agent, 20), st = pl.state; if (!a) throw new Error('agent code needed'); if (!(st in AGENT_STATES)) throw new Error('unknown agent state ' + cleanText(st, 20));
      agents.set(a, { state: st, token: AGENT_STATES[st], at: Date.now() }); if (cfg.onAgent) try { cfg.onAgent(a, st, AGENT_STATES[st], TOKENS[AGENT_STATES[st]]); } catch (x) {} return Promise.resolve({ agent: a, state: st });
    }
    /* scene.sync: reconcile to an authoritative snapshot, touching only what differs */
    function doSync(e) {
      var snap = e.payload, want = new Map(), chain = Promise.resolve(), acts = { added: 0, updated: 0, removed: 0, kept: 0, failed: [] };
      function step(label, fn) { chain = chain.then(function () { return fn(); }).catch(function (er) { acts.failed.push(label + ': ' + er.message); note('error', 'scene.sync ' + label + ': ' + er.message); }); }   // one bad item never stops the reconciliation of the rest
      snap.assets.forEach(function (a) { want.set(a.id, a); });
      Array.from(assets.values()).forEach(function (r) { if (!want.has(r.id)) step('remove ' + r.id, function () { return doRemove({ id: 'sync-rm-' + r.id, asset: { id: r.id, rev: r.rev } }).then(function () { acts.removed++; }); }); });
      want.forEach(function (a) { var r = rec(a.id); var ev = { id: 'sync-' + a.id + '-' + a.rev, job: e.job, asset: { id: a.id, rev: a.rev }, payload: a.payload || {} };
        if (r && r.rev >= a.rev && r.object) { acts.kept++; return; }
        step('mount ' + a.id, function () { var had = r && r.object; return (had ? doReplace(ev) : doReady(ev, true)).then(function () { if (had) acts.updated++; else acts.added++; }); }); });
      (snap.panels || []).forEach(function (p) { step('panel ' + p.id, function () { return doPanelMount({ target: p.id, payload: p.spec, asset: { rev: p.rev || 0 } }); }); });
      var wp = new Set((snap.panels || []).map(function (p) { return p.id; })); if (snap.panels) Array.from(panels.keys()).forEach(function (id) { if (!wp.has(id)) step('unmount ' + id, function () { return doPanelUnmount({ target: id }); }); });
      return chain.then(function () { out('scene.synced', e, acts); return acts; });
    }

    var HANDLERS = { 'asset.ready': function (e) { return doReady(e, true); }, 'asset.insert': doInsert, 'asset.update': doUpdate, 'asset.replace': doReplace, 'asset.remove': doRemove, 'texture.update': doTexture, 'image.update': doTexture,
      'video.update': doVideo, 'stream.attach': doStreamAttach, 'stream.detach': doStreamDetach, 'panel.mount': doPanelMount, 'panel.update': doPanelUpdate, 'panel.unmount': doPanelUnmount, 'ui.config.update': doUiConfig,
      'stage.update': doStage, 'environment.patch': doPatch, 'agent.state.update': doAgentState, 'scene.sync': doSync };

    /* --- the intake: validate, authorise, dedupe, order, then apply --- */
    function remember(id) { seenSet.add(id); seen.push(id); if (seen.length > O.dedupeWindow) seenSet.delete(seen.shift()); }
    function run(e) {
      remember(e.id);
      if (e.env && e.env !== '*' && e.env !== envId) { if (e.seq != null) lastAck[e.session] = Math.max(lastAck[e.session] || 0, e.seq); return Promise.resolve(out('ack', e, { seq: e.seq, ok: true, ignored: 'addressed to environment ' + cleanText(e.env, 40) })); }   // consumed in order, applied elsewhere
      var ret; try { ret = Promise.resolve(HANDLERS[e.type](e)); } catch (er) { ret = Promise.reject(er); }
      return ret.then(function (r) { stats.applied++; var ack = out('ack', e, { seq: e.seq, ok: true, result: r }); if (e.seq != null) { lastAck[e.session] = Math.max(lastAck[e.session] || 0, e.seq); } return ack; },
        function (er) { stats.failed++; note('error', e.type + ': ' + er.message, { event: e.id, asset: e.asset && e.asset.id, rev: e.asset && e.asset.rev });
          if (e.asset && NEEDS_ASSET[e.type]) upsertFail(e, er); if (e.seq != null) lastAck[e.session] = Math.max(lastAck[e.session] || 0, e.seq);   // a failed event is consumed so the stream moves on; retry is explicit
          return out('nack', e, { seq: e.seq, ok: false, reason: er.message, rolledBack: !!er.rolledBack, prevalidation: !!er.prevalidation }); });
    }
    function upsertFail(e, er) { var r = rec(e.asset.id); if (r) { r.error = er.message; r.failedRev = e.asset.rev; if (!r.object) r.status = 'failed'; } else upsert(e.asset.id, { status: 'failed', error: er.message, failedRev: e.asset.rev }); }
    var chainP = Promise.resolve();
    function serial(e) { var p = chainP.then(function () { return run(e); }); chainP = p.catch(function () {}); return p; }   // one at a time, in arrival order after reordering

    function handle(e) {
      stats.received++;
      var v = validateEvent(e); if (!v.ok) { stats.rejected++; note('reject', v.errors.join('; '), { event: e && e.id }); return Promise.resolve(out('nack', e || {}, { ok: false, reason: v.errors.join('; '), invalid: true })); }
      var miss = perms(e); if (miss.length) { stats.rejected++; note('reject', 'missing permission ' + miss.join(','), { event: e.id }); return Promise.resolve(out('nack', e, { ok: false, reason: 'missing permission: ' + miss.join(','), denied: true })); }
      if (cfg.verify) { var vr; try { vr = cfg.verify(e); } catch (x) { vr = false; } if (vr === false) { stats.rejected++; note('reject', 'verifier refused', { event: e.id }); return Promise.resolve(out('nack', e, { ok: false, reason: 'event could not be authenticated', denied: true })); } }
      if (seenSet.has(e.id)) { stats.duplicates++; return Promise.resolve(out('ack', e, { seq: e.seq, ok: true, duplicate: true })); }
      if (e.seq == null) return serial(e);
      var s = e.session, ex = expect[s]; if (ex == null) ex = expect[s] = e.seq;   // the first sequence we see defines where this session starts
      if (e.seq < ex) { stats.duplicates++; remember(e.id); return Promise.resolve(out('ack', e, { seq: e.seq, ok: true, duplicate: true, old: true })); }
      if (e.seq > ex) { held[s] = held[s] || Object.create(null); if (!held[s][e.seq]) { held[s][e.seq] = e; stats.buffered++; }
        if (!gapTimer[s]) gapTimer[s] = setTimeout(function () { gapTimer[s] = null; stats.gaps++; if (cfg.onGap) cfg.onGap({ session: s, expected: expect[s] }); }, O.gapWaitMs);
        return new Promise(function (res) { held[s][e.seq].__res = res; }); }
      var results = []; var cur = e; held[s] = held[s] || Object.create(null);
      while (cur) { expect[s] = cur.seq + 1; var res = cur.__res; var p = serial(cur); results.push(p); if (res) p.then(res); cur = held[s][expect[s]]; if (cur) delete held[s][cur.seq]; }
      if (gapTimer[s] && !Object.keys(held[s]).length) { clearTimeout(gapTimer[s]); gapTimer[s] = null; }
      return results[0];
    }
    function tick(dt) {
      frames++; flushPending();
      objects.forEach(function (o) { var z = o.userData && o.userData.hzEase; if (!z) return; z.t += dt; var k = clamp(z.t / 0.6, 0, 1), e = 1 - Math.pow(1 - k, 3); o.scale.copy(z.s).multiplyScalar(Math.max(0.001, e)); if (k >= 1) { o.scale.copy(z.s); delete o.userData.hzEase; } });
    }
    function snapshot() {
      return { v: SCHEMA_VERSION, env: envId, session: session, lastSeq: lastAck[stream] || 0, assets: Array.from(assets.values()).map(function (r) { return { id: r.id, rev: r.rev, status: r.status, objectId: r.objectId, parent: r.parent, transform: r.transform, url: r.url, error: r.error }; }),
        panels: Array.from(panels.values()).map(function (p) { return { id: p.id, rev: p.rev, spec: p.spec }; }), agents: Array.from(agents.entries()).map(function (kv) { return { agent: kv[0], state: kv[1].state }; }), objects: Array.from(objects.keys()), stats: Object.assign({}, stats), gpuBytes: totalBytes(), resources: resources.size, frames: frames };
    }
    function retry(id) { var r = rec(id); if (!r || !r.url) return Promise.reject(new Error('nothing to retry')); return handle({ v: 1, id: 'retry-' + id + '-' + Date.now(), type: 'asset.replace', session: session, ts: Date.now(), perm: [], asset: { id: id, rev: (r.failedRev != null ? r.failedRev : r.rev) + 0 }, payload: { url: r.url, transform: r.transform } }); }   // explicit retry, same revision, stage untouched
    function dispose() {
      Object.keys(gapTimer).forEach(function (k) { clearTimeout(gapTimer[k]); });
      Array.from(assets.values()).forEach(function (r) { unmount(r); }); assets.clear(); templates.forEach(function (tp) { releaseSet(tp.held); }); templates.clear();
      Array.from(panels.keys()).forEach(function (id) { doPanelUnmount({ target: id }); }); videos.forEach(function (v) { try { v.el.pause(); } catch (x) {} release(v.tex); }); videos.clear(); objects.clear();
      if (loaders.draco && loaders.draco.dispose) try { loaders.draco.dispose(); } catch (x) {}
    }
    return { handle: handle, tick: tick, snapshot: snapshot, retry: retry, dispose: dispose, flush: flushPending, _failPatchAt: function (n) { cfg.failPatchAt = n; }, registerObject: function (id, o) { register(id, o, null); }, unregisterObject: function (id) { var o = objects.get(id); if (o) unregister(id, o); },
      objects: objects, assets: assets, panels: panels, resources: resources, stats: stats, log: log, grants: grants, setGrants: function (g) { grants.clear(); g.forEach(function (x) { grants.add(x); }); }, offerStream: function (id, stream) { streams.set(id, { stream: stream }); }, lastSeq: function () { return lastAck[stream] || 0; }, expected: function () { return expect[stream]; }, setExpected: function (s, n) { expect[s] = n; }, resourceCount: function () { return resources.size; }, totalBytes: totalBytes, session: session };
  }

  /* ---------- 5. transport: WebSocket control channel ---------- */
  function createTransport(o) {
    var WS = o.WebSocket || root.WebSocket, tries = 0, sock = null, closed = false, timer = null, state = 'idle', sendQ = [];
    function set(s) { state = s; if (o.onState) try { o.onState(s, tries); } catch (x) {} }
    function delay() { var base = Math.min(o.maxDelay || 15000, (o.minDelay || 500) * Math.pow(2, tries)); return Math.round(base / 2 + Math.random() * base / 2); }   // exponential with jitter
    function connect() {
      if (closed) return; set(tries ? 'reconnecting' : 'connecting');
      try { sock = new WS(typeof o.url === 'function' ? o.url() : o.url); } catch (x) { sched(); return; }
      sock.onopen = function () { tries = 0; set('open'); send({ type: 'rt.hello', v: SCHEMA_VERSION, session: o.session, lastSeq: o.getLastSeq ? o.getLastSeq() : 0, env: o.env }); while (sendQ.length) send(sendQ.shift()); };
      sock.onmessage = function (m) { var d; try { d = JSON.parse(m.data); } catch (x) { return; }
        if (d.type === 'rt.event' && d.event) o.onEvent(d.event); else if (d.type === 'rt.snapshot' && d.snapshot) { if (o.onSnapshot) o.onSnapshot(d); } else if (d.type === 'rt.grants') { if (o.onGrants) o.onGrants(d.grants || []); } else if (d.type === 'rt.ping') send({ type: 'rt.pong', t: d.t }); };
      sock.onclose = function () { if (closed) return; set('closed'); sched(); }; sock.onerror = function () { try { sock.close(); } catch (x) {} };
    }
    function sched() { if (closed || timer) return; tries++; var d = delay(); timer = setTimeout(function () { timer = null; connect(); }, d); set('waiting'); if (o.onBackoff) o.onBackoff(d, tries); }
    function send(m) { if (sock && sock.readyState === 1) { try { sock.send(JSON.stringify(m)); return true; } catch (x) {} } if (m.type !== 'rt.hello' && sendQ.length < 200) sendQ.push(m); return false; }
    return { start: connect, send: send, state: function () { return state; }, close: function () { closed = true; clearTimeout(timer); try { sock && sock.close(); } catch (x) {} }, drop: function () { try { sock && sock.close(); } catch (x) {} } };
  }

  var API = { SCHEMA_VERSION: SCHEMA_VERSION, EVENT_TYPES: EVENT_TYPES, TOKENS: TOKENS, PANEL_TYPES: PANEL_TYPES, DEFAULTS: DEFAULTS, validateEvent: validateEvent, glbInspect: glbInspect, sha256hex: sha256hex, makeUrlPolicy: makeUrlPolicy, createRuntime: createRuntime, createTransport: createTransport, cleanText: cleanText };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HZRT = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
