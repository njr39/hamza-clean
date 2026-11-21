// Loads three.js from the CDN only if the local copy failed to load.
if (!window.THREE) { document.write('<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"><\/script>'); }
// v1.34 the four-zone HUD is the default: stage.html carries body.wshud so the old footer never paints.
// v1.35 (Wasla, 18 Nov 2026) the fallback is no longer one silent check 1.5 s after load.
//   1. This file runs before dist/stage.js, so it records the first script errors: a throw anywhere in the joined stage
//      script stops it before the HUD module (the last file), and that used to look like "the old footer came back".
//   2. After load it asks the HUD to build again a few times (window.__hamza.hud.retry) before giving up.
//   3. If the stage script ran clean but carries no HUD module at all, the browser is holding an older cached build:
//      the two dist files are fetched fresh and the page reloads, once per tab.
//   4. Only then do the old controls return, and a small notice says why. Nothing here approves, sends or publishes.
(function () {
  var errs = [], B = window.__hudBoot = { errors: errs, state: "waiting", why: "" };
  addEventListener("error", function (e) {
    if (!e || !e.message || errs.length >= 5) return;
    errs.push(String(e.message) + " (" + String(e.filename || "").split("/").pop().split("?")[0] + ":" + (e.lineno || 0) + ")");
  });
  function hud() { try { return (window.__hamza && window.__hamza.hud) || null; } catch (e) { return null; } }
  function ok() {
    var h = hud(); if (!h) return false;
    if (!h.on && typeof h.retry === "function") { try { h.retry(); } catch (e) {} }
    if (h.on) { document.body.classList.add("wshud"); B.state = "hud"; B.why = ""; var n = document.getElementById("wsboot"); if (n) n.remove(); return true; }
    return false;
  }
  function heal() {   // an older cached build: refresh the two dist files, then reload once
    try {
      if (!/^https?:$/.test(location.protocol) || !window.fetch || sessionStorage.getItem("hamza.hudheal")) return false;
      sessionStorage.setItem("hamza.hudheal", "1"); B.state = "refreshing";
      var done = function () { location.reload(); };
      Promise.all([fetch("dist/stage.js", { cache: "reload" }), fetch("dist/stage.css", { cache: "reload" })]).then(done, done);
      return true;
    } catch (e) { return false; }
  }
  function notice(why) {
    try {
      if (document.getElementById("wsboot")) return;
      var d = document.createElement("div"), s = document.createElement("span"), r = document.createElement("button"), x = document.createElement("button");
      d.id = "wsboot"; d.setAttribute("role", "status");
      s.textContent = "The compact HUD did not load, so the old controls are shown. Reason: " + why;
      r.type = "button"; r.textContent = "Reload"; r.onclick = function () { try { sessionStorage.removeItem("hamza.hudheal"); } catch (e) {} location.reload(); };
      x.type = "button"; x.textContent = "Hide"; x.onclick = function () { d.remove(); };
      d.append(s, r, x); document.body.append(d);
    } catch (e) {}
  }
  function giveUp() {
    if (ok()) return;
    var h = hud(), why;
    if (!window.__hamza) why = "the stage script did not run" + (errs[0] ? ": " + errs[0] : ".");
    else if (!h) {
      if (!errs.length && heal()) return;
      why = errs[0] ? "the stage script stopped before the HUD module: " + errs[0] : "the stage script on this screen has no HUD module (an older build).";
    } else why = "the HUD zones did not build" + (h.why ? ": " + h.why : errs[0] ? ": " + errs[0] : ".");
    B.state = "legacy"; B.why = why;
    document.body.classList.remove("wshud"); document.body.classList.remove("wdk-on");
    try { console.warn("HAMZA HUD fallback:", why, errs); } catch (e) {}
    notice(why);
  }
  addEventListener("load", function () {
    if (ok()) return;
    [300, 1000, 2000].forEach(function (ms) { setTimeout(ok, ms); });
    setTimeout(giveUp, 3200);
  });
})();

// v1.51 (Wasla, 21 Nov 2026) BUILD WATCH. A page served by the brain (http/https) asks every 10 s whether dist/stage.js changed on disk
// (a fingerprint of the file). If it did, a small pill offers "New build ready. Reload". It never reloads by itself, so a task or a drag is never cut off.
// Not available when the file is opened by double-click (file://): there is no server to ask; reload by hand.
(function () {
  if (!/^https?:$/.test(location.protocol) || !window.fetch) return;
  var base = null, shown = false;
  function sig(t) { var h = 5381, i; for (i = 0; i < t.length; i += 7) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return t.length + ":" + h; }   // the brain sends no ETag or Last-Modified, so the file text itself is fingerprinted
  function pill() {
    if (shown) return; shown = true;
    var d = document.createElement("div"), b = document.createElement("button");
    d.id = "wsbuildwatch"; d.setAttribute("role", "status");
    d.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;display:flex;gap:10px;align-items:center;padding:8px 8px 8px 16px;border-radius:999px;background:rgba(20,38,50,.94);border:1px solid rgba(94,225,255,.45);color:#eef4f7;font:500 13px Vonca,GE,system-ui,sans-serif;box-shadow:0 12px 36px rgba(0,0,0,.5)";
    d.textContent = "New build ready";
    b.type = "button"; b.textContent = "Reload"; b.style.cssText = "min-height:36px;padding:0 16px;border-radius:999px;border:0;background:#5ee1ff;color:#05090e;font:600 13px Vonca,GE,system-ui,sans-serif;cursor:pointer";
    b.onclick = function () { location.reload(); }; d.append(b); document.body.append(d);
  }
  function poll() {
    if (document.hidden) return;
    // 21 Nov 2026: ask for the ~40-byte build id instead of the ~500 KB bundle; a brain started before this change does not serve it yet, so fall back
    fetch("dist/build-id.js", { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : fetch("dist/stage.js", { cache: "no-store" }).then(function (r2) { return r2.ok ? r2.text() : ""; }); }).then(function (t) {
      if (!t) return; var s = sig(t); if (base === null) base = s; else if (s !== base) pill();
    }).catch(function () {});
  }
  addEventListener("load", function () { poll(); setInterval(poll, 10000); });
})();
