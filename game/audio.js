// Beaconkeeper — every sound is synthesized live with WebAudio. No audio files,
// no network, nothing to load. The beam hums while it fires; kills chirp higher
// as the combo climbs; a flare booms; the lighthouse bell tolls on a hit.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    beamOsc: null,
    beamGain: null,
    muted: false,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') void this.ctx.resume();
        return;
      }
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // The beam's continuous hum: a quiet sawtooth whose gain follows firing.
      this.beamOsc = this.ctx.createOscillator();
      this.beamOsc.type = 'sawtooth';
      this.beamOsc.frequency.value = 58;
      this.beamGain = this.ctx.createGain();
      this.beamGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.beamOsc.connect(filter);
      filter.connect(this.beamGain);
      this.beamGain.connect(this.master);
      this.beamOsc.start();
    },
    setBeam(on, heat) {
      if (!this.ctx || !this.beamGain) return;
      const target = on && !this.muted ? 0.05 + heat * 0.0004 : 0;
      this.beamGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
      if (this.beamOsc) this.beamOsc.frequency.setTargetAtTime(58 + heat * 0.5, this.ctx.currentTime, 0.05);
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
      return this.muted;
    },
    blip(freq, dur, type, vol, slideTo) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },
    kill(combo) {
      // Pitch climbs with the combo: the reward is audible.
      const step = Math.min(combo, 24);
      this.blip(420 * Math.pow(1.059, step), 0.14, 'triangle', 0.22, 840 * Math.pow(1.059, step));
    },
    wisp() {
      this.blip(1180, 0.22, 'sine', 0.2, 1760);
      this.blip(1560, 0.3, 'sine', 0.12, 2340);
    },
    flare() {
      this.blip(180, 0.5, 'sine', 0.5, 42);
      this.blip(90, 0.4, 'square', 0.18, 36);
    },
    hit() {
      // The lighthouse bell: a low toll when a shade gets through.
      this.blip(196, 0.7, 'sine', 0.4, 130);
      this.blip(392, 0.5, 'sine', 0.16, 260);
    },
    overheat() {
      this.blip(320, 0.18, 'square', 0.14, 180);
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => this.blip(f, 0.28, 'triangle', 0.18), i * 90);
      });
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => {
        setTimeout(() => this.blip(f, 0.5, 'triangle', 0.2, f * 0.94), i * 220);
      });
    },
    start() {
      [262, 392, 523].forEach((f, i) => {
        setTimeout(() => this.blip(f, 0.16, 'triangle', 0.16), i * 80);
      });
    },
  };
  return audio;
}
