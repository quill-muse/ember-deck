// Card catalogue for Ember Deck. Every card is plain data: the combat code
// reads the `fx` bag and applies it, so adding a card is adding a row here.
// fx keys: dmg, hits, aoe, block, draw, energy, vuln, weak, str, heal,
// exhaustSelf, selfDmg, dmgPerExhaust, blockPerCard, retainBlock.
// `up` overrides fields when the card has been upgraded at a rest site.

export const CARDS = {
  spark_strike: { name: 'Spark Strike', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy',
    text: 'Deal 6 damage.', fx: { dmg: 6 }, up: { text: 'Deal 9 damage.', fx: { dmg: 9 } } },
  ash_guard: { name: 'Ash Guard', cost: 1, type: 'skill', rarity: 'starter', target: 'none',
    text: 'Gain 5 Block.', fx: { block: 5 }, up: { text: 'Gain 8 Block.', fx: { block: 8 } } },
  kindle: { name: 'Kindle', cost: 0, type: 'skill', rarity: 'common', target: 'none',
    text: 'Gain 1 Energy. Exhaust.', fx: { energy: 1, exhaustSelf: true },
    up: { text: 'Gain 2 Energy. Exhaust.', fx: { energy: 2, exhaustSelf: true } } },
  ember_dart: { name: 'Ember Dart', cost: 0, type: 'attack', rarity: 'common', target: 'enemy',
    text: 'Deal 4 damage.', fx: { dmg: 4 }, up: { text: 'Deal 7 damage.', fx: { dmg: 7 } } },
  twin_flames: { name: 'Twin Flames', cost: 1, type: 'attack', rarity: 'common', target: 'enemy',
    text: 'Deal 4 damage twice.', fx: { dmg: 4, hits: 2 },
    up: { text: 'Deal 6 damage twice.', fx: { dmg: 6, hits: 2 } } },
  soot_screen: { name: 'Soot Screen', cost: 1, type: 'skill', rarity: 'common', target: 'none',
    text: 'Gain 7 Block. Draw 1 card.', fx: { block: 7, draw: 1 },
    up: { text: 'Gain 10 Block. Draw 1 card.', fx: { block: 10, draw: 1 } } },
  cinder_gaze: { name: 'Cinder Gaze', cost: 1, type: 'skill', rarity: 'common', target: 'enemy',
    text: 'Apply 2 Vulnerable.', fx: { vuln: 2 },
    up: { text: 'Apply 3 Vulnerable.', fx: { vuln: 3 } } },
  dampen: { name: 'Dampen', cost: 1, type: 'skill', rarity: 'common', target: 'enemy',
    text: 'Apply 2 Weak. Deal 3 damage.', fx: { weak: 2, dmg: 3 },
    up: { text: 'Apply 3 Weak. Deal 5 damage.', fx: { weak: 3, dmg: 5 } } },
  coal_toss: { name: 'Coal Toss', cost: 1, type: 'attack', rarity: 'common', target: 'all',
    text: 'Deal 5 damage to ALL enemies.', fx: { dmg: 5, aoe: true },
    up: { text: 'Deal 8 damage to ALL enemies.', fx: { dmg: 8, aoe: true } } },
  bellows: { name: 'Bellows', cost: 1, type: 'skill', rarity: 'common', target: 'none',
    text: 'Draw 2 cards.', fx: { draw: 2 },
    up: { cost: 0, text: 'Draw 2 cards.', fx: { draw: 2 } } },
  ironwood_stance: { name: 'Ironwood Stance', cost: 2, type: 'skill', rarity: 'uncommon', target: 'none',
    text: 'Gain 14 Block.', fx: { block: 14 },
    up: { text: 'Gain 19 Block.', fx: { block: 19 } } },
  slag_hammer: { name: 'Slag Hammer', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy',
    text: 'Deal 14 damage. Apply 1 Vulnerable.', fx: { dmg: 14, vuln: 1 },
    up: { text: 'Deal 19 damage. Apply 2 Vulnerable.', fx: { dmg: 19, vuln: 2 } } },
  flare_up: { name: 'Flare Up', cost: 1, type: 'power', rarity: 'uncommon', target: 'none',
    text: 'Gain 2 Strength.', fx: { str: 2 },
    up: { text: 'Gain 3 Strength.', fx: { str: 3 } } },
  ashfall: { name: 'Ashfall', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all',
    text: 'Deal 9 damage to ALL. Apply 1 Weak to ALL.', fx: { dmg: 9, aoe: true, weak: 1 },
    up: { text: 'Deal 13 damage to ALL. Apply 1 Weak to ALL.', fx: { dmg: 13, aoe: true, weak: 1 } } },
  second_wind: { name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon', target: 'none',
    text: 'Gain 4 Block for each card in hand. Exhaust.', fx: { blockPerCard: 4, exhaustSelf: true },
    up: { text: 'Gain 6 Block for each card in hand. Exhaust.', fx: { blockPerCard: 6, exhaustSelf: true } } },
  reckless_burn: { name: 'Reckless Burn', cost: 0, type: 'attack', rarity: 'uncommon', target: 'enemy',
    text: 'Deal 11 damage. Lose 3 HP. Exhaust.', fx: { dmg: 11, selfDmg: 3, exhaustSelf: true },
    up: { text: 'Deal 16 damage. Lose 3 HP. Exhaust.', fx: { dmg: 16, selfDmg: 3, exhaustSelf: true } } },
  ember_reserve: { name: 'Ember Reserve', cost: 1, type: 'skill', rarity: 'uncommon', target: 'none',
    text: 'Gain 1 Energy. Draw 2 cards. Exhaust.', fx: { energy: 1, draw: 2, exhaustSelf: true },
    up: { text: 'Gain 2 Energy. Draw 2 cards. Exhaust.', fx: { energy: 2, draw: 2, exhaustSelf: true } } },
  cinder_count: { name: 'Cinder Count', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy',
    text: 'Deal 5 damage, +3 for each Exhausted card.', fx: { dmg: 5, dmgPerExhaust: 3 },
    up: { text: 'Deal 8 damage, +4 for each Exhausted card.', fx: { dmg: 8, dmgPerExhaust: 4 } } },
  pyre_blade: { name: 'Pyre Blade', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy',
    text: 'Deal 8 damage 3 times.', fx: { dmg: 8, hits: 3 },
    up: { text: 'Deal 11 damage 3 times.', fx: { dmg: 11, hits: 3 } } },
  heart_of_coals: { name: 'Heart of Coals', cost: 2, type: 'power', rarity: 'rare', target: 'none',
    text: 'Gain 3 Strength. Heal 4 HP.', fx: { str: 3, heal: 4 },
    up: { cost: 1, text: 'Gain 3 Strength. Heal 4 HP.', fx: { str: 3, heal: 4 } } },
  firestorm: { name: 'Firestorm', cost: 3, type: 'attack', rarity: 'rare', target: 'all',
    text: 'Deal 18 damage to ALL enemies. Exhaust.', fx: { dmg: 18, aoe: true, exhaustSelf: true },
    up: { text: 'Deal 26 damage to ALL enemies. Exhaust.', fx: { dmg: 26, aoe: true, exhaustSelf: true } } },
  ember_ward: { name: 'Ember Ward', cost: 1, type: 'skill', rarity: 'rare', target: 'none',
    text: 'Gain 9 Block. Block is kept next turn.', fx: { block: 9, retainBlock: true },
    up: { text: 'Gain 13 Block. Block is kept next turn.', fx: { block: 13, retainBlock: true } } },
  smoulder: { name: 'Smoulder', cost: 1, type: 'skill', rarity: 'rare', target: 'none',
    text: 'Draw 3 cards. Gain 1 Energy. Exhaust.', fx: { draw: 3, energy: 1, exhaustSelf: true },
    up: { cost: 0, text: 'Draw 3 cards. Gain 1 Energy. Exhaust.', fx: { draw: 3, energy: 1, exhaustSelf: true } } },
  slag_wall: { name: 'Slag Wall', cost: 2, type: 'skill', rarity: 'rare', target: 'none',
    text: 'Gain 12 Block. Apply 2 Weak to ALL.', fx: { block: 12, weak: 2, aoe: true },
    up: { text: 'Gain 16 Block. Apply 3 Weak to ALL.', fx: { block: 16, weak: 3, aoe: true } } },
};

// A card instance in a deck / hand / pile.
export function makeCard(id, upgraded = false) {
  return { id, up: !!upgraded, uid: Math.random().toString(36).slice(2, 9) };
}

// Resolve a card instance to its effective definition (upgrade applied).
export function cardDef(inst) {
  const base = CARDS[inst.id];
  if (!base) throw new Error(`unknown card ${inst.id}`);
  if (!inst.up || !base.up) return { ...base, id: inst.id, upgraded: false };
  return { ...base, ...base.up, id: inst.id, upgraded: true };
}

export function starterDeck() {
  const ids = [
    'spark_strike', 'spark_strike', 'spark_strike', 'spark_strike', 'spark_strike',
    'ash_guard', 'ash_guard', 'ash_guard', 'ash_guard',
    'twin_flames', 'kindle',
  ];
  return ids.map((id) => makeCard(id));
}

// Pool offered as rewards / in the shop, by rarity weight.
export function rewardPool() {
  return Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter');
}

export function rollRewardCards(rng, count = 3, luck = 0) {
  const pool = rewardPool();
  const chosen = [];
  let guard = 0;
  while (chosen.length < count && guard++ < 200) {
    const rarity = rng.weighted([
      ['common', 58], ['uncommon', 32 + luck], ['rare', 10 + luck],
    ]);
    const ofRarity = pool.filter((id) => CARDS[id].rarity === rarity && !chosen.includes(id));
    if (ofRarity.length) chosen.push(rng.pick(ofRarity));
  }
  return chosen;
}

export const RELICS = {
  ember_heart: { name: 'Ember Heart', icon: '♥', text: '+10 Max HP, heal 10.' },
  ash_bell: { name: 'Ash Bell', icon: '♪', text: 'Draw 1 extra card on turn 1.' },
  coal_charm: { name: 'Coal Charm', icon: '◆', text: '+1 Energy on turn 1.' },
  glass_fang: { name: 'Glass Fang', icon: '▲', text: 'Start each fight with 1 Strength.' },
  moth_wing: { name: 'Moth Wing', icon: '✦', text: 'Heal 3 HP after each fight.' },
  kiln_key: { name: 'Kiln Key', icon: '⚿', text: 'Shop prices are 25% lower.' },
};
