// Ember Deck — a roguelike deckbuilder. Climb the Cinder Path: pick a route
// on the branching map, fight turn-based card battles against telegraphed
// enemy intents, grow your deck from rewards, rest, shop, and face the
// Pyre Sovereign at the top. Mouse + keyboard (1-5 play, E end turn, M map).

import { makeRng } from './rng.js';
import { CARDS, RELICS, cardDef, makeCard, starterDeck, rollRewardCards } from './cards.js';
import { encounterFor, currentIntent, spawnEnemy } from './enemies.js';
import { generateMap, nodeById, nodePos, NODE_INFO } from './map-gen.js';
import { resolveCardFx, performIntent, heal } from './combat.js';
import { sfx } from './audio.js';
import {
  W, H, PAL, rr, panel, text, wrapText, drawBackdrop, drawButton, hpBar,
  drawStatuses, drawIntent, drawCard, CARD_W, CARD_H, drawPlayer, drawEnemy,
  drawMap, drawPile,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const MAP_PANEL = { x: 330, y: 132, w: 620, h: 588 };

const G = {
  screen: 'title', // title | map | combat | reward | rest | shop | event | end
  run: null,
  combat: null,
  reward: null,
  shop: null,
  event: null,
  pickMode: null, // 'upgrade' | 'remove' | null (card grid overlay)
  deckOpen: false,
  mapPeek: false,
  won: false,
  message: '',
  messageUntil: 0,
  floaters: [],
  flyers: [],
  hover: { x: -99, y: -99 },
  buttons: [],
  cardRects: [],
  enemyRects: [],
  nodeRects: [],
  choiceRects: [],
  startedAt: performance.now(),
};

function now() { return (performance.now() - G.startedAt) / 1000; }
function say(msg, secs = 3.2) { G.message = msg; G.messageUntil = now() + secs; }
function hasRelic(id) { return G.run && G.run.relics.includes(id); }

function floater(x, y, str, color) {
  G.floaters.push({ x: x + (Math.random() * 36 - 18), y, str, color, born: now() });
}

// ---------------------------------------------------------------- run setup
function newRun(seed) {
  const rng = makeRng(seed);
  G.run = {
    seed, rng,
    hp: 72, maxHp: 72, gold: 60,
    deck: starterDeck(),
    relics: [],
    map: generateMap(rng),
    currentId: null,
    floor: 0,
    stats: { kills: 0, cardsPlayed: 0, goldEarned: 0, fights: 0, turns: 0 },
  };
  G.combat = null;
  G.pickMode = null;
  G.deckOpen = false;
  G.mapPeek = false;
  G.screen = 'map';
  say('Choose your first room on the Cinder Path.');
}

function reachableIds() {
  const run = G.run;
  if (!run.currentId) return new Set(run.map[0].map((n) => n.id));
  const cur = nodeById(run.map, run.currentId);
  return new Set(cur ? cur.next : []);
}

function enterNode(node) {
  const run = G.run;
  node.visited = true;
  run.currentId = node.id;
  run.floor = node.floor;
  sfx.click();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(node);
  } else if (node.type === 'rest') {
    G.screen = 'rest';
    say('A quiet hollow. The embers here are kind.');
  } else if (node.type === 'shop') {
    openShop();
  } else {
    openEvent();
  }
}

function backToMap() {
  G.combat = null;
  G.reward = null;
  G.shop = null;
  G.event = null;
  G.pickMode = null;
  G.mapPeek = false;
  G.screen = 'map';
}

// ------------------------------------------------------------------- combat
function startCombat(node) {
  const run = G.run;
  const enemies = encounterFor(run.rng, node.type, node.floor);
  for (const e of enemies) e.intent = currentIntent(e);
  const player = {
    hp: run.hp, maxHp: run.maxHp, block: 0,
    str: hasRelic('glass_fang') ? 1 : 0, weak: 0, vuln: 0, retainBlock: false,
  };
  G.combat = {
    node, enemies, player,
    drawPile: run.rng.shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhausted: [],
    energy: 3, maxEnergy: 3, turn: 1,
    selected: -1, busy: false, enemyQueue: [], nextEnemyAt: 0,
    log: node.type === 'boss' ? 'The Pyre Sovereign rises from the furnace!'
      : node.type === 'elite' ? 'An elite horror blocks the path!' : 'Ash stirs… fight!',
  };
  if (hasRelic('coal_charm')) G.combat.energy += 1;
  run.stats.fights += 1;
  G.screen = 'combat';
  drawCards(5 + (hasRelic('ash_bell') ? 1 : 0));
}

function drawCards(n) {
  const c = G.combat;
  for (let i = 0; i < n; i++) {
    if (c.drawPile.length === 0) {
      if (c.discard.length === 0) return;
      c.drawPile = G.run.rng.shuffle(c.discard);
      c.discard = [];
      say('Discard pile shuffled back into the deck.');
    }
    if (c.hand.length >= 10) return;
    c.hand.push(c.drawPile.pop());
  }
  sfx.draw();
}

function enemyPos(i, count) {
  if (count === 1) return { x: 880, y: 372 };
  if (count === 2) return { x: 760 + i * 300, y: 372 };
  return { x: 660 + i * 240, y: 372 };
}
const PLAYER_POS = { x: 258, y: 392 };

function hitFx(fighter, amount, kind) {
  const c = G.combat;
  let pos = PLAYER_POS;
  if (fighter !== c.player) {
    const i = c.enemies.indexOf(fighter);
    pos = enemyPos(i, c.enemies.length);
  }
  const labels = {
    damage: [`-${amount}`, '#ff8a5c'], blocked: [`-${amount} (blocked)`, PAL.block],
    block: [`+${amount} Block`, PAL.block], vuln: [`VULN +${amount}`, '#ff7a6b'],
    weak: [`WEAK +${amount}`, '#b8a6d9'], str: [`STR +${amount}`, PAL.emberHot],
    heal: [`+${amount} HP`, PAL.good], charge: ['!', '#ffd98a'],
  };
  const [str, color] = labels[kind] || [`${amount}`, PAL.ink];
  if (amount !== 0 || kind === 'charge') floater(pos.x, pos.y - 108, str, color);
}

function playCard(index, targetEnemy) {
  const c = G.combat;
  if (!c || c.busy) return false;
  const inst = c.hand[index];
  if (!inst) return false;
  const def = cardDef(inst);
  if (def.cost > c.energy) { say(`Not enough Energy for ${def.name}.`); return false; }
  if (def.target === 'enemy' && (!targetEnemy || targetEnemy.hp <= 0)) {
    c.selected = index;
    say(`Choose a target for ${def.name}.`);
    return false;
  }
  c.energy -= def.cost;
  c.hand.splice(index, 1);
  c.selected = -1;
  G.run.stats.cardsPlayed += 1;
  sfx.card();
  const rect = G.cardRects[index];
  if (rect) {
    G.flyers.push({ inst, x: rect.x, y: rect.y, born: now() });
  }
  const energyBox = { v: c.energy };
  resolveCardFx(def, {
    player: c.player, enemies: c.enemies, target: targetEnemy || null,
    hand: c.hand, exhausted: c.exhausted, energy: energyBox,
    draw: drawCards, onHit: hitFx,
  });
  c.energy = energyBox.v;
  if (def.fx && def.fx.exhaustSelf) c.exhausted.push(inst);
  else c.discard.push(inst);
  c.log = `You play ${def.name}.`;
  syncPlayerHp();
  checkCombatEnd();
  return true;
}

function syncPlayerHp() {
  if (G.combat) G.run.hp = G.combat.player.hp;
}

function endTurn() {
  const c = G.combat;
  if (!c || c.busy) return;
  c.busy = true;
  c.selected = -1;
  c.discard.push(...c.hand);
  c.hand = [];
  if (c.player.weak > 0) c.player.weak -= 1;
  if (c.player.vuln > 0) c.player.vuln -= 1;
  G.run.stats.turns += 1;
  c.enemyQueue = c.enemies.filter((e) => e.hp > 0);
  c.nextEnemyAt = now() + 0.45;
  c.log = 'The enemy acts…';
  sfx.click();
}

function stepEnemyTurn() {
  const c = G.combat;
  if (!c || !c.busy || now() < c.nextEnemyAt) return;
  const enemy = c.enemyQueue.shift();
  if (enemy && enemy.hp > 0) {
    enemy.block = 0;
    const before = c.player.hp;
    c.log = performIntent(enemy, c.player, hitFx);
    if (c.player.hp < before) sfx.hurt(); else sfx.hit();
    syncPlayerHp();
    c.nextEnemyAt = now() + 0.62;
    if (c.player.hp <= 0) { loseRun(); return; }
    return;
  }
  if (c.enemyQueue.length) return;
  // Fresh player turn.
  c.busy = false;
  c.turn += 1;
  if (!c.player.retainBlock) c.player.block = 0;
  c.player.retainBlock = false;
  c.energy = c.maxEnergy;
  for (const e of c.enemies) {
    if (e.weak > 0) e.weak -= 1;
    if (e.vuln > 0) e.vuln -= 1;
    e.intent = currentIntent(e);
  }
  drawCards(5);
  c.log = `Turn ${c.turn}. Your move.`;
}

function checkCombatEnd() {
  const c = G.combat;
  if (!c) return;
  if (c.player.hp <= 0) { loseRun(); return; }
  if (c.enemies.every((e) => e.hp <= 0)) {
    G.run.stats.kills += c.enemies.length;
    if (c.node.type === 'boss') { winRun(); return; }
    openReward(c.node);
  }
}

function winRun() {
  syncPlayerHp();
  G.won = true;
  G.screen = 'end';
  sfx.win();
}

function loseRun() {
  syncPlayerHp();
  G.won = false;
  G.screen = 'end';
  sfx.death();
  sfx.lose();
}

function gainRelic(id) {
  if (!id || G.run.relics.includes(id)) return;
  G.run.relics.push(id);
  if (id === 'ember_heart') {
    G.run.maxHp += 10;
    G.run.hp = Math.min(G.run.maxHp, G.run.hp + 10);
    if (G.combat) { G.combat.player.maxHp = G.run.maxHp; G.combat.player.hp = G.run.hp; }
  }
  say(`Relic gained: ${RELICS[id].name} — ${RELICS[id].text}`, 4);
  sfx.reward();
}

function randomRelic() {
  const pool = Object.keys(RELICS).filter((id) => !G.run.relics.includes(id));
  return pool.length ? G.run.rng.pick(pool) : null;
}

// -------------------------------------------------------------------- input
function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (W / rect.width),
    y: (evt.clientY - rect.top) * (H / rect.height),
  };
}
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

canvas.addEventListener('mousemove', (evt) => { G.hover = canvasPos(evt); });
canvas.addEventListener('click', (evt) => {
  const p = canvasPos(evt);
  handleClick(p);
});

function handleClick(p) {
  // Top-bar deck / mute buttons work on every screen.
  for (const b of G.buttons) {
    if (!b.disabled && inside(p, b)) { b.action(); return; }
  }
  if (G.deckOpen || G.pickMode) {
    for (const r of G.choiceRects) if (inside(p, r)) { r.action(); return; }
    return;
  }
  if (G.screen === 'map' || G.mapPeek) {
    for (const r of G.nodeRects) if (inside(p, r)) { enterNode(r.node); return; }
    if (G.mapPeek) G.mapPeek = false;
    return;
  }
  if (G.screen === 'combat') {
    const c = G.combat;
    for (const r of G.enemyRects) {
      if (inside(p, r) && c.selected >= 0) { playCard(c.selected, r.enemy); return; }
    }
    for (let i = G.cardRects.length - 1; i >= 0; i--) {
      const r = G.cardRects[i];
      if (inside(p, r)) {
        const def = cardDef(c.hand[i]);
        if (def.target === 'enemy') {
          if (c.selected === i) {
            const first = c.enemies.find((e) => e.hp > 0);
            playCard(i, first);
          } else if (def.cost <= c.energy) {
            c.selected = i;
            say(`Choose a target for ${def.name} (click an enemy).`);
            sfx.click();
          } else say(`Not enough Energy for ${def.name}.`);
        } else playCard(i, null);
        return;
      }
    }
    c.selected = -1;
    return;
  }
  for (const r of G.choiceRects) if (inside(p, r)) { r.action(); return; }
}

window.addEventListener('keydown', (evt) => {
  const key = evt.key.toLowerCase();
  if (key === 'm' && G.run && (G.screen === 'combat' || G.screen === 'map')) {
    G.mapPeek = G.screen === 'combat' ? !G.mapPeek : false;
    return;
  }
  if (key === 'd' && G.run) { G.deckOpen = !G.deckOpen; return; }
  if (key === 'escape') { G.deckOpen = false; G.mapPeek = false; G.pickMode = null; return; }
  if (G.screen === 'title' && (key === 'enter' || key === ' ')) {
    newRun((Date.now() % 1000000000) >>> 0);
    return;
  }
  if (G.screen !== 'combat' || !G.combat) return;
  if (key === 'e') { endTurn(); return; }
  const idx = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].indexOf(key);
  if (idx >= 0 && G.combat.hand[idx]) {
    const def = cardDef(G.combat.hand[idx]);
    if (def.target === 'enemy') {
      const weakest = G.combat.enemies.filter((e) => e.hp > 0)
        .sort((a, b) => a.hp - b.hp)[0];
      playCard(idx, weakest);
    } else playCard(idx, null);
  }
});

// ------------------------------------------------------------------ drawing
function drawTopBar() {
  G.buttons = G.buttons.filter((b) => b.topBar);
  if (!G.run) return;
  const run = G.run;
  panel(ctx, 14, 10, W - 28, 46, 12);
  text(ctx, 'EMBER DECK', 34, 34, 19, PAL.emberHot, 'left', '900');
  text(ctx, `♥ HP ${run.hp}/${run.maxHp}`, 210, 34, 18, '#ff9a86', 'left', '800');
  text(ctx, `◉ ${run.gold} gold`, 370, 34, 18, PAL.gold, 'left', '800');
  text(ctx, `Floor ${Math.min(run.floor + 1, 11)} / 11`, 520, 34, 17, PAL.dim, 'left', '700');
  // Relic icons with names.
  let rx = 680;
  for (const id of run.relics) {
    text(ctx, `${RELICS[id].icon} ${RELICS[id].name}`, rx, 34, 14.5, PAL.emberHot, 'left', '700');
    rx += ctx.measureText(`${RELICS[id].icon} ${RELICS[id].name}`).width + 22;
    if (rx > 1010) break;
  }
  const deckBtn = { x: 1086, y: 17, w: 104, h: 32, label: `Deck ${run.deck.length}`, size: 15, topBar: true,
    action: () => { G.deckOpen = !G.deckOpen; sfx.click(); } };
  const muteBtn = { x: 1200, y: 17, w: 52, h: 32, label: sfx.muted ? '✕♪' : '♪', size: 16, topBar: true,
    action: () => { sfx.toggleMute(); } };
  G.buttons.push(deckBtn, muteBtn);
  drawButton(ctx, deckBtn, inside(G.hover, deckBtn));
  drawButton(ctx, muteBtn, inside(G.hover, muteBtn));
}

function drawMessage() {
  if (G.message && now() < G.messageUntil) {
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(G.message).width + 44;
    panel(ctx, W / 2 - w / 2, 64, w, 38, 19);
    text(ctx, G.message, W / 2, 84, 17, PAL.ink, 'center', '700');
  }
}

function drawTitle(t) {
  drawBackdrop(ctx, t);
  text(ctx, 'EMBER DECK', W / 2, 196, 92, PAL.emberHot, 'center', '900');
  text(ctx, 'A ROGUELIKE DECKBUILDER', W / 2, 256, 24, PAL.dim, 'center', '800');
  wrapText(ctx,
    'Climb the Cinder Path. Draft a deck card by card, read each enemy\'s intent, '
    + 'spend your Energy wisely — and put out the Pyre Sovereign at the summit.',
    W / 2, 316, 760, 19, PAL.ink, 27);
  // A fan of sample cards.
  const sample = ['pyre_blade', 'ember_ward', 'firestorm'];
  sample.forEach((id, i) => {
    drawCard(ctx, makeCard(id), W / 2 - 240 + i * 168, 380, { rot: (i - 1) * 0.07 });
  });
  const start = { x: W / 2 - 150, y: 648, w: 300, h: 62, label: '▶  START RUN', size: 24,
    action: () => newRun((Date.now() % 1000000000) >>> 0) };
  G.buttons.push(start);
  drawButton(ctx, start, inside(G.hover, start));
  text(ctx, 'Mouse: click cards, enemies, rooms   ·   Keys: 1-5 play card · E end turn · M map · D deck',
    W / 2, 748, 16, PAL.dim, 'center', '600');
}

function drawMapScreen(t) {
  drawBackdrop(ctx, t, 'map');
  const reach = reachableIds();
  drawMap(ctx, G.run.map, MAP_PANEL, {
    reachable: reach, currentId: G.run.currentId, t,
    hoverId: (G.nodeRects.find((r) => inside(G.hover, r)) || {}).node?.id,
  });
  G.nodeRects = [];
  for (const row of G.run.map) {
    for (const node of row) {
      if (!reach.has(node.id)) continue;
      const { x, y } = nodePos(node, MAP_PANEL);
      G.nodeRects.push({ x: x - 30, y: y - 30, w: 60, h: 60, node });
    }
  }
  // Legend.
  panel(ctx, 36, 120, 216, 300, 14);
  text(ctx, 'ROOMS', 144, 148, 17, PAL.emberHot, 'center', '800');
  Object.entries(NODE_INFO).forEach(([key, info], i) => {
    const y = 188 + i * 38;
    ctx.beginPath(); ctx.arc(74, y, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#241612'; ctx.fill();
    ctx.strokeStyle = info.color; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, info.icon, 74, y + 1, 17, info.color, 'center', '800');
    text(ctx, info.label, 104, y, 17, PAL.ink, 'left', '700');
    void key;
  });
  panel(ctx, 1010, 120, 234, 300, 14);
  text(ctx, 'YOUR DECK', 1127, 148, 17, PAL.emberHot, 'center', '800');
  text(ctx, `${G.run.deck.length} cards`, 1127, 186, 20, PAL.ink, 'center', '700');
  text(ctx, `${G.run.deck.filter((c) => c.up).length} upgraded`, 1127, 216, 16, PAL.dim, 'center', '600');
  text(ctx, `${G.run.relics.length} relics`, 1127, 246, 16, PAL.dim, 'center', '600');
  wrapText(ctx, 'Glowing rooms are reachable. The boss waits at the top — rest before it.',
    1127, 292, 196, 15, PAL.dim, 21);
  text(ctx, G.run.currentId ? 'Choose the next room.' : 'Choose your first room.',
    W / 2, 766, 18, PAL.ink, 'center', '700');
}

function drawCombat(t) {
  drawBackdrop(ctx, t);
  const c = G.combat;
  // Combat log line.
  panel(ctx, 330, 112, 620, 36, 18);
  text(ctx, c.log, W / 2, 131, 16.5, PAL.dim, 'center', '600');
  text(ctx, `Turn ${c.turn}`, 92, 131, 17, PAL.emberHot, 'center', '800');

  // Player.
  drawPlayer(ctx, PLAYER_POS.x, PLAYER_POS.y, t);
  text(ctx, 'Ember Keeper', PLAYER_POS.x, PLAYER_POS.y + 128, 17, PAL.ink, 'center', '800');
  hpBar(ctx, PLAYER_POS.x - 82, PLAYER_POS.y + 142, 164, c.player.hp, c.player.maxHp, 20);
  drawStatuses(ctx, c.player, PLAYER_POS.x, PLAYER_POS.y + 168);

  // Enemies with intents.
  G.enemyRects = [];
  c.enemies.forEach((enemy, i) => {
    const pos = enemyPos(i, c.enemies.length);
    if (enemy.hp <= 0) {
      text(ctx, '✕ slain', pos.x, pos.y + 30, 20, PAL.faint, 'center', '800');
      return;
    }
    drawIntent(ctx, enemy, pos.x, pos.y - 178);
    drawEnemy(ctx, enemy, pos.x, pos.y, t, { targetable: c.selected >= 0 });
    text(ctx, enemy.name, pos.x, pos.y + 128, 17, PAL.ink, 'center', '800');
    hpBar(ctx, pos.x - 82, pos.y + 142, 164, enemy.hp, enemy.maxHp, 20);
    drawStatuses(ctx, enemy, pos.x, pos.y + 168);
    G.enemyRects.push({ x: pos.x - 86, y: pos.y - 110, w: 172, h: 230, enemy });
  });

  // Piles + energy.
  drawPile(ctx, 26, 622, c.drawPile.length, 'DRAW', PAL.emberHot);
  drawPile(ctx, 1176, 622, c.discard.length, 'DISCARD', PAL.dim);
  if (c.exhausted.length) {
    text(ctx, `Exhausted: ${c.exhausted.length}`, 1186, 602, 13.5, '#b8a6d9', 'center', '700');
  }
  const ex = 168;
  const ey = 688;
  ctx.beginPath(); ctx.arc(ex, ey, 42, 0, Math.PI * 2);
  const orb = ctx.createRadialGradient(ex - 12, ey - 14, 6, ex, ey, 44);
  orb.addColorStop(0, '#ffd98a'); orb.addColorStop(0.6, '#ff8438'); orb.addColorStop(1, '#a63d22');
  ctx.fillStyle = orb; ctx.fill();
  ctx.strokeStyle = '#fff0d0'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, `${c.energy}/${c.maxEnergy}`, ex, ey - 6, 27, '#3a1c0d', 'center', '900');
  text(ctx, 'ENERGY', ex, ey + 20, 12.5, '#5a2c14', 'center', '900');

  // Hand of cards, fanned.
  G.cardRects = [];
  const n = c.hand.length;
  const spacing = n <= 5 ? CARD_W + 14 : Math.min(CARD_W + 14, 760 / Math.max(1, n - 1));
  const totalW = n ? CARD_W + spacing * (n - 1) : 0;
  const startX = W / 2 - totalW / 2 + 30;
  c.hand.forEach((inst, i) => {
    const x = startX + i * spacing;
    const y = 566 + Math.abs(i - (n - 1) / 2) * 7;
    const rect = { x, y: y - 26, w: CARD_W, h: CARD_H };
    const hovered = inside(G.hover, rect);
    const def = cardDef(inst);
    drawCard(ctx, inst, x, y, {
      rot: (i - (n - 1) / 2) * 0.028,
      lift: hovered || c.selected === i ? 30 : 0,
      selected: c.selected === i,
      dim: def.cost > c.energy,
      keyHint: String(i + 1),
    });
    G.cardRects.push(rect);
  });
  if (n === 0 && !c.busy) text(ctx, 'No cards in hand — end your turn.', W / 2 + 30, 660, 18, PAL.dim, 'center', '700');

  const endBtn = { x: 1082, y: 424, w: 176, h: 58,
    label: c.busy ? 'ENEMY TURN…' : 'END TURN  (E)', size: 18, disabled: c.busy,
    action: endTurn };
  G.buttons.push(endBtn);
  drawButton(ctx, endBtn, inside(G.hover, endBtn));
}

// ------------------------------------------------------- reward / rest / shop
function openReward(node) {
  const run = G.run;
  syncPlayerHp();
  const gold = node.type === 'elite' ? run.rng.int(38, 55) : run.rng.int(14, 26);
  run.gold += gold;
  run.stats.goldEarned += gold;
  if (hasRelic('moth_wing')) {
    run.hp = Math.min(run.maxHp, run.hp + 3);
  }
  G.reward = {
    gold,
    cards: rollRewardCards(run.rng, 3, node.type === 'elite' ? 14 : 0),
    relic: node.type === 'elite' ? randomRelic() : null,
    elite: node.type === 'elite',
  };
  G.combat = null;
  G.screen = 'reward';
  sfx.gold();
  sfx.reward();
}

function drawReward(t) {
  drawBackdrop(ctx, t, 'map');
  const r = G.reward;
  text(ctx, r.elite ? 'ELITE SLAIN!' : 'VICTORY!', W / 2, 150, 52, PAL.emberHot, 'center', '900');
  text(ctx, `You found ◉ ${r.gold} gold. Choose a card to add to your deck (${G.run.deck.length} cards).`,
    W / 2, 202, 19, PAL.ink, 'center', '600');
  if (r.relic) {
    panel(ctx, W / 2 - 300, 228, 600, 46, 12);
    text(ctx, `Relic: ${RELICS[r.relic].icon} ${RELICS[r.relic].name} — ${RELICS[r.relic].text}`,
      W / 2, 252, 17, PAL.gold, 'center', '700');
  }
  G.choiceRects = [];
  r.cards.forEach((id, i) => {
    const x = W / 2 - 290 + i * 214;
    const y = 306;
    const rect = { x, y, w: CARD_W + 30, h: CARD_H + 36 };
    const hovered = inside(G.hover, rect);
    drawCard(ctx, makeCard(id), x + 15, y + (hovered ? -12 : 6), { w: CARD_W + 30 });
    G.choiceRects.push({ ...rect, action: () => {
      G.run.deck.push(makeCard(id));
      if (r.relic) gainRelic(r.relic);
      say(`${CARDS[id].name} added to your deck.`);
      sfx.card();
      backToMap();
    } });
  });
  const skip = { x: W / 2 - 130, y: 606, w: 260, h: 54, label: 'Skip card', size: 18,
    action: () => { if (r.relic) gainRelic(r.relic); backToMap(); } };
  G.buttons.push(skip);
  drawButton(ctx, skip, inside(G.hover, skip));
  text(ctx, 'Deck-building tip: a lean deck draws its best cards more often.',
    W / 2, 712, 15.5, PAL.dim, 'center', '600');
}

function drawRest(t) {
  drawBackdrop(ctx, t, 'map');
  drawPlayer(ctx, W / 2, 300, t);
  text(ctx, 'REST SITE', W / 2, 140, 48, PAL.good, 'center', '900');
  const healAmount = Math.floor(G.run.maxHp * 0.3);
  text(ctx, `HP ${G.run.hp}/${G.run.maxHp} · Deck ${G.run.deck.length} cards`,
    W / 2, 188, 18, PAL.dim, 'center', '700');
  const healBtn = { x: W / 2 - 330, y: 500, w: 310, h: 76,
    label: `☾ Rest — heal ${healAmount} HP`, size: 19,
    action: () => {
      const got = heal(G.run, healAmount);
      say(`You rest and recover ${got} HP.`);
      sfx.heal();
      backToMap();
    } };
  const upBtn = { x: W / 2 + 20, y: 500, w: 310, h: 76,
    label: '▲ Smith — upgrade a card', size: 19,
    disabled: !G.run.deck.some((c) => !c.up),
    action: () => { G.pickMode = 'upgrade'; } };
  G.buttons.push(healBtn, upBtn);
  drawButton(ctx, healBtn, inside(G.hover, healBtn));
  drawButton(ctx, upBtn, inside(G.hover, upBtn));
  text(ctx, 'Choose one, then continue up the path.', W / 2, 628, 16, PAL.dim, 'center', '600');
}

function openShop() {
  const run = G.run;
  const discount = hasRelic('kiln_key') ? 0.75 : 1;
  const price = (base) => Math.round(base * discount);
  G.shop = {
    cards: rollRewardCards(run.rng, 3, 6).map((id) => ({
      id, sold: false,
      price: price({ common: 45, uncommon: 70, rare: 115 }[CARDS[id].rarity] || 60),
    })),
    relic: randomRelic(),
    relicPrice: price(140),
    relicSold: false,
    removePrice: price(75),
    removed: false,
  };
  G.screen = 'shop';
  say('A soot-stained merchant nods at you.');
}

function drawShop(t) {
  drawBackdrop(ctx, t, 'map');
  const shop = G.shop;
  text(ctx, 'ASH MARKET', W / 2, 132, 46, PAL.gold, 'center', '900');
  text(ctx, `You have ◉ ${G.run.gold} gold · Deck ${G.run.deck.length} cards`,
    W / 2, 178, 18, PAL.ink, 'center', '700');
  G.choiceRects = [];
  shop.cards.forEach((item, i) => {
    const x = 190 + i * 240;
    const y = 216;
    drawCard(ctx, makeCard(item.id), x, y, { dim: item.sold || G.run.gold < item.price });
    if (item.sold) text(ctx, 'SOLD', x + CARD_W / 2, y + CARD_H / 2, 30, PAL.bad, 'center', '900');
    const btn = { x: x + 9, y: y + CARD_H + 14, w: 140, h: 42,
      label: item.sold ? '—' : `Buy ◉ ${item.price}`, size: 16,
      disabled: item.sold || G.run.gold < item.price,
      action: () => {
        G.run.gold -= item.price;
        item.sold = true;
        G.run.deck.push(makeCard(item.id));
        say(`${CARDS[item.id].name} added to your deck.`);
        sfx.gold();
      } };
    G.buttons.push(btn);
    drawButton(ctx, btn, inside(G.hover, btn));
  });
  // Relic + removal services on the right.
  panel(ctx, 940, 216, 300, 222, 14);
  text(ctx, 'RELIC', 1090, 246, 16, PAL.emberHot, 'center', '800');
  if (shop.relic && !shop.relicSold) {
    text(ctx, `${RELICS[shop.relic].icon} ${RELICS[shop.relic].name}`, 1090, 284, 20, PAL.gold, 'center', '800');
    wrapText(ctx, RELICS[shop.relic].text, 1090, 318, 260, 15.5, PAL.ink, 21);
    const btn = { x: 1000, y: 368, w: 180, h: 44, label: `Buy ◉ ${shop.relicPrice}`, size: 16,
      disabled: G.run.gold < shop.relicPrice,
      action: () => {
        G.run.gold -= shop.relicPrice;
        shop.relicSold = true;
        gainRelic(shop.relic);
        sfx.gold();
      } };
    G.buttons.push(btn);
    drawButton(ctx, btn, inside(G.hover, btn));
  } else {
    text(ctx, shop.relicSold ? 'Sold. Wear it well.' : 'Nothing left.', 1090, 310, 16, PAL.dim, 'center', '600');
  }
  const removeBtn = { x: 940, y: 470, w: 300, h: 54,
    label: shop.removed ? 'Card removed ✓' : `Remove a card ◉ ${shop.removePrice}`, size: 17,
    disabled: shop.removed || G.run.gold < shop.removePrice || G.run.deck.length <= 5,
    action: () => { G.pickMode = 'remove'; } };
  const leaveBtn = { x: W / 2 - 130, y: 620, w: 260, h: 56, label: 'Leave shop', size: 19,
    action: backToMap };
  G.buttons.push(removeBtn, leaveBtn);
  drawButton(ctx, removeBtn, inside(G.hover, removeBtn));
  drawButton(ctx, leaveBtn, inside(G.hover, leaveBtn));
}

// -------------------------------------------------------------------- events
const EVENTS = [
  {
    title: 'The Cold Forge',
    body: 'A forge gone cold, one coal still glowing. Feed it your warmth, or pocket the coal?',
    choices: [
      { label: 'Warm the forge (lose 6 HP, upgrade a random card)', apply(run) {
        run.hp = Math.max(1, run.hp - 6);
        const up = run.deck.filter((c) => !c.up);
        if (up.length) { const c = run.rng.pick(up); c.up = true; return `${CARDS[c.id].name} was upgraded in the forge.`; }
        return 'The forge sighs and goes dark.';
      } },
      { label: 'Pocket the coal (gain 45 gold)', apply(run) {
        run.gold += 45; run.stats.goldEarned += 45;
        return 'The coal is worth good coin to the right buyer.';
      } },
    ],
  },
  {
    title: 'Moth Shrine',
    body: 'Pale moths circle a shrine of ash. An offering bowl waits, empty.',
    choices: [
      { label: 'Offer 40 gold (gain a relic)', can: (run) => run.gold >= 40, apply(run) {
        run.gold -= 40;
        const id = randomRelic();
        if (id) { gainRelic(id); return `The moths leave you the ${RELICS[id].name}.`; }
        return 'The moths take the gold and give only silence.';
      } },
      { label: 'Rest among the moths (heal 14 HP)', apply(run) {
        const got = heal(run, 14);
        return `You wake refreshed (+${got} HP).`;
      } },
    ],
  },
  {
    title: 'Buried Cache',
    body: 'A strongbox half-buried in slag. The lid is fused shut, but not quite.',
    choices: [
      { label: 'Force it open (lose 8 HP, gain a rare card)', apply(run) {
        run.hp = Math.max(1, run.hp - 8);
        const rares = Object.keys(CARDS).filter((id) => CARDS[id].rarity === 'rare');
        const id = run.rng.pick(rares);
        run.deck.push(makeCard(id));
        return `Inside: ${CARDS[id].name}, added to your deck.`;
      } },
      { label: 'Leave it be (gain 20 gold from scrap nearby)', apply(run) {
        run.gold += 20; run.stats.goldEarned += 20;
        return 'You sell the scrap and move on.';
      } },
    ],
  },
];

function openEvent() {
  G.event = { def: G.run.rng.pick(EVENTS), result: null };
  G.screen = 'event';
}

function drawEvent(t) {
  drawBackdrop(ctx, t, 'map');
  const ev = G.event;
  panel(ctx, W / 2 - 420, 170, 840, 420, 18);
  text(ctx, '?', W / 2, 228, 54, '#9b7ede', 'center', '900');
  text(ctx, ev.def.title, W / 2, 288, 36, PAL.ink, 'center', '800');
  wrapText(ctx, ev.def.body, W / 2, 340, 720, 18, PAL.dim, 26);
  G.choiceRects = [];
  if (ev.result) {
    wrapText(ctx, ev.result, W / 2, 430, 720, 18, PAL.emberHot, 26);
    const btn = { x: W / 2 - 130, y: 492, w: 260, h: 54, label: 'Continue', size: 19, action: backToMap };
    G.buttons.push(btn);
    drawButton(ctx, btn, inside(G.hover, btn));
    return;
  }
  ev.def.choices.forEach((choice, i) => {
    const btn = { x: W / 2 - 360, y: 402 + i * 78, w: 720, h: 62, label: choice.label, size: 17.5,
      disabled: choice.can ? !choice.can(G.run) : false,
      action: () => {
        ev.result = choice.apply(G.run);
        sfx.reward();
      } };
    G.buttons.push(btn);
    drawButton(ctx, btn, inside(G.hover, btn));
  });
}

// ------------------------------------------------------------- deck overlays
function drawCardGrid(title, subtitle, filter, onPick) {
  ctx.fillStyle = 'rgba(8,5,4,0.86)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, title, W / 2, 92, 34, PAL.emberHot, 'center', '900');
  text(ctx, subtitle, W / 2, 128, 16.5, PAL.dim, 'center', '600');
  G.choiceRects = [];
  const cards = G.run.deck.map((inst, idx) => ({ inst, idx })).filter(({ inst }) => filter(inst));
  const perRow = 7;
  const cw = 128;
  const ch = 180;
  cards.slice(0, perRow * 3).forEach(({ inst, idx }, i) => {
    const x = W / 2 - (perRow * (cw + 12)) / 2 + (i % perRow) * (cw + 12);
    const y = 156 + Math.floor(i / perRow) * (ch + 14);
    drawCard(ctx, inst, x, y, { w: cw });
    if (onPick) G.choiceRects.push({ x, y, w: cw, h: ch, action: () => onPick(inst, idx) });
  });
  if (cards.length > perRow * 3) {
    text(ctx, `…and ${cards.length - perRow * 3} more`, W / 2, 748, 15, PAL.dim, 'center', '600');
  }
}

function drawOverlays() {
  if (G.pickMode === 'upgrade') {
    drawCardGrid('UPGRADE A CARD', 'Click a card to smith it into its stronger form. (Esc to cancel)',
      (inst) => !inst.up,
      (inst) => {
        inst.up = true;
        say(`${CARDS[inst.id].name} upgraded!`);
        sfx.reward();
        G.pickMode = null;
        backToMap();
      });
  } else if (G.pickMode === 'remove') {
    drawCardGrid('REMOVE A CARD', `Click a card to burn it from your deck. Cost ◉ ${G.shop.removePrice}. (Esc to cancel)`,
      () => true,
      (inst, idx) => {
        G.run.gold -= G.shop.removePrice;
        G.shop.removed = true;
        G.run.deck.splice(idx, 1);
        say(`${CARDS[inst.id].name} removed from your deck.`);
        sfx.hit();
        G.pickMode = null;
      });
  } else if (G.deckOpen && G.run) {
    drawCardGrid(`YOUR DECK — ${G.run.deck.length} CARDS`,
      'Press D or Esc to close.  + means upgraded.', () => true, null);
  } else if (G.mapPeek && G.run) {
    ctx.fillStyle = 'rgba(8,5,4,0.82)';
    ctx.fillRect(0, 0, W, H);
    drawMap(ctx, G.run.map, MAP_PANEL, {
      reachable: new Set(), currentId: G.run.currentId, t: now(),
    });
    G.nodeRects = [];
    text(ctx, 'Press M to return to the fight.', W / 2, 766, 16, PAL.dim, 'center', '600');
  }
}

function drawEnd(t) {
  drawBackdrop(ctx, t, 'map');
  const run = G.run;
  text(ctx, G.won ? 'THE FURNACE GOES QUIET' : 'YOUR EMBER FADES', W / 2, 180, 54,
    G.won ? PAL.gold : PAL.bad, 'center', '900');
  text(ctx, G.won
    ? 'The Pyre Sovereign is ash. The Cinder Path is yours.'
    : `You fell on floor ${Math.min(run.floor + 1, 11)} of 11. The ash keeps what it catches.`,
  W / 2, 236, 19, PAL.ink, 'center', '600');
  panel(ctx, W / 2 - 280, 286, 560, 300, 16);
  const rows = [
    ['Final HP', `${run.hp} / ${run.maxHp}`],
    ['Deck size', `${run.deck.length} cards (${run.deck.filter((c) => c.up).length} upgraded)`],
    ['Relics', run.relics.length ? run.relics.map((id) => RELICS[id].name).join(', ') : 'none'],
    ['Fights won', String(run.stats.fights)],
    ['Enemies slain', String(run.stats.kills)],
    ['Cards played', String(run.stats.cardsPlayed)],
    ['Gold earned', `◉ ${run.stats.goldEarned}`],
    ['Run seed', String(run.seed)],
  ];
  rows.forEach(([k, v], i) => {
    const y = 326 + i * 34;
    text(ctx, k, W / 2 - 240, y, 17, PAL.dim, 'left', '700');
    text(ctx, v, W / 2 + 240, y, 17, PAL.ink, 'right', '700');
  });
  const again = { x: W / 2 - 150, y: 630, w: 300, h: 60, label: '▶  NEW RUN', size: 22,
    action: () => newRun((Date.now() % 1000000000) >>> 0) };
  G.buttons.push(again);
  drawButton(ctx, again, inside(G.hover, again));
}

// ------------------------------------------------------------------ floaters
function drawFloatersAndFlyers() {
  const t = now();
  G.floaters = G.floaters.filter((f) => t - f.born < 1.15);
  for (const f of G.floaters) {
    const age = t - f.born;
    ctx.globalAlpha = Math.max(0, 1 - age / 1.15);
    text(ctx, f.str, f.x, f.y - age * 52, 24, f.color, 'center', '900');
  }
  ctx.globalAlpha = 1;
  G.flyers = G.flyers.filter((f) => t - f.born < 0.38);
  for (const f of G.flyers) {
    const age = (t - f.born) / 0.38;
    const x = f.x + (W / 2 - f.x) * age;
    const y = f.y - 190 * age;
    ctx.globalAlpha = 1 - age * 0.7;
    drawCard(ctx, f.inst, x, y, { w: CARD_W * (1 - age * 0.35) });
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------- screenshot scenes
// ?shot=map|combat|reward builds a deterministic mid-run scene for the
// entry screenshots; normal play never takes this path.
function setupShot(kind) {
  newRun(20261213);
  const run = G.run;
  run.gold = 128;
  run.hp = 58;
  run.deck.push(makeCard('twin_flames'), makeCard('soot_screen'),
    makeCard('slag_hammer', true), makeCard('bellows'), makeCard('cinder_gaze'));
  run.relics = ['ash_bell', 'glass_fang'];
  // Walk a plausible path up the map so the trail reads mid-run.
  let node = run.map[0][1];
  for (let step = 0; step < 4 && node; step++) {
    node.visited = true;
    run.currentId = node.id;
    run.floor = node.floor;
    const nextId = node.next[Math.min(1, node.next.length - 1)];
    node = nodeById(run.map, nextId);
  }
  if (kind === 'map') {
    G.screen = 'map';
    G.message = '';
    return;
  }
  if (kind === 'reward') {
    G.reward = { gold: 24, cards: ['pyre_blade', 'ember_ward', 'ashfall'], relic: null, elite: false };
    G.screen = 'reward';
    G.message = '';
    return;
  }
  // combat: two foes with clear intents, a legible five-card hand.
  const battleNode = run.map[4].find((n) => n.type === 'battle') || run.map[4][0];
  startCombat({ ...battleNode, type: 'battle', floor: 4 });
  const c = G.combat;
  // Force the exact showcase encounter regardless of the seeded roll.
  c.enemies = [spawnEnemy(run.rng, 'ash_hound', 4), spawnEnemy(run.rng, 'cinder_wisp', 4)];
  c.enemies[0].hp = 27; c.enemies[0].maxHp = 34; c.enemies[0].step = 1; // ATK 11
  c.enemies[1].hp = 19; c.enemies[1].maxHp = 25; c.enemies[1].step = 0; // ATK 4x2
  c.enemies[1].vuln = 2;
  for (const e of c.enemies) e.intent = currentIntent(e);
  c.player.hp = 58; c.player.block = 9; c.player.str = 1;
  c.energy = 3; c.maxEnergy = 3; c.turn = 3;
  c.hand = ['slag_hammer', 'twin_flames', 'soot_screen', 'kindle', 'cinder_gaze']
    .map((id) => makeCard(id, id === 'slag_hammer'));
  c.drawPile = Array.from({ length: 7 }, () => makeCard('spark_strike'));
  c.discard = Array.from({ length: 4 }, () => makeCard('ash_guard'));
  c.exhausted = [makeCard('kindle')];
  c.log = 'Turn 3 — the Ash Hound lunges next. Block, or burn it down first?';
  G.message = '';
}
// --------------------------------------------------------------------- loop
function frame() {
  const t = now();
  G.buttons = [];
  G.choiceRects = [];
  if (G.screen !== 'combat') { G.cardRects = []; G.enemyRects = []; }
  if (G.screen !== 'map') G.nodeRects = [];
  stepEnemyTurn();
  // Decay hit flashes / lunges.
  if (G.combat) {
    for (const e of G.combat.enemies) {
      e.flash = Math.max(0, (e.flash || 0) - 0.04);
      e.lunge = Math.max(0, (e.lunge || 0) - 0.05);
    }
  }
  switch (G.screen) {
    case 'title': drawTitle(t); break;
    case 'map': drawMapScreen(t); break;
    case 'combat': drawCombat(t); break;
    case 'reward': drawReward(t); break;
    case 'rest': drawRest(t); break;
    case 'shop': drawShop(t); break;
    case 'event': drawEvent(t); break;
    case 'end': drawEnd(t); break;
    default: drawTitle(t);
  }
  drawFloatersAndFlyers();
  drawOverlays();
  drawTopBar();
  drawMessage();
  requestAnimationFrame(frame);
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot === 'map' || shot === 'combat' || shot === 'reward') setupShot(shot);
requestAnimationFrame(frame);

