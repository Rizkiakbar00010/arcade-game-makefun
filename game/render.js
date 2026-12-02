// Beaconkeeper II: Stormlight — everything the player sees: the dusk sea, the
// lighthouse, the keeper and his bow, arrows in flight, enemy bolts, the
// between-wave upgrade choice, shape-coded shades, bosses with health bars,
// pickups, particles, shockwaves, rain in a storm surge, and the HUD (score
// top centre, wave top left, lantern lives top right, keeper hearts and
// flares at the bottom). The canvas is drawn fresh every frame; nothing is
// pre-rendered.
import { BOSS, DANGER_RING, FLARE, LIGHTHOUSE, PICKUP_TYPES, SHADE_TYPES, VIEW } from './config.js';
import { upgradesSummary } from './upgrades.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSea(ctx, state) {
  // Dusk over the water: indigo sky above, a warm amber horizon below, so the
  // frame is bright enough to read at a glance and the dark shades still pop.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#1b2a52');
  g.addColorStop(0.55, '#14324e');
  g.addColorStop(0.82, '#2c4a58');
  g.addColorStop(1, '#6b4423');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Warm glow behind the lighthouse, like the last of the sun.
  const warm = ctx.createRadialGradient(640, 240, 40, 640, 240, 420);
  warm.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
  warm.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars, fixed in the upper sky, twinkling gently.
  for (const s of state.stars) {
    ctx.globalAlpha = 0.4 + 0.35 * Math.sin(state.time * s.twinkle + s.phase);
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
  // The moon, low on the right, so the top of the frame is never empty.
  ctx.save();
  ctx.shadowColor = '#fef9c3';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(1180, 116, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(27, 42, 82, 0.55)';
  ctx.beginPath();
  ctx.arc(1172, 110, 19, 0, Math.PI * 2);
  ctx.fill();
  // Slow swell lines rolling across the water.
  ctx.save();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const y = 120 + i * 62 + Math.sin(state.time * 0.7 + i * 1.3) * 6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(320, y - 14, 640, y + 10, 960, y - 6);
    ctx.bezierCurveTo(1080, y - 12, 1180, y + 4, 1280, y);
    ctx.stroke();
  }
  // Rings spreading from the lighthouse, like a tide going out.
  for (let i = 0; i < 4; i += 1) {
    const phase = ((state.time * 0.12 + i * 0.25) % 1) * 300;
    ctx.beginPath();
    ctx.arc(640, 240, 90 + phase, 0, Math.PI * 2);
    ctx.globalAlpha = 0.3 * (1 - phase / 300);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  // Storm surge rain: diagonal streaks, deterministic from time and index.
  if (state.surge && state.screen === 'play') {
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 46; i += 1) {
      const x = (i * 97 + state.time * 340) % 1360 - 40;
      const y = (i * 53 + state.time * 520) % 560 - 40;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 9, y + 26);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawLighthouse(ctx, state) {
  const { x, y } = LIGHTHOUSE;
  // Danger ring: shades must not cross it. It flashes red when one is close.
  const inDanger = state.shades.some((s) => Math.hypot(s.x - x, s.y - y) < DANGER_RING);
  ctx.save();
  ctx.strokeStyle = inDanger
    ? `rgba(239, 68, 68, ${0.55 + 0.35 * Math.sin(state.time * 10)})`
    : 'rgba(248, 113, 113, 0.45)';
  ctx.lineWidth = inDanger ? 3 : 2;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.arc(x, y, LIGHTHOUSE.safeRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Stone tower.
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(x - 20, y + 34);
  ctx.lineTo(x - 13, y - 22);
  ctx.lineTo(x + 13, y - 22);
  ctx.lineTo(x + 20, y + 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(x - 16, y + 8, 32, 12);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 15, y - 34, 30, 14);
  // The lamp glows warm and steady: the light the keeper defends.
  const lampColor = '#fde047';
  const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
  ctx.save();
  ctx.shadowColor = lampColor;
  ctx.shadowBlur = 26 * pulse;
  ctx.fillStyle = lampColor;
  ctx.beginPath();
  ctx.arc(x, y - 27, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Rocky base.
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.ellipse(x, y + 38, 46, 12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function traceShape(ctx, shape, radius, rotation, time) {
  ctx.beginPath();
  if (shape === 'tri') {
    for (let i = 0; i < 3; i += 1) {
      const a = rotation + (i / 3) * Math.PI * 2;
      const px = Math.cos(a) * radius * 1.25;
      const py = Math.sin(a) * radius * 1.25;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else if (shape === 'hex') {
    for (let i = 0; i < 6; i += 1) {
      const a = rotation + (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * radius;
      const py = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else if (shape === 'pentagon') {
    for (let i = 0; i < 5; i += 1) {
      const a = rotation + (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * radius * 1.1;
      const py = Math.sin(a) * radius * 1.1;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else if (shape === 'diamond') {
    for (let i = 0; i < 4; i += 1) {
      const a = rotation + (i / 4) * Math.PI * 2 + Math.PI / 4;
      const px = Math.cos(a) * radius * 1.15;
      const py = Math.sin(a) * radius * 1.15;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else if (shape === 'square') {
    const r = radius * 0.95;
    ctx.moveTo(-r, -r);
    ctx.lineTo(r, -r);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
  } else if (shape === 'star') {
    for (let i = 0; i <= 10; i += 1) {
      const a = rotation + (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = radius * (i % 2 === 0 ? 1.25 : 0.55);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else {
    // blob: a spiky circle, eight points, alternating radii.
    const spikes = 8;
    for (let i = 0; i <= spikes * 2; i += 1) {
      const a = (i / (spikes * 2)) * Math.PI * 2 + time * 0.6;
      const r = radius * (i % 2 === 0 ? 1 : 0.72);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

function drawPolygon(ctx, x, y, sides, radius, rotation, fill) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawHealthBar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
  ctx.fillRect(x - w / 2, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, frac)), h);
}

function drawShade(ctx, state, shade) {
  // A boss is a storm orb, not a shade: a thick ring, a glowing core and
  // swirling spikes — and a gold crown on the miniboss says at a glance
  // that this one is not a normal shade.
  if (shade.bossKind) {
    const isBig = shade.bossKind === 'big';
    const def = isBig ? BOSS.big : BOSS.mini;
    ctx.save();
    ctx.shadowColor = isBig ? '#a855f7' : '#fbbf24';
    ctx.shadowBlur = 24;
    drawPolygon(ctx, shade.x, shade.y, 10, def.radius * 1.18, Math.PI / 6 + state.time * 0.2, 'rgba(148,163,184,0.9)');
    ctx.shadowBlur = 0;
    drawPolygon(ctx, shade.x, shade.y, 10, def.radius, state.time * 0.25, '#1e293b');
    ctx.beginPath();
    ctx.arc(shade.x, shade.y, def.radius * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = isBig ? '#a855f7' : '#fbbf24';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(shade.x, shade.y, def.radius * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = isBig ? '#e9d5ff' : '#fef3c7';
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(shade.x - def.radius * 0.22, shade.y - def.radius * 0.18, def.radius * 0.1, 0, Math.PI * 2);
    ctx.arc(shade.x + def.radius * 0.2, shade.y - def.radius * 0.16, def.radius * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (!isBig) {
      // The miniboss wears a gold crown.
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(shade.x - 22, shade.y - shade.radius - 6);
      ctx.lineTo(shade.x - 22, shade.y - shade.radius - 20);
      ctx.lineTo(shade.x - 11, shade.y - shade.radius - 10);
      ctx.lineTo(shade.x, shade.y - shade.radius - 24);
      ctx.lineTo(shade.x + 11, shade.y - shade.radius - 10);
      ctx.lineTo(shade.x + 22, shade.y - shade.radius - 20);
      ctx.lineTo(shade.x + 22, shade.y - shade.radius - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // The miniboss shows its health above its head — no bar, no boss fight.
    // The Storm King skips this one: its health already rides across the
    // top of the screen, and a second bar would sit on top of it. The bar
    // sits above the crown, not on it, so gold never hides gold.
    if (!isBig) {
      drawHealthBar(ctx, shade.x, shade.y - shade.radius - 36, 78, 7, shade.hp / shade.maxHp, '#fbbf24');
    }
    return;
  }
  const def = SHADE_TYPES[shade.type];
  const dist = Math.hypot(shade.x - 640, shade.y - 240);
  const nearest = state.nearestThreat === shade;
  const telegraphing = shade.type === 'stalker' && !shade.lunging && shade.lungeTimer < 0.5;
  ctx.save();
  ctx.translate(shade.x, shade.y);
  if (shade.hitFlash > 0) {
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 18;
  } else if (nearest) {
    // The nearest threat is always obvious: a red halo and pulsing outline.
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 16 + 8 * Math.sin(state.time * 8);
  } else {
    ctx.shadowColor = def.glow;
    ctx.shadowBlur = 12;
  }
  // A stalker about to lunge flashes white: the danger is telegraphed, not cheap.
  const flashing = telegraphing && Math.sin(state.time * 24) > 0;
  ctx.fillStyle = shade.hitFlash > 0 || flashing ? '#ffffff' : def.body;
  // Eyes face whatever the shade is hunting: the keeper, or the light.
  const faceAngle = shade.target === 'keeper'
    ? Math.atan2(state.keeper.y - shade.y, state.keeper.x - shade.x)
    : Math.atan2(240 - shade.y, 640 - shade.x);
  traceShape(ctx, def.shape, shade.radius, faceAngle, state.time);
  ctx.fill();
  // A thick pale outline so every shape reads against the dark sea.
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  // Eyes: they face the hunted target, and glow red on the nearest threat.
  const ex = Math.cos(faceAngle) * shade.radius * 0.34;
  const ey = Math.sin(faceAngle) * shade.radius * 0.34;
  ctx.fillStyle = nearest ? '#ff3b30' : def.eye;
  ctx.beginPath();
  ctx.arc(shade.x + ex - 5, shade.y + ey - 3, 2.6, 0, Math.PI * 2);
  ctx.arc(shade.x + ex + 5, shade.y + ey - 3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // A burning shade smoulders orange; a slowed one is rimed in frost blue.
  if (shade.burnTimer > 0) {
    ctx.fillStyle = `rgba(251, 146, 60, ${0.5 + 0.4 * Math.sin(state.time * 14)})`;
    ctx.beginPath();
    ctx.arc(shade.x, shade.y - shade.radius - 6, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (shade.slowTimer > 0) {
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(shade.x, shade.y, shade.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (shade.maxHp > 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(shade.x - 16, shade.y - shade.radius - 10, 32, 4);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(shade.x - 16, shade.y - shade.radius - 10, 32 * (shade.hp / shade.maxHp), 4);
  }
  // A shade inside the danger ring gets a red warning marker above it.
  if (dist < DANGER_RING) {
    ctx.fillStyle = `rgba(239, 68, 68, ${0.6 + 0.4 * Math.sin(state.time * 10)})`;
    ctx.beginPath();
    ctx.moveTo(shade.x, shade.y - shade.radius - 22);
    ctx.lineTo(shade.x - 7, shade.y - shade.radius - 32);
    ctx.lineTo(shade.x + 7, shade.y - shade.radius - 32);
    ctx.closePath();
    ctx.fill();
  }
}

/** The keeper: a hooded archer in teal, bow drawn toward his aim. */
function drawKeeper(ctx, state) {
  const k = state.keeper;
  if (state.screen === 'title' && state.wave === 0) return;
  const blink = k.invuln > 0 && Math.sin(state.time * 30) > 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.translate(k.x, k.y);
  // A soft glow underfoot, so the keeper never melts into the sea.
  ctx.save();
  ctx.shadowColor = '#2dd4bf';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#0d9488';
  ctx.beginPath();
  ctx.arc(0, 0, k.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Hood and face.
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.arc(0, -3, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(Math.cos(k.facing) * 3, -3 + Math.sin(k.facing) * 3, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // The bow: an arc ahead of the keeper, drawn toward his aim.
  ctx.save();
  ctx.rotate(k.facing);
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(10, 0, 12, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10 + Math.cos(-Math.PI * 0.55) * 12, Math.sin(-Math.PI * 0.55) * 12);
  ctx.lineTo(10 + Math.cos(Math.PI * 0.55) * 12, Math.sin(Math.PI * 0.55) * 12);
  ctx.stroke();
  ctx.restore();
  // A shield, when the Aegis is up, rings the keeper in green.
  if (k.shield) {
    ctx.strokeStyle = `rgba(74, 222, 128, ${0.7 + 0.3 * Math.sin(state.time * 6)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, k.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // While standing still the bow is live: a short aim tick toward the target.
  if (state.stationary && state.nearestThreat && state.screen === 'play') {
    const a = Math.atan2(state.nearestThreat.y - k.y, state.nearestThreat.x - k.x);
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(k.x + Math.cos(a) * 22, k.y + Math.sin(a) * 22);
    ctx.lineTo(k.x + Math.cos(a) * 44, k.y + Math.sin(a) * 44);
    ctx.stroke();
    ctx.restore();
  }
}

function drawArrows(ctx, state) {
  for (const arrow of state.arrows) {
    // The trail first: a fading line behind the head.
    if (arrow.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = arrow.crit ? 'rgba(251, 146, 60, 0.55)' : 'rgba(253, 230, 138, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(arrow.trail[0].x, arrow.trail[0].y);
      for (const p of arrow.trail) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(arrow.x, arrow.y);
    ctx.rotate(arrow.angle);
    ctx.strokeStyle = arrow.crit ? '#fb923c' : '#fde68a';
    ctx.lineWidth = arrow.crit ? 4 : 3;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
    ctx.fillStyle = arrow.crit ? '#fb923c' : '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(6, -4);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawBolts(ctx, state) {
  for (const bolt of state.bolts) {
    ctx.save();
    ctx.shadowColor = '#e879f9';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#d946ef';
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, bolt.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fdf4ff';
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPickup(ctx, state, pickup) {
  const def = PICKUP_TYPES[pickup.kind];
  const bob = Math.sin(state.time * 3 + pickup.bobPhase) * 3;
  const y = pickup.y + bob;
  ctx.save();
  ctx.shadowColor = def.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.arc(pickup.x, y, pickup.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const glyph = pickup.kind === 'heart' ? '♥' : pickup.kind === 'flare' ? '✦' : '◉';
  ctx.fillText(glyph, pickup.x, y + 5);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = def.color;
  ctx.fillText(def.label, pickup.x, y + pickup.radius + 13);
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const w of state.shockwaves) {
    ctx.globalAlpha = Math.max(0, w.life / w.maxLife);
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawLanternIcon(ctx, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = lit ? '#fbbf24' : '#334155';
  ctx.beginPath();
  ctx.moveTo(-7, 6);
  ctx.lineTo(-5, -6);
  ctx.lineTo(5, -6);
  ctx.lineTo(7, 6);
  ctx.closePath();
  ctx.fill();
  if (lit) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -8, 3, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeart(ctx, x, y, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? '#ef4444' : '#334155';
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-9, -3, -5, -9, 0, -4);
  ctx.bezierCurveTo(5, -9, 9, -3, 0, 6);
  ctx.closePath();
  ctx.fill();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(-3, -3, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, state) {
  ctx.textBaseline = 'alphabetic';
  // Top bar: wave left, score centre, lives right.
  ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
  roundRect(ctx, 0, 0, VIEW.width, 76, 0);
  ctx.fill();
  ctx.textAlign = 'left';
  // A skull rides beside the wave number once the waves turn dangerous, so
  // a screenshot reader sees the threat rising.
  const danger = state.bossKind || state.wave >= 10 ? '☠ ' : '';
  ctx.fillStyle = state.bossKind ? '#c084fc' : state.surge ? '#fb923c' : '#7dd3fc';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(state.surge ? `${danger}WAVE ${state.wave} · SURGE` : `${danger}WAVE ${state.wave}`, 24, 36);
  const left = state.waveState === 'fighting'
    ? state.waveTotal - state.waveSpawned + state.shades.length
    : 0;
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(state.waveState === 'fighting' ? `${left} SHADES LEFT` : 'GET READY…', 24, 60);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, 640, 42);
  const mult = Math.min(5, 1 + Math.floor(state.combo / 5));
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = state.combo >= 2 ? '#fbbf24' : '#94a3b8';
  ctx.fillText(
    state.combo >= 2 ? `COMBO x${mult}  ·  ${state.combo} IN A ROW` : 'CHAIN KILLS TO RAISE THE COMBO',
    640,
    62,
  );
  // The combo meter drains along the bottom of the top bar.
  if (state.combo >= 2) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.fillRect(540, 70, 200, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(540, 70, 200 * (state.comboTimer / 1.8), 5);
  }
  // The Storm King's health rides across the top, where it cannot be missed.
  if (state.boss && state.boss.hp > 0 && state.screen === 'play') {
    const bw = 560;
    const bx = (VIEW.width - bw) / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e9d5ff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('☠ THE STORM KING ☠', 640, 92);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
    roundRect(ctx, bx, 98, bw, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#a855f7';
    roundRect(ctx, bx, 98, bw * (state.boss.hp / state.boss.maxHp), 12, 6);
    ctx.fill();
  }
  ctx.textAlign = 'right';
  for (let i = 0; i < 3; i += 1) drawLanternIcon(ctx, 1150 + i * 26, 32, i < state.lives);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('LIVES', 1120, 37);

  // Bottom bar: keeper hearts left, flare charges right, best + upgrades centre.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('KEEPER HP', 24, 448);
  for (let i = 0; i < state.keeper.maxHp; i += 1) {
    drawHeart(ctx, 118 + i * 22, 452, i < state.keeper.hp);
  }
  if (state.keeper.shield) {
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('◉ SHIELD', 118 + state.keeper.maxHp * 22 + 8, 457);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('FLARE  [SPACE]', 1256, 448);
  for (let i = 0; i < FLARE.maxCharges; i += 1) {
    ctx.fillStyle = i < state.flareCharges ? '#38bdf8' : '#334155';
    ctx.beginPath();
    ctx.arc(1206 + i * 22, 459, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px system-ui, sans-serif';
  const taken = upgradesSummary(state);
  ctx.fillText(
    state.best > 0 ? `BEST ${state.best}${taken ? `   ·   ${taken}` : ''}` : taken,
    640,
    466,
  );

  // The Archero rule, taught in the first wave and then out of the way.
  if (state.hintTimer > 0 && state.screen === 'play') {
    ctx.globalAlpha = Math.min(1, state.hintTimer);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('MOVE TO DODGE  ·  STAND STILL TO SHOOT', 640, 100);
    ctx.globalAlpha = 1;
  }
}

function centreText(ctx, text, y, font, color) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, 640, y);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centreText(ctx, 'BEACONKEEPER II', 140, 'bold 76px system-ui, sans-serif', '#fde047');
  centreText(ctx, 'STORMLIGHT — the keeper takes up the bow.', 182, '24px system-ui, sans-serif', '#e0f2fe');
  centreText(ctx, 'WASD / ARROWS or DRAG — move. Your bow fires on its own when you STAND STILL.', 248, 'bold 19px system-ui, sans-serif', '#f8fafc');
  centreText(ctx, 'Clear the wave, then CHOOSE 1 of 3 upgrades. SPACE — flare blast.', 276, '17px system-ui, sans-serif', '#bae6fd');
  centreText(ctx, 'Shades hunt you AND the light. A shade at the lighthouse costs a lantern;', 308, '17px system-ui, sans-serif', '#bae6fd');
  centreText(ctx, 'a hit on you costs a heart. Spitters shoot slow bolts — keep moving.', 336, '17px system-ui, sans-serif', '#fbbf24');
  centreText(ctx, 'NEW: Archero-style combat — move to dodge, stand still to shoot.', 364, '17px system-ui, sans-serif', '#bae6fd');
  centreText(ctx, 'Every wave the shades grow stronger. A MINIBOSS every 10 waves — THE STORM KING every 50.', 392, '17px system-ui, sans-serif', '#fbbf24');
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  centreText(ctx, 'CLICK OR PRESS ENTER TO BEGIN', 428, 'bold 24px system-ui, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
  if (state.best > 0) centreText(ctx, `BEST SCORE ${state.best}`, 462, 'bold 17px system-ui, sans-serif', '#fbbf24');
}

/** The between-wave upgrade choice: three big cards, keys 1/2/3 or a click. */
function drawUpgrade(ctx, state) {
  const choices = state.upgradeChoices ?? [];
  ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centreText(ctx, state.upgradeBonus ? 'BOSS REWARD!' : `WAVE ${state.wave} CLEAR!`, 84, 'bold 30px system-ui, sans-serif', '#fbbf24');
  centreText(ctx, state.upgradeBonus ? 'CHOOSE A BONUS UPGRADE' : 'CHOOSE AN UPGRADE', 126, 'bold 44px system-ui, sans-serif', '#f8fafc');
  ctx.font = '17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText(`SCORE ${state.score}   ·   ${state.keeper.hp}/${state.keeper.maxHp} HEARTS   ·   PRESS 1, 2 OR 3, OR CLICK A CARD`, 640, 156);
  const cardW = 300;
  const cardH = 220;
  const cardY = 178;
  const gap = 30;
  const totalW = cardW * 3 + gap * 2;
  const startX = (VIEW.width - totalW) / 2;
  state.upgradeRects = [];
  choices.forEach((choice, i) => {
    const x = startX + i * (cardW + gap);
    state.upgradeRects.push({ x, y: cardY, w: cardW, h: cardH });
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    roundRect(ctx, x, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.strokeStyle = choice.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = choice.color;
    ctx.font = '64px system-ui, sans-serif';
    ctx.fillText(choice.glyph, x + cardW / 2, cardY + 84);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(choice.name, x + cardW / 2, cardY + 128);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px system-ui, sans-serif';
    // The description is one short line by design; wrap only if it ever grows.
    const words = choice.desc.split(' ');
    let line = '';
    const lines = [];
    for (const word of words) {
      if ((line + ' ' + word).trim().length > 26 && line) {
        lines.push(line.trim());
        line = word;
      } else {
        line = `${line} ${word}`;
      }
    }
    if (line.trim()) lines.push(line.trim());
    lines.forEach((ln, li) => ctx.fillText(ln, x + cardW / 2, cardY + 158 + li * 20));
    ctx.fillStyle = choice.color;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`PRESS ${i + 1}`, x + cardW / 2, cardY + cardH - 16);
    ctx.restore();
  });
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centreText(ctx, 'THE LIGHT HAS GONE OUT', 150, 'bold 52px system-ui, sans-serif', '#f87171');
  centreText(ctx, `FINAL SCORE  ${state.score}`, 216, 'bold 38px system-ui, sans-serif', '#f8fafc');
  centreText(ctx, `WAVE ${state.wave}  ·  BEST COMBO ${state.bestCombo}  ·  SHADES BURNED ${state.kills}`, 262, '21px system-ui, sans-serif', '#e0f2fe');
  const taken = upgradesSummary(state);
  if (taken) centreText(ctx, `UPGRADES: ${taken}`, 292, '17px system-ui, sans-serif', '#fbbf24');
  if (state.score >= state.best && state.score > 0) {
    centreText(ctx, 'NEW BEST SCORE!', 330, 'bold 23px system-ui, sans-serif', '#fbbf24');
  }
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  centreText(ctx, 'PRESS R OR CLICK TO RELIGHT', 396, 'bold 24px system-ui, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centreText(ctx, 'PAUSED', 220, 'bold 60px system-ui, sans-serif', '#f8fafc');
  centreText(ctx, 'P to resume  ·  R to restart', 270, '21px system-ui, sans-serif', '#bae6fd');
}

export function render(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    // Shake from time, not from the RNG: rendering must never consume the
    // gameplay random stream, or the game would play differently at different
    // frame rates.
    ctx.translate(Math.sin(state.time * 91.7) * state.shake * 0.5, Math.cos(state.time * 113.3) * state.shake * 0.5);
  }
  drawSea(ctx, state);
  drawLighthouse(ctx, state);
  for (const pickup of state.pickups) drawPickup(ctx, state, pickup);
  for (const shade of state.shades) drawShade(ctx, state, shade);
  drawBolts(ctx, state);
  drawKeeper(ctx, state);
  drawArrows(ctx, state);
  drawParticles(ctx, state);
  drawHud(ctx, state);
  if (state.bannerTimer > 0 && state.screen === 'play') {
    const bannerText = state.bossKind ? `☠ ${state.banner} ☠` : state.banner;
    ctx.globalAlpha = Math.min(1, state.bannerTimer);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.strokeText(bannerText, 640, 150);
    ctx.fillStyle = state.bossKind ? '#c084fc' : state.surge ? '#fb923c' : '#fde047';
    ctx.fillText(bannerText, 640, 150);
    ctx.globalAlpha = 1;
  }
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'upgrade') drawUpgrade(ctx, state);
  if (state.screen === 'over') drawGameOver(ctx, state);
  if (state.paused) drawPaused(ctx);
  ctx.restore();
  // A soft vignette keeps the eye on the lighthouse.
  const vg = ctx.createRadialGradient(640, 240, 220, 640, 240, 680);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
