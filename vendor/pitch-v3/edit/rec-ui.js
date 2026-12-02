/* Pitch Studio · Live Edit & Publish engine · DROP 1 · recording HUD (30 Nov 2026)
   A status chip (state, duration, mic, storage) that opens into the take panel: format, narration, the mixer with a level meter per source, and the
   list of takes (play, download, recover, remove). All of it is DOM, outside the recorded canvas, and marked data-export="exclude". */
(function () {
  "use strict";
  var css = [
    "#rcp{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));z-index:47;width:min(340px,calc(100vw - 24px));max-height:min(62vh,560px);overflow-y:auto;border-radius:18px;font:500 13px/1.35 Inter,Cairo,system-ui,sans-serif;color:var(--hz-text,#eef4f7);display:none}",
    "body.core #rcp{display:block}",
    "#rcp button{font:inherit;color:inherit;background:var(--hz-in,rgba(180,221,255,.06));border:1px solid var(--hz-line,rgba(180,221,255,.22));border-radius:12px;min-height:44px;padding:0 12px;cursor:pointer}",
    "#rcp button:hover{background:var(--hz-in2,rgba(180,221,255,.12))}",
    "#rcp button:focus-visible,#rcv button:focus-visible{outline:2px solid #5ee1ff;outline-offset:2px}",
    "#rcp button[aria-pressed=true]{border-color:#5ee1ff;background:rgba(94,225,255,.14)}",
    "#rcp button:disabled{opacity:.45;cursor:default}",
    "#rcHead{display:flex;align-items:center;gap:10px;width:100%;border:0!important;border-radius:0!important;background:none!important;text-align:left;padding:0 14px!important}",
    "#rcDot{width:10px;height:10px;border-radius:50%;background:#9fb3c2;flex:none}",
    "#rcp[data-s=RECORDING] #rcDot{background:#ff7d86;animation:rcb 1s steps(2) infinite}",
    "#rcp[data-s=PREPARING] #rcDot,#rcp[data-s=FINALIZING] #rcDot{background:#ffb454}",
    "#rcp[data-s=READY] #rcDot{background:#5ee1ff}",
    "#rcp[data-s=ERROR] #rcDot{background:#ffb454;border-radius:2px}",
    "@keyframes rcb{50%{opacity:.25}}",
    "#rcSt{font-weight:600;letter-spacing:.02em}",
    ".rcm{font-family:'JetBrains Mono',ui-monospace,monospace;font-variant-numeric:tabular-nums;font-size:12px}",
    "#rcTm{color:#eef4f7}#rcMic,#rcStor{color:#9fb3c2;white-space:nowrap}",
    "#rcMic i{display:inline-block;width:34px;height:4px;border-radius:2px;background:rgba(180,221,255,.18);vertical-align:middle;margin-left:6px;overflow:hidden}",
    "#rcMic i b{display:block;height:100%;width:0;background:#5ee1ff}",
    "#rcp[data-mic=lost] #rcMic,#rcp[data-mic=denied] #rcMic,#rcp[data-mic=muted] #rcMic{color:#ffb454}",
    "#rcBody{display:none;padding:2px 14px 12px;border-top:1px solid var(--hz-line2,rgba(180,221,255,.14))}",
    "#rcp.open #rcBody{display:block}",
    "#rcp .rr{display:flex;gap:8px;align-items:center;margin:10px 0 0;flex-wrap:wrap}",
    "#rcp .rr>span{color:#9fb3c2;min-width:74px}",
    "#rcMsg{margin:10px 0 0;color:#9fb3c2;min-height:18px}",
    "#rcp[data-s=ERROR] #rcMsg{color:#ffb454}",
    "#rcWarn{margin:8px 0 0;color:#ffb454;display:none}",
    "#rcMixB{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:10px}",
    "#rcMix{display:none;margin-top:6px}",
    "#rcp.mx #rcMix{display:block}",
    ".rsrc{display:grid;grid-template-columns:1fr auto;gap:2px 8px;align-items:center;padding:6px 0;border-top:1px solid var(--hz-line2,rgba(180,221,255,.14))}",
    ".rsrc label{color:#eef4f7;font-size:12px}",
    ".rsrc .mt{grid-column:1/3;height:5px;border-radius:3px;background:rgba(180,221,255,.14);overflow:hidden;position:relative}",
    ".rsrc .mt b{position:absolute;left:0;top:0;bottom:0;width:0;background:#5ee1ff}",
    ".rsrc .mt b.hot{background:#ffb454}.rsrc .mt b.clip{background:#ff7d86}",
    ".rsrc input[type=range]{grid-column:1/3;width:100%;accent-color:#5ee1ff;height:24px;margin:0}",
    ".rsrc button{min-height:32px!important;padding:0 10px!important;font-size:12px}",
    "#rcTk{margin-top:12px;display:flex;flex-direction:column;gap:8px;max-height:30vh;overflow:auto}",
    "#rcTk .tk{border:1px solid var(--hz-line2,rgba(180,221,255,.14));border-radius:12px;padding:8px 10px}",
    "#rcTk .tk.new{border-color:#5ee1ff}",
    "#rcTk .tn{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;overflow-wrap:anywhere}",
    "#rcTk .ti{color:#9fb3c2;font-size:12px;margin:2px 0 6px}",
    "#rcTk .tb{display:flex;gap:6px;flex-wrap:wrap}",
    "#rcTk .tb button{min-height:44px}",
    "#rcv{position:fixed;inset:0;z-index:60;background:rgba(5,9,14,.92);display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:12px}",
    "#rcv.on{display:flex}",
    "#rcv video{max-width:96vw;max-height:78vh;background:#05090E;border:1px solid var(--hz-line,rgba(180,221,255,.22));border-radius:10px}",
    "#rcv p{margin:0;color:#9fb3c2;font:12px 'JetBrains Mono',ui-monospace,monospace}",
    "#rcv button{font:500 13px Inter,Cairo,system-ui,sans-serif;min-height:44px;padding:0 18px;color:#eef4f7;background:rgba(20,38,50,.88);border:1px solid rgba(180,221,255,.22);border-radius:12px;cursor:pointer}",
    "@media (prefers-reduced-motion:reduce){#rcp[data-s=RECORDING] #rcDot{animation:none}}"
  ].join("\n");

  var P = {}, UI = { btn: null, lab: null }, openT = 0, gains = { mic: 1, video: 1, voice: 1, music: 1, effects: 1 }, mutes = {}, newId = "", rmArm = "", notice = "";
  function note(t) { notice = t || ""; }
  try { var g0 = JSON.parse(localStorage.getItem("hz-rec-mix") || "null"); if (g0) { gains = Object.assign(gains, g0.gains || {}); mutes = g0.mutes || {}; } } catch (e) {}
  function saveMix() { try { localStorage.setItem("hz-rec-mix", JSON.stringify({ gains: gains, mutes: mutes })); } catch (e) {} }
  function el(t, a, kids) { var e = document.createElement(t); for (var k in (a || {})) { if (k === "text") e.textContent = a[k]; else e.setAttribute(k, a[k]); } (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  function mmss(s) { s = Math.max(0, Math.floor(s)); return ("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2); }
  function mb(n) { return n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GB" : Math.round(n / 1048576) + " MB"; }

  function build() {
    var st = el("style", { id: "rcss" }); st.textContent = css; document.head.appendChild(st);
    var root = el("div", { id: "rcp", class: "glass", "data-export": "exclude", "data-s": "IDLE", "data-mic": "off", role: "region", "aria-label": "Recording" });
    var head = el("button", { id: "rcHead", type: "button", "aria-expanded": "false", "aria-controls": "rcBody", title: "Open the recording panel" }, [
      el("span", { id: "rcDot" }), el("b", { id: "rcSt", text: "Ready" }), el("span", { id: "rcTm", class: "rcm", text: "00:00" }),
      (function () { var m = el("span", { id: "rcMic", class: "rcm" }); m.appendChild(document.createTextNode("Mic ")); m.appendChild(document.createTextNode("")); var i = el("i"); i.appendChild(el("b")); m.appendChild(i); return m; })(),
      el("span", { id: "rcStor", class: "rcm", text: "" })]);
    var body = el("div", { id: "rcBody" });
    var f1 = el("div", { class: "rr" }, [el("span", { text: "Format" }), el("button", { type: "button", "data-f": "9:16", text: "9:16" }), el("button", { type: "button", "data-f": "16:9", text: "16:9" })]);
    var f2 = el("div", { class: "rr" }, [el("span", { text: "Narration" }), el("button", { type: "button", id: "rcNar", "aria-pressed": "true", text: "Microphone on" })]);
    var f3 = el("div", { class: "rr" }, [el("span", { text: "Hand effects" }), el("button", { type: "button", id: "rcHand", "aria-pressed": "false", text: "Not in the video" })]);
    var msg = el("p", { id: "rcMsg", role: "status", "aria-live": "polite" });
    var warn = el("p", { id: "rcWarn", role: "alert" });
    var mixB = el("button", { type: "button", id: "rcMixB", "aria-expanded": "false", "aria-controls": "rcMix" }, [el("span", { text: "Mixer" }), el("span", { class: "rcm", id: "rcMixS", text: "show" })]);
    var mix = el("div", { id: "rcMix" });
    ["mic", "video", "voice", "music", "effects"].forEach(function (n) {
      var lab = el("label", { text: (HZMixer ? HZMixer.labels[n] : n), for: "rcg-" + n });
      var mt = el("div", { class: "mt" }); mt.appendChild(el("b", { "data-m": n }));
      var mu = el("button", { type: "button", "data-mu": n, "aria-pressed": mutes[n] ? "true" : "false", text: "Mute", "aria-label": "Mute " + (HZMixer ? HZMixer.labels[n] : n) });
      var rg = el("input", { type: "range", id: "rcg-" + n, min: "0", max: "150", step: "5", value: String(Math.round(gains[n] * 100)), "aria-label": (HZMixer ? HZMixer.labels[n] : n) + " level" });
      rg.dataset.g = n;
      var blk = el("div", { class: "rsrc" }); blk.appendChild(lab); blk.appendChild(mu); blk.appendChild(mt); blk.appendChild(rg); mix.appendChild(blk);
    });
    var mon = el("div", { class: "rr" }, [el("span", { text: "Speakers" }), el("button", { type: "button", id: "rcMon", "aria-pressed": "false", text: "Hear the video" })]);
    var tk = el("div", { id: "rcTk" });
    [f1, f2, f3, msg, warn, mixB, mix, mon, tk].forEach(function (x) { body.appendChild(x); });
    root.appendChild(head); root.appendChild(body); document.body.appendChild(root);
    var pv = el("div", { id: "rcv", "data-export": "exclude", role: "dialog", "aria-label": "Take playback" });
    pv.appendChild(el("video", { controls: "", playsinline: "", preload: "metadata" })); pv.appendChild(el("p", { id: "rcvI" })); pv.appendChild(el("button", { type: "button", id: "rcvX", text: "Close" }));
    document.body.appendChild(pv);
    P = { root: root, head: head, body: body, msg: msg, warn: warn, mix: mix, mixB: mixB, tk: tk, nar: f2.querySelector("#rcNar"), hand: f3.querySelector("#rcHand"), mon: mon.querySelector("#rcMon"), pv: pv, vid: pv.querySelector("video"), vi: pv.querySelector("#rcvI"),
      st: root.querySelector("#rcSt"), tm: root.querySelector("#rcTm"), mic: root.querySelector("#rcMic"), micb: root.querySelector("#rcMic b"), stor: root.querySelector("#rcStor"), fm: [].slice.call(f1.querySelectorAll("button")) };
    head.onclick = function () { toggleOpen(); };
    mixB.onclick = function () { var o = !root.classList.contains("mx"); root.classList.toggle("mx", o); mixB.setAttribute("aria-expanded", o); root.querySelector("#rcMixS").textContent = o ? "hide" : "show"; };
    P.fm.forEach(function (b) { b.onclick = function () { HZRec.setOptions({ fmt: b.dataset.f }); }; });
    P.hand.onclick = function () { HZRec.setOptions({ hands: !HZRec.options.hands }); };
    P.nar.onclick = function () { HZRec.setOptions({ narration: !HZRec.options.narration }); };
    P.mon.onclick = function () { var on = P.mon.getAttribute("aria-pressed") !== "true"; P.mon.setAttribute("aria-pressed", on); if (HZMixer.ready) HZMixer.monitorVideo(on); else P.mon._want = on; };
    mix.addEventListener("input", function (e) { var n = e.target.dataset && e.target.dataset.g; if (!n) return; gains[n] = e.target.value / 100; saveMix(); applyMix(); });
    mix.addEventListener("click", function (e) { var n = e.target.dataset && e.target.dataset.mu; if (!n) return; mutes[n] = !mutes[n]; e.target.setAttribute("aria-pressed", !!mutes[n]); saveMix(); applyMix(); });
    P.vid.addEventListener("ended", function () { });
    pv.querySelector("#rcvX").onclick = closePlay;
    addEventListener("keydown", function (e) { if (e.key === "Escape" && pv.classList.contains("on")) { e.stopPropagation(); closePlay(); } }, true);
  }
  function toggleOpen(v) { var o = v == null ? !P.root.classList.contains("open") : v; P.root.classList.toggle("open", o); P.head.setAttribute("aria-expanded", o); if (o) refreshTakes(); }
  function applyMix() {
    if (!window.HZMixer || !HZMixer.ready) return;
    HZMixer.names.forEach(function (n) { HZMixer.set(n, { gain: gains[n], mute: !!mutes[n] }); });
    if (P.mon._want != null) { HZMixer.monitorVideo(P.mon._want); P.mon._want = null; }
  }
  function openPlay(d) {
    P.vid.pause(); P.vid.src = d.url; P.vi.textContent = d.name + "  ·  " + d.w + "x" + d.h + "  ·  " + mmss(d.dur) + "  ·  " + mb(d.bytes) + "  ·  " + d.ext.toUpperCase();
    P.pv.classList.add("on"); P.vid.load(); P.vid.play().catch(function () {}); P.pv.querySelector("#rcvX").focus();
  }
  function closePlay() { P.vid.pause(); P.vid.removeAttribute("src"); P.vid.load(); P.pv.classList.remove("on"); }

  function renderTakes(list) {
    P.tk.textContent = "";
    if (!list.length) { P.tk.appendChild(el("p", { class: "ti", text: "No takes yet. They are saved on this device." })); return; }
    list.forEach(function (t) {
      var row = el("div", { class: "tk" + (t.id === newId ? " new" : "") });
      row.appendChild(el("div", { class: "tn", text: t.name }));
      row.appendChild(el("div", { class: "ti", text: [t.fmt, mmss(t.dur) + (t.recoverable ? " approx." : ""), mb(t.bytes), t.ext.toUpperCase(), t.recoverable ? "interrupted" : (t.status === "recovered" ? "recovered" : "")].filter(Boolean).join("  ·  ") }));
      var bar = el("div", { class: "tb" });
      var play = el("button", { type: "button", text: t.recoverable ? "Recover and play" : "Play" });
      var dl = el("button", { type: "button", text: t.recoverable ? "Recover and download" : "Download" });
      var rm = el("button", { type: "button", text: rmArm === t.id ? "Remove: tap again" : "Remove" });
      play.onclick = function () { play.disabled = true; (t.recoverable ? HZRec.recover(t.id) : HZRec.open(t.id)).then(openPlay, function (e) { note(e.message); }).then(function () { play.disabled = false; }); };
      dl.onclick = function () { dl.disabled = true; (t.recoverable ? HZRec.recover(t.id).then(function () { return HZRec.download(t.id); }) : HZRec.download(t.id)).catch(function (e) { note(e.message); }).then(function () { dl.disabled = false; }); };
      rm.onclick = function () { if (rmArm !== t.id) { rmArm = t.id; rm.textContent = "Remove: tap again"; setTimeout(function () { if (rmArm === t.id) { rmArm = ""; rm.textContent = "Remove"; } }, 3000); return; } rmArm = ""; HZRec.remove(t.id); };
      [play, dl, rm].forEach(function (b) { bar.appendChild(b); }); row.appendChild(bar); P.tk.appendChild(row);
    });
  }
  function refreshTakes() { HZRec.takes().then(renderTakes, function () { renderTakes([]); }); }

  function paint() {
    var i = HZRec.info(), s = i.state;
    P.root.dataset.s = s; P.root.dataset.mic = i.mic;
    var label = { IDLE: "Ready", PREPARING: "Preparing", RECORDING: "Recording", FINALIZING: "Saving", READY: "Take ready", ERROR: "Stopped" }[s];
    P.st.textContent = label; P.tm.textContent = mmss(i.dur);
    P.mic.firstChild.nodeValue = "Mic " + ({ off: i.narration ? "idle" : "off", live: "live", muted: "muted", lost: "lost", denied: "blocked" }[i.mic] || "");
    var free = i.storage && i.storage.free; P.stor.textContent = free != null && isFinite(free) ? mb(Math.max(0, free)) + " free" : "";
    P.stor.style.color = free != null && free < 600 * 1048576 ? "#ffb454" : "";
    P.msg.textContent = notice || i.msg || (s === "IDLE" ? "Records the stage with captions at a fixed size. Controls, prompter and hand dots are not in the picture." : "");
    var busy = s === "PREPARING" || s === "RECORDING" || s === "FINALIZING";
    P.fm.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.f === i.fmt); b.disabled = busy; });
    P.nar.setAttribute("aria-pressed", i.narration); P.nar.textContent = i.narration ? "Microphone on" : "Microphone off"; P.nar.disabled = busy;
    P.hand.setAttribute("aria-pressed", i.hands); P.hand.textContent = i.hands ? "In the video" : "Not in the video"; P.hand.disabled = busy;
    var w = "";
    if (s === "RECORDING" && i.hidden) w = "This tab is in the background. The picture is paused until you come back.";
    else if (s === "RECORDING" && i.pending > 12) w = "The disk is slow. The take is still writing.";
    else if (s === "RECORDING" && !i.narration) w = "Narration is off: no voice is being recorded.";
    P.warn.textContent = w; P.warn.style.display = w ? "block" : "none";
    if (UI.btn) {
      UI.btn.classList.toggle("rec", s === "RECORDING"); UI.btn.setAttribute("aria-pressed", s === "RECORDING");
      UI.btn.disabled = s === "PREPARING" || s === "FINALIZING";
      if (UI.lab) UI.lab.textContent = s === "RECORDING" ? mmss(i.dur) : s === "PREPARING" ? "Preparing" : s === "FINALIZING" ? "Saving" : "Record";
      UI.btn.title = s === "RECORDING" ? "Stop recording" : "Record the stage (" + i.fmt + ") with captions and save the take";
    }
  }
  function meters() {
    var L = window.HZMixer && HZMixer.ready ? HZMixer.levels() : null, s = HZRec.state;
    var live = L && (s === "RECORDING" || s === "PREPARING");
    [].forEach.call(P.mix.querySelectorAll("[data-m]"), function (b) {
      var n = b.dataset.m, v = live && L[n] ? L[n] : null, db = v ? v.db : -120, pk = v ? 20 * Math.log10(Math.max(v.peak, 1e-6)) : -120;
      b.style.width = Math.max(0, Math.min(100, (db + 60) / 60 * 100)) + "%";
      b.className = pk > -1.5 ? "clip" : db > -9 ? "hot" : "";
    });
    P.micb.style.width = live && L.mic ? Math.max(0, Math.min(100, (L.mic.db + 60) / 60 * 100)) + "%" : "0";
  }

  window.HZRecUI = {
    mount: function (o) {
      UI.btn = o.button; UI.lab = o.label;
      if (!P.root) build();
      HZRec.on(function (ev) {
        if (ev.type === "state") {
          note("");
          if (ev.state === "RECORDING") { applyMix(); toggleOpen(false); }
          if (ev.state === "READY") { newId = HZRec.last && HZRec.last.id; toggleOpen(true); }
          if (ev.state === "ERROR") { toggleOpen(true); }
        }
        if (ev.type === "takes") refreshTakes();
        paint();
      });
      UI.btn.onclick = function () {
        var s = HZRec.state;
        if (s === "RECORDING") HZRec.stop();
        else if (s === "IDLE" || s === "READY" || s === "ERROR") { newId = ""; HZRec.start(); }
      };
      setInterval(function () { if (!document.hidden) { paint(); meters(); } }, 120);
      paint(); HZRec.estimate().then(paint, function () {});
      /* a take that was still recording when the page closed or reloaded is offered back */
      setTimeout(function () {
        HZRec.takes().then(function (l) {
          var r = l.filter(function (t) { return t.recoverable; });
          if (r.length) { renderTakes(l); toggleOpen(true); note("A take was interrupted (" + mmss(r[0].dur) + " saved). Recover it below."); }
        }, function () {});
      }, 1200);
    },
    open: toggleOpen, play: openPlay
  };
})();
