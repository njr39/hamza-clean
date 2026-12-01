/* BN 1 Dec 2026. Additive helper, loads beside index.html with one <script src="feed-client.js">. Does not touch existing code.
   window.ApprovalFeed: .get() latest feed, .setting(id) value (locked < draft), .draft(id,v), .undo(), .lock() (asks the brain, owner session),
   events on window: "approval-feed" (detail = feed), "approval-settings" (detail = merged values). Read-only: it never approves. */
(function () {
  var FEED = "/vendor/env/approval-os.feed.json", SET = "/vendor/env/approval-os.settings.json", DK = "approval-os.draft";
  var feed = null, defs = {}, locked = {}, hist = [];
  function draft() { try { return JSON.parse(localStorage.getItem(DK) || "{}"); } catch (_) { return {}; } }
  function merged() { var o = {}, d = draft(), k; for (k in defs) o[k] = k in d ? d[k] : defs[k]; return o; }
  function emit() { window.dispatchEvent(new CustomEvent("approval-settings", { detail: merged() })); }
  function pullSettings() { return fetch(SET, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { (j.objects || []).forEach(function (o) { defs[o.id] = o.default; }); emit(); }).catch(function () {}); }
  var sig = "";
  function pullFeed() { fetch(FEED, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { var s = JSON.stringify(j.counts) + j.at; if (s !== sig) { sig = s; feed = j; window.dispatchEvent(new CustomEvent("approval-feed", { detail: j })); } }).catch(function () {}); }
  window.ApprovalFeed = {
    get: function () { return feed; },
    setting: function (id) { return merged()[id]; },
    draft: function (id, v) { if (!(id in defs)) return false; var d = draft(); hist.push([id, d[id]]); d[id] = v; localStorage.setItem(DK, JSON.stringify(d)); emit(); return true; },
    undo: function () { var h = hist.pop(); if (!h) return false; var d = draft(); if (h[1] === undefined) delete d[h[0]]; else d[h[0]] = h[1]; localStorage.setItem(DK, JSON.stringify(d)); emit(); return true; },
    isDraft: function () { return Object.keys(draft()).length > 0; },
    lock: function () { return fetch("/api/approval-os/lock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values: draft() }) }).then(function (r) { if (r.ok) { localStorage.removeItem(DK); hist = []; pullSettings(); } return r.ok; }).catch(function () { return false; }); }
  };
  pullSettings(); pullFeed(); setInterval(pullFeed, 5000);
  window.addEventListener("message", function (e) { if (e.origin === location.origin && e.data && e.data.type === "rt.event" && e.data.event && e.data.event.target === "approval-os") pullFeed(); });
})();
