// Scoring (Perfect Pour), statistics and achievements.

export function rate({ moves, par, optimal, hints, undos }) {
  const eff = par && moves ? Math.min(1, par / moves) : 0;
  const perfect = optimal && moves === par && !hints && !undos;
  const stars = perfect ? 3 : eff >= 0.9 ? 3 : eff >= 0.7 ? 2 : 1;
  let label;
  if (perfect) label = 'Perfect Pour';
  else if (!optimal && moves <= par && !hints && !undos) label = 'Target beaten';
  else label = ['', 'Completed', 'Good flow', 'Smooth flow'][stars];
  return { eff, perfect, stars, label };
}

export const fmtTime = (ms) => {
  const s = Math.round(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

// Record a finished puzzle once (sessions carry a uid; a reload never counts it twice).
export function record(D, sess, r) {
  if (D.recorded.includes(sess.uid)) return false;
  D.recorded.push(sess.uid);
  if (D.recorded.length > 400) D.recorded.splice(0, D.recorded.length - 400);
  const S = D.stats;
  S.done++;
  if (r.perfect) S.perfect++;
  if (sess.puzzle.optimal) { S.effSum += r.eff; S.effN++; }
  S.timeSum += sess.elapsed; S.timeN++;
  if (S.fastest === null || sess.elapsed < S.fastest) S.fastest = sess.elapsed;
  S.hints += sess.hints; S.undos += sess.undos;
  const m = (S.byMode[sess.mode] = S.byMode[sess.mode] || { done: 0, perfect: 0, bestTime: null, effSum: 0, effN: 0, byDiff: {} });
  m.done++;
  if (r.perfect) m.perfect++;
  if (m.bestTime === null || sess.elapsed < m.bestTime) m.bestTime = sess.elapsed;
  if (sess.puzzle.optimal) { m.effSum += r.eff; m.effN++; }
  const dl = sess.puzzle.difficulty?.label || '—';
  m.byDiff[dl] = (m.byDiff[dl] || 0) + 1;
  S.flowRun++; S.flowBest = Math.max(S.flowBest, S.flowRun);
  if (!sess.undos) { S.noUndoRun++; S.noUndoBest = Math.max(S.noUndoBest, S.noUndoRun); } else S.noUndoRun = 0;
  return true;
}

export const ACHIEVEMENTS = [
  { id: 'first', t: 'First Pour', d: 'Complete your first puzzle.', ok: (D) => D.stats.done >= 1 },
  { id: 'perfect1', t: 'Perfect Pour', d: 'Solve a puzzle in the verified minimum moves, without help.', ok: (D) => D.stats.perfect >= 1 },
  { id: 'flow10', t: 'In the Flow', d: 'Complete 10 puzzles in a row without abandoning one.', ok: (D) => D.stats.flowBest >= 10 },
  { id: 'master', t: 'Colour Master', d: 'Complete 100 levels.', ok: (D) => D.stats.done >= 100 },
  { id: 'noundo', t: 'No Looking Back', d: 'Complete 10 puzzles in a row without undo.', ok: (D) => D.stats.noUndoBest >= 10 },
  { id: 'mystery', t: 'Mystery Solved', d: 'Complete your first Mystery puzzle.', ok: (D, x) => (D.stats.byMode.mystery?.done || 0) >= 1 || x?.mech?.includes('mystery') },
  { id: 'pressure', t: 'Under Pressure', d: 'Complete a Precision puzzle.', ok: (D) => (D.stats.byMode.precision?.done || 0) >= 1 },
  { id: 'flowstate', t: 'Flow State', d: 'Complete 20 puzzles in one Survival run.', ok: (D) => D.records.survival >= 20 },
  { id: 'ritual', t: 'Daily Ritual', d: 'Keep a seven-day Daily Flow streak.', ok: (D) => D.daily.best >= 7 },
  { id: 'logic', t: 'Liquid Logic', d: 'Complete an Expert puzzle without help.', ok: (D, x) => x?.mode === 'expert' && !x.hints && !x.undos },
  { id: 'perfectionist', t: 'The Perfectionist', d: 'Earn 50 Perfect Pours.', ok: (D) => D.stats.perfect >= 50 },
  { id: 'thousand', t: 'One Thousand Pours', d: 'Make 1,000 successful pours.', ok: (D) => D.stats.pours >= 1000 },
];

// Returns newly unlocked achievements.
export function checkAch(D, ctx) {
  const out = [];
  for (const a of ACHIEVEMENTS) {
    if (D.ach[a.id]) continue;
    if (a.ok(D, ctx)) { D.ach[a.id] = Date.now(); out.push(a); }
  }
  return out;
}

export function unlockMet(D, u) {
  if (!u) return true;
  switch (u.k) {
    case 'classic': return D.prog.classic > u.n;
    case 'done': return D.stats.done >= u.n;
    case 'perfect': return D.stats.perfect >= u.n;
    case 'streak': return D.daily.best >= u.n;
    case 'mystery': return (D.stats.byMode.mystery?.done || 0) >= u.n;
    case 'survival': return D.records.survival >= u.n;
    case 'rush': return D.records.rush[60] >= u.n;
    case 'collection': return Object.values(D.prog.collections).some((c) => Object.keys(c).length >= 12);
  }
  return false;
}

// Daily Flow numbering and streaks use the player's local date.
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const DAILY_EPOCH = '2026-12-01';
export function dailyNumber(date) {
  const a = Date.UTC(...DAILY_EPOCH.split('-').map((x, i) => (i === 1 ? x - 1 : +x)));
  const b = Date.UTC(...date.split('-').map((x, i) => (i === 1 ? x - 1 : +x)));
  return Math.round((b - a) / 864e5) + 1;
}
export function prevDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  return localDate(new Date(y, m - 1, d - 1));
}
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - y0) / 864e5 + 1) / 7)).padStart(2, '0')}`;
}

export function dailyStreak(D, date) {
  // Streak counts consecutive days with an official completion, ending today or yesterday.
  let n = 0, d = D.daily.results[date] ? date : prevDate(date);
  while (D.daily.results[d]) { n++; d = prevDate(d); }
  return n;
}

export function shareText({ mode, title, moves, par, optimal, time, label, streak, hints, rank, total }) {
  const lines = [`HUEFLOW — ${title}`, '', 'Completed', `Moves: ${moves}/${par}${optimal ? '' : ' (target)'}`];
  if (label) lines.push(label);
  lines.push(`Time: ${time}`);
  if (hints) lines.push(`Hints: ${hints}`);
  if (mode === 'daily' && rank > 0) lines.push(`Leaderboard: #${rank} of ${total}`);
  if (mode === 'daily' && streak) lines.push(`Daily streak: ${streak} day${streak === 1 ? '' : 's'}`);
  return lines.join('\n');
}
