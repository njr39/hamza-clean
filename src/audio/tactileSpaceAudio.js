(function (root) {
  class TactileSpaceAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.dragGain = null;
      this.dragFilter = null;
      this.isUnlocked = false;
      this.px = 0.5; this.py = 0.6;   // last touch / pointer / hand-cursor point, 0..1 of the screen: where a sound with no point of its own comes from
      this.dragPan = null;
    }

    // 25 Nov 2026 SPATIAL: every sound is placed with an HRTF PannerNode where it happened. The listener sits at the origin looking down -z (the
    // Web Audio default), the screen is a window 1.2 in front of it: left edge x -1.8, right edge x +1.8, top y +1, bottom y -1. A tap on the left
    // panel is heard on the left, a hand cursor on the right is heard on the right. Distance does not change the volume (rolloff is gentle), only the direction.
    // pos is {x, y} in screen pixels; with no pos the last touch point is used.
    note(x, y) {
      if (typeof x !== "number" || typeof y !== "number" || !(root.innerWidth > 0)) return;
      this.px = Math.min(1, Math.max(0, x / root.innerWidth)); this.py = Math.min(1, Math.max(0, y / root.innerHeight));
    }

    _place(pan, pos) {
      var nx = this.px, ny = this.py;
      if (pos && typeof pos.x === "number" && typeof pos.y === "number" && root.innerWidth > 0) {
        nx = Math.min(1, Math.max(0, pos.x / root.innerWidth)); ny = Math.min(1, Math.max(0, pos.y / root.innerHeight));
      }
      var x = (nx * 2 - 1) * 1.8, y = (1 - ny * 2), z = -1.2;
      try {
        if (pan.positionX) { pan.positionX.value = x; pan.positionY.value = y; pan.positionZ.value = z; } else pan.setPosition(x, y, z);
      } catch (e) {}
    }

    // the node a sound should connect to: its own panner (placed at pos), then the master gain
    _dest(pos) {
      if (!this.ctx || !this.masterGain) return null;
      if (!this.ctx.createPanner) return this.masterGain;
      try {
        var pan = this.ctx.createPanner();
        pan.panningModel = "HRTF"; pan.distanceModel = "inverse"; pan.refDistance = 1; pan.maxDistance = 10; pan.rolloffFactor = 0.3;
        this._place(pan, pos);
        pan.connect(this.masterGain);
        return pan;
      } catch (e) { return this.masterGain; }
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state !== "running") this.ctx.resume().catch(function () {});   // "suspended" at start, "interrupted" after a call or sleep on iOS
        return;
      }
      var AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.35;
        this.masterGain.connect(this.ctx.destination);
        this._initDragShimmer();
        // iOS only counts a context as unlocked once something has been started inside the gesture: one silent sample does it
        try { var b = this.ctx.createBuffer(1, 1, 22050), src = this.ctx.createBufferSource(); src.buffer = b; src.connect(this.ctx.destination); src.start(0); } catch (e) {}
        if (this.ctx.state !== "running") this.ctx.resume().catch(function () {});
        this.isUnlocked = true;
      } catch (e) {
        this.ctx = null;
        this.masterGain = null;
      }
    }

    setMuted(muted) {
      muted = !!muted;
      if (muted === this.muted) return;
      this.muted = muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.35, this.ctx.currentTime, 0.05);
      }
    }

    haptic(pattern) {
      if (this.muted) return;
      if (root.CerebroHaptic) root.CerebroHaptic.buzz(pattern == null ? 10 : pattern);
    }

    _tone(frequency, endFrequency, duration, volume, type, pos) {
      if (!this.ctx || !this.masterGain || this.muted) return;
      var now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(frequency, now);
      if (endFrequency > 0) osc.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain).connect(this._dest(pos) || this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.005);
    }

    playTap(pitch, pattern, pos) {
      this.haptic(pattern == null ? 10 : pattern);
      if (!this.ctx || this.muted) return;
      if (this.ctx.state === "suspended") this.ctx.resume().catch(function () {});
      var now = this.ctx.currentTime, out = this._dest(pos) || this.masterGain;
      var osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(pitch || 920, now);
      osc.frequency.exponentialRampToValueAtTime((pitch || 920) * 0.65, now + 0.055);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.065);

      var sub = this.ctx.createOscillator(), subGain = this.ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(68, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.04);
      subGain.gain.setValueAtTime(0.28, now);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      sub.connect(subGain).connect(out);
      sub.start(now);
      sub.stop(now + 0.05);
    }

    playNodeSnap(pos) {
      this.playTap(1280, 6, pos);
    }

    playPinch(pattern, pos) {
      this.haptic(pattern == null ? 14 : pattern);
      this._tone(520, 390, 0.07, 0.08, "sine", pos);
      this._tone(780, 560, 0.09, 0.06, "sine", pos);
    }

    playDrawer(pos) {
      this.haptic(14);
      this._tone(140, 320, 0.18, 0.08, "sine", pos || { x: root.innerWidth * 0.5, y: root.innerHeight });   // the drawer rises from the bottom edge
    }

    _initDragShimmer() {
      var bufferSize = this.ctx.sampleRate * 2;
      var buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      var noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      this.dragFilter = this.ctx.createBiquadFilter();
      this.dragFilter.type = "bandpass";
      this.dragFilter.frequency.value = 240;
      this.dragFilter.Q.value = 3.2;
      this.dragGain = this.ctx.createGain();
      this.dragGain.gain.value = 0;
      this.dragPan = this._dest(null);
      noise.connect(this.dragFilter).connect(this.dragGain).connect(this.dragPan || this.masterGain);
      noise.start();
    }

    updateTouchDrag(velocity) {
      if (!this.ctx || !this.dragGain || this.muted) return;
      var now = this.ctx.currentTime, speed = Math.min(1, Math.max(0, velocity || 0));
      if (this.dragPan && this.dragPan !== this.masterGain) this._place(this.dragPan, null);
      this.dragFilter.frequency.setTargetAtTime(180 + speed * 680, now, 0.06);
      this.dragGain.gain.setTargetAtTime(speed * 0.14, now, 0.05);
    }

    endTouchDrag() {
      if (this.ctx && this.dragGain) this.dragGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  /* ---------- haptics: one helper for the whole stage ----------
     Android (Chrome, Firefox) has navigator.vibrate. iPhone and iPad do not (Safari and Chrome on iOS both run on WebKit, which has no vibrate).
     iOS 18 and later give an iPhone a light tick when a <input type="checkbox" switch> is toggled by a real touch, so that is used there.
     iPads have no haptic motor at all: the switch trick does nothing on an iPad, and nothing in a web page can change that. The soft sub-bass thump
     in playTap() is the only touch feedback an iPad can give. The switch tick only works inside a real touch, never from a camera hand gesture. */
  var hapSw = null;
  function hapSwitch() {
    if (hapSw) return hapSw;
    try {
      var lab = document.createElement("label");
      lab.setAttribute("aria-hidden", "true");
      lab.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden";
      var inp = document.createElement("input"); inp.type = "checkbox"; inp.setAttribute("switch", ""); inp.tabIndex = -1;
      lab.appendChild(inp); (document.body || document.documentElement).appendChild(lab); hapSw = lab;
    } catch (e) { hapSw = null; }
    return hapSw;
  }
  var IOS = /iPad|iPhone|iPod/.test(root.navigator.userAgent) || (root.navigator.platform === "MacIntel" && root.navigator.maxTouchPoints > 1);
  function iosTick() { try { var l = hapSwitch(); if (l) l.click(); } catch (e) {} }   // outside a real touch the browser ignores it: harmless
  root.CerebroHaptic = root.CerebroHaptic || {
    // what this device can do, in words (also used for tests): "vibrate" (Android), "switch" (iPhone iOS 18+, may tick), "none" (iPad, desktop)
    kind: typeof root.navigator.vibrate === "function" ? "vibrate" : (IOS ? "switch" : "none"),
    buzz: function (pattern) {
      try {
        if (typeof root.navigator.vibrate === "function") { root.navigator.vibrate(pattern); return true; }
        if (!IOS) return false;
        var p = Array.isArray(pattern) ? pattern : [pattern], t = 0;   // a pattern is a list of buzz, gap, buzz...: one tick at the start of each buzz
        for (var i = 0; i < p.length; i += 2) { if (t === 0) iosTick(); else (function () { setTimeout(iosTick, t); })(); t += (p[i] || 0) + (p[i + 1] || 0); }
        return true;
      } catch (e) { return false; }
    }
  };

  root.CerebroSpaceAudio = root.CerebroSpaceAudio || new TactileSpaceAudio();
  function unlockAudio() {
    root.CerebroSpaceAudio.unlock();
    if (typeof root.CerebroTarekMediaUnlock === "function") root.CerebroTarekMediaUnlock();
  }
  // iOS unlocks audio on touchend / pointerup / click, not on touchstart / pointerdown: listen for all of them, and wake up again when the tab comes back
  ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown"].forEach(function (eventName) {
    root.addEventListener(eventName, unlockAudio, { capture: true, passive: true });
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { var a = root.CerebroSpaceAudio; if (a.ctx && a.ctx.state !== "running") a.ctx.resume().catch(function () {}); } });
  // keep track of where the finger or mouse is, so a sound with no point of its own still comes from there
  ["pointerdown", "pointermove"].forEach(function (eventName) {
    root.addEventListener(eventName, function (e) { root.CerebroSpaceAudio.note(e.clientX, e.clientY); }, { capture: true, passive: true });
  });
})(window);
