# Kepler Drift — A Deep-Range Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/achields/best-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/achields/best-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Kepler Drift** is a complete, original 2D space exploration game that plays offline in a desktop browser from static files. Pilot the survey ship *Kepler Drift* across a procedurally generated sector: chart seven worlds, scan their sites for Helium-3, ore, survey data and bio samples, dodge asteroid belts, outrun pirate drones, refuel at stations, and jump the warp gate when the sector is fully surveyed.

## Play it

Serve `game/` with any static server and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

No network request, no build step — every file the game loads lives under `game/`.

## Controls

- **WASD / arrow keys** — thrust (with real drift and inertia)
- **Mouse** — aim the cannon; **click / Space** — fire
- **E** — scan a nearby survey site (hold position while the ring closes)
- **P** — pause · **M** — sound on/off

## The game

- **A map worth exploring**: a 6400×4200 sector with a star, seven named planets, two refuel stations, asteroid belts, drifting anomalies and a warp gate, all seeded (`?seed=N` rebuilds the same sector).
- **Fuel is a decision**: thrust burns fuel; fuel cells and stations refill it. Run dry and you drift.
- **Scanning is the job**: each planet carries survey sites. Get close, press E, and the scan pays out resources, credits and a log line.
- **Threats**: pirate drones chase and shoot; asteroids damage the hull on impact.
- **Depth**: surveying every site opens the warp gate to a harder next sector, keeping your haul and credits. The mission log records every discovery.
- **Feel**: engine flame and particles, scan rings, discovery toasts, a live minimap, off-screen markers to the nearest unsurveyed site, and synthesized WebAudio blips (no audio files).

## Screenshots

Four real renders of the game's own code in Chrome: the title screen, mid-flight survey, a scan in progress, and the sector-complete jump. See `screenshots/`.

## Enter it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's vendored `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=teqwg811&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
