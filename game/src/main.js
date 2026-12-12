// main.js — Tidebound Reliquary game state and screens: title, map chart,
// combat, card draft rewards, rest / shop / event / treasure rooms, and the
// win & death endings. Input is mouse + keyboard (1–9 select, E end turn).

import { CARDS, RELICS, STARTER_DECK, makeCard, cardDef, cardLabel, rollRewardCards } from "./cards.js";
import { startCombat, playCard, endTurn, effectiveCost, cardNeedsTarget, combatRewards, shuffled, logLine } from "./combat.js";
import { generateRunMap, findNode, availableNodes, ROOM_KINDS } from "./run-map.js";
import { cardHtml, offerCardHtml, enemyHtml, playerHtml, topBarHtml, mapChartHtml,
         deckOverlayHtml, helpOverlayHtml, esc } from "./render.js";
import { floatText, playTone, shakeScreen, flashElement } from "./effects.js";
import { applyShotScene } from "./shots.js";

// ---- seeded RNG so runs (and screenshots) are reproducible ----
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const POTIONS = [
  { id: "heal", name: "Kelp Tonic", glyph: "🧪", text: "Heal 14 HP." },
  { id: "block", name: "Shell Draught", glyph: "🍶", text: "Gain 14 Block." },
  { id: "energy", name: "Storm Phial", glyph: "⚗", text: "Gain 2 Energy and draw 2." },
];

export const state = {
  screen: "title", // title | map | combat | reward | rest | shop | event | treasure | end
  run: null, combat: null, reward: null, room: null,
  selectedCardUid: null, overlay: null, seed: 1, rng: makeRng(1),
  message: "",
};

export function newRun(seed) {
  state.seed = seed;
  state.rng = makeRng(seed);
  state.run = {
    hp: 72, maxHp: 72, gold: 60, floor: 1,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [], potions: [{ ...POTIONS[0] }],
    map: generateRunMap(state.rng), currentNodeId: null,
    kills: 0, roomsCleared: 0, cardsPlayed: 0,
  };
  state.combat = null; state.reward = null; state.room = null;
  state.screen = "map";
  state.message = "Choose your first room on the chart.";
}

function randomRelic() {
  const owned = new Set(state.run.relics);
  const pool = Object.keys(RELICS).filter((id) => !owned.has(id));
  if (!pool.length) return null;
  return pool[Math.floor(state.rng() * pool.length)];
}

function gainRelic(id) {
  if (!id || state.run.relics.includes(id)) return;
  state.run.relics.push(id);
  if (id === "coralHeart") { state.run.maxHp += 10; state.run.hp = Math.min(state.run.maxHp, state.run.hp + 10); }
}

// ---- entering rooms ----
export function enterNode(nodeId) {
  const run = state.run;
  const node = findNode(run.map, nodeId);
  if (!node || !availableNodes(run.map, run.currentNodeId).includes(nodeId)) return;
  run.currentNodeId = nodeId;
  run.floor = node.floor;
  node.done = true;
  state.selectedCardUid = null;
  if (node.kind === "battle" || node.kind === "elite" || node.kind === "boss") {
    state.combat = startCombat(run, node.kind, state.rng);
    state.screen = "combat";
  } else if (node.kind === "rest") {
    state.room = { kind: "rest" }; state.screen = "rest";
  } else if (node.kind === "shop") {
    const offers = rollRewardCards(state.rng, 4, run.floor)
      .map((id) => ({ id, price: CARDS[id].rarity === "rare" ? 150 : CARDS[id].rarity === "uncommon" ? 95 : 55, sold: false }));
    state.room = { kind: "shop", offers, relic: randomRelic(), relicPrice: 160, removePrice: 75, removed: false };
    state.screen = "shop";
  } else if (node.kind === "treasure") {
    state.room = { kind: "treasure", relic: randomRelic(), gold: 40 + Math.floor(state.rng() * 30), taken: false };
    state.screen = "treasure";
  } else {
    state.room = { kind: "event", event: pickEvent() };
    state.screen = "event";
  }
  render();
}

const EVENTS = [
  { title: "The Drowned Chapel", glyph: "⛪",
    text: "A chapel bell tolls under the water. Something glitters in the font.",
    choices: [
      { label: "Dive for the glitter", detail: "Gain a relic, lose 8 HP", apply(run) { gainRelic(randomRelic()); run.hp = Math.max(1, run.hp - 8); return "You surface clutching a relic, lungs burning."; } },
      { label: "Pray at the font", detail: "Heal 14 HP", apply(run) { run.hp = Math.min(run.maxHp, run.hp + 14); return "The water is warm. You feel mended."; } },
      { label: "Leave quietly", detail: "Nothing happens", apply() { return "The bell tolls once more, then stops."; } },
    ] },
  { title: "A Merchant of Teeth", glyph: "🦷",
    text: "A gull in a waistcoat offers to buy a memory. It pays in gold teeth.",
    choices: [
      { label: "Sell a card from your deck", detail: "Remove a random card, gain 90 gold",
        apply(run) { if (run.deck.length > 5) run.deck.splice(Math.floor(state.rng() * run.deck.length), 1); run.gold += 90; return "The gull swallows the memory whole."; } },
      { label: "Buy a tonic", detail: "Pay 40 gold, gain a potion",
        apply(run) { if (run.gold >= 40) { run.gold -= 40; if (run.potions.length < 3) run.potions.push({ ...POTIONS[Math.floor(state.rng() * 3)] }); } return "It tastes of kelp and courage."; } },
      { label: "Shoo it away", detail: "Nothing happens", apply() { return "It leaves, offended, in a waistcoat."; } },
    ] },
  { title: "The Chart Room", glyph: "🗺",
    text: "Old charts show a shortcut — and a warning in red ink: 'the ink bites'.",
    choices: [
      { label: "Study the charts", detail: "Upgrade a random card",
        apply(run) { const up = run.deck.filter((c) => !c.upgraded); if (up.length) up[Math.floor(state.rng() * up.length)].upgraded = true; return "A card sharpens itself on the knowledge."; } },
      { label: "Take the shortcut gold", detail: "Gain 70 gold, take 6 damage",
        apply(run) { run.gold += 70; run.hp = Math.max(1, run.hp - 6); return "The ink did, in fact, bite."; } },
    ] },
];
function pickEvent() { return EVENTS[Math.floor(state.rng() * EVENTS.length)]; }

// ---- combat interaction ----
function applyFx(fx) {
  for (const e of fx || []) {
    if (e.sound) playTone(e.sound);
    if (e.target === "player") {
      floatText(document.getElementById("player-panel"), e.text, e.cls);
      if (e.cls === "hurt") { shakeScreen(false); flashElement(document.getElementById("player-panel")); }
    } else if (e.target !== undefined) {
      const el = document.querySelector(`[data-enemy-uid="${e.target}"]`);
      floatText(el, e.text, e.cls);
      if (e.cls === "dmg" || e.cls === "kill") flashElement(el);
    }
  }
}

export function tryPlayCard(cardUid, targetUid) {
  const { run, combat } = state;
  if (!combat || combat.over) return;
  const card = combat.hand.find((c) => c.uid === cardUid);
  if (!card) return;
  if (cardNeedsTarget(card) && targetUid === undefined && combat.enemies.filter((e) => e.hp > 0).length > 1) {
    state.selectedCardUid = state.selectedCardUid === cardUid ? null : cardUid;
    render();
    return;
  }
  const result = playCard(run, combat, cardUid, targetUid, state.rng);
  if (!result.ok) {
    state.message = result.reason === "not enough energy" ? "Not enough ⚡ energy for that card." : result.reason;
    playTone("lose");
    render();
    return;
  }
  run.cardsPlayed++;
  state.selectedCardUid = null;
  state.message = "";
  render();
  applyFx(result.fx);
  if (combat.over) setTimeout(finishCombat, 900);
}

export function doEndTurn() {
  const { run, combat } = state;
  if (!combat || combat.over) return;
  state.selectedCardUid = null;
  const { fx } = endTurn(run, combat, state.rng);
  render();
  applyFx(fx);
  if (combat.over) setTimeout(finishCombat, 900);
}

function finishCombat() {
  const { run, combat } = state;
  if (!combat || !combat.over) return;
  run.kills += combat.enemies.filter((e) => e.hp <= 0).length;
  if (!combat.won) { state.screen = "end"; render(); return; }
  run.roomsCleared++;
  if (combat.kind === "boss") { state.screen = "end"; playTone("win"); render(); return; }
  const rewards = combatRewards(run, combat.kind, state.rng);
  run.gold += rewards.gold;
  const choices = run.relics.includes("glassEye") ? 4 : 3;
  state.reward = {
    gold: rewards.gold,
    cards: rollRewardCards(state.rng, choices, run.floor),
    relic: rewards.relic ? randomRelic() : null,
    potion: state.rng() < 0.35 && run.potions.length < 3
      ? { ...POTIONS[Math.floor(state.rng() * 3)] } : null,
  };
  if (state.reward.relic) gainRelic(state.reward.relic);
  if (state.reward.potion) run.potions.push(state.reward.potion);
  playTone("coin");
  state.screen = "reward";
  render();
}

function usePotion(index) {
  const { run, combat } = state;
  const potion = run.potions[index];
  if (!potion) return;
  if (potion.id === "heal") {
    run.hp = Math.min(run.maxHp, run.hp + 14);
    run.potions.splice(index, 1); playTone("heal"); render();
    floatText(document.getElementById("player-panel"), "+14 HP", "heal");
    return;
  }
  if (!combat || combat.over) { state.message = "That potion needs a fight."; render(); return; }
  if (potion.id === "block") combat.block += 14;
  if (potion.id === "energy") { combat.energy += 2; }
  run.potions.splice(index, 1);
  logLine(combat, `You drink ${potion.name}.`);
  playTone("play"); render();
}

// ---- screens ----
function titleScreen() {
  const preview = ["leviathan", "stormChoir", "anchorDrop", "brineVenom"]
    .map((id) => offerCardHtml(id, {})).join("");
  return `<section class="title-screen">
    <div class="title-art" aria-hidden="true"><div class="moon"></div><div class="tower"></div><div class="waves"></div></div>
    <h1>Tidebound<br>Reliquary</h1>
    <p class="tagline">A roguelike deckbuilder. Climb the flooded tower, draft a deck
    from the wreckage, and face the <b>Mother of Wrecks</b> on floor 9.</p>
    <div class="title-cards">${preview}</div>
    <div class="title-actions">
      <button type="button" class="big-btn primary" id="start-btn">▶ Start a Run</button>
      <button type="button" class="big-btn" id="how-btn">How to Play</button>
    </div>
    <p class="dim">Mouse + keyboard · 1–9 select a card · E ends the turn · every run is different</p>
  </section>`;
}

function mapScreen() {
  const run = state.run;
  const legend = Object.values(ROOM_KINDS).map((k) =>
    `<span class="legend-item" style="--hue:${k.hue}"><span class="legend-glyph">${k.glyph}</span> ${k.label}</span>`).join("");
  return `<section class="map-screen">
    <div class="map-side">
      <h2>The Flooded Tower</h2>
      <p>${esc(state.message || "Pick a glowing room to enter. Every path ends at the boss.")}</p>
      <div class="legend">${legend}</div>
      <div class="run-stats">
        <div>❤ ${run.hp}/${run.maxHp} HP</div><div>◉ ${run.gold} gold</div>
        <div>🂠 ${run.deck.length} cards</div><div>Rooms cleared: ${run.roomsCleared}</div>
      </div>
      <p class="dim">Elites guard relics. Rest sites heal or upgrade. The chart
      is redrawn every run — no two climbs are the same.</p>
    </div>
    ${mapChartHtml(run)}
  </section>`;
}

function combatScreen() {
  const { run, combat } = state;
  const aliveCount = combat.enemies.filter((e) => e.hp > 0).length;
  const targeting = state.selectedCardUid !== null;
  const hand = combat.hand.map((card, i) => {
    const cost = effectiveCost(run, combat, card);
    return cardHtml(card, {
      cost, playable: cost <= combat.energy && !combat.over,
      unaffordable: cost > combat.energy,
      selected: state.selectedCardUid === card.uid, keyHint: i + 1,
    });
  }).join("");
  const roomLabel = combat.kind === "boss" ? "👑 BOSS — Mother of Wrecks"
    : combat.kind === "elite" ? "♜ Elite Guardian" : `⚔ Floor ${run.floor} Battle`;
  return `<section class="combat-screen">
    <aside class="map-rail">
      <div class="rail-title">🗺 Run Map</div>
      ${mapChartHtml(run, { mini: true })}
      <div class="rail-note">Boss on floor 9</div>
    </aside>
    <div class="arena-wrap">
      <div class="arena-head">
        <span class="room-label">${roomLabel}</span>
        <span class="turn-label">Turn ${combat.turn}</span>
        <span class="combat-message">${esc(targeting ? "Choose a target enemy…" : state.message)}</span>
      </div>
      <div class="arena">
        ${playerHtml(run, combat)}
        <div class="vs">⚔</div>
        <div class="enemies">${combat.enemies.map((e) =>
          enemyHtml(e, { targetable: targeting && e.hp > 0 })).join("")}</div>
      </div>
      <div class="combat-log">${combat.log.map((l) => `<div>${esc(l)}</div>`).join("")}</div>
    </div>
    <div class="hand-bar">
      <div class="pile draw-pile" title="Draw pile">🂠<span>${combat.drawPile.length}</span><label>Deck</label></div>
      <div class="energy-orb" title="Energy: refills each turn">
        <span class="energy-num">${combat.energy}</span><span class="energy-max">/ ${combat.maxEnergy + (combat.powers.choir ? 1 : 0)} ⚡</span>
      </div>
      <div class="hand">${hand || '<div class="empty-hand">Hand empty — end the turn.</div>'}</div>
      <div class="hand-actions">
        <button type="button" class="end-turn-btn" id="end-turn-btn" ${combat.over ? "disabled" : ""}>
          End Turn <span class="key">E</span></button>
        <div class="pile discard-pile" title="Discard pile">♻<span>${combat.discard.length}</span><label>Discard</label></div>
        <div class="pile exhaust-pile" title="Exhausted cards">✦<span>${combat.exhausted.length}</span><label>Exhaust</label></div>
      </div>
    </div>
    ${aliveCount === 0 ? '<div class="victory-flash">VICTORY!</div>' : ""}
  </section>`;
}

function rewardScreen() {
  const { run, reward } = state;
  return `<section class="panel-screen">
    <h2>🏆 Victory!</h2>
    <p class="reward-line">You salvage <b class="gold">◉ ${reward.gold} gold</b>
      ${reward.relic ? ` and the relic <b>${RELICS[reward.relic].glyph} ${esc(RELICS[reward.relic].name)}</b> — ${esc(RELICS[reward.relic].text)}` : ""}
      ${reward.potion ? ` and a <b>${reward.potion.glyph} ${esc(reward.potion.name)}</b>` : ""}</p>
    <h3>Draft a card into your deck (${run.deck.length} cards)</h3>
    <div class="draft-row">${reward.cards.map((id) => offerCardHtml(id, { playable: true })).join("")}</div>
    <button type="button" class="big-btn" id="skip-reward-btn">Skip — keep the deck lean</button>
  </section>`;
}

function restScreen() {
  const run = state.run;
  const upgradable = run.deck.filter((c) => !c.upgraded);
  return `<section class="panel-screen">
    <h2>🔥 Rest Site</h2>
    <p>A dry ledge, a small fire, the sound of water far below. HP ${run.hp}/${run.maxHp}.</p>
    <div class="choice-row">
      <button type="button" class="choice-card" id="rest-heal">
        <span class="choice-glyph">🛏</span><b>Rest</b><span>Heal ${Math.floor(run.maxHp * 0.3)} HP (30%)</span></button>
      <button type="button" class="choice-card" id="rest-upgrade" ${upgradable.length ? "" : "disabled"}>
        <span class="choice-glyph">🔨</span><b>Smith</b><span>Upgrade a random card (${upgradable.length} upgradable)</span></button>
    </div>
    <div id="rest-result" class="room-result"></div>
  </section>`;
}

function shopScreen() {
  const { run, room } = state;
  const offers = room.offers.map((offer, i) => offer.sold
    ? `<div class="sold-slot">SOLD</div>`
    : offerCardHtml(offer.id, { uid: "shop-" + i, price: offer.price, playable: run.gold >= offer.price })).join("");
  return `<section class="panel-screen">
    <h2>⚖ The Wreck-Merchant</h2>
    <p>"Everything must go — the tide insists." You have <b class="gold">◉ ${run.gold} gold</b>.</p>
    <div class="draft-row">${offers}</div>
    <div class="choice-row">
      ${room.relic ? `<button type="button" class="choice-card" id="shop-relic" ${run.gold >= room.relicPrice ? "" : "disabled"}>
        <span class="choice-glyph">${RELICS[room.relic].glyph}</span><b>${esc(RELICS[room.relic].name)}</b>
        <span>${esc(RELICS[room.relic].text)}</span><span class="gold">◉ ${room.relicPrice}</span></button>` : ""}
      <button type="button" class="choice-card" id="shop-remove" ${!room.removed && run.gold >= room.removePrice && run.deck.length > 5 ? "" : "disabled"}>
        <span class="choice-glyph">✂</span><b>Card Removal</b>
        <span>${room.removed ? "Done for this visit" : "Remove a random card from your deck"}</span>
        <span class="gold">◉ ${room.removePrice}</span></button>
      <button type="button" class="choice-card" id="leave-room">
        <span class="choice-glyph">🚪</span><b>Leave</b><span>Back to the chart</span></button>
    </div>
    <div id="shop-result" class="room-result">${esc(state.message)}</div>
  </section>`;
}

function eventScreen() {
  const { room } = state;
  const ev = room.event;
  if (room.result) return `<section class="panel-screen">
    <h2>${ev.glyph} ${esc(ev.title)}</h2><p class="event-text">${esc(room.result)}</p>
    <button type="button" class="big-btn primary" id="leave-room">Back to the Chart</button></section>`;
  return `<section class="panel-screen">
    <h2>${ev.glyph} ${esc(ev.title)}</h2>
    <p class="event-text">${esc(ev.text)}</p>
    <div class="choice-row">${ev.choices.map((c, i) =>
      `<button type="button" class="choice-card" data-event-choice="${i}">
        <b>${esc(c.label)}</b><span>${esc(c.detail)}</span></button>`).join("")}
    </div></section>`;
}

function treasureScreen() {
  const { room } = state;
  return `<section class="panel-screen">
    <h2>◆ Sunken Treasure</h2>
    <p>A strongbox crusted with barnacles, still locked — but the lock is rust.</p>
    ${room.taken
      ? `<p class="event-text">You took ◉ ${room.gold} gold${room.relic ? ` and ${RELICS[room.relic].glyph} <b>${esc(RELICS[room.relic].name)}</b> — ${esc(RELICS[room.relic].text)}` : ""}.</p>
         <button type="button" class="big-btn primary" id="leave-room">Back to the Chart</button>`
      : `<button type="button" class="big-btn primary" id="open-treasure">Open the Strongbox</button>`}
  </section>`;
}

function endScreen() {
  const { run, combat } = state;
  const won = combat && combat.won && combat.kind === "boss";
  return `<section class="panel-screen end-screen">
    <h2>${won ? "👑 The Reliquary Is Yours!" : "🌊 The Tide Takes Another Keeper"}</h2>
    <p class="event-text">${won
      ? "The Mother of Wrecks sinks beneath the harbour, and every lost ship finally comes home. Mara lights the lamp one last time — for the living."
      : `Mara's lantern gutters out on floor ${run.floor}. The tower keeps her deck, her relics, and her name in the chart margin.`}</p>
    <div class="run-stats big">
      <div>Floor reached: ${run.floor}/9</div><div>Rooms cleared: ${run.roomsCleared}</div>
      <div>Enemies destroyed: ${run.kills}</div><div>Cards played: ${run.cardsPlayed}</div>
      <div>Final deck: ${run.deck.length} cards</div><div>Relics: ${run.relics.length}</div>
    </div>
    <button type="button" class="big-btn primary" id="start-btn">▶ Start a New Run</button>
  </section>`;
}

// ---- render root ----
export function render() {
  const app = document.getElementById("app");
  const screens = { title: titleScreen, map: mapScreen, combat: combatScreen,
    reward: rewardScreen, rest: restScreen, shop: shopScreen,
    event: eventScreen, treasure: treasureScreen, end: endScreen };
  const showBar = state.screen !== "title" && state.run;
  app.innerHTML =
    (showBar ? topBarHtml(state.run, state.screen) : "") +
    `<main id="screen">${(screens[state.screen] || titleScreen)()}</main>` +
    (state.overlay === "deck" ? deckOverlayHtml(state.run) : "") +
    (state.overlay === "help" ? helpOverlayHtml() : "");
  const status = document.getElementById("status");
  if (status) status.textContent = state.message || state.screen;
}

function backToMap(message = "") {
  state.screen = "map";
  state.combat = null; state.reward = null; state.room = null;
  state.message = message || "Choose the next room.";
  render();
}

// ---- input wiring (event delegation, survives re-renders) ----
document.addEventListener("click", (event) => {
  const t = event.target;
  const closest = (sel) => t.closest(sel);
  if (closest("#start-btn")) { newRun((Math.random() * 1e9) | 0); playTone("win"); render(); return; }
  if (closest("#how-btn") || closest("#help-btn")) { state.overlay = "help"; render(); return; }
  if (closest("#deck-btn")) { state.overlay = "deck"; render(); return; }
  if (closest("#overlay-close") || t.id === "overlay") { state.overlay = null; render(); return; }
  if (closest("#map-btn")) { state.overlay = null; if (state.screen !== "combat") backToMap(); else { state.message = "Finish the fight first!"; render(); } return; }
  const potionBtn = closest("[data-potion]");
  if (potionBtn) { usePotion(Number(potionBtn.dataset.potion)); return; }

  const nodeBtn = closest("[data-node-id]");
  if (nodeBtn && state.screen === "map") { playTone("play"); enterNode(nodeBtn.dataset.nodeId); return; }

  if (state.screen === "combat") {
    if (closest("#end-turn-btn")) { doEndTurn(); return; }
    const enemyEl = closest("[data-enemy-uid]");
    if (enemyEl && state.selectedCardUid !== null) {
      tryPlayCard(state.selectedCardUid, Number(enemyEl.dataset.enemyUid)); return;
    }
    const cardEl = closest(".hand .card");
    if (cardEl) { tryPlayCard(Number(cardEl.dataset.cardUid)); return; }
  }

  if (state.screen === "reward") {
    if (closest("#skip-reward-btn")) { backToMap("Deck unchanged. Onward."); return; }
    const cardEl = closest(".draft-row .card");
    if (cardEl) {
      state.run.deck.push(makeCard(cardEl.dataset.cardId));
      playTone("coin");
      backToMap(`${CARDS[cardEl.dataset.cardId].name} added to your deck (${state.run.deck.length} cards).`);
      return;
    }
  }

  if (state.screen === "rest") {
    if (closest("#rest-heal")) {
      const healed = Math.min(Math.floor(state.run.maxHp * 0.3), state.run.maxHp - state.run.hp);
      state.run.hp += healed; playTone("heal");
      backToMap(`You rest and recover ${healed} HP.`); return;
    }
    if (closest("#rest-upgrade")) {
      const up = state.run.deck.filter((c) => !c.upgraded);
      const card = up[Math.floor(state.rng() * up.length)];
      card.upgraded = true; playTone("coin");
      backToMap(`${cardLabel(card)} upgraded at the smith's fire.`); return;
    }
  }

  if (state.screen === "shop") {
    const cardEl = closest(".draft-row .card");
    if (cardEl) {
      const i = Number(String(cardEl.dataset.cardUid).replace("shop-", ""));
      const offer = state.room.offers[i];
      if (offer && !offer.sold && state.run.gold >= offer.price) {
        state.run.gold -= offer.price; offer.sold = true;
        state.run.deck.push(makeCard(offer.id));
        state.message = `Bought ${CARDS[offer.id].name}.`;
        playTone("coin"); render();
      } else { state.message = "Not enough gold."; render(); }
      return;
    }
    if (closest("#shop-relic") && state.room.relic && state.run.gold >= state.room.relicPrice) {
      state.run.gold -= state.room.relicPrice;
      state.message = `${RELICS[state.room.relic].name} is yours.`;
      gainRelic(state.room.relic); state.room.relic = null;
      playTone("coin"); render(); return;
    }
    if (closest("#shop-remove") && !state.room.removed && state.run.gold >= state.room.removePrice) {
      state.run.gold -= state.room.removePrice; state.room.removed = true;
      const removed = state.run.deck.splice(Math.floor(state.rng() * state.run.deck.length), 1)[0];
      state.message = `${cardLabel(removed)} removed from your deck.`;
      playTone("play"); render(); return;
    }
  }

  if (state.screen === "event") {
    const choiceBtn = closest("[data-event-choice]");
    if (choiceBtn) {
      const choice = state.room.event.choices[Number(choiceBtn.dataset.eventChoice)];
      state.room.result = choice.apply(state.run);
      playTone("play"); render(); return;
    }
  }

  if (state.screen === "treasure" && closest("#open-treasure")) {
    state.room.taken = true;
    state.run.gold += state.room.gold;
    if (state.room.relic) gainRelic(state.room.relic);
    playTone("coin"); render(); return;
  }

  if (closest("#leave-room")) { backToMap(); return; }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { state.overlay = null; state.selectedCardUid = null; render(); return; }
  if (state.overlay) return;
  if (state.screen === "combat" && state.combat && !state.combat.over) {
    if (event.key.toLowerCase() === "e") { doEndTurn(); return; }
    const n = Number(event.key);
    if (n >= 1 && n <= state.combat.hand.length) {
      tryPlayCard(state.combat.hand[n - 1].uid);
    }
  }
  if (state.screen === "title" && (event.key === "Enter" || event.key === " ")) {
    newRun((Math.random() * 1e9) | 0); render();
  }
});

// ---- boot: title screen, or a deterministic screenshot scene ----
const params = new URLSearchParams(location.search);
if (params.has("shot")) {
  applyShotScene(params.get("shot"), { state, newRun, enterNode, render, makeRng });
} else {
  render();
}

// Exposed for local play-testing in devtools / headless drivers.
window.Tidebound = { state, newRun, enterNode, tryPlayCard, doEndTurn, render };
