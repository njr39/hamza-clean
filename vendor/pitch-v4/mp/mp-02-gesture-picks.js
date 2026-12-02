/* mp-02-gesture-picks: MediaPipe GestureRecognizer. Open palm lifts the tether glow, a fist snaps the tethers taut, pointing is reported.
   Thumbs up and down are reported only. A gesture never approves or sends anything. */
(function () {
  var hold = { 0: "", 1: "" }, boostTo = 1;
  HZ_MP.register({ id: "mp-02-gesture-picks", task: "GestureRecognizer", model: "vendor/models/mp/gesture_recognizer.task", options: { numHands: 2 }, every: 90, heavy: false,
    run: function (task, v, now, H) {
      var r = task.recognizeForVideo(v, now), seen = { 0: "", 1: "" }, open = false;
      (r.gestures || []).forEach(function (g, i) {
        if (!g || !g[0] || g[0].score < 0.6) return;
        var side = ((r.handedness && r.handedness[i] && r.handedness[i][0] && r.handedness[i][0].categoryName) || "").toLowerCase() === "left" ? 1 : 0, name = g[0].categoryName;
        seen[side] = name; if (name === "Open_Palm") open = true;
        if (name !== hold[side]) {
          if (name === "Closed_Fist" && window.HZ_ENERGY) HZ_ENERGY.hands[side].tethers.forEach(function (te) { te.snap = 1; });
          H.emit("gesture", { hand: side, name: name, score: g[0].score });
        }
      });
      hold = seen; H.state.gestures = seen; boostTo = open ? 1.35 : 1;
    },
    tick: function (H, now, dt) { H.state.gestureBoost += (boostTo - H.state.gestureBoost) * Math.min(1, dt * 6); },
    stop: function (H) { boostTo = 1; H.state.gestureBoost = 1; H.state.gestures = {}; } });
})();
