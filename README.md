# Lockpick Mechanic Prototype

Playtest prototype for a tabletop **Lockpicking System** used during heists and infiltration scenarios. Roll colored pin dice, apply skill modifiers, fix pins over multiple attempts, and manage noise pressure before the scene escalates.

**Live demo:** [kinesistrap.github.io/lockpick-mechanic-prototype](https://kinesistrap.github.io/lockpick-mechanic-prototype/)

**Design document:** [lockpicking_system.md](./lockpicking_system.md)

---

## What this repo is

This project has two parts:

1. **Web playtest UI** — interactive prototype with animated D6 dice, preset locks, modifier resolution, and a session log. Intended for solo playtesting or running at the table on a laptop/tablet.
2. **Monte Carlo simulator** — automated balance runs across difficulty, skill level, and noise threshold combinations.

The implementation follows the GDD in `lockpicking_system.md`. The current prototype uses a simplified noise model for playtesting (see [Prototype notes](#prototype-notes)).

---

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### Other commands

| Command | Description |
|---|---|
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run simulate` | Run Monte Carlo balance simulation (1000 games by default) |
| `npm run simulate -- 5000 --seed=42` | Custom game count and RNG seed |

### Production build (GitHub Pages path)

```bash
VITE_BASE_PATH="/lockpick-mechanic-prototype/" npm run build
```

---

## How to play (prototype)

1. Choose a lock from the adventure book presets and set **Lockpicking skill** (0–3).
2. **Roll dice** — all unresolved lock dice plus all modifier dice.
3. **Check matches** — pins that hit their target value are fixed automatically.
4. **Apply modifier effects** — each modifier die once per attempt (see GDD table).
5. If the lock is still closed, the attempt fails; noise accumulates based on the lock's **noise threshold**.
6. Continue or stop. Fixed pins never roll again.

### Preset locks

| Lock | Difficulty | Pins | Noise threshold |
|---|---|---:|---:|
| Lock #17 | Easy | 3 | 2 |
| Lock #4 | Medium | 4 | 2 |
| Safe #31 | Hard | 5 | 1 |
| Chest #9 | Easy | 3 | 3 |

### Modifier dice (D6)

| Roll | Effect |
|---:|---|
| 1 | No effect |
| 2 | Adjust 1 unresolved lock die by ±1 |
| 3 | Re-roll all unresolved lock dice |
| 4 | Adjust up to 2 unresolved lock dice by ±1 each |
| 5 | Fix 1 unresolved pin |
| 6 | Fix 1 unresolved pin + adjust 1 other die by ±1 |

Full rules, flow, and design goals are in [lockpicking_system.md](./lockpicking_system.md).

---

## Monte Carlo simulation

The simulator runs headless games using a **greedy modifier strategy** (strongest effects first, optimal pin targets). It reports average **noise**, percentiles, and breakdowns by:

- lock difficulty (easy / medium / hard)
- skill level (0–3)
- noise threshold
- difficulty × skill matrix

Example output:

```bash
npm run simulate -- 1000 --seed=42
```

Use this to tune skill curves, noise thresholds, and lock difficulty before physical playtests.

---

## Project structure

```
├── lockpicking_system.md    # GDD — source of truth for the subsystem
├── index.html
├── src/
│   ├── game.js              # Core rules: rolls, pins, modifiers, noise
│   ├── main.js              # Playtest UI
│   ├── dice.js              # D6 rendering and roll animation
│   ├── simulation.js        # Monte Carlo engine
│   └── styles.css
├── scripts/
│   └── run-simulation.js    # CLI entry point for balance runs
└── .github/workflows/
    └── deploy-pages.yml     # GitHub Pages deployment
```

---

## Prototype notes

Differences from the full GDD implementation:

| GDD | Prototype |
|---|---|
| **Lock Pressure** tracker per lock | Simplified: each failed attempt increments a fail counter |
| Lock Pressure → Scene Noise at threshold | `noise = floor(failedAttempts / noiseThreshold)` |
| Scene Noise consequences | Not simulated — noise is counted only, for balance metrics |
| Failure condition variants | All presets use the default pressure model above |

These simplifications keep the playtest loop fast and make Monte Carlo output easy to read. Scene noise integration is planned for a future iteration.

---

## Deployment

Pushes to `main` trigger GitHub Actions ([deploy-pages.yml](./.github/workflows/deploy-pages.yml)) and publish to GitHub Pages.

---

## Status

**Version 0.1 — Playtest Ready**

Open design questions and balance targets are listed in the [Open Questions](./lockpicking_system.md#open-questions) and [Current Balance Notes](./lockpicking_system.md#current-balance-notes) sections of the GDD.
