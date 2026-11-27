/* HAMZA V3 hand inference worker (fix 01). Classic worker (MediaPipe's wasm loader needs importScripts; the ES bundle is loaded with dynamic import()). The page sends ONE frame at a time (single flight) as a transferred ImageBitmap with a monotonically
   increasing timestamp; the worker answers with plain landmark arrays. The page owns capture, preview and recording; this worker only runs the model.
   If anything here fails to start the page falls back to inference on the main thread. */
let lm = null;
function plain(r) {
  return { landmarks: r.landmarks || [], worldLandmarks: r.worldLandmarks || [],
    handedness: (r.handedness || []).map(function (h) { return h.map(function (c) { return { categoryName: c.categoryName, score: c.score }; }); }) };
}
self.onmessage = async function (e) {
  const m = e.data;
  if (m.type === "init") {
    try {
      const vision = await import(m.bundle);
      const files = await vision.FilesetResolver.forVisionTasks(m.wasm);
      const mk = function (d) { return { baseOptions: { modelAssetPath: m.model, delegate: d }, runningMode: "VIDEO", numHands: 2,
        minHandDetectionConfidence: 0.7, minHandPresenceConfidence: 0.7, minTrackingConfidence: 0.5 }; };
      let del = m.delegate || "GPU";
      try { lm = await vision.HandLandmarker.createFromOptions(files, mk(del)); }
      catch (err) { if (del === "CPU") throw err; del = "CPU"; lm = await vision.HandLandmarker.createFromOptions(files, mk("CPU")); }
      self.postMessage({ type: "ready", delegate: del });
    } catch (err) { self.postMessage({ type: "error", fatal: true, msg: String(err && err.message || err) }); }
  } else if (m.type === "frame") {
    if (!lm) { try { m.bm.close(); } catch (_) {} self.postMessage({ type: "error", id: m.id, msg: "model not ready" }); return; }
    const t0 = performance.now(); let r = null;
    try { r = lm.detectForVideo(m.bm, m.ts); }
    catch (err) { try { m.bm.close(); } catch (_) {} self.postMessage({ type: "error", id: m.id, msg: String(err && err.message || err) }); return; }
    try { m.bm.close(); } catch (_) {}
    self.postMessage({ type: "result", id: m.id, ts: m.ts, ms: performance.now() - t0, r: plain(r) });
  } else if (m.type === "close") { try { if (lm && lm.close) lm.close(); } catch (_) {} lm = null; }
};
