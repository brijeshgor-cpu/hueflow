// Game state engine: the one set of rules used by the player, the solver, the generator and the hint system.
//
// A puzzle is { bottles: [Bottle], tot: [units per colour] }.
// A bottle is { cap, l, hid, lock, only, uses, io, open }:
//   cap   capacity in units
//   l     colours, bottom to top (integers)
//   hid   number of hidden units at the bottom (Mystery); the top unit is always visible
//   lock  null or an unlock condition: {k:'colour', c} seal colour c · {k:'count', n} seal n bottles ·
//         {k:'empty', b} empty bottle b · {k:'link', b} seal bottle b (linked bottles)
//   only  null or the one colour this bottle accepts (restricted)
//   uses  null or transfers left (fragile); at 0 the bottle is spent
//   io    null, 'in' (receive only) or 'out' (pour only)
//   open  false while a lock is unmet; once met it stays open
// States are immutable: pour() returns a new state and shares unchanged bottles.

export function makeState(puzzle) {
  const tot = puzzle.tot ? puzzle.tot.slice() : countColours(puzzle.bottles);
  const b = puzzle.bottles.map((x) => ({
    cap: x.cap,
    l: x.l.slice(),
    hid: Math.min(x.hid | 0, Math.max(0, x.l.length - 1)),
    lock: x.lock || null,
    only: x.only ?? null,
    uses: x.uses ?? null,
    io: x.io || null,
    open: x.open ?? !x.lock,
  }));
  return unlock({ b, tot });
}

export function countColours(bottles) {
  const tot = [];
  for (const x of bottles) for (const c of x.l) tot[c] = (tot[c] || 0) + 1;
  for (let i = 0; i < tot.length; i++) tot[i] = tot[i] || 0;
  return tot;
}

export const top = (x) => x.l[x.l.length - 1];

export function isSealed(x, tot) {
  const n = x.l.length;
  if (!n || x.hid) return false;
  const c = x.l[0];
  if (n !== tot[c]) return false;
  for (let i = 1; i < n; i++) if (x.l[i] !== c) return false;
  return true;
}

export function sealedCount(s) {
  let n = 0;
  for (const x of s.b) if (isSealed(x, s.tot)) n++;
  return n;
}

export function coloursInPlay(s) {
  let n = 0;
  for (const t of s.tot) if (t) n++;
  return n;
}

export function isWon(s) {
  for (const x of s.b) if (x.l.length && !isSealed(x, s.tot)) return false;
  return true;
}

// Units that would move: the consecutive same-colour visible units at the top.
export function topRun(x) {
  const n = x.l.length;
  if (!n) return 0;
  const c = x.l[n - 1];
  let k = 1;
  while (k < n - x.hid && x.l[n - 1 - k] === c) k++;
  return k;
}

export const REASONS = {
  same: 'Pick a different bottle.',
  'locked-src': 'That bottle is locked.',
  'locked-dst': 'That bottle is locked.',
  worn: 'That fragile bottle has no transfers left.',
  'in-only': 'That bottle can only receive liquid.',
  'out-only': 'That bottle can only pour.',
  empty: 'That bottle is empty.',
  sealed: 'That bottle is complete.',
  'sealed-dst': 'That bottle is complete.',
  full: 'No room in that bottle.',
  restricted: 'That bottle only takes one colour.',
  mismatch: 'Colours must match.',
};

export function canPour(s, a, b) {
  if (a === b) return 'same';
  const A = s.b[a], B = s.b[b];
  if (!A.open) return 'locked-src';
  if (!B.open) return 'locked-dst';
  if (A.uses === 0 || B.uses === 0) return 'worn';
  if (A.io === 'in') return 'in-only';
  if (B.io === 'out') return 'out-only';
  if (!A.l.length) return 'empty';
  if (isSealed(A, s.tot)) return 'sealed';
  if (B.l.length && isSealed(B, s.tot)) return 'sealed-dst';
  if (B.l.length >= B.cap) return 'full';
  const c = top(A);
  if (B.only !== null && B.only !== c) return 'restricted';
  if (B.l.length && top(B) !== c) return 'mismatch';
  return '';
}

// Bottles a player could pour from right now (has liquid, open, not spent, not receive-only, not sealed).
export function canSource(s, a) {
  const A = s.b[a];
  return A.open && A.uses !== 0 && A.io !== 'in' && A.l.length > 0 && !isSealed(A, s.tot);
}

export function pour(s, a, b) {
  const why = canPour(s, a, b);
  if (why) return { ok: false, why, state: s };
  const A = s.b[a], B = s.b[b];
  const c = top(A);
  const n = Math.min(topRun(A), B.cap - B.l.length);
  const b2 = s.b.slice();
  const la = A.l.slice(0, A.l.length - n);
  b2[a] = { ...A, l: la, hid: Math.min(A.hid, Math.max(0, la.length - 1)), uses: A.uses === null ? null : A.uses - 1 };
  b2[b] = { ...B, l: B.l.concat(Array(n).fill(c)), uses: B.uses === null ? null : B.uses - 1 };
  const before = A.hid;
  const ns = unlock({ b: b2, tot: s.tot });
  const sealedNow = isSealed(ns.b[b], ns.tot) && !isSealed(B, s.tot);
  const opened = [];
  for (let i = 0; i < ns.b.length; i++) if (ns.b[i].open && !s.b[i].open) opened.push(i);
  return { ok: true, state: ns, n, c, sealed: sealedNow ? b : -1, revealed: before > ns.b[a].hid ? a : -1, opened };
}

function lockMet(s, k) {
  switch (k.k) {
    case 'colour': return s.b.some((x) => x.l.length && x.l[0] === k.c && isSealed(x, s.tot));
    case 'count': return sealedCount(s) >= k.n;
    case 'empty': return s.b[k.b].l.length === 0;
    case 'link': return isSealed(s.b[k.b], s.tot);
  }
  return false;
}

export function unlock(s) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < s.b.length; i++) {
      const x = s.b[i];
      if (!x.open && lockMet(s, x.lock)) {
        s.b[i] = { ...x, open: true };
        changed = true;
      }
    }
  }
  return s;
}

export function legalMoves(s) {
  const out = [];
  for (let a = 0; a < s.b.length; a++) {
    if (!canSource(s, a)) continue;
    for (let b = 0; b < s.b.length; b++) if (!canPour(s, a, b)) out.push([a, b]);
  }
  return out;
}

// Completion progress 0..1: sealed colours over colours in play.
export function progress(s) {
  const k = coloursInPlay(s);
  return k ? sealedCount(s) / k : 1;
}

// Serialisable copy (for saves).
export function toJSON(s) {
  return { b: s.b.map((x) => ({ cap: x.cap, l: x.l, hid: x.hid, lock: x.lock, only: x.only, uses: x.uses, io: x.io, open: x.open })), tot: s.tot };
}
export function fromJSON(o) {
  return { b: o.b.map((x) => ({ ...x, l: x.l.slice() })), tot: o.tot.slice() };
}
