/* HAMZA V3 hand identity tracker (Fix 02) and the shared hand-anchor / hand-surface interface used by Fix 05 (gloves and tattoos).
   Pure logic: no DOM, no Three.js. Loaded by the page (window.__hzHandId) and by the Node tests (module.exports).

   Why: the old association matched a detection to a slot by wrist distance alone and trusted MediaPipe's left/right label as the identity downstream.
   When the hands cross or overlap the label flips and the nearest wrist swaps, so gloves, picks and gestures jump to the other hand.

   Here every physical hand is a TRACK (identity 0 = "Left", 1 = "Right", the same convention the page already uses). A detection is matched to a track by a combined cost:
     position  : distance from the track's PREDICTED wrist (constant velocity), in palm lengths
     shape     : RMS difference of the 21 wrist-relative landmarks (palm-normalised) to the track's last pose
     scale     : |ln(palm length ratio)|
     label     : a small, vote-weighted term. The label is evidence, never the identity.
   The best assignment over all detection-to-track pairings (at most 2 x 2, brute force) wins; costs above the gate leave the detection unmatched.
   A track that is not seen is predicted for HOLD ms (never output as a hand: no phantom), then dropped. A new detection takes the identity of its label vote,
   or the other free identity; when both labels agree the hand with the larger x (screen-left in the mirrored view) becomes "Left".
   The identity of a live track never changes: a label flip is counted as evidence, not obeyed.

   Everything here is a model validated on synthetic trajectories (tests/hand-id.test.mjs). Real-camera accuracy is NOT claimed. */
(function (root) {
  "use strict";
  var CFG = { hold: 600, gate: 3.2, unmatched: 2.2, wPos: 1.0, wShape: 1.6, wScale: 1.2, wLabel: 0.35, vMix: 0.5, vMax: 4, minS: 0.035, sMix: 0.3, velDecay: 0.9 };
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function palm(lm) { return Math.max(CFG.minS, dist(lm[0], lm[9])); }
  function desc(lm, S) { var o = new Array(42); for (var i = 0; i < 21; i++) { o[i * 2] = (lm[i].x - lm[0].x) / S; o[i * 2 + 1] = (lm[i].y - lm[0].y) / S; } return o; }
  function shapeDist(a, b) { var s = 0; for (var i = 0; i < 42; i++) { var d = a[i] - b[i]; s += d * d; } return Math.sqrt(s / 21); }
  function labelId(d) { var l = String(d.handed || "").toLowerCase(); return l === "left" ? 0 : l === "right" ? 1 : -1; }
  var BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20]];
  /* landmark quality: detector score times the share of bones whose length is anatomically plausible for this palm size, and of points inside the picture */
  function quality(lm, S, score) {
    var ok = 0, i; for (i = 0; i < BONES.length; i++) { var l = dist(lm[BONES[i][0]], lm[BONES[i][1]]) / S; if (l > 0.08 && l < 1.05) ok++; }
    var inside = 0; for (i = 0; i < 21; i++) if (lm[i].x > -0.05 && lm[i].x < 1.05 && lm[i].y > -0.05 && lm[i].y < 1.05) inside++;
    return Math.round(100 * (score || 0) * (ok / BONES.length) * (inside / 21)) / 100;
  }

  function create(opts) {
    var C = {}; for (var k in CFG) C[k] = CFG[k]; if (opts) for (var k2 in opts) C[k2] = opts[k2];
    var H = { cfg: C, tracks: [null, null], stats: null, events: [], calib: { S: [0, 0], n: [0, 0] }, last: [null, null] };
    function resetStats() { H.stats = { frames: 0, handFrames: 0, created: 0, lost: 0, recovered: 0, matched: 0, unmatchedDet: 0, labelFlips: 0, labelOverruled: 0, lowConf: 0 }; }
    resetStats();
    H.reset = function () { H.tracks = [null, null]; H.last = [null, null]; H.events.length = 0; resetStats(); };
    function ev(type, id, t, x) { var e = { type: type, id: id, t: t }; if (x) for (var k in x) e[k] = x[k]; H.events.push(e); if (H.events.length > 100) H.events.shift(); return e; }

    function predict(tr, t) {
      var dt = Math.max(0, Math.min(0.25, (t - tr.t) / 1000));
      return { x: tr.wrist.x + tr.v.x * dt, y: tr.wrist.y + tr.v.y * dt };
    }
    function pairCost(d, dd, tr, t) {
      var p = predict(tr, t), S = Math.max(tr.S, C.minS), posD = dist(dd.wrist, p) / S;
      var missAllow = 1 + (t - tr.t) / 250;                         /* the longer a track has been unseen the larger a jump it may explain */
      if (posD > C.gate * missAllow) return Infinity;
      var shp = shapeDist(dd.desc, tr.desc), sc = Math.abs(Math.log(dd.S / tr.S));
      var lid = labelId(d), vote = tr.votes[0] + tr.votes[1], rel = vote > 0 ? Math.abs(tr.votes[1] - tr.votes[0]) / vote : 0;   /* how consistent the track's labels have been */
      var lab = lid < 0 ? 0 : (lid === tr.id ? -0.5 : 0.5) * (d.score || 0.5) * (0.4 + 0.6 * rel);
      return C.wPos * posD + C.wShape * shp + C.wScale * sc + C.wLabel * lab;
    }

    /* dets: [{landmarks, handed, score}] (phantom twins already merged), t in ms. Returns out[0..1] = {d, track} or null, d.slot / d.handed / d.idConf / d.quality set. */
    H.update = function (dets, t) {
      H.stats.frames++;
      var live = [], i, j; for (i = 0; i < 2; i++) { var tr0 = H.tracks[i]; if (tr0 && t - tr0.t > C.hold) { H.tracks[i] = null; H.stats.lost++; ev("lost", i, t); } if (H.tracks[i]) live.push(H.tracks[i]); }
      var D = dets.map(function (d) { var S = palm(d.landmarks); return { d: d, wrist: d.landmarks[0], S: S, desc: desc(d.landmarks, S) }; });
      /* best assignment by exhaustive search; the runner-up gives the identity margin */
      var n = D.length, m = live.length, best = { cost: Infinity, a: null }, second = Infinity;
      var cost = D.map(function (dd) { return live.map(function (tr) { return pairCost(dd.d, dd, tr, t); }); });
      (function rec(di, used, a, acc) {
        if (di === n) { var unT = 0; for (var q = 0; q < m; q++) if (used.indexOf(q) < 0) unT++; var tot = acc + C.unmatched * unT; if (tot < best.cost) { second = best.cost; best = { cost: tot, a: a.slice() }; } else if (tot < second) second = tot; return; }
        a[di] = -1; rec(di + 1, used, a, acc + C.unmatched);
        for (var q2 = 0; q2 < m; q2++) { if (used.indexOf(q2) >= 0 || !isFinite(cost[di][q2]) || cost[di][q2] > 2 * C.unmatched) continue; a[di] = q2; used.push(q2); rec(di + 1, used, a, acc + cost[di][q2]); used.pop(); }
        a[di] = -1;
      })(0, [], [], 0);
      var margin = isFinite(second) ? Math.min(1, Math.max(0, (second - best.cost) / (2 * C.unmatched))) : 1;
      var out = [null, null], matchedT = {};
      var order = D.map(function (_, k) { return k; });
      order.forEach(function (di) {
        var dd = D[di], ti = best.a ? best.a[di] : -1;
        if (ti >= 0) {
          var tr = live[ti], dt = Math.max(0.004, (t - tr.t) / 1000), vx = (dd.wrist.x - tr.wrist.x) / dt, vy = (dd.wrist.y - tr.wrist.y) / dt, vm = C.vMax * Math.max(tr.S, C.minS) * 30;
          vx = Math.max(-vm, Math.min(vm, vx)); vy = Math.max(-vm, Math.min(vm, vy));
          tr.v.x = tr.v.x * (1 - C.vMix) + vx * C.vMix; tr.v.y = tr.v.y * (1 - C.vMix) + vy * C.vMix;
          tr.S = tr.S * (1 - C.sMix) + dd.S * C.sMix; tr.wrist = dd.wrist; tr.desc = dd.desc; tr.t = t; tr.age++; tr.missed = 0;
          var lid = labelId(dd.d); if (lid >= 0) { tr.votes[lid] = tr.votes[lid] * 0.97 + (dd.d.score || 0.5); tr.votes[1 - lid] *= 0.97; if (lid !== tr.id) { H.stats.labelOverruled++; } if (tr.lastLabel !== undefined && tr.lastLabel !== lid) H.stats.labelFlips++; tr.lastLabel = lid; }
          tr.margin = tr.margin * 0.7 + margin * 0.3; matchedT[tr.id] = true; H.stats.matched++; out[tr.id] = { d: dd.d, track: tr };
        } else { H.stats.unmatchedDet++; }
      });
      /* unmatched detections become tracks. Larger x first (screen-left in the mirrored view) so two equal labels still split into Left and Right. */
      var fresh = order.filter(function (di) { return !(best.a && best.a[di] >= 0); }).sort(function (a, b) { return D[b].wrist.x - D[a].wrist.x; });
      fresh.forEach(function (di) {
        var dd = D[di], lid = labelId(dd.d), pref = lid >= 0 ? lid : 1, id = pref;
        var busy = function (x) { return !!(H.tracks[x] && (matchedT[x] || out[x])); };
        if (busy(id)) id = 1 - id; if (busy(id)) return;           /* a third hand is ignored */
        if (lid < 0 && !H.tracks[1 - pref] && fresh.length === 1) id = pref;
        var old = H.tracks[id], recovered = !!old;
        var tr = { id: id, wrist: dd.wrist, S: dd.S, desc: dd.desc, t: t, v: { x: 0, y: 0 }, votes: [0, 0], age: 1, missed: 0, margin: 1, lastLabel: lid >= 0 ? lid : undefined, born: t };
        if (lid >= 0) tr.votes[lid] = dd.d.score || 0.5; H.tracks[id] = tr; out[id] = { d: dd.d, track: tr };
        H.stats.created++; if (recovered) H.stats.recovered++; ev(recovered ? "recovered" : "new", id, t, { label: lid });
      });
      /* tracks not seen this frame: predicted, never output */
      for (i = 0; i < 2; i++) { var tk = H.tracks[i]; if (tk && !out[i]) tk.missed++; }
      for (i = 0; i < 2; i++) {
        var o = out[i]; if (!o) continue; var d = o.d, tr1 = o.track;
        d.slot = i; d.rawHanded = d.handed; d.handed = i === 0 ? "Left" : "Right";
        var q = quality(d.landmarks, palm(d.landmarks), d.score);
        d.quality = q; d.idConf = Math.round(100 * Math.max(0, Math.min(1, 0.55 * tr1.margin + 0.25 * Math.min(1, tr1.age / 8) + 0.2 * q))) / 100;
        if (d.idConf < 0.5) H.stats.lowConf++;
        d.anchors = H.anchors(d.landmarks, i, tr1.S); H.last[i] = d; H.stats.handFrames++;
        /* depth approximation: the palm length against a per-hand reference (median of the first stable frames), 1 = calibrated distance, above 1 = closer */
        var cb = H.calib; if (cb.n[i] < 20 && q > 0.6) { cb.S[i] = (cb.S[i] * cb.n[i] + tr1.S) / (cb.n[i] + 1); cb.n[i]++; }
        d.depthRel = cb.n[i] >= 10 ? Math.round(100 * tr1.S / cb.S[i]) / 100 : null;
      }
      return out;
    };

    /* ---- shared anchors for gloves and tattoos (Fix 05) ----
       Frames are in the same normalised picture space as the landmarks. facing: +1 palm toward the camera, -1 back of the hand, 0 unknown.
       The sign convention is derived from the label convention and is NOT verified on a real camera: facingTrusted stays false until calibratePalm() has run. */
    H.palmSign = 1; H.facingTrusted = false;
    H.calibratePalm = function (id) {     /* the presenter shows the PALM to the camera once: the sign is set so that this reads as palm-facing */
      var d = H.last[id]; if (!d) return false; var a = H.anchors(d.landmarks, id, palm(d.landmarks), true); if (!a.cross) return false; H.palmSign = a.cross > 0 ? 1 : -1; H.palmSign *= id === 1 ? 1 : -1; H.facingTrusted = true; return true; };
    H.anchors = function (lm, id, S, raw) {
      var P = function (i) { return lm[i]; }, norm = function (v) { var l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
      var w = P(0), m = P(9), u2 = { x: lm[17].x - lm[5].x, y: lm[17].y - lm[5].y }, v2 = { x: m.x - w.x, y: m.y - w.y };
      var cross = u2.x * v2.y - u2.y * v2.x, c = { x: 0, y: 0 }, pi = [0, 5, 9, 13, 17]; pi.forEach(function (i) { c.x += lm[i].x / 5; c.y += lm[i].y / 5; });
      var up = norm({ x: v2.x, y: v2.y, z: 0 }), right = norm({ x: u2.x, y: u2.y, z: 0 }), sgn = (id === 1 ? 1 : -1) * H.palmSign;
      var facing = Math.abs(cross) < 0.02 * S * S ? 0 : (cross * sgn > 0 ? 1 : -1);
      var roll = Math.atan2(v2.y, v2.x);
      var zOf = function (i) { return lm[i].z || 0; };
      var nrm = norm({ x: 0, y: 0, z: facing >= 0 ? 1 : -1 });
      var fingers = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]].map(function (f, k) {
        var b = lm[f[0]], t = lm[f[3]], d = norm({ x: t.x - b.x, y: t.y - b.y, z: 0 });
        return { name: ["thumb", "index", "middle", "ring", "pinky"][k], base: { x: b.x, y: b.y }, tip: { x: t.x, y: t.y }, dir: d, length: dist(b, t), joints: f.map(function (i) { return { x: lm[i].x, y: lm[i].y, z: zOf(i) }; }) };
      });
      var mid = function (a, b, tt) { return { x: lm[a].x + (lm[b].x - lm[a].x) * tt, y: lm[a].y + (lm[b].y - lm[a].y) * tt, z: (zOf(a) + zOf(b)) / 2 }; };
      var A = { id: id, hand: id === 0 ? "Left" : "Right", scale: S, roll: roll, facing: facing, facingTrusted: H.facingTrusted, cross: raw ? cross : undefined,
        basis: { right: right, up: up, normal: nrm },
        points: { wrist: { x: w.x, y: w.y, z: zOf(0) }, palmCenter: { x: c.x, y: c.y, z: (zOf(0) + zOf(5) + zOf(9) + zOf(13) + zOf(17)) / 5 },
          backOfHand: { x: c.x, y: c.y, z: (zOf(0) + zOf(5) + zOf(9) + zOf(13) + zOf(17)) / 5 },
          wristBand: mid(0, 9, 0.12), knuckles: [5, 9, 13, 17].map(function (i) { return { x: lm[i].x, y: lm[i].y, z: zOf(i) }; }), thumbWeb: mid(1, 5, 0.5) },
        fingers: fingers,
        /* which side of the hand the tattoo / glove surface sits on, given what the camera sees */
        surfaceSide: facing > 0 ? "palm" : facing < 0 ? "dorsal" : "unknown" };
      return A;
    };
    return H;
  }

  /* ---- shared hand surface and mask interface (Fix 05) ----
     silhouette() returns a LANDMARK-FITTED outline: palm polygon + one capsule (polyline with a radius) per finger. It is not a pixel mask.
     validate() scores a fitted outline against a real pixel mask (for example from a segmentation model): IoU, and the share of fitted pixels outside the real mask. Tattoos need that to pass. */
  var Surface = {
    meta: { kind: "landmark-fitted", pixelAccurate: false, validated: false, note: "Not a pixel-accurate hand mask. Validate against a real segmentation mask before enabling tattoos." },
    silhouette: function (lm, S, pad) {
      pad = pad == null ? 0.16 : pad; var r = S * pad, P = function (i) { return [lm[i].x, lm[i].y]; };
      var palmPoly = [0, 1, 5, 9, 13, 17].map(P);
      var fingers = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]].map(function (f, k) { return { pts: f.map(P), radius: r * (k === 0 ? 1.15 : 1) * (f[0] === 9 ? 1.05 : 1) }; });
      return { palm: palmPoly, fingers: fingers, radius: r, meta: Surface.meta };
    },
    /* raster the fitted outline into a W x H Uint8Array (1 = inside) */
    raster: function (sil, W, H) {
      var m = new Uint8Array(W * H), put = function (x, y, rad) { var x0 = Math.max(0, Math.floor((x - rad) * W)), x1 = Math.min(W - 1, Math.ceil((x + rad) * W)), y0 = Math.max(0, Math.floor((y - rad) * H)), y1 = Math.min(H - 1, Math.ceil((y + rad) * H)); for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) { var dx = xx / W - x, dy = yy / H - y; if (dx * dx + dy * dy <= rad * rad) m[yy * W + xx] = 1; } };
      sil.fingers.forEach(function (f) { for (var i = 0; i < f.pts.length - 1; i++) { var a = f.pts[i], b = f.pts[i + 1], n = 8; for (var s = 0; s <= n; s++) put(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n, f.radius); } });
      var p = sil.palm, inside = function (x, y) { var c = false; for (var i = 0, j = p.length - 1; i < p.length; j = i++) { if (((p[i][1] > y) !== (p[j][1] > y)) && (x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) c = !c; } return c; };
      var minx = 1, maxx = 0, miny = 1, maxy = 0; p.forEach(function (q) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); miny = Math.min(miny, q[1]); maxy = Math.max(maxy, q[1]); });
      for (var yy = Math.max(0, Math.floor(miny * H)); yy <= Math.min(H - 1, Math.ceil(maxy * H)); yy++) for (var xx = Math.max(0, Math.floor(minx * W)); xx <= Math.min(W - 1, Math.ceil(maxx * W)); xx++) if (inside(xx / W, yy / H)) m[yy * W + xx] = 1;
      return m;
    },
    validate: function (fitted, real) {     /* both Uint8Array of equal length */
      var inter = 0, uni = 0, out = 0, fit = 0; for (var i = 0; i < fitted.length; i++) { var a = fitted[i], b = real[i]; if (a) fit++; if (a && b) inter++; if (a || b) uni++; if (a && !b) out++; }
      return { iou: uni ? Math.round(1000 * inter / uni) / 1000 : 0, leak: fit ? Math.round(1000 * out / fit) / 1000 : 0, pass: uni > 0 && inter / uni >= 0.85 && out / Math.max(1, fit) <= 0.1 };
    }
  };

  var API = { create: create, cfg: CFG, surface: Surface, quality: quality, palm: palm };
  root.__hzHandId = API;   /* the repo is "type": "module", so no module.exports: tests read globalThis.__hzHandId */
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : {}));
