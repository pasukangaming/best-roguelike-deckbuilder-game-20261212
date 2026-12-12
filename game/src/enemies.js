// enemies.js — the drowned things that guard the Reliquary: stats, painted
// SVG bodies, and the intent patterns that make you plan your turn.

export const ENEMIES = {
  gull: {
    name: "Wreck Gull", hp: [16, 20], glyph: "🕊", hue: 200, scale: 0.9,
    blurb: "It nests in the rigging and steals bright things.",
    pattern: [
      { kind: "attack", dmg: 6, label: "Peck" },
      { kind: "attack", dmg: 4, hits: 2, label: "Flurry" },
      { kind: "buff", strength: 2, label: "Screech" },
    ],
  },
  crab: {
    name: "Vault Crab", hp: [26, 32], glyph: "🦀", hue: 14, scale: 1.05,
    blurb: "Its shell is a strongbox. It intends to keep it shut.",
    pattern: [
      { kind: "defend", block: 9, label: "Shell Up" },
      { kind: "attack", dmg: 9, label: "Claw Snap" },
      { kind: "attack", dmg: 7, label: "Side Swipe" },
    ],
  },
  acolyte: {
    name: "Brine Acolyte", hp: [22, 27], glyph: "🧜", hue: 165, scale: 1.0,
    blurb: "It chants the tide tables backwards.",
    pattern: [
      { kind: "debuff", weak: 1, label: "Salt Curse" },
      { kind: "attack", dmg: 8, label: "Trident" },
      { kind: "buff", strength: 2, label: "Deep Chant" },
      { kind: "attack", dmg: 11, label: "Wave Spear" },
    ],
  },
  eel: {
    name: "Lantern Eel", hp: [20, 25], glyph: "🐍", hue: 52, scale: 1.0,
    blurb: "Its lure is the last light many keepers saw.",
    pattern: [
      { kind: "attack", dmg: 5, hits: 2, label: "Twin Bite" },
      { kind: "attack", dmg: 10, label: "Lunge" },
      { kind: "defend", block: 7, label: "Coil" },
    ],
  },
  statue: {
    name: "Sunken Saint", hp: [38, 46], glyph: "🗿", hue: 210, scale: 1.2,
    blurb: "A harbour statue that walked down the steps one night.",
    pattern: [
      { kind: "attack", dmg: 12, label: "Stone Fist" },
      { kind: "defend", block: 14, label: "Weathered" },
      { kind: "attack", dmg: 8, hits: 2, label: "Both Hands" },
    ],
  },
  keeper: {
    name: "The First Keeper", hp: [52, 58], glyph: "🕯", hue: 38, scale: 1.15, elite: true,
    blurb: "He never left his post. The post never left him.",
    pattern: [
      { kind: "attack", dmg: 13, label: "Lantern Brand" },
      { kind: "buff", strength: 3, label: "Trim the Wick" },
      { kind: "attack", dmg: 7, hits: 3, label: "Ember Rain" },
      { kind: "defend", block: 12, label: "Oilskin Guard" },
    ],
  },
  leviathan: {
    name: "Mother of Wrecks", hp: [86, 92], glyph: "🦑", hue: 275, scale: 1.45, boss: true,
    blurb: "Every ship that ever sank is still arriving.",
    pattern: [
      { kind: "attack", dmg: 15, label: "Tentacle Slam" },
      { kind: "debuff", weak: 2, vuln: 1, label: "Drowning Gaze" },
      { kind: "attack", dmg: 6, hits: 3, label: "Wreck Rain" },
      { kind: "buff", strength: 3, label: "The Tide Rises" },
      { kind: "attack", dmg: 20, label: "Hull Breaker" },
    ],
  },
};

/** Encounter tables by room kind and depth (floor 1..9). */
export function encounterFor(kind, floor, rng) {
  if (kind === "boss") return ["leviathan"];
  if (kind === "elite") return [floor >= 6 ? "keeper" : "statue"];
  const early = [["gull"], ["crab"], ["gull", "gull"], ["eel"]];
  const mid = [["acolyte", "gull"], ["crab", "eel"], ["statue"], ["acolyte", "eel"], ["crab", "gull"]];
  const late = [["statue", "acolyte"], ["eel", "eel", "gull"], ["keeper"], ["crab", "acolyte"], ["statue", "eel"]];
  const table = floor <= 3 ? early : floor <= 6 ? mid : late;
  return table[Math.floor(rng() * table.length)];
}

let enemyUid = 1;
/** Instantiate an enemy with rolled HP and a shuffled starting intent. */
export function makeEnemy(id, rng, floor) {
  const def = ENEMIES[id];
  const hp = def.hp[0] + Math.floor(rng() * (def.hp[1] - def.hp[0] + 1)) + Math.max(0, floor - 4);
  return {
    uid: enemyUid++, id, name: def.name, glyph: def.glyph, hue: def.hue, scale: def.scale,
    blurb: def.blurb, boss: !!def.boss, elite: !!def.elite,
    hp, maxHp: hp, block: 0, strength: 0, weak: 0, vuln: 0, brine: 0,
    pattern: def.pattern, intentIndex: Math.floor(rng() * def.pattern.length),
    intent: null, flash: 0,
  };
}

/** The intent an enemy will act on this turn, with damage already scaled. */
export function currentIntent(enemy) {
  const move = enemy.pattern[enemy.intentIndex % enemy.pattern.length];
  const intent = { ...move };
  if (move.kind === "attack") {
    let dmg = move.dmg + enemy.strength;
    if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
    intent.dmg = Math.max(0, dmg);
    intent.hits = move.hits || 1;
  }
  return intent;
}

/** Short readable intent chip: "⚔ 9", "⚔ 4×2", "🛡 9", "▲ +2 Str", "☣ Weak". */
export function intentLabel(intent) {
  if (intent.kind === "attack") return `⚔ ${intent.dmg}${intent.hits > 1 ? "×" + intent.hits : ""}`;
  if (intent.kind === "defend") return `🛡 ${intent.block}`;
  if (intent.kind === "buff") return `▲ +${intent.strength} Str`;
  return `☣ ${intent.weak ? "Weak" : ""}${intent.vuln ? " Vuln" : ""}`.trim();
}

/** Original painted body for an enemy: layered SVG shapes in its hue. */
export function enemyArtSvg(enemy) {
  const h = enemy.hue;
  const body = `hsl(${h} 45% 34%)`, dark = `hsl(${h} 50% 20%)`, light = `hsl(${h} 70% 62%)`;
  const eye = enemy.boss ? "#ffd166" : "#ffe9a8";
  if (enemy.id === "crab") return `<svg viewBox="0 0 200 160" class="enemy-svg" aria-hidden="true">
    <ellipse cx="100" cy="105" rx="62" ry="40" fill="${body}"/><path d="M45 95 Q100 45 155 95 Q100 78 45 95" fill="${light}" opacity=".55"/>
    <circle cx="38" cy="62" r="24" fill="${dark}"/><circle cx="162" cy="62" r="24" fill="${dark}"/>
    <path d="M38 44 L58 66 M162 44 L142 66" stroke="${light}" stroke-width="7" stroke-linecap="round"/>
    <circle cx="82" cy="92" r="7" fill="${eye}"/><circle cx="118" cy="92" r="7" fill="${eye}"/>
    <path d="M40 132 l-18 16 M70 140 l-8 18 M130 140 l8 18 M160 132 l18 16" stroke="${dark}" stroke-width="8" stroke-linecap="round"/></svg>`;
  if (enemy.id === "gull") return `<svg viewBox="0 0 200 160" class="enemy-svg" aria-hidden="true">
    <path d="M20 70 Q70 20 104 62 Q140 18 184 58 Q140 66 122 92 Q100 116 66 96 Q34 88 20 70" fill="${light}"/>
    <ellipse cx="102" cy="98" rx="34" ry="26" fill="#eef6f8"/><circle cx="132" cy="78" r="17" fill="#fff"/>
    <path d="M148 78 L176 86 L148 94 Z" fill="#f4a259"/><circle cx="136" cy="74" r="4" fill="#122"/>
    <path d="M88 122 l-4 22 M112 122 l4 22" stroke="#f4a259" stroke-width="5" stroke-linecap="round"/></svg>`;
  if (enemy.id === "eel") return `<svg viewBox="0 0 200 160" class="enemy-svg" aria-hidden="true">
    <path d="M25 128 Q60 60 105 92 Q150 124 168 58" fill="none" stroke="${body}" stroke-width="30" stroke-linecap="round"/>
    <path d="M25 128 Q60 60 105 92 Q150 124 168 58" fill="none" stroke="${light}" stroke-width="9" stroke-linecap="round" opacity=".7"/>
    <circle cx="170" cy="52" r="17" fill="${dark}"/><circle cx="176" cy="48" r="5" fill="${eye}"/>
    <path d="M182 40 q16 -22 6 -34" fill="none" stroke="${dark}" stroke-width="5"/><circle cx="188" cy="4" r="8" fill="#ffe066"/></svg>`;
  if (enemy.boss) return `<svg viewBox="0 0 200 160" class="enemy-svg" aria-hidden="true">
    <path d="M100 8 Q152 30 148 84 Q146 118 118 128 L82 128 Q54 118 52 84 Q48 30 100 8" fill="${body}"/>
    <path d="M62 124 q-22 26 -8 34 M84 130 q-8 24 4 30 M116 130 q8 24 -4 30 M138 124 q22 26 8 34" fill="none" stroke="${dark}" stroke-width="13" stroke-linecap="round"/>
    <ellipse cx="78" cy="72" rx="13" ry="17" fill="${eye}"/><ellipse cx="122" cy="72" rx="13" ry="17" fill="${eye}"/>
    <circle cx="78" cy="74" r="5" fill="#160a24"/><circle cx="122" cy="74" r="5" fill="#160a24"/>
    <path d="M72 108 Q100 92 128 108" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round"/>
    <path d="M60 34 Q100 8 140 34" fill="none" stroke="${light}" stroke-width="7" opacity=".65"/></svg>`;
  // humanoid: acolyte / statue / keeper
  return `<svg viewBox="0 0 200 160" class="enemy-svg" aria-hidden="true">
    <path d="M100 14 L138 52 L128 148 L72 148 L62 52 Z" fill="${body}"/>
    <path d="M100 14 L138 52 L128 148 L100 148 Z" fill="${dark}" opacity=".55"/>
    <circle cx="100" cy="46" r="24" fill="${light}"/><path d="M76 44 Q100 12 124 44 L124 30 Q100 8 76 30 Z" fill="${dark}"/>
    <circle cx="91" cy="47" r="4" fill="${eye}"/><circle cx="109" cy="47" r="4" fill="${eye}"/>
    <path d="M64 84 L30 118 M136 84 L170 112" stroke="${dark}" stroke-width="13" stroke-linecap="round"/>
    <circle cx="172" cy="108" r="11" fill="#ffd166"/><circle cx="172" cy="108" r="20" fill="#ffd166" opacity=".22"/>
    <path d="M84 96 h32 M84 116 h32" stroke="${light}" stroke-width="5" opacity=".6"/></svg>`;
}
