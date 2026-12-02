/* Pitch Studio · Live Edit & Publish engine · DROP 1 · audio mixer (30 Nov 2026)
   One Web Audio graph that produces the single audio track of a take.

     mic ----------\
     presentation video ---> per-source trim (gain, mute) -> level meter -> duck (under the mic) -\
     agent voice ---------/                                                                       > sum -> compressor -> limiter -> MediaStreamAudioDestinationNode
     music ---------------/                                                                      /
     effects -------------/

   Rules this file keeps:
   - The microphone is connected to its meter and to the sum only. It is never connected to ctx.destination, so it can never reach the speakers.
   - The page's own audio (music drone, UI effects) lives in other AudioContexts. They are tapped by observing AudioNode.connect: whatever is connected to
     another context's destination is ALSO sent to a MediaStreamAudioDestinationNode of that context. Their path to the speakers is not changed.
   - On-stage videos are muted elements. While a take runs, each one that has played is routed into the video bus and unmuted; it reaches the speakers
     only if Monitor is on (default off, so the mic does not pick up the video twice). It is muted again when the take ends.
   - This file must load BEFORE the studio script (it observes HTMLVideoElement.play and AudioNode.connect from the start). */
(function () {
  "use strict";
  var AC0 = window.AudioContext || window.webkitAudioContext;
  if (!AC0) { window.HZMixer = null; return; }

  var NAMES = ["mic", "video", "voice", "music", "effects"];
  var LABEL = { mic: "Microphone", video: "Presentation video", voice: "Agent voice", music: "Music", effects: "Effects" };
  var DUCK = { mic: 1, video: 0.35, voice: 0.55, music: 0.22, effects: 0.6 };   /* gain a source falls to while the mic is speaking */
  var ctx = null, G = null, running = false, duckT = 0, micStream = null, micSrc = null, micHook = null;
  var tags = new WeakMap(), taps = [], tapOf = new WeakMap(), videos = [], subs = [], extra = [], monitorOn = false, dbMic = -120, speaking = false;
  var origConnect = AudioNode.prototype.connect;
  var DestCtor = window.AudioDestinationNode;

  /* ---- observe: page audio that is headed for a speaker output also goes to a tap ---- */
  AudioNode.prototype.connect = function (d) {
    var r = origConnect.apply(this, arguments);
    try { if (DestCtor && d instanceof DestCtor && d.context !== ctx) tapNode(this, d.context); } catch (e) { /* never break the page's own audio */ }
    return r;
  };
  function tapNode(node, c) {
    var t = tapOf.get(c);
    if (!t) {
      var md = c.createMediaStreamDestination(), g = c.createGain();
      origConnect.call(g, md);
      t = { c: c, md: md, mix: g, src: null };
      tapOf.set(c, t); taps.push(t);
      if (running) subscribeTap(t);
    }
    origConnect.call(node, t.mix);
  }
  function subscribeTap(t) {
    if (t.src) return;
    try {
      t.src = ctx.createMediaStreamSource(t.md.stream);
      origConnect.call(t.src, G.bus[tags.get(t.c) || "effects"].in);
    } catch (e) { t.src = null; }
  }

  /* ---- observe: every on-stage video that plays (not the camera, which has no audio and a MediaStream) ---- */
  var origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    try { if (this instanceof HTMLVideoElement && !this.srcObject && videos.indexOf(this) < 0) { videos.push(this); if (running) attachVideo(this); } } catch (e) { /* keep playing */ }
    return origPlay.apply(this, arguments);
  };

  function build() {
    if (G) return;
    var c = ctx;
    var md = c.createMediaStreamDestination();
    var sum = c.createGain(), comp = c.createDynamicsCompressor(), lim = c.createDynamicsCompressor(), out = c.createGain();
    comp.threshold.value = -20; comp.knee.value = 24; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.22;
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    /* last stage: a soft clip. Linear up to 0.89, then a smooth knee that can never pass 0.99, so the limiter's attack overshoot cannot clip the file */
    var clip = c.createWaveShaper(), cv = new Float32Array(4097), i;
    for (i = 0; i < cv.length; i++) { var x = (i / 2048) - 1, ax = Math.abs(x); cv[i] = ax <= 0.89 ? x : (x < 0 ? -1 : 1) * (0.89 + 0.10 * Math.tanh((ax - 0.89) / 0.10)); }
    clip.curve = cv; clip.oversample = "2x";
    sum.connect(comp); comp.connect(lim); lim.connect(clip); clip.connect(out); out.connect(md);
    var bus = {};
    NAMES.forEach(function (n) {
      var inn = c.createGain(), trim = c.createGain(), an = c.createAnalyser(), duck = c.createGain();
      an.fftSize = 1024; an.smoothingTimeConstant = 0;
      inn.connect(trim); trim.connect(an);
      if (n === "mic") { trim.connect(sum); }   /* the microphone goes to the sum and nowhere else */
      else { trim.connect(duck); duck.connect(sum); }
      bus[n] = { in: inn, trim: trim, an: an, duck: duck, gain: 1, mute: false, buf: new Float32Array(an.fftSize), rms: 0, peak: 0, db: -120 };
    });
    var mon = c.createGain(); mon.gain.value = 0; mon.connect(c.destination);   /* the ONLY node of this graph that reaches the speakers: video monitor */
    G = { md: md, sum: sum, comp: comp, lim: lim, out: out, bus: bus, mon: mon };
  }

  function attachVideo(el) {
    if (!G || el.__hzSrc === false) return;
    if (!el.__hzSrc) {
      try {
        var s = ctx.createMediaElementSource(el);
        s.connect(G.bus.video.in); s.connect(G.mon);
        el.__hzSrc = s;
      } catch (e) { el.__hzSrc = false; return; }   /* already routed by another context: left alone */
    }
    if (el.__hzWas === undefined) el.__hzWas = el.muted;
    el.muted = false;
    if (!el.paused && el.volume === 0) el.volume = 1;
  }
  function pruneVideos() {   /* the stage replaces its video elements (pause, drop src, load): forget those, so the list cannot grow */
    for (var i = videos.length - 1; i >= 0; i--) { var el = videos[i]; if (el.paused && (el.networkState === 0 || !el.currentSrc)) { if (el.__hzWas !== undefined) { el.muted = el.__hzWas; el.__hzWas = undefined; } videos.splice(i, 1); } }
  }
  function detachVideos() {
    videos.forEach(function (el) { if (el.__hzWas !== undefined) { el.muted = el.__hzWas; el.__hzWas = undefined; } });
  }

  function measure() {
    if (!G) return;
    NAMES.forEach(function (n) {
      var b = G.bus[n]; b.an.getFloatTimeDomainData(b.buf);
      var s = 0, p = 0, i, v;
      for (i = 0; i < b.buf.length; i++) { v = b.buf[i]; s += v * v; v = v < 0 ? -v : v; if (v > p) p = v; }
      b.rms = Math.sqrt(s / b.buf.length); b.peak = p;
      b.db = b.rms > 1e-6 ? 20 * Math.log10(b.rms) : -120;
    });
  }

  function tickDuck() {
    if (!G || !running) return;
    measure();
    var db = G.bus.mic.db; dbMic = db;
    /* hysteresis: speech starts above -42 dBFS and ends after falling under -50 dBFS */
    if (!speaking && db > -42) speaking = true; else if (speaking && db < -50) speaking = false;
    var t = ctx.currentTime;
    NAMES.forEach(function (n) {
      if (n === "mic") return;
      var want = speaking ? DUCK[n] : 1;
      G.bus[n].duck.gain.setTargetAtTime(want, t, speaking ? 0.06 : 0.45);   /* quick attack, slow release */
    });
  }

  var M = {
    names: NAMES, labels: LABEL,
    get ctx() { return ctx; },
    get ready() { return !!G; },
    get stream() { return G ? G.md.stream : null; },
    get speaking() { return speaking; },
    /* call inside a user gesture (the Record click) */
    ensure: function () {
      if (!ctx) { ctx = new AC0({ latencyHint: "interactive" }); }
      build();
      var p = ctx.state === "suspended" ? ctx.resume() : Promise.resolve();
      return p.then(function () { return ctx; });
    },
    tag: function (c, kind) { tags.set(c, kind); },
    start: function () {
      if (!G || running) return;
      running = true;
      taps.forEach(subscribeTap);
      videos.forEach(attachVideo);
      var n50 = 0;
      duckT = setInterval(function () { tickDuck(); if (++n50 % 40 === 0) pruneVideos(); if (running) { videos.forEach(function (el) { if (G && el.__hzSrc !== false && (el.__hzWas === undefined || el.muted)) attachVideo(el); }); } }, 50);
    },
    stop: function () {
      running = false; clearInterval(duckT);
      detachVideos();
      taps.forEach(function (t) { if (t.src) { try { t.src.disconnect(); } catch (e) {} t.src = null; } });
      extra.forEach(function (x) { try { x.disconnect(); } catch (e) {} }); extra = [];
      if (G) NAMES.forEach(function (n) { if (n !== "mic") G.bus[n].duck.gain.value = 1; });
      speaking = false;
    },
    /* the microphone: gain-metered and mixed, never monitored */
    setMic: function (stream) {
      M.clearMic();
      micStream = stream;
      micSrc = ctx.createMediaStreamSource(stream);
      micSrc.connect(G.bus.mic.in);   /* origConnect not needed: the target is not a destination */
    },
    clearMic: function () {
      if (micSrc) { try { micSrc.disconnect(); } catch (e) {} micSrc = null; }
      if (micStream) { micStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); micStream = null; }
    },
    get micStream() { return micStream; },
    /* voice / music / video from code: an <audio> or <video> element, or a MediaStream */
    addElement: function (name, el) {
      var s = ctx.createMediaElementSource(el); s.connect(G.bus[name].in); s.connect(G.mon); extra.push(s); if (name !== "video") { el.muted = false; } return s;
    },
    addStream: function (name, stream) { var s = ctx.createMediaStreamSource(stream); s.connect(G.bus[name].in); extra.push(s); return s; },
    set: function (name, o) {
      var b = G.bus[name]; if (!b) return;
      if (o.gain != null) b.gain = Math.max(0, Math.min(1.5, +o.gain));
      if (o.mute != null) b.mute = !!o.mute;
      b.trim.gain.setTargetAtTime(b.mute ? 0 : b.gain, ctx.currentTime, 0.015);
    },
    get: function (name) { var b = G && G.bus[name]; return b ? { gain: b.gain, mute: b.mute } : null; },
    monitorVideo: function (on) { monitorOn = !!on; if (G) G.mon.gain.setTargetAtTime(monitorOn ? 1 : 0, ctx.currentTime, 0.02); },
    get monitor() { return monitorOn; },
    levels: function () {
      if (!G) return null;
      if (!running) measure();
      var o = {}; NAMES.forEach(function (n) { var b = G.bus[n]; o[n] = { rms: b.rms, peak: b.peak, db: b.db, mute: b.mute, gain: b.gain }; });
      return o;
    },
    /* proof helpers for the tests and for the HUD */
    destinationFeeds: function () { return ["video monitor (gain " + (monitorOn ? 1 : 0) + ")"]; },
    graph: function () { return { compressor: { threshold: G.comp.threshold.value, ratio: G.comp.ratio.value }, softClipCeiling: 0.99, limiter: { threshold: G.lim.threshold.value, ratio: G.lim.ratio.value, knee: G.lim.knee.value }, taps: taps.length, videos: videos.length }; },
    videoCount: function () { return videos.length; },
    trimGains: function () { var o = {}; NAMES.forEach(function (n) { o[n] = G.bus[n].trim.gain.value; }); return o; },
    duckGains: function () { var o = {}; NAMES.forEach(function (n) { o[n] = G.bus[n].duck.gain.value; }); return o; },
    beep: function (name, hz, ms, level) {   /* a clean test tone straight into a bus; used by the sync test */
      var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + 0.001;
      o.frequency.value = hz || 1000; g.gain.value = level == null ? 0.5 : level; o.connect(g); g.connect(G.bus[name].in);
      o.start(t); o.stop(t + (ms || 100) / 1000); return t;
    }
  };
  window.HZMixer = M;
})();
