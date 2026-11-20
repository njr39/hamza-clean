(function (root) {
  class TactileSpaceAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.dragGain = null;
      this.dragFilter = null;
      this.isUnlocked = false;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume().catch(function () {});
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
      if (this.muted || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
      try { navigator.vibrate(pattern == null ? 10 : pattern); } catch (e) {}
    }

    _tone(frequency, endFrequency, duration, volume, type) {
      if (!this.ctx || !this.masterGain || this.muted) return;
      var now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(frequency, now);
      if (endFrequency > 0) osc.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.005);
    }

    playTap(pitch, pattern) {
      this.haptic(pattern == null ? 10 : pattern);
      if (!this.ctx || this.muted) return;
      if (this.ctx.state === "suspended") this.ctx.resume().catch(function () {});
      var now = this.ctx.currentTime;
      var osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(pitch || 920, now);
      osc.frequency.exponentialRampToValueAtTime((pitch || 920) * 0.65, now + 0.055);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.065);

      var sub = this.ctx.createOscillator(), subGain = this.ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(68, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.04);
      subGain.gain.setValueAtTime(0.28, now);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      sub.connect(subGain).connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.05);
    }

    playNodeSnap() {
      this.playTap(1280, 6);
    }

    playPinch(pattern) {
      this.haptic(pattern == null ? 14 : pattern);
      this._tone(520, 390, 0.07, 0.08);
      this._tone(780, 560, 0.09, 0.06);
    }

    playDrawer() {
      this.haptic(14);
      this._tone(140, 320, 0.18, 0.08);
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
      noise.connect(this.dragFilter).connect(this.dragGain).connect(this.masterGain);
      noise.start();
    }

    updateTouchDrag(velocity) {
      if (!this.ctx || !this.dragGain || this.muted) return;
      var now = this.ctx.currentTime, speed = Math.min(1, Math.max(0, velocity || 0));
      this.dragFilter.frequency.setTargetAtTime(180 + speed * 680, now, 0.06);
      this.dragGain.gain.setTargetAtTime(speed * 0.14, now, 0.05);
    }

    endTouchDrag() {
      if (this.ctx && this.dragGain) this.dragGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  root.CerebroSpaceAudio = root.CerebroSpaceAudio || new TactileSpaceAudio();
  function unlockAudio() {
    root.CerebroSpaceAudio.unlock();
    if (typeof root.CerebroTarekMediaUnlock === "function") root.CerebroTarekMediaUnlock();
  }
  ["pointerdown", "touchstart", "keydown"].forEach(function (eventName) {
    root.addEventListener(eventName, unlockAudio, { capture: true, passive: true });
  });
})(window);
