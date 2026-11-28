/* HAMZA V3 gesture state machine (Fix 03). Pure logic, no DOM, no Three.js: loaded by the page (window.__hzGestureSM) and by the Node tests (globalThis.__hzGestureSM).

   ONE deterministic machine per hand plus one pair machine, driven by the stable hand identities from Fix 02 (hand-id.js). It turns 21 landmarks into:
     point, hover, pinch, hold, drag, release, grasp (grab), flick/throw, swipe, push, fist, claw->fist summon, two-hand scale and rotate, clap/reset.
   (The finger snap keeps its own detector, window.__hzSnap; this machine only refuses to start a competing action while a snap is being recognised.)

   Rules, all enforced here and covered by tests/gesture-sm.test.mjs:
     - Hysteresis: a pose is entered at one threshold and left at a looser one, after N consecutive frames. A pose never flickers on one noisy frame.
     - ONE primary action per hand at a time. While a hand owns an object (pinch, drag, grasp) it cannot fire swipe, push, clap or summon.
     - Explicit ownership: an object has at most one owner (a hand) or two (the pair, for scale/rotate). claim() fails for a second hand. Release always happens, with a reason.
     - Tracking loss cancels everything deterministically ("tracking_lost"): ownership released, no flick, no throw, no action. After the hand returns there is a recovery cooldown with no actions.
     - Cooldowns per gesture type, so a held pose cannot repeat an action.
     - A throw needs a real release speed; a slow release is a plain release.
   Everything is a model validated on synthetic landmark sequences. Real-camera behaviour is NOT claimed. */
(function (root) {
  "use strict";
  var CFG = {
    pinchOn: 0.30, pinchOff: 0.46, frames: 2,              /* thumb-index distance / palm length; consecutive frames to confirm a pose */
    curlOn: 0.95, curlOff: 1.2,                            /* mean fingertip-to-wrist distance / palm length: below curlOn = curled, above curlOff = extended */
    holdMs: 350, dragPx: 0.35,                             /* a pinch becomes HOLD after holdMs without moving, DRAG after moving dragPx palm lengths */
    throwSpeed: 2.2, throwWindow: 120,                     /* palm lengths per second at release, measured over the last throwWindow ms */
    swipeSpeed: 3.0, swipeMs: 260, pushGrow: 0.28, pushMs: 300,
    clawMs: 600, clapDist: 0.9, clapClose: 2.5,
    recovery: 250, cool: { swipe: 600, push: 800, clap: 1200, summon: 1500, throw: 300 },
    scaleMin: 0.2
  };
  function d2(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  /* features from 21 landmarks (any consistent 2D space) */
  function features(lm) {
    var P = Math.max(1e-6, d2(lm[0], lm[9])), tips = [8, 12, 16, 20], curl = 0, i;
    for (i = 0; i < 4; i++) curl += d2(lm[tips[i]], lm[0]) / P; curl /= 4;
    var ext = {}; ["index", "middle", "ring", "pinky"].forEach(function (n, k) { ext[n] = d2(lm[tips[k]], lm[0]) / P > 1.35; });
    var pinch = d2(lm[4], lm[8]) / P;
    var spread = (d2(lm[8], lm[20]) / P);
    return { P: P, curl: curl, pinch: pinch, ext: ext, spread: spread, palm: { x: (lm[0].x + lm[9].x) / 2, y: (lm[0].y + lm[9].y) / 2 }, wrist: lm[0],
      pointing: ext.index && !ext.middle && !ext.ring && !ext.pinky, open: ext.index && ext.middle && ext.ring && ext.pinky,
      claw: curl > 1.0 && curl < 1.45 && spread > 0.9 && !(ext.index && ext.middle && ext.ring && ext.pinky) };
  }
  function create(opts) {
    var C = {}, k; for (k in CFG) C[k] = CFG[k]; if (opts) for (k in opts) C[k] = opts[k]; C.cool = Object.assign({}, CFG.cool, (opts && opts.cool) || {});
    var M = { cfg: C, hands: [mk(), mk()], owners: {}, pair: null, events: [], busy: null, lastT: 0 };
    function mk() { return { st: "LOST", seenAt: 0, since: 0, cnt: {}, f: null, hist: [], pinchAt: 0, startPos: null, dragging: false, owns: null, clawAt: 0, cool: {}, lastSize: 0, sizeHist: [], visible: false, backAt: 0 }; }
    function emit(type, id, t, x) { var e = { type: type, hand: id, t: t }; if (x) for (var q in x) e[q] = x[q]; M.events.push(e); return e; }
    function ok(h, type, t) { return !(h.cool[type] && t < h.cool[type]); }
    function arm(h, type, t) { h.cool[type] = t + (C.cool[type] || 500); }
    /* hysteresis with frame debounce: returns the confirmed boolean for a named binary pose */
    function pose(h, name, enter, leave, now) {
      var cur = !!h.pose && h.pose[name], c = h.cnt[name] || 0;
      if (!cur) { c = enter ? c + 1 : 0; if (c >= C.frames) { h.pose = h.pose || {}; h.pose[name] = true; c = 0; } }
      else { c = leave ? c + 1 : 0; if (c >= C.frames) { h.pose[name] = false; c = 0; } }
      h.cnt[name] = c; return !!(h.pose && h.pose[name]);
    }
    M.claim = function (obj, hand) { var o = M.owners[obj]; if (o === undefined || o === hand || (o === "pair" && hand === "pair")) { M.owners[obj] = hand; return true; } return false; };
    M.release = function (obj, hand, reason, t, extra) {
      if (M.owners[obj] === "pair" && typeof hand === "number") { var oth = 1 - hand; if (M.hands[oth].owns === obj) M.owners[obj] = oth; else delete M.owners[obj]; emit("release", hand, t, Object.assign({ obj: obj, reason: reason }, extra || {})); return true; }
      if (M.owners[obj] === hand) { delete M.owners[obj]; emit("release", hand, t, Object.assign({ obj: obj, reason: reason }, extra || {})); return true; } return false; };
    function joinPair(obj, id) { var cur = M.owners[obj]; if (typeof cur === "number" && cur !== id && M.hands[cur].owns === obj) { M.owners[obj] = "pair"; return true; } return false; }
    function drop(id, h, reason, t) { if (h.owns !== null) { M.release(h.owns, id, reason, t); h.owns = null; } h.dragging = false; h.pinchAt = 0; h.startPos = null; h.st = "LOST"; if (h.pose) { h.pose.pinch = h.pose.fist = h.pose.grasp = false; } h.cnt = {}; }
    /* frame: array of 0..2 entries {id:0|1, lm:[21 points], target:objectId|null (what the hand is aimed at, from a real raycast), snapping:boolean}; t in ms */
    M.step = function (frame, t) {
      M.events.length = 0; M.lastT = t; var seen = [false, false];
      frame.forEach(function (e) {
        var id = e.id, h = M.hands[id], f = features(e.lm); seen[id] = true;
        if (!h.visible) { h.visible = true; h.backAt = t; h.hist.length = 0; h.sizeHist.length = 0; h.st = "IDLE"; h.pose = {}; h.cnt = {}; emit("tracking_found", id, t); }
        h.f = f; h.hist.push({ t: t, x: f.palm.x, y: f.palm.y, P: f.P }); while (h.hist.length && t - h.hist[0].t > 600) h.hist.shift();
        var recovering = t - h.backAt < C.recovery, snapping = !!e.snapping;
        var pinch = pose(h, "pinch", f.pinch < C.pinchOn && !f.ext.middle || f.pinch < C.pinchOn * 0.8, f.pinch > C.pinchOff, t);
        var fist = pose(h, "fist", f.curl < C.curlOn && f.pinch > C.pinchOn, f.curl > C.curlOff, t);
        var open = pose(h, "open", f.open, !f.open, t);
        var pt = pose(h, "point", f.pointing, !f.pointing, t);
        var claw = f.claw;
        /* ----- ownership-bearing states first: a hand that owns an object can only continue or release ----- */
        if (h.owns !== null) {
          var o = h.owns, held = h.st === "GRASP" ? fist : pinch;
          if (!held) {
            var v = speed(h, t), dirX = v.x, dirY = v.y, sp = Math.hypot(dirX, dirY);
            if (sp >= C.throwSpeed && ok(h, "throw", t) && h.dragging) { M.release(o, id, "throw", t, { speed: Math.round(sp * 100) / 100, dir: { x: dirX / sp, y: dirY / sp } }); emit("throw", id, t, { obj: o, speed: Math.round(sp * 100) / 100 }); arm(h, "throw", t); }
            else M.release(o, id, "released", t);
            h.owns = null; h.dragging = false; h.pinchAt = 0; h.st = "IDLE"; return;
          }
          if (h.st === "PINCH" || h.st === "HOLD" || h.st === "DRAG") {
            var mv = d2(f.palm, h.startPos) / Math.max(f.P, 1e-6);
            if (!h.dragging && mv > C.dragPx) { h.dragging = true; h.st = "DRAG"; emit("drag_start", id, t, { obj: o }); }
            else if (!h.dragging && t - h.pinchAt >= C.holdMs && h.st !== "HOLD") { h.st = "HOLD"; emit("hold", id, t, { obj: o }); }
            if (h.dragging) emit("drag", id, t, { obj: o, x: f.palm.x, y: f.palm.y });
          } else if (h.st === "GRASP") { emit("grasp_move", id, t, { obj: o, x: f.palm.x, y: f.palm.y }); }
          return;
        }
        /* ----- no ownership: the hand may start something ----- */
        if (recovering || snapping) { h.st = "IDLE"; return; }
        if (pinch && !fist) {
          if (h.st !== "PINCH" && h.st !== "HOLD" && h.st !== "DRAG") {
            if (e.target != null && joinPair(e.target, id)) { h.owns = e.target; h.st = "PINCH"; h.pinchAt = t; h.startPos = { x: f.palm.x, y: f.palm.y }; h.dragging = false; emit("pinch", id, t, { obj: e.target, pair: true }); }
            else if (e.target != null && M.claim(e.target, id)) { h.owns = e.target; h.st = "PINCH"; h.pinchAt = t; h.startPos = { x: f.palm.x, y: f.palm.y }; h.dragging = false; emit("pinch", id, t, { obj: e.target }); }
            else { h.st = "PINCH_MISS"; emit(e.target != null ? "claim_refused" : "pinch_empty", id, t, { obj: e.target }); }
          }
          return;
        }
        if (h.st === "PINCH_MISS" && !pinch) h.st = "IDLE";
        if (fist) {
          /* claw -> fist inside clawMs = summon; a fist on an object = grasp */
          if (h.st !== "FIST" && h.st !== "GRASP") {
            if (e.target != null && joinPair(e.target, id)) { h.owns = e.target; h.st = "GRASP"; h.startPos = { x: f.palm.x, y: f.palm.y }; emit("grasp", id, t, { obj: e.target, pair: true }); return; }
            if (e.target != null && M.claim(e.target, id)) { h.owns = e.target; h.st = "GRASP"; h.startPos = { x: f.palm.x, y: f.palm.y }; emit("grasp", id, t, { obj: e.target }); return; }
            if (h.clawAt && t - h.clawAt <= C.clawMs && ok(h, "summon", t)) { emit("summon", id, t, {}); arm(h, "summon", t); h.clawAt = 0; }
            h.st = "FIST"; emit("fist", id, t);
          }
          return;
        }
        if (claw && !fist) { if (h.st !== "CLAW") h.clawAt = t; h.st = "CLAW"; return; }   /* clawAt = when this claw began: a fist more than clawMs later is not a summon */
        if (h.st === "FIST" || h.st === "CLAW") h.st = "IDLE";
        /* open hand: swipe (lateral speed) and push (palm growing toward the camera) */
        if (open) {
          h.st = "OPEN"; var vv = speed(h, t);
          if (Math.abs(vv.x) >= C.swipeSpeed && Math.abs(vv.x) > 2 * Math.abs(vv.y) && ok(h, "swipe", t)) { emit("swipe", id, t, { dir: vv.x > 0 ? "right" : "left", speed: Math.round(Math.abs(vv.x) * 100) / 100 }); arm(h, "swipe", t); }
          else if (growth(h, t) >= C.pushGrow && ok(h, "push", t)) { emit("push", id, t, {}); arm(h, "push", t); }
          return;
        }
        if (pt) { if (h.st !== "POINT") { h.st = "POINT"; emit("point", id, t, { target: e.target }); } else if (e.target !== h.lastTarget) emit("hover", id, t, { target: e.target }); h.lastTarget = e.target; return; }
        h.st = "IDLE";
      });
      for (var id2 = 0; id2 < 2; id2++) if (!seen[id2] && M.hands[id2].visible) { var hh = M.hands[id2]; hh.visible = false; var was = hh.st; drop(id2, hh, "tracking_lost", t); emit("tracking_lost", id2, t, { from: was }); if (M.pair) { emit("pair_end", "pair", t, { reason: "tracking_lost" }); M.pair = null; } }
      /* ----- the pair: both hands grasping or pinching the SAME object = scale and rotate; two palms closing fast = clap/reset ----- */
      var a = M.hands[0], b = M.hands[1];
      if (a.visible && b.visible && a.f && b.f) {
        var dist = d2(a.f.palm, b.f.palm), avgP = (a.f.P + b.f.P) / 2, nd = dist / avgP, ang = Math.atan2(b.f.palm.y - a.f.palm.y, b.f.palm.x - a.f.palm.x);
        var both = a.owns !== null && a.owns === b.owns;
        if (both && !M.pair) { M.pair = { obj: a.owns, d0: dist, a0: ang, last: ang, turns: 0 }; emit("pair_start", "pair", t, { obj: a.owns }); }
        if (M.pair && !both) { emit("pair_end", "pair", t, { reason: "released" }); M.pair = null; }
        if (M.pair) { var settled = function (h) { return ((h.st === "GRASP" ? h.cnt.fist : h.cnt.pinch) || 0) === 0; };   /* a hand that is opening to release has already moved: its sample is not a scale or rotate */
          if (!settled(a) || !settled(b)) { M.pair.last = ang; } else { var da = ang - M.pair.last; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; M.pair.turns += da; M.pair.last = ang;
          emit("pair_scale_rotate", "pair", t, { obj: M.pair.obj, scale: Math.max(C.scaleMin, dist / M.pair.d0), rotate: M.pair.turns }); } }
        /* clap: both palms open, not owning anything, moving toward each other fast and ending close */
        if (!M.pair && a.owns === null && b.owns === null && a.st === "OPEN" && b.st === "OPEN") {
          var key = "pairHist"; M[key] = M[key] || []; M[key].push({ t: t, d: nd }); while (M[key].length && t - M[key][0].t > 300) M[key].shift();
          if (M[key].length > 2 && nd < C.clapDist) { var cl = (M[key][0].d - nd) / ((t - M[key][0].t) / 1000); var gate = (M.clapCool || 0); if (cl >= C.clapClose && t >= gate) { emit("clap", "pair", t, {}); M.clapCool = t + C.cool.clap; M[key].length = 0; } }
        } else M.pairHist = [];
      }
      return M.events.slice();
    };
    function speed(h, t) {   /* palm velocity in palm lengths per second over the last throwWindow ms */
      var n = h.hist.length; if (n < 2) return { x: 0, y: 0 }; var last = h.hist[n - 1], i = n - 2; while (i > 0 && last.t - h.hist[i].t < C.throwWindow) i--;
      var a = h.hist[i], dt = Math.max(0.016, (last.t - a.t) / 1000), P = Math.max(1e-6, last.P); return { x: (last.x - a.x) / P / dt, y: (last.y - a.y) / P / dt };
    }
    function growth(h, t) { var n = h.hist.length; if (n < 2) return 0; var last = h.hist[n - 1], i = n - 1; while (i > 0 && last.t - h.hist[i - 1].t < C.pushMs) i--; var a = h.hist[i]; return (last.P - a.P) / Math.max(1e-6, a.P); }
    M.reset = function () { M.hands = [mk(), mk()]; M.owners = {}; M.pair = null; M.events.length = 0; M.pairHist = []; M.clapCool = 0; };
    return M;
  }
  var API = { create: create, cfg: CFG, features: features };
  root.__hzGestureSM = API;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : {}));
