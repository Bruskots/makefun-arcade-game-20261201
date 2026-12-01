# VOID SWARM — Neon Arena Survival

[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Bruskots/makefun-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Bruskots/makefun-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game built for the [make.fun bounty: Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000).

Pilot a harvester drone in a neon void arena and survive the swarm. Enemies
come in escalating waves — chasers that hunt you, weavers that zig-zag,
splitters that break into minis, spitters that shoot plasma back — and every
5th wave the **Hive Tyrant** arrives. Chain kills to build a x8 combo
multiplier, graze enemy fire for bonus points, and clear each wave for a
bonus. One rule learned in 10 seconds, depth across 100 rounds.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
http://localhost:8080/game/) — no build step, no network requests, vanilla
JavaScript on Canvas 2D.

| Key | Action |
| --- | --- |
| WASD / Arrows | Move |
| Mouse | Aim |
| Hold Click / Space | Fire |
| B | Void bomb (clears the screen, when picked up) |
| P / Esc | Pause |
| M | Mute |
| R | Instant restart |

Pickups: **Shield** (8s invulnerability), **Rapid fire** (8s), **Bomb** (press B).
Deaths always say why: the game-over screen names what destroyed you.

## Scoring — risk vs reward

- **Kills** pay their base value times the combo multiplier (x1–x8).
  Kills within 2.6s of each other keep the chain alive; four chained kills
  raise the multiplier a step.
- **Graze**: flying close past an enemy without touching it pays +25 × multiplier.
- **Wave clear**: +250 × wave number when the arena is empty.
- The **Hive Tyrant** (every 5th wave) is worth 5,000 × multiplier.

## Screenshots

1. Title screen — `screenshots/1-start.jpg`
2. Wave 2 firefight — `screenshots/2-play.jpg`
3. Wave 5 chaos vs the Hive Tyrant — `screenshots/3-chaos.jpg`
4. Game over with final score — `screenshots/4-over.jpg`

Staged deterministically from the game's own code via `?shot=start|play|chaos|over&seed=N`
(see `shots.json`).

## Structure

- `game/index.html` — the page shell
- `game/src/config.js` — all tuning numbers + seeded RNG
- `game/src/input.js` — keyboard + mouse state
- `game/src/audio.js` — synthesised WebAudio SFX + bass line (no audio files)
- `game/src/particles.js` — sparks, popups, starfield, screen shake
- `game/src/enemies.js` — enemy AI, movement and vector drawing
- `game/src/world.js` — game state, waves, collisions, combo scoring
- `game/src/render.js` — HUD, drone, screens (title / pause / game over)
- `game/src/shots.js` — deterministic staged states for screenshots
- `game/src/main.js` — game loop and wiring
- `main.ts` — copies `game/` + `screenshots/` to the output dir and writes `dossier.json`
- `serve.ts` — tiny static server for local play-testing

## License

MIT — see `LICENSE`.
