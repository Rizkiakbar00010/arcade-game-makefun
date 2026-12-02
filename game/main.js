// Beaconkeeper II: Stormlight — the game itself: state, the frame loop, and
// the rules. One rule in ten seconds: move to dodge, stand still and your bow
// fires on its own. The depth is Archero's loop: shades hunt you AND the
// light, ranged spitters force you to keep moving, and every cleared wave
// lets you pick 1 of 3 upgrades — multishot, fire arrows, crits, and more.
// Kills close to the lighthouse pay more, chained kills raise a combo
// multiplier, and storm surges pay half again.
import { ARROWS, BOLTS, BOSS, COMBO, FLARE, KEEPER, LIGHTHOUSE, PICKUP_TYPES, PLAYER, SCORE, SHADE_TYPES, TIMING, VIEW, clamp, distance } from './config.js';
import { createRng } from './random.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { addFloater, addShockwave, burstParticles, killShade, moveArrows, moveBolts, movePickups, moveShades, removePickup, removeShade, spawnBoss, spawnMiniboss, spawnPickup, updateParticles } from './entities.js';
import { startWave, updateWave } from './waves.js';
import { applyUpgrade, defaultMods, rollBonusUpgrades } from './upgrades.js';
import { render } from './render.js';
import { runShotScene } from './shots.js';

export function createState(seed) {
  return {
    screen: 'title', // title | play | upgrade | over
    paused: false,
    time: 0,
    rng: createRng(seed),
    score: 0,
    best: 0,
    lives: PLAYER.lives,
    wave: 0,
    surge: false,
    bossKind: null, // null | 'mini' | 'big' for the current wave
    boss: null, // the live big boss, for its top health bar
    extraPick: false, // a boss fell: one more upgrade pick after this wave
    bonusRare: null, // a big boss fell: the bonus pick leads with this rare card
    upgradeBonus: false, // the open upgrade screen is a boss bonus pick
    minibossesBeaten: 0,
    bossesBeaten: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    kills: 0,
    keeper: {
      x: KEEPER.startX, y: KEEPER.startY, radius: KEEPER.radius,
      hp: KEEPER.hp, maxHp: KEEPER.hp,
      vx: 0, vy: 0, facing: -Math.PI / 2,
      invuln: 0, shield: false,
    },
    mods: defaultMods(),
    fireTimer: 0,
    stationary: true,
    hintTimer: 0,
    flareCharges: FLARE.maxCharges,
    flareCooldown: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    waveState: 'idle', // idle | fighting | cleared | intermission
    waveTotal: 0,
    waveSpawned: 0,
    spawnTimer: 0,
    spawnInterval: 1,
    wispTimer: 10,
    intermission: 0,
    clearTimer: 0,
    upgradesTaken: [],
    upgradeChoices: null,
    upgradeRects: [],
    shades: [],
    arrows: [],
    bolts: [],
    pickups: [],
    particles: [],
    floaters: [],
    shockwaves: [],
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
      y: rng() * VIEW.height * 0.55,
      size: rng() < 0.85 ? 2 : 3,
      twinkle: 0.6 + rng() * 2,
      phase: rng() * Math.PI * 2,
    });
  }
  return stars;
}

/** The nearest shade to the keeper: the threat the player must dodge first. */
function updateNearestThreat(state) {
  let best = null;
  let bestDist = Infinity;
  for (const shade of state.shades) {
    const d = Math.hypot(shade.x - state.keeper.x, shade.y - state.keeper.y);
    if (d < bestDist) {
      bestDist = d;
      best = shade;
    }
  }
  state.nearestThreat = best;
}

/** The nearest shade to the keeper, for the bow's aim assist. */
function nearestShadeToKeeper(state) {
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

function multiplier(state) {
  return Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.stepEvery));
}

/** Award a kill: distance danger bonus, then the combo multiplier, then surge pay. */
function awardKill(state, shade) {
  const dist = Math.hypot(shade.x - LIGHTHOUSE.x, shade.y - LIGHTHOUSE.y);
  const closeness = clamp(1 - dist / 620, 0, 1);
  const danger = Math.round(SCORE.dangerBonusMax * closeness);
  const base = Math.round((SCORE.killBase + danger) * SHADE_TYPES[shade.type].score);
  let points = base * multiplier(state);
  if (state.surge) points = Math.round(points * SCORE.surgeMultiplier);
  state.score += points;
  state.combo += 1;
  state.comboTimer = COMBO.windowSeconds;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.kills += 1;
  return points;
}

/** Resolve a shade's death: wisps pay a flat bonus and heal; bosses pay
 * their reward and earn a bonus pick; the rest score. */
function resolveKill(state, audio, shade, crit) {
  if (shade.type === 'wisp') {
    state.score += SCORE.wispBonus;
    state.keeper.hp = Math.min(state.keeper.maxHp, state.keeper.hp + 1);
    addFloater(state, shade.x, shade.y - 14, `WISP +${SCORE.wispBonus}`, '#fde047');
    audio.wisp();
    killShade(state, shade, 0);
    return;
  }
  if (shade.bossKind === 'mini') {
    const bonus = BOSS.mini.rewardScore + BOSS.mini.rewardPerWave * state.wave;
    state.score += bonus;
    state.minibossesBeaten += 1;
    state.extraPick = true;
    addFloater(state, shade.x, shade.y - 20, `MINIBOSS +${bonus}`, '#fbbf24');
    spawnPickup(state, 'heart', shade.x - 34, shade.y);
    spawnPickup(state, 'flare', shade.x + 34, shade.y);
    state.banner = 'MINIBOSS DOWN!  BONUS PICK AFTER THIS WAVE';
    state.bannerTimer = 2.0;
    audio.waveClear();
    killShade(state, shade, 0);
    return;
  }
  if (shade.bossKind === 'big') {
    state.score += BOSS.big.rewardScore;
    state.bossesBeaten += 1;
    state.keeper.hp = state.keeper.maxHp; // the Storm King's fall heals you whole
    state.extraPick = true;
    state.bonusRare = 'stormcrown';
    state.boss = null;
    state.banner = 'THE STORM KING FALLS!  FULL HEAL + RARE PICK';
    state.bannerTimer = 2.4;
    addFloater(state, shade.x, shade.y - 20, `BOSS +${BOSS.big.rewardScore}`, '#a855f7');
    addShockwave(state, shade.x, shade.y, '#a855f7', 320);
    audio.waveClear();
    killShade(state, shade, 0);
    return;
  }
  const points = awardKill(state, shade);
  if (crit) addFloater(state, shade.x, shade.y - 34, 'CRIT!', '#fb923c');
  audio.kill(state.combo);
  killShade(state, shade, points);
}

function collectPickup(state, audio, pickup) {
  removePickup(state, pickup);
  const def = PICKUP_TYPES[pickup.kind];
  addFloater(state, pickup.x, pickup.y - 18, def.text, def.color);
  burstParticles(state, pickup.x, pickup.y, def.color, 12);
  audio.pickup();
  if (pickup.kind === 'heart') state.keeper.hp = Math.min(state.keeper.maxHp, state.keeper.hp + 1);
  else if (pickup.kind === 'flare') state.flareCharges = Math.min(FLARE.maxCharges, state.flareCharges + 1);
  else if (pickup.kind === 'shield') state.keeper.shield = true;
}

function fireVolley(state, audio) {
  const target = nearestShadeToKeeper(state);
  if (!target) return;
  const mods = state.mods;
  const keeper = state.keeper;
  const base = Math.atan2(target.y - keeper.y, target.x - keeper.x);
  keeper.facing = base;
  const n = mods.arrows;
  const dmg = ARROWS.damage + (mods.damage ?? 0);
  for (let i = 0; i < n; i += 1) {
    const angle = base + (i - (n - 1) / 2) * ARROWS.spread + (state.rng() - 0.5) * 2 * ARROWS.jitter;
    const crit = state.rng() < mods.crit;
    state.arrows.push({
      x: keeper.x + Math.cos(angle) * 20,
      y: keeper.y + Math.sin(angle) * 20,
      vx: Math.cos(angle) * ARROWS.speed,
      vy: Math.sin(angle) * ARROWS.speed,
      angle,
      damage: crit ? dmg * 2 : dmg,
      pierce: mods.pierce,
      burn: mods.burn,
      slow: mods.slow,
      crit,
      hitIds: new Set(),
      trail: [],
    });
  }
  audio.shoot();
}

function fireFlare(state, audio) {
  if (state.flareCharges <= 0 || state.flareCooldown > 0 || state.screen !== 'play') return false;
  state.flareCharges -= 1;
  state.flareCooldown = FLARE.cooldownSeconds;
  state.shake = 10;
  audio.flare();
  burstParticles(state, LIGHTHOUSE.x, LIGHTHOUSE.y, '#38bdf8', 40);
  addShockwave(state, LIGHTHOUSE.x, LIGHTHOUSE.y, '#38bdf8', FLARE.radius);
  for (const shade of [...state.shades]) {
    const d = Math.hypot(shade.x - LIGHTHOUSE.x, shade.y - LIGHTHOUSE.y);
    if (d > FLARE.radius + shade.radius) continue;
    if (shade.type === 'wisp') continue;
    shade.hp -= 2;
    if (shade.hp <= 0) resolveKill(state, audio, shade, false);
  }
  // The blast also burns enemy bolts out of the sky.
  for (let i = state.bolts.length - 1; i >= 0; i -= 1) {
    const bolt = state.bolts[i];
    if (Math.hypot(bolt.x - LIGHTHOUSE.x, bolt.y - LIGHTHOUSE.y) <= FLARE.radius) {
      burstParticles(state, bolt.x, bolt.y, '#38bdf8', 6);
      state.bolts.splice(i, 1);
    }
  }
  return true;
}

/** The keeper takes a hit: a shield blocks it, otherwise hearts are lost —
 * one for a normal touch, two for a boss or a late-wave shade. */
function damageKeeper(state, audio, amount = 1) {
  const keeper = state.keeper;
  if (state.screen !== 'play' || keeper.invuln > 0) return;
  if (keeper.shield) {
    keeper.shield = false;
    keeper.invuln = 1.0;
    addFloater(state, keeper.x, keeper.y - 26, 'BLOCKED!', '#4ade80');
    burstParticles(state, keeper.x, keeper.y, '#4ade80', 14);
    audio.hit();
    return;
  }
  keeper.hp -= amount;
  keeper.invuln = KEEPER.invulnSeconds;
  state.shake = 12;
  state.combo = 0;
  state.comboTimer = 0;
  audio.hit();
  burstParticles(state, keeper.x, keeper.y, '#ef4444', 18);
  if (keeper.hp <= 0) endGame(state, audio);
}

function shadeReachedLight(state, audio, shade) {
  removeShade(state, shade);
  burstParticles(state, shade.x, shade.y, '#ef4444', 22);
  state.shake = 16;
  state.lives -= 1;
  state.combo = 0;
  state.comboTimer = 0;
  audio.hit();
  // The impact flash-burns the shades crowding the light, so one breach
  // does not cascade into an instant second life lost. Bosses never burn
  // this way: a boss is a fight, not a bystander.
  for (const other of [...state.shades]) {
    const d = Math.hypot(other.x - LIGHTHOUSE.x, other.y - LIGHTHOUSE.y);
    if (d < 150 && other.type !== 'wisp' && !other.bossKind) killShade(state, other, 0);
  }
  if (state.lives <= 0) endGame(state, audio);
}

function endGame(state, audio) {
  state.screen = 'over';
  state.best = Math.max(state.best, state.score);
  audio.gameOver();
}

function startGame(state, audio) {
  const best = state.best;
  const fresh = createState((Math.random() * 0xffffffff) >>> 0);
  Object.assign(state, fresh, { best, screen: 'play' });
  state.onWaveClear = () => audio.waveClear();
  state.hintTimer = 6; // teach the Archero rule in the first wave
  startWave(state, 1);
  audio.start();
}

/** Burn damage ticks here, in main.js, because a burn kill scores. */
function tickBurn(state, audio, dt) {
  for (const shade of [...state.shades]) {
    if (shade.burnTimer <= 0 || shade.hp <= 0) continue;
    shade.burnTimer -= dt;
    shade.burnAcc += dt;
    if (shade.burnAcc >= 0.5) {
      shade.burnAcc -= 0.5;
      shade.hp -= 1;
      shade.hitFlash = 0.1;
      burstParticles(state, shade.x, shade.y, '#fb923c', 2);
      if (shade.hp <= 0) resolveKill(state, audio, shade, false);
    }
  }
}

/** Move the keeper from keys or a drag; returns true while moving. */
function moveKeeper(state, input, dt) {
  const keeper = state.keeper;
  let vx = 0;
  let vy = 0;
  if (input.keyUp) vy -= 1;
  if (input.keyDown) vy += 1;
  if (input.keyLeft) vx -= 1;
  if (input.keyRight) vx += 1;
  if (vx === 0 && vy === 0 && input.dragging) {
    const dx = input.dragX - keeper.x;
    const dy = input.dragY - keeper.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 10) {
      // Drag chases the pointer: the further the pointer, the faster the step.
      const pull = Math.min(1, dist / 90);
      vx = (dx / dist) * pull;
      vy = (dy / dist) * pull;
    }
  }
  const len = Math.hypot(vx, vy);
  if (len < 0.01) {
    keeper.vx = 0;
    keeper.vy = 0;
    return false;
  }
  const speed = state.mods.moveSpeed;
  keeper.vx = (vx / len) * speed;
  keeper.vy = (vy / len) * speed;
  keeper.x = clamp(keeper.x + keeper.vx * dt, 24, VIEW.width - 24);
  keeper.y = clamp(keeper.y + keeper.vy * dt, 88, 436);
  if (len > 0.01) keeper.facing = Math.atan2(vy, vx);
  return true;
}

export function step(state, input, audio, dt) {
  state.time += dt;
  if (state.bannerTimer > 0) state.bannerTimer -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.flareCooldown > 0) state.flareCooldown -= dt;
  if (state.keeper.invuln > 0) state.keeper.invuln -= dt;
  if (state.hintTimer > 0) state.hintTimer -= dt;
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  const pressed = input.takePressed();
  if (pressed.has('mute')) audio.toggleMute();
  if (pressed.has('pause') && state.screen === 'play') state.paused = !state.paused;

  // The upgrade choice: keys 1/2/3, or a click on one of the three cards.
  if (state.screen === 'upgrade') {
    let pick = -1;
    if (pressed.has('choice1')) pick = 0;
    else if (pressed.has('choice2')) pick = 1;
    else if (pressed.has('choice3')) pick = 2;
    const click = input.takeClick();
    if (pick < 0 && click && state.upgradeChoices) {
      for (let i = 0; i < state.upgradeRects.length; i += 1) {
        const r = state.upgradeRects[i];
        if (click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h) pick = i;
      }
    }
    if (pick >= 0 && state.upgradeChoices && state.upgradeChoices[pick]) {
      const summary = applyUpgrade(state, state.upgradeChoices[pick].id);
      audio.upgrade();
      if (state.extraPick) {
        // A boss fell this wave: one more pick, then back to the fight.
        state.extraPick = false;
        const rare = state.bonusRare;
        state.bonusRare = null;
        rollBonusUpgrades(state, rare);
        state.banner = rare ? 'BOSS REWARD — A RARE CARD!' : 'MINIBOSS REWARD — BONUS PICK!';
        state.bannerTimer = 1.6;
      } else {
        state.upgradeBonus = false;
        state.banner = summary;
        state.bannerTimer = 1.6;
        state.screen = 'play';
        startWave(state, state.wave + 1);
      }
    } else if (pressed.has('restart')) {
      startGame(state, audio);
    }
    return; // the world waits while the keeper chooses
  }

  if (state.screen === 'title' && (pressed.has('start') || input.mouseDown)) {
    audio.ensure();
    input.takeClick(); // the click that started the game must not pick an upgrade card later
    startGame(state, audio);
  } else if (state.screen === 'over' && (pressed.has('restart') || input.mouseDown)) {
    audio.ensure();
    input.takeClick();
    startGame(state, audio);
  } else if (state.screen === 'play' && pressed.has('restart')) {
    startGame(state, audio);
  }
  if (state.screen !== 'play' || state.paused) return;

  // The Archero rule: move to dodge — the bow only fires while you stand still.
  const moving = moveKeeper(state, input, dt);
  state.stationary = !moving;
  if (state.stationary) {
    state.fireTimer += dt;
    if (state.fireTimer >= state.mods.fireInterval) {
      fireVolley(state, audio);
      state.fireTimer = 0;
    }
  }
  if (pressed.has('flare')) fireFlare(state, audio);

  tickBurn(state, audio, dt);
  updateWave(state, dt);
  if (state.screen !== 'play') return; // a clear just opened the upgrade screen
  const moved = moveShades(state, dt);
  for (const bolt of moved.bolts) state.bolts.push(bolt);
  for (const shade of moved.arrived) shadeReachedLight(state, audio, shade);
  if (state.screen !== 'play') return; // the light went out
  for (const shade of moved.hitKeeper) {
    damageKeeper(state, audio, shade.damage ?? 1);
    // A normal shade dies on impact; a boss does not — it is a fight, and
    // the keeper's brief invulnerability keeps one touch from chaining.
    if (!shade.bossKind) killShade(state, shade, 0);
    if (state.screen !== 'play') return;
  }
  for (const hit of moveArrows(state, dt)) {
    if (hit.killed) resolveKill(state, audio, hit.shade, hit.crit);
    else if (hit.crit) addFloater(state, hit.shade.x, hit.shade.y - 30, 'CRIT!', '#fb923c');
  }
  for (const bolt of moveBolts(state, dt)) {
    damageKeeper(state, audio, 1);
    burstParticles(state, bolt.x, bolt.y, '#e879f9', 8);
    if (state.screen !== 'play') return;
  }
  for (const pickup of [...state.pickups]) {
    if (distance(pickup.x, pickup.y, state.keeper.x, state.keeper.y) <= pickup.radius + state.keeper.radius + 8) {
      collectPickup(state, audio, pickup);
    }
  }
  movePickups(state, dt);
  updateParticles(state, dt);
  updateNearestThreat(state);
}

/** Attract mode: the title screen plays itself — the keeper stands and shoots
 * while shades drift in, so the title is alive, not a still image. Nothing
 * scores and the keeper cannot die here. */
export function attractStep(state, audio, dt) {
  state.time += dt;
  state.keeper.invuln = 1;
  updateWave(state, dt);
  const moved = moveShades(state, dt);
  for (const bolt of moved.bolts) state.bolts.push(bolt);
  for (const shade of moved.arrived) removeShade(state, shade);
  for (const shade of moved.hitKeeper) removeShade(state, shade);
  state.fireTimer += dt;
  if (state.fireTimer >= state.mods.fireInterval) {
    fireVolley(state, audio);
    state.fireTimer = 0;
  }
  for (const hit of moveArrows(state, dt)) {
    if (hit.killed) killShade(state, hit.shade, 0);
  }
  moveBolts(state, dt);
  movePickups(state, dt);
  updateParticles(state, dt);
  updateNearestThreat(state);
  if (state.shades.length > 14) state.shades.splice(0, state.shades.length - 14);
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
    const state = createState(20261202);
    state.best = 1840;
    runShotScene(state, shot);
    state.onWaveClear = () => {};
    render(ctx, state);
    window.__beacon = { state, shot, ready: true };
    return;
  }

  const state = createState((Math.random() * 0xffffffff) >>> 0);
  state.onWaveClear = () => audio.waveClear();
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
    if (state.screen === 'title') attractStep(state, audio, dt);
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
    spawnBoss: (wave) => spawnBoss(state, wave ?? state.wave),
    spawnMiniboss: (wave) => spawnMiniboss(state, wave ?? state.wave),
    spawnNearLight: () => {
      const s = { id: 999, type: 'drifter', x: LIGHTHOUSE.x + 120, y: LIGHTHOUSE.y, radius: 18, hp: 1, maxHp: 1, speed: 40, wobblePhase: 0, wobbleSpeed: 1, hitFlash: 0, lungeTimer: 0, lunging: false, shootTimer: 0, burnTimer: 0, burnAcc: 0, slowTimer: 0, target: 'light', bornAt: state.time };
      state.shades.push(s);
      return s;
    },
  };
}

boot();
