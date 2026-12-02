/* Pitch Studio · Live Edit & Publish engine · DROP 1 · recording compositor, recorder and state machine (30 Nov 2026)

   COMPOSITOR  One offscreen 2D canvas at a fixed size (1080x1920 or 1920x1080), independent of the window. Each frame, inside the studio's own render loop
               (hook.after, right after the WebGL render, while its drawing buffer is still valid) the stage canvas is copied in: cover-fit, centred, never
               stretched. The stage already contains the presenter camera, the hologram videos and the glove effects. Captions and the brand mark are
               drawn on top. The DOM (controls, teleprompter, debug, editing UI) is not on that canvas, so it cannot be recorded. The bare hand
               reticles are hidden while a take runs, so no hand dots reach the file.
   RECORDER    canvas.captureStream(30) + the mixed audio track -> MediaRecorder. Format picked at run time: MP4 (H.264 + AAC) where the browser offers it,
               otherwise WebM. The extension always follows the real format. Chunks go to HZStore as they arrive (OPFS, IndexedDB as fallback).
   STATES      IDLE -> PREPARING -> RECORDING -> FINALIZING -> READY, and ERROR from any step. */
(function () {
  "use strict";
  var PRESETS = { "9:16": { w: 1080, h: 1920, tag: "9x16" }, "16:9": { w: 1920, h: 1080, tag: "16x9" } };
  var MIN_FREE = 300 * 1048576, STOP_FREE = 120 * 1048576, FPS = 30;
  var ALLOWED = { IDLE: ["PREPARING"], PREPARING: ["RECORDING", "ERROR", "IDLE"], RECORDING: ["FINALIZING", "ERROR"], FINALIZING: ["READY", "ERROR"], READY: ["PREPARING", "IDLE"], ERROR: ["PREPARING", "IDLE"] };
  var cfg = { canvas: null, overlay: null, hideCursors: null, focusX: 0.5 };
  var opts = { fmt: "9:16", narration: true, hands: false };   /* hands: true keeps the glove effects in the file; default false */
  try { var sv = JSON.parse(localStorage.getItem("hz-rec-opts") || "null"); if (sv) { if (PRESETS[sv.fmt]) opts.fmt = sv.fmt; if (typeof sv.narration === "boolean") opts.narration = sv.narration; if (typeof sv.hands === "boolean") opts.hands = sv.hands; } } catch (e) {}
  var state = "IDLE", msg = "", listeners = [], urls = {};
  var cv = null, cx = null, mr = null, vtrack = null, take = null, meta = null, mime = "", tStart = 0, tStop = 0, tStopReq = 0;
  var smooth = "low", noOverlay = false, reqFrame = false, capRate = 0;   /* test switches, read when a take starts: ?recsmooth=low|medium|high  ?recnoov=1  ?recreq=1 */
  var lastDraw = 0, primeResolve = null, flash = 0, taintAt = 0, pendingErr = "", hbT = 0, tickT = 0, storT = 0, micState = "off", micMuteT = 0;
  var stats = fresh(), storage = { free: null, quota: null, kind: null }, last = null, runId = 0, hiddenAt = 0;

  function fresh() { return { drawMs: 0, drawMax: 0, drawn: 0, late: 0, maxGap: 0, sumGap: 0, bytes: 0, hiddenMs: 0, flashes: [] }; }
  function E(m) { var e = new Error(m); e.user = true; return e; }
  function emit(type) { var o = { type: type, state: state, msg: msg }; listeners.slice().forEach(function (f) { try { f(o); } catch (e) { console.warn(e); } }); }
  function go(s, m) { if (ALLOWED[state] && ALLOWED[state].indexOf(s) < 0 && s !== state) console.warn("HZRec: unexpected " + state + " -> " + s); state = s; msg = m || ""; emit("state"); }
  function pad(n) { return ("0" + n).slice(-2); }
  function stamp() { var d = new Date(); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()); }

  function pickMime() {
    var f = /[?&]recmime=(mp4|webm)\b/.exec(location.search), want = f && f[1];
    var mp4 = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4"];
    var webm = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    var list = want === "webm" ? webm : want === "mp4" ? mp4 : mp4.concat(webm);
    for (var i = 0; i < list.length; i++) { try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {} }
    return "";
  }
  function extOf(m) { return /mp4/i.test(m) ? "mp4" : "webm"; }
  function micMessage(e) {
    var n = String(e && (e.name || e.message) || "");
    if (/NotAllowed|Permission|denied/i.test(n)) return "The microphone is blocked. Allow it in the browser settings, or switch Narration off to record without your voice.";
    if (/NotFound|Devices/i.test(n)) return "No microphone was found. Connect one, or switch Narration off to record without your voice.";
    if (/NotReadable|TrackStart|Abort/i.test(n)) return "The microphone is busy in another app. Close that app, or switch Narration off.";
    return "The microphone did not start (" + (n || "unknown") + "). Narration is on, so nothing was recorded.";
  }

  /* ---------------- compositor ---------------- */
  function draw(now) {
    var s = cfg.canvas, sw = s.width, sh = s.height, W = cv.width, H = cv.height;
    if (!sw || !sh) return;
    var sc = Math.max(W / sw, H / sh), cw = W / sc, ch = H / sc, sx = (sw - cw) * cfg.focusX, sy = (sh - ch) / 2;
    cx.drawImage(s, sx, sy, cw, ch, 0, 0, W, H);
    if (cfg.overlay && !noOverlay) { try { cfg.overlay(cx, W, H, now); } catch (e) { /* a caption error must not stop the take */ } }
    if (flash) { cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H); var first = flash === 2; flash--; if (first && window.HZMixer && HZMixer.ready) { var t0 = HZMixer.beep("effects", 1000, 120, 0.6); stats.flashes.push({ perf: performance.now(), audioT: t0 }); } }
  }
  function compose(now) {
    if (!cv || (state !== "PREPARING" && state !== "RECORDING")) return;
    if (lastDraw && now - lastDraw < 1000 / FPS - 5) return;
    var gap = lastDraw ? now - lastDraw : 0; lastDraw = now;
    var d0 = performance.now(); draw(now); if (reqFrame && vtrack && vtrack.requestFrame) vtrack.requestFrame(); var dm = performance.now() - d0;
    if (state === "RECORDING") { stats.drawMs += dm; if (dm > stats.drawMax) stats.drawMax = dm; }
    if (state === "RECORDING") {
      stats.drawn++; stats.sumGap += gap; if (gap > 66) stats.late++; if (gap > stats.maxGap) stats.maxGap = gap;
      if (now - taintAt > 20000) { taintAt = now; if (tainted(now)) failLive("A picture on the stage comes from another website and blocks recording. Take stopped and kept."); }
    } else if (primeResolve) { var r = primeResolve; primeResolve = null; r(); }
  }
  /* taint check on a tiny scratch canvas: reading pixels back from the recording canvas itself can push it from the GPU to the CPU and cost frames.
     A canvas is tainted by what is drawn on it, so the same sources (the stage canvas and the overlay) are drawn on the scratch one. */
  var scratch = null;
  function tainted(now) {
    try {
      if (!scratch) { scratch = document.createElement("canvas"); scratch.width = scratch.height = 8; }
      var g = scratch.getContext("2d", { willReadFrequently: true });
      g.drawImage(cfg.canvas, 0, 0, 8, 8);
      if (cfg.overlay) cfg.overlay(g, 8, 8, now || 0);
      g.getImageData(0, 0, 8, 8); return false;
    } catch (e) { return true; }
  }

  /* ---------------- run ---------------- */
  function releaseAll() {
    clearInterval(hbT); clearInterval(tickT); clearInterval(storT);
    try { if (cfg.hideCursors) cfg.hideCursors(false); } catch (e) {}
    try { if (window.HZMixer) { HZMixer.stop(); HZMixer.clearMic(); } } catch (e) {}
    try { if (vtrack) vtrack.stop(); } catch (e) {}
    vtrack = null; mr = null; cv = cx = null; primeResolve = null;
  }
  function failPrep(err) {
    var m = err && err.user ? err.message : "Recording could not start: " + (err && err.message || err);
    if (take) { var id = take.id; take = null; try { HZStore.remove(id); } catch (e) {} }
    releaseAll(); go("ERROR", m);
  }
  async function prepare(tok) {
    if (!window.MediaRecorder) throw E("This browser cannot record video. Open the page in a current browser.");
    if (!window.HZMixer || !window.HZStore) throw E("The recording engine did not load. Reload the page.");
    if (!cfg.canvas) throw E("The stage is not ready yet.");
    smooth = (/[?&]recsmooth=(low|medium|high)\b/.exec(location.search) || [0, "low"])[1]; noOverlay = /[?&]recnoov=1/.test(location.search); reqFrame = !/[?&]recreq=0\b/.test(location.search); capRate = /[?&]recreq=1\b/.test(location.search) ? 0 : FPS;
    mime = pickMime(); if (!mime) throw E("This browser offers no video format to record into.");
    await HZMixer.ensure();
    /* the microphone: when Narration is on it is required. Nothing is recorded without it. */
    micState = "off";
    if (opts.narration) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw E("The microphone needs https or localhost. Open the page over a secure link.");
      var ms;
      try { ms = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 }, video: false }); }
      catch (e) { micState = /NotAllowed|Permission|denied/i.test(String(e && e.name)) ? "denied" : "lost"; throw E(micMessage(e)); }
      var tr = ms.getAudioTracks()[0];
      if (!tr || tr.readyState !== "live") { ms.getTracks().forEach(function (t) { t.stop(); }); micState = "lost"; throw E("The microphone did not start. Narration is on, so nothing was recorded."); }
      HZMixer.setMic(ms); micState = "live";
      tr.onended = function () { micState = "lost"; failLive("The microphone stopped working. The take was stopped and kept."); };
      tr.onmute = function () { micState = "muted"; micMuteT = performance.now(); emit("tick"); };
      tr.onunmute = function () { micState = "live"; micMuteT = 0; emit("tick"); };
    }
    if (tok !== runId) throw E("Cancelled.");
    /* storage */
    await HZStore.init(); var est = await HZStore.estimate();
    storage = { free: est.known ? est.free : null, quota: est.known ? est.quota : null, kind: HZStore.kind };
    if (est.known && est.free < MIN_FREE) throw E("Not enough free storage: " + Math.round(est.free / 1048576) + " MB left, at least " + Math.round(MIN_FREE / 1048576) + " MB are needed. Free some space and try again.");
    /* the take */
    var P = PRESETS[opts.fmt], id = "t" + Date.now().toString(36);
    meta = { id: id, status: "recording", mime: mime, ext: extOf(mime), w: P.w, h: P.h, fmt: opts.fmt, narration: opts.narration, t0: Date.now(), beat: Date.now(), name: "HAMZA-Pitch-" + stamp() + "-" + P.tag + "." + extOf(mime), dur: 0, bytes: 0, store: HZStore.kind };
    take = await HZStore.create(id, meta);
    /* the compositor canvas, primed with a real frame before the recorder starts */
    cv = document.createElement("canvas"); cv.width = P.w; cv.height = P.h; cx = cv.getContext("2d", { alpha: false });
    cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = smooth; cx.fillStyle = "#07111f"; cx.fillRect(0, 0, P.w, P.h);
    lastDraw = 0; stats = fresh(); taintAt = performance.now();
    if (cfg.hideCursors) cfg.hideCursors(!opts.hands);
    await new Promise(function (ok, no) { primeResolve = ok; setTimeout(function () { if (primeResolve) { primeResolve = null; no(E("The stage is not drawing. Keep this tab in front and try again.")); } }, 3000); });
    if (tainted()) throw E("A picture on the stage comes from another website and blocks recording. Replace it with a local file and try again.");
    if (tok !== runId) throw E("Cancelled.");
    /* recorder */
    HZMixer.start();
    var vs = cv.captureStream(reqFrame ? capRate : FPS);   /* every draw also asks for its frame: measured, the default automatic capture lost about half of them under stage load */ vtrack = vs.getVideoTracks()[0];
    var at = HZMixer.stream && HZMixer.stream.getAudioTracks()[0];
    if (!at) throw E("The audio mixer produced no track.");
    var ms2 = new MediaStream([vtrack, at]);
    var vbps = P.w * P.h > 2.5e6 ? 10e6 : 8e6;
    /* a keyframe every second: MP4 fragments close at keyframes, and without this Chrome emits the first data only after about 100 frames (7 to 12 s at stage frame rates), which a reload would lose */
    try { mr = new MediaRecorder(ms2, { mimeType: mime, videoBitsPerSecond: vbps, audioBitsPerSecond: 128000, videoKeyFrameIntervalDuration: 1000 }); }
    catch (e) { throw E("The recorder would not start in " + opts.fmt + " (" + (e && e.message || e) + ")."); }
    mr.ondataavailable = function (e) { if (e.data && e.data.size) { stats.bytes += e.data.size; if (!/[?&]recdiscard=1/.test(location.search)) take.append(e.data); } };   /* ?recdiscard=1 is a memory test switch: chunks are counted and dropped */
    mr.onerror = function (e) { failLive("The recorder stopped: " + ((e && e.error && e.error.message) || "error") + ". The take was kept."); };
    mr.onstop = onStopped;
    pendingErr = ""; tStart = performance.now(); tStopReq = 0; micMuteT = 0;
    mr.start(1000);
    hbT = setInterval(function () { if (take && state === "RECORDING") { meta.beat = Date.now(); meta.bytes = take.bytes; take.meta(meta); } }, 2000);
    tickT = setInterval(onTick, 250);
    storT = setInterval(onStorage, 5000); onStorage();
    go("RECORDING", "Recording " + opts.fmt + " as " + extOf(mime).toUpperCase());
  }
  function onTick() {
    if (state !== "RECORDING") return;
    if (take && take.error) return failLive("The disk write failed. The take was stopped and kept.");
    if (micState === "muted" && micMuteT && performance.now() - micMuteT > 2000) return failLive("The microphone has been silent-muted for 2 seconds. The take was stopped and kept.");
    var h = document.hidden; if (h && !hiddenAt) hiddenAt = performance.now(); else if (!h && hiddenAt) { stats.hiddenMs += performance.now() - hiddenAt; hiddenAt = 0; }
    emit("tick");
  }
  function onStorage() {
    HZStore.estimate().then(function (e) {
      storage.free = e.known ? e.free : null; storage.quota = e.known ? e.quota : null;
      if (state === "RECORDING" && e.known && e.free < STOP_FREE) failLive("Storage is nearly full (" + Math.round(e.free / 1048576) + " MB left). The take was stopped and kept.");
    });
  }
  function failLive(m) {   /* a live problem: stop, keep what exists, then show the error */
    if (state !== "RECORDING") return;
    pendingErr = pendingErr || m;
    stop();
  }
  function stop() {
    if (state !== "RECORDING" || !mr) return false;
    tStopReq = performance.now(); tStop = tStopReq;   /* the picture ends when stop is asked for; the recorder's stop event comes a few hundred ms later */
    go("FINALIZING", "Saving the take");
    try { if (mr.state !== "inactive") mr.stop(); else onStopped(); } catch (e) { onStopped(); }
    return true;
  }
  async function onStopped() {
    if (!tStopReq) tStopReq = performance.now();
    var durSec = Math.max(0, (tStopReq - tStart) / 1000), tk = take, m = meta, mm = (mr && mr.mimeType) || mime, id = m.id;
    try {
      await tk.flush().catch(function () {});
      var err = pendingErr || (tk.error ? "The disk write failed. The take may be incomplete." : "");
      m.status = "ready"; m.mime = mm; m.ext = extOf(mm); m.dur = durSec; m.bytes = tk.bytes; m.name = m.name.replace(/\.(mp4|webm)$/, "." + m.ext);
      await tk.meta(m); await tk.flush().catch(function () {});
      releaseAll();
      if (!m.bytes) { take = null; try { await HZStore.remove(id); } catch (e) {} go("ERROR", "The take came out empty. Nothing was saved. Try again."); return; }
      take = null; if (!err) micState = "off";
      last = await describe(id, m);
      emitTakes();
      if (err) go("ERROR", err + " (" + durSec.toFixed(1) + " s kept in the list below.)"); else go("READY", "Take saved: " + durSec.toFixed(1) + " s");
    } catch (e) { releaseAll(); take = null; go("ERROR", "Saving failed: " + (e && e.message || e)); }
  }

  /* ---------------- takes ---------------- */
  async function describe(id, m) {
    var f = await HZStore.finalBlob(id, m.mime, m.dur);
    if (urls[id]) URL.revokeObjectURL(urls[id].url);
    urls[id] = { url: URL.createObjectURL(f.blob), blob: f.blob };
    return { id: id, name: m.name, ext: m.ext, mime: m.mime, w: m.w, h: m.h, fmt: m.fmt, dur: m.dur, bytes: f.blob.size, url: urls[id].url, blob: f.blob, durationInHeader: f.patched || /mp4/.test(m.mime), status: m.status };
  }
  function emitTakes() { emit("takes"); }
  async function takes() {
    await HZStore.init();
    var l = await HZStore.list();
    return l.filter(function (x) { return x.meta; }).map(function (x) {
      var m = x.meta, live = m.status === "recording" && !(take && take.id === x.id);
      return { id: x.id, name: m.name, ext: m.ext, mime: m.mime, w: m.w, h: m.h, fmt: m.fmt, dur: m.dur || (live ? Math.max(0, (m.beat - m.t0) / 1000 - 0.5) : 0), bytes: x.bytes, recoverable: live, status: m.status, t0: m.t0 };
    }).filter(function (x) { return x.bytes > 0 || x.recoverable; }).sort(function (a, b) { return b.t0 - a.t0; });
  }
  async function open(id) {   /* a playable, downloadable take (recovers an interrupted one first) */
    await HZStore.init();
    var l = await HZStore.list(), x = l.filter(function (y) { return y.id === id; })[0];
    if (!x || !x.meta) throw E("That take is no longer stored.");
    var m = x.meta;
    if (m.status === "recording") { m.dur = Math.max(0, (m.beat - m.t0) / 1000 - 0.5); var sd = await HZStore.scanDuration(id, m.mime); if (sd) m.dur = sd; m.status = "recovered"; m.bytes = x.bytes; m.recovered = true; }
    var d = await describe(id, m); d.recovered = !!m.recovered; return d;
  }
  async function recover(id) {   /* write the recovered status back, so it stops being offered as interrupted */
    var d = await open(id);
    if (d.recovered) { try { var l = await HZStore.list(), x = l.filter(function (y) { return y.id === id; })[0]; var t = await HZStore.create(id, Object.assign({}, x.meta, { status: "recovered", dur: d.dur, bytes: d.bytes })); await t.flush(); } catch (e) {} }
    last = d; emitTakes(); return d;
  }
  async function removeTake(id) { if (urls[id]) { URL.revokeObjectURL(urls[id].url); delete urls[id]; } await HZStore.remove(id); if (last && last.id === id) last = null; emitTakes(); }
  function download(id) {
    return open(id).then(function (d) { var a = document.createElement("a"); a.href = d.url; a.download = d.name; document.body.appendChild(a); a.click(); a.remove(); return d; });
  }

  var R = {
    PRESETS: PRESETS,
    on: function (f) { listeners.push(f); },
    configure: function (c) { for (var k in c) cfg[k] = c[k]; },
    get state() { return state; }, get message() { return msg; },
    get options() { return { fmt: opts.fmt, narration: opts.narration, hands: opts.hands }; },
    setOptions: function (o) {
      if (state === "PREPARING" || state === "RECORDING" || state === "FINALIZING") return false;
      if (o.fmt && PRESETS[o.fmt]) opts.fmt = o.fmt; if (typeof o.narration === "boolean") opts.narration = o.narration; if (typeof o.hands === "boolean") opts.hands = o.hands;
      try { localStorage.setItem("hz-rec-opts", JSON.stringify(opts)); } catch (e) {}
      emit("options"); return true;
    },
    start: function () {
      if (state === "PREPARING" || state === "RECORDING" || state === "FINALIZING") return Promise.resolve(false);
      var tok = ++runId; go("PREPARING", "Getting ready");
      return prepare(tok).then(function () { return true; }, function (e) { failPrep(e); return false; });
    },
    stop: stop,
    dismiss: function () { if (state === "ERROR" || state === "READY") go("IDLE", ""); },
    frame: function (now) { if (opts.hands) compose(now); },   /* end of the render loop: stage + glove effects */
    mid: function (now) { if (!opts.hands) compose(now); },    /* between the stage render and the glove pass: stage only */
    info: function () {
      return { state: state, msg: msg, dur: state === "RECORDING" ? (performance.now() - tStart) / 1000 : (state === "FINALIZING" || state === "READY" ? Math.max(0, (tStop - tStart) / 1000) : 0), mic: micState, narration: opts.narration, hands: opts.hands, fmt: opts.fmt, mime: mime, ext: mime ? extOf(mime) : "", storage: storage, bytes: stats.bytes, pending: take ? take.pending : 0, hidden: document.hidden, last: last, size: PRESETS[opts.fmt] };
    },
    stats: function () { var s = stats; return { drawMeanMs: s.drawn ? +(s.drawMs / s.drawn).toFixed(2) : 0, drawMaxMs: +s.drawMax.toFixed(1), drawn: s.drawn, late: s.late, maxGapMs: Math.round(s.maxGap), meanGapMs: s.drawn ? +(s.sumGap / s.drawn).toFixed(1) : 0, bytes: s.bytes, hiddenMs: Math.round(s.hiddenMs), flashes: s.flashes }; },
    takes: takes, open: open, recover: recover, remove: removeTake, download: download,
    get last() { return last; },
    estimate: function () { return HZStore.estimate().then(function (e) { storage.free = e.known ? e.free : null; storage.quota = e.known ? e.quota : null; storage.kind = HZStore.kind; return storage; }); },
    _flash: function () { flash = 2; },
    _canvas: function () { return cv; }
  };
  window.HZRec = R;
})();
