/* mp-05-live-cutout: MediaPipe ImageSegmenter (selfie segmenter). Lifts the presenter from the background into a transparent canvas, HZ_MP.state.cutout.
   A small preview card (bottom left, cobalt edge) shows it. The canvas is ready for the stage to place on a plane; placing it in the 3D scene is not wired yet. */
(function () {
  var cv, g, card, tmp, tg;
  HZ_MP.register({ id: "mp-05-live-cutout", task: "ImageSegmenter", model: "vendor/models/mp/selfie_segmenter.tflite", options: { outputConfidenceMasks: true, outputCategoryMask: false }, every: 100, heavy: true,
    start: function (H) {
      cv = document.createElement("canvas"); cv.width = 256; cv.height = 256; g = cv.getContext("2d");
      tmp = document.createElement("canvas"); tmp.width = 256; tmp.height = 256; tg = tmp.getContext("2d", { willReadFrequently: true });
      card = document.createElement("div"); card.id = "hzMpCut"; card.setAttribute("aria-label", "Live cut-out preview");
      card.style.cssText = "position:fixed;left:14px;bottom:14px;width:132px;height:132px;z-index:60;border-radius:18px;border:1px solid rgba(127,233,255,.35);background:rgba(8,16,26,.55);backdrop-filter:blur(14px);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 14px 40px rgba(0,0,0,.5);overflow:hidden;pointer-events:none";
      cv.style.cssText = "width:100%;height:100%;object-fit:contain;transform:scaleX(-1)"; card.appendChild(cv); document.body.appendChild(card); H.state.cutout = cv;
    },
    run: function (task, v, now, H) {
      var r = task.segmentForVideo(v, now), m = r.confidenceMasks && r.confidenceMasks[0]; if (!m) return;
      var w = m.width, h = m.height, a = m.getAsFloat32Array();
      if (tmp.width !== w || tmp.height !== h) { tmp.width = cv.width = w; tmp.height = cv.height = h; }
      tg.drawImage(v, 0, 0, w, h); var im = tg.getImageData(0, 0, w, h), d = im.data;
      for (var i = 0, n = w * h; i < n; i++) { var c = a[i]; d[i * 4 + 3] = c < 0.35 ? 0 : c > 0.65 ? 255 : (c - 0.35) / 0.3 * 255; }
      g.putImageData(im, 0, 0); m.close(); H.emit("cutout", {});
    },
    stop: function (H) { if (card) card.remove(); card = cv = null; H.state.cutout = null; } });
})();
