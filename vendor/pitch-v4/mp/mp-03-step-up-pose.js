/* mp-03-step-up-pose: MediaPipe PoseLandmarker (lite). Stepping into frame (shoulders wide and visible for 0.6 s) raises "pitch.stepup"; leaving for 1.5 s raises "pitch.stepdown".
   The events are informational; nothing starts or approves a pitch by itself. */
(function () {
  var inSince = 0, outSince = 0, up = false;
  HZ_MP.register({ id: "mp-03-step-up-pose", task: "PoseLandmarker", model: "vendor/models/mp/pose_landmarker_lite.task", options: { numPoses: 1 }, every: 150, heavy: true,
    run: function (task, v, now, H) {
      var r = task.detectForVideo(v, now), p = r.landmarks && r.landmarks[0], ok = false;
      if (p) { var a = p[11], b = p[12]; ok = a && b && (a.visibility == null || a.visibility > 0.5) && (b.visibility == null || b.visibility > 0.5) && Math.abs(a.x - b.x) > 0.16; }
      if (ok) { outSince = 0; if (!inSince) inSince = now; if (!up && now - inSince > 600) { up = true; H.state.stepUp = true; H.emit("pitch.stepup", {}); } }
      else { inSince = 0; if (!outSince) outSince = now; if (up && now - outSince > 1500) { up = false; H.state.stepUp = false; H.emit("pitch.stepdown", {}); } }
    },
    stop: function (H) { up = false; inSince = outSince = 0; H.state.stepUp = false; } });
})();
