/* hand-fx.js: ONE small event module for the cinematic-glove effects (DRAW and PULL). 28 Nov 2026.
   Emits: draw-start, draw-end, grab, pull, snap, release, clear-start, clear-progress, clear-all.

   WHY A SEPARATE MODULE: gesture-sm.js is still shadow-only (it logs sm_* events and drives nothing unless ?gestsm=1), so there is no authoritative
   event source to subscribe to yet. This file is NOT a fifth detector. It adds no landmark maths for pinch or grasp: it reads the pinch ratio the page
   already measures for the existing tracks (tr.dpinch = thumb tip to index tip over palm length) and applies the SAME thresholds (PI_ON .22, PI_OFF .34),
   plus a 3-frame confirm, so the glove effects agree with the grab code. The only pose it measures itself is the crossed-finger clear, which nothing else has.
   PHASE 2: when gesture-sm.js becomes authoritative, delete step()'s pinch block and feed these same events from its pinch/release/drag events instead.

   No per-frame allocation: events go into one reused array, hand state is preallocated, step() takes plain objects the host reuses.
   Units: px on screen. Speed gate in palm lengths per second (the host's tr.size is the wrist-to-middle-knuckle distance; "hand width" is that unit). */
(function (root) {
  "use strict";
  var C = {
    PI_ON: 0.22, PI_OFF: 0.34,   /* same hysteresis as the page's grab code */
    CONFIRM: 3,                  /* frames the pinch must hold before anything starts */
    SPEED_GATE: 1.2,             /* palm lengths per second: pinches while the fingertip is faster than this are ignored */
    CROSS_MS: 1000,              /* crossed index over middle: hold this long to clear all strokes */
    SNAP_AT: 2.5,                /* stretch at which a pull snaps */
    REST_MIN: 0.8                /* rest length is never less than this many palm lengths */
  };
  function create(cfg) {
    var k, o = {}; for (k in C) o[k] = C[k]; if (cfg) for (k in cfg) o[k] = cfg[k];
    var H = [mk(), mk()], EV = [], nEv = 0, pool = [];
    for (var i = 0; i < 24; i++) pool.push({ type: "", hand: 0, t: 0, x: 0, y: 0, el: null, stretch: 0, speed: 0, ratio: 0 });
    function mk() { return { vis: false, pin: false, cnt: 0, mode: "", el: null, rest: 1, stretch: 0, speed: 0, px: 0, py: 0, hasPrev: false, tPrev: 0, crossAt: 0, crossed: false, gate: false, ratio: 1, snapped: false }; }
    function emit(type, id, t, x, y, el, stretch, speed, ratio) {
      var e = nEv < pool.length ? pool[nEv] : null; if (!e) return; nEv++;
      e.type = type; e.hand = id; e.t = t; e.x = x; e.y = y; e.el = el; e.stretch = stretch; e.speed = speed; e.ratio = ratio; EV[nEv - 1] = e;
    }
    /* f: [{id, vis, ratio, px, py (pinch midpoint), tx, ty (index tip), palmX, palmY, size, crossed, claimed}] ; env: {hit(px,py) -> element or null, anchor(el) -> sets env.ax, env.ay}
       claimed: the page's own grab code already holds something with this hand (so the pinch is not "in empty space" and is not ours to pull). Returns EV with .length = event count. */
    function step(f, t, env) {
      nEv = 0; EV.length = 0;
      for (var n = 0; n < 2; n++) {
        var h = H[n], fr = null; for (var q = 0; q < f.length; q++) if (f[q].id === n) fr = f[q];
        if (!fr || !fr.vis) {
          if (h.vis) { h.vis = false; endAll(h, n, t, "tracking_lost"); h.hasPrev = false; h.cnt = 0; h.crossAt = 0; h.crossed = false; }
          continue;
        }
        h.vis = true; h.ratio = fr.ratio;
        /* fingertip speed in palm lengths per second (index tip) */
        var sp = 0; if (h.hasPrev && t > h.tPrev) { var dx = fr.tx - h.px, dy = fr.ty - h.py; sp = Math.sqrt(dx * dx + dy * dy) / Math.max(8, fr.size) / ((t - h.tPrev) / 1000); }
        h.px = fr.tx; h.py = fr.ty; h.tPrev = t; h.hasPrev = true;
        h.speed = h.speed * 0.5 + sp * 0.5; h.gate = h.speed > o.SPEED_GATE;
        /* pinch with hysteresis and a 3-frame confirm */
        var want = h.pin ? (fr.ratio < o.PI_OFF) : (fr.ratio < o.PI_ON);
        if (!h.pin) {
          if (want && !h.gate && !fr.crossed) { if (++h.cnt >= o.CONFIRM) { h.pin = true; h.cnt = 0; startPinch(h, n, t, fr, env); } } else h.cnt = 0;
        } else if (!want) { h.pin = false; h.cnt = 0; endAll(h, n, t, "released"); }
        if (h.pin) {
          if (h.mode === "pull") {
            env.anchor(h.el); var ddx = fr.palmX - env.ax, ddy = fr.palmY - env.ay, st = Math.sqrt(ddx * ddx + ddy * ddy) / h.rest; h.stretch = st;
            if (st >= o.SNAP_AT) { emit("snap", n, t, env.ax, env.ay, h.el, st, h.speed, fr.ratio); h.mode = "snapped"; }
            else emit("pull", n, t, fr.px, fr.py, h.el, st, h.speed, fr.ratio);
          } else if (h.mode === "draw") emit("draw-move", n, t, fr.px, fr.py, null, 0, h.speed, fr.ratio);
        }
        /* crossed index over middle, held: clear everything */
        if (fr.crossed && !h.pin) {
          if (!h.crossAt) { h.crossAt = t; emit("clear-start", n, t, fr.palmX, fr.palmY, null, 0, 0, 0); }
          var prog = (t - h.crossAt) / o.CROSS_MS;
          if (prog >= 1) { emit("clear-all", n, t, fr.palmX, fr.palmY, null, 1, 0, 0); h.crossAt = 0; h.crossed = true; }
          else emit("clear-progress", n, t, fr.palmX, fr.palmY, null, prog, 0, 0);
        } else if (!fr.crossed) { if (h.crossAt) emit("clear-progress", n, t, fr.palmX, fr.palmY, null, -1, 0, 0); h.crossAt = 0; h.crossed = false; }
      }
      return EV;
    }
    function startPinch(h, n, t, fr, env) {
      var el = fr.claimed ? null : env.hit(fr.px, fr.py);
      if (el) {
        env.anchor(el); var dx = fr.palmX - env.ax, dy = fr.palmY - env.ay;
        h.mode = "pull"; h.el = el; h.rest = Math.max(Math.sqrt(dx * dx + dy * dy), o.REST_MIN * Math.max(8, fr.size)); h.stretch = 1;
        emit("grab", n, t, fr.px, fr.py, el, 1, h.speed, fr.ratio);
      } else if (!fr.claimed) { h.mode = "draw"; h.el = null; emit("draw-start", n, t, fr.px, fr.py, null, 0, h.speed, fr.ratio); }
      else h.mode = "";
    }
    function endAll(h, n, t, why) {
      if (h.mode === "draw") emit("draw-end", n, t, h.px, h.py, null, 0, h.speed, h.ratio);
      else if (h.mode === "pull" || h.mode === "snapped") emit("release", n, t, h.px, h.py, h.el, h.stretch, h.speed, h.ratio);
      h.mode = ""; h.el = null; h.stretch = 0;
    }
    function state(n) { return H[n]; }
    return { step: step, state: state, C: o, EV: EV };
  }
  root.HandFX = { create: create, C: C };
})(typeof window !== "undefined" ? window : globalThis);
