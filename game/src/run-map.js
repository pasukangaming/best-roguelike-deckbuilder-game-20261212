// run-map.js — the branching chart of the flooded tower: 9 floors of rooms
// (battle / elite / rest / shop / event / treasure) ending at the boss.

export const ROOM_KINDS = {
  battle:   { label: "Battle",   glyph: "⚔", hue: 8 },
  elite:    { label: "Elite",    glyph: "♜", hue: 280 },
  rest:     { label: "Rest",     glyph: "🔥", hue: 32 },
  shop:     { label: "Shop",     glyph: "⚖", hue: 46 },
  event:    { label: "Event",    glyph: "?", hue: 190 },
  treasure: { label: "Treasure", glyph: "◆", hue: 52 },
  boss:     { label: "BOSS",     glyph: "🦑", hue: 275 },
};

export const FLOORS = 9;

/**
 * Generate a run map: rows of 2–4 nodes with edges to the next row.
 * Floor 1 is always battles, floor 5 a treasure, floor 8 a rest, 9 the boss.
 */
export function generateRunMap(rng) {
  const rows = [];
  for (let floor = 1; floor <= FLOORS; floor++) {
    if (floor === FLOORS) {
      rows.push([{ id: `f${floor}-0`, floor, col: 0, kind: "boss", next: [], done: false }]);
      continue;
    }
    const width = floor === 8 ? 2 : 2 + Math.floor(rng() * 3); // 2..4
    const row = [];
    for (let col = 0; col < width; col++) {
      let kind;
      if (floor === 1) kind = "battle";
      else if (floor === 5 && col === 0) kind = "treasure";
      else if (floor === 8) kind = col === 0 ? "rest" : "shop";
      else {
        const roll = rng();
        kind = roll < 0.52 ? "battle" : roll < 0.64 ? "elite" : roll < 0.76 ? "event"
             : roll < 0.87 ? "rest" : roll < 0.96 ? "shop" : "treasure";
        if (floor < 3 && kind === "elite") kind = "battle";
      }
      row.push({ id: `f${floor}-${col}`, floor, col, kind, next: [], done: false });
    }
    rows.push(row);
  }
  // Edges: each node links to 1–2 nearest nodes on the next floor.
  for (let f = 0; f < rows.length - 1; f++) {
    const cur = rows[f], nxt = rows[f + 1];
    for (const node of cur) {
      const sorted = [...nxt].sort((a, b) =>
        Math.abs(a.col / Math.max(1, nxt.length - 1) - node.col / Math.max(1, cur.length - 1)) -
        Math.abs(b.col / Math.max(1, nxt.length - 1) - node.col / Math.max(1, cur.length - 1)));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].id);
    }
    // Guarantee every next-floor node is reachable from somewhere.
    for (const target of nxt) {
      if (!cur.some((n) => n.next.includes(target.id))) {
        cur[Math.floor(rng() * cur.length)].next.push(target.id);
      }
    }
  }
  return rows;
}

export function findNode(rows, id) {
  for (const row of rows) for (const node of row) if (node.id === id) return node;
  return null;
}

/** Nodes the player may enter next: floor 1 at the start, else edges out. */
export function availableNodes(rows, currentId) {
  if (!currentId) return rows[0].map((n) => n.id);
  const current = findNode(rows, currentId);
  return current ? [...current.next] : [];
}

/** Node position in a 0..100 × 0..100 chart space (boss at the top). */
export function nodePosition(rows, node) {
  const row = rows[node.floor - 1];
  const x = row.length === 1 ? 50 : 14 + (node.col / (row.length - 1)) * 72;
  const y = 94 - ((node.floor - 1) / (FLOORS - 1)) * 88;
  return { x, y };
}
