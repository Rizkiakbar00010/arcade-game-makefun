// Beaconkeeper II: Stormlight — screenshot scenes. Each one plays the real
// rules forward from a fixed seed, steered by a simple autopilot (kite away
// from threats, stand still to shoot, grab hearts when hurt, flare when
// crowded, take the first upgrade), so the frame is what a short game really
// looks like and the same seed always gives the same frame. The 'over'
// scene's pilot is dozy on purpose: it never stops moving, so its bow never
// fires, and the dark catches it the way it catches a hurried player. Loaded
// with ?shot=play|upgrade|flare|surge|boss|over.
import { LIGHTHOUSE, TIMING } from './config.js';
import { createAudio } from './audio.js';
import { spawnPickup } from './entities.js';
import { startWave } from './waves.js';
import { createState, step } from './main.js';

const STEP = TIMING.step;

function fakeInput() {
  const pending = new Set();
  return {
    keyUp: false,
    keyDown: false,
    keyLeft: false,
    keyRight: false,
    dragging: false,
    dragX: 0,
    dragY: 0,
    mouseDown: false,
    queue(key) {
      pending.add(key);
    },
    takePressed() {
      const out = new Set(pending);
      pending.clear();
      return out;
    },
    takeClick() {
      return null;
    },
  };
}

function nearestShade(state) {
  let best = null;
  let bestDist = Infinity;
  for (const shade of state.shades) {
    const d = Math.hypot(shade.x - state.keeper.x, shade.y - state.keeper.y);
    if (d < bestDist) {
      bestDist = d;
      best = shade;
    }
  }
  return best;
}

function nearestBolt(state) {
  let best = null;
  let bestDist = Infinity;
  for (const bolt of state.bolts) {
    const d = Math.hypot(bolt.x - state.keeper.x, bolt.y - state.keeper.y);
    if (d < bestDist) {
      bestDist = d;
      best = bolt;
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

/** Set the four movement keys from a direction vector. */
function steer(input, dx, dy) {
  input.keyLeft = dx < -0.25;
  input.keyRight = dx > 0.25;
  input.keyUp = dy < -0.25;
  input.keyDown = dy > 0.25;
}

/** The kite pilot: dodge what is close, stand still to shoot, take upgrades. */
function kitePilot(state, input, flareAt, choose) {
  if (state.screen === 'upgrade') {
    if (choose) input.queue('choice1');
    steer(input, 0, 0);
    return;
  }
  const keeper = state.keeper;
  const threat = nearestShade(state);
  const bolt = nearestBolt(state);
  const threatDist = threat ? Math.hypot(threat.x - keeper.x, threat.y - keeper.y) : Infinity;
  const boltDist = bolt ? Math.hypot(bolt.x - keeper.x, bolt.y - keeper.y) : Infinity;
  // A bolt about to land, or a shade about to touch: run away from it.
  if (boltDist < 95 && bolt) {
    steer(input, keeper.x - bolt.x, keeper.y - bolt.y);
  } else if (threatDist < 110 && threat) {
    steer(input, keeper.x - threat.x, keeper.y - threat.y);
  } else if (keeper.hp < keeper.maxHp) {
    // Hurt and a heart is near: walk over and pick it up.
    let heart = null;
    let heartDist = 200;
    for (const pickup of state.pickups) {
      if (pickup.kind !== 'heart') continue;
      const d = Math.hypot(pickup.x - keeper.x, pickup.y - keeper.y);
      if (d < heartDist) {
        heartDist = d;
        heart = pickup;
      }
    }
    if (heart) steer(input, heart.x - keeper.x, heart.y - keeper.y);
    else steer(input, 0, 0);
  } else {
    steer(input, 0, 0); // still: the bow does the work
  }
  if (flareAt !== null && countNear(state, 240) >= flareAt && state.flareCharges > 0) input.queue('flare');
}

/** The dozy pilot: it never stops moving, so its bow never fires. */
function dozyPilot(state, input) {
  // Orbit the lighthouse: always moving, never shooting, always in harm's way.
  const a = Math.atan2(state.keeper.y - LIGHTHOUSE.y, state.keeper.x - LIGHTHOUSE.x) + Math.PI / 2;
  steer(input, Math.cos(a), Math.sin(a));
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

/** One step standing still, so the captured frame shows arrows mid-flight:
 * the keeper's bow only fires when he stops, and a step that switches
 * targets leaves the volley unloosed. */
function finishWithArrows(state, input, audio) {
  let target = nearestShade(state);
  if (!target && state.screen === 'play') {
    // The pilot cleared the field: put one shade back, so the frame shows arrows flying.
    stageRing(state, 1, 380, 950);
    target = nearestShade(state);
  }
  if (!target || state.screen !== 'play') return;
  steer(input, 0, 0);
  input.dragging = false;
  step(state, input, audio, STEP);
}

/** Stage a pickup at a fixed clear spot, so it is visible and uncollected. */
function stagePickup(state, kind, x, y) {
  spawnPickup(state, kind, x, y);
}

/** Stage a ring of shades around the light, mixed types. The ring is an
 * ellipse, wider than tall, so no shade hides behind the top HUD bar. */
function stageRing(state, count, radius, baseId) {
  const types = ['drifter', 'darter', 'splitter', 'drifter', 'hulk', 'stalker'];
  const rx = radius * 1.25;
  const ry = radius * 0.66;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + 0.3;
    const type = types[i % types.length];
    state.shades.push({
      id: baseId + i, type,
      x: LIGHTHOUSE.x + Math.cos(a) * rx, y: LIGHTHOUSE.y + Math.sin(a) * ry,
      radius: type === 'hulk' ? 30 : type === 'splitter' ? 22 : 16,
      hp: type === 'hulk' ? 3 : type === 'stalker' ? 2 : 1,
      maxHp: type === 'hulk' ? 3 : type === 'stalker' ? 2 : 1,
      speed: 30 + state.wave * 2.0,
      wobblePhase: 0, wobbleSpeed: 1.4, hitFlash: 0, lungeTimer: 1.2, lunging: false,
      shootTimer: 0, burnTimer: 0, burnAcc: 0, slowTimer: 0, target: 'light', bornAt: state.time,
    });
  }
}

/** Reset the scene to a fresh game at a chosen wave, using the game's own director. */
function resetToWave(state, wave) {
  const best = state.best;
  Object.assign(state, createState(20261202), { best, screen: 'play' });
  state.onWaveClear = () => {};
  startWave(state, wave);
}

/** Play one named scene forward, leaving the state ready for a single render. */
export function runShotScene(state, name) {
  const audio = createAudio();
  const input = fakeInput();
  state.screen = 'play';
  state.onWaveClear = () => {};
  startWave(state, 1);

  if (name === 'play') {
    // Play forward until the game is humming (wave 3+, a combo running),
    // then stage a ring of shades around the light and fire a volley at
    // once, so the cover shows the game at its busiest, not an empty sea:
    // the pilot is too good to let shades crowd the light alone, and a
    // longer run would let it clear the staged ring too. A wave clear puts
    // the game on the upgrade screen, so take the first card and keep going.
    let seconds = 0;
    while (seconds < 90) {
      if (state.screen === 'upgrade') {
        input.queue('choice1');
        step(state, input, audio, STEP);
        seconds += STEP;
        continue;
      }
      if (state.screen !== 'play') break;
      kitePilot(state, input, null, true);
      step(state, input, audio, STEP);
      seconds += STEP;
      if (state.wave >= 3 && state.score > 0 && state.combo >= 2) {
        state.keeper.x = 520;
        state.keeper.y = 350;
        stageRing(state, 5, 210, 700);
        finishWithArrows(state, input, audio);
        stagePickup(state, 'heart', 1120, 300);
        return;
      }
    }
    if (state.screen === 'upgrade') {
      input.queue('choice1');
      step(state, input, audio, STEP);
    }
    if (state.screen === 'play') {
      state.keeper.x = 520;
      state.keeper.y = 350;
      stageRing(state, 5, 210, 700);
      finishWithArrows(state, input, audio);
    }
    stagePickup(state, 'heart', 1120, 300);
    return;
  }
  if (name === 'upgrade') {
    // Play wave 1 to its clear and stop on the upgrade choice: the frame
    // must show all three cards, the score and the hearts, nothing chosen
    // yet. If the pilot somehow loses, replay it untouchable.
    let seconds = 0;
    while (seconds < 120) {
      if (state.screen === 'upgrade') {
        state.keeper.invuln = 0;
        return;
      }
      if (state.screen === 'over') {
        resetToWave(state, 1);
        state.keeper.invuln = 999;
      }
      if (state.screen === 'play') {
        kitePilot(state, input, null, false);
        step(state, input, audio, STEP);
      }
      seconds += STEP;
    }
    // Fallback: force the choice screen on a fresh wave-1 clear.
    if (state.screen !== 'upgrade') {
      resetToWave(state, 1);
      state.shades.length = 0;
      state.waveSpawned = state.waveTotal;
      step(state, input, audio, STEP);
      if (state.screen === 'upgrade') state.keeper.invuln = 0;
    }
    return;
  }
  if (name === 'flare') {
    // A late wave at its tensest: play forward to build score, then stage
    // the moment the flare exists for — shades packed around the light — with
    // the game's own ring spawn, and capture it just after the flare fires,
    // while its shockwave ring is still expanding.
    runSeconds(state, input, audio, 45, (s, inp) => kitePilot(s, inp, null, true));
    if (state.screen !== 'play') {
      // The pilot died on the way: restart at wave 3, but keep the score it
      // earned, so the frame shows a real run, not a fresh one.
      const keep = { score: state.score, kills: state.kills, bestCombo: state.bestCombo };
      resetToWave(state, 3);
      Object.assign(state, keep);
    }
    // If the wave is between fights or nearly cleared, wait for (or start) a
    // fresh one, so the flare does not clear the wave and its banner
    // collides with the blast.
    let guard = 0;
    while (state.screen === 'play' && state.waveState !== 'fighting' && guard < 600) {
      kitePilot(state, input, null, true);
      step(state, input, audio, STEP);
      guard += 1;
    }
    if (state.screen === 'play' && state.waveTotal - state.waveSpawned <= 2 && state.shades.length <= 2) {
      startWave(state, state.wave + 1);
    }
    stageRing(state, 7, 200, 800);
    let seconds = 0;
    let flaredAt = -1;
    while (seconds < 4 && state.screen === 'play') {
      kitePilot(state, input, 4, true);
      step(state, input, audio, STEP);
      seconds += STEP;
      if (flaredAt < 0 && state.flareCharges < 3) flaredAt = seconds;
      if (flaredAt >= 0 && seconds - flaredAt > 0.15) {
        finishWithArrows(state, input, audio);
        return;
      }
      if (state.screen === 'play' && countNear(state, 260) >= 4 && state.flareCharges === 3) {
        // The pilot never flared: fire one by hand, the way a player would.
        input.queue('flare');
      }
    }
    return;
  }
  if (name === 'surge') {
    // A storm surge wave: play forward until wave 6 starts (every 3rd wave
    // surges) and catch it while its banner is still up, then stage a ring
    // of shades and let a volley answer, so the frame shows the rain, the
    // banner, the packed field and the arrows at once.
    let seconds = 0;
    while (seconds < 240 && state.screen === 'play') {
      kitePilot(state, input, 3, true);
      step(state, input, audio, STEP);
      seconds += STEP;
      if (state.wave === 6 && state.waveState === 'fighting' && state.bannerTimer > 0.9) {
        state.keeper.x = 520;
        state.keeper.y = 350;
        stageRing(state, 6, 210, 750);
        finishWithArrows(state, input, audio);
        stagePickup(state, 'shield', 160, 300);
        return;
      }
    }
    // Fallback: jump straight to a surge wave and stage the moment, keeping
    // the score the run earned so far.
    if (state.screen !== 'play') {
      const keep = { score: state.score, kills: state.kills, bestCombo: state.bestCombo };
      resetToWave(state, 6);
      Object.assign(state, keep);
    } else startWave(state, 6);
    state.keeper.x = 520;
    state.keeper.y = 350;
    stageRing(state, 6, 210, 750);
    finishWithArrows(state, input, audio);
    stagePickup(state, 'shield', 160, 300);
    return;
  }
  if (name === 'boss') {
    // The miniboss frame: jump straight to wave 10, where the director
    // spawns a crowned miniboss and raises the MINIBOSS banner, then stage
    // a ring of shades and let a volley answer, so the frame shows the
    // banner, the crowned miniboss with its health bar, the packed field
    // and the arrows at once.
    resetToWave(state, 10);
    state.keeper.x = 520;
    state.keeper.y = 350;
    stageRing(state, 5, 210, 700);
    finishWithArrows(state, input, audio);
    stagePickup(state, 'heart', 160, 300);
    return;
  }
  if (name === 'over') {
    // First play well for a while, so the final score is a real run's score,
    // then go dozy: always moving, never shooting, until the dark catches it.
    let seconds = 0;
    while (seconds < 40 && (state.screen === 'play' || state.screen === 'upgrade')) {
      if (state.screen === 'upgrade') input.queue('choice1');
      else kitePilot(state, input, null, true);
      step(state, input, audio, STEP);
      seconds += STEP;
    }
    while (seconds < 150 && state.screen === 'play') {
      dozyPilot(state, input);
      step(state, input, audio, STEP);
      seconds += STEP;
    }
    if (state.screen === 'play') {
      // The dozy pilot held on longer than expected: hurry the ending along
      // with one life and one heart left and shades already at the door.
      state.lives = 1;
      state.keeper.hp = 1;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        state.shades.push({
          id: 900 + i, type: 'drifter', x: state.keeper.x + Math.cos(a) * 130, y: state.keeper.y + Math.sin(a) * 130,
          radius: 18, hp: 1, maxHp: 1, speed: 40, wobblePhase: 0, wobbleSpeed: 1, hitFlash: 0, lungeTimer: 0, lunging: false,
          shootTimer: 0, burnTimer: 0, burnAcc: 0, slowTimer: 0, target: 'keeper', bornAt: state.time,
        });
      }
      runSeconds(state, input, audio, 30, (s, inp) => dozyPilot(s, inp));
    }
  }
}
