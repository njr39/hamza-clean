/* HAMZA hot-patch channel core (BN, 30 Nov 2026, Rev 2). No import/export. Works in the browser (global HZ_HOT) and in node (module.exports) so tests run the same code.
   A hot module is vendor/env/hot/<name>.js and calls  HZ_HOT("<name>", function (ctx, prev) { ...; return { update(dt,t), dispose(), state(), exports:{} }; });
   It is compiled in its own function scope (new Function): it cannot see the stage closure, only the handles in ctx.
   Swap is atomic: the new instance is built beside the old one; only if it builds cleanly is the old one disposed. Never reloads, never creates a renderer,
   never writes the camera (ctx.camera is a read-only view), never touches the WebSocket (no send in ctx).
   Result of apply(): {ok:true,swapped:true} | {ok:false,critical:false} (old kept, bad factory) | {ok:false,critical:true} (syntax / no registration: caller falls back to the dark reload). */
(function (root) {
  'use strict';
  var mods = {};           // name -> { inst, group, exports(proxy target), version, source }
  var proxies = {};        // name -> stable Proxy handed to callers; always forwards to the live instance
  var host = null;         // { THREE, scene, camera, log }
  function init(h) { host = h; return api; }
  function readOnlyCamera(cam) {
    var o = {}; ['position', 'quaternion', 'rotation'].forEach(function (k) { Object.defineProperty(o, k, { get: function () { return cam[k].clone(); }, enumerable: true }); });
    ['fov', 'aspect', 'near', 'far', 'zoom'].forEach(function (k) { Object.defineProperty(o, k, { get: function () { return cam[k]; }, enumerable: true }); });
    return Object.freeze(o);
  }
  function compile(name, src) {
    var reg = null;
    var register = function (n, fn) { if (n === name && typeof fn === 'function') reg = fn; };
    var f;
    try { f = new Function('HZ_HOT', '"use strict";\n' + src + '\n//# sourceURL=hot/' + name + '.js'); } catch (e) { return { err: 'syntax: ' + e.message }; }
    try { f(register); } catch (e) { return { err: 'load: ' + e.message }; }
    if (!reg) return { err: 'module did not call HZ_HOT("' + name + '", factory)' };
    return { factory: reg };
  }
  function makeCtx(name, group) {
    return { THREE: host.THREE, group: group, camera: readOnlyCamera(host.camera), name: name, log: function () { try { host.log.apply(null, [name].concat([].slice.call(arguments))); } catch (e) {} },
      use: function (n) { return use(n); } };
  }
  function disposeGroup(g) {
    if (!g) return;
    g.traverse(function (o) { if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      var m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(function (x) { for (var k in x) { var v = x[k]; if (v && v.isTexture && v.dispose) v.dispose(); } if (x.dispose) x.dispose(); }); });
    if (g.parent) g.parent.remove(g);
  }
  function apply(name, src) {
    if (!host) return { ok: false, critical: true, reason: 'hot core not initialised' };
    if (!/^[a-z0-9][a-z0-9-]{0,40}$/i.test(name)) return { ok: false, critical: false, reason: 'bad module name' };
    var c = compile(name, src);
    if (c.err) return { ok: false, critical: true, reason: c.err };
    var THREE = host.THREE, g = new THREE.Group(); g.name = 'hot:' + name;
    var old = mods[name], prevState;
    try { prevState = old && old.inst && typeof old.inst.state === 'function' ? old.inst.state() : undefined; } catch (e) { prevState = undefined; }
    var inst;
    try { inst = c.factory(makeCtx(name, g), { state: prevState, swapped: !!old }) || {}; }
    catch (e) { disposeGroup(g); return { ok: false, critical: false, reason: 'factory threw: ' + e.message, kept: !!old }; }   // old instance untouched and still running
    host.scene.add(g);
    if (old) { try { old.inst.dispose && old.inst.dispose(); } catch (e) { host.log(name, 'old dispose error', e.message); } disposeGroup(old.group); }
    mods[name] = { inst: inst, group: g, version: (old ? old.version : 0) + 1 };
    return { ok: true, swapped: !!old, version: mods[name].version };
  }
  function use(name) {   // stable handle: callers keep it across swaps, calls go to the newest exports
    if (proxies[name]) return proxies[name];
    return (proxies[name] = new Proxy({}, { get: function (_, k) { var m = mods[name]; var ex = m && m.inst && m.inst.exports; return ex ? ex[k] : undefined; },
      has: function (_, k) { var m = mods[name]; return !!(m && m.inst && m.inst.exports && k in m.inst.exports); } }));
  }
  function update(dt, t) {
    for (var n in mods) { var m = mods[n]; if (m.inst && m.inst.update) { try { m.inst.update(dt, t); } catch (e) { host.log(n, 'update error', e.message); m.inst.update = null; } } }
  }
  function remove(name) { var m = mods[name]; if (!m) return false; try { m.inst.dispose && m.inst.dispose(); } catch (e) {} disposeGroup(m.group); delete mods[name]; return true; }
  function list() { return Object.keys(mods).map(function (n) { return { name: n, version: mods[n].version }; }); }
  var api = { init: init, apply: apply, use: use, update: update, remove: remove, list: list };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HZ_HOT_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
