// Enemy roster. Each foe has a looping intent pattern: the move it telegraphs
// above its head this turn, then performs when the player ends the turn.
// Intent kinds: attack (val dmg, hits times), block, buff (+Strength),
// hex (apply Weak/Vulnerable to the player), charge (telegraphs a big hit).

export const ENEMIES = {
  ash_hound: { name: 'Ash Hound', hp: [30, 36], shape: 'hound', hue: '#e07840',
    pattern: [
      { kind: 'attack', val: 7 }, { kind: 'attack', val: 11 },
      { kind: 'attack', val: 5, hits: 2 }, { kind: 'buff', val: 2 },
    ] },
  cinder_wisp: { name: 'Cinder Wisp', hp: [22, 27], shape: 'wisp', hue: '#f0a13c',
    pattern: [
      { kind: 'attack', val: 4, hits: 2 }, { kind: 'hex', weak: 1 },
      { kind: 'attack', val: 9 }, { kind: 'attack', val: 3, hits: 3 },
    ] },
  slag_golem: { name: 'Slag Golem', hp: [52, 60], shape: 'golem', hue: '#b0563a',
    pattern: [
      { kind: 'block', val: 10 }, { kind: 'attack', val: 13 },
      { kind: 'charge' }, { kind: 'attack', val: 20 },
    ] },
  moth_priest: { name: 'Moth Priest', hp: [38, 44], shape: 'moth', hue: '#c9a86a',
    pattern: [
      { kind: 'hex', vuln: 2 }, { kind: 'attack', val: 8 },
      { kind: 'buff', val: 2 }, { kind: 'attack', val: 6, hits: 2 },
    ] },
  kiln_knight: { name: 'Kiln Knight', hp: [58, 66], shape: 'knight', hue: '#d94f30',
    pattern: [
      { kind: 'attack', val: 10 }, { kind: 'block', val: 12 },
      { kind: 'attack', val: 7, hits: 2 }, { kind: 'attack', val: 15 },
    ] },
  smoke_serpent: { name: 'Smoke Serpent', hp: [44, 52], shape: 'serpent', hue: '#8a7f72',
    pattern: [
      { kind: 'attack', val: 6, hits: 3 }, { kind: 'hex', weak: 2 },
      { kind: 'attack', val: 14 }, { kind: 'block', val: 8 },
    ] },
  furnace_wyrm: { name: 'Furnace Wyrm', hp: [92, 102], shape: 'wyrm', hue: '#ff6a2a', elite: true,
    pattern: [
      { kind: 'attack', val: 12 }, { kind: 'attack', val: 6, hits: 3 },
      { kind: 'buff', val: 3 }, { kind: 'attack', val: 18 },
    ] },
  bell_giant: { name: 'Bell Giant', hp: [105, 118], shape: 'golem', hue: '#a8894f', elite: true,
    pattern: [
      { kind: 'block', val: 16 }, { kind: 'attack', val: 16 },
      { kind: 'hex', vuln: 2 }, { kind: 'attack', val: 9, hits: 2 },
    ] },
  pyre_sovereign: { name: 'The Pyre Sovereign', hp: [148, 148], shape: 'sovereign', hue: '#ff8438', boss: true,
    pattern: [
      { kind: 'attack', val: 13 }, { kind: 'hex', vuln: 2 },
      { kind: 'attack', val: 6, hits: 3 }, { kind: 'buff', val: 2 },
      { kind: 'block', val: 16 }, { kind: 'attack', val: 20 },
    ] },
};

const NORMAL = ['ash_hound', 'cinder_wisp', 'slag_golem', 'moth_priest', 'kiln_knight', 'smoke_serpent'];
const ELITE = ['furnace_wyrm', 'bell_giant'];

// Build one live enemy instance with rolled HP and a pattern offset, so two
// of the same foe in one fight do not move in lock-step.
export function spawnEnemy(rng, id, floor = 0) {
  const def = ENEMIES[id];
  const scale = 1 + floor * 0.045;
  const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * scale);
  return {
    id, name: def.name, shape: def.shape, hue: def.hue,
    hp, maxHp: hp, block: 0, str: 0, weak: 0, vuln: 0,
    pattern: def.pattern, step: rng.int(0, def.pattern.length - 1),
    intent: null, flash: 0, lunge: 0, dead: false, elite: !!def.elite, boss: !!def.boss,
  };
}

// Choose the encounter for a map node. Early floors are single foes; deeper
// floors pair them up. Elites and the boss are fixed by node type.
export function encounterFor(rng, nodeType, floor) {
  if (nodeType === 'boss') return [spawnEnemy(rng, 'pyre_sovereign', 0)];
  if (nodeType === 'elite') {
    const list = [spawnEnemy(rng, rng.pick(ELITE), floor)];
    if (floor >= 6) list.push(spawnEnemy(rng, 'cinder_wisp', floor));
    return list;
  }
  const count = floor < 2 ? 1 : (rng.chance(0.55) ? 2 : 1);
  const out = [];
  for (let i = 0; i < count; i++) {
    // Keep the toughest shapes out of the opening floors.
    const pool = floor < 2 ? NORMAL.slice(0, 3) : NORMAL;
    out.push(spawnEnemy(rng, rng.pick(pool), floor));
  }
  return out;
}

// The intent an enemy shows (and will perform) this turn.
export function currentIntent(enemy) {
  return enemy.pattern[enemy.step % enemy.pattern.length];
}

export function intentText(intent, enemy) {
  if (!intent) return '';
  switch (intent.kind) {
    case 'attack': {
      const per = Math.max(0, intent.val + (enemy ? enemy.str : 0));
      return intent.hits > 1 ? `ATK ${per}×${intent.hits}` : `ATK ${per}`;
    }
    case 'block': return `DEF ${intent.val}`;
    case 'buff': return `STR +${intent.val}`;
    case 'hex': return intent.vuln ? `HEX VULN ${intent.vuln}` : `HEX WEAK ${intent.weak}`;
    case 'charge': return 'CHARGING…';
    default: return intent.kind.toUpperCase();
  }
}
