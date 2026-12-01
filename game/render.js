// Beaconkeeper — everything the player sees: the night sea, the lighthouse and
// its beam, the shades, the particles, and the HUD (score top centre, wave top
// left, lantern lives top right, heat and flares at the bottom). The canvas is
// drawn fresh every frame; nothing is pre-rendered.
import { BEAM, FLARE, LIGHTHOUSE, SHADE_TYPES, VIEW } from './config.js';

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
  const g = ctx.createRadialGradient(640, 360, 60, 640, 360, 760);
  g.addColorStop(0, '#0e2a4a');
  g.addColorStop(0.55, '#0a1a33');
  g.addColorStop(1, '#050a18');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Slow swell rings around the lighthouse, like a tide going out.
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const phase = ((state.time * 0.12 + i * 0.25) % 1) * 300;
    ctx.beginPath();
    ctx.arc(640, 360, 90 + phase, 0, Math.PI * 2);
    ctx.globalAlpha = 0.35 * (1 - phase / 300);
    ctx.stroke();
  }
  ctx.restore();
  // Stars, fixed in the sky, twinkling gently.
  for (const s of state.stars) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(state.time * s.twinkle + s.phase);
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawBeam(ctx, state) {
  if (!state.beamOn) {
    // A faint idle glow so the lighthouse never looks dead.
    const g = ctx.createRadialGradient(640, 360, 10, 640, 360, 120);
    g.addColorStop(0, 'rgba(253, 224, 71, 0.25)');
    g.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(640, 360, 120, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const a = state.aimAngle;
  const tipX = 640 + Math.cos(a) * BEAM.length;
  const tipY = 360 + Math.sin(a) * BEAM.length;
  const spread = Math.tan(BEAM.halfWidth) * BEAM.length;
  const px = -Math.sin(a);
  const py = Math.cos(a);
  const grad = ctx.createLinearGradient(640, 360, tipX, tipY);
  grad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
  grad.addColorStop(0.7, 'rgba(250, 204, 21, 0.35)');
  grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(640, 360);
  ctx.lineTo(tipX + px * spread, tipY + py * spread);
  ctx.lineTo(tipX - px * spread, tipY - py * spread);
  ctx.closePath();
  ctx.fill();
  // Hot core of the beam.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(640, 360);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
}

function drawLighthouse(ctx, state) {
  const { x, y, radius } = LIGHTHOUSE;
  // Danger ring: shades must not cross it.
  ctx.save();
  ctx.strokeStyle = state.shieldTimer > 0 ? 'rgba(52, 211, 153, 0.8)' : 'rgba(248, 113, 113, 0.45)';
  ctx.lineWidth = 2;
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
  // The lamp: it pulses with the beam and flashes red on overheat.
  const lampColor = state.overheated ? '#ef4444' : '#fde047';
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

function drawShade(ctx, state, shade) {
  const def = SHADE_TYPES[shade.type];
  const dist = Math.hypot(shade.x - 640, shade.y - 360);
  const nearest = state.nearestThreat === shade;
  ctx.save();
  if (shade.hitFlash > 0) {
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 18;
  } else if (nearest) {
    // The nearest threat is always obvious: a red halo and pulsing outline.
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 16 + 8 * Math.sin(state.time * 8);
  } else {
    ctx.shadowColor = def.glow;
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = shade.hitFlash > 0 ? '#ffffff' : def.body;
  ctx.beginPath();
  // A spiky blob: eight points, alternating radii, so every shade reads as a creature.
  const spikes = 8;
  for (let i = 0; i <= spikes * 2; i += 1) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + state.time * 0.6;
    const r = shade.radius * (i % 2 === 0 ? 1 : 0.72);
    const px = shade.x + Math.cos(a) * r;
    const py = shade.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Eyes: they face the lighthouse, and glow red on the nearest threat.
  const ang = Math.atan2(360 - shade.y, 640 - shade.x);
  const ex = Math.cos(ang) * shade.radius * 0.34;
  const ey = Math.sin(ang) * shade.radius * 0.34;
  ctx.fillStyle = nearest ? '#ff3b30' : def.eye;
  ctx.beginPath();
  ctx.arc(shade.x + ex - 5, shade.y + ey - 3, 2.6, 0, Math.PI * 2);
  ctx.arc(shade.x + ex + 5, shade.y + ey - 3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  if (shade.maxHp > 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(shade.x - 16, shade.y - shade.radius - 10, 32, 4);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(shade.x - 16, shade.y - shade.radius - 10, 32 * (shade.hp / shade.maxHp), 4);
  }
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
  ctx.font = 'bold 17px system-ui, sans-serif';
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

function drawHud(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // Top bar: wave left, score centre, lives right.
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  roundRect(ctx, 0, 0, VIEW.width, 64, 0);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`WAVE ${state.wave}`, 24, 42);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, 640, 44);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = state.combo >= 2 ? '#fbbf24' : '#94a3b8';
  const mult = 1 + Math.floor(state.combo / 5);
  ctx.fillText(
    state.combo >= 2 ? `COMBO x${Math.min(mult, 5)}  ·  ${state.combo} IN A ROW` : 'CHAIN KILLS TO RAISE THE COMBO',
    640,
    60,
  );
  ctx.textAlign = 'right';
  for (let i = 0; i < 3; i += 1) drawLanternIcon(ctx, 1150 + i * 26, 30, i < state.lives);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('LIVES', 1120, 35);

  // Bottom bar: heat gauge and flare charges.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('BEAM HEAT', 24, 688);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  roundRect(ctx, 24, 694, 180, 10, 5);
  ctx.fill();
  ctx.fillStyle = state.overheated ? '#ef4444' : state.heat > 70 ? '#f97316' : '#facc15';
  roundRect(ctx, 24, 694, Math.max(4, 180 * (state.heat / 100)), 10, 5);
  ctx.fill();
  if (state.overheated) {
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('OVERHEATED — LET IT COOL', 214, 703);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('FLARE  [SPACE]', 1256, 688);
  for (let i = 0; i < FLARE.maxCharges; i += 1) {
    ctx.fillStyle = i < state.flareCharges ? '#38bdf8' : '#334155';
    ctx.beginPath();
    ctx.arc(1206 + i * 22, 699, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.best > 0 && state.screen === 'play') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`BEST ${state.best}`, 640, 706);
  }
}

function centreText(ctx, text, y, font, color) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, 640, y);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centreText(ctx, 'BEACONKEEPER', 210, 'bold 84px system-ui, sans-serif', '#fde047');
  centreText(ctx, 'Keep the light burning. Burn the dark back.', 262, '26px system-ui, sans-serif', '#e0f2fe');
  centreText(ctx, 'MOUSE — aim the beam     HOLD CLICK — fire', 340, 'bold 20px system-ui, sans-serif', '#f8fafc');
  centreText(ctx, 'SPACE — flare blast     ARROWS — aim     P — pause     M — mute', 372, '18px system-ui, sans-serif', '#bae6fd');
  centreText(ctx, 'Shades crawl in from the dark. Kills close to the light pay more.', 404, '18px system-ui, sans-serif', '#bae6fd');
  centreText(ctx, 'A shade that touches the lighthouse costs a lantern. Three lanterns, then dark.', 432, '18px system-ui, sans-serif', '#bae6fd');
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  centreText(ctx, 'CLICK OR PRESS ENTER TO BEGIN', 520, 'bold 26px system-ui, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
  if (state.best > 0) centreText(ctx, `BEST SCORE ${state.best}`, 570, 'bold 18px system-ui, sans-serif', '#fbbf24');
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centreText(ctx, 'THE LIGHT HAS GONE OUT', 240, 'bold 58px system-ui, sans-serif', '#f87171');
  centreText(ctx, `FINAL SCORE  ${state.score}`, 330, 'bold 40px system-ui, sans-serif', '#f8fafc');
  centreText(ctx, `WAVE ${state.wave}  ·  BEST COMBO ${state.bestCombo}  ·  SHADES BURNED ${state.kills}`, 384, '22px system-ui, sans-serif', '#e0f2fe');
  if (state.score >= state.best && state.score > 0) {
    centreText(ctx, 'NEW BEST SCORE!', 430, 'bold 24px system-ui, sans-serif', '#fbbf24');
  }
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  centreText(ctx, 'PRESS R OR CLICK TO RELIGHT', 520, 'bold 26px system-ui, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centreText(ctx, 'PAUSED', 330, 'bold 64px system-ui, sans-serif', '#f8fafc');
  centreText(ctx, 'P to resume  ·  R to restart', 390, '22px system-ui, sans-serif', '#bae6fd');
}

export function render(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawSea(ctx, state);
  drawBeam(ctx, state);
  drawLighthouse(ctx, state);
  for (const shade of state.shades) drawShade(ctx, state, shade);
  drawParticles(ctx, state);
  drawHud(ctx, state);
  if (state.bannerTimer > 0 && state.screen === 'play') {
    ctx.globalAlpha = Math.min(1, state.bannerTimer);
    centreText(ctx, state.banner, 150, 'bold 44px system-ui, sans-serif', '#fde047');
    ctx.globalAlpha = 1;
  }
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'over') drawGameOver(ctx, state);
  if (state.paused) drawPaused(ctx);
  ctx.restore();
  // A soft vignette keeps the eye on the lighthouse.
  const vg = ctx.createRadialGradient(640, 360, 300, 640, 360, 720);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
