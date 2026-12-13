// Canvas drawing for Ember Deck: ember-and-ash palette, all shapes drawn in
// code (no image assets). Functions take the 2d context plus plain state.

import { cardDef } from './cards.js';
import { intentText } from './enemies.js';
import { statusList } from './combat.js';
import { NODE_INFO, nodePos } from './map-gen.js';

export const W = 1280;
export const H = 800;

export const PAL = {
  bgTop: '#1c1210', bgMid: '#2e1a13', bgBot: '#140d0b',
  panel: 'rgba(24,16,13,0.88)', panelEdge: '#6b4630',
  ink: '#f3e4cf', dim: '#c8a98a', faint: '#8f7460',
  ember: '#ff8438', emberHot: '#ffb35c', emberDeep: '#c74e24',
  gold: '#e8b93c', good: '#8fce6e', bad: '#ff6b57', block: '#9fc5e8',
};

const RARITY_EDGE = { starter: '#9a7d63', common: '#c8a98a', uncommon: '#6fb7c9', rare: '#e8b93c' };
const TYPE_BAND = { attack: '#a63d22', skill: '#3d6b7a', power: '#6b4d8f' };

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, r = 14) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = PAL.panel;
  ctx.fill();
  ctx.strokeStyle = PAL.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function text(ctx, str, x, y, size = 16, color = PAL.ink, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = `500 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineH, size, color, 'center', '500'));
  return lines.length;
}

// Backdrop: dusk gradient, far cinder hills, a furnace glow on the horizon,
// drifting embers. `t` is seconds; particles derive from index so the scene
// is stable frame to frame.
export function drawBackdrop(ctx, t, variant = 'field') {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PAL.bgTop);
  g.addColorStop(0.55, PAL.bgMid);
  g.addColorStop(1, PAL.bgBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.72, H * 0.42, 40, W * 0.72, H * 0.42, 560);
  glow.addColorStop(0, 'rgba(255,116,44,0.34)');
  glow.addColorStop(1, 'rgba(255,116,44,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Ash moon.
  ctx.beginPath();
  ctx.arc(1120, 108, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#e9d3ae';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1104, 96, 38, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(28,18,16,0.55)';
  ctx.fill();

  // Layered hills.
  const hills = [
    { base: 520, amp: 46, color: '#3a2118', seed: 1.7 },
    { base: 592, amp: 38, color: '#2b1811', seed: 4.2 },
    { base: 668, amp: 26, color: '#1d110c', seed: 8.9 },
  ];
  for (const hill of hills) {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) {
      const y = hill.base + Math.sin(x * 0.006 + hill.seed) * hill.amp
        + Math.sin(x * 0.017 + hill.seed * 2) * hill.amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = hill.color;
    ctx.fill();
  }

  if (variant === 'field') {
    // Ground line the fighters stand on.
    ctx.fillStyle = 'rgba(255,150,80,0.16)';
    ctx.fillRect(0, 566, W, 3);
  }

  // Rising embers.
  for (let i = 0; i < 46; i++) {
    const speed = 14 + (i % 7) * 5;
    const x = ((i * 173) % W) + Math.sin(t * 0.9 + i * 1.7) * 16;
    const y = H - (((i * 97) + t * speed) % (H + 40));
    const r = 1.4 + (i % 3);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = i % 4 === 0 ? 'rgba(255,179,92,0.85)' : 'rgba(255,120,50,0.5)';
    ctx.fill();
  }

  // Vignette.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

export function drawButton(ctx, b, hover) {
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  if (b.disabled) { g.addColorStop(0, '#4a3a30'); g.addColorStop(1, '#372a23'); }
  else if (hover) { g.addColorStop(0, '#ff9a4d'); g.addColorStop(1, '#d95f26'); }
  else { g.addColorStop(0, '#c75a2c'); g.addColorStop(1, '#9c3f1c'); }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = b.disabled ? '#5c4a3d' : '#ffb35c';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 19,
    b.disabled ? '#9a8574' : '#fff4e2', 'center', '700');
}

export function hpBar(ctx, x, y, w, hp, maxHp, h = 18) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fill();
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, Math.max(h - 4, (w - 4) * frac), h - 4, (h - 4) / 2);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#b23a2a');
    g.addColorStop(1, '#e05a3a');
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(243,228,207,0.5)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  text(ctx, `${hp} / ${maxHp}`, x + w / 2, y + h / 2 + 1, 13, '#fff4e2', 'center', '700');
}

// Small status chips under a fighter.
export function drawStatuses(ctx, fighter, cx, y) {
  const list = statusList(fighter);
  if (!list.length) return;
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  const widths = list.map((s) => ctx.measureText(s.label).width + 18);
  let x = cx - widths.reduce((a, b) => a + b + 6, -6) / 2;
  list.forEach((s, i) => {
    rr(ctx, x, y, widths[i], 22, 11);
    ctx.fillStyle = 'rgba(10,6,5,0.78)';
    ctx.fill();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, s.label, x + widths[i] / 2, y + 12, 13, s.color, 'center', '700');
    x += widths[i] + 6;
  });
}

// Intent bubble above an enemy: icon + number, readable at a glance.
export function drawIntent(ctx, enemy, cx, y) {
  const label = intentText(enemy.intent, enemy);
  if (!label) return;
  const danger = enemy.intent && enemy.intent.kind === 'attack';
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(label).width + 52;
  rr(ctx, cx - w / 2, y, w, 34, 17);
  ctx.fillStyle = danger ? 'rgba(94,22,14,0.94)' : 'rgba(24,20,26,0.92)';
  ctx.fill();
  ctx.strokeStyle = danger ? '#ff8a5c' : '#c8a98a';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawIntentIcon(ctx, enemy.intent.kind, cx - w / 2 + 20, y + 17, danger ? '#ffb35c' : '#e9d3ae');
  text(ctx, label, cx + 12, y + 18, 17, '#fff4e2', 'center', '800');
}

function drawIntentIcon(ctx, kind, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  if (kind === 'attack') { // crossed blade
    ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(7, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(8, -9); ctx.lineTo(8, -3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9, 3); ctx.lineTo(-3, 9); ctx.stroke();
  } else if (kind === 'block') { // shield
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(8, -6); ctx.lineTo(8, 2);
    ctx.quadraticCurveTo(8, 8, 0, 10);
    ctx.quadraticCurveTo(-8, 8, -8, 2);
    ctx.lineTo(-8, -6); ctx.closePath(); ctx.fill();
  } else if (kind === 'buff') { // up chevron
    ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(0, -6); ctx.lineTo(8, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, 10); ctx.lineTo(0, 0); ctx.lineTo(8, 10); ctx.stroke();
  } else if (kind === 'hex') { // sparkle curse
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(2.5, -2.5); ctx.lineTo(10, 0); ctx.lineTo(2.5, 2.5);
    ctx.lineTo(0, 10); ctx.lineTo(-2.5, 2.5); ctx.lineTo(-10, 0); ctx.lineTo(-2.5, -2.5);
    ctx.closePath(); ctx.fill();
  } else { // charge: exclamation
    text(ctx, '!', 0, 1, 22, color, 'center', '900');
  }
  ctx.restore();
}

// ---- Card face -----------------------------------------------------------
export const CARD_W = 158;
export const CARD_H = 222;

export function drawCard(ctx, inst, x, y, opts = {}) {
  const def = cardDef(inst);
  const w = opts.w || CARD_W;
  const h = opts.h || CARD_H;
  const s = w / CARD_W;
  ctx.save();
  ctx.translate(x, y);
  if (opts.rot) ctx.rotate(opts.rot);
  if (opts.lift) ctx.translate(0, -opts.lift);
  ctx.scale(s, s);

  // Shadow + body.
  rr(ctx, 4, 8, CARD_W, CARD_H, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  const body = ctx.createLinearGradient(0, 0, 0, CARD_H);
  body.addColorStop(0, '#3d2a20');
  body.addColorStop(1, '#241612');
  rr(ctx, 0, 0, CARD_W, CARD_H, 14);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = opts.selected ? '#ffd98a' : RARITY_EDGE[def.rarity];
  ctx.lineWidth = opts.selected ? 4 : 2.6;
  ctx.stroke();
  if (opts.dim) { rr(ctx, 0, 0, CARD_W, CARD_H, 14); ctx.fillStyle = 'rgba(8,5,4,0.55)'; ctx.fill(); }

  // Type band + name.
  rr(ctx, 8, 8, CARD_W - 16, 34, 9);
  ctx.fillStyle = TYPE_BAND[def.type];
  ctx.fill();
  const shownName = def.name + (def.upgraded ? '+' : '');
  const nameSize = shownName.length > 14 ? 12.5 : shownName.length > 11 ? 14 : 16;
  text(ctx, shownName, 47, 26, nameSize, '#fff4e2', 'left', '800');

  // Cost orb.
  ctx.beginPath();
  ctx.arc(24, 24, 17, 0, Math.PI * 2);
  const orb = ctx.createRadialGradient(18, 17, 3, 24, 24, 18);
  orb.addColorStop(0, '#ffd98a');
  orb.addColorStop(1, '#d95f26');
  ctx.fillStyle = orb;
  ctx.fill();
  ctx.strokeStyle = '#fff0d0';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(def.cost), 24, 25, 19, '#3a1c0d', 'center', '900');

  // Art window: a little emblem scene per type.
  rr(ctx, 12, 50, CARD_W - 24, 74, 9);
  const art = ctx.createLinearGradient(0, 50, 0, 124);
  art.addColorStop(0, '#4a2c1c');
  art.addColorStop(1, '#1d110c');
  ctx.fillStyle = art;
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,169,138,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawCardEmblem(ctx, def, CARD_W / 2, 87);

  text(ctx, def.type.toUpperCase(), CARD_W / 2, 138, 12, PAL.dim, 'center', '800');
  wrapText(ctx, def.text, CARD_W / 2, 160, CARD_W - 26, 14.5, PAL.ink, 19);
  if (opts.keyHint) {
    rr(ctx, CARD_W - 34, CARD_H - 30, 24, 22, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fill();
    text(ctx, opts.keyHint, CARD_W - 22, CARD_H - 18, 13, PAL.emberHot, 'center', '800');
  }
  ctx.restore();
}

// ---- Fighters ------------------------------------------------------------
// The player: a hooded ember-keeper with a lantern staff.
export function drawPlayer(ctx, x, y, t, opts = {}) {
  const bob = Math.sin(t * 2.1) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  if (opts.flash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 40);
  // Cloak.
  ctx.beginPath();
  ctx.moveTo(-34, 92);
  ctx.quadraticCurveTo(-40, 6, -16, -34);
  ctx.quadraticCurveTo(0, -48, 16, -34);
  ctx.quadraticCurveTo(40, 6, 34, 92);
  ctx.quadraticCurveTo(0, 104, -34, 92);
  const cloak = ctx.createLinearGradient(0, -48, 0, 100);
  cloak.addColorStop(0, '#7a3b26');
  cloak.addColorStop(1, '#3c1e13');
  ctx.fillStyle = cloak;
  ctx.fill();
  ctx.strokeStyle = '#ffb35c';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Hood + face shadow + glowing eyes.
  ctx.beginPath();
  ctx.arc(0, -40, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#5a2c1c';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -36, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#160d0a';
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(-6, -38, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -38, 2.6, 0, Math.PI * 2); ctx.fill();
  // Scarf.
  ctx.fillStyle = '#e07840';
  rr(ctx, -17, -22, 34, 11, 5);
  ctx.fill();
  // Lantern staff.
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(38, 92); ctx.lineTo(46, -58); ctx.stroke();
  const flicker = 0.85 + Math.sin(t * 9) * 0.15;
  const lamp = ctx.createRadialGradient(46, -66, 2, 46, -66, 30 * flicker);
  lamp.addColorStop(0, 'rgba(255,217,138,0.95)');
  lamp.addColorStop(0.4, 'rgba(255,132,56,0.55)');
  lamp.addColorStop(1, 'rgba(255,132,56,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.arc(46, -66, 30 * flicker, 0, Math.PI * 2); ctx.fill();
  rr(ctx, 38, -76, 16, 20, 4);
  ctx.fillStyle = '#ffd98a';
  ctx.fill();
  ctx.strokeStyle = '#6b4630';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  // Ground shadow.
  ctx.beginPath();
  ctx.ellipse(x, y + 102, 52, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fill();
}

// Enemy silhouettes, one drawn shape per roster entry.
export function drawEnemy(ctx, enemy, x, y, t, opts = {}) {
  const scale = enemy.boss ? 1.55 : enemy.elite ? 1.28 : 1;
  const bob = Math.sin(t * 1.8 + x * 0.01) * 4;
  const lunge = (enemy.lunge || 0) * -26;
  ctx.beginPath();
  ctx.ellipse(x, y + 96 * scale, 58 * scale, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fill();
  if (opts.targetable) {
    ctx.beginPath();
    ctx.ellipse(x, y + 96 * scale, 72 * scale, 17, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,217,138,${0.65 + Math.sin(t * 6) * 0.3})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(x + lunge, y + bob);
  ctx.scale(scale, scale);
  if (enemy.flash > 0) ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 34));
  const body = enemy.hue;
  const dark = '#2a1712';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(20,10,8,0.8)';

  if (enemy.shape === 'hound') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 34, 58, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-52, 6, 27, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); // snout
    ctx.moveTo(-74, 12); ctx.lineTo(-96, 24); ctx.lineTo(-70, 32); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const lx of [-38, -14, 26, 48]) { rr(ctx, lx - 7, 56, 14, 38, 6); ctx.fillStyle = dark; ctx.fill(); }
    ctx.beginPath(); // ear + tail flame
    ctx.moveTo(-64, -16); ctx.lineTo(-52, -42); ctx.lineTo(-40, -14); ctx.closePath();
    ctx.fillStyle = '#ffb35c'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(56, 20); ctx.quadraticCurveTo(92, 2, 84, -34); ctx.quadraticCurveTo(66, -8, 50, 4);
    ctx.closePath(); ctx.fillStyle = '#ff8438'; ctx.fill();
    eye(ctx, -58, 2);
  } else if (enemy.shape === 'wisp') {
    const g = ctx.createRadialGradient(0, 6, 6, 0, 16, 62);
    g.addColorStop(0, '#fff0d0'); g.addColorStop(0.45, body); g.addColorStop(1, 'rgba(199,78,36,0.25)');
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.quadraticCurveTo(40, -14, 30, 34);
    ctx.quadraticCurveTo(24, 66, 6, 52);
    ctx.quadraticCurveTo(0, 76, -8, 52);
    ctx.quadraticCurveTo(-26, 66, -30, 30);
    ctx.quadraticCurveTo(-38, -16, 0, -58);
    ctx.fillStyle = g; ctx.fill();
    eye(ctx, -11, 4); eye(ctx, 11, 4);
    ctx.beginPath(); ctx.arc(0, 20, 6, 0, Math.PI); ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.stroke();
  } else if (enemy.shape === 'golem') {
    ctx.fillStyle = body;
    rr(ctx, -46, -34, 92, 104, 18); ctx.fill(); ctx.stroke();
    rr(ctx, -30, -66, 60, 42, 12); ctx.fill(); ctx.stroke();
    rr(ctx, -76, -22, 30, 82, 14); ctx.fillStyle = dark; ctx.fill();
    rr(ctx, 46, -22, 30, 82, 14); ctx.fill();
    rr(ctx, -36, 66, 26, 30, 8); ctx.fill();
    rr(ctx, 12, 66, 26, 30, 8); ctx.fill();
    // Glowing cracks.
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-24, -6); ctx.lineTo(-6, 16); ctx.lineTo(-18, 40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(26, -16); ctx.lineTo(12, 8); ctx.lineTo(28, 34); ctx.stroke();
    eye(ctx, -13, -46); eye(ctx, 13, -46);
  } else if (enemy.shape === 'moth') {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(dir * 52, -6, 48, 30, dir * -0.55, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(233,211,174,0.75)'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(dir * 62, -16, 10, 0, Math.PI * 2);
      ctx.fillStyle = body; ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(0, 26, 24, 58, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#4a3626'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -38, 20, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e9d3ae'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -54); ctx.quadraticCurveTo(-30, -78, -44, -72); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -54); ctx.quadraticCurveTo(30, -78, 44, -72); ctx.stroke();
    eye(ctx, -7, -40); eye(ctx, 7, -40);
  } else if (enemy.shape === 'knight') {
    ctx.fillStyle = '#4c3a34';
    ctx.beginPath();
    ctx.moveTo(-38, 94); ctx.lineTo(-30, -18); ctx.lineTo(30, -18); ctx.lineTo(38, 94);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    rr(ctx, -24, -64, 48, 52, 14); ctx.fillStyle = body; ctx.fill(); ctx.stroke();
    rr(ctx, -18, -44, 36, 8, 4); ctx.fillStyle = '#160d0a'; ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(-8, -40, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -40, 3, 0, Math.PI * 2); ctx.fill();
    // Plume + greatsword + shield.
    ctx.beginPath();
    ctx.moveTo(0, -64); ctx.quadraticCurveTo(34, -92, 20, -52); ctx.quadraticCurveTo(8, -70, 0, -64);
    ctx.fillStyle = '#ff8438'; ctx.fill();
    ctx.strokeStyle = '#d8c9b8'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(48, 60); ctx.lineTo(76, -34); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-62, -16); ctx.lineTo(-30, -24); ctx.lineTo(-30, 34);
    ctx.quadraticCurveTo(-30, 58, -46, 68);
    ctx.quadraticCurveTo(-62, 58, -62, 34); ctx.closePath();
    ctx.fillStyle = '#6b4630'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-46, 16, 8, 0, Math.PI * 2); ctx.fillStyle = '#ffb35c'; ctx.fill();
  } else if (enemy.shape === 'serpent') {
    ctx.strokeStyle = body; ctx.lineWidth = 30; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-56, 82);
    ctx.quadraticCurveTo(44, 88, 30, 40);
    ctx.quadraticCurveTo(18, 0, -22, -6);
    ctx.quadraticCurveTo(-56, -12, -38, -44);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(-34, -50, 24, 0, Math.PI * 2);
    ctx.fillStyle = body; ctx.fill(); ctx.stroke();
    ctx.beginPath(); // crest
    ctx.moveTo(-52, -66); ctx.lineTo(-34, -92); ctx.lineTo(-16, -66); ctx.closePath();
    ctx.fillStyle = '#ffb35c'; ctx.fill();
    eye(ctx, -42, -54);
    ctx.strokeStyle = '#ff6b57'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-56, -42); ctx.lineTo(-74, -36); ctx.stroke();
  } else if (enemy.shape === 'wyrm') {
    ctx.strokeStyle = body; ctx.lineWidth = 38; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-64, 84);
    ctx.quadraticCurveTo(56, 92, 44, 34);
    ctx.quadraticCurveTo(34, -16, -18, -22);
    ctx.quadraticCurveTo(-62, -28, -44, -62);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(-40, -66, 30, 0, Math.PI * 2);
    ctx.fillStyle = body; ctx.fill(); ctx.stroke();
    for (const dir of [-1, 1]) { // horns
      ctx.beginPath();
      ctx.moveTo(-40 + dir * 18, -88);
      ctx.quadraticCurveTo(-40 + dir * 44, -112, -40 + dir * 30, -78);
      ctx.closePath(); ctx.fillStyle = '#e9d3ae'; ctx.fill();
    }
    ctx.beginPath(); // jaw flame
    ctx.moveTo(-66, -52); ctx.quadraticCurveTo(-96, -40, -68, -34);
    ctx.quadraticCurveTo(-58, -44, -66, -52); ctx.fillStyle = '#ffb35c'; ctx.fill();
    eye(ctx, -50, -70);
  } else { // sovereign: crowned furnace monarch
    ctx.beginPath();
    ctx.moveTo(-52, 96); ctx.quadraticCurveTo(-58, -6, -30, -40);
    ctx.lineTo(30, -40); ctx.quadraticCurveTo(58, -6, 52, 96);
    ctx.quadraticCurveTo(0, 110, -52, 96);
    const robe = ctx.createLinearGradient(0, -40, 0, 100);
    robe.addColorStop(0, '#8a3520'); robe.addColorStop(1, '#38160e');
    ctx.fillStyle = robe; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -58, 27, 0, Math.PI * 2);
    ctx.fillStyle = '#e9c9a0'; ctx.fill(); ctx.stroke();
    // Crown of flame spikes.
    ctx.fillStyle = '#e8b93c';
    ctx.beginPath();
    ctx.moveTo(-28, -76);
    for (let i = 0; i < 5; i++) {
      const x = -28 + i * 14;
      ctx.lineTo(x + 7, -104 - (i === 2 ? 12 : 0));
      ctx.lineTo(x + 14, -76);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    eye(ctx, -9, -60); eye(ctx, 9, -60);
    ctx.beginPath(); ctx.arc(0, -44, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.stroke();
    // Furnace heart.
    const pulse = 0.85 + Math.sin(t * 5) * 0.15;
    const heart = ctx.createRadialGradient(0, 18, 2, 0, 18, 26 * pulse);
    heart.addColorStop(0, '#fff0d0'); heart.addColorStop(0.5, '#ff8438'); heart.addColorStop(1, 'rgba(199,78,36,0)');
    ctx.fillStyle = heart;
    ctx.beginPath(); ctx.arc(0, 18, 26 * pulse, 0, Math.PI * 2); ctx.fill();
    // Sceptre.
    ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(58, 88); ctx.lineTo(70, -52); ctx.stroke();
    ctx.beginPath(); ctx.arc(71, -62, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb35c'; ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function eye(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = '#fff0d0';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 2, 0, Math.PI * 2);
  ctx.fillStyle = '#160d0a';
  ctx.fill();
}

// ---- Map -----------------------------------------------------------------
export function drawMap(ctx, rows, panelBox, opts = {}) {
  const { reachable = new Set(), currentId = null, hoverId = null, t = 0 } = opts;
  panel(ctx, panelBox.x - 26, panelBox.y - 34, panelBox.w + 52, panelBox.h + 62, 18);
  text(ctx, 'THE CINDER PATH', panelBox.x + panelBox.w / 2, panelBox.y - 14, 19, PAL.emberHot, 'center', '800');

  // Edges first, under the nodes.
  for (const row of rows) {
    for (const node of row) {
      const a = nodePos(node, panelBox);
      for (const nextId of node.next) {
        const target = rows.flat().find((n) => n.id === nextId);
        if (!target) continue;
        const b = nodePos(target, panelBox);
        const taken = node.visited && target.visited;
        const open = node.id === currentId && reachable.has(nextId);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2, b.x, b.y);
        ctx.strokeStyle = taken ? '#ffb35c' : open ? 'rgba(255,217,138,0.9)' : 'rgba(200,169,138,0.32)';
        ctx.lineWidth = taken || open ? 4 : 2.4;
        if (!taken && !open) ctx.setLineDash([5, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  for (const row of rows) {
    for (const node of row) {
      const { x, y } = nodePos(node, panelBox);
      const info = NODE_INFO[node.type];
      const isBoss = node.type === 'boss';
      const r = isBoss ? 34 : 24;
      const canPick = reachable.has(node.id);
      const pulse = canPick ? Math.sin(t * 4.5) * 3 : 0;
      if (canPick || node.id === currentId) {
        ctx.beginPath();
        ctx.arc(x, y, r + 9 + pulse, 0, Math.PI * 2);
        ctx.strokeStyle = node.id === currentId ? '#fff0d0' : 'rgba(255,217,138,0.85)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      const g = ctx.createRadialGradient(x - 8, y - 10, 4, x, y, r + 4);
      g.addColorStop(0, node.visited ? '#5a4030' : '#43302a');
      g.addColorStop(1, '#1d110c');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = hoverId === node.id ? '#ffd98a' : info.color;
      ctx.lineWidth = hoverId === node.id ? 4 : 2.6;
      ctx.stroke();
      text(ctx, node.visited && node.id !== currentId ? '✓' : info.icon, x, y + 1,
        isBoss ? 30 : 22, node.visited ? PAL.dim : info.color, 'center', '800');
      if (isBoss) text(ctx, 'BOSS', x, y + r + 15, 15, '#ff8438', 'center', '900');
      else if (canPick || hoverId === node.id) {
        ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
        const lw = ctx.measureText(info.label).width + 16;
        rr(ctx, x - lw / 2, y + r + 3, lw, 21, 10);
        ctx.fillStyle = 'rgba(10,6,5,0.88)';
        ctx.fill();
        text(ctx, info.label, x, y + r + 14, 14, PAL.ink, 'center', '700');
      }
    }
  }
}

// A face-down pile (draw / discard / exhaust) with its count.
export function drawPile(ctx, x, y, count, label, accent) {
  for (let i = 2; i >= 0; i--) {
    rr(ctx, x + i * 3, y - i * 3, 74, 102, 10);
    ctx.fillStyle = i === 0 ? '#33221a' : '#241612';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Ember sigil on the card back.
  ctx.save();
  ctx.translate(x + 37, y + 40);
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(13, -3, 8, 10);
  ctx.quadraticCurveTo(4, 19, 0, 19);
  ctx.quadraticCurveTo(-4, 19, -8, 10);
  ctx.quadraticCurveTo(-13, -3, 0, -20);
  ctx.fillStyle = '#ff8438';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x + 74, y + 2, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#160d0a';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  text(ctx, String(count), x + 74, y + 3, 17, '#fff4e2', 'center', '900');
  text(ctx, label, x + 37, y + 120, 14, PAL.dim, 'center', '800');
}

function drawCardEmblem(ctx, def, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (def.type === 'attack') {
    // Flame over crossed coals.
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.quadraticCurveTo(20, -6, 13, 14);
    ctx.quadraticCurveTo(7, 28, 0, 28);
    ctx.quadraticCurveTo(-7, 28, -13, 14);
    ctx.quadraticCurveTo(-20, -6, 0, -30);
    const g = ctx.createLinearGradient(0, -30, 0, 28);
    g.addColorStop(0, '#ffd98a'); g.addColorStop(0.55, '#ff8438'); g.addColorStop(1, '#c74e24');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(9, 4, 5, 16);
    ctx.quadraticCurveTo(2, 22, 0, 22);
    ctx.quadraticCurveTo(-2, 22, -5, 16);
    ctx.quadraticCurveTo(-9, 4, 0, -8);
    ctx.fillStyle = '#fff0d0';
    ctx.fill();
  } else if (def.type === 'skill') {
    // Shield with ember core.
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(26, -20); ctx.lineTo(26, 4);
    ctx.quadraticCurveTo(26, 24, 0, 32);
    ctx.quadraticCurveTo(-26, 24, -26, 4);
    ctx.lineTo(-26, -20); ctx.closePath();
    ctx.fillStyle = '#46697a';
    ctx.fill();
    ctx.strokeStyle = '#bcd9e8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb35c';
    ctx.fill();
  } else {
    // Power: rising sun disc with rays.
    ctx.strokeStyle = '#d9b8ff';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 17, Math.sin(a) * 17);
      ctx.lineTo(Math.cos(a) * 27, Math.sin(a) * 27);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#b48ce0';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#fff0d0';
    ctx.fill();
  }
  ctx.restore();
}
