// shots.js — deterministic screenshot scenes (?shot=cover|map|reward|boss).
// Each scene drives the real engine (real combat, real map, real draft) into
// a rich mid-run state so screenshots show the game at its most complete.

import { makeCard } from "./cards.js";
import { startCombat, logLine } from "./combat.js";
import { makeEnemy, currentIntent } from "./enemies.js";

/** A believable mid-run: drafted deck, relics, gold, chart progress. */
function midRunState(state, newRun, floor) {
  newRun(20261213);
  const run = state.run;
  run.deck = [
    ...run.deck,
    makeCard("undertow"), makeCard("saltWard", true), makeCard("bellToll"),
    makeCard("pressure"), makeCard("brineVenom"), makeCard("sharpReef"),
    makeCard("eelCoil"), makeCard("glassFloat"),
  ];
  run.relics = ["brassCompass", "coralHeart", "tideBell"];
  run.maxHp = 82; run.hp = 61; run.gold = 143; run.floor = floor;
  run.roomsCleared = floor - 1; run.kills = 7;
  run.potions = [
    { id: "heal", name: "Kelp Tonic", glyph: "🧪", text: "Heal 14 HP." },
    { id: "energy", name: "Storm Phial", glyph: "⚗", text: "Gain 2 Energy and draw 2." },
  ];
  // Walk a plausible path up the chart to the current floor.
  let node = run.map[0][0];
  for (let f = 1; f < floor; f++) {
    node.done = true;
    const nextId = node.next[0];
    node = run.map.flat().find((n) => n.id === nextId) || run.map[f][0];
  }
  run.currentNodeId = floor > 1 ? run.map[floor - 2][0].id : null;
  return run;
}

function forceCombat(state, kind, enemyIds, handIds, tweak) {
  const run = state.run;
  const combat = startCombat(run, kind, state.rng);
  combat.enemies = enemyIds.map((id) => makeEnemy(id, state.rng, run.floor));
  for (const e of combat.enemies) e.intent = currentIntent(e);
  combat.hand = handIds.map((id) => makeCard(id.id || id, !!id.up));
  combat.drawPile = run.deck.slice(0, 9);
  combat.discard = run.deck.slice(9, 15);
  combat.exhausted = [makeCard("moonTide")];
  combat.turn = 3;
  combat.log = [];
  if (tweak) tweak(run, combat);
  for (const e of combat.enemies) e.intent = currentIntent(e);
  state.combat = combat;
  state.screen = "combat";
  state.message = "";
}

export function applyShotScene(name, { state, newRun, render }) {
  if (name === "cover") {
    const run = midRunState(state, newRun, 4);
    run.currentNodeId = run.map[3][0].id;
    run.map[3][0].done = true;
    forceCombat(state, "battle", ["acolyte", "eel"],
      [{ id: "pressure" }, { id: "saltWard", up: true }, { id: "bellToll" },
       { id: "brineVenom" }, { id: "gaffHook" }],
      (run2, combat) => {
        combat.energy = 2; combat.block = 9; combat.plating = 1;
        combat.powers.reef = 2;
        combat.enemies[0].hp = 17; combat.enemies[0].brine = 4; combat.enemies[0].vuln = 2;
        combat.enemies[0].intentIndex = 3; // Wave Spear 11
        combat.enemies[1].hp = 13; combat.enemies[1].weak = 1; combat.enemies[1].block = 5;
        combat.enemies[1].intentIndex = 0; // Twin Bite
        logLine(combat, "You play Sharp Reef. The reef remembers.");
        logLine(combat, "Brine eats Brine Acolyte for 4.");
        logLine(combat, "Lantern Eel is Weak — its bites land softer.");
      });
  } else if (name === "map") {
    const run = midRunState(state, newRun, 4);
    state.screen = "map";
    state.message = "Floor 4 reached. Pick a glowing room: elites ♜ guard relics, rest 🔥 heals, every path ends at the boss.";
    void run;
  } else if (name === "reward") {
    const run = midRunState(state, newRun, 6);
    run.currentNodeId = run.map[5][0].id;
    run.map[5][0].done = true;
    run.relics.push("stormLantern");
    state.reward = { gold: 68, cards: ["leviathan", "stormChoir", "anchorDrop"],
                     relic: "stormLantern", potion: null };
    state.screen = "reward";
  } else if (name === "boss") {
    const run = midRunState(state, newRun, 9);
    run.hp = 47; run.gold = 88;
    run.deck.push(makeCard("leviathan"), makeCard("drownedKing"));
    run.relics.push("eelCharm", "stormLantern");
    run.currentNodeId = run.map[8][0].id;
    run.map[8][0].done = true;
    forceCombat(state, "boss", ["leviathan"],
      [{ id: "leviathan" }, { id: "drownedKing" }, { id: "glassFloat" },
       { id: "undertaker" }, { id: "brace", up: true }],
      (run2, combat) => {
        combat.energy = 3; combat.block = 12; combat.turn = 4;
        combat.powers.choir = 1; combat.powers.reef = 2;
        combat.enemies[0].hp = 58; combat.enemies[0].brine = 6;
        combat.enemies[0].vuln = 3; combat.enemies[0].strength = 3;
        combat.enemies[0].intentIndex = 4; // Hull Breaker
        logLine(combat, "Storm Choir hums. +1 Energy, draw 1.");
        logLine(combat, "The Mother of Wrecks gathers every sunken hull…");
      });
  } else {
    state.screen = "title";
  }
  render();
}
