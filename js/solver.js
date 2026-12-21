// Puzzle solver. It uses engine.canPour/pour, so it plays by exactly the player's rules.
//
// Search: A* with an admissible, consistent heuristic (colour segments left to merge), so with weight 1
// the first solution found is optimal. Weighted A* (weight > 1) finds a solution fast but not optimally.
// Budgets count expanded states, never milliseconds, so results are identical on every device (Daily Flow).
// If the open list empties without hitting the budget, every reachable state was visited: the state is
// proven unsolvable. Hitting the budget proves nothing and is reported as 'unknown'.

import { canPour, pour, isWon, isSealed, canSource } from './engine.js';

// Bottles with no special rule and not referenced by another bottle's lock are interchangeable.
export function sortableMask(s) {
  const ref = new Set();
  for (const x of s.b) if (x.lock && (x.lock.k === 'empty' || x.lock.k === 'link')) ref.add(x.lock.b);
  return s.b.map((x, i) => !x.lock && x.only === null && x.uses === null && !x.io && !ref.has(i));
}

function bottleKey(x) {
  let k = String.fromCharCode(48 + x.cap);
  for (const c of x.l) k += String.fromCharCode(97 + c);
  if (x.hid) k += '~' + x.hid;
  return k;
}

export function keyOf(s, mask) {
  const plain = [];
  let fixed = '';
  for (let i = 0; i < s.b.length; i++) {
    const x = s.b[i];
    if (mask[i]) plain.push(bottleKey(x));
    else fixed += bottleKey(x) + (x.open ? '' : '!') + (x.uses === null ? '' : '#' + x.uses) + '|';
  }
  plain.sort();
  return fixed + '/' + plain.join('|');
}

// Lower bound on moves left: every move merges at most one segment, and the goal has one per colour.
export function heuristic(s) {
  let seg = 0, colours = 0;
  for (const x of s.b) {
    const l = x.l;
    for (let i = 0; i < l.length; i++) if (i === 0 || l[i] !== l[i - 1]) seg++;
  }
  for (const t of s.tot) if (t) colours++;
  return seg - colours;
}

// Moves worth trying, pruned only where the pruned move leads to a state symmetric to one kept.
export function successors(s, mask) {
  const out = [];
  const n = s.b.length;
  for (let a = 0; a < n; a++) {
    if (!canSource(s, a)) continue;
    const A = s.b[a];
    const single = !A.hid && A.l.every((c) => c === A.l[0]);
    const seenEmpty = new Set();
    for (let b = 0; b < n; b++) {
      if (canPour(s, a, b)) continue;
      const B = s.b[b];
      if (!B.l.length && mask[b]) {
        if (seenEmpty.has(B.cap)) continue; // identical empty bottles: try one
        seenEmpty.add(B.cap);
        if (single && mask[a] && A.cap === B.cap) continue; // moving a whole single-colour bottle into a twin
      }
      const r = pour(s, a, b);
      out.push([a, b, r.state]);
    }
  }
  return out;
}

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(x) {
    const a = this.a; a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (less(a[i], a[p])) { [a[i], a[p]] = [a[p], a[i]]; i = p; } else break;
    }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && less(a[l], a[m])) m = l;
        if (r < a.length && less(a[r], a[m])) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]]; i = m;
      }
    }
    return top;
  }
}
// f first, then deeper nodes (fewer moves left), then insertion order for determinism.
const less = (x, y) => x.f !== y.f ? x.f < y.f : x.h !== y.h ? x.h < y.h : x.id < y.id;

/**
 * solve(state, { budget, weight })
 * → { status: 'solved' | 'unsolvable' | 'unknown', moves: [[a,b],…], optimal, expanded }
 */
export function solve(s0, opts = {}) {
  const budget = opts.budget ?? 60000;
  const weight = opts.weight ?? 1;
  if (isWon(s0)) return { status: 'solved', moves: [], optimal: true, expanded: 0 };
  const mask = sortableMask(s0);
  const best = new Map();
  const open = new Heap();
  let id = 0, expanded = 0;
  const h0 = heuristic(s0);
  const k0 = keyOf(s0, mask);
  open.push({ s: s0, g: 0, h: h0, f: weight * h0, id: id++, p: null, m: null, _k: k0 });
  best.set(k0, 0);
  while (open.size) {
    const node = open.pop();
    if (best.get(node._k) < node.g) continue;
    if (isWon(node.s)) {
      const moves = [];
      for (let x = node; x.p; x = x.p) moves.push(x.m);
      moves.reverse();
      return { status: 'solved', moves, optimal: weight === 1, expanded };
    }
    if (++expanded > budget) return { status: 'unknown', moves: null, optimal: false, expanded };
    for (const [a, b, s] of successors(node.s, mask)) {
      const g = node.g + 1;
      const k = keyOf(s, mask);
      const old = best.get(k);
      if (old !== undefined && old <= g) continue;
      best.set(k, g);
      const h = heuristic(s);
      open.push({ s, g, h, f: g + weight * h, id: id++, p: node, m: [a, b], _k: k });
    }
  }
  return { status: 'unsolvable', moves: null, optimal: false, expanded };
}

// Fast solution first, then try to prove the optimum within a budget.
export function analyse(s, { fastBudget = 40000, optBudget = 60000 } = {}) {
  let fast = solve(s, { budget: fastBudget, weight: 3 });
  if (fast.status === 'unknown') fast = solve(s, { budget: fastBudget, weight: 8 });
  if (fast.status !== 'solved') return { status: fast.status, moves: null, optimal: false, par: null };
  if (fast.moves.length === 0) return { status: 'solved', moves: [], optimal: true, par: 0 };
  let opt = optBudget > 0 ? solve(s, { budget: optBudget, weight: 1 }) : { status: 'unknown' };
  if (opt.status === 'solved') return { status: 'solved', moves: opt.moves, optimal: true, par: opt.moves.length };
  // Not verified: improve the target with a gentler weight, label it a target.
  const mid = solve(s, { budget: fastBudget, weight: 1.6 });
  const moves = mid.status === 'solved' && mid.moves.length < fast.moves.length ? mid.moves : fast.moves;
  return { status: 'solved', moves, optimal: false, par: moves.length };
}

// Breadth-first search, used by tests to cross-check A* optimality on small puzzles.
export function bfs(s0, budget = 200000) {
  const mask = sortableMask(s0);
  const seen = new Set([keyOf(s0, mask)]);
  let frontier = [s0], depth = 0, count = 0;
  if (isWon(s0)) return 0;
  while (frontier.length) {
    const next = [];
    depth++;
    for (const s of frontier) {
      for (const [, , t] of successors(s, mask)) {
        const k = keyOf(t, mask);
        if (seen.has(k)) continue;
        if (isWon(t)) return depth;
        seen.add(k);
        next.push(t);
        if (++count > budget) return -2;
      }
    }
    frontier = next;
  }
  return -1;
}

/**
 * Hint from the current state.
 * → { status: 'move' | 'won' | 'deadlock' | 'unknown', move: [a,b], optimal, left }
 */
export function hint(s, budget = 50000) {
  if (isWon(s)) return { status: 'won' };
  let r = solve(s, { budget, weight: 1 });
  if (r.status === 'unknown') r = solve(s, { budget, weight: 3 });
  if (r.status === 'unknown') r = solve(s, { budget, weight: 8 });
  if (r.status === 'solved') return { status: 'move', move: r.moves[0], optimal: r.optimal, left: r.moves.length, path: r.moves };
  return { status: r.status === 'unsolvable' ? 'deadlock' : 'unknown' };
}

// Quick dead-end check used after each move: no legal move at all is a certain deadlock.
export function stuck(s) {
  if (isWon(s)) return false;
  for (let a = 0; a < s.b.length; a++) {
    if (!canSource(s, a)) continue;
    for (let b = 0; b < s.b.length; b++) if (!canPour(s, a, b)) return false;
  }
  return true;
}

export { isSealed };
