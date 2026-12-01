// Beaconkeeper — wave design: how many shades a wave throws, in what patterns,
// and when the next one starts. Difficulty rises in readable steps: more shades,
// faster spawns, new types (see entities.pickType), and the occasional golden wisp.
import { SCORE, WAVE } from './config.js';
import { spawnBurst, spawnWisp } from './entities.js';

const PATTERNS = ['stream', 'arc', 'ring', 'stream', 'arc'];

/** Start wave `n`: reset the spawn queue and announce it. */
export function startWave(state, n) {
  state.wave = n;
  state.waveTotal = WAVE.baseCount + WAVE.perWave * n;
  state.waveSpawned = 0;
  state.spawnTimer = 0.6;
  state.spawnInterval = Math.max(
    WAVE.spawnIntervalMin,
    WAVE.spawnIntervalStart - (n - 1) * 0.09,
  );
  state.wispTimer = 6 + state.rng() * 6;
  state.banner = `WAVE ${n}`;
  state.bannerTimer = 1.6;
  state.waveState = 'fighting';
}

/** One step of the wave director: spawn shades, the golden wisp, and detect a clear. */
export function updateWave(state, dt) {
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
    state.waveState = 'intermission';
    state.intermission = WAVE.intermissionSeconds;
    state.onWaveClear();
  }
}
