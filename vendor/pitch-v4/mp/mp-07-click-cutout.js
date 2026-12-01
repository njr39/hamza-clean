/* mp-07-click-cutout: MediaPipe InteractiveSegmenter (MagicTouch). Shift + click a thing in the camera picture and it is lifted out into a transparent canvas, HZ_MP.state.clickCut.
   Shift is required so ordinary drags and hand grabs are never hijacked. A preview card (bottom left, second slot) shows it for 6 s.
   The click-to-picture mapping undoes the mirror and cover fit the stage uses; it is untested on a real camera. */
(function () {
  var task, cv, card, on, busy = false, timer;
  function down(e) {
    if (!e.shiftKey || busy || !task) return; var v = HZ_MP.video(); if (!v) return;
    var sx = e.clientX / innerWidth, sy = e.clientY / innerHeight, px = 0.5 - (sx - 0.5) / (I().AX || 1), py = sy - 0.5; py = 0.5 + py / (I().AY || 1);
    px = Math.max(0, Math.min(1, px)); py = Math.max(0, Math.min(1, py)); busy = true;
    var c = document.createElement("canvas"); c.width = 320; c.height = Math.round(320 * v.videoHeight / v.videoWidth); var g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(v, 0, 0, c.width, c.height);
    try {
      task.segment(c, { keypoint: { x: px, y: py } }, function (r) {
        try {
          var m = r.confidenceMasks && r.confidenceMasks[0]; if (!m) return; var a = m.getAsFloat32Array(), w = m.width, h = m.height;
          cv.width = w; cv.height = h; var t = document.createElement("canvas"); t.width = w; t.height = h; var tg = t.getContext("2d", { willReadFrequently: true }); tg.drawImage(c, 0, 0, w, h);
          var im = tg.getImageData(0, 0, w, h), d = im.data; for (var i = 0, n = w * h; i < n; i++) d[i * 4 + 3] = a[i] > 0.5 ? 255 : 0;
          cv.getContext("2d").putImageData(im, 0, 0); m.close(); card.style.opacity = "1"; HZ_MP.state.clickCut = cv; HZ_MP.emit("clickcut", { x: px, y: py });
          clearTimeout(timer); timer = setTimeout(function () { if (card) card.style.opacity = "0"; }, 6000);
        } finally { busy = false; }
      });
    } catch (err) { busy = false; throw err; }
  }
  function I() { return window.__ironoj; }
  HZ_MP.register({ id: "mp-07-click-cutout", task: "InteractiveSegmenter", mode: "IMAGE", model: "vendor/models/mp/magic_touch.tflite", options: { outputConfidenceMasks: true, outputCategoryMask: false }, every: 1e9, heavy: false,
    start: function (H) {
      task = H.live["mp-07-click-cutout"].task; cv = document.createElement("canvas"); cv.width = cv.height = 8;
      card = document.createElement("div"); card.id = "hzMpClickCut"; card.setAttribute("aria-label", "Click cut-out preview");
      card.style.cssText = "position:fixed;left:154px;bottom:14px;width:132px;height:132px;z-index:60;border-radius:18px;border:1px solid rgba(127,233,255,.35);background:rgba(8,16,26,.55);backdrop-filter:blur(14px);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 14px 40px rgba(0,0,0,.5);overflow:hidden;pointer-events:none;opacity:0;transition:opacity .4s";
      cv.style.cssText = "width:100%;height:100%;object-fit:contain"; card.appendChild(cv); document.body.appendChild(card);
      on = down; document.addEventListener("pointerdown", on, true);
    },
    stop: function (H) { document.removeEventListener("pointerdown", on, true); clearTimeout(timer); if (card) card.remove(); card = cv = task = null; H.state.clickCut = null; } });
})();
