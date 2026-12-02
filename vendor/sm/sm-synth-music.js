/* SM procedural render engine v0.3 "Two Lanes" (Samna, 28 Nov 2026).
   Same API and same 18 trigger ids as sm-synth.js v0.2, so sm-audio.js works unchanged. Load THIS file instead of sm-synth.js.
   LANE 1, ACOUSTIC PIANO: additive piano model (inharmonic partials, two-stage decay, 3-string beating on the low partials, felt thump, hammer click).
   LANE 2, ANALOGUE SYNTH: detuned saws + square sub into a resonant 4-pole low-pass with filter envelope, glide, drift, vibrato.
   Rule of use: piano = touch and confirmation (hover, tap, card, mute). Synth = system and space (pinch, dispatch, error, scene, orbit, approach, workshop bed).
   Tuning: maqam centres kept. The piano plays only 12-TET-safe degrees (an acoustic piano has no quarter tones). Quarter tones live in the synth lane.
   Rights tier: Owned (fully synthesized, no samples, no web files). Sine, saw and square oscillators and filters only.
   STATUS: written, NOT RUN, NOT HEARD. A piano model built from sine partials is an approximation of an acoustic piano, not a sampled one.
   Every number is a design target until sm-render-music.html measures it and a person listens. */
(function (g) {
  'use strict';
  var SR = 48000, D3 = 146.83, C3 = 130.81, D2 = 73.42;
  var MAQAM = { rast: [0, 200, 350, 500, 700, 900, 1050], hijaz: [0, 100, 400, 500, 700, 800, 1000],
    bayati: [0, 150, 300, 500, 700, 800, 1000], saba: [0, 150, 300, 400, 700, 800, 1000] };
  function cents(m, deg, oct) { return MAQAM[m][deg % 7] + 1200 * (Math.floor(deg / 7) + (oct || 0)); }
  function note(tonic, m, deg, oct) { return tonic * Math.pow(2, cents(m, deg, oct) / 1200); } /* true quarter tones: synth lane */
  function pn(tonic, m, deg, oct) { var c = cents(m, deg, oct); return tonic * Math.pow(2, Math.round(c / 100) * 100 / 1200); } /* piano lane: nearest 12-TET key */
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var OC = function () { return g.OfflineAudioContext || g.webkitOfflineAudioContext; };
  function xfFor(d) { return d > 30 ? 3 : 1.8; }

  function mk(dur, o) {
    o = o || {}; var sr = o.sr || SR, n = Math.max(2, Math.ceil(dur * sr)), C = OC(), ctx = new C(1, n, sr);
    var S = { ctx: ctx, sr: sr, dur: dur, rnd: rng(o.seed || 2811) };
    S.tone = ctx.createGain();
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = o.hp || 90; hp.Q.value = 0.7071;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 16000; lp.Q.value = 0.7071;
    S.tone.connect(hp); hp.connect(lp); lp.connect(ctx.destination);
    S.bus = ctx.createGain(); S.bus.connect(S.tone);
    if (o.verb) {
      var cv = ctx.createConvolver(); cv.normalize = false; cv.buffer = ir(S, o.verb[1], o.verb[2] || 4200);
      var w = ctx.createGain(); w.gain.value = o.verb[0] * 3; /* unit-energy IR; design choice, not heard */
      S.bus.connect(cv); cv.connect(w); w.connect(S.tone);
    }
    return S;
  }
  function ir(S, d, lpf) { /* synthetic warm room, brighter than v0.2 so piano keeps its air; 20 ms pre-delay, unit energy */
    var sr = S.sr, pre = Math.round(0.02 * sr), n = pre + Math.ceil(d * sr), b = S.ctx.createBuffer(1, n, sr), x = b.getChannelData(0), r = S.rnd;
    var a1 = Math.exp(-2 * Math.PI * lpf / sr), a2 = Math.exp(-2 * Math.PI * 700 / sr), y1 = 0, y2 = 0, e = 0, i;
    for (i = 0; i < n - pre; i++) {
      var t = i / sr; y1 = (1 - a1) * (r() * 2 - 1) + a1 * y1; y2 = (1 - a2) * (r() * 2 - 1) + a2 * y2;
      var v = y1 * Math.exp(-t * 6.91 / d) + y2 * Math.exp(-t * 6.91 / (d * 1.5)) * 0.6; if (i < 0.012 * sr) v *= 0.2;
      x[pre + i] = v; e += v * v;
    }
    var k = 1 / Math.sqrt(e || 1); for (i = 0; i < n; i++) x[i] *= k; return b;
  }

  function curve(fn, n) { n = n || 128; var c = new Float32Array(n); for (var i = 0; i < n; i++) c[i] = fn(i / (n - 1)); return c; }
  function shape(gn, t0, d, fn) { gn.gain.value = 0; gn.gain.setValueCurveAtTime(curve(fn), t0, d); }
  function hann(x) { return 0.5 - 0.5 * Math.cos(2 * Math.PI * x); }
  function up(p) { return function (x) { return Math.pow(x, p); }; }
  function down(p) { return function (x) { return Math.pow(1 - x, p); }; }
  function mul(fn, L) { return function (x) { return fn(x) * L; }; }
  function one() { return 1; }
  function comp(S, fc, Q) { return Math.min(14, 1.7 * Math.sqrt((S.sr / 2) / (fc / Q))); }
  function nbuf(S, d) { var n = Math.ceil(d * S.sr) + 16, b = S.ctx.createBuffer(1, n, S.sr), x = b.getChannelData(0), r = S.rnd; for (var i = 0; i < n; i++) x[i] = r() * 2 - 1; return b; }
  function nsrc(S, t0, d) { var s = S.ctx.createBufferSource(); s.buffer = nbuf(S, d); s.start(t0); s.stop(t0 + d + 0.01); return s; }
  function bq(S, type, f, Q) { var q = S.ctx.createBiquadFilter(); q.type = type; q.frequency.value = f; q.Q.value = Q == null ? 0.7071 : Q; return q; }
  function gain(S, v) { var q = S.ctx.createGain(); q.gain.value = v; return q; }
  function cyc(f, L) { return Math.max(1, Math.round(f * L)) / L; }

  /* ---------- shared helpers ---------- */
  function band(S, t0, d, lo, hi, fn, level, dest) {
    var fc = Math.sqrt(lo * hi), Q = Math.max(0.5, fc / (hi - lo)), f = bq(S, 'bandpass', fc, Q), gn = S.ctx.createGain();
    nsrc(S, t0, d).connect(f); f.connect(gn); gn.connect(dest || S.bus); shape(gn, t0, d, mul(fn, level * comp(S, fc, Q)));
  }
  function sub(S, t0, f0, f1, d, decay, level, dest) { /* pitch-falling sine with 2nd and 3rd harmonics so a phone still hears it */
    var gn = S.ctx.createGain(); gn.connect(dest || S.bus);
    shape(gn, t0, d, function (x) { return level * Math.exp(-decay * d * x) * Math.min(1, x * d / 0.002) * Math.min(1, (1 - x) * d / 0.03); });
    [[1, 1], [2, 0.55], [3, 0.25]].forEach(function (h) {
      var o = S.ctx.createOscillator(), a = gain(S, h[1]); o.type = 'sine';
      o.frequency.setValueAtTime(f0 * h[0], t0); o.frequency.setTargetAtTime(f1 * h[0], t0, 1 / 14);
      o.connect(a); a.connect(gn); o.start(t0); o.stop(t0 + d + 0.01);
    });
  }
  function click(S, t0, d, lo, hi, level, dest) { band(S, t0, d, lo, hi, function (x) { return Math.exp(-5 * x) * Math.min(1, x * d / 0.0004); }, level, dest); }

  /* ---------- LANE 1: ACOUSTIC PIANO ---------- */
  /* f: Hz, d: seconds the note rings, vel 0..1 (brightness and hammer follow velocity), level: relative gain. */
  function piano(S, t0, f, d, vel, level, dest) {
    dest = dest || S.bus; vel = vel == null ? 0.7 : vel;
    var out = gain(S, 0.38 * level * (0.45 + 0.55 * vel)), B = 0.0004, nP = f > 900 ? 4 : f > 450 ? 6 : f > 200 ? 8 : 10, k;
    out.connect(dest);
    for (k = 1; k <= nP; k++) (function (k) {
      var fk = f * k * Math.sqrt(1 + B * k * k); if (fk > 11000) return;
      var a = Math.pow(k, -(1.5 - 0.7 * vel)), r = (0.9 + 0.55 * (k - 1)) * Math.pow(f / 261.6, 0.55);
      var strings = k <= 3 ? [-0.9, 0.9] : [0]; /* beating pair on the low partials, as on a multi-string key */
      strings.forEach(function (dt) {
        var o = S.ctx.createOscillator(), gn = S.ctx.createGain(); o.type = 'sine'; o.frequency.value = fk; o.detune.value = dt * (0.6 + 0.8 * S.rnd());
        o.connect(gn); gn.connect(out);
        shape(gn, t0, d, function (x) { var t = x * d; return (a / strings.length) * (0.65 * Math.exp(-r * t) + 0.35 * Math.exp(-r * 0.2 * t)) * Math.min(1, t / 0.0025) * Math.min(1, (d - t) / 0.04); });
        o.start(t0); o.stop(t0 + d + 0.01);
      });
    })(k);
    band(S, t0, 0.03, 1400, 4200, function (x) { return Math.exp(-6 * x); }, 0.05 * vel * level, dest); /* hammer */
    band(S, t0, 0.05, 90, 420, function (x) { return Math.exp(-5 * x); }, 0.07 * vel * level, dest); /* felt thump */
  }

  /* ---------- LANE 2: ANALOGUE SYNTH ---------- */
  /* o: a attack s, rel release s, s sustain 0..1, dec decay/s, cut0, cut1 Hz, tcut filter time constant s, arc (filter rises then falls over the note),
        q resonance, gl start-pitch ratio, glt glide s, vib cents, det cents, sq square-sub gain. */
  function analog(S, t0, f, d, o, level, dest) {
    o = o || {}; dest = dest || S.bus;
    var c = S.ctx, lp1 = bq(S, 'lowpass', o.cut0 || 1200, o.q == null ? 4 : o.q), lp2 = bq(S, 'lowpass', o.cut0 || 1200, 0.6), env = c.createGain(), mix = gain(S, 0.2 * level);
    var cut0 = o.cut0 || 1200, cut1 = o.cut1 || cut0;
    [lp1, lp2].forEach(function (p) {
      p.frequency.setValueAtTime(cut0, t0);
      if (o.arc) { p.frequency.linearRampToValueAtTime(cut1, t0 + d * 0.5); p.frequency.linearRampToValueAtTime(cut0, t0 + d); }
      else if (cut1 !== cut0) p.frequency.setTargetAtTime(cut1, t0, o.tcut || 0.08);
    });
    lp1.connect(lp2); lp2.connect(env); env.connect(mix); mix.connect(dest);
    var a = o.a || 0.004, rel = o.rel || 0.03, s = o.s || 0, dec = o.dec || 6;
    shape(env, t0, d, function (x) { var t = x * d; return Math.min(1, t / a) * (s + (1 - s) * Math.exp(-t * dec)) * Math.min(1, (d - t) / rel); });
    var det = (o.det == null ? 7 : o.det) * (0.8 + 0.4 * S.rnd());
    [['sawtooth', det, 1, 1], ['sawtooth', -det, 1, 1], ['square', 0, 0.5, o.sq == null ? 0.45 : o.sq]].forEach(function (v) {
      if (!v[3]) return;
      var os = c.createOscillator(), vg = gain(S, v[3]), fv = f * v[2]; os.type = v[0]; os.detune.value = v[1];
      if (o.gl) { os.frequency.setValueAtTime(fv * o.gl, t0); os.frequency.exponentialRampToValueAtTime(fv, t0 + (o.glt || 0.06)); } else os.frequency.value = fv;
      if (o.vib) { var l = c.createOscillator(), lg = gain(S, fv * (Math.pow(2, o.vib / 1200) - 1)); l.frequency.value = 5.1; l.connect(lg); lg.connect(os.frequency); l.start(t0); l.stop(t0 + d + 0.01); }
      os.connect(vg); vg.connect(lp1); os.start(t0); os.stop(t0 + d + 0.01);
    });
  }
  function padVoice(S, f, L, d, cut, depth, level, dest) { /* continuous, seam-safe pad voice: whole cycles per loop, filter LFO of exactly one cycle per loop */
    var c = S.ctx, lp = bq(S, 'lowpass', cut, 0.9), a = gain(S, 0.16 * level), lfo = c.createOscillator(), lg = gain(S, depth);
    lfo.frequency.value = 1 / L; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(0); lp.connect(a); a.connect(dest || S.bus);
    [-6, 6].forEach(function (dt) { var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = cyc(f * Math.pow(2, dt / 1200), L); o.connect(lp); o.start(0); });
  }

  /* ---------- the spec: one entry per file ---------- */
  var SPEC = {};
  function def(id, file, kind, peak, dur, o, trigger, notes, build) { SPEC[id] = { id: id, file: file, kind: kind, peak: peak, dur: dur, verb: o.verb || null, loop: !!o.loop, maqam: o.maqam || null, lane: o.lane || null, trigger: trigger, notes: notes, build: build }; }

  /* beds */
  def('floor', 'beds/SM_bed_floor_pad_synth_loop.wav', 'bed', -18, 40, { loop: true, lane: 'synth' }, 'ALL worlds, always on', 'Analogue pad drone on D and A (detuned saws, slow filter breath). Replaces the brown-noise floor.', function (S, d) {
    var L = d - xfFor(d);
    padVoice(S, D3, L, d, 650, 220, 1); padVoice(S, D3 * 1.5, L, d, 600, 200, 0.7); padVoice(S, D3 * 2, L, d, 900, 300, 0.45);
    var o = S.ctx.createOscillator(), a = gain(S, 0.22), lp = bq(S, 'lowpass', 300); o.type = 'sine'; o.frequency.value = cyc(D2, L); o.connect(lp); lp.connect(a); a.connect(S.bus); o.start(0);
  });
  def('layer_core', 'beds/SM_bed_layer-core_rast_piano_loop.wav', 'bed', -26, 40, { loop: true, maqam: 'rast', lane: 'piano', verb: [0.5, 3.0, 2800] }, 'Home / core sphere layer', 'Sparse slow Rast piano phrase on C, 12-TET-safe degrees only.', function (S, d) {
    var L = d - xfFor(d), seq = [[0, 0], [0.14, 4], [0.28, 1], [0.44, 7], [0.58, 4], [0.72, 3], [0.86, 1]];
    seq.forEach(function (p) { piano(S, p[0] * L, pn(C3, 'rast', p[1], 1), 3.2, 0.32, 1); });
  });
  def('layer_workshop', 'beds/SM_bed_layer-workshop_hijaz_synth_loop.wav', 'bed', -26, 40, { loop: true, maqam: 'hijaz', lane: 'synth', verb: [0.35, 2.0, 2400] }, 'UNMADE, El Generator layer', 'Muted analogue bass pulse in Hijaz, 16-step pattern that tiles the loop.', function (S, d) {
    var L = d - xfFor(d), bars = Math.max(2, Math.round(L / 5)), n = bars * 16, step = L / n;
    var P = [0, -1, -1, 0, -1, 4, -1, -1, 0, -1, 1, -1, -1, 0, -1, 2], i; /* -1 rest; degrees of Hijaz on D2 */
    for (i = 0; i < n; i++) {
      var dg = P[i % 16]; if (dg < 0) continue; var acc = (i % 16 === 0) ? 1 : 0.6;
      analog(S, i * step, note(D2 * 2, 'hijaz', dg), 0.26, { cut0: 1100, cut1: 160, tcut: 0.05, q: 6, dec: 9, det: 5, sq: 0.6 }, acc);
    }
  });
  def('layer_stage', 'beds/SM_bed_layer-stage_bayati_synth_piano_loop.wav', 'bed', -26, 40, { loop: true, maqam: 'bayati', lane: 'synth+piano', verb: [0.4, 2.6, 3000] }, 'EEA, Elbatron layer', 'Three slow analogue pad swells in Bayati, one true quarter-tone lead, sparse high piano.', function (S, d) {
    var len = Math.min(7, d * 0.2), L = d - xfFor(d);
    [0.08, 0.4, 0.68].forEach(function (p) {
      [0, 2, 4].forEach(function (dg) { analog(S, p * d, note(D3, 'bayati', dg), len, { a: len * 0.45, rel: len * 0.45, s: 1, cut0: 280, cut1: 1700, arc: true, q: 2, det: 8, sq: 0.2 }, 0.8); });
    });
    analog(S, 0.5 * d, note(D3 * 2, 'bayati', 1), 3, { a: 1.0, rel: 1.2, s: 1, cut0: 900, cut1: 1500, arc: true, q: 3, vib: 14, det: 4, sq: 0 }, 0.5); /* 150-cent step: the quarter tone */
    [[0.2, 5], [0.46, 4], [0.8, 3]].forEach(function (p) { piano(S, p[0] * L, pn(D3, 'bayati', p[1], 2), 2.6, 0.26, 0.9); });
  });

  /* positional (mono; the stage's HRTF panner places them) */
  def('orbit_sweep', 'positional/SM_pos_orbit-sweep_synth_mono.wav', 'positional', -9, 6, { lane: 'synth' }, 'Camera orbit / 360 sweep', 'Resonant analogue chord (D, A, D) opening and closing, with a broadband air edge so the panner can localise it.', function (S) {
    [D3, D3 * 1.5, D3 * 2].forEach(function (f) { analog(S, 0, f, 6, { a: 2.4, rel: 2.4, s: 1, cut0: 260, cut1: 4200, arc: true, q: 5, det: 9, sq: 0.15 }, 0.9); });
    band(S, 0, 6, 700, 7000, function (x) { return Math.pow(hann(x), 1.5); }, 0.22);
  });
  def('node_approach', 'positional/SM_pos_node-approach_synth_mono.wav', 'positional', -12, 0.62, { lane: 'synth' }, 'Camera or hand closing on a node', 'Quick rising Hijaz arpeggio on the analogue pluck, filter opening.', function (S) {
    [0, 2, 4, 7, 9].forEach(function (dg, i) { analog(S, i * 0.085, note(D3 * 2, 'hijaz', dg), 0.22, { cut0: 900 + i * 500, cut1: 2500 + i * 700, tcut: 0.04, q: 3, dec: 11, det: 6, sq: 0 }, 0.7 + 0.08 * i); });
  });
  def('node_focus', 'positional/SM_pos_node-focus_piano_synth_mono.wav', 'positional', -8, 2.6, { lane: 'piano+synth', verb: [0.35, 1.6] }, 'Node focused / selected', 'Low synth sub lock under an open piano chord D, A, D, F sharp.', function (S) {
    sub(S, 0, 140, 58, 0.8, 5, 0.8);
    [[D3, 0], [D3, 4], [D3, 7], [D3, 9]].forEach(function (p, i) { piano(S, 0.01 + i * 0.012, pn(p[0], 'hijaz', p[1], p[1] > 6 ? 0 : 0), 2.3, 0.8, 0.9); });
    analog(S, 0.0, D3 * 2, 0.5, { cut0: 3000, cut1: 500, tcut: 0.1, dec: 7, det: 6, sq: 0 }, 0.35);
  });
  def('proximity_tick', 'positional/SM_pos_proximity-tick_piano_mono.wav', 'positional', -16, 0.06, { lane: 'piano' }, 'Close-proximity directional tick', 'Dry hammer click on a tiny high piano partial. Localisable, barely tonal.', function (S) {
    click(S, 0, 0.006, 2400, 5200, 1); piano(S, 0, D3 * 8, 0.05, 0.4, 0.5);
  });

  /* UI */
  def('hover', 'ui/SM_ui_hover_piano.wav', 'ui', -22, 0.14, { lane: 'piano' }, 'Hover', 'One soft high piano note, pianissimo. Quietest sound.', function (S) { piano(S, 0, D3 * 4 * 1.5, 0.13, 0.22, 1); });
  def('tap', 'ui/SM_ui_tap_piano.wav', 'ui', -11, 0.85, { lane: 'piano', verb: [0.12, 0.5] }, 'Tap / touch down', 'Warm piano D4, mezzo. Fires on pointer-down.', function (S) { piano(S, 0, D3 * 2, 0.7, 0.62, 1); });
  def('pinch_lock', 'ui/SM_ui_pinch-lock_synth_piano.wav', 'ui', -8, 1.5, { lane: 'synth+piano', verb: [0.2, 0.8] }, 'Pinch lock / grab', 'Analogue glide up into a bass pluck on the latch at 90 ms, piano A3 on top.', function (S) {
    analog(S, 0, D3, 0.1, { a: 0.02, s: 1, rel: 0.02, cut0: 500, cut1: 3000, tcut: 0.05, q: 4, gl: 0.5, glt: 0.09, det: 6, sq: 0 }, 0.5);
    analog(S, 0.09, D2 * 2, 0.5, { cut0: 1400, cut1: 200, tcut: 0.06, q: 6, dec: 7, det: 5, sq: 0.7 }, 1);
    sub(S, 0.09, 120, 55, 0.4, 9, 0.7); piano(S, 0.09, pn(D3, 'rast', 4, 0), 1.2, 0.75, 0.8); click(S, 0.09, 0.004, 2500, 7000, 0.3);
  });
  def('card_open', 'ui/SM_ui_card-open_piano.wav', 'ui', -10, 1.65, { lane: 'piano+synth', verb: [0.25, 1.0] }, 'Card / panel opens', 'Rising piano D4, A4, D5 landing at 200 ms, soft synth thump under the last note.', function (S) {
    piano(S, 0, D3 * 2, 1.2, 0.5, 0.9); piano(S, 0.1, D3 * 3, 1.2, 0.58, 0.9); piano(S, 0.2, D3 * 4, 1.3, 0.68, 1); sub(S, 0.2, 160, 80, 0.25, 16, 0.4);
  });
  def('card_close', 'ui/SM_ui_card-close_piano.wav', 'ui', -13, 1.35, { lane: 'piano', verb: [0.2, 0.8, 3000] }, 'Card / panel closes', 'Falling piano D5, A4, D4. Softer than open.', function (S) {
    piano(S, 0, D3 * 4, 0.9, 0.42, 0.8); piano(S, 0.09, D3 * 3, 0.9, 0.38, 0.8); piano(S, 0.18, D3 * 2, 1.1, 0.34, 0.9);
  });
  def('agent_dispatch', 'ui/SM_ui_agent-dispatch_synth_piano.wav', 'ui', -6.5, 4.3, { lane: 'synth+piano', verb: [0.45, 2.2], maqam: 'hijaz' }, 'Agent dispatched / job sent', 'Analogue riser D2 to D3 with opening filter, sub boom and piano chord on the send at 420 ms, Hijaz piano run in the tail.', function (S) {
    analog(S, 0, D2, 0.42, { a: 0.1, s: 1, rel: 0.02, cut0: 300, cut1: 5000, tcut: 0.14, q: 6, gl: 1, det: 9, sq: 0.5 }, 0.8);
    analog(S, 0, D2 * 2, 0.42, { a: 0.1, s: 1, rel: 0.02, cut0: 400, cut1: 6000, tcut: 0.12, q: 5, det: 9, sq: 0 }, 0.5);
    sub(S, 0.42, 110, 38, 1.0, 4.5, 1);
    [[0, 0], [4, 0], [7, 0]].forEach(function (p, i) { piano(S, 0.42 + i * 0.01, pn(D3, 'hijaz', p[0], p[1]), 2.4, 0.95, 0.9); });
    [0, 1, 2, 4].forEach(function (dg, i) { piano(S, 0.62 + i * 0.13, pn(D3, 'hijaz', dg, 1), 1.8, 0.5 - i * 0.04, 0.55); });
    analog(S, 0.45, D3 * 2, 0.8, { cut0: 2800, cut1: 400, tcut: 0.2, dec: 4, det: 8, sq: 0 }, 0.25);
  });
  def('mute', 'ui/SM_ui_mute_piano.wav', 'ui', -11, 1.2, { lane: 'piano', verb: [0.15, 0.7, 2800] }, 'Mic muted', 'Two soft falling piano notes A4 to D4 and a small thud at 120 ms.', function (S) {
    piano(S, 0, D3 * 3, 0.7, 0.45, 0.9); piano(S, 0.07, D3 * 2, 0.9, 0.4, 0.9); sub(S, 0.12, 90, 60, 0.15, 22, 0.3);
  });
  def('unmute', 'ui/SM_ui_unmute_piano.wav', 'ui', -11, 1.15, { lane: 'piano', verb: [0.15, 0.7] }, 'Mic unmuted', 'Two soft rising piano notes D4 to A4 with a bright edge at 140 ms.', function (S) {
    piano(S, 0, D3 * 2, 0.7, 0.45, 0.9); piano(S, 0.07, D3 * 3, 1.0, 0.55, 1); click(S, 0.14, 0.004, 3000, 8000, 0.25);
  });
  def('error', 'ui/SM_ui_error_synth_piano.wav', 'ui', -5, 2.5, { lane: 'synth+piano', verb: [0.25, 1.4, 3200], maqam: 'saba' }, 'Refused / needs your decision', 'Two descending synth drops with a low piano minor second falling under them (D3 to C sharp 3). No buzz, no beep.', function (S) {
    sub(S, 0, 95, 42, 0.6, 6, 1); piano(S, 0, D3, 1.2, 1, 1);
    analog(S, 0, note(D3, 'saba', 3), 0.6, { cut0: 1500, cut1: 200, tcut: 0.08, q: 3, dec: 6, gl: 1, det: 7, sq: 0.6 }, 0.6);
    sub(S, 0.14, 80, 38, 0.6, 6, 0.9); piano(S, 0.14, D3 / Math.pow(2, 100 / 1200), 1.3, 1, 1);
    analog(S, 0.14, note(D3, 'saba', 3) / Math.pow(2, 50 / 1200), 0.7, { cut0: 1300, cut1: 180, tcut: 0.08, q: 3, dec: 6, det: 7, sq: 0.6 }, 0.55);
  });
  def('scene_switch', 'ui/SM_ui_scene-switch_synth_piano.wav', 'ui', -5, 6, { lane: 'synth+piano', verb: [0.5, 2.6], maqam: 'bayati' }, 'Environment / scene switch', 'Analogue rising swell, deep impact at 900 ms with a big piano chord, slow Bayati piano line and a quarter-tone synth lead in the tail. Loudest sound.', function (S) {
    analog(S, 0, D2, 0.9, { a: 0.5, s: 1, rel: 0.03, cut0: 200, cut1: 5000, tcut: 0.35, q: 6, gl: 1, det: 10, sq: 0.5 }, 0.8);
    analog(S, 0, D2 * 3, 0.9, { a: 0.5, s: 1, rel: 0.03, cut0: 300, cut1: 6000, tcut: 0.3, q: 5, gl: 0.5, glt: 0.85, det: 10, sq: 0 }, 0.5);
    sub(S, 0.9, 100, 36, 1.4, 3.5, 1);
    [[D3 / 2, 0], [D3, 4], [D3, 7], [D3, 9]].forEach(function (p, i) { piano(S, 0.9 + i * 0.012, p[0] * Math.pow(2, (p[1] === 0 ? 0 : p[1] === 4 ? 700 : p[1] === 7 ? 1200 : 1600) / 1200), 3.6, 1, 0.9); });
    [[3, 0], [4, 1], [3, 1], [0, 1]].forEach(function (p, i) { piano(S, 1.35 + i * 0.5, pn(D3, 'bayati', p[0], p[1] + 1), 2.2, 0.38 - i * 0.04, 0.7); });
    analog(S, 1.5, note(D3 * 2, 'bayati', 1), 2.6, { a: 0.6, rel: 1.2, s: 1, cut0: 1000, cut1: 2200, arc: true, q: 3, vib: 14, det: 4, sq: 0 }, 0.4); /* quarter tone, true cents */
  });

  /* ---------- post: identical to v0.2 ---------- */
  var HPF = { ui: 90, positional: 80, bed: 25 };
  function absMax(x) { var m = 0; for (var i = 0; i < x.length; i++) { var a = Math.abs(x[i]); if (a > m) m = a; } return m; }
  function truePeak(x) {
    var m = absMax(x), i, t, p0, p1, p2, p3, v;
    for (i = 1; i < x.length - 2; i++) {
      p0 = x[i - 1]; p1 = x[i]; p2 = x[i + 1]; p3 = x[i + 2];
      for (t = 0.25; t < 1; t += 0.25) { v = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t); if (Math.abs(v) > m) m = Math.abs(v); }
    }
    return m;
  }
  function db(v) { return 20 * Math.log10(v + 1e-12); }
  function loopify(x, sr, xf) {
    var n = Math.round(xf * sr), L = x.length - n, y = new Float32Array(L), i, a;
    for (i = 0; i < n; i++) { a = i / (n - 1) * Math.PI / 2; y[i] = x[x.length - n + i] * Math.cos(a) + x[i] * Math.sin(a); }
    for (i = n; i < L; i++) y[i] = x[i]; return y;
  }
  function finalize(raw, sp, sr) {
    var x = new Float32Array(raw), i, m = absMax(x); if (m < 1e-9) return x;
    var k = 1.15 / m, th = Math.tanh(1.15); for (i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / th;
    if (sp.loop) x = loopify(x, sr, xfFor(x.length / sr));
    else {
      var lim = absMax(x) * 0.001, last = x.length - 1; while (last > 0 && Math.abs(x[last]) < lim) last--;
      x = new Float32Array(x.subarray(0, Math.min(x.length, last + Math.round(0.05 * sr))));
      var fi = Math.min(24, x.length), fo = Math.min(Math.round(0.02 * sr), x.length);
      for (i = 0; i < fi; i++) x[i] *= i / fi; for (i = 0; i < fo; i++) x[x.length - 1 - i] *= i / fo;
    }
    var tp = truePeak(x), s = Math.pow(10, sp.peak / 20) / (tp || 1);
    for (i = 0; i < x.length; i++) x[i] *= s; return x;
  }
  function filt(x, sr, type, f, stages) {
    var C = OC(), c = new C(1, x.length, sr), b = c.createBuffer(1, x.length, sr); b.getChannelData(0).set(x);
    var s = c.createBufferSource(); s.buffer = b; var node = s;
    for (var k = 0; k < stages; k++) { var q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; q.Q.value = 0.7071; node.connect(q); node = q; }
    node.connect(c.destination); s.start(); return c.startRendering().then(function (r) { return r.getChannelData(0); });
  }
  function energy(x) { var e = 0; for (var i = 0; i < x.length; i++) e += x[i] * x[i]; return e; }
  function metricsSync(x) {
    var m = absMax(x), thr = m * Math.pow(10, -45 / 20), e = 0, c = 0, clip = 0, i;
    for (i = 0; i < x.length; i++) { var a = Math.abs(x[i]); if (a > thr) { e += a * a; c++; } if (a >= 0.999) clip++; }
    return { true_peak_db: +db(truePeak(x)).toFixed(2), sample_peak_db: +db(m).toFixed(2), active_rms_db: +(10 * Math.log10(e / (c || 1) + 1e-12)).toFixed(1), clipped_samples: clip };
  }
  function metricsAsync(x, sr, out) {
    var tot = energy(x) + 1e-12;
    return Promise.all([filt(x, sr, 'lowpass', 150, 2), filt(x, sr, 'highpass', 300, 1)]).then(function (r) {
      out.energy_under_150hz_pct = +(100 * energy(r[0]) / tot).toFixed(1); out.phone_300hz_loss_db = +(10 * Math.log10(energy(r[1]) / tot + 1e-12)).toFixed(1); return out;
    });
  }
  function render(id, o) {
    o = o || {}; var sp = SPEC[id]; if (!sp) return Promise.reject(new Error('unknown sound ' + id));
    var sr = o.sr || SR, dur = sp.kind === 'bed' ? (o.bedSeconds || 40) : sp.dur, S;
    try { S = mk(dur, { sr: sr, hp: HPF[sp.kind], verb: sp.verb, seed: 2811 + id.length * 7 }); sp.build(S, dur); } catch (e) { return Promise.reject(e); }
    return S.ctx.startRendering().then(function (buf) {
      var x = finalize(buf.getChannelData(0), sp, sr), r = { id: id, file: sp.file, kind: sp.kind, trigger: sp.trigger, notes: sp.notes, maqam: sp.maqam, lane: sp.lane, loop: sp.loop, sr: sr, samples: x, seconds: +(x.length / sr).toFixed(2), peak_target_db: sp.peak };
      if (o.measure === false) return r;
      r.metrics = metricsSync(x); return metricsAsync(x, sr, r.metrics).then(function () { return r; });
    });
  }
  function toWav(x, sr) {
    var n = x.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), i;
    function s(o, t) { for (var j = 0; j < t.length; j++) v.setUint8(o + j, t.charCodeAt(j)); }
    s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
    for (i = 0; i < n; i++) { var t = Math.max(-1, Math.min(1, x[i])); v.setInt16(44 + i * 2, t < 0 ? t * 32768 : t * 32767, true); }
    return b;
  }
  g.SM_SYNTH = { version: '0.3-two-lanes', SR: SR, spec: SPEC, ids: Object.keys(SPEC), render: render, toWav: toWav, truePeak: truePeak, loopify: loopify, xfFor: xfFor };
})(window);
