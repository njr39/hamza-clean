/* mp-09-prop-spotting: MediaPipe ObjectDetector (EfficientDet-Lite0). A held-up object (anything but a person) becomes a tether target while the hand is not holding a node.
   HZ_MP.state.props lists what it sees. A small label chip (bottom right) names the top prop. The 2D to 3D mapping is untested on a real camera. */
(function () {
  var chip, W = new (window.THREE ? THREE.Vector3 : Object)(), at = 0;
  HZ_MP.register({ id: "mp-09-prop-spotting", task: "ObjectDetector", model: "vendor/models/mp/efficientdet_lite0.tflite", options: { scoreThreshold: 0.5, maxResults: 5 }, every: 500, heavy: true,
    start: function () {
      chip = document.createElement("div"); chip.id = "hzMpProp"; chip.setAttribute("aria-live", "polite");
      chip.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:60;padding:8px 14px;border-radius:999px;border:1px solid rgba(127,233,255,.35);background:rgba(8,16,26,.55);backdrop-filter:blur(14px);color:#eef4f7;font:600 12px Inter,system-ui,sans-serif;opacity:0;transition:opacity .3s;pointer-events:none";
      document.body.appendChild(chip);
    },
    run: function (task, v, now, H) {
      var r = task.detectForVideo(v, now), list = (r.detections || []).map(function (d) { var c = d.categories[0], b = d.boundingBox; return { label: c.categoryName, score: c.score, cx: (b.originX + b.width / 2) / v.videoWidth, cy: (b.originY + b.height / 2) / v.videoHeight }; }).filter(function (p) { return p.label !== "person"; });
      H.state.props = list; var top = list[0], I = window.__ironoj;
      if (top) {
        if (chip.textContent !== top.label) H.emit("prop", top); chip.textContent = top.label; chip.style.opacity = "1";
        var sx = 0.5 - (top.cx - 0.5) * (I.AX || 1), sy = 0.5 + (top.cy - 0.5) * (I.AY || 1); I.pxToWorld(sx * innerWidth, sy * innerHeight, 0.05, W);
        H.state.propWorld = { x: W.x, y: W.y, z: W.z, at: now };
      } else { chip.style.opacity = "0"; }
    },
    stop: function (H) { if (chip) chip.remove(); chip = null; H.state.props = []; H.state.propWorld = null; } });
})();
