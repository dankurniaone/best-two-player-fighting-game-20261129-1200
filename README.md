# Ember Clash — a two-player fighting game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dankurniaone/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dankurniaone/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)

An entry for the [best-two-player-fighting-game-20261129-1200](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200) bounty on make.fun.

**Ember Clash** is an original two-player fighting game for local play on one
keyboard. Five spirit fighters meet across two arenas — the Moonlit Rooftops
at night and the Bamboo Grove by day: Raka the Ember Fox, Bima the Stone
Rhino, Sari the Storm Crane, Kala the Tide Frog, and Wira the Iron Pangolin.
Each has its own speed, reach, damage and special move — a dash, a ground
slam, a thrown feather, a leaping burst, or an unblockable grab that throws
the foe across the arena.

## How to play

Open `game/index.html` in a desktop browser (Chrome works best). No build
step, no network requests, everything it loads is under `game/`.

- **Title screen** — press Enter, then pick a fighter each.
- **Character select** — Player 1 cycles with `A` / `D` and Player 2 cycles
  with `←` / `→`. Enter starts the fight. Each card shows the fighter's
  moves and damage, and the hovered fighter's blurb.
- **The fight** — best of 3 rounds, 60-second timer, first to 2 round wins
  takes the arena. Landing hits builds meter; at 50% or more, the special
  move is ready. Hits chained inside a short window build a combo counter
  with a damage total, and a foe launched by a slam, a leap or a grab can
  be juggled in the air. Matches alternate arenas, and the CPU opponent
  sharpens every round player one wins.

| | Move | Jump | Block | Punch | Kick | Special |
|---|---|---|---|---|---|---|
| **Player 1** | `A` / `D` | `W` | `S` | `F` | `G` | `H` |
| **Player 2** | `←` / `→` | `↑` | `↓` | `K` | `L` | `;` |

`M` mutes the sound, `R` starts a rematch after a match ends. Blocking
cuts an incoming hit down to chip damage, but a grab goes straight through
a guard. Sounds are synthesized live with WebAudio — no audio files.

## The fighters

| Fighter | Style | Special |
|---|---|---|
| **Raka** — Ember Fox | Fast, light hits | Foxfire Dash — dashes straight through a guard |
| **Bima** — Stone Rhino | Slow, heavy hits | Quake Slam — shakes the whole arena |
| **Sari** — Storm Crane | Longest reach | Gale Feather — throws a storm feather across the arena |
| **Kala** — Tide Frog | Highest jump | Bubble Burst — leaps up and crashes down |
| **Wira** — Iron Pangolin | Armoured grappler | Iron Roll Grab — unblockable up close, throws the foe |

## The arenas

- **Moonlit Rooftops** — lantern-lit rooftops under a big moon, drifting
  embers, city skyline behind the fence.
- **Bamboo Grove** — bright daylight, bamboo stalks, sun rays, stone floor.
  Matches alternate between the two, so a rematch never looks the same.

## Layout

- `game/index.html` — the page; loads the scripts below in order.
- `game/src/config.js` — arena constants, the two stages, the five fighters.
- `game/src/audio.js` — WebAudio synth for hits, jumps, specials, the grab
  and the KO.
- `game/src/input.js` — keyboard state for both players at once.
- `game/src/engine.js` — the fight: movement, attacks, blocking, meter,
  combos, juggles, the grab, the CPU difficulty curve, rounds, timer, KO,
  plus a headless full-match simulation.
- `game/src/render.js` — canvas drawing: two arenas, fighters, HUD with the
  combo counter, all screens.
- `game/src/shots.js` — fixed screenshot scenes (`?shot=fight|title|ko|select`,
  `?p1=` / `?p2=` pick fighters, `?stage=` picks the arena).
- `game/src/main.js` — the 60fps loop, screen flow, arena alternation.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` (Node 22, standard library only).
- `screenshots/` — four real renders of the game's own code in a browser.

## License

MIT — see [LICENSE](LICENSE).
