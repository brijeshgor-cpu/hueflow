// Procedural puzzle generator.
//
// Method: deal the units of every colour into the bottles at random (seeded), add the spec's mechanics,
// then validate with the forward solver using the real rules. Layouts that are unsolvable, unproven within
// the budget, trivial or outside the difficulty band are discarded and the next seeded try is made.
// Shuffling alone is never assumed to be solvable. If no layout passes, the spec is relaxed step by step,
// and as a last resort a fixed, verified layout is used, so the player never gets an impossible puzzle.

import { rng } from './rng.js';
import { makeState, legalMoves, pour, isWon, isSealed } from './engine.js';
import { analyse, solve } from './solver.js';

export const GEN_VERSION = 1;

const FALLBACK = { bottles: [{ cap: 4, l: [0, 1, 0, 1] }, { cap: 4, l: [1, 0, 1, 0] }, { cap: 4, l: [] }, { cap: 4, l: [] }] };

function deal(spec, r) {
  const caps = spec.caps || Array(spec.colours).fill(spec.cap || 4);
  const tot = caps.slice();
  const units = [];
  tot.forEach((n, c) => { for (let i = 0; i < n; i++) units.push(c); });
  r.shuffle(units);
  const bottles = [];
  let k = 0;
  for (const cap of caps) bottles.push({ cap, l: units.slice(k, (k += cap)) });
  const ecaps = spec.emptyCaps || Array(spec.empties).fill(spec.cap || 4);
  for (const cap of ecaps) bottles.push({ cap, l: [] });
  return { bottles, tot };
}

function tooEasy(p, spec) {
  const maxRun = spec.maxRun ?? 2;
  for (const x of p.bottles) {
    if (x.l.length && isSealed({ ...x, hid: 0 }, p.tot)) return true;
    let run = 1;
    for (let i = 1; i < x.l.length; i++) {
      run = x.l[i] === x.l[i - 1] ? run + 1 : 1;
      if (run > maxRun && run < x.cap) return true;
    }
  }
  return false;
}

function addMechanics(p, spec, r) {
  const filled = p.bottles.map((x, i) => (x.l.length ? i : -1)).filter((i) => i >= 0);
  const empties = p.bottles.map((x, i) => (x.l.length ? -1 : i)).filter((i) => i >= 0);
  const colours = p.tot.length;
  const mech = new Set();
  if (spec.mystery) {
    for (const i of filled) if (r() < spec.mystery) p.bottles[i].hid = p.bottles[i].l.length - 1;
    mech.add('mystery');
  }
  const freeEmpty = () => empties.filter((i) => !p.bottles[i].lock && p.bottles[i].only == null && p.bottles[i].uses == null && !p.bottles[i].io);
  const freeFilled = () => filled.filter((i) => !p.bottles[i].lock && p.bottles[i].uses == null && !p.bottles[i].io);
  for (let k = 0; k < (spec.restricted || 0); k++) {
    const e = freeEmpty();
    if (e.length) { p.bottles[r.pick(e)].only = r.int(colours); mech.add('restricted'); }
  }
  for (let k = 0; k < (spec.locks || 0); k++) {
    const kind = r.pick(spec.lockKinds || ['colour', 'count', 'empty']);
    const pool = r() < 0.5 ? freeEmpty() : freeFilled();
    const tgt = pool.length ? r.pick(pool) : null;
    if (tgt === null) continue;
    let lock;
    if (kind === 'colour') lock = { k: 'colour', c: r.int(colours) };
    else if (kind === 'count') lock = { k: 'count', n: 1 + r.int(2) };
    else {
      const src = freeFilled().filter((i) => i !== tgt);
      if (!src.length) continue;
      lock = { k: 'empty', b: r.pick(src) };
    }
    p.bottles[tgt].lock = lock;
    mech.add('locked');
  }
  for (let k = 0; k < (spec.linked || 0); k++) {
    const src = freeFilled();
    if (src.length < 2) break;
    const a = r.pick(src);
    const b = r.pick(src.filter((i) => i !== a));
    p.bottles[b].lock = { k: 'link', b: a };
    mech.add('linked');
  }
  for (let k = 0; k < (spec.fragile || 0); k++) {
    const pool = r() < 0.5 ? freeEmpty() : freeFilled();
    if (!pool.length) continue;
    p.bottles[r.pick(pool)].uses = 3 + r.int(4);
    mech.add('fragile');
  }
  if (spec.oneway) {
    const e = freeEmpty(), f = freeFilled();
    if (f.length) { p.bottles[r.pick(f)].io = 'out'; mech.add('oneway'); }
    if (spec.oneway > 1 && e.length) { p.bottles[r.pick(e)].io = 'in'; mech.add('oneway'); }
  }
  return [...mech];
}

// How likely a casual player is to get stuck: random playouts that run out of legal moves.
function deadRate(s0, r, runs = 24) {
  let stuckN = 0;
  for (let k = 0; k < runs; k++) {
    let s = s0;
    for (let step = 0; step < 80; step++) {
      if (isWon(s)) break;
      const mv = legalMoves(s);
      if (!mv.length) { stuckN++; break; }
      const [a, b] = r.pick(mv);
      s = pour(s, a, b).state;
    }
  }
  return stuckN / runs;
}

// Share of the opening moves that lead to a state with no solution (misleading moves).
function trapRate(s0) {
  const mv = legalMoves(s0);
  if (!mv.length) return 0;
  let traps = 0;
  for (const [a, b] of mv) {
    const r = solve(pour(s0, a, b).state, { budget: 4000, weight: 3 });
    if (r.status === 'unsolvable') traps++;
  }
  return traps / mv.length;
}

function avgBranching(s0, moves) {
  let s = s0, sum = 0;
  for (const [a, b] of moves) { sum += legalMoves(s).length; s = pour(s, a, b).state; }
  return moves.length ? sum / moves.length : 0;
}

const MECH_WEIGHT = { mystery: 4, restricted: 3, locked: 3, linked: 4, fragile: 4, oneway: 4 };

export function difficultyLabel(score) {
  return score < 18 ? 'Gentle' : score < 30 ? 'Steady' : score < 42 ? 'Tricky' : score < 56 ? 'Hard' : 'Expert';
}

/**
 * generate(spec, seed) → puzzle
 * puzzle: { id, seed, bottles, tot, par, optimal, solution, mechanics, difficulty: { len, branching, dead, traps, score, label } }
 */
export function generate(spec, seed, opts = {}) {
  const r = rng(seed + '|g' + GEN_VERSION);
  const tries = spec.tries ?? 60;
  const optBudget = opts.optBudget ?? spec.optBudget ?? 60000;
  const fastBudget = spec.fastBudget ?? 30000;
  let relaxed = { ...spec };
  for (let round = 0; round < 4; round++) {
    for (let t = 0; t < tries; t++) {
      const p = deal(relaxed, r);
      if (tooEasy(p, relaxed)) continue;
      const mechanics = addMechanics(p, relaxed, r);
      const s = makeState(p);
      // Quick feasibility before the costly optimal search.
      const quick = solve(s, { budget: fastBudget, weight: 3 });
      if (quick.status !== 'solved') continue;
      if (quick.moves.length < (relaxed.minLen ?? 0)) continue;
      const dead = deadRate(s, r);
      if (relaxed.minDead && dead < relaxed.minDead) continue;
      const a = analyse(s, { fastBudget, optBudget });
      if (a.status !== 'solved') continue;
      if (relaxed.needOptimal && !a.optimal) continue;
      if (a.par < (relaxed.minLen ?? 0)) continue;
      const traps = opts.skipTraps ? 0 : trapRate(s);
      const branching = avgBranching(s, a.moves);
      const score = Math.round(a.par + p.tot.length * 2 + dead * 18 + traps * 20 + mechanics.reduce((x, m) => x + (MECH_WEIGHT[m] || 0), 0));
      return {
        id: seed,
        seed,
        v: GEN_VERSION,
        bottles: p.bottles,
        tot: p.tot,
        par: a.par,
        optimal: a.optimal,
        solution: a.moves,
        mechanics,
        difficulty: { len: a.par, branching: +branching.toFixed(1), dead: +dead.toFixed(2), traps: +traps.toFixed(2), score, label: difficultyLabel(score) },
        relaxed: round,
      };
    }
    // Relax: lower the bar, then add room.
    relaxed = { ...relaxed, minLen: Math.floor((relaxed.minLen || 0) * 0.7), minDead: 0, needOptimal: round < 1 ? relaxed.needOptimal : false };
    if (round >= 1) {
      relaxed.empties = (relaxed.empties || 0) + 1;
      if (relaxed.emptyCaps) relaxed.emptyCaps = relaxed.emptyCaps.concat(Math.max(...relaxed.emptyCaps));
    }
  }
  const s = makeState(FALLBACK);
  const a = analyse(s, {});
  return { id: seed, seed, v: GEN_VERSION, bottles: FALLBACK.bottles, tot: s.tot, par: a.par, optimal: a.optimal, solution: a.moves, mechanics: [], difficulty: { len: a.par, branching: 0, dead: 0, traps: 0, score: 10, label: 'Gentle' }, relaxed: 9 };
}

// ---------- Specs per mode ----------


export function classicSpec(L) {
  const breather = L > 12 && L % 7 === 0;
  let s;
  if (L <= 2) s = { colours: 3, empties: 2, minLen: 4, maxRun: 2 };
  else if (L <= 10) s = { colours: 4, empties: 2, minLen: 6 + Math.floor(L / 3) };
  else if (L <= 25) s = { colours: L <= 17 ? 5 : 6, empties: 2, minLen: L <= 17 ? 10 : 13 };
  else if (L <= 50) s = { colours: L <= 38 ? 6 : 7, empties: 2, minLen: L <= 38 ? 15 : 18, minDead: 0.15 };
  else if (L <= 75) s = { colours: L <= 62 ? 5 : 6, empties: 2, minLen: 12, mystery: L <= 58 ? 0.5 : 1 };
  else if (L <= 100) s = varCaps(L);
  else if (L <= 150) s = { colours: 5 + (L > 125 ? 1 : 0), empties: 3, minLen: 12, locks: 1 + (L > 135 ? 1 : 0) };
  else if (L <= 200) s = { colours: 5 + (L > 175 ? 1 : 0), empties: 3, minLen: 12, restricted: 1 + (L > 185 ? 1 : 0) };
  else s = comboSpec(L);
  if (breather) s = { ...s, colours: Math.max(4, s.colours - 2), caps: s.caps ? s.caps.slice(0, Math.max(4, s.colours - 2)) : undefined, minLen: Math.floor((s.minLen || 8) * 0.6), minDead: 0 };
  return s;
}

function varCaps(L) {
  const r = rng('caps' + L);
  const n = L <= 88 ? 5 : 6;
  const pool = L <= 88 ? [3, 4, 4, 5] : [2, 3, 4, 5, 6];
  const caps = Array.from({ length: n }, () => r.pick(pool));
  const big = Math.max(...caps);
  return { colours: n, caps, emptyCaps: [big, Math.max(3, big - 1)], minLen: 10, maxRun: 2 };
}

function comboSpec(L) {
  const r = rng('combo' + L);
  const picks = r.shuffle(['mystery', 'locks', 'restricted', 'fragile', 'linked', 'oneway']).slice(0, 2);
  const s = { colours: 6, empties: 3, minLen: 14 };
  for (const p of picks) {
    if (p === 'mystery') s.mystery = 1;
    else if (p === 'oneway') s.oneway = 2;
    else s[p] = 1;
  }
  return s;
}

export const ZEN_SPECS = {
  easy: { colours: 4, empties: 2, minLen: 6 },
  medium: { colours: 6, empties: 2, minLen: 12 },
  hard: { colours: 7, empties: 2, minLen: 17, minDead: 0.15 },
};

export function dailySpec(dateStr) {
  // Weekday rhythm: gentler early in the week, a twist at the weekend.
  const d = new Date(dateStr + 'T12:00:00Z').getUTCDay();
  return [
    { colours: 6, empties: 2, minLen: 14, mystery: 0.5 }, // Sun
    { colours: 5, empties: 2, minLen: 11 },
    { colours: 6, empties: 2, minLen: 13 },
    { colours: 6, empties: 2, minLen: 14 },
    { colours: 6, empties: 3, minLen: 13, locks: 1 },
    { colours: 7, empties: 2, minLen: 16 },
    { colours: 5, caps: [3, 4, 5, 4, 6], emptyCaps: [6, 5], minLen: 11 }, // Sat
  ][d];
}

export function weeklySpec(step) {
  return [
    { colours: 5, empties: 2, minLen: 10 },
    { colours: 6, empties: 2, minLen: 14 },
    { colours: 6, empties: 2, minLen: 13, mystery: 1 },
    { colours: 6, empties: 3, minLen: 14, locks: 1, restricted: 1 },
    { colours: 7, empties: 2, minLen: 18, minDead: 0.2 },
  ][step];
}

export function precisionSpec(step) {
  // Small enough that A* proves the optimum.
  const c = step < 3 ? 4 : step < 8 ? 5 : 6;
  return { colours: c, empties: 2, minLen: c * 2 + 2, needOptimal: true, optBudget: 150000 };
}

export function rushSpec(step) {
  return { colours: step < 3 ? 3 : 4, empties: 2, minLen: step < 3 ? 4 : 7, optBudget: 20000 };
}

export function survivalSpec(step) {
  const c = Math.min(7, 4 + Math.floor(step / 3));
  const s = { colours: c, empties: 2, minLen: c * 2 };
  if (step >= 8 && step % 4 === 0) s.mystery = 1;
  if (step >= 10 && step % 5 === 0) { s.empties = 3; s.locks = 1; }
  return s;
}

export function mysterySpec(step) {
  return { colours: Math.min(7, 4 + Math.floor(step / 4)), empties: 2, minLen: 8 + step, mystery: step < 2 ? 0.5 : 1 };
}

export function expertSpec(step) {
  const r = rng('expert' + step);
  const all = ['locks', 'restricted', 'fragile', 'linked', 'oneway', 'mystery', 'tight'];
  const picks = r.shuffle(all.slice()).slice(0, 2 + (step > 6 ? 1 : 0));
  const s = { colours: 6 + (step > 10 ? 1 : 0), empties: 3, minLen: 16, minDead: 0.1 };
  for (const p of picks) {
    if (p === 'mystery') s.mystery = 1;
    else if (p === 'oneway') s.oneway = 2;
    else if (p === 'tight') { s.empties = 2; s.colours = 5; }
    else s[p] = 1;
  }
  return s;
}

// Themed collections: each has its own mechanic, not only its own colours.
export const COLLECTIONS = [
  { id: 'ocean', name: 'Ocean', palette: 'ocean', blurb: 'Bottles of every size', spec: (i) => ({ colours: 4 + Math.floor(i / 4), caps: rng('oc' + i).shuffle([3, 4, 5, 6, 4, 5].slice(0, 4 + Math.floor(i / 4))), emptyCaps: [6, 5], minLen: 8 + i }) },
  { id: 'sunset', name: 'Sunset', palette: 'sunset', blurb: 'Colours hidden in the dusk', spec: (i) => ({ colours: 4 + Math.floor(i / 4), empties: 2, minLen: 8 + i, mystery: 1 }) },
  { id: 'botanical', name: 'Botanical', palette: 'botanical', blurb: 'Bottles that open as you grow', spec: (i) => ({ colours: 4 + Math.floor(i / 4), empties: 3, minLen: 8 + i, locks: 1, linked: i > 5 ? 1 : 0 }) },
  { id: 'retro', name: 'Retro', palette: 'retro', blurb: 'One-way bottles', spec: (i) => ({ colours: 4 + Math.floor(i / 4), empties: 3, minLen: 8 + i, oneway: i > 3 ? 2 : 1 }) },
  { id: 'midnight', name: 'Midnight', palette: 'neon', blurb: 'Very little room to work', spec: (i) => ({ colours: 3 + Math.floor(i / 4), empties: 1, cap: 4, emptyCaps: [i < 6 ? 5 : 4], minLen: 6 + i }) },
  { id: 'pastel', name: 'Pastel', palette: 'pastel', blurb: 'Bottles that take one colour', spec: (i) => ({ colours: 4 + Math.floor(i / 4), empties: 3, minLen: 8 + i, restricted: i > 5 ? 2 : 1 }) },
  { id: 'aurora', name: 'Aurora', palette: 'aurora', blurb: 'Fragile glass, mixed rules', spec: (i) => ({ colours: 4 + Math.floor(i / 4), empties: 3, minLen: 8 + i, fragile: 1, mystery: i > 7 ? 1 : 0 }) },
];
export const COLLECTION_SIZE = 12;

export function specFor(mode, n, opt) {
  switch (mode) {
    case 'classic': return classicSpec(n);
    case 'zen': return ZEN_SPECS[opt || 'medium'];
    case 'daily': return dailySpec(opt);
    case 'weekly': return weeklySpec(n);
    case 'precision': return precisionSpec(n);
    case 'rush': return rushSpec(n);
    case 'survival': return survivalSpec(n);
    case 'mystery': return mysterySpec(n);
    case 'expert': return expertSpec(n);
    case 'collection': return COLLECTIONS.find((c) => c.id === opt).spec(n);
  }
  throw new Error('Unknown mode ' + mode);
}

export function seedFor(mode, n, opt) {
  return `hueflow-${mode}-v${GEN_VERSION}-${opt ?? ''}-${n}`;
}
