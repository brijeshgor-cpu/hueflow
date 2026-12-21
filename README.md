# HueFlow

*Find order in colour.*

A calm, strategic colour-sorting puzzle for phones, tablets and desktops. Pour liquid between glass bottles until each
holds a single colour, and try to do it in the verified minimum number of moves: a **Perfect Pour**.

Plain HTML, CSS and JavaScript (ES modules), no build step, no dependencies, no backend. Works offline as a PWA.

## Run it

```sh
python3 -m http.server 8765      # any static server works
open http://localhost:8765/
```

GitHub Pages: Settings → Pages → Deploy from a branch → `main` / root. The service worker (`sw.js`) caches
everything after the first visit.

## What's in it

| Area | Status |
| --- | --- |
| Core sorting rules, pour animation, undo, restart, hints, save/resume | Done |
| Classic (unlimited levels, tiers 1–200+), Zen, Daily Flow, Weekly challenge | Done |
| Mystery, Precision, Rush, Survival, Expert, 7 Collections | Done |
| Mystery layers, locked, linked, variable-capacity, restricted, fragile, one-way bottles | Done |
| Perfect Pour rating, Your Flow statistics, 12 achievements, 10 palettes, 5 bottle styles | Done |
| Accessibility: symbols, colour-blind palette, reduced motion, keyboard, screen-reader labels | Done |
| Online leaderboards | Not built: results are local; the share text and data model are ready for it |

## Code map (`js/`)

| File | System |
| --- | --- |
| `engine.js` | Game state and move validation: the single rule set |
| `solver.js` | A* / BFS solver, dead-end detection, hints |
| `generator.js` | Seeded puzzle generator, difficulty measures, per-mode specs |
| `rng.js` | Seeded random numbers |
| `render.js` | Bottle and liquid rendering, pour animation |
| `themes.js` | Palettes, symbols, bottle shapes |
| `score.js` | Perfect Pour rating, statistics, achievements, daily dates, share text |
| `store.js` | Versioned save format and migration |
| `audio.js` | Synthesised sounds, haptics |
| `worker.js` | Web Worker for generation, hints and checks |
| `app.js` | Screens, game modes, input |

## Tests

```sh
node tests/run.mjs          # rules, mechanics, solver, 10,000 generated puzzles, scoring, saves, timings
node tests/e2e.cjs          # browser checks (needs Playwright and the static server above)
```

See `CHANGELOG.md` and `docs/DECISIONS.md`.
