// Branching run map: floors of rooms stacked bottom (start) to top (boss).
// Each room links upward to one or two rooms on the next floor; the player
// picks a path, so every run is a route-planning choice as well as a fight.

export const NODE_INFO = {
  battle: { label: 'Battle', icon: '⚔', color: '#e07840' },
  elite: { label: 'Elite', icon: '☠', color: '#e03a2a' },
  rest: { label: 'Rest', icon: '☾', color: '#7fb069' },
  shop: { label: 'Shop', icon: '◉', color: '#e8b93c' },
  event: { label: 'Event', icon: '?', color: '#9b7ede' },
  boss: { label: 'BOSS', icon: '♛', color: '#ff8438' },
};

export const FLOORS = 10; // ordinary floors, then one boss floor on top

export function generateMap(rng) {
  const rows = [];
  for (let f = 0; f < FLOORS; f++) {
    const count = f === 0 ? 3 : rng.int(3, 4);
    const row = [];
    for (let i = 0; i < count; i++) {
      row.push({
        id: `f${f}n${i}`, floor: f, col: i, cols: count,
        type: nodeTypeFor(rng, f), next: [], visited: false,
      });
    }
    rows.push(row);
  }
  // Guaranteed breathing room before the boss, and one shop mid-run.
  for (const node of rows[FLOORS - 1]) node.type = 'rest';
  rows[4][rng.int(0, rows[4].length - 1)].type = 'shop';
  rows[7][rng.int(0, rows[7].length - 1)].type = 'shop';

  const boss = { id: 'boss', floor: FLOORS, col: 0, cols: 1, type: 'boss', next: [], visited: false };
  rows.push([boss]);

  // Wire edges: each node links to the nearest node(s) above; then make sure
  // every upper node has at least one incoming edge so nothing is stranded.
  for (let f = 0; f < FLOORS; f++) {
    const below = rows[f];
    const above = rows[f + 1];
    for (const node of below) {
      const x = (node.col + 0.5) / node.cols;
      const sorted = above.slice().sort((a, b) =>
        Math.abs((a.col + 0.5) / a.cols - x) - Math.abs((b.col + 0.5) / b.cols - x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.55)) node.next.push(sorted[1].id);
    }
    for (const up of above) {
      if (!below.some((n) => n.next.includes(up.id))) {
        const nearest = below.slice().sort((a, b) =>
          Math.abs((a.col + 0.5) / a.cols - (up.col + 0.5) / up.cols) -
          Math.abs((b.col + 0.5) / b.cols - (up.col + 0.5) / up.cols))[0];
        nearest.next.push(up.id);
      }
    }
  }
  return rows;
}

function nodeTypeFor(rng, floor) {
  if (floor === 0) return 'battle';
  if (floor === 1) return rng.weighted([['battle', 75], ['event', 25]]);
  return rng.weighted([
    ['battle', 46], ['event', 16], ['elite', floor >= 3 ? 13 : 0],
    ['rest', 13], ['shop', 12],
  ]);
}

export function nodeById(rows, id) {
  for (const row of rows) for (const node of row) if (node.id === id) return node;
  return null;
}

// Screen position of a node inside the map panel (boss at the top).
export function nodePos(node, panel) {
  const rowsTotal = FLOORS + 1;
  const y = panel.y + panel.h - ((node.floor + 0.5) / rowsTotal) * panel.h;
  const x = panel.x + ((node.col + 0.5) / node.cols) * panel.w;
  return { x, y };
}
