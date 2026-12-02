// Beaconkeeper II: Stormlight — the between-wave upgrade choice. Archero's
// signature loop: clear a wave, pick 1 of 3 upgrades, go again. Each upgrade
// is one small object: what it is called, what it does in one line, and how
// it changes the keeper's mods. Stacks are capped, so a late run still has
// real choices instead of a pile of maxed-out cards.
import { ARROWS, KEEPER } from './config.js';

/** The whole pool. `max` is how many times the card can be taken. */
export const UPGRADES = [
  { id: 'multishot', name: 'MULTISHOT', glyph: '✦', color: '#fde047', desc: '+1 arrow in every volley', max: 3 },
  { id: 'rapid', name: 'SWIFT BOW', glyph: '»', color: '#7dd3fc', desc: 'Fire 25% faster', max: 3 },
  { id: 'fire', name: 'FIRE ARROWS', glyph: '♨', color: '#fb923c', desc: 'Arrows burn shades over time', max: 1 },
  { id: 'frost', name: 'FROST ARROWS', glyph: '❄', color: '#67e8f9', desc: 'Arrows slow shades by 40%', max: 1 },
  { id: 'vitality', name: 'VITALITY', glyph: '♥', color: '#f87171', desc: '+2 max hearts, heal 2 now', max: 3 },
  { id: 'swift', name: 'SWIFT BOOTS', glyph: '➤', color: '#a3e635', desc: 'Move 18% faster', max: 3 },
  { id: 'crit', name: 'DEADLY AIM', glyph: '★', color: '#fbbf24', desc: '+15% crit chance (2× damage)', max: 3 },
  { id: 'shield', name: 'AEGIS SHIELD', glyph: '◉', color: '#4ade80', desc: 'Block the next hit', max: 1 },
  { id: 'pierce', name: 'PIERCING SHOT', glyph: '➹', color: '#c4b5fd', desc: 'Arrows pass through +1 shade', max: 2 },
];

/** A card that is always available when the pool runs dry. */
export const FEAST = { id: 'feast', name: 'HEARTY MEAL', glyph: '♥', color: '#f87171', desc: 'Heal 2 hearts right now', max: 99 };

/** A rare card, only ever offered as a big-boss reward — never in the
 * normal pool. Beating the Storm King is the only way to wear its crown. */
export const RARE = {
  stormcrown: { id: 'stormcrown', name: 'STORM CROWN', glyph: '♛', color: '#fbbf24', desc: '+1 arrow damage, +1 max heart', max: 1 },
};

/** How many times this run has already taken `id`. */
function takenCount(state, id) {
  let n = 0;
  for (const taken of state.upgradesTaken) if (taken === id) n += 1;
  return n;
}

/** Roll 3 distinct choices the run can still take. */
export function rollUpgrades(state) {
  const available = UPGRADES.filter((u) => {
    if (takenCount(state, u.id) >= u.max) return false;
    if (u.id === 'shield' && state.keeper.shield) return false;
    return true;
  });
  const choices = [];
  while (choices.length < 3 && available.length > 0) {
    const i = Math.floor(state.rng() * available.length);
    choices.push(available.splice(i, 1)[0]);
  }
  while (choices.length < 3) choices.push(FEAST);
  state.upgradeChoices = choices;
  return choices;
}

/** Roll the bonus-pick screen after a boss falls: a rare card first when
 * one is owed, then two fresh cards from the normal pool. */
export function rollBonusUpgrades(state, rareId) {
  const choices = [];
  if (rareId && RARE[rareId] && takenCount(state, rareId) < RARE[rareId].max) {
    choices.push(RARE[rareId]);
  }
  const available = UPGRADES.filter((u) => {
    if (takenCount(state, u.id) >= u.max) return false;
    if (u.id === 'shield' && state.keeper.shield) return false;
    return true;
  });
  while (choices.length < 3 && available.length > 0) {
    const i = Math.floor(state.rng() * available.length);
    choices.push(available.splice(i, 1)[0]);
  }
  while (choices.length < 3) choices.push(FEAST);
  state.upgradeChoices = choices;
  state.upgradeBonus = true;
  return choices;
}

/** Apply a chosen upgrade to the keeper's mods. Returns a one-line summary. */
export function applyUpgrade(state, id) {
  const mods = state.mods;
  const keeper = state.keeper;
  state.upgradesTaken.push(id);
  state.upgradeChoices = null;
  if (id === 'multishot') { mods.arrows = Math.min(4, mods.arrows + 1); return 'MULTISHOT — one more arrow in every volley!'; }
  if (id === 'rapid') { mods.fireInterval = Math.max(0.28, mods.fireInterval * 0.8); return 'SWIFT BOW — your bow fires faster!'; }
  if (id === 'fire') { mods.burn = 1; return 'FIRE ARROWS — your arrows burn shades!'; }
  if (id === 'frost') { mods.slow = 1; return 'FROST ARROWS — your arrows slow shades!'; }
  if (id === 'vitality') {
    keeper.maxHp += 2;
    keeper.hp = Math.min(keeper.maxHp, keeper.hp + 2);
    return 'VITALITY — +2 max hearts, healed 2!';
  }
  if (id === 'swift') { mods.moveSpeed = Math.round(mods.moveSpeed * 1.18); return 'SWIFT BOOTS — you move faster!'; }
  if (id === 'crit') { mods.crit = Math.min(0.6, mods.crit + 0.15); return 'DEADLY AIM — crit chance up!'; }
  if (id === 'shield') { keeper.shield = true; return 'AEGIS SHIELD — the next hit is blocked!'; }
  if (id === 'pierce') { mods.pierce = Math.min(2, mods.pierce + 1); return 'PIERCING SHOT — arrows pass through!'; }
  if (id === 'stormcrown') {
    mods.damage = Math.min(3, (mods.damage ?? 0) + 1);
    keeper.maxHp += 1;
    keeper.hp = Math.min(keeper.maxHp, keeper.hp + 1);
    return 'STORM CROWN — arrows hit harder, +1 max heart!';
  }
  if (id === 'feast') {
    keeper.hp = Math.min(keeper.maxHp, keeper.hp + 2);
    return 'HEARTY MEAL — healed 2 hearts!';
  }
  return 'Upgrade taken!';
}

/** Fresh mods for a new run. */
export function defaultMods() {
  return {
    arrows: 1,
    damage: 0, // +1 per Storm Crown, from a big boss only
    fireInterval: ARROWS.interval,
    burn: 0,
    slow: 0,
    crit: 0.05,
    pierce: 0,
    moveSpeed: KEEPER.moveSpeed,
  };
}

/** One-line summary of the run's upgrades, for the game-over screen. */
export function upgradesSummary(state) {
  const counts = new Map();
  for (const id of state.upgradesTaken) counts.set(id, (counts.get(id) ?? 0) + 1);
  const parts = [];
  for (const [id, n] of counts) {
    const def = UPGRADES.find((u) => u.id === id) ?? RARE[id] ?? FEAST;
    parts.push(n > 1 ? `${def.name} ×${n}` : def.name);
  }
  return parts.join('  ·  ');
}
