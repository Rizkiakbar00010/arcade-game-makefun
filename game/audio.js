// Beaconkeeper II: Stormlight — all sound is synthesized with WebAudio, no
// audio files. Short blips for shots and kills, a rising blip as the combo
// climbs, a chime for the upgrade choice, and a boom for the flare. Silent
// until the player first interacts, so browsers never block it.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, low) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low || 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    ensure,
    start() {
      ensure();
      blip(392, 0.12, 'triangle', 0.14);
      setTimeout(() => blip(523, 0.14, 'triangle', 0.14), 90);
    },
    kill(combo) {
      // The blip climbs with the combo: a chain sounds like a climb.
      blip(440 + Math.min(combo, 12) * 36, 0.09, 'square', 0.1, 660 + Math.min(combo, 12) * 36);
    },
    wisp() {
      blip(880, 0.16, 'sine', 0.16, 1760);
    },
    pickup() {
      blip(659, 0.1, 'triangle', 0.14);
      setTimeout(() => blip(988, 0.14, 'triangle', 0.14), 70);
    },
    flare() {
      noise(0.5, 0.3, 700);
      blip(120, 0.4, 'sine', 0.22, 40);
    },
    hit() {
      noise(0.3, 0.25, 500);
      blip(160, 0.3, 'sawtooth', 0.16, 60);
    },
    waveClear() {
      blip(523, 0.12, 'triangle', 0.14);
      setTimeout(() => blip(659, 0.12, 'triangle', 0.14), 100);
      setTimeout(() => blip(784, 0.2, 'triangle', 0.14), 200);
    },
    shoot() {
      // A short bow twang: quiet, so a fast volley never gets loud.
      blip(740, 0.06, 'triangle', 0.05, 320);
    },
    upgrade() {
      blip(523, 0.12, 'triangle', 0.14);
      setTimeout(() => blip(659, 0.12, 'triangle', 0.14), 90);
      setTimeout(() => blip(784, 0.18, 'triangle', 0.14), 180);
    },
    gameOver() {
      blip(392, 0.25, 'triangle', 0.14, 370);
      setTimeout(() => blip(311, 0.25, 'triangle', 0.14, 294), 220);
      setTimeout(() => blip(233, 0.5, 'triangle', 0.14, 220), 440);
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      return muted;
    },
  };
}
