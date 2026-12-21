// HueFlow automated tests: node tests/run.mjs [count]   (default 10,000 standard puzzles)
import assert from 'node:assert/strict';
import { makeState, pour, canPour, isWon, isSealed, topRun, legalMoves, toJSON, fromJSON, progress } from '../js/engine.js';
import { solve, analyse, bfs, hint, stuck, keyOf, sortableMask } from '../js/solver.js';
import { generate, specFor, seedFor, classicSpec, dailySpec, COLLECTIONS } from '../js/generator.js';
import { rate, record, dailyStreak, dailyNumber, shareText } from '../js/score.js';
import { blank, migrate } from '../js/store.js';

let pass = 0, fail = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n       ')); }
};
const ta = async (name, fn) => {
  try { await fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n       ')); }
};
const B = (l, cap = 4, x = {}) => ({ cap, l, ...x });
const S = (...bottles) => makeState({ bottles, tot: [4, 4, 4, 4, 4, 4] });
const replay = (p, moves) => { let s = makeState(p); for (const [a, b] of moves) { const r = pour(s, a, b); assert.ok(r.ok, `illegal move ${a}->${b}: ${r.why}`); s = r.state; } return s; };
const units = (s) => { const m = {}; for (const x of s.b) for (const c of x.l) m[c] = (m[c] || 0) + 1; return JSON.stringify(Object.entries(m).sort()); };

console.log('\nRules');
t('valid pour onto matching colour', () => { const s = S(B([0, 1]), B([2, 1])); const r = pour(s, 0, 1); assert.ok(r.ok); assert.deepEqual(r.state.b[1].l, [2, 1, 1]); });
t('valid pour into empty bottle', () => { const r = pour(S(B([0, 1]), B([])), 0, 1); assert.ok(r.ok); assert.deepEqual(r.state.b[1].l, [1]); });
t('invalid: colour mismatch', () => { assert.equal(canPour(S(B([0]), B([1])), 0, 1), 'mismatch'); });
t('invalid: full destination', () => { assert.equal(canPour(S(B([0]), B([1, 2, 3, 0])), 0, 1), 'full'); });
t('invalid: empty source', () => { assert.equal(canPour(S(B([]), B([1])), 0, 1), 'empty'); });
t('invalid: same bottle', () => { assert.equal(canPour(S(B([0])), 0, 0), 'same'); });
t('invalid moves never change state', () => { const s = S(B([0]), B([1])); const r = pour(s, 0, 1); assert.equal(r.ok, false); assert.equal(r.state, s); });
t('pour does not mutate the old state (undo safety)', () => { const s = S(B([0, 1]), B([])); const snap = JSON.stringify(toJSON(s)); pour(s, 0, 1); assert.equal(JSON.stringify(toJSON(s)), snap); });
t('consecutive matching layers move together', () => { const r = pour(S(B([0, 1, 1, 1]), B([])), 0, 1); assert.equal(r.n, 3); assert.deepEqual(r.state.b[0].l, [0]); });
t('partial transfer when destination has less room', () => { const r = pour(S(B([0, 1, 1, 1]), B([2, 2, 1])), 0, 1); assert.equal(r.n, 1); assert.deepEqual(r.state.b[0].l, [0, 1, 1]); assert.deepEqual(r.state.b[1].l, [2, 2, 1, 1]); });
t('order of remaining layers preserved', () => { const r = pour(S(B([3, 2, 0, 0]), B([])), 0, 1); assert.deepEqual(r.state.b[0].l, [3, 2]); });
t('capacity respected', () => { const r = pour(S(B([1, 1, 1], 4), B([1, 1], 3)), 0, 1); assert.equal(r.n, 1); assert.equal(r.state.b[1].l.length, 3); });
t('completed bottle detection and sealing', () => { const s = S(B([0, 0, 0]), B([0]), B([1, 1, 1, 1])); assert.ok(isSealed(s.b[2], s.tot)); const r = pour(s, 1, 0); assert.equal(r.sealed, 0); assert.equal(canPour(r.state, 0, 1), 'sealed'); });
t('win condition', () => { const s = makeState({ bottles: [B([0, 0, 0]), B([0]), B([1, 1, 1, 1]), B([])] }); assert.ok(!isWon(s)); assert.ok(isWon(pour(s, 1, 0).state)); assert.equal(progress(pour(s, 1, 0).state), 1); });
t('restart returns the original start state', () => { const p = { bottles: [B([0, 1]), B([1, 0]), B([]), B([])] }; const s0 = makeState(p); const s1 = pour(s0, 0, 2).state; assert.notDeepEqual(toJSON(s1), toJSON(s0)); assert.deepEqual(toJSON(makeState(p)), toJSON(s0)); });

console.log('\nMechanics');
t('mystery: hidden layers revealed as exposed, colours fixed', () => {
  const s = S(B([2, 1, 0, 3], 4, { hid: 3 }), B([]), B([]));
  assert.equal(topRun(s.b[0]), 1);
  const r = pour(s, 0, 1); assert.equal(r.state.b[0].hid, 2); assert.equal(r.revealed, 0); assert.deepEqual(r.state.b[0].l, [2, 1, 0]);
});
t('mystery: hidden same-colour units do not move with the visible run', () => { const r = pour(S(B([1, 0, 0], 4, { hid: 2 }), B([])), 0, 1); assert.equal(r.n, 1); assert.equal(r.state.b[0].hid, 1); });
t('locked (colour): opens when that colour is sealed', () => {
  const s = S(B([0, 0, 0]), B([0]), B([], 4, { lock: { k: 'colour', c: 0 } }), B([1]));
  assert.equal(canPour(s, 3, 2), 'locked-dst'); const r = pour(s, 1, 0); assert.deepEqual(r.opened, [2]); assert.equal(canPour(r.state, 3, 2), '');
});
t('locked (count): opens after n sealed bottles', () => { const s = S(B([0, 0, 0]), B([0]), B([1], 4, { lock: { k: 'count', n: 1 } })); assert.ok(!s.b[2].open); assert.ok(pour(s, 1, 0).state.b[2].open); });
t('locked (empty): opens when a named bottle empties, and stays open', () => { const s = S(B([1]), B([]), B([2], 4, { lock: { k: 'empty', b: 0 } })); const s1 = pour(s, 0, 1).state; assert.ok(s1.b[2].open); assert.ok(pour(s1, 1, 0).state.b[2].open); });
t('linked: sealing bottle A opens bottle B', () => { const s = S(B([0, 0, 0]), B([0]), B([1], 4, { lock: { k: 'link', b: 0 } })); assert.ok(!s.b[2].open); assert.ok(pour(s, 1, 0).state.b[2].open); });
t('variable capacities: colours complete at their own size', () => { const s = makeState({ bottles: [B([0, 0], 2), B([1, 1, 1], 3), B([1, 1, 1], 6), B([], 6)] }); assert.ok(isSealed(s.b[0], s.tot)); assert.equal(s.tot[1], 6); assert.ok(!isSealed(s.b[1], s.tot)); assert.ok(isWon(pour(s, 1, 2).state)); });
t('restricted: only the named colour may enter', () => { const s = S(B([0]), B([1]), B([], 4, { only: 1 })); assert.equal(canPour(s, 0, 2), 'restricted'); assert.equal(canPour(s, 1, 2), ''); });
t('fragile: transfers counted, spent bottle is locked', () => { let s = S(B([0, 1], 4, { uses: 2 }), B([]), B([])); s = pour(s, 0, 1).state; assert.equal(s.b[0].uses, 1); s = pour(s, 0, 2).state; assert.equal(s.b[0].uses, 0); assert.equal(canPour(s, 1, 0), 'worn'); });
t('one-way: receive-only cannot pour, pour-only cannot receive', () => { const s = S(B([0], 4, { io: 'in' }), B([0], 4, { io: 'out' }), B([])); assert.equal(canPour(s, 0, 2), 'in-only'); assert.equal(canPour(s, 2, 1), 'out-only'); assert.equal(canPour(pour(s, 1, 2).state, 2, 1), 'out-only'); assert.equal(canPour(s, 1, 2), ''); assert.equal(canPour(s, 1, 0), ''); });

console.log('\nSolver');
t('solves a small puzzle and the solution replays to a win', () => { const p = { bottles: [B([0, 1, 0, 1]), B([1, 0, 1, 0]), B([]), B([])] }; const r = solve(makeState(p)); assert.equal(r.status, 'solved'); assert.ok(isWon(replay(p, r.moves))); });
t('detects an unsolvable start (no room)', () => { const r = solve(S(B([0, 1, 0, 1]), B([1, 0, 1, 0]))); assert.equal(r.status, 'unsolvable'); });
t('detects a dead end that still has legal moves', () => { const s = S(B([0, 1, 2, 3]), B([1, 2, 3, 0]), B([2, 3, 0, 1]), B([3, 0, 1, 2]), B([], 2)); assert.ok(legalMoves(s).length > 0); assert.equal(solve(s, { budget: 500000 }).status, 'unsolvable'); assert.equal(hint(s, 500000).status, 'deadlock'); });
t('stuck() spots a position with no legal move', () => { assert.ok(stuck(S(B([0, 1, 0, 1]), B([1, 0, 1, 0])))); });
t('budget exhaustion reports unknown, never unsolvable', () => { const p = generate(classicSpec(45), 'budget-test'); assert.equal(solve(makeState(p), { budget: 3 }).status, 'unknown'); });
t('symmetry key treats plain bottles as interchangeable', () => { const a = S(B([0, 1]), B([1, 0]), B([])), b = S(B([]), B([1, 0]), B([0, 1])); assert.equal(keyOf(a, sortableMask(a)), keyOf(b, sortableMask(b))); });
t('symmetry key keeps special bottles apart', () => { const a = S(B([0], 4, { only: 0 }), B([1])), b = S(B([1], 4, { only: 0 }), B([0])); assert.notEqual(keyOf(a, sortableMask(a)), keyOf(b, sortableMask(b))); });
t('A* optimum equals breadth-first optimum (150 small puzzles)', () => {
  for (let i = 0; i < 150; i++) {
    const spec = { colours: 3 + (i % 2), empties: 2, minLen: 0, tries: 5 };
    const p = generate(spec, 'bfs' + i, { skipTraps: true });
    if (!p.optimal) continue;
    const d = bfs(makeState(p), 400000);
    if (d < 0) continue;
    assert.equal(p.par, d, `puzzle bfs${i}: A* ${p.par} vs BFS ${d}`);
  }
});
t('hints lead along a shortest route (200 positions)', () => {
  for (let i = 0; i < 40; i++) {
    const p = generate({ colours: 5, empties: 2, minLen: 8 }, 'hint' + i, { skipTraps: true });
    let s = makeState(p);
    for (let k = 0; k < 5 && !isWon(s); k++) {
      const h = hint(s);
      assert.equal(h.status, 'move');
      const nx = pour(s, ...h.move); assert.ok(nx.ok);
      if (h.optimal) { const after = solve(nx.state); assert.equal(after.moves.length, h.left - 1); }
      // wander off-route sometimes so hints are tested from non-ideal positions
      const lm = legalMoves(nx.state); s = k % 2 && lm.length ? pour(nx.state, ...lm[0]).state : nx.state;
      if (solve(s, { weight: 3 }).status !== 'solved') break;
    }
  }
});
t('hints never mention hidden colours', () => { const p = generate({ colours: 5, empties: 2, minLen: 8, mystery: 1 }, 'hm'); const h = hint(makeState(p)); assert.deepEqual(Object.keys(h).sort(), ['left', 'move', 'optimal', 'path', 'status']); });

console.log('\nGenerator');
const N = +(process.argv[2] || 10000);
t(`${N.toLocaleString('en-GB')} standard puzzles: solvable by the real rules, colours conserved, no duplicates`, () => {
  const t0 = Date.now();
  const keys = new Set();
  const lens = {}, byTier = {};
  const tiers = [{ colours: 3, empties: 2, minLen: 4 }, { colours: 4, empties: 2, minLen: 7 }, { colours: 5, empties: 2, minLen: 10 }, { colours: 6, empties: 2, minLen: 13 }, { colours: 7, empties: 2, minLen: 16 }];
  let dup = 0, dupBig = 0, firstMoves = new Set();
  for (let i = 0; i < N; i++) {
    const tier = i % tiers.length;
    const p = generate(tiers[tier], 'bulk' + i, { optBudget: 0, skipTraps: true });
    const s0 = makeState(p);
    assert.equal(p.relaxed < 9, true, 'fell back to the fixed layout');
    // independent forward validation
    const end = replay(p, p.solution);
    assert.ok(isWon(end), 'solution does not win');
    assert.equal(units(end), units(s0), 'colour quantities changed');
    for (const n of p.tot) assert.equal(n, 4);
    const k = keyOf(s0, sortableMask(s0));
    if (keys.has(k)) { dup++; if (tiers[tier].colours > 3) dupBig++; } keys.add(k);
    lens[p.par] = (lens[p.par] || 0) + 1;
    byTier[tier] = byTier[tier] || []; byTier[tier].push(p.par);
    firstMoves.add(JSON.stringify(p.solution[0]));
  }
  const ms = Date.now() - t0;
  console.log(`       ${N} puzzles in ${(ms / 1000).toFixed(1)} s (${(ms / N).toFixed(1)} ms each); repeated layouts: ${dup} (${dup - dupBig} of them 3-colour, which only has a few thousand distinct layouts; ${dupBig} with 4+ colours)`);
  for (const [k, v] of Object.entries(byTier)) { v.sort((a, b) => a - b); console.log(`       ${tiers[k].colours} colours: solution length median ${v[v.length >> 1]}, range ${v[0]}–${v[v.length - 1]}`); }
  console.log(`       distinct opening moves in solutions: ${firstMoves.size}`);
  assert.ok(dupBig <= N * 0.001, 'too many repeated layouts with 4+ colours');
});
t('advanced mechanics, separately and combined (700 puzzles)', () => {
  const specs = {
    mystery: { colours: 5, empties: 2, minLen: 8, mystery: 1 }, varcap: { colours: 5, caps: [2, 3, 4, 5, 6], emptyCaps: [6, 5], minLen: 8 },
    locked: { colours: 5, empties: 3, minLen: 8, locks: 2 }, restricted: { colours: 5, empties: 3, minLen: 8, restricted: 2 },
    fragile: { colours: 5, empties: 3, minLen: 8, fragile: 2 }, linked: { colours: 5, empties: 3, minLen: 8, linked: 1 },
    oneway: { colours: 5, empties: 3, minLen: 8, oneway: 2 }, limited: { colours: 4, empties: 1, emptyCaps: [5], minLen: 6 },
    combo1: { colours: 6, empties: 3, minLen: 10, mystery: 1, locks: 1, fragile: 1 }, combo2: { colours: 6, empties: 3, minLen: 10, restricted: 1, linked: 1, oneway: 2 },
  };
  for (const [name, spec] of Object.entries(specs)) {
    let seen = 0;
    for (let i = 0; i < 70; i++) {
      const p = generate(spec, name + i, { optBudget: 20000, skipTraps: true });
      const end = replay(p, p.solution);
      assert.ok(isWon(end), `${name}${i} solution fails`);
      if (p.mechanics.length) seen++;
    }
    assert.ok(name === 'varcap' || name === 'limited' || seen > 50, `${name}: mechanic rarely applied (${seen})`);
  }
});
t('every mode spec yields a verified puzzle', () => {
  for (const m of ['classic', 'zen', 'weekly', 'precision', 'rush', 'survival', 'mystery', 'expert']) for (const n of [0, 1, 4]) {
    const p = generate(specFor(m, m === 'classic' ? n + 1 : n, m === 'zen' ? 'medium' : undefined), seedFor(m, n));
    assert.ok(isWon(replay(p, p.solution)), m + n);
    if (m === 'precision') assert.ok(p.optimal, 'precision needs a proven optimum');
  }
  for (const c of COLLECTIONS) { const p = generate(specFor('collection', 0, c.id), seedFor('collection', 0, c.id)); assert.ok(isWon(replay(p, p.solution)), c.id); }
  for (const L of [52, 80, 99, 110, 160, 205, 260]) { const p = generate(classicSpec(L), seedFor('classic', L)); assert.ok(isWon(replay(p, p.solution)), 'level ' + L); }
});
t('daily puzzle is deterministic and changes each day', () => {
  const a = generate(dailySpec('2026-12-21'), seedFor('daily', 0, '2026-12-21'));
  const b = generate(dailySpec('2026-12-21'), seedFor('daily', 0, '2026-12-21'));
  const c = generate(dailySpec('2026-12-22'), seedFor('daily', 0, '2026-12-22'));
  assert.deepEqual(a.bottles, b.bottles); assert.equal(a.par, b.par); assert.deepEqual(a.solution, b.solution);
  assert.notDeepEqual(a.bottles, c.bottles);
});

console.log('\nScoring, stats, saves');
t('efficiency = optimal ÷ moves; Perfect Pour needs no help', () => {
  assert.equal(rate({ moves: 18, par: 18, optimal: true, hints: 0, undos: 0 }).perfect, true);
  assert.equal(rate({ moves: 18, par: 18, optimal: true, hints: 1, undos: 0 }).perfect, false);
  assert.equal(rate({ moves: 18, par: 18, optimal: false, hints: 0, undos: 0 }).perfect, false);
  assert.equal(Math.round(rate({ moves: 24, par: 18, optimal: true, hints: 0, undos: 0 }).eff * 100), 75);
  assert.equal(rate({ moves: 24, par: 18, optimal: true, hints: 0, undos: 0 }).stars, 2);
});
t('statistics: a completed session is counted once', () => {
  const D = blank(); const sess = { uid: 'x1', mode: 'classic', elapsed: 42000, hints: 0, undos: 1, puzzle: { optimal: true, difficulty: { label: 'Steady' } } };
  const r = rate({ moves: 20, par: 18, optimal: true, hints: 0, undos: 1 });
  assert.equal(record(D, sess, r), true); assert.equal(record(D, sess, r), false);
  assert.equal(D.stats.done, 1); assert.equal(D.stats.undos, 1); assert.equal(D.stats.byMode.classic.byDiff.Steady, 1); assert.equal(D.stats.fastest, 42000);
});
t('daily streak counts consecutive days', () => { const D = blank(); D.daily.results = { '2026-12-19': {}, '2026-12-20': {}, '2026-12-21': {} }; assert.equal(dailyStreak(D, '2026-12-21'), 3); assert.equal(dailyStreak(D, '2026-12-22'), 3); assert.equal(dailyStreak(D, '2026-12-23'), 0); assert.equal(dailyNumber('2026-12-21'), 21); });
t('share text has no solution in it', () => { const s = shareText({ mode: 'daily', title: 'DAILY #021', moves: 18, par: 18, optimal: true, time: '00:42', label: 'Perfect Pour', streak: 12, hints: 0 }); assert.match(s, /HUEFLOW — DAILY #021/); assert.match(s, /Moves: 18\/18/); assert.doesNotMatch(s, /bottle/i); });
t('save/resume: state round-trips, old saves migrate', () => {
  const p = generate({ colours: 5, empties: 3, minLen: 8, locks: 1, fragile: 1, mystery: 1 }, 'save');
  let s = makeState(p); for (const m of p.solution.slice(0, 4)) s = pour(s, ...m).state;
  const back = fromJSON(JSON.parse(JSON.stringify(toJSON(s))));
  assert.deepEqual(toJSON(back), toJSON(s));
  assert.ok(isWon(p.solution.slice(4).reduce((st, m) => pour(st, ...m).state, back)));
  const old = migrate({ v: 0, prefs: { palette: 'ocean' }, stats: { done: 5 } });
  assert.equal(old.prefs.palette, 'ocean'); assert.equal(old.prefs.speed, 'standard'); assert.equal(old.stats.done, 5); assert.equal(old.stats.perfect, 0);
});

await ta('version: js/version.js, the service worker cache and the changelog agree', async () => {
  const { readFileSync } = await import('node:fs');
  const { VERSION } = await import('../js/version.js');
  const f = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  assert.match(VERSION, /^\d+\.\d+$/);
  assert.ok(f('sw.js').includes(`const CACHE = 'hueflow-v${VERSION}'`), 'sw.js CACHE');
  assert.equal(f('CHANGELOG.md').match(/^## (v[\d.]+)/m)[1], 'v' + VERSION, 'top CHANGELOG entry');
});
await ta('leaderboard: the Worker puzzle table matches the game daily puzzles', async () => {
  const { readFileSync } = await import('node:fs');
  const T = JSON.parse(readFileSync(new URL('../worker/daily.json', import.meta.url), 'utf8'));
  for (const d of ['2026-12-01', '2026-12-21', '2027-03-14', '2027-07-04', '2028-02-29', '2028-12-31']) {
    const p = generate(specFor('daily', 0, d), seedFor('daily', 0, d)), e = T.days[d];
    assert.ok(e, d);
    assert.deepEqual(e.b.map((x) => [x.c, x.l, x.h || 0]), p.bottles.map((x) => [x.cap, x.l, x.hid || 0]), d);
    assert.equal(e.p, p.par);
  }
});
await ta('leaderboard: the server replays moves, undos and restarts like the game counts them', async () => {
  const { execSync } = await import('node:child_process');
  execSync('python3 build.py', { cwd: new URL('../worker/', import.meta.url).pathname, stdio: 'ignore' });
  const W = (await import('../worker/dist/worker.js')).default;
  const m = new Map(), env = { KV: { get: async (k, ty) => { const v = m.get(k); return v == null ? null : ty === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => m.set(k, v) } };
  const call = async (path, body) => (await W.fetch(new Request('https://x' + path, body ? { method: 'POST', body: JSON.stringify(body) } : {}), env)).json();
  const d = new Date().toISOString().slice(0, 10), p = generate(specFor('daily', 0, d), seedFor('daily', 0, d));
  const { token } = await call('/api/start?date=' + d);
  const sol = p.solution;
  const acts = [sol[0], 'u', sol[0], sol[1], ['g', 2], 'r', ...sol];
  const r = await call('/api/score', { date: d, name: 'Tester', acts, secs: 20, hints: 0, token });
  assert.equal(r.ok, true); assert.equal(r.m, sol.length);
  assert.match((await call('/api/score', { date: d, name: 'T2', acts: sol.slice(1), secs: 20, hints: 0, token })).error, /check out/);
  assert.match((await call('/api/score', { date: d, name: 'T3', acts: sol, secs: 0.5, hints: 0, token })).error, /time/);
  assert.match((await call('/api/score', { date: d, name: 'tester', acts: sol, secs: 20, hints: 0, token })).error, /belongs/);
  const b = await call('/api/board?date=' + d);
  assert.equal(b.total, 1); assert.equal(b.entries[0].u, 2);
});

console.log('\nPerformance (this machine; a mid-range phone is roughly 3–5× slower)');
t('solver timings', () => {
  for (const [name, spec] of [['6 colours', { colours: 6, empties: 2, minLen: 13 }], ['7 colours', { colours: 7, empties: 2, minLen: 16 }], ['expert', specFor('expert', 3)]]) {
    const times = [], nodes = [];
    for (let i = 0; i < 20; i++) {
      const p = generate(spec, 'perf' + name + i, { optBudget: 0, skipTraps: true });
      const t0 = performance.now(); const a = analyse(makeState(p), {}); times.push(performance.now() - t0);
      const h0 = performance.now(); hint(makeState(p)); nodes.push(performance.now() - h0);
      assert.equal(a.status, 'solved');
    }
    times.sort((a, b) => a - b); nodes.sort((a, b) => a - b);
    console.log(`       ${name}: full analysis median ${times[10].toFixed(0)} ms, worst ${times[19].toFixed(0)} ms; hint median ${nodes[10].toFixed(0)} ms, worst ${nodes[19].toFixed(0)} ms`);
  }
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
