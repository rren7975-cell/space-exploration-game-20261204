# Starlight Survey

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rren7975-cell/space-exploration-game-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/rren7975-cell/space-exploration-game-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

Entry for the [best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) on make.fun.

Pilot a survey ship across a procedurally seeded star map in **Starlight Survey**, a complete 2D space exploration game. Thrust with real inertia and drift past gravity wells, hold to scan ten named worlds — a ringed gas giant, a lava world, a frozen ocean, a derelict station, a black-hole rim and more — and log every discovery. Fuel and the mission clock turn every route into a decision: scan Ferrum for ore, sell it at Aurelia Prime, buy bigger tanks, a deeper scanner or a faster engine, then chain the three mission objectives — survey three worlds, chart the anomaly, reach the Far Beacon — before the tanks run dry. The run ends in a survey summary with discoveries, credits, time bonus and a grade.

## How to run

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

**Controls:** WASD / arrow keys — thrust · Space — hold to scan · Click a planet — autopilot plots a course · P — pause · M — sound · R — restart after a run ends · 1/2/3 — buy upgrades while docked at Aurelia Prime.

Deterministic screenshots: open `?shot=start`, `?shot=play`, `?shot=discover` or `?shot=end` — each plays the real rules forward from the fixed seed and freezes on a real frame of the game.
