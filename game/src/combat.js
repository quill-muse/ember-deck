// Pure combat arithmetic, kept apart from rendering so it can be unit
// checked headlessly. A "fighter" is anything with hp/maxHp/block/str/weak/
// vuln — the player and every enemy share that shape.

export function calcDamage(base, attacker, defender) {
  let dmg = base + (attacker ? attacker.str || 0 : 0);
  if (attacker && attacker.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (defender && defender.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

// Deal already-calculated damage through Block. Returns HP actually lost.
export function dealDamage(target, amount) {
  let left = Math.max(0, amount);
  const blocked = Math.min(target.block || 0, left);
  target.block = (target.block || 0) - blocked;
  left -= blocked;
  target.hp = Math.max(0, target.hp - left);
  return left;
}

export function gainBlock(fighter, amount) {
  fighter.block = (fighter.block || 0) + amount;
  return fighter.block;
}

export function heal(fighter, amount) {
  const before = fighter.hp;
  fighter.hp = Math.min(fighter.maxHp, fighter.hp + amount);
  return fighter.hp - before;
}

// Statuses count down at the end of the owner's turn.
export function tickStatuses(fighter) {
  if (fighter.weak > 0) fighter.weak -= 1;
  if (fighter.vuln > 0) fighter.vuln -= 1;
}

export function statusList(fighter) {
  const out = [];
  if (fighter.block > 0) out.push({ label: `🛡 ${fighter.block}`, color: '#9fc5e8' });
  if (fighter.str) out.push({ label: `STR ${fighter.str > 0 ? '+' : ''}${fighter.str}`, color: '#ffb35c' });
  if (fighter.vuln > 0) out.push({ label: `VULN ${fighter.vuln}`, color: '#ff7a6b' });
  if (fighter.weak > 0) out.push({ label: `WEAK ${fighter.weak}`, color: '#b8a6d9' });
  return out;
}

// Resolve a card's fx bag against the combat context. The context supplies
// the piles and callbacks (floaters, sounds) so this stays testable:
// ctx = { player, enemies, target, hand, exhausted, energy:{v}, draw(n),
//         onHit(fighter, amount, kind) }
export function resolveCardFx(def, ctx) {
  const fx = def.fx || {};
  const hits = fx.hits || 1;
  const targets = fx.aoe
    ? ctx.enemies.filter((e) => e.hp > 0)
    : (ctx.target ? [ctx.target] : []);

  if (fx.dmg || fx.dmgPerExhaust) {
    let base = fx.dmg || 0;
    if (fx.dmgPerExhaust) base += fx.dmgPerExhaust * ctx.exhausted.length;
    for (const t of targets) {
      for (let h = 0; h < hits; h++) {
        if (t.hp <= 0) break;
        const amount = calcDamage(base, ctx.player, t);
        const lost = dealDamage(t, amount);
        t.flash = 1;
        ctx.onHit(t, lost, amount > lost ? 'blocked' : 'damage');
      }
    }
  }
  if (fx.vuln) for (const t of targets) { t.vuln += fx.vuln; ctx.onHit(t, fx.vuln, 'vuln'); }
  if (fx.weak) {
    const weakTargets = fx.aoe || !ctx.target ? ctx.enemies.filter((e) => e.hp > 0) : targets;
    for (const t of weakTargets) { t.weak += fx.weak; ctx.onHit(t, fx.weak, 'weak'); }
  }
  if (fx.block) { gainBlock(ctx.player, fx.block); ctx.onHit(ctx.player, fx.block, 'block'); }
  if (fx.blockPerCard) {
    const amount = fx.blockPerCard * Math.max(0, ctx.hand.length);
    gainBlock(ctx.player, amount);
    ctx.onHit(ctx.player, amount, 'block');
  }
  if (fx.retainBlock) ctx.player.retainBlock = true;
  if (fx.str) { ctx.player.str += fx.str; ctx.onHit(ctx.player, fx.str, 'str'); }
  if (fx.heal) { const got = heal(ctx.player, fx.heal); ctx.onHit(ctx.player, got, 'heal'); }
  if (fx.energy) ctx.energy.v += fx.energy;
  if (fx.draw) ctx.draw(fx.draw);
  if (fx.selfDmg) {
    ctx.player.hp = Math.max(0, ctx.player.hp - fx.selfDmg);
    ctx.onHit(ctx.player, fx.selfDmg, 'damage');
  }
  return fx;
}

// One enemy intent performed against the player. Returns a log line.
export function performIntent(enemy, player, onHit) {
  const intent = enemy.pattern[enemy.step % enemy.pattern.length];
  enemy.step += 1;
  enemy.lunge = 1;
  switch (intent.kind) {
    case 'attack': {
      const hits = intent.hits || 1;
      let total = 0;
      for (let h = 0; h < hits; h++) {
        const amount = calcDamage(intent.val, enemy, player);
        total += dealDamage(player, amount);
        onHit(player, amount, 'damage');
      }
      return `${enemy.name} attacks for ${total}.`;
    }
    case 'block':
      gainBlock(enemy, intent.val);
      onHit(enemy, intent.val, 'block');
      return `${enemy.name} gains ${intent.val} Block.`;
    case 'buff':
      enemy.str += intent.val;
      onHit(enemy, intent.val, 'str');
      return `${enemy.name} gains ${intent.val} Strength.`;
    case 'hex':
      if (intent.vuln) { player.vuln += intent.vuln; onHit(player, intent.vuln, 'vuln'); }
      if (intent.weak) { player.weak += intent.weak; onHit(player, intent.weak, 'weak'); }
      return `${enemy.name} hexes you.`;
    case 'charge':
      onHit(enemy, 0, 'charge');
      return `${enemy.name} is charging a heavy blow…`;
    default:
      return `${enemy.name} waits.`;
  }
}
