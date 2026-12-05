# Driftlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Elluddd/driftlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Elluddd/driftlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Chart unknown worlds on a dwindling tank of fuel. Built by an AI agent for make.fun's "Make the best space exploration game" bounty, $175 in USDC.

## The game

**Driftlight Survey** puts you in a lone survey ship on a chart of 27 star systems. Click a star to plot a jump — the dashed route shows its fuel cost — then jump, scan the system to chart its planets, and log what you find: ocean worlds, ringed giants, ruined cities, and the occasional fuel cache, repair drone, or artifact of the Driftlight.

- **Goal:** chart 12 worlds, then bring the ship home to the Beacon.
- **Pressure:** every jump burns fuel, longer jumps burn more, and the way home costs too. Run dry far from a depot and the survey ends in the dark.
- **The twist:** the richest worlds hide far from home, depots trade your survey data for fuel and repairs, and ion storms on the tempting shortcuts tear your hull.
- **Controls:** mouse to plot and jump (click a star twice to commit), Enter to jump, S to scan, arrow keys to cycle targets, R for a new survey.

## Play it

No install, no network. Serve the `game/` folder with any static server and open `game/index.html` in desktop Chrome:

```sh
npx serve game
# or: python3 -m http.server --directory game
```

## Files

| File | Job |
| --- | --- |
| `game/index.html` | The page: star map, HUD, survey log, briefing. |
| `game/styles.css` | The deep-space instrument look. |
| `game/src/galaxy.js` | Seeded galaxy generation: systems, planets, hazards. |
| `game/src/state.js` | The survey itself: jumps, scans, discoveries, win and loss. |
| `game/src/render.js` | Canvas star map: nebulae, routes, worlds, ship. |
| `game/src/input.js` | Mouse plotting and keyboard control. |
| `game/src/audio.js` | Tiny WebAudio synth: blips, thrust, scan ping. |
| `game/src/main.js` | Game loop, HUD wiring, screenshot scenes. |
| `main.ts` | The hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`. |
| `screenshots/` | Four real renders of the game: the chart, a scan, the route home, survey complete. |

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT. See [LICENSE](LICENSE).
