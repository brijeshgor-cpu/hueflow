# Changelog

Versions go up by 0.1 with every update (v1.1, v1.2 …); the number shows at the bottom of Home and in Settings.

## v1.4 — 2026-12-21

- Offline: HueFlow now clears only its own older caches (`hueflow-…`) when it updates, and reads only from its own
  cache. It no longer deletes the offline copies of other BG Studios apps on the same site. Saves and scores are untouched.

## v1.3 — 2026-12-21

- Leaderboard: if you're outside the top 100, your own row is shown under the list with your nickname, rank, moves
  and time (it said "You: #rank").

## v1.2 — 2026-12-21

- The daily streak on Home now has a flame: orange while your streak is alive, grey at zero.

## v1.1 — 2026-12-21

New Home screen.

- Compact header with your daily streak; a greeting by time of day.
- The Play card previews the level you're about to play (or the game you left, with how much is sorted), its colours and
  moves, and your progress through the current set of levels.
- The Daily card shows your worldwide rank, the top 3 with your row highlighted, and a countdown to the next puzzle;
  before you play, how many have played and the best score. If you finished without posting, it offers to post.
- One-tap tiles for Zen, Rush, Mystery and Weekly (with this week's progress), and four stat tiles that open Your Flow.

## v1.0 — 2026-12-21

Version numbers start here: v1.0 is everything up to 0.3.0 below (the game, smoother pouring and the global Daily
leaderboard), now with its version shown at the bottom of Home and in Settings.

## 0.3.0 — 2026-12-21

Global Daily Flow leaderboard.

- Finish your first (official) Daily Flow run and post it to a worldwide board for that day under a nickname. Ranked
  by fewest moves, then fewest hints, then time; Perfect Pours get a ◆.
- Results are checked: the game records your pours, undos, restarts and "back to last solvable" steps, and the server
  replays them on the same puzzle. The time must fit the signed start time. Practice runs aren't posted.
- A nickname is claimed by the first device that posts with it; the device keeps a private key for it.
- Leaderboard page with Today and Yesterday, your row highlighted; a link on the Daily card and in Game modes. Your
  rank goes into the share text.
- Server: a Cloudflare Worker with KV (`worker/`), with the Daily puzzles pre-built to the end of 2028.

## 0.2.0 — 2026-12-21

Smoother, cosier pouring.

- Pour redrawn on a canvas as one continuous motion: the bottle glides over on a gentle arc, tips until the surface
  reaches the lip, and tips further as it empties. The liquid stays level inside the tilting bottle, the stream curves
  down, and the target fills in step with the source draining. The bottle then glides home with a small settling wobble.
- Input unlocks as soon as the liquid lands; the return glide doesn't block the next move.
- Springier selection lift, softer invalid-move wobble, seal pop with a soft glow, the cap drops into place, completed
  bottles take an accent outline, and the bottles do a little wave when a puzzle is solved.
- Sounds: a soft run of bubbles for the length of the pour, rising in pitch as the bottle fills; warmer seal and finish
  chimes.
- Fixed: the liquid's surface layer shared a class name with the header row and was forced to 48 px tall, so the top
  layer could look taller than the others.

## 0.1.0 — 2026-12-21

First playable release, covering phases 1–4 of the brief and most of phase 5.

- Core: tap-to-pour rules (consecutive top run, partial pours, capacity), auto-sealing, win detection, unlimited undo
  that keeps the real move count, restart, autosave after every move, resume per mode.
- Animation: lift on select, move-tilt-stream-return pour (≈470 ms standard, ≈250 ms fast), reduced-motion mode, input
  locked during a pour, seal cap pop, short completion sparkle.
- Generator: seeded deal plus forward validation by the solver; difficulty from solution length, colours, random-play
  dead-end rate, misleading first moves and mechanics; spec relaxation and a verified fallback layout.
- Solver: A* with an admissible, consistent heuristic (optimal), weighted A* for speed, BFS cross-check, symmetry
  reduction, node budgets (deterministic across devices); "unknown" is never reported as unsolvable.
- Hints: source → destination → explanation → optional "Pour it"; dead-end banner with Undo / Back to last solvable /
  Restart.
- Modes: Classic, Zen, Daily Flow (date-seeded, practice replays, streaks, share), Weekly challenge (5 puzzles, rating),
  Mystery, Precision (Relaxed / Tight / Perfect limits from a proven optimum), Rush (1, 3, 5 minutes), Survival (3 lives),
  Expert (from Classic level 26), 7 Collections of 12.
- Mechanics: mystery layers, locked (seal a colour, seal n bottles, empty a bottle), linked, variable capacity (2–6),
  restricted, fragile, one-way.
- Perfect Pour scoring, stars, Your Flow statistics per mode and difficulty, 12 achievements, 10 palettes and 5 bottle
  styles unlocked by play (Clear and Monochrome always available).
- Accessibility: symbols on layers, colour-blind palette, never colour-only status, keyboard play, aria labels and live
  announcements, 44 px+ targets.
- PWA: manifest, icons, offline service worker.
- Tests: 45 unit/integration checks including 10,000 generated puzzles; 29 browser checks.
