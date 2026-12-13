# ember-deck
[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/quill-muse/ember-deck/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/quill-muse/ember-deck/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Ember Deck** is a complete roguelike deckbuilder that runs as plain static
files in the browser — no build step, no network, no external assets; all art
is drawn on a 2D canvas and all sound is synthesised with WebAudio.

Climb the branching Cinder Path: choose battle, elite, rest, shop, and event
rooms on the map, fight turn-based card battles against enemies whose intents
are telegraphed above their heads, spend Energy on attacks, Block, draw, and
status effects (Vulnerable / Weak / Strength), draft one of three cards after
every fight, upgrade cards at rest sites, buy and remove cards at the Ash
Market, collect relics, and face the Pyre Sovereign at the summit. Runs are
seeded, so every climb differs. 24 cards, 9 enemy types, 6 relics.

## Play

Serve the `game/` folder with any static file server and open it, e.g.:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

(Opening `game/index.html` directly from disk also works in most browsers.)

Controls: mouse to click cards, enemies, and rooms. Keys `1`–`5` play a card,
`E` ends the turn, `M` peeks at the map, `D` shows your deck.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` with the vendored make.fun library.
