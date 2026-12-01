/* hands.js - Hamza hand control.
   1. classify(landmarks): turns MediaPipe's 21 hand points into a gesture name. Pure, testable in Node.
   2. startTracker(): opens the webcam and runs MediaPipe's hand model on this computer. Video never leaves the Mac.
   3. Gloves: holographic shader gloves drawn over the hands on a transparent canvas. */
(function (root) {
  "use strict";
  var TIP = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 }, PIP = { index: 6, middle: 10, ring: 14, pinky: 18 };
  function d(a, b) { var dx = a.x - b.x, dy = a.y - b.y, dz = (a.z || 0) - (b.z || 0); return Math.sqrt(dx * dx + dy * dy + dz * dz); }

  // Image coordinates: x 0..1 left to right of the camera image, y 0..1 top to bottom.
  function classify(lm) {
    if (!lm || lm.length < 21) return { name: "none" };
    var size = d(lm[0], lm[9]) || 1e-6;
    var ext = {};
    ["index", "middle", "ring", "pinky"].forEach(function (f) { ext[f] = d(lm[TIP[f]], lm[0]) > d(lm[PIP[f]], lm[0]) * 1.12; });
    var thumbOut = d(lm[4], lm[5]) / size > 0.55 && d(lm[4], lm[17]) / size > 0.9;
    var pinchRatio = d(lm[4], lm[8]) / size;
    var palm = { x: (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5, y: (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5 };
    var cursor = { x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 };
    var n = (ext.index ? 1 : 0) + (ext.middle ? 1 : 0) + (ext.ring ? 1 : 0) + (ext.pinky ? 1 : 0);
    var name = "other";
    var indexOut = d(lm[8], lm[0]) > d(lm[5], lm[0]) * 1.05;
    if (pinchRatio < 0.32 && indexOut) name = "pinch";
    else if (n === 4) name = "open";
    else if (ext.index && n === 1) { name = "point"; cursor = { x: lm[8].x, y: lm[8].y }; }
    else if (n === 0 && thumbOut && lm[4].y < lm[5].y - size * 0.35) name = "thumbs_up";
    else if (n === 0 && thumbOut && lm[4].y > lm[0].y + size * 0.15) name = "thumbs_down";
    else if (n === 0) name = "fist";
    if (name === "open") cursor = palm;
    return { name: name, pinch: pinchRatio, size: size, cursor: cursor, palm: palm };
  }

  // Smooths noisy labels: a gesture only counts once it has been seen steadily for `ms` milliseconds (and 2 readings),
  // so it behaves the same at 10 or 60 frames a second.
  function Stabilizer(ms) { this.ms = ms == null ? 90 : ms; this.cand = "none"; this.since = 0; this.count = 0; this.stable = "none"; }
  Stabilizer.prototype.push = function (name, now) {
    now = now == null ? Date.now() : now;
    if (name === this.cand) this.count++; else { this.cand = name; this.since = now; this.count = 1; }
    if (this.count >= 2 && now - this.since >= this.ms) this.stable = this.cand;
    return this.stable;
  };

  var api = { classify: classify, Stabilizer: Stabilizer };

  if (typeof window === "undefined") { if (typeof module !== "undefined") module.exports = api; return; }

  /* ---------------- tracker ---------------- */
  var MODEL_REMOTE = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
  /* 25 Nov 2026 (camera over the online door: "TypeError: Failed to fetch", "stopped at: wasm"): the door sent about 75 KB/s, so the two big files took
     2-3 minutes and a dropped connection killed the start. The engine and the model now come first from public servers that hold byte-identical copies
     (checked by sha256 on 25 Nov: jsDelivr's npm @mediapipe/tasks-vision at the version in vendor/mediapipe/README.txt, and Google's model address),
     in under a second; this Mac is the fallback. A download that drops is tried once more before the start fails. */
  var MP_VERSION = "0.10.21", MP_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MP_VERSION + "/wasm/";
  api.startTracker = function (opts) {
    opts = opts || {};
    var video = document.createElement("video"); video.playsInline = true; video.muted = true; video.autoplay = true;
    // v1.25 iPad Safari only plays a camera stream inline when these are real attributes
    video.setAttribute("playsinline", ""); video.setAttribute("webkit-playsinline", ""); video.setAttribute("muted", ""); video.setAttribute("autoplay", "");
    // and it must be in the page: a 1px, invisible node keeps iPad Safari delivering frames to the hand model
    video.id = "hamza-gesture-video"; video.setAttribute("aria-hidden", "true");
    video.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0.001;pointer-events:none;z-index:-1";
    try { (document.body || document.documentElement).appendChild(video); } catch (e) {}
    var state = { running: true, video: video, hands: [], error: null, status: "starting", step: "camera", progressAt: Date.now() };
    // 25 Nov 2026 (iPad: "The camera or hand model did not start" with no clue why): every step is named, reports progress, and a failure says which step failed.
    function say(s, step) { state.status = s; if (step) state.step = step; state.progressAt = Date.now(); if (opts.onStatus) opts.onStatus(s); }
    function msg(e) { return (e && e.name && e.name !== "Error" ? e.name + ": " : "") + String(e && e.message || e); }
    function fail(step, e) { var er = new Error(step + " failed: " + msg(e)); er.step = step; return er; }
    function within(p, ms, what) { return new Promise(function (res, rej) { var t = setTimeout(function () { rej(new Error("no answer after " + Math.round(ms / 1000) + " s (" + what + ")")); }, ms); p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); }); }); }
    // Download a file with progress and a stall timer (no bytes for 25 s = fail with the numbers), kept in the Cache API so the next start needs no download.
    function hostOf(url) { try { return /^https?:/.test(url) && url.indexOf(location.host) < 0 ? new URL(url).host : "this site"; } catch (e) { return "this site"; } }
    // urls: the sources in order (public copy first, then this Mac). A saved copy under any of them is used first. Each source is tried once;
    // the sources that failed with a dropped or stalled connection (not an HTTP error such as 404) are tried once more. The error names every try.
    async function getBytes(urls, label, step, size0) {
      urls = [].concat(urls);
      var cc = null; try { if (window.caches) cc = await caches.open("hamza-hands-v1"); } catch (e) {}
      for (var ui = 0; ui < urls.length; ui++) { try { if (cc) { var hit = await cc.match(urls[ui]); if (hit) { var hb = new Uint8Array(await hit.arrayBuffer()); if (hb.length > 1000) { say(label + " (saved copy)", step); return hb; } } } } catch (e) {} }
      var tries = [], again = [];
      for (var ti = 0; ti < urls.length; ti++) {
        if (ti > 0) say(label + " (second source)", step);
        try { var b = await getOne(urls[ti], label, step, size0, cc); state.source = state.source || {}; state.source[step] = hostOf(urls[ti]); return b; }
        catch (e) { if (!state.running) throw e; tries.push(hostOf(urls[ti]) + ": " + msg(e)); if (!e.http) again.push(urls[ti]); }
      }
      for (var ri = 0; ri < again.length; ri++) {
        say(label + " (trying again)", step);
        try { var b2 = await getOne(again[ri], label, step, size0, cc); state.source = state.source || {}; state.source[step] = hostOf(again[ri]) + " (second try)"; return b2; }
        catch (e) { if (!state.running) throw e; tries.push(hostOf(again[ri]) + " again: " + msg(e)); }
      }
      throw new Error(tries.join("; "));
    }
    async function getOne(url, label, step, size0, cc) {
      var ac = new AbortController(), stall = null, got = 0, total = size0;
      function arm() { clearTimeout(stall); stall = setTimeout(function () { ac.abort(); }, 25000); }
      arm();
      try {
        var resp = await fetch(url, { signal: ac.signal }); if (!resp.ok) { var he = new Error("HTTP " + resp.status + " from " + hostOf(url)); he.http = resp.status; throw he; }
        total = +resp.headers.get("X-Raw-Length") || +resp.headers.get("Content-Length") || size0;
        var chunks = [], tm = 0;
        if (resp.body && resp.body.getReader) { var rd = resp.body.getReader();
          for (;;) { var c = await rd.read(); if (c.done) break; chunks.push(c.value); got += c.value.length; arm(); if (Date.now() - tm > 400) { tm = Date.now(); say(label + " " + (got / 1048576).toFixed(1) + " of " + (Math.max(total, got) / 1048576).toFixed(1) + " MB", step); } if (!state.running) throw new Error("stopped"); }
          var out = new Uint8Array(got), o = 0; chunks.forEach(function (k) { out.set(k, o); o += k.length; }); got = out.length; clearTimeout(stall);
          try { if (cc && got > 1000) await cc.put(url, new Response(out, { headers: { "Content-Type": "application/octet-stream" } })); } catch (e) {}
          return out;
        }
        var ab = new Uint8Array(await resp.arrayBuffer()); clearTimeout(stall); return ab;
      } catch (e) { clearTimeout(stall); if (e && e.name === "AbortError") throw new Error("the download stalled at " + (got / 1048576).toFixed(1) + " of " + (total / 1048576).toFixed(1) + " MB (no data for 25 s)"); throw e; }
    }
    var IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1);
    (async function () {
      try {
        // STEP 1 camera: getUserMedia, called inside the tap
        say("Step 1 of 5: asking for the camera", "camera (getUserMedia)");
        var stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: false }); } catch (e) { throw fail("camera (getUserMedia)", e); }
        state.stream = stream;
        // STEP 2 video: play() may be refused on iOS, so it is not fatal; what matters is that frames arrive (videoWidth > 0) before the first detect
        say("Step 2 of 5: starting the camera picture", "video (play, first frame)");
        video.srcObject = stream; try { await video.play(); } catch (pe) { state.playError = msg(pe); }
        var vt0 = Date.now(); while (state.running && !(video.videoWidth > 0 && video.readyState >= 2) && Date.now() - vt0 < 10000) { await new Promise(function (r) { setTimeout(r, 100); }); if (video.paused) { try { await video.play(); } catch (e2) {} } }
        if (!state.running) return;
        if (!(video.videoWidth > 0)) throw fail("video (no frames from the camera)", new Error("the camera is on but sent no picture" + (state.playError ? "; play() said " + state.playError : "")));
        // STEP 3 wasm: the hand engine (about 9.5 MB). Before this change the engine was fetched silently inside "model init", so on a slow link (the funnel) a plain
        // download looked like a hang. It is now fetched here, with MB progress, a stall timer, and a copy kept in the browser's cache for the next start.
        say("Step 3 of 5: loading the hand engine", "wasm (hand engine)");
        var vision, files;
        try {
          vision = await within(import("./vendor/mediapipe/vision_bundle.mjs"), 40000, "vision_bundle.mjs");
          files = await within(vision.FilesetResolver.forVisionTasks("./vendor/mediapipe/wasm"), 40000, "wasm files");
          var pub = function (p) { return [MP_CDN + String(p).split("/").pop(), p]; };   // the same file name on the public server, then this Mac
          var ldr = await getBytes(pub(files.wasmLoaderPath), "Step 3 of 5: loading the hand engine", "wasm (hand engine)", 204284);
          var wsm = await getBytes(pub(files.wasmBinaryPath), "Step 3 of 5: downloading the hand engine", "wasm (hand engine)", 9574032);
          files = { wasmLoaderPath: URL.createObjectURL(new Blob([ldr], { type: "text/javascript" })), wasmBinaryPath: URL.createObjectURL(new Blob([wsm], { type: "application/wasm" })) };
        } catch (e) { throw fail("wasm (hand engine)", e); }
        // STEP 4 model: downloaded here, with progress, then handed to the engine as a buffer
        // The model (Google's MediaPipe hand_landmarker, float16 v1, Apache License 2.0). This Mac's copy in vendor/models/ (not in git, .gitignore *.task;
        // the brain sends it with a one-year cache header) is the fallback when the public address cannot be reached.
        // 25 Nov 2026: the public address first, then this Mac's copy (vendor/models, or vendor/mediapipe); a missing local copy is a quick 404 and is skipped.
        var modelUrls = [MODEL_REMOTE, "./vendor/models/hand_landmarker.task", "./vendor/mediapipe/hand_landmarker.task"];
        say("Step 4 of 5: downloading the hand model", "model download");
        var buf; try { buf = await getBytes(modelUrls, "Step 4 of 5: downloading the hand model", "model download", 7819105); } catch (e) { throw fail("model download", e); }
        // STEP 5 init. iPhone and iPad start on the CPU and fall back to the GPU; other devices the other way round. Each try has its own timeout and its own error in the report.
        var lmOpts = function (d) { return { baseOptions: { modelAssetBuffer: buf, delegate: d }, runningMode: "VIDEO", numHands: (opts && opts.numHands === 1 ? 1 : 2),
          minHandDetectionConfidence: 0.7, minHandPresenceConfidence: 0.7, minTrackingConfidence: 0.5 }; };
        var lm, order = IOS ? ["CPU", "GPU"] : ["GPU", "CPU"], errs = [];
        for (var di = 0; di < order.length && !lm; di++) {
          say("Step 5 of 5: starting the hand model (" + order[di] + ")", "model init (" + order[di] + ")");
          try { lm = await within(vision.HandLandmarker.createFromOptions(files, lmOpts(order[di])), order[di] === "CPU" ? 40000 : 25000, order[di] + " delegate"); state.delegate = order[di]; }
          catch (e) { errs.push(order[di] + ": " + msg(e)); }
        }
        if (!lm) throw fail("model init", new Error(errs.join(" | ")));
        // 29 Nov 2026 (iPad camera fix): keep the model so Stop can free it; a start that was cancelled while the model loaded frees it at once
        state.lm = lm; if (!state.running) { try { lm.close(); } catch (ce) {} state.lm = null; return; }
        say("Hands on: show your hand to the camera", "ready");
        /* v1.19 fixes from the 16 Nov screen recording:
           1) the model sometimes detects the same physical hand twice, so a phantom
              second glove appeared: overlapping detections are merged (keep the
              higher-score one);
           2) jitter: a One Euro filter smooths every landmark, with history reset
              when a hand appears or jumps. */
        var slots = [null, null]; // per-glove filter state {wx,wy,f:[63 filters]}
        function euro(f, x, t) {
          if (f.t == null) { f.t = t; f.x = x; f.dx = 0; return x; }
          var dt = Math.max(1e-3, (t - f.t) / 1000); f.t = t;
          var dx = (x - f.x) / dt, aD = 1 / (1 + 1 / (2 * Math.PI * 1.0 * dt));
          f.dx = f.dx + aD * (dx - f.dx);
          var cut = 1.0 + 0.007 * Math.abs(f.dx) * 60, a = 1 / (1 + 1 / (2 * Math.PI * cut * dt));
          f.x = f.x + a * (x - f.x); return f.x;
        }
        function freshSlot() { var f = []; for (var i = 0; i < 63; i++) f.push({ t: null, x: 0, dx: 0 }); return { f: f, wx: 0, wy: 0 }; }
        function span(L) { var x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (var i = 0; i < L.length; i++) { var q = L[i]; if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y; } return Math.hypot(x1 - x0, y1 - y0); }
        var last = -1;
        (function loop() {
          if (!state.running) return;
          if (video.currentTime !== last && video.readyState >= 2) {
            last = video.currentTime;
            var tNow = performance.now(), r;
            try { r = lm.detectForVideo(video, tNow); state.detectErrors = 0; }
            catch (de) { state.detectErrors = (state.detectErrors || 0) + 1; if (state.detectErrors >= 3 || !state.firstDetect) { state.error = "first detect failed: " + msg(de); state.step = "first detect"; state.running = false; say("Hands off: " + state.error, "first detect"); return; } requestAnimationFrame(loop); return; }
            state.firstDetect = true;
            var dets = (r.landmarks || []).map(function (L, i) {
              var hh = r.handedness && r.handedness[i] && r.handedness[i][0];
              return { landmarks: L, world: r.worldLandmarks && r.worldLandmarks[i], handed: hh ? hh.categoryName : "Hand", score: hh ? (hh.score || 0) : 0 };
            });
            if (dets.length === 2) { // phantom twin: two detections of one hand
              var w0 = dets[0].landmarks[0], w1 = dets[1].landmarks[0];
              var overlap = Math.hypot(w0.x - w1.x, w0.y - w1.y) < 0.6 * Math.max(span(dets[0].landmarks), span(dets[1].landmarks));
              if (overlap) dets.splice(dets[0].score >= dets[1].score ? 1 : 0, 1);
            }
            // stable slot assignment by wrist distance, then One Euro smoothing
            var used = [false, false], out = [null, null];
            dets.forEach(function (d) {
              var w = d.landmarks[0], best = -1, bd = 9;
              for (var si = 0; si < 2; si++) { if (used[si] || !slots[si]) continue; var dd = Math.hypot(w.x - slots[si].wx, w.y - slots[si].wy); if (dd < bd) { bd = dd; best = si; } }
              if (best < 0 || bd > 0.35) { best = used[0] ? 1 : 0; if (used[best]) best = used[0] ? (used[1] ? 0 : 1) : 0; slots[best] = freshSlot(); }
              used[best] = true; out[best] = d;
              var sl = slots[best]; sl.wx = w.x; sl.wy = w.y;
              d.landmarks = d.landmarks.map(function (q, qi) {
                return { x: euro(sl.f[qi * 3], q.x, tNow), y: euro(sl.f[qi * 3 + 1], q.y, tNow), z: euro(sl.f[qi * 3 + 2], q.z || 0, tNow) };
              });
            });
            for (var si2 = 0; si2 < 2; si2++) if (!used[si2]) slots[si2] = null;
            state.hands = out.filter(Boolean).map(function (d) { d.g = classify(d.landmarks); return d; });
            if (opts.onHands) opts.onHands(state.hands, video);
          }
          requestAnimationFrame(loop);
        })();
      } catch (e) { if (!state.running && /stopped$/.test(String(e && e.message))) return; state.error = String(e && e.message || e); state.running = false; try { if (state.stream) state.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e3) {} say("Hands off: " + state.error, e && e.step); }
    })();
    state.stop = function () { state.running = false; if (state.stream) state.stream.getTracks().forEach(function (t) { t.stop(); }); state.hands = []; try { if (state.lm) { state.lm.close(); state.lm = null; } } catch (ce) {} try { video.srcObject = null; video.remove(); } catch (e) {} say("Hands off"); };
    return state;
  };

  /* ---------------- gloves ---------------- */
  var BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
  api.makeGloves = function (canvas, THREE) {
    // 29 Nov 2026 (iPad camera fix): on iPhone and iPad this second full-screen view is drawn without antialias at pixel ratio 1, to leave memory for the main 3D view and the hand model
    var GIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1);
    var r = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: !GIOS });
    r.setPixelRatio(GIOS ? 1 : Math.min(devicePixelRatio, 1.75)); r.setSize(innerWidth, innerHeight); r.setClearColor(0x000000, 0);
    var scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, innerWidth, 0, innerHeight, -1000, 1000);
    var mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color(0x5ee1ff) }, uB: { value: new THREE.Color(0xffb454) }, uPinch: { value: 0 } },
      vertexShader: "attribute float aT;varying float vT;varying vec3 vN;void main(){vT=aT;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "uniform float uTime,uPinch;uniform vec3 uA,uB;varying float vT;varying vec3 vN;void main(){float fr=pow(1.-abs(vN.z),1.6);" +
        "float scan=.75+.25*sin(gl_FragCoord.y*.9-uTime*9.);vec3 c=mix(uA,uB,clamp(vT+uPinch*.5,0.,1.));gl_FragColor=vec4(c*(.55+fr*1.6)*scan,.35+fr*.6);}" });
    function boneMesh() { var g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); var t = new Float32Array(g.attributes.position.count); g.setAttribute("aT", new THREE.BufferAttribute(t, 1)); return new THREE.Mesh(g, mat); }
    function jointMesh() { var g = new THREE.SphereGeometry(1, 14, 10); var t = new Float32Array(g.attributes.position.count); g.setAttribute("aT", new THREE.BufferAttribute(t, 1)); return new THREE.Mesh(g, mat); }
    var glowTex = (function () { var c = document.createElement("canvas"); c.width = c.height = 64; var x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.3, "rgba(255,255,255,.4)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    function glow(color) { return new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); }
    var gloves = [0, 1].map(function () {
      var grp = new THREE.Group(); scene.add(grp);
      var joints = [], bones = [], tips = [];
      for (var i = 0; i < 21; i++) { var j = jointMesh(); grp.add(j); joints.push(j); }
      BONES.forEach(function () { var b = boneMesh(); grp.add(b); bones.push(b); });
      [4, 8, 12, 16, 20].forEach(function (k) { var s = glow(k === 8 ? 0xffc27a : 0x5ee1ff); grp.add(s); tips.push({ k: k, s: s }); });
      var trailN = 18, trailPts = new Float32Array(trailN * 3), tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.BufferAttribute(trailPts, 3));
      var trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xffc27a, transparent: true, opacity: .7, blending: THREE.AdditiveBlending })); grp.add(trail);
      var ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); grp.add(ring);
      return { grp: grp, joints: joints, bones: bones, tips: tips, trail: trail, trailPts: trailPts, hist: [], ring: ring, ringT: 1, wasPinch: false };
    });
    var map = { s: 1, ox: 0, oy: 0 };
    function fit(vw, vh) { var s = Math.max(innerWidth / vw, innerHeight / vh); map = { s: s, ox: (innerWidth - vw * s) / 2, oy: (innerHeight - vh * s) / 2, vw: vw, vh: vh }; }
    function toScreen(p) { var vw = map.vw || 640, vh = map.vh || 480; return { x: (1 - p.x) * vw * map.s + map.ox, y: p.y * vh * map.s + map.oy, z: p.z || 0 }; }
    var up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
    var G = {
      toScreen: toScreen,
      resize: function () { r.setSize(innerWidth, innerHeight); cam.right = innerWidth; cam.bottom = innerHeight; cam.updateProjectionMatrix(); if (map.vw) fit(map.vw, map.vh); },
      draw: function (hands, video, t) {
        if (video && video.videoWidth && (map.vw !== video.videoWidth)) fit(video.videoWidth, video.videoHeight);
        mat.uniforms.uTime.value = t;
        gloves.forEach(function (gl, gi) {
          var h = hands[gi]; gl.grp.visible = !!h; if (!h) { gl.hist = []; return; }
          var P = h.landmarks.map(toScreen), scale = Math.max(10, h.g.size * map.s * (map.vh || 480) * 0.045);
          P.forEach(function (p, i) { var j = gl.joints[i], rr = (i % 4 === 0 && i ? .62 : .78) * scale * (1 - Math.max(-.6, Math.min(.6, p.z * 4)) * .5);
            j.position.set(p.x, p.y, 0); j.scale.setScalar(rr); j.geometry.attributes.aT.array.fill(i === 0 ? 0 : ((i - 1) % 4) / 3); j.geometry.attributes.aT.needsUpdate = true; });
          BONES.forEach(function (bn, bi) { var a = P[bn[0]], b = P[bn[1]], m = gl.bones[bi], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
            m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0); m.scale.set(scale * .5, len, scale * .5);
            tmp.set(dx / len, dy / len, 0); m.quaternion.setFromUnitVectors(up, tmp);
            var tv = bn[1] === 0 ? 0 : ((bn[1] - 1) % 4) / 3; m.geometry.attributes.aT.array.fill(tv); m.geometry.attributes.aT.needsUpdate = true; });
          var pinching = h.g.name === "pinch";
          gl.tips.forEach(function (tp) { var p = P[tp.k]; tp.s.position.set(p.x, p.y, 1); var big = (tp.k === 8 || tp.k === 4) && pinching ? 3.4 : 2.1; tp.s.scale.set(scale * big, scale * big, 1); });
          var tip = P[8]; gl.hist.unshift([tip.x, tip.y]); if (gl.hist.length > 18) gl.hist.pop();
          for (var k = 0; k < 18; k++) { var q = gl.hist[Math.min(k, gl.hist.length - 1)]; gl.trailPts[k * 3] = q[0]; gl.trailPts[k * 3 + 1] = q[1]; gl.trailPts[k * 3 + 2] = 0; }
          gl.trail.geometry.attributes.position.needsUpdate = true;
          if (pinching && !gl.wasPinch) { gl.ringT = 0; var c = toScreen(h.g.cursor); gl.ring.position.set(c.x, c.y, 2); }
          gl.wasPinch = pinching; gl.ringT = Math.min(1, gl.ringT + 1 / 30);
          gl.ring.scale.setScalar(scale * (1 + gl.ringT * 5)); gl.ring.material.opacity = (1 - gl.ringT) * .9;
          mat.uniforms.uPinch.value = pinching ? 1 : 0;
        });
        r.render(scene, cam);
      }
    };
    return G;
  };

  root.CerebroHands = api;
})(typeof window !== "undefined" ? window : globalThis);
