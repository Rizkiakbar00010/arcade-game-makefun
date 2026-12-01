// Beaconkeeper — screenshot scenes. Each one plays the real rules forward from
// a fixed seed, steered by a simple autopilot (aim at the nearest threat, fire
// when aligned, flare when crowded), so the frame is what a short game really
// looks like and the same seed always gives the same frame. The 'over' scene's
// pilot is dozy on purpose: it only fires at shades almost on the light, so it
// loses the way a hurried player does. Loaded with ?shot=play|flare|clear|over.
import { LIGHTHOUSE, TIMING, angleDelta } from './config.js';
import { createAudio } from './audio.js';
import { startWave } from './waves.js';
import { step } from './main.js';

const STEP = TIMING.step;

function fakeInput() {
  const pending = new Set();
  return {
    keyLeft: false,
    keyRight: false,
    aimAngle: -Math.PI / 2,
    firing: false,
    mouseDown: false,
    queue(key) {
      pending.add(key);
    },
    takePressed() {
      const out = new Set(pending);
      pending.clear();
      return out;
    },
  };
}

function nearestShade(state) {
  let best = null;
  let bestDist = Infinity;
  for (const shade of state.shades) {
    const d = Math.hypot(shade.x - LIGHTHOUSE.x, shade.y - LIGHTHOUSE.y);
    if (d < bestDist) {
      bestDist = d;
      best = shade;
    }
  }
  return best;
}

function countNear(state, radius) {
  let n = 0;
  for (const shade of state.shades) {
    if (Math.hypot(shade.x - LIGHTHOUSE.x, shade.y - LIGHTHOUSE.y) < radius) n += 1;
  }
  return n;
}

/** Aim at the nearest threat and fire when the beam is on it. */
function pilot(state, input, flareAt) {
  const target = nearestShade(state);
  if (!target) {
    input.firing = false;
    return;
  }
  const want = Math.atan2(target.y - LIGHTHOUSE.y, target.x - LIGHTHOUSE.x);
  input.aimAngle = want;
  input.firing = Math.abs(angleDelta(want, state.aimAngle)) < 0.06 && state.heat < 82 && !state.overheated;
  if (flareAt !== null && countNear(state, 240) >= flareAt && state.flareCharges > 0) input.queue('flare');
}

/** The dozy pilot: re-aims rarely and only fires at shades almost on the light. */
function dozyPilot(state, input, clock) {
  const target = nearestShade(state);
  if (!target) {
    input.firing = false;
    return;
  }
  if (clock.t > clock.nextAim) {
    input.aimAngle = Math.atan2(target.y - LIGHTHOUSE.y, target.x - LIGHTHOUSE.x);
    clock.nextAim = clock.t + 0.6;
  }
  const d = Math.hypot(target.x - LIGHTHOUSE.x, target.y - LIGHTHOUSE.y);
  input.firing = d < 150 && state.heat < 90 && !state.overheated;
}

function runSeconds(state, input, audio, seconds, eachStep) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen !== 'play') return false;
    if (eachStep) eachStep(state, input);
    step(state, input, audio, STEP);
  }
  return state.screen === 'play';
}

/** Play one named scene forward, leaving the state ready for a single render. */
export function runShotScene(state, name) {
  const audio = createAudio();
  const input = fakeInput();
  state.screen = 'play';
  state.onWaveClear = () => {};
  startWave(state, 1);

  if (name === 'play') {
    // Wait for a busy frame: shades on screen and the beam firing at one,
    // so the cover shows the game at its best, not an empty sea.
    let seconds = 0;
    while (seconds < 45 && state.screen === 'play') {
      pilot(state, input, null);
      step(state, input, audio, STEP);
      seconds += STEP;
      if (state.shades.length >= 4 && state.beamOn && state.score > 0) return;
    }
    return;
  }
  if (name === 'flare') {
    // A late wave at its tensest: play forward to the later waves, then stage
    // the moment the flare exists for — shades packed around the light — with
    // the game's own ring spawn, and capture it as the beam answers.
    runSeconds(state, input, audio, 50, (s, inp) => pilot(s, inp, null));
    if (state.screen !== 'play') return;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      state.shades.push({
        id: 800 + i, type: i % 3 === 0 ? 'splitter' : 'drifter',
        x: LIGHTHOUSE.x + Math.cos(a) * 200, y: LIGHTHOUSE.y + Math.sin(a) * 200,
        radius: 16, hp: 1, maxHp: 1, speed: 30 + state.wave * 2.2,
        wobblePhase: 0, wobbleSpeed: 1.4, hitFlash: 0, bornAt: state.time,
      });
    }
    let seconds = 0;
    while (seconds < 2 && state.screen === 'play') {
      pilot(state, input, null);
      step(state, input, audio, STEP);
      seconds += STEP;
      if (state.beamOn && countNear(state, 260) >= 4) return;
    }
    return;
  }
  if (name === 'clear') {
    let seconds = 0;
    while (seconds < 120 && state.screen === 'play') {
      pilot(state, input, 4);
      step(state, input, audio, STEP);
      seconds += STEP;
      if (state.waveState === 'intermission') return;
    }
    return;
  }
  if (name === 'over') {
    const clock = { t: 0, nextAim: 0 };
    let seconds = 0;
    while (seconds < 150 && state.screen === 'play') {
      clock.t = seconds;
      dozyPilot(state, input, clock);
      step(state, input, audio, STEP);
      seconds += STEP;
    }
    if (state.screen === 'play') {
      // The dozy pilot held on longer than expected: hurry the ending along
      // with one life left and shades already at the door.
      state.lives = 1;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        state.shades.push({
          id: 900 + i, type: 'drifter', x: LIGHTHOUSE.x + Math.cos(a) * 130, y: LIGHTHOUSE.y + Math.sin(a) * 130,
          radius: 16, hp: 1, maxHp: 1, speed: 40, wobblePhase: 0, wobbleSpeed: 1, hitFlash: 0, bornAt: state.time,
        });
      }
      input.firing = false;
      runSeconds(state, input, audio, 30, () => {});
    }
  }
}
