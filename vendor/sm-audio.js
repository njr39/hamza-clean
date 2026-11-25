/* SM spatial audio + haptics wiring module v0.2 (Samna, 25 Nov 2026).
   Drop-in for vendor/ (Banna/Wasla copy it; Samna cannot write there).
   Uses ONLY the Web Audio API (native HRTF PannerNode, same engine Howler/Three.PositionalAudio wrap). No external dependency.
   Files at vendor/sm-audio/ (same set in assets/audio/sm/) (runtime files of SM-spatial-pack-v0.1, no _preview).
   Status: PROPOSED, untested on device. Needs Banna to pass the shared AudioContext and Wasla to fire SM.trigger(). */
(function (g) {
  'use strict';
  var BASE = 'vendor/sm-audio/'; /* brain.mjs serves only /vendor/ and a fixed list, so the runtime copy lives here; assets/audio/sm/ holds the same files */
  /* v0.3 (Banna, 25 Nov 2026): installed at vendor/sm-audio.js. Gate = the stage's own sound switch; shares the stage AudioContext. */
  var EXT = '.bin'; /* brain.mjs has no .wav content type; .bin is served and decodeAudioData sniffs the real format. Drop this when .wav is allowed. */
  var FILES = {
    hover: 'ui/SM_ui_hover_glass.wav', tap: 'ui/SM_ui_tap_tek.wav', pinch_lock: 'ui/SM_ui_pinch-lock_doum.wav',
    card_open: 'ui/SM_ui_card-open_oud.wav', card_close: 'ui/SM_ui_card-close_oud.wav',
    agent_dispatch: 'ui/SM_ui_agent-dispatch_hijaz.wav', mute: 'ui/SM_ui_mute_saba.wav', unmute: 'ui/SM_ui_unmute_rast.wav',
    error: 'ui/SM_ui_error_saba.wav', scene_switch: 'ui/SM_ui_scene-switch_ney.wav',
    node_approach: 'positional/SM_pos_node-approach_oud_mono.wav', node_focus: 'positional/SM_pos_node-focus_oud_mono.wav',
    proximity_tick: 'positional/SM_pos_proximity-tick_tek_mono.wav', orbit_sweep: 'positional/SM_pos_orbit-sweep_ney_mono.wav'
  };
  var BEDS = {
    core: 'beds/SM_bed_core-sphere_rast_loop.wav',
    unmade: 'beds/SM_bed_env-workshop_hijaz_loop.wav', elgenerator: 'beds/SM_bed_env-workshop_hijaz_loop.wav',
    eea: 'beds/SM_bed_env-stage_bayati_loop.wav', elbatron: 'beds/SM_bed_env-stage_bayati_loop.wav'
  };
  /* from haptics.json (Android vibrate patterns; null = none). Keep in sync with that file. */
  var HAP = {
    hover: null, tap: 8, pinch_lock: 14, card_open: [6, 64, 10], card_close: [10, 50, 6],
    agent_dispatch: [8, 67, 8, 67, 8, 67, 8, 67, 22], mute: [14, 36, 8], unmute: [8, 36, 14],
    orb_amber: 8, tether_snap: 6, error: [20, 100, 20], scene_switch: [10, 24, 14], node_approach: null, node_focus: 18, proximity_tick: 4, orbit_sweep: null
  };
  var POSITIONAL = { node_approach: 1, node_focus: 1, proximity_tick: 1, orbit_sweep: 1 };
  var ctx, master, bedGain, buffers = {}, bedBuf = {}, bedSrc = null, bedName = null;
  var soundOn = function () {
    try { if (typeof g.__hzSoundOn === 'function') return !!g.__hzSoundOn(); return g.localStorage.getItem('cerebro.sound') !== 'off'; } catch (e) { return true; }
  };
  var reduced = g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = g.matchMedia && g.matchMedia('(pointer: coarse)').matches;
  var wantBed = 'core', lastHap = 0, lastHover = 0, armed = false;

  /* Wasla 25 Nov 2026: master volume + mute, live. Guardian (hard off) stays the stage's own sound switch via __hzSoundOn. */
  var vol = 0.9, muted = false, lastPlay = 0, lastId = '';
  try { var v0 = parseFloat(g.localStorage.getItem('cerebro.smvol')); if (v0 >= 0 && v0 <= 1) vol = v0; muted = g.localStorage.getItem('cerebro.smmute') === '1'; } catch (e) {}
  function level() { return muted ? 0 : vol; }
  function emit() { try { g.dispatchEvent(new CustomEvent('sm:state', { detail: state() })); } catch (e) {} }
  function state() { return { volume: vol, muted: muted, guardianOn: soundOn(), armed: armed, bed: bedName, last: lastId, lastAt: lastPlay }; }
  function applyLevel() { if (master && ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(level(), ctx.currentTime, 0.03); } }
  function setVolume(v) { vol = Math.max(0, Math.min(1, +v || 0)); try { g.localStorage.setItem('cerebro.smvol', String(vol)); } catch (e) {} applyLevel(); emit(); return vol; }
  function setMuted(m) { muted = !!m; try { g.localStorage.setItem('cerebro.smmute', muted ? '1' : '0'); } catch (e) {} applyLevel(); emit(); return muted; }
  function init(sharedCtx) {
    if (ctx) return;
    ctx = sharedCtx || g.__hzAC || new (g.AudioContext || g.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = level(); master.connect(ctx.destination);
    bedGain = ctx.createGain(); bedGain.gain.value = coarse ? 2.5 : 1; bedGain.connect(master); /* +8 dB on phone */
    Object.keys(FILES).forEach(function (k) { load(BASE + FILES[k] + EXT).then(function (b) { buffers[k] = b; }); });
  }
  function load(url) {
    return fetch(url).then(function (r) { return r.arrayBuffer(); })
      .then(function (a) { return new Promise(function (res, rej) { ctx.decodeAudioData(a, res, rej); }); })
      .catch(function () { return null; }); /* missing file = silent, engine fallback synth stays */
  }
  function ready(id) { return !!buffers[id] && armed && soundOn(); }
  function arm() { /* call on first user gesture only: no sound on page load */
    if (armed) return; if (!soundOn()) return; armed = true; init(); if (ctx.state === 'suspended') ctx.resume(); setTimeout(function () { bed(wantBed); }, 900);
  }

  /* Core orb state cues (Samna spec, own synth, no samples): cobalt = Rast-ish low calm pair, ice-cyan = thin glass shimmer, amber = warm Saba-flat swell.
     All three peak well under the tap sample so the orb never out-shouts a click. They go through the same master as every other cue. */
  var ORB = { orb_cobalt: 1, orb_ice: 1, orb_amber: 1 }, lastOrb = 0;
  var ORBDEF = {
    orb_cobalt: { f: [220, 330], g: 0.07, a: 0.04, d: 0.5, type: 'sine' },
    orb_ice:    { f: [2093, 3135, 4186], g: 0.022, a: 0.02, d: 0.42, type: 'sine' },
    orb_amber:  { f: [311, 466], g: 0.06, a: 0.12, d: 0.7, type: 'triangle' }
  };
  function orbCue(id) {
    var now = performance.now(); if (now - lastOrb < 350) return; lastOrb = now;
    var D = ORBDEF[id], t = ctx.currentTime, gn = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = id === 'orb_ice' ? 6500 : 1800;
    gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(D.g, t + D.a); gn.gain.exponentialRampToValueAtTime(0.0001, t + D.d);
    D.f.forEach(function (f, i) {
      var o = ctx.createOscillator(); o.type = D.type; o.frequency.value = f * (id === 'orb_amber' && i ? 1.0 : 1);
      if (id === 'orb_ice') o.frequency.linearRampToValueAtTime(f * 1.06, t + D.d); /* rising shimmer */
      if (id === 'orb_amber') { o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + D.a + 0.15); }
      o.connect(lp); o.start(t + i * 0.05); o.stop(t + D.d + 0.05);
    });
    lp.connect(gn); gn.connect(master);
    lastPlay = Date.now(); lastId = id; emit();
    if (id === 'orb_amber') haptic('orb_amber');
    return true;
  }
  /* haptic() sits below; orb_amber pulses once (spec), the others stay silent to the hand */
  function haptic(id) {
    var p = HAP[id]; if (p == null || reduced || !soundOn() || !navigator.vibrate) return;
    var now = performance.now(); if (now - lastHap < 30) return; lastHap = now;
    navigator.vibrate(p);
  }
  /* opts: {pos:[x,y,z], replay:true to skip} */
  function trigger(id, opts) {
    opts = opts || {};
    if (opts.replay || !soundOn()) return; if (!armed) return;
    if (ORB[id]) return orbCue(id);
    if (!FILES[id]) return;
    if (id === 'hover') { var t = performance.now(); if (coarse || t - lastHover < 120) return; lastHover = t; }
    var buf = buffers[id]; if (!buf) return;
    var src = ctx.createBufferSource(); src.buffer = buf; var out = src, fadeEnd = 0;
    if (id === 'orbit_sweep' || opts.fade) { /* long file: fade it out so a camera move never drags a 6 s breath */
      var fd = ctx.createGain(), T0 = ctx.currentTime, D = opts.dur || 1.4;
      fd.gain.setValueAtTime(0.0001, T0); fd.gain.linearRampToValueAtTime(1, T0 + 0.12); fd.gain.linearRampToValueAtTime(0.0001, T0 + D);
      src.connect(fd); out = fd; fadeEnd = T0 + D + 0.05;
    }
    if (POSITIONAL[id] && opts.pos) {
      var p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 6;
      if (p.positionX) { p.positionX.value = opts.pos[0]; p.positionY.value = opts.pos[1]; p.positionZ.value = opts.pos[2]; }
      else p.setPosition(opts.pos[0], opts.pos[1], opts.pos[2]);
      if (opts.pos2 && p.positionX) { /* moving source: glide start to end over dur, so the sweep travels around the head */
        var t1 = ctx.currentTime + (opts.dur || 1.4);
        p.positionX.linearRampToValueAtTime(opts.pos2[0], t1); p.positionY.linearRampToValueAtTime(opts.pos2[1], t1); p.positionZ.linearRampToValueAtTime(opts.pos2[2], t1);
      }
      out.connect(p); p.connect(master);
    } else out.connect(master);
    haptic(id); src.start(); if (fadeEnd) src.stop(fadeEnd); lastPlay = Date.now(); lastId = id; emit(); /* pulse and attack in the same task */
    return src;
  }
  /* camera = head. Call each frame from the camera rig (three.js camera.position / forward / up). */
  function listener(pos, fwd, up) {
    if (!ctx) return; var L = ctx.listener;
    if (L.positionX) {
      L.positionX.value = pos[0]; L.positionY.value = pos[1]; L.positionZ.value = pos[2];
      L.forwardX.value = fwd[0]; L.forwardY.value = fwd[1]; L.forwardZ.value = fwd[2];
      L.upX.value = up[0]; L.upY.value = up[1]; L.upZ.value = up[2];
    } else { L.setPosition(pos[0], pos[1], pos[2]); L.setOrientation(fwd[0], fwd[1], fwd[2], up[0], up[1], up[2]); }
  }
  function bed(world) { /* 1.2 s crossfade on world switch */
    if (!armed || !BEDS[world] || bedName === world) return; bedName = world;
    var go = function (b) {
      if (!b || bedName !== world) return; var t = ctx.currentTime;
      var s = ctx.createBufferSource(), gn = ctx.createGain(); s.buffer = b; s.loop = true;
      gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(1, t + 1.2); s.connect(gn); gn.connect(bedGain); s.start();
      if (bedSrc) { bedSrc.g.gain.cancelScheduledValues(t); bedSrc.g.gain.setValueAtTime(bedSrc.g.gain.value, t); bedSrc.g.gain.linearRampToValueAtTime(0, t + 1.2); bedSrc.s.stop(t + 1.3); }
      bedSrc = { s: s, g: gn };
    };
    if (bedBuf[world]) go(bedBuf[world]); else load(BASE + BEDS[world] + EXT).then(function (b) { bedBuf[world] = b; go(b); });
  }
  function sync() { if (!armed) return; if (!soundOn()) { if (bedSrc) stopBed(); } else { if (ctx.state === 'suspended') ctx.resume(); if (!bedSrc) bed(wantBed); } }
  function duck(on) { if (bedGain) bedGain.gain.linearRampToValueAtTime((coarse ? 2.5 : 1) * (on ? 0.4 : 1), ctx.currentTime + 0.3); } /* -8 dB while Hamza speaks */
  function stopBed() { if (bedSrc) { try { bedSrc.s.stop(); } catch (e) {} bedSrc = null; bedName = null; } }

  /* auto-arm on first gesture; Wasla can also dispatch CustomEvent('sm:trigger',{detail:{id,pos,replay}}) */
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { g.addEventListener(e, arm, { passive: true }); /* arm() is idempotent and refuses while the sound switch is off */ });
  g.addEventListener('sm:trigger', function (e) { var d = e.detail || {}; trigger(d.id, d); });
  g.addEventListener('sm:bed', function (e) { wantBed = (e.detail || {}).world || 'core'; bed(wantBed); });
  g.SM = { cues: function () { return Object.keys(FILES).concat(Object.keys(ORB)); }, state: state, setVolume: setVolume, setMuted: setMuted, ready: ready, sync: sync, init: init, arm: arm, trigger: trigger, bed: bed, duck: duck, stopBed: stopBed, listener: listener, files: FILES, beds: BEDS };
})(window);
