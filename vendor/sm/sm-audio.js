/* SM spatial audio + haptics wiring module v0.3 (Samna, 25 Nov 2026). Replaces v0.2 of this file.
   Drop-in for vendor/ (Banna and Wasla copy it; Samna cannot write there). Load AFTER sm-synth.js:
       <script src="vendor/sm-synth.js"></script><script src="vendor/sm-audio.js"></script>
   Web Audio API only (native HRTF PannerNode, the engine Howler and Three.PositionalAudio wrap). No external dependency.

   Sound source order, decided once per page:
     1. v0.2 WAV files at assets/audio/sm/v0.2/ (probe: files.json). Used when Mansy/Banna have deployed the rendered pack.
     2. Runtime render by sm-synth.js (same design, built in the browser). Used when no files are deployed, so wiring works TODAY.
     3. Legacy v0.1 files only if SM_CONFIG.pack = 'v0.1' or ?sm=v0.1 (rollback switch; the v0.1 pack was judged childish).
   Decoding and rendering use an OfflineAudioContext, so NOTHING plays, and no AudioContext is created, until the first user gesture.
   STATUS: PROPOSED. Not run, not heard, not on any device. Owners: Banna (engine), Wasla (triggers), Grandy (device audit). */
(function (g) {
  'use strict';
  var q = (g.location && /[?&]sm=([\w.]+)/.exec(g.location.search)) || null;
  var CFG = { base: 'assets/audio/sm/', files: false, haptics: false, pack: q ? q[1] : 'v0.2', auto: true, bedSeconds: 20, hapticScale: 1,
    selector: 'button,a[href],[role=button],[role=tab],[data-sm],.pill,.card,summary,input[type=range]' };
  var uc = g.SM_CONFIG || {}; Object.keys(uc).forEach(function (k) { CFG[k] = uc[k]; });
  try { var hs = parseFloat(g.localStorage.getItem('sm.haptic.scale')); if (hs > 0) CFG.hapticScale = hs; } catch (e) {}

  var F02 = {
    hover: 'ui/SM_ui_hover_air.wav', tap: 'ui/SM_ui_tap_thock.wav', pinch_lock: 'ui/SM_ui_pinch-lock_latch.wav', card_open: 'ui/SM_ui_card-open_swell.wav',
    card_close: 'ui/SM_ui_card-close_fall.wav', agent_dispatch: 'ui/SM_ui_agent-dispatch_launch.wav', mute: 'ui/SM_ui_mute_close.wav', unmute: 'ui/SM_ui_unmute_open.wav',
    error: 'ui/SM_ui_error_drop.wav', scene_switch: 'ui/SM_ui_scene-switch_transit.wav', node_approach: 'positional/SM_pos_node-approach_grain_mono.wav',
    node_focus: 'positional/SM_pos_node-focus_sub_mono.wav', proximity_tick: 'positional/SM_pos_proximity-tick_dry_mono.wav', orbit_sweep: 'positional/SM_pos_orbit-sweep_air_mono.wav',
    floor: 'beds/SM_bed_floor_brown_loop.wav', layer_core: 'beds/SM_bed_layer-core_rast_loop.wav', layer_workshop: 'beds/SM_bed_layer-workshop_hijaz_loop.wav', layer_stage: 'beds/SM_bed_layer-stage_bayati_loop.wav'
  };
  var F01 = { /* legacy rollback; no floor, one bed per world */
    hover: 'ui/SM_ui_hover_glass.wav', tap: 'ui/SM_ui_tap_tek.wav', pinch_lock: 'ui/SM_ui_pinch-lock_doum.wav', card_open: 'ui/SM_ui_card-open_oud.wav', card_close: 'ui/SM_ui_card-close_oud.wav',
    agent_dispatch: 'ui/SM_ui_agent-dispatch_hijaz.wav', mute: 'ui/SM_ui_mute_saba.wav', unmute: 'ui/SM_ui_unmute_rast.wav', error: 'ui/SM_ui_error_saba.wav', scene_switch: 'ui/SM_ui_scene-switch_ney.wav',
    node_approach: 'positional/SM_pos_node-approach_oud_mono.wav', node_focus: 'positional/SM_pos_node-focus_oud_mono.wav', proximity_tick: 'positional/SM_pos_proximity-tick_tek_mono.wav',
    orbit_sweep: 'positional/SM_pos_orbit-sweep_ney_mono.wav', layer_core: 'beds/SM_bed_core-sphere_rast_loop.wav', layer_workshop: 'beds/SM_bed_env-workshop_hijaz_loop.wav', layer_stage: 'beds/SM_bed_env-stage_bayati_loop.wav'
  };
  var LEGACY = CFG.pack === 'v0.1', FILES = LEGACY ? F01 : F02;
  var LAYER = { core: 'layer_core', sphere: 'layer_core', 'hamza-runtime': 'layer_core', 'pitch-studio': 'layer_core', unmade: 'layer_workshop', elgenerator: 'layer_workshop', 'campaign-os': 'layer_workshop', showclock: 'layer_workshop', eea: 'layer_stage', 'eea-awards-sphere': 'layer_stage', elbatron: 'layer_stage', 'elbatron-talent': 'layer_stage', 'dialogue-table': 'layer_stage' }; /* BN 29 Nov: live world ids added */
  var ALIAS = { touch_down: 'tap' }; /* touch_down plays the thock */
  var POSITIONAL = { node_approach: 1, node_focus: 1, proximity_tick: 1, orbit_sweep: 1 };

  /* haptics: android_vibrate column of SM-sound-v0.2/haptics.json (v0.2). Pattern t=0 is the audio's first transient. null = none. Keep in sync with that file. */
  var HAP = {
    touch_down: [5], release_confirm: [9], drag_texture: [3], hover: null,
    pinch_lock: [3, 22, 4, 16, 5, 40, 18], card_open: [3, 40, 4, 34, 5, 28, 6, 22, 7, 51, 12], card_close: [6, 40, 4, 50, 3, 37, 8],
    agent_dispatch: [3, 80, 4, 60, 4, 45, 5, 32, 5, 22, 6, 14, 6, 134, 28, 72, 6], mute: [6, 104, 10], unmute: [4, 136, 5], error: [28, 112, 22],
    scene_switch: [3, 200, 3, 160, 4, 125, 4, 95, 5, 70, 5, 50, 6, 35, 6, 25, 7, 97, 30, 100, 8], node_approach: null, node_focus: [20, 30, 4], proximity_tick: [3], orbit_sweep: null
  };
  HAP.tap = HAP.touch_down;
  var IOS_TICK = { touch_down: 1, tap: 1, pinch_lock: 1, agent_dispatch: 1, mute: 1, unmute: 1, error: 1, node_focus: 1 }; /* scene_switch excluded: its impact is 900 ms late */
  var GP = { /* dual-rumble, Chrome only; weak magnitude defaults to 0.3 where the table gives none (assumption) */
    pinch_lock: { d: 50, s: 0.5, w: 0.3, at: 90 }, agent_dispatch: { d: 90, s: 0.7, w: 0.3, at: 420 }, error: { d: 80, s: 0.8, w: 0.3, at: 0 },
    scene_switch: { d: 120, s: 0.6, w: 0.3, at: 900 }, node_focus: { d: 60, s: 0.5, w: 0.3, at: 0 }
  };

  var ctx, ownCtx = false, master, limiter, bedGain, armed = false, wantWorld = null, mode = null, probing = null;
  var buffers = {}, pend = {}, floorNode = null, layerNode = null, layerKey = null, lastOn = true, duckF = 1;
  var soundOn = function () { return g.soundOn !== false; };
  var reduced = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var coarse = !!(g.matchMedia && g.matchMedia('(pointer: coarse)').matches);
  var lastHap = 0, lastHover = 0, lastHoverEl = null, dn = null, prox = {}, errors = [];
  var isIOS = !g.navigator.vibrate && (/iPhone|iPad|iPod/.test(g.navigator.userAgent) || (g.navigator.platform === 'MacIntel' && g.navigator.maxTouchPoints > 1));
  var idleCb = g.requestIdleCallback ? function (f) { g.requestIdleCallback(f, { timeout: 800 }); } : function (f) { setTimeout(f, 40); };

  /* ---------- loading: files, else runtime render. Offline decoding = no AudioContext before a gesture. ---------- */
  var decoder; function dec() { return decoder || (decoder = new (g.OfflineAudioContext || g.webkitOfflineAudioContext)(1, 1, 48000)); }
  function probe() {
    if (probing) return probing;
    if (LEGACY) return (probing = Promise.resolve(mode = 'files'));
    if (!CFG.files) return (probing = Promise.resolve(mode = 'synth')); /* BN 29 Nov: no rendered pack deployed; render in the browser, no 404 probe */
    return (probing = fetch(CFG.base + 'v0.2/files.json', { cache: 'no-store' }).then(function (r) { mode = r.ok ? 'files' : 'synth'; }, function () { mode = 'synth'; }));
  }
  function fromFile(key) {
    var url = CFG.base + (LEGACY ? '' : 'v0.2/') + FILES[key];
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.arrayBuffer(); })
      .then(function (a) { return new Promise(function (ok, no) { dec().decodeAudioData(a, ok, no); }); });
  }
  function fromSynth(key) {
    if (!g.SM_SYNTH || !g.SM_SYNTH.spec[key]) return Promise.reject(new Error('no synth for ' + key + ' (sm-synth.js not loaded?)'));
    return g.SM_SYNTH.render(key, { sr: 48000, bedSeconds: CFG.bedSeconds, measure: false }).then(function (r) {
      var b = dec().createBuffer(1, r.samples.length, r.sr); b.getChannelData(0).set(r.samples); return b;
    });
  }
  function get(key) {
    if (buffers[key]) return Promise.resolve(buffers[key]);
    if (pend[key]) return pend[key];
    if (!FILES[key]) return Promise.reject(new Error('no such sound ' + key));
    return (pend[key] = probe().then(function () {
      return mode === 'files' ? fromFile(key).catch(function () { return LEGACY ? Promise.reject(new Error('missing ' + key)) : fromSynth(key); }) : fromSynth(key);
    }).then(function (b) { return (buffers[key] = b); }, function (e) { errors.push(key + ': ' + (e && e.message || e)); delete pend[key]; return null; }));
  }
  var PRIORITY = ['tap', 'hover', 'card_open', 'card_close', 'scene_switch', 'error', 'agent_dispatch', 'mute', 'unmute', 'pinch_lock', 'node_focus', 'proximity_tick', 'node_approach', 'orbit_sweep', 'floor', 'layer_core'];
  var prepared = false;
  function prepare() { /* sequential, idle-time: never blocks a frame; silent */
    if (prepared) return; prepared = true; var qd = PRIORITY.filter(function (k) { return FILES[k]; });
    (function next() { if (!qd.length) return; get(qd.shift()).then(function () { idleCb(next); }); })();
  }

  /* ---------- level: 40% default, saved in localStorage hz.audio.level (BN 29 Nov 2026). One master for the music bed and every sound effect. Mute and guardian switches act on top of it. ---------- */
  function level() { var v = 0.4; try { var x = parseFloat(g.localStorage.getItem('hz.audio.level')); if (x >= 0 && x <= 1) v = x; } catch (e) {} return v; }
  function setLevel(v) { v = Math.max(0, Math.min(1, +v || 0)); try { g.localStorage.setItem('hz.audio.level', String(v)); } catch (e) {} if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); try { g.dispatchEvent(new CustomEvent('hz:audio-level', { detail: { level: v } })); } catch (e) {} return v; }
  g.addEventListener('hz:audio-level', function (e) { var v = e && e.detail && e.detail.level; if (master && ctx && v >= 0 && v <= 1) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); });

  /* ---------- engine ---------- */
  function init(shared) {
    if (ctx) return; ownCtx = !shared; ctx = shared || new (g.AudioContext || g.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = level();
    limiter = ctx.createDynamicsCompressor(); /* safety net only: a fast compressor, NOT a true-peak limiter. Files already sit at or below -4.5 dBFS true peak. */
    limiter.threshold.value = -6; limiter.knee.value = 2; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.12;
    master.connect(limiter); limiter.connect(ctx.destination);
    bedGain = ctx.createGain(); bedGain.gain.value = bedLevel(); bedGain.connect(master);
  }
  function bedLevel() { return soundOn() ? (coarse ? 2.5 : 1) * duckF : 0; } /* +8 dB on phones: speakers lose about 10 dB of the bed */
  function applyMute() { /* HUD sound toggle: the only thing that silences the brown floor */
    var on = soundOn(); if (!bedGain || on === lastOn) return; lastOn = on; bedGain.gain.setTargetAtTime(bedLevel(), ctx.currentTime, 0.1);
  }
  function arm() { /* first user gesture only: no sound on page load */
    if (armed) return; armed = true; init(); if (ctx.state === 'suspended') ctx.resume(); prepare(); if (wantWorld) bed(wantWorld);
  }
  function loopStart(key, fade) {
    return get(key).then(function (b) {
      if (!b || !ctx) return null; var t = ctx.currentTime, s = ctx.createBufferSource(), gn = ctx.createGain();
      s.buffer = b; s.loop = true; gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(1, t + fade); s.connect(gn); gn.connect(bedGain); s.start(); return { s: s, g: gn };
    });
  }
  function fadeOut(n, sec) { if (!n) return; var t = ctx.currentTime; n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.linearRampToValueAtTime(0, t + sec); n.s.stop(t + sec + 0.1); }
  function bed(world) { /* brown floor never stops; only the thin world layer crossfades (1.2 s) */
    wantWorld = world; if (!armed) return; applyMute();
    if (FILES.floor && !floorNode && !bed._f) { bed._f = 1; loopStart('floor', 2).then(function (n) { floorNode = n; }); }
    var key = LAYER[world]; if (key === layerKey) return; layerKey = key; var old = layerNode; layerNode = null;
    if (old) fadeOut(old, 1.2); if (!key) return;
    loopStart(key, 1.2).then(function (n) { if (!n) return; if (layerKey !== key) { fadeOut(n, 0.1); return; } layerNode = n; });
  }
  function duck(on) { duckF = on ? 0.4 : 1; if (bedGain) bedGain.gain.setTargetAtTime(bedLevel(), ctx.currentTime, 0.1); } /* -8 dB while Hamza speaks */
  function stopBed() { fadeOut(floorNode, 0.5); fadeOut(layerNode, 0.5); floorNode = layerNode = null; layerKey = null; bed._f = 0; }

  /* ---------- haptics ---------- */
  function scaled(p) { var s = CFG.hapticScale; if (s === 1) return p; return typeof p === 'number' ? Math.round(p * s) : p.map(function (v, i) { return i % 2 === 0 ? Math.round(v * s) : v; }); }
  var sw; function iosTick() { /* UNVERIFIED trick (owner Banna): hidden <input switch> toggled inside a gesture gives one system tick on iOS 17.4+ */
    try { if (!sw) { sw = document.createElement('label'); sw.setAttribute('aria-hidden', 'true'); sw.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none'; var i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); sw.appendChild(i); document.body.appendChild(sw); } sw.click(); } catch (e) {}
  }
  function haptic(id) {
    if (reduced || !soundOn() || !CFG.haptics) return; /* BN 29 Nov: the stage's own bnHap (37-bn-haptics.js) owns vibration; off here so nothing fires twice */
    var p = HAP[id], gp = GP[id];
    if (gp && g.navigator.getGamepads) { try { Array.prototype.forEach.call(g.navigator.getGamepads(), function (pad) { if (pad && pad.vibrationActuator && pad.vibrationActuator.playEffect) pad.vibrationActuator.playEffect('dual-rumble', { startDelay: gp.at, duration: gp.d, strongMagnitude: gp.s, weakMagnitude: gp.w }); }); } catch (e) {} }
    if (p == null) return;
    var now = g.performance.now(); if (now - lastHap < 30) return; lastHap = now;
    if (g.navigator.vibrate) g.navigator.vibrate(scaled(p)); else if (isIOS && IOS_TICK[id]) iosTick();
  }

  /* ---------- triggers ---------- */
  /* opts: {pos:[x,y,z] for positional sounds, replay:true to skip}. Returns the AudioBufferSourceNode or undefined. */
  function trigger(id, opts) {
    opts = opts || {}; if (opts.replay || !armed) return; applyMute(); if (!soundOn()) return;
    var key = ALIAS[id] || id, hasSound = !!FILES[key];
    if (!hasSound && HAP[id] === undefined) return;
    if (id === 'hover') { var t = g.performance.now(); if (coarse || t - lastHover < 120) return; lastHover = t; }
    var src;
    if (hasSound) {
      var buf = buffers[key]; if (!buf) get(key); /* not decoded yet: this one is silent, the next is not */
      if (buf) {
        src = ctx.createBufferSource(); src.buffer = buf;
        if (POSITIONAL[key] && opts.pos) {
          var p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 6;
          if (p.positionX) { p.positionX.value = opts.pos[0]; p.positionY.value = opts.pos[1]; p.positionZ.value = opts.pos[2]; } else p.setPosition(opts.pos[0], opts.pos[1], opts.pos[2]);
          src.connect(p); p.connect(master);
        } else src.connect(master);
      }
    }
    if (id !== 'hover') haptic(id); /* pulse and attack in the same task */
    if (src) src.start();
    return src;
  }
  function listener(pos, fwd, up) { /* camera = head. Call every frame from the camera rig. */
    if (!ctx) return; var L = ctx.listener;
    if (L.positionX) { L.positionX.value = pos[0]; L.positionY.value = pos[1]; L.positionZ.value = pos[2]; L.forwardX.value = fwd[0]; L.forwardY.value = fwd[1]; L.forwardZ.value = fwd[2]; L.upX.value = up[0]; L.upY.value = up[1]; L.upZ.value = up[2]; }
    else { L.setPosition(pos[0], pos[1], pos[2]); L.setOrientation(fwd[0], fwd[1], fwd[2], up[0], up[1], up[2]); }
  }
  /* 360 sweep: the mono air pass travels on a circle around `center` (radius r, angle a0 to a1 in radians, 0 = straight ahead, -Z), over `dur` s. */
  function orbit(center, r, a0, a1, dur) {
    if (!armed || !soundOn() || !buffers.orbit_sweep || !ctx) { if (armed) get('orbit_sweep'); return; }
    dur = Math.max(0.5, Math.min(dur || 6, 24)); var s = ctx.createBufferSource(), p = ctx.createPanner(), t = ctx.currentTime, N = 64, xs = new Float32Array(N), zs = new Float32Array(N), i;
    s.buffer = buffers.orbit_sweep; s.playbackRate.value = Math.max(0.25, Math.min(4, buffers.orbit_sweep.duration / dur)); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 6;
    for (i = 0; i < N; i++) { var a = a0 + (a1 - a0) * i / (N - 1); xs[i] = center[0] + r * Math.sin(a); zs[i] = center[2] - r * Math.cos(a); }
    if (p.positionX) { p.positionY.value = center[1]; p.positionX.setValueCurveAtTime(xs, t, dur); p.positionZ.setValueCurveAtTime(zs, t, dur); } else p.setPosition(xs[0], center[1], zs[0]);
    s.connect(p); p.connect(master); s.start(t); s.stop(t + dur + 0.05);
    var step = Math.PI / 2, total = Math.abs(a1 - a0), k; /* four faint haptic marks, one per 90 degrees, never a continuous buzz */
    for (k = 1; k * step <= total + 1e-6; k++) (function (ms) { setTimeout(function () { if (!reduced && soundOn() && g.navigator.vibrate) g.navigator.vibrate(scaled(5)); }, ms); })(dur * 1000 * (k * step) / total);
    return s;
  }
  /* node proximity: call per frame while the camera or a hand is near node `key` at `dist` world units. node_approach once at 2 x refDistance, then a heartbeat of proximity ticks 400 ms (far) to 90 ms (near). */
  function proximity(key, dist, pos) {
    if (!armed) return; var st = prox[key] || (prox[key] = { near: false, last: 0 }), far = 12;
    if (dist >= far) { st.near = false; return; }
    if (!st.near) { st.near = true; trigger('node_approach', { pos: pos }); }
    var iv = 90 + 310 * Math.max(0, Math.min(1, dist / far)), t = g.performance.now(); if (t - st.last >= iv) { st.last = t; trigger('proximity_tick', { pos: pos }); }
  }
  function proximityEnd(key) { delete prox[key]; }

  /* ---------- auto touch + hover wiring (CFG.auto = false hands all of it to Wasla). Opt a node out with data-sm="off". ---------- */
  function interactive(t) { try { var e = t && t.closest && t.closest(CFG.selector); return e && e.getAttribute('data-sm') !== 'off' ? e : null; } catch (x) { return null; } }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { g.addEventListener(e, arm, { once: true, passive: true, capture: true }); });
  g.addEventListener('pointerdown', function (e) {
    if (!CFG.auto) return; var el = interactive(e.target);
    if (e.pointerType !== 'mouse') dn = { t: g.performance.now(), el: el, x: e.clientX, y: e.clientY, acc: 0, tot: 0, lt: 0 }; /* drag texture works on any touched surface, incl. the stage */
    if (el) trigger(el.getAttribute('data-sm-sound') || 'touch_down');
  }, { passive: true, capture: true });
  g.addEventListener('pointermove', function (e) {
    if (!CFG.auto || !dn) return; var d = Math.sqrt(Math.pow(e.clientX - dn.x, 2) + Math.pow(e.clientY - dn.y, 2)); dn.x = e.clientX; dn.y = e.clientY; dn.acc += d; dn.tot += d;
    if (dn.acc >= 24) { dn.acc %= 24; var t = g.performance.now(); if (t - dn.lt >= 45) { dn.lt = t; trigger('drag_texture'); } } /* one 3 ms grain per 24 px, at most one per 45 ms */
  }, { passive: true });
  function up_(e) { if (dn && dn.el && dn.tot < 24 && g.performance.now() - dn.t >= 120 && e.type === 'pointerup') trigger('release_confirm'); dn = null; }
  g.addEventListener('pointerup', up_, { passive: true }); g.addEventListener('pointercancel', up_, { passive: true });
  g.addEventListener('pointerover', function (e) {
    if (!CFG.auto || e.pointerType !== 'mouse') return; var el = interactive(e.target); if (el && el !== lastHoverEl) trigger('hover'); lastHoverEl = el;
  }, { passive: true });

  g.addEventListener('sm:trigger', function (e) { var d = e.detail || {}; trigger(d.id, d); });
  g.addEventListener('sm:bed', function (e) { bed((e.detail || {}).world); });
  g.addEventListener('sm:duck', function (e) { duck(!!(e.detail || {}).on); });
  g.addEventListener('sm:mute', applyMute);
  if (g.document) g.document.addEventListener('visibilitychange', function () { if (!ctx || !ownCtx) return; if (g.document.hidden) ctx.suspend(); else if (armed && soundOn()) ctx.resume(); });
  if (g.document) g.addEventListener('load', function () { setTimeout(function () { idleCb(prepare); }, 1500); }); /* silent pre-render/decode so the first tap is not late */

  function status() { return { pack: CFG.pack, mode: mode, armed: armed, ctx: ctx ? ctx.state : 'none', ownCtx: ownCtx, ready: Object.keys(buffers), pending: Object.keys(pend).filter(function (k) { return !buffers[k]; }), errors: errors.slice(), world: wantWorld, layer: layerKey, coarse: coarse, reducedMotion: reduced, vibrate: !!g.navigator.vibrate, iosTick: isIOS, hapticScale: CFG.hapticScale, synthLoaded: !!g.SM_SYNTH }; }
  function setHapticScale(v) { CFG.hapticScale = v > 0 ? v : 1; try { g.localStorage.setItem('sm.haptic.scale', String(CFG.hapticScale)); } catch (e) {} }
  g.SM = { init: init, arm: arm, trigger: trigger, bed: bed, duck: duck, stopBed: stopBed, listener: listener, orbit: orbit, proximity: proximity, proximityEnd: proximityEnd, status: status, setHapticScale: setHapticScale, level: level, setLevel: setLevel, files: FILES, config: CFG, haptics: HAP };
})(window);
