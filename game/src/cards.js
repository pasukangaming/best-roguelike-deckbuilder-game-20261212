// cards.js — every card in Tidebound Reliquary: costs, rarities, art glyphs
// and the effect numbers the combat engine reads. Upgraded copies add "+"
// and use the `up` numbers instead.

export const CARD_TYPES = { attack: "Attack", skill: "Skill", power: "Power" };

export const CARDS = {
  // ---- starter deck ----
  harpoon:    { name: "Harpoon Jab", cost: 1, type: "attack", rarity: "starter", glyph: "⚓", hue: 199,
                text: "Deal 6 damage.", dmg: 6, up: { dmg: 9, text: "Deal 9 damage." } },
  brace:      { name: "Brace the Hull", cost: 1, type: "skill", rarity: "starter", glyph: "🛡", hue: 160,
                text: "Gain 5 Block.", block: 5, up: { block: 8, text: "Gain 8 Block." } },
  lantern:    { name: "Lantern Swing", cost: 1, type: "attack", rarity: "starter", glyph: "✦", hue: 42,
                text: "Deal 4 damage. Draw 1 card.", dmg: 4, draw: 1, up: { dmg: 6, text: "Deal 6 damage. Draw 1 card." } },

  // ---- common ----
  undertow:   { name: "Undertow", cost: 1, type: "attack", rarity: "common", glyph: "🌊", hue: 210,
                text: "Deal 5 damage. Apply 1 Weak.", dmg: 5, weak: 1, up: { dmg: 7, weak: 2, text: "Deal 7 damage. Apply 2 Weak." } },
  saltWard:   { name: "Salt Ward", cost: 1, type: "skill", rarity: "common", glyph: "◇", hue: 150,
                text: "Gain 7 Block.", block: 7, up: { block: 10, text: "Gain 10 Block." } },
  gaffHook:   { name: "Gaff Hook", cost: 0, type: "attack", rarity: "common", glyph: "🪝", hue: 24,
                text: "Deal 3 damage. Gain 1 Energy if it kills.", dmg: 3, killEnergy: 1,
                up: { dmg: 5, text: "Deal 5 damage. Gain 1 Energy if it kills." } },
  bilgeRinse: { name: "Bilge Rinse", cost: 0, type: "skill", rarity: "common", glyph: "💧", hue: 190,
                text: "Draw 2 cards. Discard 1 at random.", draw: 2, discardRandom: 1,
                up: { draw: 3, text: "Draw 3 cards. Discard 1 at random." } },
  barnacle:   { name: "Barnacle Shell", cost: 1, type: "skill", rarity: "common", glyph: "🐚", hue: 280,
                text: "Gain 4 Block. Gain 1 Plating.", block: 4, plating: 1,
                up: { block: 6, plating: 2, text: "Gain 6 Block. Gain 2 Plating." } },
  netToss:    { name: "Net Toss", cost: 1, type: "skill", rarity: "common", glyph: "✣", hue: 120,
                text: "Apply 2 Weak and 1 Vulnerable.", weak: 2, vuln: 1,
                up: { weak: 3, vuln: 2, text: "Apply 3 Weak and 2 Vulnerable." } },
  riptide:    { name: "Riptide Cut", cost: 1, type: "attack", rarity: "common", glyph: "〰", hue: 205,
                text: "Deal 4 damage twice.", dmg: 4, hits: 2, up: { dmg: 5, text: "Deal 5 damage twice." } },
  bellToll:   { name: "Bell Toll", cost: 1, type: "attack", rarity: "common", glyph: "🔔", hue: 46,
                text: "Deal 5 damage to ALL enemies.", dmg: 5, all: true, up: { dmg: 8, text: "Deal 8 damage to ALL enemies." } },

  // ---- uncommon ----
  pressure:   { name: "Crushing Pressure", cost: 2, type: "attack", rarity: "uncommon", glyph: "⬇", hue: 230,
                text: "Deal 14 damage. Apply 2 Vulnerable.", dmg: 14, vuln: 2,
                up: { dmg: 18, vuln: 3, text: "Deal 18 damage. Apply 3 Vulnerable." } },
  moonTide:   { name: "Moon-Tide Surge", cost: 1, type: "skill", rarity: "uncommon", glyph: "☾", hue: 255,
                text: "Gain 2 Energy. Exhaust.", energy: 2, exhaust: true,
                up: { energy: 3, text: "Gain 3 Energy. Exhaust." } },
  eelCoil:    { name: "Eel Coil", cost: 1, type: "attack", rarity: "uncommon", glyph: "⚡", hue: 52,
                text: "Deal 3 damage 3 times.", dmg: 3, hits: 3, up: { dmg: 4, text: "Deal 4 damage 3 times." } },
  glassFloat: { name: "Glass Float", cost: 1, type: "skill", rarity: "uncommon", glyph: "○", hue: 175,
                text: "Gain 9 Block. Draw 1 card.", block: 9, draw: 1,
                up: { block: 12, draw: 2, text: "Gain 12 Block. Draw 2 cards." } },
  brineVenom: { name: "Brine Venom", cost: 1, type: "skill", rarity: "uncommon", glyph: "☣", hue: 95,
                text: "Apply 5 Brine (poison).", brine: 5, up: { brine: 8, text: "Apply 8 Brine (poison)." } },
  anchorDrop: { name: "Anchor Drop", cost: 2, type: "attack", rarity: "uncommon", glyph: "⚓", hue: 220,
                text: "Deal 11 damage to ALL. Gain 6 Block.", dmg: 11, all: true, block: 6,
                up: { dmg: 14, block: 9, text: "Deal 14 damage to ALL. Gain 9 Block." } },
  secondWind: { name: "Second Wind", cost: 0, type: "skill", rarity: "uncommon", glyph: "🌀", hue: 140,
                text: "Heal 4 HP. Exhaust.", heal: 4, exhaust: true, up: { heal: 7, text: "Heal 7 HP. Exhaust." } },
  sharpReef:  { name: "Sharp Reef", cost: 1, type: "power", rarity: "uncommon", glyph: "▲", hue: 8,
                text: "Whenever you gain Block, deal 2 damage to a random enemy.", power: "reef", powerN: 2,
                up: { powerN: 3, text: "Whenever you gain Block, deal 3 damage to a random enemy." } },

  // ---- rare ----
  leviathan:  { name: "Leviathan's Answer", cost: 3, type: "attack", rarity: "rare", glyph: "🐙", hue: 265,
                text: "Deal 26 damage. Draw 2 cards.", dmg: 26, draw: 2,
                up: { dmg: 34, text: "Deal 34 damage. Draw 2 cards." } },
  stormChoir: { name: "Storm Choir", cost: 2, type: "power", rarity: "rare", glyph: "⛈", hue: 240,
                text: "At the start of your turn, gain 1 Energy and draw 1 extra card.", power: "choir", powerN: 1,
                up: { cost: 1, text: "At the start of your turn, gain 1 Energy and draw 1 extra card." } },
  drownedKing:{ name: "Drowned King's Decree", cost: 2, type: "skill", rarity: "rare", glyph: "♛", hue: 45,
                text: "Apply 3 Vulnerable to ALL. Gain 10 Block.", vuln: 3, all: true, block: 10,
                up: { vuln: 4, block: 14, text: "Apply 4 Vulnerable to ALL. Gain 14 Block." } },
  undertaker: { name: "Tide Undertaker", cost: 1, type: "attack", rarity: "rare", glyph: "☠", hue: 300,
                text: "Deal 8 damage. Double its Brine.", dmg: 8, doubleBrine: true,
                up: { dmg: 11, text: "Deal 11 damage. Double its Brine." } },
};

export const STARTER_DECK = [
  "harpoon", "harpoon", "harpoon", "harpoon", "harpoon",
  "brace", "brace", "brace", "brace",
  "lantern",
];

export const RELICS = {
  brassCompass: { name: "Brass Compass", glyph: "🧭", text: "Start each combat with 6 Block." },
  coralHeart:   { name: "Coral Heart", glyph: "🪸", text: "+10 Max HP. Heal 10 now." },
  stormLantern: { name: "Storm Lantern", glyph: "🏮", text: "Draw 1 extra card on turn 1." },
  ironKeel:     { name: "Iron Keel", glyph: "⚙", text: "Gain 1 Plating each combat." },
  pearlPurse:   { name: "Pearl Purse", glyph: "🦪", text: "Gain 25% more gold." },
  eelCharm:     { name: "Eel Charm", glyph: "⚡", text: "Every 3rd Attack each turn costs 0." },
  tideBell:     { name: "Tide Bell", glyph: "🔔", text: "Enemies start combat with 1 Weak." },
  glassEye:     { name: "Glass Eye", glyph: "👁", text: "Card rewards offer 4 choices." },
};

let uidCounter = 1;
/** Make a fresh deck instance of a card id. */
export function makeCard(id, upgraded = false) {
  return { uid: uidCounter++, id, upgraded };
}

/** The effective definition of a card instance (upgrade numbers merged in). */
export function cardDef(card) {
  const base = CARDS[card.id];
  if (!card.upgraded || !base.up) return base;
  return { ...base, ...base.up };
}

export function cardLabel(card) {
  const def = CARDS[card.id];
  return def.name + (card.upgraded ? "+" : "");
}

/** Weighted rarity roll for draft rewards; deeper floors skew richer. */
export function rollRewardCards(rng, count, floor, ownedIds) {
  const pool = Object.entries(CARDS).filter(([, c]) => c.rarity !== "starter");
  const picks = [];
  let guard = 0;
  while (picks.length < count && guard++ < 200) {
    const roll = rng();
    const rareChance = 0.06 + floor * 0.012;
    const uncommonChance = 0.34 + floor * 0.01;
    const rarity = roll < rareChance ? "rare" : roll < rareChance + uncommonChance ? "uncommon" : "common";
    const options = pool.filter(([id, c]) => c.rarity === rarity && !picks.includes(id));
    if (!options.length) continue;
    picks.push(options[Math.floor(rng() * options.length)][0]);
  }
  return picks;
}
