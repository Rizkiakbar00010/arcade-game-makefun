// Beaconkeeper — the things that move: driftshades, golden wisps, kill particles
// and floating score text. Spawning, movement and death live here; the rules
// that score a kill live in main.js.
import { BEAM, LIGHTHOUSE, SHADE_TYPES, VIEW, angleDelta, clamp, createRng, distance } from './config.js';

let nextId = 1;

export function spawnShade(state, type, x, y) {
  const def = SHADE_TYPES[type];
  const shade = {
    id: nextId,
    type,
    x,
    y,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed + state.wave * 2.2,
    wobblePhase: state.rng() * Math.PI * 2,
    wobbleSpeed: 1.2 + state.rng() * 1.6,
    hitFlash: 0,
    bornAt: state.time,
  };
  nextId += 1;
  state.shades.push(shade);
  return shade;
}

/** A spawn point on a random screen edge, just outside the view. */
export function edgePoint(rng) {
  const side = Math.floor(rng() * 4);
  const m = 30;
  if (side === 0) return { x: rng() * VIEW.width, y: -m };
  if (side === 1) return { x: VIEW.width + m, y: rng() * VIEW.height };
  if (side === 2) return { x: rng() * VIEW.width, y: VIEW.height + m };
  return { x: -m, y: rng() * VIEW.height };
}

export function spawnBurst(state, pattern, count) {
  const rng = state.rng;
  if (pattern === 'ring') {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + rng() * 0.4;
      spawnShade(state, pickType(state, rng), LIGHTHOUSE.x + Math.cos(a) * 560, LIGHTHOUSE.y + Math.sin(a) * 380);
    }
    return;
  }
  if (pattern === 'arc') {
    const base = rng() * Math.PI * 2;
    for (let i = 0; i < count; i += 1) {
      const a = base + (i - count / 2) * 0.16;
      spawnShade(state, pickType(state, rng), LIGHTHOUSE.x + Math.cos(a) * 600, LIGHTHOUSE.y + Math.sin(a) * 400);
    }
    return;
  }
  for (let i = 0; i < count; i += 1) {
    const p = edgePoint(rng);
    spawnShade(state, pickType(state, rng), p.x, p.y);
  }
}

/** Which shade type a spawn becomes: harder types unlock with the wave. */
export function pickType(state, rng) {
  const wave = state.wave;
  const roll = rng();
  if (wave >= 4 && roll < 0.1) return 'hulk';
  if (wave >= 3 && roll < 0.24) return 'splitter';
  if (wave >= 2 && roll < 0.42) return 'darter';
  return 'drifter';
}

export function spawnWisp(state) {
  const p = edgePoint(state.rng);
  const wisp = {
    id: nextId,
    type: 'wisp',
    x: p.x,
    y: p.y,
    radius: SHADE_TYPES.wisp.radius,
    hp: 1,
    maxHp: 1,
    speed: SHADE_TYPES.wisp.speed,
    wobblePhase: 0,
    wobbleSpeed: 0,
    hitFlash: 0,
    bornAt: state.time,
  };
  nextId += 1;
  state.shades.push(wisp);
  return wisp;
}

/** Move every shade a step toward the lighthouse. Returns shades that reached it. */
export function moveShades(state, dt) {
  const arrived = [];
  for (const shade of state.shades) {
    const dx = LIGHTHOUSE.x - shade.x;
    const dy = LIGHTHOUSE.y - shade.y;
    const dist = Math.hypot(dx, dy) || 1;
    let vx = (dx / dist) * shade.speed;
    let vy = (dy / dist) * shade.speed;
    // Darters zigzag; drifters sway; hulks plough straight on.
    if (shade.type === 'darter') {
      const perp = Math.sin(state.time * 3.2 + shade.wobblePhase) * 46;
      vx += (-dy / dist) * perp * dt * 4;
      vy += (dx / dist) * perp * dt * 4;
    } else if (shade.type !== 'hulk') {
      const sway = Math.sin(state.time * shade.wobbleSpeed + shade.wobblePhase) * 14;
      vx += (-dy / dist) * sway;
      vy += (dx / dist) * sway;
    }
    shade.x += vx * dt;
    shade.y += vy * dt;
    if (shade.hitFlash > 0) shade.hitFlash -= dt;
    if (dist <= LIGHTHOUSE.safeRadius + shade.radius * 0.4) arrived.push(shade);
  }
  return arrived;
}

/** Is this shade inside the beam cone right now? */
export function inBeam(shade, aimAngle) {
  const dx = shade.x - LIGHTHOUSE.x;
  const dy = shade.y - LIGHTHOUSE.y;
  const dist = Math.hypot(dx, dy);
  if (dist > BEAM.length + shade.radius) return false;
  if (dist < LIGHTHOUSE.radius) return false;
  const angle = Math.atan2(dy, dx);
  return Math.abs(angleDelta(angle, aimAngle)) <= BEAM.halfWidth + Math.asin(clamp(shade.radius / Math.max(dist, 1), 0, 1));
}

export function removeShade(state, shade) {
  const i = state.shades.indexOf(shade);
  if (i >= 0) state.shades.splice(i, 1);
}

/** Kill a shade: particles, floating points, and a splitter's two shards. */
export function killShade(state, shade, points) {
  removeShade(state, shade);
  burstParticles(state, shade.x, shade.y, SHADE_TYPES[shade.type].glow, shade.type === 'hulk' ? 26 : 14);
  if (points > 0) addFloater(state, shade.x, shade.y - 14, `+${points}`, '#fde68a');
  if (shade.type === 'splitter') {
    for (let k = 0; k < 2; k += 1) {
      const shard = spawnShade(state, 'shard', shade.x + (k === 0 ? -14 : 14), shade.y);
      shard.speed = SHADE_TYPES.shard.speed + state.wave;
    }
  }
}

export function burstParticles(state, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 160;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
      size: 2 + Math.random() * 3.5,
      color,
    });
  }
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

export function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
}

export { createRng, distance };
