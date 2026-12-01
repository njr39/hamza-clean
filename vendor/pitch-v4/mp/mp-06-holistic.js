/* mp-06-holistic: MediaPipe HolisticLandmarker, face, hands and body in one pass. Reports counts and the face/hands/pose presence in HZ_MP.state.holistic.
   It overlaps modules 3, 4 and the hand layer: turn it on instead of 3 and 4, not as well as them. Heavy. */
HZ_MP.register({ id: "mp-06-holistic", task: "HolisticLandmarker", model: "vendor/models/mp/holistic_landmarker.task", options: { minFaceDetectionConfidence: 0.5, minPoseDetectionConfidence: 0.5 }, every: 200, heavy: true,
  run: function (task, v, now, H) {
    var r = task.detectForVideo(v, now);
    H.state.holistic = { face: !!(r.faceLandmarks && r.faceLandmarks.length), pose: !!(r.poseLandmarks && r.poseLandmarks.length), hands: (r.leftHandLandmarks ? r.leftHandLandmarks.length : 0) + (r.rightHandLandmarks ? r.rightHandLandmarks.length : 0) };
    if (r.close) r.close();
  },
  stop: function (H) { H.state.holistic = null; } });
