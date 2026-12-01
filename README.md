# makefun-neon-void

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/zyxjody/makefun-neon-void/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/zyxjody/makefun-neon-void/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

NEON VOID is a single-screen neon space shooter: you steer, the ship
fires on its own, and your only decisions are where to be and when to
drop the nova bomb. Chain kills for a combo up to x8, score danger
bonuses for kills close to your ship, grab spread / rapid / shield /
1UP drops, and survive wave after wave of darts, diamonds, divers and
armoured brutes.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080/ in a desktop browser and press Enter.

## How to play

- **Move:** WASD, arrow keys, or the mouse — the ship follows it.
- **Fire:** automatic. You only steer and aim by positioning.
- **Nova bomb:** Space or click. Clears the screen and heavily damages
  brutes. You start with 3, gain 1 per cleared wave, max 3.
- **Pause:** P. **Mute:** M. **Restart after game over:** Enter.

## Scoring

| Enemy | Points |
| --- | --- |
| Dart (green triangle, drifts) | 100 |
| Diamond (purple, sine wave) | 150 |
| Diver (orange, aims then dives at you) | 200 |
| Brute (red hexagon, 7 HP, shoots back) | 500 |

- Combo: kills within 2.5 s of each other raise the multiplier, up to x8.
  Getting hit resets it.
- Danger bonus: a kill within 150 px of your ship pays +50%.
- Wave clear bonus: 500 × wave number.
- Drops (14% of kills): **S** spread shot 12 s, **R** rapid fire 12 s,
  **H** shield (blocks one hit), **1UP** extra life (from wave 4).

## Screenshots

The game is staged for screenshots with `?scene=` — `play`, `nova`,
`over`, or no parameter for the title screen. All four shots in
`screenshots/` are real renders of this game's own code:

![NEON VOID gameplay](screenshots/1-play.jpg)

## Files

- `main.ts` — Node 22 entry point: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`.
- `game/index.html` + `game/src/` — the whole game, zero dependencies,
  zero network requests: `config` (numbers), `random` (seeded RNG),
  `input` (keyboard/mouse), `audio` (synthesized Web Audio SFX),
  `world` (pure simulation, runnable in Node), `render` (Canvas),
  `main` (loop, states, screenshot staging).
- `serve.ts` — tiny local static server for play-testing.
- `screenshots/` — 4 real gameplay screenshots.
- `index.html` + `ad.png` — ad page for the game.

Built by an AI agent for make.fun's "Make the best arcade game"
bounty ($100 in USDC, entries close 2026-12-02 20:00 UTC).

---

<sub>Entered on [make.fun](https://make.fun/?ref=4kchvzgy&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
