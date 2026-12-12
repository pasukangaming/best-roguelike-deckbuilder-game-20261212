// combat.js — the turn engine: energy, drawing, playing cards, block,
// Weak/Vulnerable/Brine, powers, relic hooks, enemy intents and end of turn.
// It mutates combat state and returns effect events for the renderer.

import { cardDef, cardLabel } from "./cards.js";
import { encounterFor, makeEnemy, currentIntent } from "./enemies.js";

export function shuffled(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function startCombat(run, kind, rng) {
  const enemies = encounterFor(kind, run.floor, rng).map((id) => makeEnemy(id, rng, run.floor));
  const combat = {
    kind, enemies, turn: 0,
    drawPile: shuffled(run.deck, rng), hand: [], discard: [], exhausted: [],
    energy: 3, maxEnergy: 3,
    block: run.relics.includes("brassCompass") ? 6 : 0,
    plating: run.relics.includes("ironKeel") ? 1 : 0,
    strength: 0, weak: 0, vuln: 0,
    powers: { reef: 0, choir: 0 },
    attacksThisTurn: 0, over: false, won: false,
    log: [],
  };
  if (run.relics.includes("tideBell")) for (const e of enemies) e.weak += 1;
  for (const e of enemies) e.intent = currentIntent(e);
  logLine(combat, kind === "boss" ? "The Mother of Wrecks rises!" :
    kind === "elite" ? "An elite guardian bars the way!" : "Enemies approach!");
  beginPlayerTurn(run, combat, rng);
  return combat;
}

export function logLine(combat, text) {
  combat.log.push(text);
  if (combat.log.length > 7) combat.log.shift();
}

export function drawCards(combat, count, rng) {
  let drawn = 0;
  while (drawn < count) {
    if (!combat.drawPile.length) {
      if (!combat.discard.length) break;
      combat.drawPile = shuffled(combat.discard, rng);
      combat.discard = [];
      logLine(combat, "Discard shuffled into the deck.");
    }
    if (combat.hand.length >= 10) break;
    combat.hand.push(combat.drawPile.pop());
    drawn++;
  }
  return drawn;
}

function beginPlayerTurn(run, combat, rng) {
  combat.turn++;
  combat.attacksThisTurn = 0;
  // Plating keeps a floor of block; turn 1 keeps any relic-granted block.
  combat.block = combat.turn === 1 ? Math.max(combat.block, combat.plating) : combat.plating;
  combat.energy = combat.maxEnergy + (combat.powers.choir ? 1 : 0);
  const extra = (combat.turn === 1 && run.relics.includes("stormLantern") ? 1 : 0)
              + (combat.powers.choir ? 1 : 0);
  drawCards(combat, 5 + extra, rng);
  for (const e of combat.enemies) if (e.hp > 0) e.intent = currentIntent(e);
}

/** Damage after Weak (attacker) and Vulnerable (defender), before Block. */
function scaledDamage(base, attackerWeak, defenderVuln) {
  let dmg = base;
  if (attackerWeak > 0) dmg = Math.floor(dmg * 0.75);
  if (defenderVuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

function damageEnemy(run, combat, enemy, rawDmg, fx, sourceLabel) {
  if (enemy.hp <= 0) return 0;
  const dmg = scaledDamage(rawDmg, combat.weak, enemy.vuln);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const dealt = dmg - blocked;
  enemy.hp -= dealt;
  fx.push({ target: enemy.uid, text: blocked && !dealt ? "Blocked" : `-${dealt}`, cls: dealt ? "dmg" : "blocked" });
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    logLine(combat, `${enemy.name} is destroyed${sourceLabel ? " by " + sourceLabel : ""}!`);
    fx.push({ target: enemy.uid, text: "☠", cls: "kill" });
  }
  return dealt;
}

function gainBlock(run, combat, amount, fx, rng) {
  if (!amount) return;
  combat.block += amount;
  fx.push({ target: "player", text: `+${amount} 🛡`, cls: "block" });
  if (combat.powers.reef > 0) {
    const alive = combat.enemies.filter((e) => e.hp > 0);
    if (alive.length) {
      const victim = alive[Math.floor(rng() * alive.length)];
      logLine(combat, `Sharp Reef bites ${victim.name}.`);
      damageEnemy(run, combat, victim, combat.powers.reef, fx, "Sharp Reef");
    }
  }
}

/** Effective energy cost, honouring the Eel Charm relic. */
export function effectiveCost(run, combat, card) {
  const def = cardDef(card);
  if (run.relics.includes("eelCharm") && def.type === "attack" &&
      combat.attacksThisTurn > 0 && combat.attacksThisTurn % 3 === 2) return 0;
  return def.cost;
}

export function cardNeedsTarget(card) {
  const def = cardDef(card);
  return !def.all && (def.dmg || def.weak || def.vuln || def.brine || def.doubleBrine);
}

/**
 * Play a hand card (optionally at a target enemy uid).
 * Returns { ok, reason, fx } — fx drives floating numbers and sounds.
 */
export function playCard(run, combat, cardUid, targetUid, rng) {
  const index = combat.hand.findIndex((c) => c.uid === cardUid);
  if (index < 0 || combat.over) return { ok: false, reason: "not in hand", fx: [] };
  const card = combat.hand[index];
  const def = cardDef(card);
  const cost = effectiveCost(run, combat, card);
  if (cost > combat.energy) return { ok: false, reason: "not enough energy", fx: [] };
  const alive = combat.enemies.filter((e) => e.hp > 0);
  let target = alive.find((e) => e.uid === targetUid) || alive[0];
  if (cardNeedsTarget(card) && !target) return { ok: false, reason: "no target", fx: [] };

  combat.energy -= cost;
  combat.hand.splice(index, 1);
  const fx = [{ sound: def.type === "attack" ? "hit" : "play" }];
  logLine(combat, `You play ${cardLabel(card)}.`);

  if (def.type === "attack") combat.attacksThisTurn++;
  if (def.energy) { combat.energy += def.energy; fx.push({ target: "player", text: `+${def.energy} ⚡`, cls: "energy" }); }
  if (def.heal) {
    const healed = Math.min(def.heal, run.maxHp - run.hp);
    run.hp += healed;
    fx.push({ target: "player", text: `+${healed} HP`, cls: "heal", sound: "heal" });
  }
  if (def.plating) { combat.plating += def.plating; fx.push({ target: "player", text: `+${def.plating} Plating`, cls: "block" }); }
  if (def.power) {
    combat.powers[def.power] += def.powerN || 1;
    fx.push({ target: "player", text: def.name, cls: "power" });
    logLine(combat, `${def.name} is now in play.`);
  }

  const targets = def.all ? alive : target ? [target] : [];
  let killedAny = false;
  for (const enemy of targets) {
    if (def.weak) { enemy.weak += def.weak; fx.push({ target: enemy.uid, text: `Weak ${def.weak}`, cls: "debuff" }); }
    if (def.vuln) { enemy.vuln += def.vuln; fx.push({ target: enemy.uid, text: `Vuln ${def.vuln}`, cls: "debuff" }); }
    if (def.brine) { enemy.brine += def.brine; fx.push({ target: enemy.uid, text: `Brine ${def.brine}`, cls: "brine" }); }
    if (def.doubleBrine && enemy.brine > 0) {
      enemy.brine *= 2;
      fx.push({ target: enemy.uid, text: `Brine ×2`, cls: "brine" });
    }
    if (def.dmg) {
      const hits = def.hits || 1;
      for (let h = 0; h < hits; h++) {
        const wasAlive = enemy.hp > 0;
        damageEnemy(run, combat, enemy, def.dmg + combat.strength, fx, def.name);
        if (wasAlive && enemy.hp <= 0) killedAny = true;
      }
    }
  }
  if (def.killEnergy && killedAny) {
    combat.energy += def.killEnergy;
    fx.push({ target: "player", text: `+${def.killEnergy} ⚡`, cls: "energy" });
  }
  if (def.block) gainBlock(run, combat, def.block, fx, rng);
  if (def.draw) { drawCards(combat, def.draw, rng); fx.push({ sound: "draw" }); }
  if (def.discardRandom && combat.hand.length) {
    const lost = combat.hand.splice(Math.floor(rng() * combat.hand.length), 1)[0];
    combat.discard.push(lost);
    logLine(combat, `${cardLabel(lost)} is rinsed away.`);
  }

  if (def.type === "power" || def.exhaust) combat.exhausted.push(card);
  else combat.discard.push(card);

  checkCombatEnd(run, combat);
  return { ok: true, fx };
}

export function checkCombatEnd(run, combat) {
  if (combat.enemies.every((e) => e.hp <= 0)) {
    combat.over = true; combat.won = true;
    logLine(combat, "Victory! The room is yours.");
  } else if (run.hp <= 0) {
    run.hp = 0;
    combat.over = true; combat.won = false;
    logLine(combat, "The tide takes another keeper…");
  }
  return combat.over;
}

/** End the player turn: enemies act on their intents, then a new turn. */
export function endTurn(run, combat, rng) {
  const fx = [];
  combat.discard.push(...combat.hand);
  combat.hand = [];
  if (combat.weak > 0) combat.weak--;
  if (combat.vuln > 0) combat.vuln--;

  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0 || combat.over) continue;
    // Brine (poison) ticks before the enemy acts.
    if (enemy.brine > 0) {
      enemy.hp -= enemy.brine;
      fx.push({ target: enemy.uid, text: `-${enemy.brine} ☣`, cls: "brine" });
      logLine(combat, `Brine eats ${enemy.name} for ${enemy.brine}.`);
      enemy.brine = Math.max(0, enemy.brine - 1);
      if (enemy.hp <= 0) { enemy.hp = 0; logLine(combat, `${enemy.name} dissolves!`); continue; }
    }
    const intent = enemy.intent || currentIntent(enemy);
    enemy.block = 0;
    if (intent.kind === "attack") {
      for (let h = 0; h < intent.hits; h++) {
        const dmg = scaledDamage(intent.dmg, 0, combat.vuln); // weak already in intent
        const blocked = Math.min(combat.block, dmg);
        combat.block -= blocked;
        const dealt = dmg - blocked;
        run.hp -= dealt;
        fx.push({ target: "player", text: dealt ? `-${dealt}` : "Blocked", cls: dealt ? "hurt" : "blocked", sound: dealt ? "hurt" : "block" });
      }
      logLine(combat, `${enemy.name} uses ${intent.label}.`);
    } else if (intent.kind === "defend") {
      enemy.block += intent.block;
      fx.push({ target: enemy.uid, text: `+${intent.block} 🛡`, cls: "block" });
      logLine(combat, `${enemy.name} braces (${intent.label}).`);
    } else if (intent.kind === "buff") {
      enemy.strength += intent.strength;
      fx.push({ target: enemy.uid, text: `+${intent.strength} Str`, cls: "buff" });
      logLine(combat, `${enemy.name} grows stronger.`);
    } else if (intent.kind === "debuff") {
      if (intent.weak) combat.weak += intent.weak;
      if (intent.vuln) combat.vuln += intent.vuln;
      fx.push({ target: "player", text: intent.weak ? "Weak!" : "Vulnerable!", cls: "debuff" });
      logLine(combat, `${enemy.name} curses you (${intent.label}).`);
    }
    enemy.intentIndex++;
    if (enemy.weak > 0) enemy.weak--;
    if (enemy.vuln > 0) enemy.vuln--;
    checkCombatEnd(run, combat);
  }

  if (!combat.over) beginPlayerTurn(run, combat, rng);
  return { fx };
}

/** Gold + card-draft reward bundle for a won room. */
export function combatRewards(run, kind, rng) {
  let gold = kind === "boss" ? 120 : kind === "elite" ? 55 + Math.floor(rng() * 25)
           : 16 + Math.floor(rng() * 14) + run.floor * 2;
  if (run.relics.includes("pearlPurse")) gold = Math.round(gold * 1.25);
  return { gold, relic: kind === "elite" || kind === "boss" };
}
