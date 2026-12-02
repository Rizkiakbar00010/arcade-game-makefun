// Beaconkeeper II: Stormlight — wave design: how many shades a wave throws,
// in what patterns, and when the next one starts. Difficulty rises in readable
// steps: more shades, faster spawns, new types (see entities.pickType), and
// every third wave is a STORM SURGE — rain, faster spawns, and points worth
// half again. A cleared wave pays a bonus and refills one flare charge, then
// the keeper picks 1 of 3 upgrades before the next wave starts.
import { SCORE, WAVE } from './config.js';
import { spawnBoss, spawnBurst, spawnMiniboss, spawnWisp } from './entities.js';
import { rollUpgrades } from './upgrades.js';

const PATTERNS = ['stream', 'arc', 'ring', 'stream', 'arc'];

/** Which boss, if any, a wave carries: the Storm King every 50th wave, a
 * miniboss every other 10th. Everything else is a normal wave. */
export function bossKindForWave(n) {
  if (n % 50 === 0) return 'big';
  if (n % 10 === 0) return 'mini';
  return null;
}

/** Start wave `n`: reset the spawn queue and announce it. */
export function startWave(state, n) {
  state.wave = n;
  state.surge = n % WAVE.surgeEvery === 0;
  state.bossKind = bossKindForWave(n);
  // A big-boss wave is about the boss: a small escort, not two hundred shades.
  state.waveTotal = state.bossKind === 'big'
    ? WAVE.bossEscort
    : WAVE.baseCount + WAVE.perWave * n + (state.surge ? 6 : 0);
  state.waveSpawned = 0;
  state.spawnTimer = 0.6;
  // Spawns quicken as waves climb, with a floor that keeps them dodgeable.
  const floor = Math.max(0.2, WAVE.spawnIntervalMin - Math.floor((n - 1) / 10) * 0.02);
  const interval = Math.max(
    floor,
    WAVE.spawnIntervalStart - (n - 1) * 0.09,
  );
  state.spawnInterval = state.surge ? interval * 0.55 : interval;
  state.wispTimer = 6 + state.rng() * 6;
  state.banner = state.bossKind === 'big' ? 'BIG BOSS — THE STORM KING'
    : state.bossKind === 'mini' ? `MINIBOSS — WAVE ${n}`
    : state.surge ? `WAVE ${n} — STORM SURGE` : `WAVE ${n}`;
  state.bannerTimer = state.bossKind ? 2.4 : 1.6;
  state.waveState = 'fighting';
  if (state.bossKind === 'big') spawnBoss(state, n);
  else if (state.bossKind === 'mini') spawnMiniboss(state, n);
}

/** One step of the wave director: spawn shades, the golden wisp, and detect a clear. */
export function updateWave(state, dt) {
  if (state.waveState === 'cleared') {
    // The breather after a clear: the banner shows, then the upgrade choice.
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) {
      if (state.screen === 'play') {
        state.upgradeBonus = false;
        rollUpgrades(state);
        state.screen = 'upgrade';
        state.bannerTimer = 0;
      } else {
        // Attract mode on the title screen never shows upgrades: roll on.
        state.waveState = 'intermission';
        state.intermission = WAVE.intermissionSeconds;
      }
    }
    return;
  }
  if (state.waveState === 'intermission') {
    state.intermission -= dt;
    if (state.intermission <= 0) startWave(state, state.wave + 1);
    return;
  }
  if (state.waveState !== 'fighting') return;

  state.spawnTimer -= dt;
  if (state.waveSpawned < state.waveTotal && state.spawnTimer <= 0) {
    const burst = state.wave >= 3 && state.rng() < 0.3 ? 3 : 1;
    const pattern = PATTERNS[Math.floor(state.rng() * PATTERNS.length)];
    spawnBurst(state, pattern, Math.min(burst, state.waveTotal - state.waveSpawned));
    state.waveSpawned += Math.min(burst, state.waveTotal - state.waveSpawned);
    state.spawnTimer = state.spawnInterval * (0.75 + state.rng() * 0.5);
  }

  state.wispTimer -= dt;
  if (state.wispTimer <= 0) {
    spawnWisp(state);
    state.wispTimer = 9 + state.rng() * 7;
  }

  if (state.waveSpawned >= state.waveTotal && state.shades.length === 0) {
    const bonus = SCORE.waveClearBase * state.wave;
    // Attract mode on the title screen runs the same director; it never scores.
    if (state.screen === 'play') {
      state.score += bonus;
      state.flareCharges = Math.min(3, state.flareCharges + 1);
    }
    state.banner = `WAVE ${state.wave} CLEAR  +${bonus}`;
    state.bannerTimer = WAVE.clearBannerSeconds;
    state.waveState = 'cleared';
    state.clearTimer = WAVE.clearBannerSeconds;
    state.onWaveClear();
  }
}
