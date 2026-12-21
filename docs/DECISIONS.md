# Technical decisions

1. **One rule set.** `engine.js` is the only place rules live. The solver, generator, hints and UI call `canPour`/`pour`,
   so a validated puzzle is solvable by exactly the moves a player can make.
2. **Immutable states.** `pour()` returns a new state sharing unchanged bottles. Undo is a stack of earlier states; the
   solver keeps thousands of states cheaply.
3. **Completion = holds every unit of its colour.** For standard puzzles that equals "four of one colour"; for variable
   capacity it lets a 3-unit colour finish in any bottle with room. Sealed bottles neither pour nor receive; the solver
   plays under the same restriction, so sealing can never hide a solution the validator relied on.
4. **Generation by seeded deal + forward validation**, not reverse moves. Reverse moves are easy to get subtly wrong
   (they can produce states the forward rules can't reach). Dealing is uniform and the solver is the proof.
5. **A\*** with h = colour segments − colours. A move merges at most one segment, so h is admissible and consistent: the
   first solution found with weight 1 is optimal. Tests cross-check it against BFS on 150 puzzles.
6. **Budgets in expanded states, not milliseconds**, so Daily Flow produces the same puzzle, par and "optimal" label on
   every device. Hitting the budget returns `unknown`; only an exhausted search returns `unsolvable`.
7. **Optimal vs target.** If A\* can't prove the optimum within budget, the puzzle shows a *Target* (the best route
   found) and can't award Perfect Pour. In testing, Classic levels 1–260 and 60 Daily puzzles all proved optimal (slowest level: 1.8 s to generate, in the worker, prefetched while the previous level is played).
8. **Mystery pours move only visible units.** Hidden layers stay put even when they match, so a pour never moves
   liquid the player couldn't see. The solver knows the true colours (it must, to validate); hints only name the
   visible colour being poured. A hint can still steer play using that knowledge: a known, accepted limitation.
9. **Moves count every pour.** Undo restores the position but not the move count, so scoring reflects what the player
   actually did. Restart starts a fresh attempt (moves reset, hints and undos kept, time keeps running).
10. **Liquid as HTML inside an SVG glass.** Units are divs whose height transitions in every browser; the outline is
    SVG. No canvas or 3D engine.
11. **Web Worker with a main-thread fallback.** Generation, hints and dead-end checks run in a module worker; if it
    can't start, the same code runs on the main thread.
12. **Saves.** One versioned JSON record (`hueflow:save`); `migrate()` merges older records field by field. Completed
    sessions carry a uid so reloading never counts a result twice.
13. **No accounts or backend.** Share text never includes moves or bottle contents, so it can't leak a solution; the
    result objects are shaped for a future leaderboard.
14. **Repeats.** 3-colour puzzles only have a few thousand distinct layouts and repeat in bulk tests; with 4+ colours
    there was 1 repeat in 8,000. Classic uses 3 colours for levels 1–2 only.

## 15. Daily leaderboard: server replay, ranked by moves

- **Ranking:** fewest moves, then fewest hints, then time. Moves are the skill the game is about (the brief scores
  efficiency, not speed), so time only breaks ties. Moves count as the game shows them: undone pours still count, and a
  restart resets the count.
- **Anti-cheat:** the client posts its full action log, and the Worker replays it with the same `engine.js` on the same
  puzzle; a post must end solved. A signed start token bounds the time (at least 0.35 s a move, and no more than the time
  since the token plus 30 s). Hints can't be verified, so they're trusted; a hint never moves anything without a tap.
- **Puzzles pre-built:** the Worker reads a table of Daily puzzles (to 2028-12-31, 153 KB) instead of running the
  generator, whose solver checks are too heavy for a request. A unit test keeps the table in step with the generator.
- **Only the first official run counts;** practice runs and results from before the board existed aren't posted.
- **Same pattern as ArrowFlow's board** (nickname claim with a hashed key, one entry per name per day, 5,000 cap,
  400-day expiry), so both behave alike for players.

