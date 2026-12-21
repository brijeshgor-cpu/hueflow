// Save management. One versioned record in localStorage; statistics live apart from active puzzle saves.
// Storage may be missing or full (private mode, sandboxed frames): every access is wrapped, the game runs regardless.

export const SAVE_VERSION = 1;
const KEY = 'hueflow:save';

export function blank() {
  return {
    v: SAVE_VERSION,
    prefs: { theme: 'auto', palette: 'classic', bottle: 'classic', speed: 'standard', sound: true, volume: 0.6, haptics: true, symbols: false, zenCounter: true, zenDiff: 'medium', seenHow: false },
    prog: { classic: 1, levels: {}, mystery: 0, expert: 0, collections: {}, precision: { relaxed: 0, tight: 0, perfect: 0 } },
    stats: {
      done: 0, pours: 0, perfect: 0, effSum: 0, effN: 0, fastest: null, timeSum: 0, timeN: 0, hints: 0, undos: 0,
      byMode: {}, flowRun: 0, flowBest: 0, noUndoRun: 0, noUndoBest: 0,
    },
    records: { survival: 0, survivalRuns: 0, rush: { 60: 0, 180: 0, 300: 0 } },
    daily: { results: {}, streak: 0, best: 0, last: null },
    weekly: {},
    ach: {},
    sessions: {},
    recorded: [],
  };
}

export function migrate(d) {
  if (!d || typeof d !== 'object') return blank();
  const b = blank();
  // v1 is the first format; future versions convert here, field by field, without dropping progress.
  const out = { ...b, ...d, v: SAVE_VERSION };
  out.prefs = { ...b.prefs, ...(d.prefs || {}) };
  out.prog = { ...b.prog, ...(d.prog || {}) };
  out.stats = { ...b.stats, ...(d.stats || {}) };
  out.records = { ...b.records, ...(d.records || {}), rush: { ...b.records.rush, ...((d.records || {}).rush || {}) } };
  out.daily = { ...b.daily, ...(d.daily || {}) };
  return out;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { /* storage unavailable */ }
  return blank();
}

let timer = null;
export function save(d, now = false) {
  const write = () => {
    timer = null;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
    try { self.claude?.hot?.snapshot?.(() => d); } catch (e) { /* ignore */ }
  };
  if (now) { clearTimeout(timer); write(); return; }
  if (!timer) timer = setTimeout(write, 60);
}

export function reset() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  return blank();
}
