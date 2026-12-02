/* ================= WS UX VALIDATION CARD (1 Dec 2026, Wasla) =================
   A picture strip of the stage's screens. Each step is a frame (a real picture) with a mark: ice-cyan tick = looks good,
   cobalt "!" = needs work, dashed "?" = not looked at yet. Plain words only. Data: /vendor/ux-validation/ux-validation.json.
   Lives in the main-stage chat (one message, added through the chat bridge) and on its own page. Reachable by:
     tap, keyboard arrows, voice (stage_show action "ux_validation", op: open | close | next | prev | desktop | phone | problems),
     hand (pinch-click on a frame or button, open-hand swipe left or right, fist closes).
   It is read-only: no vote, approve or send lives here. DOM calls only, no HTML from data. No camera move, no reload.
   Palette: cobalt #3A6FB0 and ice-cyan #5EE1FF / #B4DDFF on obsidian. No green, purple, gold or brown. */
(function () {
  if (window.WSUX) return;
  var BASE = "/vendor/ux-validation/", KEY = "wsux.open.v1";
  var AR = /^ar/i.test(document.documentElement.lang || navigator.language || "");
  var REDUCED = false; try { REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) {}
  var S = { data: null, i: 0, dev: "desktop", open: false, roots: [], loading: null, err: "", onClose: false, ts: 0 };
  function T(en, ar) { return AR && ar ? ar : en; }
  function $(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function svg(d) {
    var n = "http://www.w3.org/2000/svg", s = document.createElementNS(n, "svg"), p = document.createElementNS(n, "path");
    s.setAttribute("viewBox", "0 0 20 20"); s.setAttribute("width", "16"); s.setAttribute("height", "16"); s.setAttribute("aria-hidden", "true");
    p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "2.2");
    p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round"); s.appendChild(p); return s;
  }
  var ICON = { pass: "M4.5 10.5l3.5 3.5 7.5-8", needs: "M10 5v6M10 14.6v.1", unseen: "M7.6 7.6a2.5 2.5 0 1 1 3.4 2.3c-.7.4-1 .8-1 1.6M10 14.6v.1" };
  function word(m) { var w = (S.data.marks[m] || [m, m]); return T(w[0], w[1]); }
  function mark(m, big) { var b = $("span", "wsux-mk wsux-" + m + (big ? " big" : "")); b.appendChild(svg(ICON[m] || ICON.unseen)); if (big) b.appendChild($("span", "", word(m))); return b; }
  function frames() { return (S.data && S.data.frames) || []; }
  function markOf(f) { return (f.mark && (f.mark[S.dev] || f.mark.desktop)) || "unseen"; }
  function tally() { var t = { pass: 0, needs: 0, unseen: 0 }; frames().forEach(function (f) { t[markOf(f)]++; }); return t; }
  function ev(n) { try { window.dispatchEvent(new CustomEvent(n)); } catch (_) {} }
  function pic(f) { var s = f[S.dev] || ""; return s ? BASE + s : ""; }

  var CSS = ".wsux{box-sizing:border-box;width:100%;max-width:100%;color:#eef4f7;font:14px/1.45 Vonca,Inter,system-ui,sans-serif;background:rgba(20,38,50,.88);border:1px solid rgba(180,221,255,.22);border-radius:20px;padding:14px;backdrop-filter:blur(20px) saturate(145%);-webkit-backdrop-filter:blur(20px) saturate(145%);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),inset 0 -1px 0 rgba(180,221,255,.08),0 24px 60px rgba(0,0,0,.5)}" +
    ".wsux *{box-sizing:border-box}.wsux-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.wsux-k{font:600 11px 'JetBrains Mono',monospace;letter-spacing:.12em;color:#5ee1ff;text-transform:uppercase}" +
    ".wsux h3{margin:4px 0 2px;font-size:18px;font-weight:700}.wsux-sub{margin:0 0 6px;color:#dbe7ee}.wsux-st{margin:0 0 10px;padding:6px 10px;border-radius:12px;background:rgba(180,221,255,.06);color:#9fb3c2;font-size:12px}" +
    ".wsux-tl{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}.wsux-tl>span{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:0 10px;border-radius:999px;border:1px solid rgba(180,221,255,.18);font-size:12px;color:#dbe7ee}" +
    ".wsux-dv{margin-inline-start:auto;display:inline-flex;border:1px solid rgba(180,221,255,.22);border-radius:999px;overflow:hidden}.wsux-dv button{min-height:44px;min-width:44px;padding:0 14px;border:0;background:transparent;color:#9fb3c2;font:inherit;cursor:pointer}.wsux-dv button[aria-pressed=true]{background:#3a6fb0;color:#fff}" +
    ".wsux-x{min-height:44px;min-width:44px;border-radius:999px;border:1px solid rgba(180,221,255,.22);background:rgba(180,221,255,.06);color:#eef4f7;font-size:20px;cursor:pointer}" +
    ".wsux-strip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x proximity;padding:4px 2px 10px;margin:0 -2px;scrollbar-width:thin;scrollbar-color:#3a6fb0 transparent;position:relative}" +
    ".wsux-fr{position:relative;flex:0 0 auto;width:148px;scroll-snap-align:center;padding:0;border-radius:14px;border:1px solid rgba(180,221,255,.2);background:#05090e;color:#eef4f7;font:inherit;text-align:start;cursor:pointer;overflow:hidden;min-height:44px}" +
    ".wsux.ph .wsux-fr{width:84px}.wsux-fr[aria-current=true]{border-color:#5ee1ff;box-shadow:0 0 0 2px rgba(94,225,255,.35),0 10px 30px rgba(0,0,0,.5)}" +
    ".wsux-fr.needs{border-color:#3a6fb0}.wsux-fr.unseen{border-style:dashed}" +
    ".wsux-im{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;background:#0b1620}.wsux.ph .wsux-im{aspect-ratio:9/19}" +
    ".wsux-no{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:16/10;color:#9fb3c2;font-size:11px;text-align:center;padding:8px;background:repeating-linear-gradient(135deg,rgba(180,221,255,.05) 0 8px,transparent 8px 16px)}.wsux.ph .wsux-no{aspect-ratio:9/19}" +
    ".wsux-cp{display:flex;align-items:center;gap:6px;padding:6px 8px;font-size:12px;font-weight:600}.wsux-n{font:600 10px 'JetBrains Mono',monospace;color:#9fb3c2}" +
    ".wsux-fr .wsux-mk{position:absolute;top:6px;inset-inline-end:6px}" +
    ".wsux-mk{display:inline-flex;align-items:center;justify-content:center;gap:6px;width:26px;height:26px;border-radius:999px;font-size:12px;font-weight:700}.wsux-mk.big{width:auto;height:auto;min-height:30px;padding:0 12px 0 8px}" +
    ".wsux-pass{background:#5ee1ff;color:#05090e}.wsux-needs{background:#05090e;color:#9cc2ee;border:2px solid #3a6fb0}.wsux-unseen{background:rgba(5,9,14,.8);color:#b4ddff;border:2px dashed rgba(180,221,255,.6)}" +
    ".wsux-dt{margin-top:4px;padding:12px;border-radius:14px;background:rgba(180,221,255,.06);border:1px solid rgba(180,221,255,.14)}.wsux-dt h4{margin:8px 0 4px;font-size:15px}" +
    ".wsux-dt b{font:600 10px 'JetBrains Mono',monospace;letter-spacing:.12em;color:#b4ddff;text-transform:uppercase}.wsux-dt p{margin:2px 0 8px;color:#dbe7ee}" +
    ".wsux-bg{display:block;width:100%;max-height:240px;object-fit:contain;border-radius:10px;border:1px solid rgba(180,221,255,.14);background:#05090e;margin-bottom:8px}.wsux.ph .wsux-bg{max-height:300px}" +
    ".wsux-nv{display:flex;gap:8px;margin-top:6px}.wsux-nv button{flex:1;min-height:48px;border-radius:14px;border:1px solid rgba(180,221,255,.22);background:rgba(180,221,255,.08);color:#eef4f7;font:700 14px Vonca,GE,sans-serif;cursor:pointer}.wsux-nv button:disabled{opacity:.4;cursor:default}" +
    ".wsux button:focus-visible{outline:2px solid #5ee1ff;outline-offset:2px}.wsux-hint{margin:8px 0 0;font-size:11px;color:#9fb3c2}.wsux-em{padding:14px;color:#9fb3c2}" +
    ".wsux-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.hzg-uxmsg{max-width:100%!important;padding:0!important;background:none!important;border:0!important;box-shadow:none!important}" +
    "@media (prefers-reduced-motion:no-preference){.wsux-fr{transition:transform .18s ease,border-color .18s ease}.wsux-fr:hover{transform:translateY(-2px)}.wsux-dt{animation:wsuxIn .22s ease}@keyframes wsuxIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}}";
  var st = document.createElement("style"); st.id = "wsux-css"; st.textContent = CSS; document.head.appendChild(st);

  function load() {
    if (S.data) return Promise.resolve(S.data);
    if (S.loading) return S.loading;
    S.loading = fetch(BASE + "ux-validation.json?_=" + Math.floor(Date.now() / 15000), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { S.data = d; S.err = ""; S.loading = null; return d; }, function () { S.err = T("The strip could not load. Tap to try again.", "الشريط ماتحملش. دوس تاني."); S.loading = null; return null; });
    return S.loading;
  }
  function scrollTo(root) {
    var cur = root.querySelector(".wsux-fr[aria-current=true]"), sp = root.querySelector(".wsux-strip");
    if (cur && sp) { try { var left = cur.offsetLeft - (sp.clientWidth - cur.clientWidth) / 2; if (sp.scrollTo) sp.scrollTo({ left: left, behavior: REDUCED ? "auto" : "smooth" }); else sp.scrollLeft = left; } catch (_) {} }
  }
  function build(root) {
    var d = S.data; root.textContent = "";
    root.className = "wsux" + (S.dev === "phone" ? " ph" : ""); root.dir = AR ? "rtl" : "ltr";
    root.setAttribute("role", "region"); root.setAttribute("aria-label", T("UX Validation", "تجربة الشاشات"));
    if (!d) { var e = $("div", "wsux-em", S.err || T("Loading the strip…", "بحمّل الشريط…")); if (S.err) { var rb = $("button", "wsux-x", "↻"); rb.type = "button"; rb.setAttribute("aria-label", T("Try again", "جرّب تاني")); rb.onclick = function () { load().then(refresh); }; e.appendChild(rb); } root.appendChild(e); return; }
    var fr = frames(), cur = fr[S.i] || fr[0], t = tally();
    var h = $("div", "wsux-h"), tt = $("div"); tt.appendChild($("div", "wsux-k", "UX VALIDATION")); tt.appendChild($("h3", "", T(d.title, d.title_ar)));
    h.appendChild(tt);
    var dv = $("div", "wsux-dv"); dv.setAttribute("role", "group"); dv.setAttribute("aria-label", T("Screen size", "حجم الشاشة"));
    [["desktop", T("Desktop", "كمبيوتر")], ["phone", T("Phone", "موبايل")]].forEach(function (x) { var b = $("button", "", x[1]); b.type = "button"; b.setAttribute("aria-pressed", String(S.dev === x[0])); b.onclick = function () { setDev(x[0]); }; dv.appendChild(b); });
    h.appendChild(dv);
    if (S.onClose && S.open) { var x = $("button", "wsux-x", "×"); x.type = "button"; x.setAttribute("aria-label", T("Close", "اقفل")); x.onclick = function () { close(); }; h.appendChild(x); }
    root.appendChild(h);
    root.appendChild($("p", "wsux-sub", T(d.plain, d.plain_ar)));
    root.appendChild($("p", "wsux-st", T(d.status, d.status_ar)));
    var tl = $("div", "wsux-tl"); ["pass", "needs", "unseen"].forEach(function (m) { var s = $("span"); s.appendChild(mark(m)); s.appendChild(document.createTextNode(t[m] + " " + word(m))); tl.appendChild(s); }); root.appendChild(tl);
    var sp = $("div", "wsux-strip"); sp.setAttribute("role", "list");
    fr.forEach(function (f, i) {
      var m = markOf(f), b = $("button", "wsux-fr " + m); b.type = "button"; b.setAttribute("role", "listitem"); b.setAttribute("aria-current", String(i === S.i));
      b.setAttribute("aria-label", (i + 1) + ". " + T(f.label, f.label_ar) + ", " + word(m));
      var p = pic(f);
      if (p) { var im = $("img", "wsux-im"); im.src = p; im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.onerror = function () { var n = $("div", "wsux-no", T("Picture missing", "الصورة ناقصة")); if (im.parentNode) im.parentNode.replaceChild(n, im); }; b.appendChild(im); }
      else b.appendChild($("div", "wsux-no", T("No picture yet", "مفيش صورة لسه")));
      var cp = $("div", "wsux-cp"); cp.appendChild($("span", "wsux-n", String(i + 1))); cp.appendChild($("span", "", T(f.label, f.label_ar))); b.appendChild(cp); b.appendChild(mark(m));
      b.onclick = function () { go(i); }; sp.appendChild(b);
    });
    root.appendChild(sp);
    if (cur) {
      var m2 = markOf(cur), dt = $("div", "wsux-dt"), p2 = pic(cur);
      var top = $("div", "wsux-h"); top.appendChild(mark(m2, true)); top.appendChild($("span", "wsux-n", (S.i + 1) + " / " + fr.length)); dt.appendChild(top);
      dt.appendChild($("h4", "", T(cur.label, cur.label_ar)));
      if (p2) { var bg = $("img", "wsux-bg"); bg.src = p2; bg.alt = T(cur.label, cur.label_ar) + (S.dev === "phone" ? " (phone)" : " (desktop)"); bg.onerror = function () { bg.remove(); }; dt.appendChild(bg); }
      dt.appendChild($("b", "", T("What we saw", "اللي شفناه"))); dt.appendChild($("p", "", (cur.saw && (cur.saw[S.dev] || cur.saw.desktop)) || ""));
      dt.appendChild($("b", "", T("Try this", "جرّب كده"))); dt.appendChild($("p", "", cur.try || ""));
      root.appendChild(dt);
    }
    var nv = $("div", "wsux-nv"), pv = $("button", "", (AR ? "→ " : "← ") + T("Previous", "السابق")), nx = $("button", "", T("Next", "التالي") + (AR ? " ←" : " →"));
    pv.type = "button"; nx.type = "button"; pv.onclick = function () { step(-1); }; nx.onclick = function () { step(1); }; pv.disabled = fr.length < 2; nx.disabled = fr.length < 2; nv.appendChild(pv); nv.appendChild(nx); root.appendChild(nv);
    root.appendChild($("p", "wsux-hint", T("Say \"show UX validation\", or swipe an open hand to move along the strip.", "قول \"وريني تجربة الشاشات\"، أو اسحب بإيد مفتوحة عشان تتحرك.")));
    var lv = $("div", "wsux-live"); lv.setAttribute("aria-live", "polite"); lv.textContent = cur ? (S.i + 1) + ". " + T(cur.label, cur.label_ar) + ", " + word(markOf(cur)) : ""; root.appendChild(lv);
    root.tabIndex = -1;
    root.onkeydown = function (e) { if (/TEXTAREA|INPUT/.test((e.target || {}).tagName || "")) return; var k = e.key; if (k === "ArrowRight") { step(AR ? -1 : 1); e.preventDefault(); } else if (k === "ArrowLeft") { step(AR ? 1 : -1); e.preventDefault(); } else if (k === "Escape" && S.open) close(); };
    scrollTo(root);
  }
  function refresh() { S.roots = S.roots.filter(function (r) { return r.isConnected; }); S.roots.forEach(build); }
  function go(i) { var n = frames().length; if (!n) return "No frames."; S.i = (i + n) % n; refresh(); var f = frames()[S.i]; return (S.i + 1) + " of " + n + ": " + f.label + ", " + word(markOf(f)) + "."; }
  function step(d) { return go(S.i + d); }
  function setDev(v) { S.dev = v === "phone" ? "phone" : "desktop"; refresh(); return "Showing " + S.dev + " pictures."; }
  function render() { var r = $("div"); S.roots.push(r); build(r); load().then(function () { build(r); }); return r; }
  function problems() { var fr = frames(), k = -1, j; for (j = 0; j < fr.length; j++) if (markOf(fr[j]) === "needs") { k = j; break; } if (k < 0) return "Nothing marked needs work on this size."; return go(k); }

  /* the main-stage chat: one message, added through the chat bridge, shown by glasschat */
  function wrap() {
    var b = window.HZGLASS_BRIDGE; if (!b) { setTimeout(wrap, 600); return; }
    if (b.__wsux) return; b.__wsux = 1; var h = b.hamza;
    b.hamza = function () { var l = h ? h.call(b) : []; if (S.open) l = l.concat([{ me: false, t: "UX Validation", ts: S.ts || Date.now(), ux: true }]); return l.sort(function (a, c) { return (a.ts || 0) - (c.ts || 0); }); };
  }
  wrap();
  function openChat() { try { if (window.HZGLASS) { HZGLASS.open(true); HZGLASS.select("HM"); } } catch (_) {} ev("hz-glass-line"); }
  function open() {
    S.onClose = true; S.open = true; S.ts = S.ts || Date.now(); try { localStorage.setItem(KEY, String(S.ts)); } catch (_) {}
    return load().then(function () { refresh(); openChat(); setTimeout(function () { ev("hz-glass-line"); }, 150); return "UX Validation is open in the chat."; });
  }
  function close() { S.open = false; S.ts = 0; try { localStorage.removeItem(KEY); } catch (_) {} ev("hz-glass-line"); return "UX Validation closed."; }
  function swipe(d) { if (!S.open) return false; step(d); return true; }
  function voice(p) {
    var op = String((p && (p.op || p.item || p.target)) || "open").toLowerCase();
    if (/close|hide|shut/.test(op)) return close();
    if (/next|forward/.test(op)) { if (!S.open) open(); return step(1); }
    if (/prev|back|last/.test(op)) { if (!S.open) open(); return step(-1); }
    if (/phone|mobile/.test(op)) { if (!S.open) open(); return setDev("phone"); }
    if (/desk|laptop|computer/.test(op)) { if (!S.open) open(); return setDev("desktop"); }
    if (/problem|need|work|issue/.test(op)) { if (!S.open) open(); return load().then(problems); }
    open(); return "Opening UX Validation in the chat.";
  }
  var saved = null; try { saved = localStorage.getItem(KEY); } catch (_) {}
  if (saved) { S.ts = +saved || Date.now(); S.open = true; S.onClose = true; load().then(function () { refresh(); setTimeout(function () { ev("hz-glass-line"); }, 800); }); }

  window.WSUX = { render: render, open: open, close: close, step: step, go: go, swipe: swipe, voice: voice, setDev: setDev, problems: problems, state: S,
    get isOpen() { return S.open; } };
  try { window.__hamza = window.__hamza || {}; window.__hamza.uxValidation = window.WSUX; } catch (_) {}
})();
