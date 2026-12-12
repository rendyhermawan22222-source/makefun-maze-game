# TIDEMARK LABYRINTH — flood the channels, ride the tide home

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/rendyhermawan22222-source/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/rendyhermawan22222-source/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

The drowned city of Vesskar floods street by street, cell by cell, from its
sea inlets. You are the lantern-runner: cross each district's maze to the coral
exit beacon before the tide fills it — working sluice gates to redraw which
streets drown, spending brass keys on tide gates, carrying relics for
multiplied score or banking them safe at shrines, escorting lantern-keepers,
and dodging the brass-masked wardens who hunt by the corridors.

**12 flooded districts · 96 brass keys · 42 tide gates · 40 sluices · 81 relics
· 30 lantern-keepers · 36 wardens · 9 perks · 12 feats · 3 difficulties + endless**

## How to play

- **WASD / arrow keys** — run; **mouse click** — brass dotted path walks you there
- **E** beside a sluice wheel — shut/open it: water cannot pass a shut sluice
- **P** pause · **H** help · **M** mute · **R** restart district · **1–3** pick a perk

The run is timed and counted on screen: tide gauge and % flooded, time, steps,
keys, gates, relics carried, keepers saved, map % charted — and the score
formula itself: `(banked + carried × 120 × multiplier) × difficulty`, plus
escape, tide-beaten, never-wet and map-revealed bonuses in the ledger.

Carried relics multiply (n relics bank for n × 120 × (n+1)) but sink if the
flood empties your breath or a warden catches you. Bank at a mint shrine, or
carry them out the beacon. The fog-of-war chart fills as you explore; the
exit beacon is always marked, worth reaching, and worth reaching dry.

## Layout

- `game/index.html` — the page and canvas
- `game/src/config.js` — districts, difficulties, perks, feats, scoring
- `game/src/random.js` — seeded RNG (a `?seed=N` city always drowns the same)
- `game/src/maze.js` — braided maze generation, BFS pathfinding, placement
- `game/src/flood.js` — the tide simulation: inlets, sluice-barred spread, depth
- `game/src/wardens.js` — patrol beats, sight lines, BFS hunting
- `game/src/world.js` — run rules: movement, breath, carry-or-bank, perks, feats
- `game/src/render.js` — canvas art: maze, flood, HUD, minimap, screens
- `game/src/audio.js` — synthesised WebAudio (no audio files)
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=…&seed=7`)
- `game/src/main.js` — boot, keyboard + mouse, fixed-step loop
- `main.ts` — hands the game in: copies `game/` + `screenshots/`, writes the dossier

## Play it

```sh
node serve.ts   # http://localhost:8080
```

Screenshots are real renders of the game's own code, staged by
`game/src/shots.js` with `?shot=play|chart|perk|ledger&seed=7`.

## Licence

MIT — see `LICENSE`.
