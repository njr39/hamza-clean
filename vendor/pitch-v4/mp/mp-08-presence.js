/* mp-08-presence: MediaPipe FaceDetector (BlazeFace short range). The tether glow wakes when someone is in front of the camera and sleeps to 55% after 3 s of nobody.
   Light check, every 0.4 s. */
(function () {
  var seenAt = 0, here = null, target = 1;
  HZ_MP.register({ id: "mp-08-presence", task: "FaceDetector", model: "vendor/models/mp/blaze_face_short_range.tflite", options: { minDetectionConfidence: 0.55 }, every: 400, heavy: false,
    run: function (task, v, now, H) {
      var r = task.detectForVideo(v, now), n = r.detections ? r.detections.length : 0; if (n) seenAt = now;
      var p = n > 0 || now - seenAt < 3000; target = p ? 1 : 0.55;
      if (p !== here) { here = p; H.state.present = p; H.emit(p ? "presence.on" : "presence.off", {}); }
    },
    tick: function (H, now, dt) { H.state.presenceGlow += (target - H.state.presenceGlow) * Math.min(1, dt * 2.5); },
    stop: function (H) { target = 1; here = null; H.state.presenceGlow = 1; H.state.present = null; } });
})();
