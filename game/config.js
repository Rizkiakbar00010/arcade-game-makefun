// Beaconkeeper — tuning constants. One file, every number that shapes the game,
// so balance can be read and changed without hunting through the logic.
export const VIEW = { width: 1280, height: 720 };
export const LIGHTHOUSE = { x: 640, y: 360, radius: 42, safeRadius: 66 };
export const BEAM = {
  length: 620,
  halfWidth: 0.075, // radians either side of the aim angle
  heatPerSecond: 34,
  coolPerSecond: 30, // while not firing
  coolWhileFiring: 12,
  overheatAt: 100,
  rearmBelow: 28, // heat must fall this far before the beam fires again
  aimSpeed: 5.2, // radians per second, keyboard aim
};
export const FLARE = { radius: 250, maxCharges: 3, cooldownSeconds: 0.6 };
export const PLAYER = { lives: 3, shieldSeconds: 1.2 };
export const COMBO = { windowSeconds: 1.6, stepEvery: 5, maxMultiplier: 5 };
export const SCORE = {
  killBase: 100,
  dangerBonusMax: 150, // extra points for a kill close to the lighthouse
  wispBonus: 300,
  waveClearBase: 500,
};
export const SHADE_TYPES = {
  drifter: { radius: 16, speed: 30, hp: 1, score: 1.0, body: '#8b5cf6', eye: '#f0abfc', glow: '#a855f7' },
  darter: { radius: 11, speed: 74, hp: 1, score: 1.2, body: '#14b8a6', eye: '#a7f3d0', glow: '#2dd4bf' },
  splitter: { radius: 21, speed: 24, hp: 1, score: 1.5, body: '#f97316', eye: '#fed7aa', glow: '#fb923c' },
  shard: { radius: 9, speed: 58, hp: 1, score: 0.8, body: '#fb7185', eye: '#ffe4e6', glow: '#f43f5e' },
  hulk: { radius: 28, speed: 17, hp: 3, score: 2.5, body: '#e11d48', eye: '#fecdd3', glow: '#f43f5e' },
  wisp: { radius: 12, speed: 95, hp: 1, score: 3.0, body: '#facc15', eye: '#fefce8', glow: '#fde047' },
};
export const WAVE = {
  baseCount: 9,
  perWave: 4,
  spawnIntervalStart: 0.9,
  spawnIntervalMin: 0.3,
  speedPerWave: 2.2,
  intermissionSeconds: 2.4,
  clearBannerSeconds: 2.0,
};
export const TIMING = { step: 1 / 60, maxFrameSeconds: 0.05 };

/** Small deterministic PRNG (mulberry32) so screenshot scenes replay exactly. */
export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Angle difference wrapped to [-PI, PI]. */
export function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}
