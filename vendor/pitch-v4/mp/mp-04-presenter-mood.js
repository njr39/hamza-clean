/* mp-04-presenter-mood: MediaPipe FaceLandmarker with blendshapes. A smile and an open, lifted face brighten the tether glow, a frown or a closed face softens it. Range 0.7 to 1.5, smoothed.
   Nothing is stored and no face image leaves the page. */
(function () {
  var target = 1;
  HZ_MP.register({ id: "mp-04-presenter-mood", task: "FaceLandmarker", model: "vendor/models/mp/face_landmarker.task", options: { numFaces: 1, outputFaceBlendshapes: true }, every: 160, heavy: true,
    run: function (task, v, now, H) {
      var r = task.detectForVideo(v, now), bs = r.faceBlendshapes && r.faceBlendshapes[0]; if (!bs) { target = 1; return; }
      var m = {}; bs.categories.forEach(function (c) { m[c.categoryName] = c.score; });
      var smile = ((m.mouthSmileLeft || 0) + (m.mouthSmileRight || 0)) / 2, brow = m.browInnerUp || 0, frown = ((m.browDownLeft || 0) + (m.browDownRight || 0)) / 2 + ((m.mouthFrownLeft || 0) + (m.mouthFrownRight || 0)) / 2;
      var mood = Math.max(-1, Math.min(1, smile * 1.6 + brow * 0.6 - frown * 1.2));
      target = Math.max(0.7, Math.min(1.5, 1 + mood * 0.5)); H.state.mood = +mood.toFixed(2); H.emit("mood", { mood: mood });
    },
    tick: function (H, now, dt) { H.state.moodScale += (target - H.state.moodScale) * Math.min(1, dt * 3); },
    stop: function (H) { target = 1; H.state.moodScale = 1; H.state.mood = 0; } });
})();
