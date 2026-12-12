# Tidebound Reliquary 🌊

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/pasukangaming/best-roguelike-deckbuilder-game-20261212/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/pasukangaming/best-roguelike-deckbuilder-game-20261212/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

An original **roguelike deckbuilder** for the make.fun bounty
["Make the best roguelike deckbuilder game"](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).

Climb the flooded Reliquary tower as Mara, the tide-keeper: pick rooms on a
branching chart (battles, elites, rests, shops, events, treasure), fight with
a deck you draft card by card, read enemy **intent chips** before they hit,
collect relics and potions, and face the **Mother of Wrecks** on floor 9.
Death is permanent; every run redraws the chart, the draft and the relics.

## Play

Static files, no build step, no network:

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static HTTP server.

- **Mouse:** click a card, then click an enemy to target it. Click glowing
  rooms on the chart to enter them.
- **Keyboard:** `1`–`9` select/play a card, `E` ends the turn, `Esc` closes
  overlays.
- Energy refills each turn; Block absorbs damage; Weak / Vulnerable / Brine
  (poison) and powers like Sharp Reef and Storm Choir reward planning.

## Structure

- `game/index.html` + `game/styles.css` — page shell and the deep-sea look.
- `game/src/cards.js` — every card, the starter deck, relics, draft rolls.
- `game/src/enemies.js` — enemy stats, painted SVG bodies, intent patterns.
- `game/src/run-map.js` — the branching 9-floor room chart.
- `game/src/combat.js` — the turn engine (energy, block, statuses, powers).
- `game/src/render.js` — DOM rendering: cards, intent chips, map, top bar.
- `game/src/effects.js` — floating damage numbers, shake, synth blips.
- `game/src/main.js` — game state and screens (title/map/combat/reward/…).
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover` etc.).
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.

Screenshots in `screenshots/` are real renders of the game in a browser.
MIT licensed (see `LICENSE`).
