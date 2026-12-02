/* HAMZA LIVE RUNTIME, spatial panel layer (HAMZA-CORE-RUNTIME-001 sections 4 and 7). WS (Wasla), 28 Nov 2026.
   Joined into vendor/env/hamza-runtime.js by scripts/bn-build-runtime-env.mjs, before the scene. It exposes globalThis.WSPANELS.host, which the scene
   mirrors every panel.mount / panel.update / panel.unmount into, so each panel is both a 3D card on a plate (Banna) and a frosted DOM card (this file).
   Scene-DOM exception: scenes normally stay off the DOM. This layer is the contract's "dashboard" surface, so it opens one fixed dock and nothing else.
   HARD RULES: the back-end payload is already sanitised by the core (allowlist, plain text, token names). This file adds a second wall:
   - nodes are built with createElement + textContent only. No innerHTML, no insertAdjacentHTML, no eval, no style strings, no hrefs from a payload.
   - colour is a data-tone attribute from a fixed token list. A numeric percent is the only value written to style, clamped 0..100.
   - updates patch only the text nodes / attributes that changed. Focus, scroll, collapsed state, tweak drafts and the reticle survive an update.
   Palette: cyan #5ee1ff, ice #b4ddff, cobalt #3a6fb0, surface #142632, amber only for "waiting", red only for "blocked". Cairo for Arabic, JetBrains Mono for numbers.
   Voice and gesture: window.__hamza.panels({op,id,...}) is the voice hook (same pattern as __hamza.tweaks). Every control is a real <button>, so the hand
   pinch-click (document.elementFromPoint) presses it. Lock needs a trusted click and is unreachable from voice or the hook. */
(function () {
  'use strict';
  if (globalThis.WSPANELS && globalThis.WSPANELS.version >= 1) return;
  var doc = globalThis.document; if (!doc) { globalThis.WSPANELS = { version: 1, host: { mount: function () { return null; }, update: function () {}, unmount: function () {} }, noDom: true }; return; }

  var TONES = ['text', 'dim', 'cyan', 'ice', 'cobalt', 'surface', 'waiting', 'blocked'];
  var SIZES = ['compact', 'regular', 'large'];
  var COMPONENTS = ['text', 'stat', 'barlist', 'donut', 'flow', 'compare', 'quote', 'media', 'model', 'agentchip', 'progress', 'status'];
  var panels = new Map(), dock = null, tweak = null, selected = null, counters = { mounts: 0, updates: 0, unmounts: 0, rejected: 0, domWrites: 0 };
  var reduced = !!(globalThis.matchMedia && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- CSS: injected once, a plain <style> from this file, never from a payload ---------- */
  var CSS = [
    '#wsp-dock{position:fixed;z-index:60;inset-inline:0;bottom:0;display:flex;flex-direction:row;gap:10px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));overflow-x:auto;overflow-y:hidden;scroll-snap-type:x proximity;pointer-events:none;-webkit-overflow-scrolling:touch;font-family:Inter,system-ui,sans-serif;color:#eef4f7}',
    '#wsp-dock:empty{display:none}',
    '#wsp-dock .wsp{pointer-events:auto;flex:0 0 min(78vw,300px);scroll-snap-align:start;position:relative;box-sizing:border-box;padding:12px 14px 14px;border-radius:20px;background:rgba(20,38,50,.88);border:1px solid rgba(180,221,255,.22);',
    'backdrop-filter:blur(20px) saturate(145%);-webkit-backdrop-filter:blur(20px) saturate(145%);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),inset 0 -1px 0 rgba(180,221,255,.08),0 24px 60px rgba(0,0,0,.58),0 4px 16px rgba(0,0,0,.35);',
    'max-height:44vh;overflow:auto;overscroll-behavior:contain;transition:opacity .6s ease,transform .6s cubic-bezier(.2,.8,.2,1),border-color .25s}',
    '#wsp-dock .wsp.in{opacity:0;transform:translateY(12px) scale(.97)}',
    '#wsp-dock .wsp.out{opacity:0;transform:scale(.96);transition-duration:.45s}',
    '#wsp-dock .wsp.compact{flex-basis:min(62vw,230px);font-size:12px}#wsp-dock .wsp.large{flex-basis:min(88vw,380px);font-size:15px}',
    '#wsp-dock .wsp[data-tone=text]{--t:#eef4f7}#wsp-dock .wsp[data-tone=dim]{--t:#9fb3c2}#wsp-dock .wsp[data-tone=cyan]{--t:#5ee1ff}#wsp-dock .wsp[data-tone=ice]{--t:#b4ddff}',
    '#wsp-dock .wsp[data-tone=cobalt]{--t:#3a6fb0}#wsp-dock .wsp[data-tone=surface]{--t:#b4ddff}#wsp-dock .wsp[data-tone=waiting]{--t:#ffb454}#wsp-dock .wsp[data-tone=blocked]{--t:#ff7d86}',
    '#wsp-dock .wsp{--t:#5ee1ff}',
    '#wsp-dock .wsp .k{font:600 10px/1 "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--t);margin:0 0 6px}',
    '#wsp-dock .wsp .h{font:600 15px/1.25 Inter,Cairo,sans-serif;margin:0 0 6px;color:#eef4f7}',
    '#wsp-dock .wsp .p{font:400 13px/1.45 Inter,Cairo,sans-serif;color:#9fb3c2;margin:0 0 6px;overflow-wrap:anywhere}',
    '#wsp-dock .wsp .n{font:600 28px/1.1 "JetBrains Mono",monospace;color:var(--t);margin:2px 0}',
    '#wsp-dock .wsp [lang=ar],#wsp-dock .wsp[dir=rtl]{font-family:Cairo,Inter,sans-serif}',
    '#wsp-dock .wsp .row{display:flex;align-items:center;gap:8px;margin:5px 0;font-size:12px}#wsp-dock .wsp .row .l{flex:1 1 40%;min-width:0;overflow-wrap:anywhere}',
    '#wsp-dock .wsp .bar{flex:2 1 40%;height:6px;border-radius:3px;background:rgba(180,221,255,.14);overflow:hidden}',
    '#wsp-dock .wsp .bar i{display:block;height:100%;width:calc(var(--pc,0)*1%);background:var(--t);border-radius:3px;transition:width .6s ease}',
    '#wsp-dock .wsp .v{font:500 12px "JetBrains Mono",monospace;color:var(--t)}',
    '#wsp-dock .wsp .ring{width:84px;height:84px;border-radius:50%;margin:4px 0;background:conic-gradient(var(--t) calc(var(--pc,0)*1%),rgba(180,221,255,.14) 0);display:grid;place-items:center;transition:background .6s}',
    '#wsp-dock .wsp .ring b{width:62px;height:62px;border-radius:50%;background:#142632;display:grid;place-items:center;font:600 16px "JetBrains Mono",monospace;color:#eef4f7}',
    '#wsp-dock .wsp .step{display:flex;gap:8px;align-items:center;margin:4px 0;font-size:12px}#wsp-dock .wsp .step:before{content:"";width:8px;height:8px;border-radius:50%;background:var(--t);flex:none}',
    '#wsp-dock .wsp .q{font:italic 400 15px/1.45 Inter,Cairo,sans-serif;border-inline-start:2px solid var(--t);padding-inline-start:10px;margin:4px 0;color:#eef4f7}',
    '#wsp-dock .wsp .chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid var(--t);font:600 11px "JetBrains Mono",monospace;color:var(--t)}',
    '#wsp-dock .wsp .k,#wsp-dock .wsp .h{padding-inline-end:96px}',
    '#wsp-dock .wsp .tools{position:absolute;inset-block-start:8px;inset-inline-end:8px;display:flex;gap:4px}',
    '#wsp-dock .wsp button{min-width:44px;min-height:44px;border-radius:12px;border:1px solid rgba(180,221,255,.22);background:rgba(180,221,255,.06);color:#eef4f7;font:500 12px Inter,Cairo,sans-serif;cursor:pointer;padding:0 10px}',
    '#wsp-dock .wsp .tools button{min-width:44px;min-height:44px;font-size:14px;line-height:1}',
    '#wsp-dock .wsp button:hover,#wsp-dock .wsp button.hz-gesture-hover,#wsp-dock .wsp button:focus-visible{border-color:#5ee1ff;outline:none}',
    '#wsp-dock .wsp.sel:before,#wsp-dock .wsp.sel:after{content:"";position:absolute;width:14px;height:14px;pointer-events:none;border:2px solid #5ee1ff}',
    '#wsp-dock .wsp.sel:before{inset-block-start:-5px;inset-inline-start:-5px;border-inline-end:0;border-block-end:0;border-start-start-radius:6px}',
    '#wsp-dock .wsp.sel:after{inset-block-end:-5px;inset-inline-end:-5px;border-inline-start:0;border-block-start:0;border-end-end-radius:6px}',
    '#wsp-dock .wsp .rt{position:absolute;inset-block-start:-5px;inset-inline-end:-5px;width:14px;height:14px;border:2px solid #5ee1ff;border-inline-start:0;border-block-end:0;display:none;border-start-end-radius:6px;pointer-events:none}',
    '#wsp-dock .wsp .rb{position:absolute;inset-block-end:-5px;inset-inline-start:-5px;width:14px;height:14px;border:2px solid #5ee1ff;border-inline-end:0;border-block-start:0;display:none;border-end-start-radius:6px;pointer-events:none}',
    '#wsp-dock .wsp.sel .rt,#wsp-dock .wsp.sel .rb{display:block}',
    '#wsp-dock .wsp .note{font:500 11px Inter,sans-serif;color:#b4ddff;margin-top:6px;padding:6px 10px;border-radius:999px;background:rgba(94,225,255,.1);border:1px solid rgba(94,225,255,.3)}',
    '#wsp-dock .wsp .note[hidden]{display:none}',
    '#wsp-tw{position:fixed;z-index:61;inset-inline:12px;bottom:12px;max-width:340px;box-sizing:border-box;padding:14px;border-radius:20px;background:rgba(20,38,50,.94);border:1px solid rgba(180,221,255,.22);backdrop-filter:blur(20px) saturate(145%);-webkit-backdrop-filter:blur(20px) saturate(145%);',
    'box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 24px 60px rgba(0,0,0,.58);color:#eef4f7;font:13px Inter,Cairo,sans-serif;display:none}#wsp-tw.show{display:block}',
    '#wsp-tw header{display:flex;align-items:center;gap:8px;margin-bottom:10px}#wsp-tw header b{flex:1;font-size:14px}#wsp-tw header span{font:600 10px "JetBrains Mono",monospace;color:#5ee1ff;letter-spacing:.1em}',
    '#wsp-tw label{display:block;font:600 10px "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:#9fb3c2;margin:10px 0 4px}',
    '#wsp-tw input[type=text]{width:100%;box-sizing:border-box;min-height:44px;border-radius:12px;border:1px solid rgba(180,221,255,.22);background:rgba(180,221,255,.06);color:#eef4f7;padding:0 12px;font:inherit}',
    '#wsp-tw .sw{display:flex;gap:8px;flex-wrap:wrap}#wsp-tw .sw button{min-width:44px;min-height:44px}',
    '#wsp-tw button{border-radius:12px;border:1px solid rgba(180,221,255,.22);background:rgba(180,221,255,.06);color:#eef4f7;font:500 12px Inter,Cairo,sans-serif;cursor:pointer;padding:0 12px;min-height:44px}',
    '#wsp-tw button[aria-pressed=true]{border-color:#5ee1ff;background:rgba(94,225,255,.14)}#wsp-tw button:hover,#wsp-tw button.hz-gesture-hover,#wsp-tw button:focus-visible,#wsp-tw input:focus-visible{border-color:#5ee1ff;outline:none}',
    '#wsp-tw .foot{display:flex;gap:8px;margin-top:12px}#wsp-tw .tip{font-size:11px;color:#b4ddff;margin-top:8px;min-height:14px}',
    '@media (min-width:900px){#wsp-dock{inset-inline-start:auto;inset-block-start:76px;bottom:12px;width:320px;flex-direction:column;overflow-x:hidden;overflow-y:auto;padding:0 12px 0 0}#wsp-dock .wsp{flex:0 0 auto;max-height:none}#wsp-tw{inset-inline-start:auto;inset-inline-end:344px;bottom:16px}}',
    '@media (prefers-reduced-motion:reduce){#wsp-dock .wsp,#wsp-dock .bar i,#wsp-dock .ring{transition:none}}'
  ].join('\n');

  function ensureDock() {
    if (dock && dock.isConnected) return dock; if (!doc.body) return null;
    if (!doc.getElementById('wsp-css')) { var st = doc.createElement('style'); st.id = 'wsp-css'; st.textContent = CSS; (doc.head || doc.body).appendChild(st); }
    dock = doc.getElementById('wsp-dock'); if (!dock) { dock = doc.createElement('div'); dock.id = 'wsp-dock'; dock.setAttribute('role', 'region'); dock.setAttribute('aria-label', 'Live panels'); doc.body.appendChild(dock); }
    return dock;
  }

  /* ---------- tiny node helpers: textContent only, and only when the value changed ---------- */
  function el(tag, cls) { var n = doc.createElement(tag); if (cls) n.className = cls; return n; }
  function setText(n, s) { s = s == null ? '' : String(s); if (n.textContent !== s) { n.textContent = s; counters.domWrites++; } autoDir(n, s); }
  var AR = /[؀-ۿݐ-ݿࢠ-ࣿ]/;
  function autoDir(n, s) { n.setAttribute('dir', 'auto'); if (AR.test(s)) { if (n.getAttribute('lang') !== 'ar') n.setAttribute('lang', 'ar'); } else if (n.hasAttribute('lang')) n.removeAttribute('lang'); }
  function setPct(n, v) { v = Math.max(0, Math.min(100, Number(v) || 0)); var s = String(Math.round(v * 10) / 10); if (n.getAttribute('data-pc') !== s) { n.setAttribute('data-pc', s); n.style.setProperty('--pc', s); counters.domWrites++; } }
  function show(n, on) { if (on && n.hidden) n.hidden = false; if (!on && !n.hidden) n.hidden = true; }

  /* ---------- the registry: one renderer per allowlisted component. create() builds the skeleton once; patch() edits in place. ---------- */
  var R = {};
  function head(s, f) { return { k: f.k, h: f.h, p: f.p }; }
  function frame(body) {   // common slots every component has: kicker, title, plain line
    var k = el('p', 'k'), h = el('h3', 'h'), p = el('p', 'p'); body.append(k, h, p); return { k: k, h: h, p: p };
  }
  function common(f, s, kdefault) { setText(f.k, s.kicker || kdefault); setText(f.h, s.title || ''); show(f.h, !!s.title); setText(f.p, s.text || s.note || ''); show(f.p, !!(s.text || s.note)); }
  function listRows(box, items, mk, patch) {   // keyed by index; adds or removes only the tail, patches the rest
    items = items || []; while (box.children.length > items.length) box.lastChild.remove();
    for (var i = 0; i < items.length; i++) { var r = box.children[i]; if (!r) { r = mk(); box.appendChild(r); } patch(r, items[i]); }
  }
  function itemLabel(it) { return typeof it === 'string' ? it : it.label; }
  function itemVal(it) { return typeof it === 'string' ? '' : it.value; }

  R.text = { create: function (b) { var f = frame(b); return { f: f }; }, patch: function (c, s) { common(c.f, s, 'TEXT'); } };
  R.stat = { create: function (b) { var f = frame(b), n = el('div', 'n'), l = el('p', 'p'); b.append(n, l); return { f: f, n: n, l: l }; }, patch: function (c, s) { common(c.f, s, 'STAT'); setText(c.n, s.value || (s.percent != null ? Math.round(s.percent) + '%' : '')); setText(c.l, s.label || ''); show(c.l, !!s.label); } };
  R.barlist = { create: function (b) { var f = frame(b), box = el('div', 'rows'); b.append(box); return { f: f, box: box }; }, patch: function (c, s) { common(c.f, s, 'BARS');
    var mx = 0; (s.items || []).forEach(function (it) { var v = Number(itemVal(it)); if (v > mx) mx = v; });
    listRows(c.box, s.items, function () { var r = el('div', 'row'), l = el('span', 'l'), bar = el('span', 'bar'), i = el('i'), v = el('span', 'v'); bar.appendChild(i); r.append(l, bar, v); r._l = l; r._i = i; r._bar = bar; r._v = v; return r; },
      function (r, it) { setText(r._l, itemLabel(it)); var v = Number(itemVal(it)); setText(r._v, itemVal(it)); setPct(r._bar, mx > 0 && isFinite(v) ? v / mx * 100 : 0); r._i.style.setProperty('--pc', r._bar.getAttribute('data-pc')); }); } };
  R.donut = { create: function (b) { var f = frame(b), ring = el('div', 'ring'), c = el('b'); ring.appendChild(c); var l = el('p', 'p'); b.append(ring, l); ring.setAttribute('role', 'img'); return { f: f, ring: ring, c: c, l: l }; },
    patch: function (c, s) { common(c.f, s, 'DONUT'); setPct(c.ring, s.percent || 0); setText(c.c, Math.round(s.percent || 0) + '%'); c.ring.setAttribute('aria-label', (s.label || 'value') + ' ' + Math.round(s.percent || 0) + '%'); setText(c.l, s.label || ''); show(c.l, !!s.label); } };
  R.flow = { create: function (b) { var f = frame(b), box = el('div'); b.append(box); return { f: f, box: box }; }, patch: function (c, s) { common(c.f, s, 'FLOW');
    listRows(c.box, s.steps || s.items, function () { return el('div', 'step'); }, function (r, it) { setText(r, itemLabel(it)); }); } };
  R.compare = { create: function (b) { var f = frame(b), box = el('div'); b.append(box); return { f: f, box: box }; }, patch: function (c, s) { common(c.f, s, 'COMPARE');
    listRows(c.box, (s.items || []).slice(0, 2), function () { var r = el('div', 'row'), l = el('b', 'l'), v = el('span', 'p'); r.append(l, v); r._l = l; r._v = v; return r; }, function (r, it) { setText(r._l, itemLabel(it)); setText(r._v, itemVal(it)); }); } };
  R.quote = { create: function (b) { var f = frame(b), q = el('blockquote', 'q'); q.style.margin = '4px 0'; b.append(q); return { f: f, q: q }; }, patch: function (c, s) { common(c.f, s, 'QUOTE'); setText(c.q, s.text || s.title || ''); show(c.f.p, false); } };
  R.media = { create: function (b) { var f = frame(b), ref = el('span', 'chip'); b.append(ref); return { f: f, ref: ref }; }, patch: function (c, s) { common(c.f, s, 'MEDIA'); setText(c.ref, s.assetRef ? 'asset ' + s.assetRef : 'no asset'); } };   // media is named by registry id; the 3D plate shows the picture, never a URL here
  R.model = { create: R.media.create, patch: function (c, s) { common(c.f, s, 'MODEL'); setText(c.ref, s.assetRef ? 'asset ' + s.assetRef : 'no asset'); } };
  R.agentchip = { create: function (b) { var f = frame(b), ch = el('span', 'chip'); b.append(ch); return { f: f, ch: ch }; }, patch: function (c, s) { common(c.f, s, 'AGENT'); setText(c.ch, (s.agent || 'agent') + (s.label ? ' · ' + s.label : '')); } };
  R.progress = { create: function (b) { var f = frame(b), r = el('div', 'row'), bar = el('span', 'bar'), i = el('i'), v = el('span', 'v'); bar.appendChild(i); r.append(bar, v); b.append(r); return { f: f, bar: bar, i: i, v: v }; },
    patch: function (c, s) { common(c.f, s, 'PROGRESS'); setPct(c.bar, s.percent || 0); c.i.style.setProperty('--pc', c.bar.getAttribute('data-pc')); setText(c.v, Math.round(s.percent || 0) + '%'); c.bar.setAttribute('role', 'progressbar'); c.bar.setAttribute('aria-valuenow', String(Math.round(s.percent || 0))); } };
  R.status = { create: function (b) { var f = frame(b), ch = el('span', 'chip'); b.append(ch); return { f: f, ch: ch }; }, patch: function (c, s) { common(c.f, s, 'STATUS'); setText(c.ch, s.label || s.value || 'status'); } };

  /* ---------- tweak drafts: view preferences only, kept in localStorage, never sent back as authoritative state ---------- */
  function twKey(id) { return 'wsp.tw.' + id; }
  function twLoad(id) { try { return JSON.parse(localStorage.getItem(twKey(id)) || '{}'); } catch (e) { return {}; } }
  function twSave(p) { try { localStorage.setItem(twKey(p.id), JSON.stringify({ draft: p.draft, locked: !!p.locked })); } catch (e) {} }
  function applyView(p) {
    var d = p.draft, tone = d.tone || p.spec.color || 'cyan', size = d.size || 'regular';
    if (TONES.indexOf(tone) < 0) tone = 'cyan'; if (SIZES.indexOf(size) < 0) size = 'regular';
    if (p.root.getAttribute('data-tone') !== tone) p.root.setAttribute('data-tone', tone);
    SIZES.forEach(function (z) { p.root.classList.toggle(z, z === size && z !== 'regular'); });
    p.root.dir = 'auto';
  }
  function vSet(p, key, val) {
    if (key === 'tone' && TONES.indexOf(val) < 0) return false; if (key === 'size' && SIZES.indexOf(val) < 0) return false; if (key === 'title') val = String(val).replace(/[<>\u0000-\u001f]/g, ' ').slice(0, 60);
    var prev = p.draft[key]; if (prev === val) return false; p.undo.push({ key: key, prev: prev }); if (p.undo.length > 40) p.undo.shift(); if (val === '' || val == null) delete p.draft[key]; else p.draft[key] = val; p.locked = false; twSave(p); render(p); if (tweak && tweak.id === p.id) twRender(); return true;
  }
  function vUndo(p) { var u = p.undo.pop(); if (!u) return false; if (u.prev == null) delete p.draft[u.key]; else p.draft[u.key] = u.prev; p.locked = false; twSave(p); render(p); if (tweak && tweak.id === p.id) twRender(); return true; }

  /* ---------- panel lifecycle ---------- */
  function render(p) {
    var s = p.spec, comp = R[s.component]; if (!comp) return;
    if (p.comp !== s.component) { p.body.textContent = ''; p.c = comp.create(p.body); p.comp = s.component; }   // component type changed: rebuild this body only
    comp.patch(p.c, s); if (p.draft.title) setText(p.c.f.h, p.draft.title), show(p.c.f.h, true);
    applyView(p); p.root.hidden = s.visible === false;
  }
  function build(id, spec) {
    var root = el('section', 'wsp in'); root.setAttribute('data-panel', id); root.tabIndex = 0; root.setAttribute('aria-label', id);
    var body = el('div', 'body'), tools = el('div', 'tools'), note = el('div', 'note'); note.hidden = true; note.setAttribute('role', 'status');
    var rt = el('i', 'rt'), rb = el('i', 'rb'), edit = el('button'), x = el('button'); edit.type = 'button'; x.type = 'button'; edit.textContent = '✎'; x.textContent = '×'; edit.setAttribute('aria-label', 'Tweak panel'); x.setAttribute('aria-label', 'Hide panel');
    tools.append(edit, x); root.append(body, note, tools, rt, rb);
    var saved = twLoad(id), p = { id: id, spec: spec, root: root, body: body, note: note, draft: saved.draft || {}, locked: !!saved.locked, undo: [], comp: null, c: null, hidden: false };
    root.addEventListener('click', function () { select(id); });
    root.addEventListener('dblclick', function (ev) { ev.preventDefault(); openTweak(id); });
    edit.addEventListener('click', function (ev) { ev.stopPropagation(); openTweak(id); });
    x.addEventListener('click', function (ev) { ev.stopPropagation(); p.hidden = true; root.hidden = true; if (selected === id) select(null); });   // hides the view only; the panel stays mounted in the registry
    root.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { if (ev.target === root) { ev.preventDefault(); select(id); } } if (ev.key === 'Escape') { select(null); closeTweak(); } });
    return p;
  }
  function mount(id, spec) {
    if (!ensureDock()) return null; var p = panels.get(id);
    if (p) { update(id, spec); return p; }   // never a second node for the same id
    p = build(id, spec); panels.set(id, p); dock.appendChild(p.root); render(p); counters.mounts++;
    if (reduced) p.root.classList.remove('in'); else requestAnimationFrame(function () { requestAnimationFrame(function () { p.root.classList.remove('in'); }); });
    return p;
  }
  function update(id, spec) {
    var p = panels.get(id); if (!p) return mount(id, spec); p.spec = spec; if (p.hidden === false) render(p); else render(p); counters.updates++;
    flashNote(p, ''); return p;
  }
  function unmount(id) {
    var p = panels.get(id); if (!p) return; panels.delete(id); counters.unmounts++; if (selected === id) select(null); if (tweak && tweak.id === id) closeTweak();
    if (reduced) p.root.remove(); else { p.root.classList.add('out'); setTimeout(function () { p.root.remove(); }, 460); }
  }
  function flashNote(p, msg) { if (!msg) { show(p.note, false); return; } setText(p.note, msg); show(p.note, true); }
  function fail(id, msg) { var p = panels.get(id); counters.rejected++; if (p) flashNote(p, msg || 'Update failed. Showing previous.'); }   // quiet, non-blocking, old content stays

  function select(id) {
    if (selected && panels.get(selected)) panels.get(selected).root.classList.remove('sel');
    selected = id && panels.has(id) ? id : null; if (selected) panels.get(selected).root.classList.add('sel');
  }

  /* ---------- double-click tweaks panel for one panel only ---------- */
  function openTweak(id) {
    var p = panels.get(id); if (!p || !doc.body) return false;
    if (!tweak) { var t = el('section'); t.id = 'wsp-tw'; t.setAttribute('role', 'dialog'); t.setAttribute('aria-label', 'Tweaks'); doc.body.appendChild(t);
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'dblclick', 'contextmenu'].forEach(function (n) { t.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
      tweak = { el: t, id: null }; }
    tweak.id = id; select(id); twRender(); tweak.el.classList.add('show'); return true;
  }
  function closeTweak() { if (tweak) { tweak.el.classList.remove('show'); tweak.id = null; } }
  function suggest(p) {
    var t = p.draft.title || ''; if (t.length > 32) return 'Long for a panel title. Under 32 characters stays readable at phone width.';
    if ((p.draft.tone === 'waiting' || p.draft.tone === 'blocked') && !(p.spec.color === p.draft.tone)) return 'Amber and red are reserved for waiting and blocked states.';
    if (p.draft.size === 'compact' && p.spec.items && p.spec.items.length > 5) return 'Compact hides detail on lists over 5 rows. Regular reads better.'; return '';
  }
  function twRender() {
    var p = tweak && panels.get(tweak.id); if (!p) return; var t = tweak.el, keep = doc.activeElement && t.contains(doc.activeElement) ? doc.activeElement.getAttribute('data-k') : null, selStart = null;
    t.textContent = '';
    var n = Object.keys(p.draft).length, hd = el('header'), b = el('b'), st = el('span'), cl = el('button'); b.textContent = p.spec.title || p.id; st.textContent = p.locked ? 'LOCKED' : n ? 'DRAFT ' + n : 'NO CHANGES'; cl.type = 'button'; cl.textContent = '×'; cl.setAttribute('aria-label', 'Close'); cl.onclick = closeTweak; hd.append(b, st, cl); t.appendChild(hd);
    var l1 = el('label'); l1.textContent = 'Title'; var inp = el('input'); inp.type = 'text'; inp.value = p.draft.title != null ? p.draft.title : (p.spec.title || ''); inp.maxLength = 60; inp.setAttribute('data-k', 'title'); inp.setAttribute('dir', 'auto');
    inp.addEventListener('change', function () { vSet(p, 'title', inp.value === (p.spec.title || '') ? '' : inp.value); }); t.append(l1, inp);
    var l2 = el('label'); l2.textContent = 'Tone'; var sw = el('div', 'sw'); TONES.forEach(function (k) { var bt = el('button'); bt.type = 'button'; bt.textContent = k; bt.setAttribute('data-k', 'tone:' + k); bt.setAttribute('aria-pressed', String((p.draft.tone || p.spec.color || 'cyan') === k)); bt.onclick = function () { vSet(p, 'tone', k); }; sw.appendChild(bt); }); t.append(l2, sw);
    var l3 = el('label'); l3.textContent = 'Size'; var sz = el('div', 'sw'); SIZES.forEach(function (k) { var bt = el('button'); bt.type = 'button'; bt.textContent = k; bt.setAttribute('data-k', 'size:' + k); bt.setAttribute('aria-pressed', String((p.draft.size || 'regular') === k)); bt.onclick = function () { vSet(p, 'size', k === 'regular' ? '' : k); }; sz.appendChild(bt); }); t.append(l3, sz);
    var ft = el('div', 'foot'), un = el('button'), lk = el('button'); un.type = 'button'; lk.type = 'button'; un.textContent = 'Undo'; lk.textContent = 'Lock'; un.disabled = !p.undo.length; lk.setAttribute('data-k', 'lock');
    un.onclick = function () { vUndo(p); };
    lk.addEventListener('click', function (ev) { if (!ev.isTrusted) { tip.textContent = 'Lock needs your own click.'; return; } p.locked = true; twSave(p); twRender(); });   // only a real pointer or keyboard event locks; synthetic events and the voice hook cannot
    ft.append(un, lk); t.appendChild(ft); var tip = el('div', 'tip'); tip.textContent = suggest(p) || (n ? 'Draft. Shown at once, waits for Lock.' : ''); t.appendChild(tip);
    if (keep) { var back = t.querySelector('[data-k="' + keep + '"]'); if (back && back.focus) back.focus(); }
  }

  /* ---------- host the runtime core calls ---------- */
  var host = {
    mount: function (id, spec) { try { var p = mount(id, spec); return { dom: p ? p.id : null }; } catch (e) { fail(id, e.message); return { dom: null }; } },
    update: function (id, spec) { try { update(id, spec); } catch (e) { fail(id, e.message); } },
    unmount: function (id) { try { unmount(id); } catch (e) {} }
  };

  /* ---------- voice hook: ops open, close, select, undo, set(tone|size|title), hide, show. No Lock, no approve. ---------- */
  var api = {
    version: 1, host: host, components: COMPONENTS.slice(), tones: TONES.slice(), sizes: SIZES.slice(), counters: counters,
    list: function () { return Array.from(panels.keys()); }, has: function (id) { return panels.has(id); }, get: function (id) { var p = panels.get(id); return p ? { id: id, spec: p.spec, draft: Object.assign({}, p.draft), locked: p.locked, node: p.root } : null; },
    select: select, openTweak: openTweak, closeTweak: closeTweak, fail: fail,
    voice: function (q) {
      q = q || {}; var op = q.op || 'open', id = q.id || selected || (panels.size ? Array.from(panels.keys())[0] : null), p = id && panels.get(id);
      if (op === 'close') { closeTweak(); return 'closed'; } if (!p) return 'no such panel';
      if (op === 'select') { select(id); return 'selected ' + id; } if (op === 'open') { openTweak(id); return 'opened ' + id; }
      if (op === 'undo') return vUndo(p) ? 'undone' : 'nothing to undo'; if (op === 'hide') { p.hidden = true; p.root.hidden = true; return 'hidden'; } if (op === 'show') { p.hidden = false; p.root.hidden = p.spec.visible === false; return 'shown'; }
      if (op === 'set' && (q.key === 'tone' || q.key === 'size' || q.key === 'title')) return vSet(p, q.key, q.value) ? 'draft set' : 'unchanged';
      return 'unknown op';   // lock is deliberately absent: only a trusted click locks
    }
  };
  globalThis.WSPANELS = api;
  try { globalThis.__hamza = globalThis.__hamza || {}; globalThis.__hamza.panels = api.voice; } catch (e) {}
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ensureDock); else ensureDock();
})();
