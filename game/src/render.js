// render.js — DOM rendering: cards, enemies with intent chips, the run map
// chart, the top bar (HP / gold / relics / deck) and status badges.

import { CARDS, RELICS, cardDef, cardLabel, CARD_TYPES } from "./cards.js";
import { enemyArtSvg, intentLabel } from "./enemies.js";
import { ROOM_KINDS, nodePosition, availableNodes } from "./run-map.js";

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** One playable card face. opts: playable, selected, cost, small, price. */
export function cardHtml(card, opts = {}) {
  const def = cardDef(card);
  const cost = opts.cost !== undefined ? opts.cost : def.cost;
  const classes = ["card", "rarity-" + def.rarity, "type-" + def.type,
    opts.playable ? "playable" : "", opts.selected ? "selected" : "",
    opts.unaffordable ? "unaffordable" : "", opts.small ? "small" : ""].join(" ");
  return `<button type="button" class="${classes}" data-card-uid="${card.uid}" data-card-id="${card.id}"
      style="--hue:${def.hue}" aria-label="${esc(cardLabel(card))}, cost ${cost}. ${esc(def.text)}">
    <span class="card-cost">${cost}</span>
    <span class="card-name">${esc(cardLabel(card))}</span>
    <span class="card-art"><span class="card-glyph">${def.glyph}</span></span>
    <span class="card-type">${CARD_TYPES[def.type]} · ${def.rarity}</span>
    <span class="card-text">${esc(def.text)}</span>
    ${opts.price !== undefined ? `<span class="card-price">◉ ${opts.price} gold</span>` : ""}
    ${opts.keyHint ? `<span class="card-key">${opts.keyHint}</span>` : ""}
  </button>`;
}

/** A card face for a bare card id (draft / shop offers). */
export function offerCardHtml(id, opts = {}) {
  return cardHtml({ uid: opts.uid ?? ("offer-" + id), id, upgraded: !!opts.upgraded }, opts);
}

function statusBadges(unit, isPlayer = false) {
  const badges = [];
  if (unit.block > 0) badges.push(`<span class="badge block">🛡 ${unit.block}</span>`);
  if (unit.strength > 0) badges.push(`<span class="badge buff">▲ Str ${unit.strength}</span>`);
  if (unit.weak > 0) badges.push(`<span class="badge debuff">Weak ${unit.weak}</span>`);
  if (unit.vuln > 0) badges.push(`<span class="badge debuff">Vuln ${unit.vuln}</span>`);
  if (unit.brine > 0) badges.push(`<span class="badge brine">☣ Brine ${unit.brine}</span>`);
  if (isPlayer && unit.plating > 0) badges.push(`<span class="badge block">Plating ${unit.plating}</span>`);
  return badges.length ? `<div class="badges">${badges.join("")}</div>` : "";
}

export function hpBarHtml(hp, maxHp, label) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return `<div class="hpbar" role="img" aria-label="${esc(label)} ${hp} of ${maxHp}">
    <div class="hpbar-fill" style="width:${pct}%"></div>
    <span class="hpbar-text">${hp} / ${maxHp}</span></div>`;
}

/** Enemy panel: painted body, intent chip above, HP bar and statuses. */
export function enemyHtml(enemy, opts = {}) {
  const dead = enemy.hp <= 0;
  const intent = enemy.intent;
  const intentClass = intent ? "intent-" + intent.kind : "";
  return `<div class="enemy ${dead ? "dead" : ""} ${opts.targetable ? "targetable" : ""} ${enemy.boss ? "boss" : ""}"
      data-enemy-uid="${enemy.uid}" style="--hue:${enemy.hue};--scale:${enemy.scale}"
      title="${esc(enemy.blurb)}">
    ${!dead && intent ? `<div class="intent ${intentClass}" title="Next move: ${esc(intent.label)}">
      <span class="intent-icon">${intentLabel(intent)}</span><span class="intent-label">${esc(intent.label)}</span></div>` : ""}
    <div class="enemy-body">${enemyArtSvg(enemy)}</div>
    <div class="enemy-name">${esc(enemy.name)}${enemy.elite ? " ♜" : ""}${enemy.boss ? " 👑" : ""}</div>
    ${hpBarHtml(enemy.hp, enemy.maxHp, enemy.name)}
    ${statusBadges(enemy)}
  </div>`;
}

/** The keeper (player) panel in the arena. */
export function playerHtml(run, combat) {
  const powers = [];
  if (combat.powers.reef) powers.push(`<span class="badge power">▲ Sharp Reef ${combat.powers.reef}</span>`);
  if (combat.powers.choir) powers.push(`<span class="badge power">⛈ Storm Choir</span>`);
  return `<div class="player" id="player-panel">
    <div class="player-body">
      <svg viewBox="0 0 200 160" class="enemy-svg" aria-hidden="true">
        <path d="M100 18 L136 54 L126 148 L74 148 L64 54 Z" fill="#14586b"/>
        <path d="M100 18 L136 54 L126 148 L100 148 Z" fill="#0d3d4c"/>
        <circle cx="100" cy="48" r="23" fill="#f2c99a"/>
        <path d="M74 46 Q100 10 126 46 L126 32 Q100 6 74 32 Z" fill="#e8a13a"/>
        <circle cx="92" cy="49" r="3.5" fill="#17303a"/><circle cx="108" cy="49" r="3.5" fill="#17303a"/>
        <path d="M66 86 L34 120 M134 86 L164 106" stroke="#0d3d4c" stroke-width="13" stroke-linecap="round"/>
        <circle cx="168" cy="102" r="12" fill="#ffd166"/><circle cx="168" cy="102" r="24" fill="#ffd166" opacity=".25"/>
        <path d="M168 84 v-14" stroke="#8a5a1e" stroke-width="5"/>
        <path d="M84 100 h32 M84 120 h32" stroke="#ffd166" stroke-width="5" opacity=".7"/>
      </svg>
    </div>
    <div class="enemy-name">Mara, Tide-Keeper</div>
    ${hpBarHtml(run.hp, run.maxHp, "Your HP")}
    ${statusBadges({ block: combat.block, strength: combat.strength, weak: combat.weak,
                     vuln: combat.vuln, plating: combat.plating }, true)}
    ${powers.length ? `<div class="badges">${powers.join("")}</div>` : ""}
  </div>`;
}

/** Top bar: HP, gold, floor, relics, deck count, potions, buttons. */
export function topBarHtml(run, screen) {
  const relics = run.relics.map((id) =>
    `<span class="relic" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${RELICS[id].glyph}</span>`).join("");
  const potions = run.potions.map((p, i) =>
    `<button type="button" class="potion" data-potion="${i}" title="${esc(p.name)} — ${esc(p.text)} (click to use in combat)">${p.glyph}</button>`).join("");
  return `<header class="topbar">
    <div class="brand">🌊 Tidebound Reliquary</div>
    <div class="top-stat hp-stat">❤ ${run.hp}/${run.maxHp}</div>
    <div class="top-stat gold-stat">◉ ${run.gold} gold</div>
    <div class="top-stat">Floor ${Math.max(1, run.floor)}/9</div>
    <div class="top-relics">${relics || '<span class="dim">no relics yet</span>'}</div>
    <div class="top-potions">${potions}</div>
    <button type="button" class="top-btn" id="deck-btn">🂠 Deck (${run.deck.length})</button>
    ${screen !== "map" && screen !== "title" ? `<button type="button" class="top-btn" id="map-btn">🗺 Map</button>` : ""}
    <button type="button" class="top-btn" id="help-btn">? Help</button>
  </header>`;
}

/**
 * The branching run chart. opts: mini (combat rail), clickable available ids.
 */
export function mapChartHtml(run, opts = {}) {
  const rows = run.map;
  const available = new Set(availableNodes(rows, run.currentNodeId));
  const pos = new Map();
  for (const row of rows) for (const node of row) pos.set(node.id, nodePosition(rows, node));
  let edges = "";
  for (const row of rows) for (const node of row) {
    for (const nextId of node.next) {
      const a = pos.get(node.id), b = pos.get(nextId);
      const walked = node.done && (run.currentNodeId === nextId || rows.flat().find((n) => n.id === nextId)?.done);
      edges += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="map-edge ${walked ? "walked" : ""}"/>`;
    }
  }
  let nodes = "";
  for (const row of rows) for (const node of row) {
    const p = pos.get(node.id);
    const kind = ROOM_KINDS[node.kind];
    const state = node.id === run.currentNodeId ? "current"
      : node.done ? "done" : available.has(node.id) ? "available" : "locked";
    nodes += `<button type="button" class="map-node ${state} kind-${node.kind}" data-node-id="${node.id}"
        style="left:${p.x}%;top:${p.y}%;--hue:${kind.hue}"
        ${state === "available" && !opts.mini ? "" : "disabled"}
        title="Floor ${node.floor}: ${kind.label}${state === "available" ? " — click to enter" : ""}"
        aria-label="Floor ${node.floor} ${kind.label} ${state}">
      <span class="node-glyph">${kind.glyph}</span>
      ${opts.mini ? "" : `<span class="node-label">${kind.label}</span>`}
    </button>`;
  }
  return `<div class="map-chart ${opts.mini ? "mini" : ""}">
    <svg class="map-edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edges}</svg>
    ${nodes}
    <div class="map-floor-label top">Floor 9 · Boss</div>
    <div class="map-floor-label bottom">Floor 1 · Shore</div>
  </div>`;
}

/** Deck viewer overlay: every card in the run deck, grouped by name. */
export function deckOverlayHtml(run) {
  const sorted = [...run.deck].sort((a, b) => cardLabel(a).localeCompare(cardLabel(b)));
  return `<div class="overlay" id="overlay"><div class="overlay-panel wide">
    <h2>Your Deck (${run.deck.length} cards)</h2>
    <div class="deck-grid">${sorted.map((c) => cardHtml(c, { small: true })).join("")}</div>
    <button type="button" class="big-btn" id="overlay-close">Close (Esc)</button>
  </div></div>`;
}

export function helpOverlayHtml() {
  return `<div class="overlay" id="overlay"><div class="overlay-panel">
    <h2>How to play</h2>
    <p>Climb the flooded Reliquary tower: pick a room on the chart, fight with
    cards, draft new ones, and kill the <b>Mother of Wrecks</b> on floor 9.</p>
    <ul class="help-list">
      <li><b>⚡ Energy</b> refills each turn. Cards cost energy (top-left orb).</li>
      <li>Click a card, then click an enemy to target it. Keys <b>1–9</b> select, <b>E</b> ends the turn.</li>
      <li><b>Intent chips</b> above enemies show their next move — block before big hits.</li>
      <li><b>Weak</b> = deal 25% less. <b>Vulnerable</b> = take 50% more. <b>Brine</b> = poison each turn.</li>
      <li><b>Block</b> absorbs damage and resets each turn (Plating keeps some).</li>
      <li>Rest to heal or upgrade a card. Shops sell cards, relics and card removal.</li>
      <li>Death is permanent — but every run deals a new chart, deck and relics.</li>
    </ul>
    <button type="button" class="big-btn" id="overlay-close">Close (Esc)</button>
  </div></div>`;
}

export { CARDS };
