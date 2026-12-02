/* Room widget tabs (BN, 2 Dec 2026, Batch L). Hot module: swapped in place, no reload.
   Registry: world.json environments[].tabs (arrives with every "world" event) and vendor/env/core.settings.json (Core, and the default for any room without its own).
   Each entry: {id, kind: group-chat|crew|status|files, slot: chat|persona|output|files (the widget's tab key), label, order, enabled}.
   It only relabels, reorders and shows/hides the widget's existing tab buttons. It touches no model, no camera, no approval control. */
HZ_HOT("hz-room-tabs", function (ctx, prev) {
  var DEFAULT = [
    { id: "chat", kind: "group-chat", slot: "chat", label: "Group chat", order: 1, enabled: true },
    { id: "crew", kind: "crew", slot: "persona", label: "Crew", order: 2, enabled: true },
    { id: "status", kind: "status", slot: "output", label: "Status", order: 3, enabled: true },
    { id: "files", kind: "files", slot: "files", label: "Files", order: 4, enabled: true }];
  var envs = prev && prev.state ? prev.state.envs : {}, core = prev && prev.state ? prev.state.core : null, mo = null, raf = 0, timer = 0, dead = false, lastSig = "";
  var Q = function (s, r) { return (r || document).querySelector(s); };
  function clean(list) { return (Array.isArray(list) ? list : []).filter(function (t) { return t && /^(chat|persona|output|files)$/.test(t.slot); })
    .map(function (t) { return { id: String(t.id || t.slot), kind: String(t.kind || ""), slot: t.slot, label: String(t.label || t.id || t.slot).slice(0, 24), order: +t.order || 99, enabled: t.enabled !== false }; })
    .sort(function (a, b) { return a.order - b.order; }); }
  function ingest(world) { if (!world || !Array.isArray(world.environments)) return; var m = {};
    world.environments.forEach(function (e) { var t = clean(e.tabs); m[String(e.id || e.name)] = t; if (e.name) m["name:" + String(e.name).toLowerCase()] = t; }); envs = m; schedule(); }
  function loadCore() { fetch("vendor/env/core.settings.json?v=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (j && j.roomTabs) { core = clean(j.roomTabs.tabs); schedule(); } }).catch(function () {}); }
  function loadWorld() { fetch("api/world?v=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(ingest).catch(function () {}); }
  function room() { var root = Q(".hzg.hzb"); if (!root || !root.classList.contains("hz-envroom")) return ""; var t = Q(".hze-tab.on", Q(".hzg-rooms", root) || root); return t ? String(t.textContent || "").trim() : ""; }
  function tabsFor(name) { var n = String(name || "").toLowerCase(); if (!n || n === "core") return core || DEFAULT;
    return envs["name:" + n] || envs[n] || envs[n.replace(/[^a-z0-9]+/g, "-")] || core || DEFAULT; }
  function apply() { raf = 0; if (dead) return; var root = Q(".hzg.hzb"), bar = root && Q(".hzg-tabs", root); if (!bar) return;
    var list = tabsFor(room()), by = {}; list.forEach(function (t) { by[t.slot] = t; });
    var first = null;
    [].forEach.call(bar.children, function (b) { var t = by[b.dataset && b.dataset.t]; if (!t) return;
      if (b.textContent !== t.label) b.textContent = t.label;
      var hide = !t.enabled; if (b.hidden !== hide) b.hidden = hide; b.style.display = hide ? "none" : "";
      var o = String(t.order); if (b.style.order !== o) b.style.order = o; b.setAttribute("data-room-tab", t.id);
      if (!hide && (!first || t.order < first.order)) first = t; });
    var on = Q(".hzg-tab.on", bar);
    if (on && on.hidden && first && window.HZRT && window.HZRT.tab) { try { window.HZRT.tab(first.slot); } catch (e) {} }
    lastSig = list.map(function (t) { return t.id + t.label + t.order + t.enabled; }).join("|"); }
  function schedule() { if (!raf && !dead) raf = requestAnimationFrame(apply); }
  function onWorld(e) { ingest(e && e.detail); }
  window.addEventListener("hz-world", onWorld);
  var root = Q(".hzg.hzb"); if (root && window.MutationObserver) { mo = new MutationObserver(schedule); mo.observe(root, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true }); }
  if (!Object.keys(envs).length) loadWorld(); if (!core) loadCore();
  timer = setInterval(schedule, 2500); schedule();
  return {
    update: function () {},
    state: function () { return { envs: envs, core: core }; },
    dispose: function () { dead = true; clearInterval(timer); if (raf) cancelAnimationFrame(raf); if (mo) mo.disconnect(); window.removeEventListener("hz-world", onWorld);
      var bar = Q(".hzg-tabs"); if (bar) [].forEach.call(bar.children, function (b) { var d = DEFAULT.filter(function (t) { return t.slot === (b.dataset && b.dataset.t); })[0];
        if (d) { b.hidden = false; b.style.display = ""; b.style.order = ""; b.removeAttribute("data-room-tab"); b.textContent = { chat: "Chat", persona: "Persona", output: "Output", files: "Files" }[d.slot]; } }); },
    exports: { version: 1, tabsFor: tabsFor, current: function () { return { room: room(), tabs: tabsFor(room()), sig: lastSig }; }, refresh: function () { loadWorld(); loadCore(); } }
  };
});
