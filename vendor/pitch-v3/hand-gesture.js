/* hand-gesture.js: pure per-hand gesture recogniser for the Bare Glow look. 28 Nov 2026.
   classify(lm) takes 21 points {x,y} in ONE consistent unit (screen px) and returns one of
   open fist pinch point peace thumbs_up three rock none. No state, no allocation of its own, unit-testable in node.
   createStabilizer() gives the 4-frame hold and the 150 ms grace. Thresholds are the ones 39 wrote; only a real hand can confirm them. */
(function (root) {
  "use strict";
  var NAMES = ["open", "fist", "pinch", "point", "peace", "thumbs_up", "three", "rock", "none"];
  function d(a, b) { var x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); }
  var EXT = { i: false, m: false, r: false, p: false, t: false };
  function fingers(lm, out) {
    var w = lm[0];
    out.i = d(lm[8], w) > d(lm[6], w) * 1.12;
    out.m = d(lm[12], w) > d(lm[10], w) * 1.12;
    out.r = d(lm[16], w) > d(lm[14], w) * 1.12;
    out.p = d(lm[20], w) > d(lm[18], w) * 1.12;
    out.t = d(lm[4], lm[17]) > d(lm[3], lm[17]) * 1.15;
    return out;
  }
  function classify(lm) {
    if (!lm || lm.length < 21) return "none";
    var palm = d(lm[0], lm[9]); if (palm < 1e-6) return "none";
    if (d(lm[4], lm[8]) < 0.35 * palm) return "pinch";   /* wins over everything else */
    var e = fingers(lm, EXT), n = (e.i ? 1 : 0) + (e.m ? 1 : 0) + (e.r ? 1 : 0) + (e.p ? 1 : 0) + (e.t ? 1 : 0), four = (e.i ? 1 : 0) + (e.m ? 1 : 0) + (e.r ? 1 : 0) + (e.p ? 1 : 0);
    if (n >= 4) return "open";
    if (n === 0) return "fist";
    if (e.t && !four) return lm[4].y < lm[0].y ? "thumbs_up" : "none";   /* thumb tip above the wrist in screen space */
    if (e.t) return "none";
    if (e.i && !e.m && !e.r && !e.p) return "point";
    if (e.i && e.m && !e.r && !e.p) return "peace";
    if (e.i && e.m && e.r && !e.p) return "three";
    if (e.i && !e.m && !e.r && e.p) return "rock";
    return "none";
  }
  /* a gesture must hold HOLD frames to become current; if the new one flickers back to the old within GRACE ms, the old one returns at once */
  function createStabilizer(cfg) {
    var HOLD = (cfg && cfg.hold) || 4, GRACE = (cfg && cfg.grace) || 150;
    var S = { cur: "none", prev: "none", cand: "", cnt: 0, since: 0, changed: false };
    S.step = function (raw, t) {
      S.changed = false;
      if (raw === S.cur) { S.cand = ""; S.cnt = 0; return S.cur; }
      if (raw === S.prev && t - S.since <= GRACE) { var o = S.cur; S.cur = S.prev; S.prev = o; S.since = t; S.cand = ""; S.cnt = 0; S.changed = true; return S.cur; }
      if (raw === S.cand) S.cnt++; else { S.cand = raw; S.cnt = 1; }
      if (S.cnt >= HOLD) { S.prev = S.cur; S.cur = raw; S.since = t; S.cand = ""; S.cnt = 0; S.changed = true; }
      return S.cur;
    };
    S.reset = function () { S.cur = "none"; S.prev = "none"; S.cand = ""; S.cnt = 0; S.since = 0; S.changed = false; };
    return S;
  }
  root.HandGesture = { classify: classify, createStabilizer: createStabilizer, NAMES: NAMES };
  if (typeof module !== "undefined" && module.exports) module.exports = root.HandGesture;
})(typeof window !== "undefined" ? window : globalThis);
