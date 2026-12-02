// Beaconkeeper II: Stormlight — everything the player sees: the royal dusk
// sea, the lighthouse, Aria the Royal Archer and her golden bow, arrows in
// flight, enemy bolts, the between-wave upgrade choice, shape-coded shades
// with personalities (imps, dark knights, golems, wisps), bosses with health
// bars (the Dark Queen, the Storm King), pickups, particles, shockwaves,
// rain in a storm surge, and the HUD (score top centre, wave top left,
// lantern lives top right, Aria's hearts and flares at the bottom). Royal
// display type throughout: bold serif with gold gradients, dark outlines and
// drop shadows, drawn with system fonts only — no network request is ever
// made. The canvas is drawn fresh every frame; nothing is pre-rendered.
import { BOSS, DANGER_RING, FLARE, HERO, LIGHTHOUSE, PICKUP_TYPES, SHADE_TYPES, VIEW } from './config.js';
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

// Royal display type: a bold serif face with a dark outline, a drop shadow
// and (usually) a gold gradient fill, so titles, banners and the score read
// like a storybook cover. No web font is ever fetched — Georgia is a system
// serif on every desktop, and the outline + shadow carry the look.
const DISPLAY_FONT = 'Georgia, "Times New Roman", serif';

function goldGradient(ctx, y0, y1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#fef9c3');
  g.addColorStop(0.5, '#fbbf24');
  g.addColorStop(1, '#d97706');
  return g;
}

function displayText(ctx, text, x, y, font, fill, align = 'center', outline = 'rgba(2, 6, 23, 0.92)', lineWidth = 6) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  try { ctx.letterSpacing = '2px'; } catch { /* older canvas: no tracking */ }
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = outline;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Aria's face as a medallion portrait: silver-violet hair, golden circlet
 * with a gem, big violet anime eyes. Drawn front-on at (x, y) with radius r;
 * used in the HUD, the upgrade screen, the title and the game-over screen,
 * so the hero is a face the player recognises, not just a dot. */
function drawHeroPortrait(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  // Medallion ground: deep royal purple, so the pale hair pops.
  ctx.fillStyle = '#2e1065';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  // Flowing silver-violet hair, wider than the face, shaded like the
  // in-game sprite: dark at the edges, bright at the crown.
  const hairGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.5, r * 0.1, 0, -r * 0.08, r * 0.9);
  hairGrad.addColorStop(0, '#ede9fe');
  hairGrad.addColorStop(0.45, HERO.hair);
  hairGrad.addColorStop(1, '#6d28d9');
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  ctx.arc(0, -r * 0.08, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  // Shine strands over the crown.
  ctx.strokeStyle = 'rgba(237, 233, 254, 0.9)';
  ctx.lineWidth = Math.max(1, r * 0.04);
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.55);
  ctx.quadraticCurveTo(-r * 0.1, -r * 0.8, r * 0.3, -r * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.3);
  ctx.quadraticCurveTo(-r * 0.3, -r * 0.55, r * 0.05, -r * 0.45);
  ctx.stroke();
  ctx.fillStyle = HERO.hairDark;
  ctx.beginPath();
  ctx.moveTo(-r * 0.8, -r * 0.1);
  ctx.quadraticCurveTo(-r * 0.95, r * 0.7, -r * 0.55, r * 0.95);
  ctx.lineTo(-r * 0.2, r * 0.95);
  ctx.quadraticCurveTo(-r * 0.45, r * 0.35, -r * 0.5, -r * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(r * 0.8, -r * 0.1);
  ctx.quadraticCurveTo(r * 0.95, r * 0.7, r * 0.55, r * 0.95);
  ctx.lineTo(r * 0.2, r * 0.95);
  ctx.quadraticCurveTo(r * 0.45, r * 0.35, r * 0.5, -r * 0.05);
  ctx.closePath();
  ctx.fill();
  // Face.
  ctx.fillStyle = HERO.skin;
  ctx.beginPath();
  ctx.arc(0, r * 0.08, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  // Fringe across the forehead.
  ctx.fillStyle = HERO.hair;
  ctx.beginPath();
  ctx.arc(0, -r * 0.22, r * 0.52, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();
  // Big anime eyes: white, violet iris, dark pupil, bright highlight.
  const eyeY = r * 0.1;
  const eyeDX = r * 0.24;
  for (const s of [-1, 1]) {
    const ex = s * eyeDX;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, r * 0.13, r * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
    const irisGrad = ctx.createRadialGradient(ex, eyeY + r * 0.02, r * 0.01, ex, eyeY + r * 0.02, r * 0.1);
    irisGrad.addColorStop(0, '#c4b5fd');
    irisGrad.addColorStop(0.6, HERO.eye);
    irisGrad.addColorStop(1, '#4c1d95');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, eyeY + r * 0.02, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(ex, eyeY + r * 0.02, r * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - r * 0.03, eyeY - r * 0.05, r * 0.035, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + r * 0.05, eyeY + r * 0.08, r * 0.02, 0, Math.PI * 2);
    ctx.fill();
    // Lash flick at the outer corner.
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.beginPath();
    ctx.moveTo(ex + s * r * 0.1, eyeY - r * 0.14);
    ctx.lineTo(ex + s * r * 0.2, eyeY - r * 0.22);
    ctx.stroke();
  }
  // Blush.
  ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
  ctx.beginPath();
  ctx.arc(-r * 0.34, r * 0.32, r * 0.07, 0, Math.PI * 2);
  ctx.arc(r * 0.34, r * 0.32, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  // Arched brows, a tiny nose and a small mouth — the portrait matches the
  // in-game face now, it is not just eyes and hair.
  ctx.strokeStyle = '#6d28d9';
  ctx.lineWidth = Math.max(1, r * 0.035);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * r * 0.34, eyeY - r * 0.26);
    ctx.quadraticCurveTo(s * r * 0.24, eyeY - r * 0.33, s * r * 0.14, eyeY - r * 0.26);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(180, 120, 70, 0.8)';
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath();
  ctx.moveTo(r * 0.03, r * 0.28);
  ctx.quadraticCurveTo(r * 0.08, r * 0.34, r * 0.02, r * 0.37);
  ctx.stroke();
  ctx.strokeStyle = '#be185d';
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.beginPath();
  ctx.moveTo(-r * 0.08, r * 0.44);
  ctx.quadraticCurveTo(0, r * 0.48, r * 0.08, r * 0.44);
  ctx.stroke();
  // Golden circlet with a rose gem.
  ctx.strokeStyle = HERO.gold;
  ctx.lineWidth = Math.max(1.5, r * 0.06);
  ctx.beginPath();
  ctx.arc(0, -r * 0.05, r * 0.58, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, -r * 0.6);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(-r * 0.07, -r * 0.07, r * 0.14, r * 0.14);
  ctx.restore();
  ctx.restore();
  // Gold ring around the medallion.
  ctx.strokeStyle = HERO.gold;
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.beginPath();
  ctx.arc(0, 0, r - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSea(ctx, state) {
  // Royal dusk over the water: deep violet sky above, a warm gold horizon
  // below, so the frame is vivid at a glance and the dark shades still pop.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#241a5e');
  g.addColorStop(0.42, '#1e2a5e');
  g.addColorStop(0.78, '#2c4a68');
  g.addColorStop(1, '#7a4a21');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Violet nebulae drifting in the sky, so the top of the frame is never flat.
  for (const [nx, ny, nr] of [[250, 90, 190], [1050, 60, 160]]) {
    const neb = ctx.createRadialGradient(nx, ny, 10, nx, ny, nr);
    neb.addColorStop(0, 'rgba(168, 85, 247, 0.14)');
    neb.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
  }
  // Warm gold glow behind the lighthouse, like the last of the sun.
  const warm = ctx.createRadialGradient(640, 240, 40, 640, 240, 480);
  warm.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
  warm.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars, fixed in the upper sky, twinkling gently — brighter now, so the
  // violet sky sparkles instead of sitting empty.
  for (const s of state.stars) {
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(state.time * s.twinkle + s.phase);
    ctx.fillStyle = '#e0e7ff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
  // The moon, low on the right, with a gold halo, so the top of the frame
  // is never empty.
  ctx.save();
  ctx.shadowColor = '#fef9c3';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(1180, 116, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(1180, 116, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(27, 42, 82, 0.55)';
  ctx.beginPath();
  ctx.arc(1172, 110, 19, 0, Math.PI * 2);
  ctx.fill();
  // Slow swell lines rolling across the water.
  ctx.save();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const y = 120 + i * 62 + Math.sin(state.time * 0.7 + i * 1.3) * 6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(320, y - 14, 640, y + 10, 960, y - 6);
    ctx.bezierCurveTo(1080, y - 12, 1180, y + 4, 1280, y);
    ctx.stroke();
  }
  // A gold shimmer along the horizon, where the sun went down.
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 392);
  ctx.bezierCurveTo(320, 386, 640, 398, 960, 388);
  ctx.bezierCurveTo(1080, 384, 1180, 394, 1280, 390);
  ctx.stroke();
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
  // Stone tower of the royal light: lavender-white stone, gold bands, and
  // a violet pennant snapping above the lamp.
  ctx.fillStyle = '#e0e7ff';
  ctx.beginPath();
  ctx.moveTo(x - 20, y + 34);
  ctx.lineTo(x - 13, y - 22);
  ctx.lineTo(x + 13, y - 22);
  ctx.lineTo(x + 20, y + 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(x - 17, y + 4, 34, 4);
  ctx.fillRect(x - 15, y + 16, 30, 4);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 15, y - 34, 30, 14);
  // Violet pennant on a gold pole, waving with time.
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 34);
  ctx.lineTo(x, y - 50);
  ctx.stroke();
  const wave = Math.sin(state.time * 5) * 3;
  ctx.fillStyle = '#7c3aed';
  ctx.beginPath();
  ctx.moveTo(x, y - 50);
  ctx.lineTo(x + 20, y - 46 + wave);
  ctx.lineTo(x, y - 42);
  ctx.closePath();
  ctx.fill();
  // The lamp glows warm and steady: the light Aria defends.
  const lampColor = '#fde047';
  const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
  ctx.save();
  ctx.shadowColor = lampColor;
  ctx.shadowBlur = 34 * pulse;
  ctx.fillStyle = lampColor;
  ctx.beginPath();
  ctx.arc(x, y - 27, 10, 0, Math.PI * 2);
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
  // A boss is a royal, not a shade: the Dark Queen wears a tall crown and a
  // flowing cape; the Storm King is a storm emperor with a lightning crown
  // and a storm aura. Same hitboxes, same attacks — the look is the change.
  if (shade.bossKind) {
    const isBig = shade.bossKind === 'big';
    const def = isBig ? BOSS.big : BOSS.mini;
    const R = def.radius;
    ctx.save();
    // Flowing dark cape behind the boss, waving with time.
    const flutter = Math.sin(state.time * 3) * 6;
    ctx.fillStyle = isBig ? 'rgba(30, 27, 75, 0.95)' : 'rgba(46, 16, 101, 0.95)';
    ctx.beginPath();
    ctx.moveTo(shade.x - R * 0.7, shade.y - R * 0.2);
    ctx.quadraticCurveTo(shade.x - R * 1.25, shade.y + R * 0.7, shade.x - R * 0.5 + flutter, shade.y + R * 1.35);
    ctx.lineTo(shade.x + R * 0.5 + flutter, shade.y + R * 1.35);
    ctx.quadraticCurveTo(shade.x + R * 1.25, shade.y + R * 0.7, shade.x + R * 0.7, shade.y - R * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isBig ? '#a855f7' : '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shade.x - R * 0.5 + flutter, shade.y + R * 1.35);
    ctx.lineTo(shade.x + R * 0.5 + flutter, shade.y + R * 1.35);
    ctx.stroke();
    // Spiked storm ring and glowing core.
    ctx.shadowColor = isBig ? '#a855f7' : '#fbbf24';
    ctx.shadowBlur = 26;
    drawPolygon(ctx, shade.x, shade.y, 10, R * 1.18, Math.PI / 6 + state.time * 0.2, 'rgba(148,163,184,0.9)');
    ctx.shadowBlur = 0;
    drawPolygon(ctx, shade.x, shade.y, 10, R, state.time * 0.25, '#1e293b');
    ctx.beginPath();
    ctx.arc(shade.x, shade.y, R * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = isBig ? '#a855f7' : '#7c3aed';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(shade.x, shade.y, R * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = isBig ? '#e9d5ff' : '#c4b5fd';
    ctx.fill();
    // Lightning accents on the Storm King: jagged gold bolts radiating from
    // the core, turning slowly with time.
    if (isBig) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        const a = state.time * 0.4 + (i / 3) * Math.PI * 2;
        const x1 = shade.x + Math.cos(a) * R * 0.45;
        const y1 = shade.y + Math.sin(a) * R * 0.45;
        const x2 = shade.x + Math.cos(a + 0.35) * R * 0.85;
        const y2 = shade.y + Math.sin(a + 0.35) * R * 0.85;
        const xm = shade.x + Math.cos(a + 0.15) * R * 0.62;
        const ym = shade.y + Math.sin(a + 0.15) * R * 0.62;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(xm + 8, ym - 6);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      // Storm aura: orbiting violet sparks.
      ctx.fillStyle = '#e9d5ff';
      for (let i = 0; i < 6; i += 1) {
        const a = state.time * 0.9 + (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(shade.x + Math.cos(a) * R * 1.05, shade.y + Math.sin(a) * R * 1.05, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Big glowing eyes with an angry slant, facing the hunted target.
    const faceAngle = shade.target === 'keeper'
      ? Math.atan2(state.keeper.y - shade.y, state.keeper.x - shade.x)
      : Math.atan2(240 - shade.y, 640 - shade.x);
    const ex = Math.cos(faceAngle) * R * 0.2;
    const ey = Math.sin(faceAngle) * R * 0.2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(shade.x + ex - R * 0.16, shade.y + ey - R * 0.1, R * 0.09, R * 0.13, 0, 0, Math.PI * 2);
    ctx.ellipse(shade.x + ex + R * 0.16, shade.y + ey - R * 0.1, R * 0.09, R * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isBig ? '#7c3aed' : '#a855f7';
    ctx.beginPath();
    ctx.arc(shade.x + ex - R * 0.16, shade.y + ey - R * 0.08, R * 0.055, 0, Math.PI * 2);
    ctx.arc(shade.x + ex + R * 0.16, shade.y + ey - R * 0.08, R * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(shade.x + ex - R * 0.16, shade.y + ey - R * 0.08, R * 0.028, 0, Math.PI * 2);
    ctx.arc(shade.x + ex + R * 0.16, shade.y + ey - R * 0.08, R * 0.028, 0, Math.PI * 2);
    ctx.fill();
    // An angry brow over each eye.
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = Math.max(2, R * 0.05);
    ctx.beginPath();
    ctx.moveTo(shade.x + ex - R * 0.26, shade.y + ey - R * 0.26);
    ctx.lineTo(shade.x + ex - R * 0.06, shade.y + ey - R * 0.16);
    ctx.moveTo(shade.x + ex + R * 0.26, shade.y + ey - R * 0.26);
    ctx.lineTo(shade.x + ex + R * 0.06, shade.y + ey - R * 0.16);
    ctx.stroke();
    ctx.restore();
    // The crown: tall and spiked, gold with dark outline, gems set in it.
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    const crownY = shade.y - shade.radius - 6;
    const crownH = isBig ? 30 : 22;
    const crownW = isBig ? 34 : 24;
    ctx.beginPath();
    ctx.moveTo(shade.x - crownW, crownY);
    ctx.lineTo(shade.x - crownW, crownY - crownH + 8);
    ctx.lineTo(shade.x - crownW / 2, crownY - crownH + 16);
    ctx.lineTo(shade.x, crownY - crownH);
    ctx.lineTo(shade.x + crownW / 2, crownY - crownH + 16);
    ctx.lineTo(shade.x + crownW, crownY - crownH + 8);
    ctx.lineTo(shade.x + crownW, crownY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isBig ? '#a855f7' : '#f43f5e';
    ctx.beginPath();
    ctx.arc(shade.x, crownY - crownH + 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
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
  // Eyes face whatever the shade is hunting: Aria, or the light.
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
  // Each type is a little character, not plain geometry: horns, a helm,
  // armor plates, a tail — drawn in the facing frame, so the personality
  // travels with the creature. Hitboxes and behaviour are untouched.
  const fx = Math.cos(faceAngle);
  const fy = Math.sin(faceAngle);
  const bx = -fx; // behind the creature
  const by = -fy;
  const px = -fy; // perpendicular to the facing
  const py = fx;
  const r = shade.radius;
  if (shade.type === 'darter') {
    // Shadow Imp: two curved horns at the back.
    ctx.fillStyle = '#065f46';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bx * r * 0.7 + px * s * r * 0.45, by * r * 0.7 + py * s * r * 0.45);
      ctx.lineTo(bx * r * 1.2 + px * s * r * 0.8, by * r * 1.2 + py * s * r * 0.8);
      ctx.lineTo(bx * r * 0.95 + px * s * r * 0.12, by * r * 0.95 + py * s * r * 0.12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (shade.type === 'drifter') {
    // Shadow Blob: little horns and a jagged little mouth.
    ctx.fillStyle = '#4c1d95';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bx * r * 0.75 + px * s * r * 0.4, by * r * 0.75 + py * s * r * 0.4);
      ctx.lineTo(bx * r * 1.05 + px * s * r * 0.6, by * r * 1.05 + py * s * r * 0.6);
      ctx.lineTo(bx * r * 0.9 + px * s * r * 0.1, by * r * 0.9 + py * s * r * 0.1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.moveTo(fx * r * 0.75, fy * r * 0.75);
    ctx.lineTo(fx * r * 0.4 + px * r * 0.2, fy * r * 0.4 + py * r * 0.2);
    ctx.lineTo(fx * r * 0.4 - px * r * 0.2, fy * r * 0.4 - py * r * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (shade.type === 'splitter') {
    // Dark Knight: a visor brow across the helm and spikes on the back.
    ctx.save();
    ctx.rotate(faceAngle);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(r * 0.05, -r * 0.62, r * 0.5, r * 0.26);
    ctx.fillStyle = '#7f1d1d';
    for (const s of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, s * r * 0.42 - r * 0.14);
      ctx.lineTo(-r * 1.18, s * r * 0.42);
      ctx.lineTo(-r * 0.8, s * r * 0.42 + r * 0.14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (shade.type === 'hulk') {
    // Armored Golem: an inner armor plate and rivets at the corners.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-r * 0.55, -r * 0.55, r * 1.1, r * 1.1);
    ctx.fillStyle = '#fca5a5';
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * r * 0.55, sy * r * 0.55, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (shade.type === 'stalker') {
    // Cursed Wisp: two trailing wisp tails behind it.
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.75)';
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bx * r * 0.8 + px * s * r * 0.3, by * r * 0.8 + py * s * r * 0.3);
      ctx.quadraticCurveTo(
        bx * r * 1.3 + px * s * r * 0.55, by * r * 1.3 + py * s * r * 0.55,
        bx * r * 1.1 + px * s * r * 0.85, by * r * 1.1 + py * s * r * 0.85,
      );
      ctx.stroke();
    }
  } else if (shade.type === 'spitter') {
    // Venom Spitter: a dark mouth at the front, mid-spit.
    ctx.fillStyle = '#1a2e05';
    ctx.beginPath();
    ctx.arc(fx * r * 0.5, fy * r * 0.5, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.arc(fx * r * 0.72, fy * r * 0.72, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (shade.type === 'shard') {
    // Cursed Shard: a bright inner core and a sparkle above it.
    ctx.fillStyle = 'rgba(253, 164, 175, 0.9)';
    ctx.beginPath();
    ctx.moveTo(fx * r * 0.45, fy * r * 0.45);
    ctx.lineTo(px * r * 0.45, py * r * 0.45);
    ctx.lineTo(-fx * r * 0.45, -fy * r * 0.45);
    ctx.lineTo(-px * r * 0.45, -py * r * 0.45);
    ctx.closePath();
    ctx.fill();
    const tw = 0.5 + 0.5 * Math.sin(state.time * 6);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 + 0.5 * tw})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -r - 12);
    ctx.lineTo(0, -r - 4);
    ctx.moveTo(-4, -r - 8);
    ctx.lineTo(4, -r - 8);
    ctx.stroke();
  } else if (shade.type === 'wisp') {
    // Golden Wisp: a twinkling sparkle above it.
    const tw = 0.5 + 0.5 * Math.sin(state.time * 6 + 1);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + 0.5 * tw})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r - 13);
    ctx.lineTo(0, -r - 5);
    ctx.moveTo(-4, -r - 9);
    ctx.lineTo(4, -r - 9);
    ctx.stroke();
  }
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

/** Aria, the Royal Archer: an original anime royal — silver-violet hair, a
 * golden circlet, a deep-blue robe with gold trim, a flowing cape, and an
 * ornate golden bow. She is drawn about twice her old size and shaded
 * volumetrically — layered gradients, rim light, a drop shadow — so she
 * reads as a character with depth, a 3D look from plain 2D canvas, not a
 * flat blob. The collision radius is unchanged; only the look is new. */
function drawKeeper(ctx, state) {
  const k = state.keeper;
  if (state.screen === 'title' && state.wave === 0) return;
  const blink = k.invuln > 0 && Math.sin(state.time * 30) > 0;
  // A little walk bob while moving, so the run reads as a run.
  const bob = state.stationary ? 0 : Math.sin(state.time * 14) * 3;
  // Visual size: the figure is drawn at 2x in a scaled context, so she is
  // a character on screen, not a dot. Hitbox and speed are untouched.
  const S = 2;
  ctx.save();
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.translate(k.x, k.y + bob);
  // Depth first: a soft drop shadow on the ground and a violet glow pooling
  // underfoot, so Aria stands ON the sea instead of floating on it.
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 40, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.shadowColor = '#a78bfa';
  ctx.shadowBlur = 22;
  ctx.fillStyle = 'rgba(124, 58, 237, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 32, 32, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const fx = Math.cos(k.facing);
  const fy = Math.sin(k.facing);
  const flutter = Math.sin(state.time * 6) * 2.5;

  ctx.save(); // the 2x figure scale: everything below is drawn in design space
  ctx.scale(S, S);
  // ---- Cape: deep blue, flaring behind her, with a lit inner panel and a
  // gold rim-light edge catching the moon.
  const capeGrad = ctx.createLinearGradient(0, -10, 0, 20);
  capeGrad.addColorStop(0, '#3b82f6');
  capeGrad.addColorStop(0.5, HERO.cape);
  capeGrad.addColorStop(1, '#172554');
  ctx.fillStyle = capeGrad;
  ctx.beginPath();
  ctx.moveTo(-9, -8);
  ctx.quadraticCurveTo(-17, 2, -13 + flutter, 15);
  ctx.quadraticCurveTo(0, 19, 13 + flutter, 15);
  ctx.quadraticCurveTo(17, 2, 9, -8);
  ctx.closePath();
  ctx.fill();
  // Rim light: a warm gold edge along the cape's lit side.
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(9, -8);
  ctx.quadraticCurveTo(17, 2, 13 + flutter, 15);
  ctx.stroke();
  // Gold-trimmed hem.
  ctx.strokeStyle = HERO.gold;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-13 + flutter, 15);
  ctx.quadraticCurveTo(0, 19, 13 + flutter, 15);
  ctx.stroke();

  // ---- Robe: royal blue with a vertical light fall, fold shadows, a gold
  // belt with a gem clasp, and a gold hem.
  const robeGrad = ctx.createLinearGradient(0, -10, 0, 14);
  robeGrad.addColorStop(0, '#4338ca');
  robeGrad.addColorStop(0.55, HERO.robe);
  robeGrad.addColorStop(1, HERO.robeDark);
  ctx.fillStyle = robeGrad;
  ctx.beginPath();
  ctx.moveTo(-9, -8);
  ctx.lineTo(9, -8);
  ctx.lineTo(12, 12);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  // Folds: soft dark curves running down the robe.
  ctx.strokeStyle = 'rgba(30, 27, 75, 0.65)';
  ctx.lineWidth = 1.4;
  for (const fx0 of [-5, 0, 5]) {
    ctx.beginPath();
    ctx.moveTo(fx0, -6);
    ctx.quadraticCurveTo(fx0 + 1.5, 3, fx0 - 1, 11);
    ctx.stroke();
  }
  // Gold belt with a gem clasp, and a gold hem.
  ctx.strokeStyle = HERO.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, 4);
  ctx.lineTo(11, 4);
  ctx.stroke();
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.arc(0, 4, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = HERO.gold;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-11.5, 11);
  ctx.lineTo(11.5, 11);
  ctx.stroke();

  // ---- Hair: a big mass with a radial light fall — dark violet at the
  // edges, silver-violet in the middle, a near-white shine at the crown —
  // plus distinct strands and two side locks.
  const hairGrad = ctx.createRadialGradient(-3, -14, 2, 0, -9, 13);
  hairGrad.addColorStop(0, '#ede9fe');
  hairGrad.addColorStop(0.45, HERO.hair);
  hairGrad.addColorStop(1, '#6d28d9');
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  ctx.arc(0, -9, 11.5, 0, Math.PI * 2);
  ctx.fill();
  // Shine strands: pale curves over the crown.
  ctx.strokeStyle = 'rgba(237, 233, 254, 0.9)';
  ctx.lineWidth = 1.3;
  for (const [sx, sy, cx, cy, ex, ey] of [
    [-6, -16, -2, -19, 3, -17],
    [-8, -12, -4, -16, 1, -14],
    [2, -18, 6, -15, 8, -11],
  ]) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
  }
  // Side locks: darker violet, falling to the shoulders, fluttering.
  const lockGrad = ctx.createLinearGradient(0, -12, 0, 9);
  lockGrad.addColorStop(0, HERO.hair);
  lockGrad.addColorStop(1, HERO.hairDark);
  ctx.fillStyle = lockGrad;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 9, -12);
    ctx.quadraticCurveTo(s * 15, -2, s * 11 + flutter * 0.4, 8);
    ctx.lineTo(s * 6, 8);
    ctx.quadraticCurveTo(s * 9, -2, s * 6, -12);
    ctx.closePath();
    ctx.fill();
    // A pale rim on the lock's outer edge: the moon catches the hair.
    ctx.strokeStyle = 'rgba(237, 233, 254, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s * 9, -12);
    ctx.quadraticCurveTo(s * 15, -2, s * 11 + flutter * 0.4, 8);
    ctx.stroke();
  }

  // ---- Face: warm skin with a radial light fall, shaded softly under the
  // fringe, offset a touch toward the aim.
  const faceX = fx * 2;
  const faceY = -9 + fy * 2;
  const skinGrad = ctx.createRadialGradient(faceX - 2, faceY - 3, 1, faceX, faceY, 9);
  skinGrad.addColorStop(0, '#ffedd5');
  skinGrad.addColorStop(0.7, HERO.skin);
  skinGrad.addColorStop(1, '#e8b07e');
  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.arc(faceX, faceY, 8, 0, Math.PI * 2);
  ctx.fill();
  // Soft shadow under the fringe.
  ctx.fillStyle = 'rgba(139, 92, 246, 0.28)';
  ctx.beginPath();
  ctx.arc(faceX, faceY - 4, 7.5, Math.PI * 1.1, Math.PI * 1.9);
  ctx.closePath();
  ctx.fill();
  // Fringe across the forehead, scalloped so it reads as hair, not a cap.
  ctx.fillStyle = HERO.hair;
  ctx.beginPath();
  ctx.arc(faceX, faceY - 2, 8, Math.PI * 1.08, Math.PI * 1.92);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = HERO.hair;
  for (const s of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.arc(faceX + s * 4.5, faceY - 6.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Big anime eyes: white, a violet iris shaded dark at the rim and bright
  // at the core, a dark pupil, two white highlights, a thick upper lash
  // line with flicks, and thin arched brows above. The eyes sit side by side
  // in screen space — a front-facing portrait — so they never stack
  // vertically when she aims sideways.
  const eyeY = faceY;
  for (const s of [-1, 1]) {
    const ex = faceX + s * 3.4;
    const ey = eyeY;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 2.6, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    const irisGrad = ctx.createRadialGradient(ex, ey + 0.4, 0.3, ex, ey + 0.4, 1.8);
    irisGrad.addColorStop(0, '#c4b5fd');
    irisGrad.addColorStop(0.6, HERO.eye);
    irisGrad.addColorStop(1, '#4c1d95');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, ey + 0.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(ex, ey + 0.4, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 0.7, ey - 1.1, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 0.6, ey + 1, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Upper lash line, thick and dark, with a flick at the outer corner.
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.8, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ex + s * 1.8, ey - 2.8);
    ctx.lineTo(ex + s * 3.4, ey - 4.4);
    ctx.stroke();
    // Arched brow.
    ctx.strokeStyle = '#6d28d9';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(ex - 2.4, ey - 5.2);
    ctx.quadraticCurveTo(ex, ey - 6.4, ex + 2.4, ey - 5.2);
    ctx.stroke();
  }
  // A tiny nose and mouth, so the close-up reads as a face.
  ctx.strokeStyle = 'rgba(180, 120, 70, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(faceX + fx * 1.5, faceY + 2.5);
  ctx.quadraticCurveTo(faceX + fx * 2.5, faceY + 4, faceX + fx * 1.2, faceY + 4.6);
  ctx.stroke();
  ctx.strokeStyle = '#be185d';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(faceX - 2.1, faceY + 6.4);
  ctx.quadraticCurveTo(faceX, faceY + 7.4, faceX + 2.1, faceY + 6.4);
  ctx.stroke();
  // Blush, soft and round.
  for (const s of [-1, 1]) {
    const blushGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.8);
    blushGrad.addColorStop(0, 'rgba(244, 114, 182, 0.75)');
    blushGrad.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.save();
    ctx.translate(faceX + s * 5.5, faceY + 3.5);
    ctx.fillStyle = blushGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // The golden circlet with a rose gem, faceted so it catches the light.
  const circletGrad = ctx.createLinearGradient(-9, -19, 9, -10);
  circletGrad.addColorStop(0, '#fde68a');
  circletGrad.addColorStop(0.5, HERO.gold);
  circletGrad.addColorStop(1, HERO.goldDeep);
  ctx.strokeStyle = circletGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -10, 9, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, -19);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(-2.2, -2.2, 4.4, 4.4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-2.2, -2.2);
  ctx.lineTo(0, -2.2);
  ctx.lineTo(-2.2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // The ornate golden bow: a shaded golden arc ahead, drawn toward the aim,
  // with curled tips and a taut glowing string. While standing still the bow
  // is drawn: a nocked arrow glows at the string.
  ctx.save();
  ctx.rotate(k.facing);
  const bowGrad = ctx.createLinearGradient(0, -14, 0, 14);
  bowGrad.addColorStop(0, '#fef3c7');
  bowGrad.addColorStop(0.5, HERO.gold);
  bowGrad.addColorStop(1, HERO.goldDeep);
  ctx.strokeStyle = bowGrad;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(11, 0, 13, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.stroke();
  ctx.fillStyle = HERO.gold;
  for (const s of [-1, 1]) {
    const tx = 11 + Math.cos(s * Math.PI * 0.55) * 13;
    const ty = Math.sin(s * Math.PI * 0.55) * 13;
    ctx.beginPath();
    ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(11 + Math.cos(-Math.PI * 0.55) * 13, Math.sin(-Math.PI * 0.55) * 13);
  ctx.lineTo(11 + Math.cos(Math.PI * 0.55) * 13, Math.sin(Math.PI * 0.55) * 13);
  ctx.stroke();
  if (state.stationary && state.screen === 'play') {
    // Nocked arrow, glowing gold, ready to loose.
    ctx.save();
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.restore(); // end of the 2x figure scale

  // A shield, when the Aegis is up, rings Aria in green — drawn in world
  // space, sized to her new visible figure.
  if (k.shield) {
    ctx.strokeStyle = `rgba(74, 222, 128, ${0.7 + 0.3 * Math.sin(state.time * 6)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(k.x, k.y, 46, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore(); // end of the translate/alpha save
  // While standing still the bow is live: a short aim tick toward the target,
  // starting past the bow's tip.
  if (state.stationary && state.nearestThreat && state.screen === 'play') {
    const a = Math.atan2(state.nearestThreat.y - k.y, state.nearestThreat.x - k.x);
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(k.x + Math.cos(a) * 50, k.y + Math.sin(a) * 50);
    ctx.lineTo(k.x + Math.cos(a) * 70, k.y + Math.sin(a) * 70);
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
    ctx.shadowColor = arrow.crit ? '#fb923c' : '#fde047';
    ctx.shadowBlur = 8;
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
  // A pulsing gold halo, so a pickup is a prize you notice, not a dot.
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4 + pickup.bobPhase);
  ctx.save();
  ctx.strokeStyle = `rgba(251, 191, 36, ${0.25 + 0.35 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pickup.x, y, pickup.radius + 6 + pulse * 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.shadowColor = def.color;
  ctx.shadowBlur = 16;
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
    ctx.save();
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
  // Top bar: wave left, score centre, lives right — a royal panel with a
  // gold rule under it.
  ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
  roundRect(ctx, 0, 0, VIEW.width, 76, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.fillRect(0, 75, VIEW.width, 2);
  // A skull rides beside the wave number once the waves turn dangerous, so
  // a screenshot reader sees the threat rising.
  const danger = state.bossKind || state.wave >= 10 ? '☠ ' : '';
  const waveColor = state.bossKind ? '#c084fc' : state.surge ? '#fb923c' : '#7dd3fc';
  displayText(
    ctx,
    state.surge ? `${danger}WAVE ${state.wave} · SURGE` : `${danger}WAVE ${state.wave}`,
    24, 38, `bold 30px ${DISPLAY_FONT}`, waveColor, 'left',
  );
  const left = state.waveState === 'fighting'
    ? state.waveTotal - state.waveSpawned + state.shades.length
    : 0;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(state.waveState === 'fighting' ? `${left} SHADES LEFT` : 'GET READY…', 24, 60);
  ctx.textAlign = 'center';
  displayText(ctx, `SCORE ${String(state.score).padStart(6, '0')}`, 640, 44, `bold 40px ${DISPLAY_FONT}`, goldGradient(ctx, 8, 48));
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
    displayText(ctx, '☠ THE STORM KING ☠', 640, 92, `bold 16px ${DISPLAY_FONT}`, '#e9d5ff', 'center', 'rgba(2, 6, 23, 0.92)', 4);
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

  // Bottom bar: Aria's portrait and hearts left, flare charges right, best
  // + upgrades centre.
  drawHeroPortrait(ctx, 30, 452, 13);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fbbf24';
  ctx.font = `bold 14px ${DISPLAY_FONT}`;
  ctx.fillText('ARIA', 50, 448);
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
    displayText(ctx, 'MOVE TO DODGE  ·  STAND STILL TO SHOOT', 640, 102, `bold 18px ${DISPLAY_FONT}`, '#fde68a', 'center', 'rgba(2, 6, 23, 0.92)', 5);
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
  // Aria's medallion above the title: the hero greets you first.
  drawHeroPortrait(ctx, 640, 58, 30);
  displayText(ctx, 'BEACONKEEPER II', 640, 140, `bold 76px ${DISPLAY_FONT}`, goldGradient(ctx, 80, 145));
  centreText(ctx, 'STORMLIGHT — Aria, the Royal Archer, takes up the bow.', 182, `italic 24px ${DISPLAY_FONT}`, '#e0f2fe');
  centreText(ctx, 'WASD / ARROWS or DRAG — move. Your bow fires on its own when you STAND STILL.', 248, 'bold 19px system-ui, sans-serif', '#f8fafc');
  centreText(ctx, 'Clear the wave, then CHOOSE 1 of 3 upgrades. SPACE — flare blast.', 276, '17px system-ui, sans-serif', '#bae6fd');
  centreText(ctx, 'Shades hunt you AND the light. A shade at the lighthouse costs a lantern;', 308, '17px system-ui, sans-serif', '#bae6fd');
  centreText(ctx, 'a hit on you costs a heart. Spitters shoot slow bolts — keep moving.', 336, '17px system-ui, sans-serif', '#fbbf24');
  centreText(ctx, 'Meet Aria — silver hair, golden circlet, and a bow that never misses.', 364, `italic 17px ${DISPLAY_FONT}`, '#e9d5ff');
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
  // Aria watches over the choice, top left.
  drawHeroPortrait(ctx, 64, 64, 26);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fbbf24';
  ctx.font = `bold 18px ${DISPLAY_FONT}`;
  ctx.fillText('ARIA', 100, 58);
  ctx.fillStyle = '#c4b5fd';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('ROYAL ARCHER', 100, 78);
  displayText(ctx, state.upgradeBonus ? 'BOSS REWARD!' : `WAVE ${state.wave} CLEAR!`, 640, 84, `bold 30px ${DISPLAY_FONT}`, goldGradient(ctx, 56, 88));
  displayText(ctx, state.upgradeBonus ? 'CHOOSE A BONUS UPGRADE' : 'CHOOSE AN UPGRADE', 640, 126, `bold 44px ${DISPLAY_FONT}`, '#f8fafc');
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
    ctx.font = `bold 26px ${DISPLAY_FONT}`;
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
  // Aria's medallion above the farewell: the hero will return.
  drawHeroPortrait(ctx, 640, 92, 28);
  displayText(ctx, 'THE LIGHT HAS GONE OUT', 640, 168, `bold 52px ${DISPLAY_FONT}`, '#f87171');
  centreText(ctx, `FINAL SCORE  ${state.score}`, 226, `bold 38px ${DISPLAY_FONT}`, '#f8fafc');
  centreText(ctx, `WAVE ${state.wave}  ·  BEST COMBO ${state.bestCombo}  ·  SHADES BURNED ${state.kills}`, 268, '21px system-ui, sans-serif', '#e0f2fe');
  centreText(ctx, 'ARIA, THE ROYAL ARCHER', 296, `bold 20px ${DISPLAY_FONT}`, '#fbbf24');
  const taken = upgradesSummary(state);
  if (taken) centreText(ctx, `UPGRADES: ${taken}`, 324, '17px system-ui, sans-serif', '#fbbf24');
  if (state.score >= state.best && state.score > 0) {
    centreText(ctx, 'NEW BEST SCORE!', 352, 'bold 23px system-ui, sans-serif', '#fbbf24');
  }
  centreText(ctx, 'The light endures — Aria will return.', 384, `italic 18px ${DISPLAY_FONT}`, '#e9d5ff');
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  centreText(ctx, 'PRESS R OR CLICK TO RELIGHT', 420, 'bold 24px system-ui, sans-serif', '#ffffff');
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
  // The Dark Queen's name rides above her health bar — drawn after every
  // shade, on a dark pill, so no staged shade can ever cover it.
  for (const shade of state.shades) {
    if (shade.bossKind === 'mini') {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      roundRect(ctx, shade.x - 60, shade.y - shade.radius - 58, 120, 17, 8);
      ctx.fill();
      ctx.font = 'bold 11px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e9d5ff';
      ctx.fillText('THE DARK QUEEN', shade.x, shade.y - shade.radius - 45);
    }
  }
  drawBolts(ctx, state);
  drawKeeper(ctx, state);
  drawArrows(ctx, state);
  drawParticles(ctx, state);
  drawHud(ctx, state);
  if (state.bannerTimer > 0 && state.screen === 'play') {
    const bannerText = state.bossKind ? `☠ ${state.banner} ☠` : state.banner;
    ctx.globalAlpha = Math.min(1, state.bannerTimer);
    displayText(
      ctx, bannerText, 640, 150, `bold 44px ${DISPLAY_FONT}`,
      state.bossKind ? '#c084fc' : state.surge ? '#fb923c' : goldGradient(ctx, 112, 154),
    );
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
