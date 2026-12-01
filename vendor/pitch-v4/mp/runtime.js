/* Pitch Studio V4: MediaPipe module runtime. 29 Nov 2026, BN.
   Ten isolated feature modules, one file each (vendor/pitch-v4/mp/mp-NN-*.js), each with its own id.
   The runtime loads a module's file only when its toggle in vendor/env/pitch-studio-mediapipe.settings.json is on,
   and unloads it when the toggle goes off. The file is polled every 1.5 s: no page reload, no renderer rebuild,
   no camera restart (the modules read the camera <video> the stage already has).
   Isolation: a module that throws is switched off and recorded in HZ_MP.status(); the others keep running.
   Budget: one model run per frame at most, round robin by due time. A governor switches the heaviest modules off if the frame rate stays low.
   Library: MediaPipe Tasks Vision 0.10.21 (Apache-2.0), vendor/mediapipe/vision_bundle.mjs, models in vendor/models/mp/.
   Safety: no module approves, sends or publishes anything. Thumbs and gestures are shown, never turned into an approval. */
(function () {
  "use strict";
  var I = window.__ironoj;
  if (!I || !I.hook) { console.warn("HZ_MP: the stage is not ready"); return; }
  if (window.HZ_MP && window.HZ_MP.dispose) { try { window.HZ_MP.dispose(); } catch (e) {} }
  var BASE = "vendor/pitch-v4/mp/", SETTINGS = "vendor/env/pitch-studio-mediapipe.settings.json";
  var IDS = ["mp-01-hand-tethers", "mp-02-gesture-picks", "mp-03-step-up-pose", "mp-04-presenter-mood", "mp-05-live-cutout", "mp-06-holistic", "mp-07-click-cutout", "mp-08-presence", "mp-09-prop-spotting", "mp-10-voice-commands"];
  var HZ = { ids: IDS, defs: {}, live: {}, err: {}, state: { moodGlow: 1, gestureBoost: 1, moodScale: 1, presenceGlow: 1 }, want: {}, cfg: { minFps: 22, budgetMs: 9 }, log: [] };
  var visionP = null, listeners = {};

  HZ.on = function (n, f) { (listeners[n] = listeners[n] || []).push(f); };
  HZ.emit = function (n, d) {
    HZ.log.push({ t: Math.round(performance.now()), n: n }); if (HZ.log.length > 100) HZ.log.shift();
    (listeners[n] || []).forEach(function (f) { try { f(d); } catch (e) {} });
    try { window.dispatchEvent(new CustomEvent("hz-mp:" + n, { detail: d })); } catch (e) {}
  };
  HZ.register = function (def) { if (!def || !def.id) return; if (HZ.live[def.id]) stop(def.id); HZ.defs[def.id] = def; if (HZ.want[def.id]) start(def.id); };

  function video() { var v = I.camVideo; return v && v.readyState >= 2 && v.videoWidth > 0 ? v : null; }
  HZ.video = video;
  function vision() {
    if (!visionP) visionP = import(new URL("vendor/mediapipe/vision_bundle.mjs", document.baseURI).href).then(function (m) {
      return m.FilesetResolver.forVisionTasks(new URL("vendor/mediapipe/wasm", document.baseURI).href).then(function (files) { return { m: m, files: files }; });
    });
    return visionP;
  }
  function make(def) {
    return vision().then(function (v) {
      var C = v.m[def.task]; if (!C) throw new Error(def.task + " is not in this MediaPipe build");
      var opts = function (d) { var o = { baseOptions: { modelAssetPath: new URL(def.model, document.baseURI).href, delegate: d }, runningMode: def.mode || "VIDEO" }; for (var k in (def.options || {})) o[k] = def.options[k]; return o; };
      return C.createFromOptions(v.files, opts("GPU")).catch(function () { return C.createFromOptions(v.files, opts("CPU")); });
    });
  }

  function start(id) {
    var def = HZ.defs[id]; if (!def || HZ.live[id]) return;
    var L = HZ.live[id] = { def: def, task: null, due: 0, busy: false, ms: 0, runs: 0, since: performance.now() };
    function go() { try { if (def.start) def.start(HZ); } catch (e) { fail(id, e); return; } HZ.emit("module.start", { id: id }); }
    if (def.task) make(def).then(function (task) { if (HZ.live[id] !== L) { try { task.close(); } catch (e) {} return; } L.task = task; go(); }).catch(function (e) { fail(id, e); });
    else go();
  }
  function stop(id) {
    var L = HZ.live[id]; if (!L) return; delete HZ.live[id];
    try { if (L.def.stop) L.def.stop(HZ); } catch (e) {}
    try { if (L.task) L.task.close(); } catch (e) {}
    HZ.emit("module.stop", { id: id });
  }
  function fail(id, e) { HZ.err[id] = String(e && e.message || e); console.warn("HZ_MP " + id + ":", HZ.err[id]); HZ.want[id] = false; stop(id); HZ.emit("module.error", { id: id, error: HZ.err[id] }); }
  HZ.start = start; HZ.stop = stop;
  HZ.reload = function (id) { stop(id); delete HZ.defs[id]; delete HZ.err[id]; var s = document.querySelector('script[data-hz-mp="' + id + '"]'); if (s) s.remove(); HZ.want[id] = true; loadScript(id); };

  function loadScript(id) {
    if (HZ.defs[id]) { start(id); return; }
    var s = document.createElement("script"); s.src = BASE + id + ".js?t=" + Date.now(); s.dataset.hzMp = id;
    s.onerror = function () { fail(id, new Error("file " + id + ".js did not load")); };
    document.head.appendChild(s);
  }

  /* ---------- settings poll: toggles load or unload modules live ---------- */
  var last = "";
  function poll() {
    fetch(SETTINGS + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (txt) {
      if (!txt || txt === last) return; last = txt;
      var j; try { j = JSON.parse(txt); } catch (e) { return; }
      (j.objects || []).forEach(function (o) {
        var v = o.value != null ? o.value : o.default;
        if (o.id === "runtime.minFps") HZ.cfg.minFps = +v; else if (o.id === "runtime.budgetMs") HZ.cfg.budgetMs = +v;
        else { var id = o.id.replace(/\.on$/, ""); if (IDS.indexOf(id) < 0) return; HZ.want[id] = !!v; if (v && !HZ.err[id]) loadScript(id); else if (!v) stop(id); }
      });
    }).catch(function () {});
  }

  /* ---------- scheduler: one model run per frame, plus a frame-rate governor ---------- */
  var fpsAvg = 60, slowSince = 0, rr = 0;
  function frame(now, dt, t) {
    if (dt > 0) fpsAvg += (Math.min(120, 1 / dt) - fpsAvg) * 0.05;
    var ids = Object.keys(HZ.live), v = HZ.video(), ran = false, i;
    for (i = 0; i < ids.length; i++) { var d = HZ.live[ids[i]].def; if (d.tick) { try { d.tick(HZ, now, dt, t); } catch (e) { fail(ids[i], e); } } }
    var g = HZ.state; g.moodGlow = (g.gestureBoost || 1) * (g.moodScale || 1) * (g.presenceGlow == null ? 1 : g.presenceGlow);
    if (v && ids.length) {
      for (i = 0; i < ids.length && !ran; i++) {
        var id = ids[(rr + i) % ids.length], L = HZ.live[id];
        if (!L || !L.task || !L.def.run || L.busy || now < L.due) continue;
        L.due = now + (L.def.every || 100); rr = (rr + i + 1) % ids.length; ran = true;
        var t0 = performance.now();
        try { L.def.run(L.task, v, now, HZ); } catch (e) { fail(id, e); }
        L.ms += performance.now() - t0; L.runs++;
      }
    }
    if (ids.length > 2 || (ids.length && fpsAvg < HZ.cfg.minFps)) {
      if (fpsAvg < HZ.cfg.minFps) { if (!slowSince) slowSince = now; else if (now - slowSince > 2500) { slowSince = now; var heavy = ids.filter(function (k) { return HZ.live[k].def.heavy; }).sort(function (a, b) { return (HZ.live[b].ms / Math.max(1, HZ.live[b].runs)) - (HZ.live[a].ms / Math.max(1, HZ.live[a].runs)); })[0]; if (heavy) { HZ.want[heavy] = false; stop(heavy); HZ.emit("governor", { off: heavy, fps: Math.round(fpsAvg) }); } } } else slowSince = 0;
    }
  }
  var prev = I.hook.before, timer;
  I.hook.before = function (now, dt, t) { if (prev) prev(now, dt, t); try { frame(now, dt, t); } catch (e) { if (!frame._e) { frame._e = 1; console.warn("HZ_MP frame:", e && e.message); } } };

  HZ.status = function () {
    var o = { fps: Math.round(fpsAvg), modules: {} };
    IDS.forEach(function (id) { var L = HZ.live[id]; o.modules[id] = { wanted: !!HZ.want[id], running: !!L, ready: !!(L && (L.task || !L.def.task)), avgMs: L && L.runs ? +(L.ms / L.runs).toFixed(2) : 0, error: HZ.err[id] || "" }; });
    return o;
  };
  HZ.dispose = function () { Object.keys(HZ.live).forEach(stop); if (I.hook.before !== prev) I.hook.before = prev; clearInterval(timer); IDS.forEach(function (id) { var s = document.querySelector('script[data-hz-mp="' + id + '"]'); if (s) s.remove(); }); delete window.HZ_MP; };
  window.HZ_MP = HZ;
  poll(); timer = setInterval(poll, 1500);
})();
