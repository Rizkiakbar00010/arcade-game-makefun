// Beaconkeeper — the game itself: state, the frame loop, and the rules.
// One rule in ten seconds: aim the beam, burn the shades before they reach
// the light. The depth is in the scoring: kills near the lighthouse pay more,
// chained kills raise a combo multiplier, and the beam overheats if you hold it.
import { BEAM, COMBO, FLARE, LIGHTHOUSE, PLAYER, SCORE, SHADE_TYPES, TIMING, VIEW, angleDelta, clamp, createRng } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { burstParticles, inBeam, killShade, moveShades, removeShade, updateParticles, addFloater } from './entities.js';
import { startWave, updateWave } from './waves.js';
import { render } from './render.js';
import { runShotScene } from './shots.js';

export function createState(seed) {
  return {
    screen: 'title', // title | play | over
    paused: false,
    time: 0,
    rng: createRng(seed),
    score: 0,
    best: 0,
    lives: PLAYER.lives,
    wave: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    kills: 0,
    aimAngle: -Math.PI / 2,
    beamOn: false,
    heat: 0,
    overheated: false,
    flareCharges: FLARE.maxCharges,
    flareCooldown: 0,
    shieldTimer: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    waveState: 'idle', // idle | fighting | intermission
    waveTotal: 0,
    waveSpawned: 0,
    spawnTimer: 0,
    spawnInterval: 1,
    wispTimer: 10,
    intermission: 0,
    shades: [],
    particles: [],
    floaters: [],
    nearestThreat: null,
    stars: makeStars(createRng(seed + 7)),
    onWaveClear() {},
  };
}

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: rng() * VIEW.width,
      y: rng() * VIEW.height,
      size: rng() < 0.85 ? 2 : 3,
      twinkle: 0.6 + rng() * 2,
      phase: rng() * Math.PI * 2,
    });
  }
  return stars;
}

/** The nearest shade to the lighthouse: the threat the player must see first. */
function updateNearestThreat(state) {
  let best = null;
  let bestDist = Infinity;
  for (const shade of state.shades) {
    const d = Math.hypot(shade.x - LIGHTHOUSE.x, shade.y - LIGHTHOUSE.y);
    if (d < bestDist) {
      bestDist = d;
      best = shade;
    }
  }
  state.nearestThreat = best;
}

function multiplier(state) {
  return Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.stepEvery));
}

/** Award a kill: distance danger bonus, then the combo multiplier. */
function awardKill(state, shade) {
  const dist = Math.hypot(shade.x - LIGHTHOUSE.x, shade.y - LIGHTHOUSE.y);
  const closeness = clamp(1 - dist / 620, 0, 1);
  const danger = Math.round(SCORE.dangerBonusMax * closeness);
  const base = Math.round((SCORE.killBase + danger) * SHADE_TYPES[shade.type].score);
  const points = base * multiplier(state);
  state.score += points;
  state.combo += 1;
  state.comboTimer = COMBO.windowSeconds;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.kills += 1;
  return points;
}

function fireBeam(state, audio, dt) {
  state.beamOn = true;
  state.heat += BEAM.heatPerSecond * dt;
  if (state.heat >= BEAM.overheatAt) {
    state.heat = BEAM.overheatAt;
    state.overheated = true;
    state.beamOn = false;
    audio.overheat();
    return;
  }
  // Every shade inside the cone takes a hit this frame.
  for (const shade of [...state.shades]) {
    if (!inBeam(shade, state.aimAngle)) continue;
    shade.hp -= 1;
    shade.hitFlash = 0.12;
    burstParticles(state, shade.x, shade.y, '#fde047', 3);
    if (shade.hp <= 0) {
      if (shade.type === 'wisp') {
        state.score += SCORE.wispBonus;
        state.heat = Math.max(0, state.heat - 30);
        addFloater(state, shade.x, shade.y - 14, `WISP +${SCORE.wispBonus}`, '#fde047');
        audio.wisp();
        killShade(state, shade, 0);
      } else {
        const points = awardKill(state, shade);
        audio.kill(state.combo);
        killShade(state, shade, points);
      }
    }
  }
}

function fireFlare(state, audio) {
  if (state.flareCharges <= 0 || state.flareCooldown > 0 || state.screen !== 'play') return false;
  state.flareCharges -= 1;
  state.flareCooldown = FLARE.cooldownSeconds;
  state.shake = 10;
  audio.flare();
  burstParticles(state, LIGHTHOUSE.x, LIGHTHOUSE.y, '#38bdf8', 40);
  for (const shade of [...state.shades]) {
    const d = Math.hypot(shade.x - LIGHTHOUSE.x, shade.y - LIGHTHOUSE.y);
    if (d > FLARE.radius + shade.radius) continue;
    if (shade.type === 'wisp') continue;
    shade.hp -= 2;
    if (shade.hp <= 0) {
      const points = awardKill(state, shade);
      killShade(state, shade, points);
    }
  }
  return true;
}

function shadeReachedLight(state, audio, shade) {
  removeShade(state, shade);
  burstParticles(state, shade.x, shade.y, '#ef4444', 22);
  state.shake = 16;
  if (state.shieldTimer > 0) return;
  state.lives -= 1;
  state.shieldTimer = PLAYER.shieldSeconds;
  state.combo = 0;
  state.comboTimer = 0;
  audio.hit();
  // The impact flash-burns the shades crowding the light, so one breach
  // does not cascade into an instant second life lost.
  for (const other of [...state.shades]) {
    const d = Math.hypot(other.x - LIGHTHOUSE.x, other.y - LIGHTHOUSE.y);
    if (d < 150 && other.type !== 'wisp') killShade(state, other, 0);
  }
  if (state.lives <= 0) {
    state.screen = 'over';
    state.beamOn = false;
    state.best = Math.max(state.best, state.score);
    audio.gameOver();
    audio.setBeam(false, 0);
  }
}

function startGame(state, audio) {
  const best = state.best;
  const fresh = createState((Math.random() * 0xffffffff) >>> 0);
  Object.assign(state, fresh, { best, screen: 'play' });
  state.onWaveClear = () => audio.waveClear();
  startWave(state, 1);
  audio.start();
}

export function step(state, input, audio, dt) {
  state.time += dt;
  if (state.bannerTimer > 0) state.bannerTimer -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.flareCooldown > 0) state.flareCooldown -= dt;
  if (state.shieldTimer > 0) state.shieldTimer -= dt;
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  // Keyboard aim: arrows rotate the beam; the mouse aims the same frame it moves.
  if (input.keyLeft) state.aimAngle -= BEAM.aimSpeed * dt;
  if (input.keyRight) state.aimAngle += BEAM.aimSpeed * dt;
  if (!input.keyLeft && !input.keyRight) state.aimAngle = input.aimAngle;

  const pressed = input.takePressed();
  if (pressed.has('mute')) audio.toggleMute();
  if (pressed.has('pause') && state.screen === 'play') state.paused = !state.paused;
  if (state.screen === 'title' && (pressed.has('start') || input.mouseDown)) {
    audio.ensure();
    startGame(state, audio);
  } else if (state.screen === 'over' && (pressed.has('restart') || input.mouseDown)) {
    audio.ensure();
    startGame(state, audio);
  } else if (state.screen === 'play' && pressed.has('restart')) {
    startGame(state, audio);
  }
  if (state.screen !== 'play' || state.paused) return;

  // The beam fires while the mouse is held, unless it overheated.
  if (state.overheated) {
    state.heat -= BEAM.coolPerSecond * dt;
    if (state.heat <= BEAM.rearmBelow) state.overheated = false;
    state.beamOn = false;
  } else if (input.firing) {
    fireBeam(state, audio, dt);
  } else {
    state.beamOn = false;
    state.heat = Math.max(0, state.heat - BEAM.coolPerSecond * dt);
  }
  if (pressed.has('flare')) fireFlare(state, audio);

  updateWave(state, dt);
  const arrived = moveShades(state, dt);
  for (const shade of arrived) shadeReachedLight(state, audio, shade);
  updateParticles(state, dt);
  updateNearestThreat(state);
  audio.setBeam(state.beamOn, state.heat);
}

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const audio = createAudio();
  const input = createInput(canvas);
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');

  // Screenshot scenes: a real game played forward by an autopilot from a fixed
  // seed, so the frame is what a short game really looks like. See shots.js.
  if (shot) {
    const state = createState(20261201);
    state.best = 1840;
    runShotScene(state, shot);
    state.onWaveClear = () => {};
    render(ctx, state);
    window.__beacon = { state, shot, ready: true };
    return;
  }

  const state = createState((Math.random() * 0xffffffff) >>> 0);
  state.onWaveClear = () => audio.waveClear();
  // Title attract mode: shades drift in the dark behind the title, the beam
  // sweeps on its own, so the title screen is alive, not a still image.
  startWave(state, 1);
  state.screen = 'title';

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(TIMING.maxFrameSeconds, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= TIMING.step) {
      step(state, input, audio, TIMING.step);
      acc -= TIMING.step;
    }
    if (state.screen === 'title') {
      // Attract mode: the beam sweeps and shades wander, but nothing scores.
      state.time += dt;
      state.aimAngle += dt * 0.55;
      state.beamOn = true;
      updateWave(state, dt);
      moveShades(state, dt);
      updateParticles(state, dt);
      updateNearestThreat(state);
      if (state.shades.length > 14) state.shades.splice(0, state.shades.length - 14);
    }
    render(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // A small debug handle for play-testing: read-only state, plus the two
  // things a tester needs to drive a real game over and restart.
  window.__beacon = {
    state,
    input,
    start: () => startGame(state, audio),
    spawnNearLight: () => {
      const s = { id: 999, type: 'drifter', x: LIGHTHOUSE.x + 120, y: LIGHTHOUSE.y, radius: 16, hp: 1, maxHp: 1, speed: 40, wobblePhase: 0, wobbleSpeed: 1, hitFlash: 0, bornAt: state.time };
      state.shades.push(s);
      return s;
    },
  };
}

boot();
