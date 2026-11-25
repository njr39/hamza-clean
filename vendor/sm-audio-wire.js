/* SM wire v0.2 (Banna, 25 Nov 2026): adds the rest of Samna's cue map: camera sweep, fly_to approach, select, HQ panels, tether grab/snap, Core orb states.
   SM wire v0.1 (Banna, 25 Nov 2026): connects the stage's existing DOM events to SM.trigger. Plain script, loaded after dist/stage.js.
   Not wired here (already covered): tap, pinch_lock, card_open on mobile drawer (via CerebroSpaceAudio, see src/js/62-sm-bridge.js);
   agent_dispatch, scene_switch and beds (bridge events). Here: hover, panel open/close, mic mute/unmute, error, duck while Hamza speaks,
   the listener (camera = head, each frame), and the sound-switch sync. Never touches the camera, never clicks or approves anything. */
(function (g) {
  'use strict';
  var d = g.document; if (!d || !g.SM) return;
  var lastT = {};
  function T(id, o) { var n = Date.now(); if (lastT[id] && n - lastT[id] < 140) return; lastT[id] = n; try { g.SM.trigger(id, o); } catch (e) {} } /* same cue never double-fires inside 140 ms (bridge + wire overlap) */
  /* hover: desktop pill, card, node-ish buttons (SM itself rate-limits to 120 ms and skips coarse pointers) */
  d.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return; var t = e.target && e.target.closest && e.target.closest('button,.pill,.panel,[role=button]');
    if (t && !(e.relatedTarget && t.contains(e.relatedTarget))) T('hover');
  }, { passive: true });
  /* class watcher: fires once per false->true / true->false change */
  function watch(sel, cls, onOn, onOff) {
    var el = d.querySelector(sel); if (!el || !g.MutationObserver) return; var was = el.classList.contains(cls);
    new MutationObserver(function () { var n = el.classList.contains(cls); if (n === was) return; was = n; if (n) onOn && onOn(); else onOff && onOff(); })
      .observe(el, { attributes: true, attributeFilter: ['class'] });
  }
  function bind() {
    watch('#acard', 'show', function () { T('node_focus'); }, function () { T('card_close'); }); /* select an agent = arrival cue */
    /* HQ panels (section.mw.hq): class "off" removed = open, added = closed. Created closed, so the first build is silent. */
    if (g.MutationObserver) {
      var hq = new WeakMap();
      new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          var el = m.target; if (!el.classList || !el.classList.contains('hq')) return;
          var off = el.classList.contains('off'), was = hq.has(el) ? hq.get(el) : true; if (off === was) return; hq.set(el, off);
          T(off ? 'card_close' : 'card_open');
        });
      }).observe(d.body, { attributes: true, attributeFilter: ['class'], subtree: true });
    }
    /* Core orb: the label under the orb is the one state source. cobalt = listening, ice-cyan = thinking/working/moving/reading, amber = speaking. Off = silent. */
    var ol = d.getElementById('hzol'), lastOrb = '';
    if (ol && g.MutationObserver) new MutationObserver(function () {
      var x = ol.textContent || '', k = !x ? '' : /Speaking|بيتكلم/i.test(x) ? 'orb_amber' : /Listening|بيسمع/i.test(x) ? 'orb_cobalt' : /Thinking|Working|Moving|Reading|Connecting|بيفكر|بيشتغل|بيحرّك|بيقرا|بيتصل/i.test(x) ? 'orb_ice' : '';
      if (k && k !== lastOrb) T(k); lastOrb = k;
    }).observe(ol, { childList: true, characterData: true, subtree: true });
    watch('#hzmic', 'callmute', function () { T('mute'); }, function () { if (d.getElementById('hzmic').classList.contains('calllive')) T('unmute'); });
    watch('#hzopen', 'talk', function () { g.SM.duck(true); }, function () { g.SM.duck(false); });
    var gs = d.getElementById('gest');
    if (gs && g.MutationObserver) new MutationObserver(function () { if (/decide with your own click/.test(gs.textContent)) T('error'); }).observe(gs, { childList: true, characterData: true, subtree: true });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', bind); else bind();

  /* fly_to: approach cue. Wraps the one shared stageShow (Karsa and Hamza both use it); returns the original result untouched. */
  function hookStage() {
    var H = g.__hamza; if (!H || typeof H.stageShow !== 'function' || H.stageShow.__sm) return !!(H && H.stageShow && H.stageShow.__sm);
    var o = H.stageShow; H.stageShow = function (p) { try { var a = p && p.action; if (a === 'fly_to' || a === 'go_to' || a === 'take_me') T('node_approach'); } catch (e) {} return o.apply(this, arguments); };
    H.stageShow.__sm = 1; return true;
  }
  /* tether: grab on first contact (pinch-lock), snap on release (tek tick placed at the node). Elastic.grab fires every pointermove, so only transitions count. */
  function hookElastic() {
    var E = g.Elastic; if (!E || E.__sm || typeof E.grab !== 'function' || typeof E.release !== 'function') return !!(E && E.__sm);
    var held = {}, og = E.grab, or = E.release; E.__sm = 1;
    E.grab = function (id) { if (!held[id]) { held[id] = 1; T('pinch_lock'); } return og.apply(this, arguments); };
    E.release = function (id) {
      var r = or.apply(this, arguments);
      if (held[id]) { delete held[id]; var o = null; try { var q = E.position && E.position(id); if (q && q.x !== undefined) o = { pos: [q.x, q.y, q.z] }; } catch (e) {} T('proximity_tick', o); }
      return r;
    };
    return true;
  }
  var hk = 0; (function tryHook() { var a = hookStage(), b = hookElastic(); if ((!a || !b) && hk++ < 60) setTimeout(tryHook, 500); })();
  /* listener: camera is the head. __hamza.camera() is the stage camera; THREE is the one r128 runtime, no second one loaded. */
  /* camera move: sustained motion (0.15 s over the threshold) starts one orbit_sweep that glides across the head, in the direction of the turn.
     Read-only on the camera. Cool-down 3.5 s, silent for the first 4 s so load and the opening move stay quiet. */
  var pv = null, pp = null, mv = 0, lastSw = 0, born = Date.now(), pt = 0, rt = null;
  function sweep(cam, p, f, u) {
    var now = performance.now(), dt = (now - pt) / 1000; pt = now; if (!pv) { pv = new g.THREE.Vector3().copy(f); pp = new g.THREE.Vector3().copy(p); rt = new g.THREE.Vector3(); return; }
    if (dt <= 0 || dt > 0.25) { pv.copy(f); pp.copy(p); mv = 0; return; }
    var ang = Math.acos(Math.max(-1, Math.min(1, pv.dot(f)))) / dt, lin = pp.distanceTo(p) / dt;
    rt.crossVectors(f, u).normalize(); var side = pv.x * 0 + (f.x - pv.x) * rt.x + (f.y - pv.y) * rt.y + (f.z - pv.z) * rt.z; /* + = turning right */
    pv.copy(f); pp.copy(p);
    if (ang > 0.45 || lin > 3) mv += dt; else mv = Math.max(0, mv - dt * 2);
    if (mv > 0.15 && Date.now() - lastSw > 3500 && Date.now() - born > 4000) {
      lastSw = Date.now(); mv = 0; var dir = side >= 0 ? -1 : 1, R = 4; /* source starts opposite the turn and glides through the front */
      var a = [p.x + rt.x * R * dir + f.x * 2, p.y + rt.y * R * dir + f.y * 2, p.z + rt.z * R * dir + f.z * 2];
      var b = [p.x - rt.x * R * dir + f.x * 2, p.y - rt.y * R * dir + f.y * 2, p.z - rt.z * R * dir + f.z * 2];
      T('orbit_sweep', { pos: a, pos2: b, dur: 1.4 });
    }
  }
  var v = null;
  function frame() {
    try {
      var H = g.__hamza, cam = H && typeof H.camera === 'function' && H.camera();
      if (cam && g.THREE && g.SM) {
        v = v || new g.THREE.Vector3(); cam.getWorldDirection(v);
        var p = cam.position, u = cam.up; g.SM.listener([p.x, p.y, p.z], [v.x, v.y, v.z], [u.x, u.y, u.z]);
        sweep(cam, p, v, u);
      }
    } catch (e) {}
    g.requestAnimationFrame(frame);
  }
  g.requestAnimationFrame(frame);
  /* sound switch: off stops the bed at once, on brings it back */
  setInterval(function () { try { g.SM.sync(); } catch (e) {} }, 400);
})(window);
