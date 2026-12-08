# Sunset Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/xxintt/soccer-game-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/xxintt/soccer-game-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original 5-a-side soccer game for the make.fun
"Make the best soccer game" bounty. Pure HTML5 / 2D canvas, no libraries,
no network requests — every file it loads lives under `game/`.

## Play

Open `game/index.html` in a desktop browser. Serve it with any static
server, e.g. `python3 -m http.server` inside `game/`.

- **Azure Coast (blue, you)** vs **Crimson Harbor (red, AI)**
- 2-minute match, first to 3 goals ends it early, then a full-time screen.
- **WASD / arrows** — move · **Shift** — sprint (drains stamina, shown under
  your gold ring) · **Space** — shoot (aim with up/down or the mouse) ·
  **X or mouse click** — pass toward a teammate / toward the click ·
  **P** — pause · **R** — play again after full time.
- AI teammates hold shape and make support runs; opponents chase, press,
  tackle and shoot; both keepers guard their line and rush a close ball.
- Goals trigger a crowd eruption: confetti, jumping stands, a synthesized
  cheer and whistle (WebAudio, no audio files).

## Layout

- `game/index.html` — page shell, loads the modules.
- `game/src/config.js` — pitch geometry, teams, tuning numbers.
- `game/src/audio.js` — synthesized sounds (kick, pass, whistle, cheer).
- `game/src/input.js` — keyboard + mouse input.
- `game/src/physics.js` — ball/player movement, walls, goals, shots.
- `game/src/ai.js` — chasers, markers, keepers, support runs.
- `game/src/render.js` — pitch, stands, crowd, players, HUD, overlays.
- `game/src/game.js` — match state machine (menu, playing, goal, ended).
- `game/src/main.js` — bootstrap and frame loop.
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — 4 real renders taken in headless Chrome from the game
  itself: live play (cover), kick-off menu, a goal celebration, full time.

## Verify

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # run twice; both runs must write identical bytes
```
