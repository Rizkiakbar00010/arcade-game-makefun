// Beaconkeeper II: Stormlight — the things that move: driftshades, golden
// wisps, pickups, the keeper's arrows, enemy bolts, kill particles, floating
// score text and flare shockwaves. Spawning, movement and death live here;
// the rules that score a kill live in main.js.
import { BOLTS, BOSS, KEEPER_HUNT, LIGHTHOUSE, PICKUP_TYPES, SHADE_TYPES, SPITTER, VIEW, clamp, distance, waveScale } from './config.js';

let nextId = 1;

export function spawnShade(state, type, x, y) {
  const def = SHADE_TYPES[type];
  const hunt = KEEPER_HUNT[type] ?? 0;
  const scale = waveScale(state.wave);
  const hp = Math.ceil(def.hp * scale.hpMult);
  const shade = {
    id: nextId,
    type,
    x,
    y,
    radius: def.radius,
    hp,
    maxHp: hp,
    speed: def.speed * scale.speedMult,
    damage: scale.contactDamage,
    bossKind: null,
    wobblePhase: state.rng() * Math.PI * 2,
    wobbleSpeed: 1.2 + state.rng() * 1.6,
    hitFlash: 0,
    lungeTimer: 0, // stalker: counts down to its telegraphed dash
    lunging: false,
    shootTimer: SPITTER.shootEvery + state.rng() * SPITTER.shootJitter,
    attackTimer: 0, // bosses: counts down to their next radial burst
    summonTimer: 0, // bosses: counts down to their next summon
    volleyTimer: 0, // big boss: counts down to its next aimed volley
    enraged: false, // big boss: enrages below 30% HP
    burnTimer: 0, // fire arrows: seconds of burning left
    burnAcc: 0, // burn damage ticks every half second
    slowTimer: 0, // frost arrows: seconds of 40% slow left
    target: state.rng() < hunt ? 'keeper' : 'light',
    bornAt: state.time,
  };
  nextId += 1;
  state.shades.push(shade);
  return shade;
}

/** A miniboss: one huge crowned hexagon. It enters at the right of the
 * field, clear of the wave banner and the lighthouse, low enough that its
 * health bar clears the HUD bar. */
export function spawnMiniboss(state, wave) {
  const def = BOSS.mini;
  const hp = def.hpBase + def.hpPerWave * wave;
  const shade = {
    id: nextId, type: 'miniboss', x: LIGHTHOUSE.x + 260, y: 380,
    radius: def.radius, hp, maxHp: hp, speed: def.speed, damage: def.damage,
    bossKind: 'mini',
    wobblePhase: 0, wobbleSpeed: 0, hitFlash: 0,
    lungeTimer: 0, lunging: false, shootTimer: 0,
    attackTimer: def.burstEvery, summonTimer: def.summonEvery, volleyTimer: 0,
    enraged: false, burnTimer: 0, burnAcc: 0, slowTimer: 0,
    target: 'keeper', bornAt: state.time,
  };
  nextId += 1;
  state.shades.push(shade);
  return shade;
}

/** The big boss: THE STORM KING, a huge storm orb hovering over the light —
 * low enough that its overhead health bar clears the HUD bar. */
export function spawnBoss(state, wave) {
  const def = BOSS.big;
  const hp = def.hpBase + def.hpPerWave * wave;
  const shade = {
    id: nextId, type: 'boss', x: LIGHTHOUSE.x, y: 190,
    radius: def.radius, hp, maxHp: hp, speed: def.speed, damage: def.damage,
    bossKind: 'big',
    wobblePhase: 0, wobbleSpeed: 0, hitFlash: 0,
    lungeTimer: 0, lunging: false, shootTimer: 0,
    attackTimer: def.burstEvery, summonTimer: def.summonEvery, volleyTimer: def.volleyEvery,
    enraged: false, burnTimer: 0, burnAcc: 0, slowTimer: 0,
    target: 'keeper', bornAt: state.time,
  };
  nextId += 1;
  state.shades.push(shade);
  state.boss = shade;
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
      spawnShade(state, pickType(state, rng), LIGHTHOUSE.x + Math.cos(a) * 560, LIGHTHOUSE.y + Math.sin(a) * 300);
    }
    return;
  }
  if (pattern === 'arc') {
    const base = rng() * Math.PI * 2;
    for (let i = 0; i < count; i += 1) {
      const a = base + (i - count / 2) * 0.16;
      spawnShade(state, pickType(state, rng), LIGHTHOUSE.x + Math.cos(a) * 600, LIGHTHOUSE.y + Math.sin(a) * 320);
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
  if (wave >= 2 && roll < 0.12) return 'spitter';
  if (wave >= 5 && roll < 0.21) return 'stalker';
  if (wave >= 4 && roll < 0.31) return 'hulk';
  if (wave >= 3 && roll < 0.45) return 'splitter';
  if (wave >= 2 && roll < 0.65) return 'darter';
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
    damage: 1,
    bossKind: null,
    wobblePhase: 0,
    wobbleSpeed: 0,
    hitFlash: 0,
    lungeTimer: 0,
    lunging: false,
    shootTimer: 0,
    attackTimer: 0,
    summonTimer: 0,
    volleyTimer: 0,
    enraged: false,
    burnTimer: 0,
    burnAcc: 0,
    slowTimer: 0,
    target: 'light',
    bornAt: state.time,
  };
  nextId += 1;
  state.shades.push(wisp);
  return wisp;
}

/** A pickup drifts slowly toward the lighthouse; the keeper collects it by walking over it. */
export function spawnPickup(state, kind, x, y) {
  const pickup = {
    id: nextId,
    kind,
    x,
    y,
    radius: 15,
    bornAt: state.time,
    bobPhase: state.rng() * Math.PI * 2,
  };
  nextId += 1;
  state.pickups.push(pickup);
  return pickup;
}

/** Hulks and splitters sometimes drop a pickup when they burn. */
export function maybeDropPickup(state, shade) {
  if (shade.type !== 'hulk' && shade.type !== 'splitter') return;
  if (state.rng() > 0.45) return;
  const kinds = ['heart', 'flare', 'shield'];
  spawnPickup(state, kinds[Math.floor(state.rng() * kinds.length)], shade.x, shade.y);
}

/** Where a shade is walking to: the lighthouse, or the keeper's live position. */
function targetPoint(state, shade) {
  if (shade.target === 'keeper') return { x: state.keeper.x, y: state.keeper.y };
  return { x: LIGHTHOUSE.x, y: LIGHTHOUSE.y };
}

/** A boss's radial burst: bolts in a ring, capped so the sky never fills. */
function fireRadial(state, shade, count, speed, bolts) {
  for (let i = 0; i < count; i += 1) {
    if (state.bolts.length + bolts.length >= 40) break;
    const a = (i / count) * Math.PI * 2 + state.time;
    bolts.push({
      id: nextId, x: shade.x, y: shade.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      radius: BOLTS.radius, life: BOLTS.life,
    });
    nextId += 1;
  }
}

/**
 * Move every shade a step toward its target. Returns what happened this step:
 * shades that reached the lighthouse, shades that touched the keeper, and
 * bolts the spitters fired. Frost slows a shade to 60% while it lasts.
 * Bosses fight back: radial bursts, summons, and aimed volleys — and the
 * Storm King enrages below 30% HP, when everything comes faster.
 */
export function moveShades(state, dt) {
  const arrived = [];
  const hitKeeper = [];
  const bolts = [];
  for (const shade of state.shades) {
    if (shade.hp <= 0) continue;
    const goal = targetPoint(state, shade);
    const dx = goal.x - shade.x;
    const dy = goal.y - shade.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (shade.slowTimer > 0) shade.slowTimer -= dt;
    let speed = shade.speed * (shade.slowTimer > 0 ? 0.6 : 1);
    // Miniboss: a radial burst every few seconds, and it calls in drifters.
    if (shade.bossKind === 'mini') {
      shade.attackTimer -= dt;
      if (shade.attackTimer <= 0) {
        shade.attackTimer = BOSS.mini.burstEvery;
        fireRadial(state, shade, BOSS.mini.burstCount, BOSS.mini.burstSpeed, bolts);
      }
      shade.summonTimer -= dt;
      if (shade.summonTimer <= 0) {
        shade.summonTimer = BOSS.mini.summonEvery;
        if (state.shades.length < 25) {
          for (let k = 0; k < BOSS.mini.summonCount; k += 1) {
            spawnShade(state, 'drifter', shade.x + (k === 0 ? -26 : 26), shade.y + 12);
          }
        }
      }
    }
    // The Storm King: radial bursts, aimed volleys, and summoned waves —
    // and below 30% HP it enrages, attacking faster and moving quicker.
    if (shade.bossKind === 'big') {
      const def = BOSS.big;
      if (!shade.enraged && shade.hp < shade.maxHp * def.enrageAt) {
        shade.enraged = true;
        state.banner = 'THE STORM KING IS ENRAGED!';
        state.bannerTimer = 2.0;
        addShockwave(state, shade.x, shade.y, '#ef4444', 220);
      }
      const f = shade.enraged ? def.enrageFactor : 1;
      shade.attackTimer -= dt;
      if (shade.attackTimer <= 0) {
        shade.attackTimer = def.burstEvery * f;
        fireRadial(state, shade, def.burstCount, def.burstSpeed, bolts);
      }
      shade.volleyTimer -= dt;
      if (shade.volleyTimer <= 0) {
        shade.volleyTimer = def.volleyEvery * f;
        const aim = Math.atan2(state.keeper.y - shade.y, state.keeper.x - shade.x);
        for (let k = -1; k <= 1; k += 1) {
          const a = aim + k * 0.18;
          bolts.push({
            id: nextId, x: shade.x, y: shade.y,
            vx: Math.cos(a) * BOLTS.speed * 1.15, vy: Math.sin(a) * BOLTS.speed * 1.15,
            radius: BOLTS.radius, life: BOLTS.life,
          });
          nextId += 1;
        }
      }
      shade.summonTimer -= dt;
      if (shade.summonTimer <= 0) {
        shade.summonTimer = def.summonEvery;
        if (state.shades.length < 30) {
          for (let k = 0; k < def.summonCount; k += 1) {
            spawnShade(state, pickType(state, state.rng), shade.x + (k - 1.5) * 38, shade.y + 26);
          }
        }
      }
      if (shade.enraged) speed *= def.enrageSpeed;
    }
    // Spitters hold at range and shoot slow bolts at the keeper.
    if (shade.type === 'spitter') {
      if (dist <= SPITTER.range) {
        shade.shootTimer -= dt;
        if (shade.shootTimer <= 0 && state.bolts.length < BOLTS.maxAlive) {
          shade.shootTimer = SPITTER.shootEvery + state.rng() * SPITTER.shootJitter;
          const aim = Math.atan2(state.keeper.y - shade.y, state.keeper.x - shade.x);
          bolts.push({
            id: nextId, x: shade.x, y: shade.y,
            vx: Math.cos(aim) * BOLTS.speed, vy: Math.sin(aim) * BOLTS.speed,
            radius: BOLTS.radius, life: BOLTS.life,
          });
          nextId += 1;
        }
        speed = 0;
      }
    }
    // Stalkers creep, then flash white and lunge three times as fast.
    if (shade.type === 'stalker') {
      if (shade.lunging) {
        speed = shade.speed * 3.2;
      } else {
        shade.lungeTimer -= dt;
        if (shade.lungeTimer <= 0) {
          shade.lunging = true;
          shade.lungeTimer = 0.55;
        }
      }
      if (shade.lunging && shade.lungeTimer <= 0) {
        shade.lunging = false;
        shade.lungeTimer = 1.4 + state.rng() * 1.2;
      }
    }
    let vx = (dx / dist) * speed;
    let vy = (dy / dist) * speed;
    // Darters zigzag; drifters sway; hulks plough straight on.
    if (shade.type === 'darter') {
      const perp = Math.sin(state.time * 3.2 + shade.wobblePhase) * 46;
      vx += (-dy / dist) * perp * dt * 4;
      vy += (dx / dist) * perp * dt * 4;
    } else if (shade.type !== 'hulk' && shade.type !== 'stalker' && shade.type !== 'spitter') {
      const sway = Math.sin(state.time * shade.wobbleSpeed + shade.wobblePhase) * 14;
      vx += (-dy / dist) * sway;
      vy += (dx / dist) * sway;
    }
    shade.x += vx * dt;
    shade.y += vy * dt;
    if (shade.hitFlash > 0) shade.hitFlash -= dt;
    if (shade.target === 'light' && dist <= LIGHTHOUSE.safeRadius + shade.radius * 0.4) {
      arrived.push(shade);
    } else if (distance(shade.x, shade.y, state.keeper.x, state.keeper.y) <= shade.radius + state.keeper.radius * 0.7) {
      hitKeeper.push(shade);
    }
  }
  return { arrived, hitKeeper, bolts };
}

/** Pickups drift toward the light slowly, then hover just outside its ring. */
export function movePickups(state, dt) {
  for (const pickup of state.pickups) {
    const dx = LIGHTHOUSE.x - pickup.x;
    const dy = LIGHTHOUSE.y - pickup.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > LIGHTHOUSE.safeRadius + 30) {
      pickup.x += (dx / dist) * 22 * dt;
      pickup.y += (dy / dist) * 22 * dt;
    }
  }
}

export function removeShade(state, shade) {
  const i = state.shades.indexOf(shade);
  if (i >= 0) state.shades.splice(i, 1);
  if (state.boss === shade) state.boss = null; // the Storm King is gone: drop its bar
}

export function removePickup(state, pickup) {
  const i = state.pickups.indexOf(pickup);
  if (i >= 0) state.pickups.splice(i, 1);
}

/** Kill a shade: particles, a shockwave ring, floating points, and a splitter's two shards. */
export function killShade(state, shade, points) {
  removeShade(state, shade);
  burstParticles(state, shade.x, shade.y, SHADE_TYPES[shade.type].glow, shade.type === 'hulk' ? 26 : 14);
  addShockwave(state, shade.x, shade.y, SHADE_TYPES[shade.type].glow, shade.radius * 2.2);
  if (points > 0) addFloater(state, shade.x, shade.y - 14, `+${points}`, '#fde68a');
  if (shade.type === 'splitter') {
    for (let k = 0; k < 2; k += 1) {
      const shard = spawnShade(state, 'shard', shade.x + (k === 0 ? -14 : 14), shade.y);
      shard.speed = SHADE_TYPES.shard.speed * waveScale(state.wave).speedMult;
      shard.target = shade.target; // the shards keep hunting what their parent hunted
    }
  }
  maybeDropPickup(state, shade);
}

/**
 * Move the keeper's arrows one step and resolve their hits. Returns the hits
 * in order, so main.js can score them: { shade, damage, crit, killed }.
 * An arrow keeps flying through shades while it has pierce left.
 */
export function moveArrows(state, dt) {
  const hits = [];
  for (let i = state.arrows.length - 1; i >= 0; i -= 1) {
    const arrow = state.arrows[i];
    arrow.x += arrow.vx * dt;
    arrow.y += arrow.vy * dt;
    arrow.trail.push({ x: arrow.x, y: arrow.y });
    if (arrow.trail.length > 5) arrow.trail.shift();
    let dead = arrow.x < -20 || arrow.x > VIEW.width + 20 || arrow.y < -20 || arrow.y > VIEW.height + 20;
    if (!dead) {
      for (const shade of [...state.shades]) {
        if (shade.hp <= 0) continue;
        if (arrow.hitIds.has(shade.id)) continue; // a piercing arrow never hits the same shade twice
        if (distance(arrow.x, arrow.y, shade.x, shade.y) > shade.radius + 4) continue;
        arrow.hitIds.add(shade.id);
        shade.hp -= arrow.damage;
        shade.hitFlash = 0.12;
        if (arrow.burn) { shade.burnTimer = 1.5; shade.burnAcc = 0; }
        if (arrow.slow) shade.slowTimer = 1.2;
        burstParticles(state, arrow.x, arrow.y, arrow.crit ? '#fb923c' : '#fde047', arrow.crit ? 6 : 3);
        hits.push({ shade, damage: arrow.damage, crit: arrow.crit, killed: shade.hp <= 0 });
        if (arrow.pierce > 0) {
          arrow.pierce -= 1;
        } else {
          dead = true;
        }
        break; // one shade per step per arrow, so a volley spreads its hits
      }
    }
    if (dead) state.arrows.splice(i, 1);
  }
  return hits;
}

/** Move enemy bolts; returns the ones that struck the keeper this step. */
export function moveBolts(state, dt) {
  const struck = [];
  for (let i = state.bolts.length - 1; i >= 0; i -= 1) {
    const bolt = state.bolts[i];
    bolt.x += bolt.vx * dt;
    bolt.y += bolt.vy * dt;
    bolt.life -= dt;
    const out = bolt.x < -20 || bolt.x > VIEW.width + 20 || bolt.y < -20 || bolt.y > VIEW.height + 20;
    if (bolt.life <= 0 || out) {
      state.bolts.splice(i, 1);
      continue;
    }
    if (distance(bolt.x, bolt.y, state.keeper.x, state.keeper.y) <= bolt.radius + state.keeper.radius * 0.8) {
      struck.push(bolt);
      state.bolts.splice(i, 1);
    }
  }
  return struck;
}

export function burstParticles(state, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = state.rng() * Math.PI * 2;
    const speed = 40 + state.rng() * 160;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0.45 + state.rng() * 0.4,
      maxLife: 0.85,
      size: 2 + state.rng() * 3.5,
      color,
    });
  }
}

export function addShockwave(state, x, y, color, maxRadius) {
  state.shockwaves.push({ x, y, color, radius: 6, maxRadius, life: 0.5, maxLife: 0.5 });
}

export function addFloater(state, x, y, text, color) {
  // Stack a floater below any it would overlap, so simultaneous scores stay readable.
  let dy = 0;
  for (const f of state.floaters) {
    if (Math.abs(f.x - x) < 50 && Math.abs(f.y - (y + dy)) < 24) dy += 22;
  }
  state.floaters.push({ x, y: y + dy, text, color, life: 1.1, maxLife: 1.1 });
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
  for (let i = state.shockwaves.length - 1; i >= 0; i -= 1) {
    const w = state.shockwaves[i];
    w.life -= dt;
    w.radius += (w.maxRadius - w.radius) * dt * 9;
    if (w.life <= 0) state.shockwaves.splice(i, 1);
  }
}

export { PICKUP_TYPES, clamp, distance };
