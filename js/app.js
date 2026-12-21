// HueFlow interface: screens, game modes, input, saves. Rules live in engine.js; this file never changes them.

import { makeState, pour, canPour, canSource, isWon, progress, coloursInPlay, sealedCount, toJSON, fromJSON, REASONS, top, topRun, isSealed } from './engine.js';
import { stuck } from './solver.js';
import { COLLECTIONS, COLLECTION_SIZE, ZEN_SPECS } from './generator.js';
import { Renderer, wait } from './render.js';
import { PALETTES, BOTTLES, palette } from './themes.js';
import { load, save, reset as resetSave } from './store.js';
import { rate, record, checkAch, ACHIEVEMENTS, unlockMet, fmtTime, localDate, dailyNumber, dailyStreak, isoWeek, shareText, prevDate } from './score.js';
import { sfx, buzz } from './audio.js';
import { VERSION } from './version.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const IC = {
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
  restart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z"/></svg>',
  flask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5c.6 3-1 4.8-2.6 6.6C7.8 10.9 6 12.8 6 15.6A6 6 0 0 0 12 21.5a6 6 0 0 0 6-5.9c0-2.4-1.1-4.2-2.4-5.6-.2 1.3-.8 2.4-1.8 3 .4-3.6-.8-7.6-1.8-10.5z"/><path d="M12 21.5a2.8 2.8 0 0 1-2.8-2.8c0-1.7 1.4-2.6 2.2-4 .7 1.3 3.4 2.3 3.4 4a2.8 2.8 0 0 1-2.8 2.8z" fill="#FFF3D6" opacity=".85"/></svg>',
  medal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="14" r="6"/><path d="M9 3l3 5 3-5"/></svg>',
};
function icons(root = document) { root.querySelectorAll('[data-ic]').forEach((e) => { if (!e._ic) { e.innerHTML = IC[e.dataset.ic] || ''; e._ic = 1; } }); }

// ---------------- State ----------------
let D = load();
const P = D.prefs;
sfx.prefs = P;
const R = new Renderer($('#board'), P);
R.onPourStart = (n, f0, f1, dur) => sfx.pour(n, f0, f1, dur);
R.onLand = () => buzz(P, 8);
R.availH = () => {
  const b = $('#board').getBoundingClientRect();
  const tools = $('.tools').getBoundingClientRect();
  const motto = $('.motto');
  return Math.max(260, window.innerHeight - b.top - (tools.height + 30) - (motto.offsetParent ? 40 : 0) - 10);
};
let G = null; // current game

// ---------------- Worker bridge ----------------
let W = null, seq = 0;
const pend = new Map();
let localMods = null;
async function local(op, args) {
  if (!localMods) localMods = await Promise.all([import('./generator.js'), import('./solver.js')]);
  const [gen, sol] = localMods;
  await wait(16);
  if (op === 'gen') return gen.generate(gen.specFor(args.mode, args.n, args.opt), gen.seedFor(args.mode, args.n, args.opt));
  if (op === 'hint') return sol.hint(fromJSON(args.state), args.budget);
  if (op === 'check') return { status: sol.solve(fromJSON(args.state), { budget: args.budget || 25000, weight: 3 }).status };
}
function initWorker() {
  try {
    W = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    W.onmessage = (e) => {
      const p = pend.get(e.data.id);
      if (!p) return;
      pend.delete(e.data.id);
      e.data.ok ? p.res(e.data.out) : p.rej(new Error(e.data.err));
    };
    W.onerror = () => {
      W = null;
      for (const [id, p] of pend) { pend.delete(id); local(p.op, p.args).then(p.res, p.rej); }
    };
  } catch (e) { W = null; }
}
function call(op, args) {
  if (!W) return local(op, args);
  return new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej, op, args }); W.postMessage({ id, op, args }); });
}
const genCache = new Map();
function getPuzzle(mode, n, opt) {
  const k = `${mode}|${n}|${opt ?? ''}`;
  if (!genCache.has(k)) genCache.set(k, call('gen', { mode, n, opt }).catch((e) => { genCache.delete(k); throw e; }));
  return genCache.get(k);
}

// ---------------- Helpers ----------------
function toast(msg, ms = 2200) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
function say(msg) { const l = $('#live'); l.textContent = ''; setTimeout(() => (l.textContent = msg), 30); }
const persist = (now) => save(D, now);

let sheetEl = null;
function sheet(html, { onClose, dismiss = true } = {}) {
  closeSheet();
  const s = document.createElement('div');
  s.className = 'scrim';
  s.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  if (dismiss) s.addEventListener('click', (e) => { if (e.target === s) closeSheet(); });
  s._onClose = onClose;
  s._dismiss = dismiss;
  document.body.appendChild(s);
  icons(s);
  sheetEl = s;
  setTimeout(() => s.querySelector('button, [tabindex]')?.focus(), 50);
  return s.querySelector('.sheet');
}
function closeSheet() {
  if (!sheetEl) return;
  const s = sheetEl; sheetEl = null;
  s.remove();
  s._onClose?.();
}

function applyPrefs() {
  const pal = palette(P.palette);
  const root = document.documentElement;
  const theme = pal.dark ? 'dark' : P.theme;
  if (theme === 'auto') { if (root.dataset.ours) { delete root.dataset.theme; delete root.dataset.ours; } }
  else { root.dataset.theme = theme; root.dataset.ours = '1'; }
  root.classList.toggle('rm', P.speed === 'reduced');
  sfx.prefs = P;
}

// ---------------- Modes ----------------
const MODES = {
  classic: { name: 'Classic', title: (g) => `Level ${g.n}` },
  zen: { name: 'Zen', title: (g) => ({ easy: 'Easy', medium: 'Medium', hard: 'Hard' }[g.opt] + ' flow') },
  daily: { name: 'Daily Flow', title: (g) => `Daily #${dailyNumber(g.opt)}` },
  weekly: { name: 'Weekly challenge', title: (g) => `Puzzle ${g.n + 1} of 5` },
  mystery: { name: 'Mystery', title: (g) => `Puzzle ${g.n + 1}` },
  precision: { name: 'Precision', title: (g) => `Challenge ${g.n + 1}` },
  rush: { name: 'Rush', title: (g) => `${g.extra.score} solved` },
  survival: { name: 'Survival', title: (g) => `Puzzle ${g.n + 1}` },
  expert: { name: 'Expert', title: (g) => `Puzzle ${g.n + 1}` },
  collection: { name: 'Collection', title: (g) => `${COLLECTIONS.find((c) => c.id === g.opt).name} ${g.n + 1}/${COLLECTION_SIZE}` },
};
const MECH_INFO = {
  mystery: 'Grey layers are hidden. Their colour shows once the layers above them are poured away.',
  locked: 'A locked bottle opens when its condition, shown under it, is met.',
  linked: 'Linked bottles: seal the bottle shown to open its partner.',
  restricted: 'A bottle with a colour dot at the neck only accepts that colour.',
  fragile: 'Fragile bottles allow only a set number of transfers, in or out.',
  oneway: 'Arrows mark one-way bottles: down means receive only, up means pour only.',
};
const PRECISION = { relaxed: { name: 'Relaxed', slack: 6 }, tight: { name: 'Tight', slack: 2 }, perfect: { name: 'Perfect', slack: 0 } };
const sessKey = (mode, opt) => (mode === 'collection' ? 'collection:' + opt : mode);

function serial(g) {
  return { key: g.key, uid: g.uid, mode: g.mode, n: g.n, opt: g.opt, puzzle: g.puzzle, state: toJSON(g.state), hist: g.hist.map(toJSON), log: g.log, acts: g.acts, moves: g.moves, undos: g.undos, hints: g.hints, restarts: g.restarts, elapsed: g.elapsed, status: g.status, extra: g.extra, lastGood: g.lastGood, recorded: g.recorded };
}
function revive(o) {
  return { acts: [], ...o, state: fromJSON(o.state), hist: o.hist.map(fromJSON), start: makeState(o.puzzle), sel: -1, busy: false, hintStage: 0, hintRes: null, ver: 0 };
}
function saveGame() {
  if (!G) return;
  D.sessions[G.key] = serial(G);
  D.lastKey = G.key;
  persist();
}

async function startGame(mode, n, opt, extra = {}) {
  closeSheet();
  const key = sessKey(mode, opt);
  show('play');
  G = null;
  const board = $('#board');
  board.innerHTML = '<div class="loading">Mixing colours…</div>';
  $('#banner').className = 'banner';
  $('#pMode').textContent = MODES[mode].name;
  $('#pTitle').textContent = '';
  $('#pSub').textContent = '';
  $('#pExtra').innerHTML = '';
  let puzzle;
  try { puzzle = await getPuzzle(mode, n, opt); } catch (e) { board.innerHTML = '<div class="loading">Something went wrong while making this puzzle. Please try again.</div>'; return; }
  if (mode === 'survival') extra.allow = puzzle.par + Math.max(3, 9 - Math.floor(n / 3));
  if (mode === 'precision') extra.limit = puzzle.par + PRECISION[extra.tier].slack;
  const s = makeState(puzzle);
  G = { key, uid: `${key}-${n}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, mode, n, opt, puzzle, start: s, state: s, hist: [], log: [], acts: [], moves: 0, undos: 0, hints: 0, restarts: 0, elapsed: 0, status: 'play', extra, lastGood: 0, recorded: false, sel: -1, busy: false, hintStage: 0, hintRes: null, ver: 0 };
  saveGame();
  if (mode === 'daily' && !extra.practice) lbToken(G);
  drawGame(true);
  prefetchNext();
  introMechanics();
}

function resumeGame(key) {
  const o = D.sessions[key];
  if (!o) return false;
  G = revive(o);
  show('play');
  drawGame(true);
  if (G.status === 'won') setTimeout(() => winSheet(), 200);
  return true;
}

function prefetchNext() {
  if (!G) return;
  const { mode, n, opt } = G;
  if (['classic', 'mystery', 'expert', 'weekly', 'survival', 'rush', 'precision', 'collection'].includes(mode)) setTimeout(() => getPuzzle(mode, n + 1, opt).catch(() => {}), 400);
}

function introMechanics() {
  const seen = (P.seenMech = P.seenMech || {});
  const fresh = G.puzzle.mechanics.filter((m) => !seen[m] && MECH_INFO[m]);
  if (!fresh.length) {
    if (G.mode === 'classic' && G.n === 1 && !P.seenHow) howTo();
    return;
  }
  fresh.forEach((m) => (seen[m] = 1));
  persist();
  banner(`<b>New:</b> ${fresh.map((m) => MECH_INFO[m]).join(' ')}`, [['Got it', () => banner('')]]);
}

function howTo() {
  P.seenHow = true; persist();
  sheet(`<h2>How to play</h2><p class="lead">Sort every colour into its own bottle.</p>
  <div class="how"><div><b>1</b>Tap a bottle to pick it up.</div><div><b>2</b>Tap another to pour. Liquid only lands on the same colour or in an empty bottle, and only if there is room.</div><div><b>3</b>A bottle seals itself once it holds all of one colour. Fewer moves earns a better rating; the verified minimum is a <b style="width:auto;height:auto;background:none;display:inline">Perfect Pour</b>.</div></div>
  <div class="acts"><button class="btn pri" id="hwOk">Start</button></div>`);
  $('#hwOk').onclick = closeSheet;
}

// ---------------- Drawing the game ----------------
function drawGame(rebuild) {
  if (!G) return;
  R.paletteId = G.mode === 'collection' && P.palette === 'classic' ? COLLECTIONS.find((c) => c.id === G.opt).palette : null;
  hud();
  if (rebuild) {
    // Build, then measure: shrink until the toolbar fits on screen (labels and wrapping vary).
    R.fit = 1;
    for (let k = 0; k < 6; k++) {
      R.build(G.state);
      const over = $('.tools').getBoundingClientRect().bottom + 12 - window.innerHeight;
      if (over <= 0 || R.W <= 34) break;
      const bh = $('#board').getBoundingClientRect().height;
      R.fit *= Math.max(0.6, Math.min(0.97, 1 - over / Math.max(200, bh)));
    }
    R.els.forEach((el, i) => { el.onclick = () => tap(i); });
  } else R.updateAll(G.state, true);
  R.setSel(G.sel);
  hud();
}

function hud() {
  if (!G) return;
  $('#pMode').textContent = MODES[G.mode].name;
  $('#pTitle').textContent = MODES[G.mode].title(G);
  const showMoves = G.mode !== 'zen' || P.zenCounter;
  $('#pSub').textContent = showMoves ? `${G.moves} move${G.moves === 1 ? '' : 's'}` : ' ';
  $('#pBar').style.width = (progress(G.state) * 100).toFixed(0) + '%';
  const x = [];
  const par = G.puzzle.par;
  if (G.mode === 'precision') x.push(`<span class="${G.moves >= G.extra.limit - 2 ? 'warn' : ''}">Limit <b>${G.moves}/${G.extra.limit}</b></span>`);
  else if (G.mode === 'survival') x.push(`<span class="lives" aria-label="${G.extra.lives} lives">${[0, 1, 2].map((k) => `<i class="${k < G.extra.lives ? '' : 'off'}"></i>`).join('')}</span><span>Allowance <b>${G.moves}/${G.extra.allow}</b></span><span>Score <b>${G.extra.score}</b></span>`);
  else if (G.mode === 'rush') x.push(`<span>Time <b id="rushT">${fmtTime(Math.max(0, G.extra.left))}</b></span><span>Best <b>${D.records.rush[G.extra.dur / 1000] || 0}</b></span>`);
  else if (G.mode !== 'zen' && par) x.push(`<span>${G.puzzle.optimal ? 'Perfect Pour in' : 'Target'} <b>${par}</b></span>`);
  if (G.mode !== 'rush' && G.mode !== 'zen') x.push(`<span id="clock">${fmtTime(G.elapsed)}</span>`);
  if (G.puzzle.difficulty && !['rush', 'survival'].includes(G.mode)) x.push(`<span>${G.puzzle.difficulty.label}</span>`);
  $('#pExtra').innerHTML = x.join('');
  $('#tUndo').disabled = !G.hist.length || G.status !== 'play';
  $('#tRestart').style.display = G.mode === 'survival' || G.mode === 'rush' ? 'none' : '';
  $('#tHint').disabled = G.status !== 'play';
}

function banner(html, acts = []) {
  const b = $('#banner');
  if (!html) { b.className = 'banner'; b.innerHTML = ''; return; }
  b.innerHTML = `<div>${html}</div>${acts.length ? `<div class="row">${acts.map((a, k) => `<button class="btn sm ${k === 0 ? 'pri' : ''}" data-k="${k}">${esc(a[0])}</button>`).join('')}</div>` : ''}`;
  b.className = 'banner on';
  b.querySelectorAll('[data-k]').forEach((btn) => (btn.onclick = acts[+btn.dataset.k][1]));
}

// ---------------- Input ----------------
function tap(i) {
  if (!G || G.busy || G.status !== 'play') return;
  sfx.unlock();
  R.settle(i);
  if (G.sel < 0) {
    if (canSource(G.state, i)) { G.sel = i; R.setSel(i); sfx.select(); buzz(P, 5); say(`Bottle ${i + 1} selected.`); }
    else { R.shake(i); const x = G.state.b[i]; say(!x.open ? REASONS['locked-src'] : x.uses === 0 ? REASONS.worn : x.io === 'in' ? REASONS['in-only'] : !x.l.length ? REASONS.empty : isSealed(x, G.state.tot) ? REASONS.sealed : 'Cannot pour from that bottle.'); }
    return;
  }
  if (G.sel === i) { G.sel = -1; R.setSel(-1); return; }
  const why = canPour(G.state, G.sel, i);
  if (why) {
    if (canSource(G.state, i) && (why === 'mismatch' || why === 'full')) { G.sel = i; R.setSel(i); sfx.select(); return; }
    R.shake(i); sfx.bad(); buzz(P, 20); say(REASONS[why]);
    return;
  }
  doPour(G.sel, i);
}

async function doPour(a, b) {
  const before = G.state;
  const r = pour(before, a, b);
  if (!r.ok) return;
  G.hist.push(before);
  G.state = r.state;
  G.log.push([a, b]);
  G.acts.push([a, b]);
  G.moves++;
  G.ver++;
  D.stats.pours++;
  G.sel = -1;
  G.hintStage = 0; G.hintRes = null; R.setHint([]);
  banner('');
  saveGame();
  G.busy = true;
  const anim = R.pour(a, b, r.c, before, r.state, P.speed);
  R.setSel(-1);
  await anim;
  if (!G) return;
  G.busy = false;
  R.updateAll(G.state, false);
  if (r.sealed >= 0) { sfx.seal(); buzz(P, 18); }
  say(`Poured ${r.n} ${R.colourName(r.c)} from bottle ${a + 1} into bottle ${b + 1}.${r.sealed >= 0 ? ` Bottle ${b + 1} complete.` : ''}${r.revealed >= 0 ? ` A hidden layer in bottle ${a + 1} is now ${R.colourName(top(G.state.b[a]))}.` : ''}${r.opened.length ? ` Bottle ${r.opened.map((x) => x + 1).join(' and ')} unlocked.` : ''}`);
  if (r.opened.length) toast(`Bottle ${r.opened.map((x) => x + 1).join(' and ')} unlocked`);
  hud();
  if (isWon(G.state)) return win();
  afterMove();
}

function afterMove() {
  const g = G;
  if (g.mode === 'precision' && g.moves >= g.extra.limit) return precisionFail();
  if (g.mode === 'survival' && g.moves >= g.extra.allow) return loseLife('Move allowance used up');
  if (stuck(g.state)) return deadlock(true);
  const v = g.ver;
  call('check', { state: toJSON(g.state), budget: 25000 }).then((res) => {
    if (G !== g || g.ver !== v || g.status !== 'play') return;
    if (res.status === 'solved') g.lastGood = g.hist.length;
    else if (res.status === 'unsolvable') deadlock(false);
  }).catch(() => {});
}

function deadlock(noMoves) {
  if (G.mode === 'survival') return loseLife(noMoves ? 'No moves left' : 'No way forward from here');
  const acts = [['Undo', undo], ['Restart', restart]];
  if (G.lastGood < G.hist.length && G.lastGood < G.hist.length - 1) acts.splice(1, 0, ['Back to last solvable', backToGood]);
  banner(noMoves ? 'No moves left. Undo or start again.' : 'This position can’t be solved any more (checked by the solver).', acts);
  say('No way forward from here.');
}

function undo() {
  if (!G || G.busy || !G.hist.length || G.status !== 'play') return;
  R.settle();
  G.state = G.hist.pop();
  G.undos++;
  G.acts.push('u');
  G.ver++;
  G.sel = -1; G.hintStage = 0; G.hintRes = null; R.setHint([]);
  if (G.lastGood > G.hist.length) G.lastGood = G.hist.length;
  banner('');
  R.updateAll(G.state, false);
  R.setSel(-1);
  hud(); saveGame();
  say('Move undone.');
}
function backToGood() {
  const steps = G.hist.length - G.lastGood;
  G.state = G.hist[G.lastGood];
  G.hist.length = G.lastGood;
  G.undos += 1;
  G.acts.push(['g', steps]);
  G.ver++;
  banner('');
  R.updateAll(G.state, false); hud(); saveGame();
  toast(`Back ${steps} move${steps === 1 ? '' : 's'} to a solvable position`);
}
function restart() {
  if (!G || G.busy) return;
  if (G.mode === 'survival' || G.mode === 'rush') return;
  closeSheet();
  R.settle();
  G.state = G.start; G.hist = []; G.moves = 0; G.restarts++; G.acts.push('r'); G.ver++; G.lastGood = 0; G.status = 'play';
  G.sel = -1; G.hintStage = 0; G.hintRes = null; R.setHint([]);
  banner('');
  R.updateAll(G.state, false); R.setSel(-1); hud(); saveGame();
  say('Puzzle restarted.');
}

// Progressive hint: source, then destination, then the reason, then an optional "Pour it".
async function hintTap() {
  if (!G || G.busy || G.status !== 'play') return;
  if (G.hintStage === 0) {
    const g = G, v = g.ver;
    $('#tHint').disabled = true;
    banner('Looking for the best route…');
    let res;
    try { res = await call('hint', { state: toJSON(g.state), budget: 40000 }); } catch (e) { res = { status: 'unknown' }; }
    if (G !== g || g.ver !== v) return;
    $('#tHint').disabled = false;
    if (res.status === 'deadlock') return deadlock(false);
    if (res.status !== 'move') { banner('No route found within the search limit. That doesn’t prove there isn’t one: try undoing a few moves.', [['Undo', undo], ['OK', () => banner('')]]); return; }
    g.hints++;
    g.hintRes = res; g.hintStage = 1;
    g.lastGood = g.hist.length;
    R.setHint([res.move[0]]);
    banner(`Start with bottle ${res.move[0] + 1}. Tap Hint again for where to pour.`);
    hud(); saveGame();
  } else if (G.hintStage === 1) {
    const [a, b] = G.hintRes.move;
    G.hintStage = 2;
    R.setHint([a, b]);
    banner(`Pour bottle ${a + 1} into bottle ${b + 1}.`, [['Why?', () => { G.hintStage = 2; hintTap(); }], ['Pour it', () => doPour(a, b)]]);
  } else {
    const [a, b] = G.hintRes.move;
    banner(explain(G.state, a, b, G.hintRes), [['Pour it', () => doPour(a, b)], ['Dismiss', () => banner('')]]);
  }
}

function explain(s, a, b, res) {
  const A = s.b[a], B = s.b[b];
  const c = top(A);
  const n = Math.min(topRun(A), B.cap - B.l.length);
  const name = R.colourName(c);
  let why;
  if (B.l.length + n === s.tot[c] && (!B.l.length || B.l.every((x) => x === c))) why = `This completes ${name}.`;
  else if (B.l.length) why = `It joins the ${name} already in bottle ${b + 1}.`;
  else if (A.l.length > n) why = `Moving it into the empty bottle uncovers the layer underneath${A.hid ? ', which is still hidden' : ''}.`;
  else why = `It frees bottle ${a + 1} for another colour.`;
  const route = res.optimal ? `This is on a shortest route: ${res.left} move${res.left === 1 ? '' : 's'} to finish from here.` : `A route from here finishes in about ${res.left} moves (not proven shortest).`;
  return `Pour ${name} from bottle ${a + 1} into bottle ${b + 1}. ${why} ${route}`;
}

// ---------------- Winning and losing ----------------
function win() {
  const g = G;
  g.status = 'won';
  g.sel = -1;
  setTimeout(() => { R.wave(); R.sparkle(); }, 380);
  sfx.win(); buzz(P, 30);
  const r = rate({ moves: g.moves, par: g.puzzle.par, optimal: g.puzzle.optimal, hints: g.hints, undos: g.undos });
  g.rating = r;
  let first = false;
  if (!g.recorded) {
    first = record(D, g, r);
    g.recorded = true;
  }
  if (first) progressAfterWin(g, r);
  const got = checkAch(D, { mode: g.mode, hints: g.hints, undos: g.undos, mech: g.puzzle.mechanics });
  saveGame(); persist(true);
  hud();
  if (g.mode === 'rush') { g.extra.score++; nextRush(); return; }
  if (g.mode === 'survival') { g.extra.score++; nextSurvival(); return; }
  setTimeout(() => { if (G === g) winSheet(); if (got.length) setTimeout(() => toast(`Achievement: ${got.map((a) => a.t).join(', ')}`, 3000), 600); }, P.speed === 'reduced' ? 150 : 1100);
}

function progressAfterWin(g, r) {
  const best = (o) => ({ best: Math.min(o?.best ?? Infinity, g.moves), stars: Math.max(o?.stars ?? 0, r.stars), perfect: (o?.perfect || false) || r.perfect, time: Math.min(o?.time ?? Infinity, g.elapsed) });
  if (g.mode === 'classic') { D.prog.levels[g.n] = best(D.prog.levels[g.n]); D.prog.classic = Math.max(D.prog.classic, g.n + 1); }
  if (g.mode === 'mystery') D.prog.mystery = Math.max(D.prog.mystery, g.n + 1);
  if (g.mode === 'expert') D.prog.expert = Math.max(D.prog.expert, g.n + 1);
  if (g.mode === 'precision') D.prog.precision[g.extra.tier] = Math.max(D.prog.precision[g.extra.tier] || 0, g.n + 1);
  if (g.mode === 'collection') { const c = (D.prog.collections[g.opt] = D.prog.collections[g.opt] || {}); c[g.n] = best(c[g.n]); }
  if (g.mode === 'daily' && !g.extra.practice && !D.daily.results[g.opt]) {
    D.daily.results[g.opt] = { moves: g.moves, par: g.puzzle.par, optimal: g.puzzle.optimal, time: g.elapsed, hints: g.hints, undos: g.undos, eff: r.eff, perfect: r.perfect, stars: r.stars, lb: { acts: g.acts, secs: Math.round(g.elapsed / 100) / 10, token: g.extra.token || null } };
    const st = dailyStreak(D, g.opt);
    D.daily.streak = st; D.daily.best = Math.max(D.daily.best, st); D.daily.last = g.opt;
  }
  if (g.mode === 'weekly') {
    const w = (D.weekly[g.opt] = D.weekly[g.opt] || { res: [] });
    w.res[g.n] = { moves: g.moves, par: g.puzzle.par, optimal: g.puzzle.optimal, hints: g.hints, undos: g.undos, eff: r.eff, stars: r.stars, time: g.elapsed };
  }
}

function winSheet() {
  const g = G;
  const r = g.rating || rate({ moves: g.moves, par: g.puzzle.par, optimal: g.puzzle.optimal, hints: g.hints, undos: g.undos });
  const title = g.mode === 'classic' ? `Level ${g.n} complete` : `${MODES[g.mode].title(g)} complete`;
  const opt = g.puzzle.optimal;
  let next = null, nextLabel = 'Next level';
  if (g.mode === 'classic') next = () => startGame('classic', g.n + 1);
  else if (g.mode === 'zen') { next = () => startGame('zen', Date.now() % 1e9, g.opt); nextLabel = 'Next puzzle'; }
  else if (['mystery', 'expert'].includes(g.mode)) { next = () => startGame(g.mode, g.n + 1); nextLabel = 'Next puzzle'; }
  else if (g.mode === 'precision') { next = () => startGame('precision', g.n + 1, null, { tier: g.extra.tier }); nextLabel = 'Next challenge'; }
  else if (g.mode === 'collection' && g.n + 1 < COLLECTION_SIZE) { next = () => startGame('collection', g.n + 1, g.opt); nextLabel = 'Next puzzle'; }
  else if (g.mode === 'weekly' && g.n < 4) { next = () => startGame('weekly', g.n + 1, g.opt); nextLabel = 'Next puzzle'; }
  let extraNote = '';
  if (g.mode === 'daily') {
    const off = D.daily.results[g.opt];
    extraNote = g.extra.practice ? '<p class="note">Practice run: your official result is kept.</p>' : `<p class="note">Daily streak: <b>${D.daily.streak}</b> day${D.daily.streak === 1 ? '' : 's'}. A new puzzle arrives at midnight.</p>`;
    if (g.extra.practice && off) extraNote += `<p class="note">Official: ${off.moves} moves, ${fmtTime(off.time)}.</p>`;
    extraNote += `<div class="lbbox" id="lbBox"></div>`;
  }
  if (g.mode === 'weekly' && g.n === 4) extraNote = weeklySummary(g.opt);
  const s = sheet(`<div class="res">
    <div class="big">${r.perfect ? 'PERFECT POUR' : r.label.toUpperCase()}</div>
    <h2>${esc(title)}</h2>
    <div class="stars" aria-label="${r.stars} of 3 stars">${[1, 2, 3].map((k) => `<span class="${k <= r.stars ? '' : 'off'}">★</span>`).join('')}</div>
    <dl class="kv">
      <dt>Your moves</dt><dd>${g.moves}</dd>
      <dt>${opt ? 'Optimal moves' : 'Target moves'}</dt><dd>${g.puzzle.par}</dd>
      <dt>Efficiency${opt ? '' : ' vs target'}</dt><dd>${Math.round(r.eff * 100)}%</dd>
      <dt>Time</dt><dd>${fmtTime(g.elapsed)}</dd>
      <dt>Hints used</dt><dd>${g.hints}</dd>
      <dt>Undos used</dt><dd>${g.undos}</dd>
    </dl>
    ${opt ? '' : '<p class="note">The target is the solver’s best route found within its search limit. It is not proven to be the minimum.</p>'}
    ${extraNote}
  </div>
  <div class="acts">
    ${next ? `<button class="btn pri" id="wNext">${nextLabel}</button>` : ''}
    <div class="acts2"><button class="btn" id="wReplay">Replay</button><button class="btn" id="wShare">Share</button><button class="btn" id="wHome">Home</button></div>
  </div>`, { dismiss: false });
  if (next) $('#wNext', s).onclick = next;
  $('#wReplay', s).onclick = () => replay();
  $('#wShare', s).onclick = () => shareResult(g, r);
  $('#wHome', s).onclick = () => { closeSheet(); go('home'); };
  if (g.mode === 'daily') lbBox($('#lbBox', s), g.opt);
}

function weeklySummary(week) {
  const res = (D.weekly[week]?.res || []).filter(Boolean);
  const eff = res.reduce((a, x) => a + x.eff, 0) / Math.max(1, res.length);
  const help = res.reduce((a, x) => a + x.hints + x.undos, 0);
  const score = Math.round(eff * 100 - help * 2);
  const grade = score >= 95 ? 'Flawless' : score >= 85 ? 'Excellent' : score >= 70 ? 'Strong' : 'Complete';
  D.weekly[week].rating = { score, grade };
  return `<p class="note">Weekly challenge done: <b>${grade}</b> (${score}). Average efficiency ${Math.round(eff * 100)}%, ${help} hint${help === 1 ? '' : 's'} or undo${help === 1 ? '' : 's'}.</p>`;
}

function replay() {
  closeSheet();
  if (G.mode === 'daily') { startGame('daily', 0, G.opt, { practice: true }); return; }
  const g = G;
  const s = makeState(g.puzzle);
  G = { ...g, uid: g.key + '-' + g.n + '-' + Date.now().toString(36), start: s, state: s, hist: [], log: [], acts: [], moves: 0, undos: 0, hints: 0, restarts: 0, elapsed: 0, status: 'play', recorded: false, rating: null, lastGood: 0, sel: -1, busy: false, hintStage: 0, ver: 0 };
  banner('');
  drawGame(true); saveGame();
}

async function shareResult(g, r) {
  const title = g.mode === 'daily' ? `DAILY #${String(dailyNumber(g.opt)).padStart(3, '0')}` : `${MODES[g.mode].name.toUpperCase()} · ${MODES[g.mode].title(g)}`;
  const text = shareText({ mode: g.mode, title, moves: g.moves, par: g.puzzle.par, optimal: g.puzzle.optimal, time: fmtTime(g.elapsed), label: r.perfect ? 'Perfect Pour' : `${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}`, streak: D.daily.streak, hints: g.hints, rank: g.mode === 'daily' ? D.daily.results[g.opt]?.lb?.rank : null, total: g.mode === 'daily' ? D.daily.results[g.opt]?.lb?.total : null });
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Result copied'); return; } catch (e) { /* fall through */ }
  const s = sheet(`<h2>Share your result</h2><p class="lead">Select and copy the text below. It never shows the solution.</p><div class="share" id="shTxt">${esc(text)}</div><div class="acts"><button class="btn" id="shBack">Back</button></div>`, { onClose: () => G?.status === 'won' && setTimeout(winSheet, 0) });
  $('#shBack', s).onclick = closeSheet;
}

function precisionFail() {
  G.status = 'lost';
  saveGame();
  const s = sheet(`<div class="res"><div class="big" style="color:var(--bad)">OUT OF MOVES</div><h2>${esc(MODES.precision.title(G))}</h2><p class="lead" style="margin-top:8px">The limit was ${G.extra.limit} moves${G.puzzle.optimal ? `; it can be done in ${G.puzzle.par}` : ''}.</p></div>
    <div class="acts"><button class="btn pri" id="pfRetry">Try again</button><div class="acts2"><button class="btn" id="pfEasy">Easier limit</button><button class="btn" id="pfSkip">Skip</button><button class="btn" id="pfHome">Home</button></div></div>`, { dismiss: false });
  $('#pfRetry', s).onclick = () => { G.status = 'play'; restart(); };
  $('#pfEasy', s).onclick = () => startGame('precision', G.n, null, { tier: G.extra.tier === 'perfect' ? 'tight' : 'relaxed' });
  $('#pfSkip', s).onclick = () => startGame('precision', G.n + 1, null, { tier: G.extra.tier });
  $('#pfHome', s).onclick = () => { closeSheet(); go('home'); };
}

// Survival: three lives; abandoning, exceeding the allowance or a proven dead end costs one.
function loseLife(why) {
  const g = G;
  g.extra.lives--;
  sfx.bad(); buzz(P, 40);
  if (g.extra.lives <= 0) return survivalOver(why);
  toast(`${why}. Life lost: ${g.extra.lives} left`, 2600);
  g.status = 'lost';
  D.stats.flowRun = 0;
  nextSurvival();
}
function nextSurvival() {
  const ex = { lives: G.extra.lives, score: G.extra.score };
  setTimeout(() => startGame('survival', G.n + 1, null, ex), 700);
}
function survivalOver(why) {
  const g = G;
  g.status = 'lost';
  const best = D.records.survival;
  const isBest = g.extra.score > best;
  D.records.survival = Math.max(best, g.extra.score);
  D.records.survivalRuns++;
  delete D.sessions.survival;
  checkAch(D, {});
  persist(true);
  const s = sheet(`<div class="res"><div class="big">${isBest ? 'NEW PERSONAL BEST' : 'RUN OVER'}</div><h2>${g.extra.score} puzzle${g.extra.score === 1 ? '' : 's'} solved</h2><p class="lead" style="margin-top:6px">${esc(why)}. Personal best: <b>${D.records.survival}</b>.</p></div>
    <div class="acts"><button class="btn pri" id="soAgain">New run</button><button class="btn" id="soHome">Home</button></div>`, { dismiss: false });
  $('#soAgain', s).onclick = () => startGame('survival', 0, null, { lives: 3, score: 0 });
  $('#soHome', s).onclick = () => { closeSheet(); go('home'); };
}

function nextRush() {
  const ex = { ...G.extra };
  setTimeout(() => { if (G && G.mode === 'rush') startGame('rush', G.n + 1, ex.seed, ex); }, P.speed === 'reduced' ? 100 : 450);
}
function rushOver() {
  const g = G;
  g.status = 'lost';
  const key = g.extra.dur / 1000;
  const best = D.records.rush[key] || 0;
  D.records.rush[key] = Math.max(best, g.extra.score);
  delete D.sessions.rush;
  persist(true);
  const s = sheet(`<div class="res"><div class="big">${g.extra.score > best ? 'NEW PERSONAL BEST' : 'TIME'}</div><h2>${g.extra.score} solved</h2><p class="lead" style="margin-top:6px">${fmtTime(g.extra.dur)} Rush. Personal best: <b>${D.records.rush[key]}</b>.</p></div>
    <div class="acts"><button class="btn pri" id="roAgain">Play again</button><button class="btn" id="roHome">Home</button></div>`, { dismiss: false });
  $('#roAgain', s).onclick = () => startRush(g.extra.dur);
  $('#roHome', s).onclick = () => { closeSheet(); go('home'); };
}
function startRush(dur) { const seed = Date.now().toString(36); startGame('rush', 0, seed, { dur, left: dur, score: 0, seed }); }

// ---------------- Clock ----------------
let lastTick = performance.now();
setInterval(() => {
  const now = performance.now();
  const dt = Math.min(1000, now - lastTick);
  lastTick = now;
  if (!G || G.status !== 'play' || document.hidden || cur !== 'play' || (sheetEl && G.mode !== 'rush')) return;
  G.elapsed += dt;
  if (G.mode === 'rush') {
    G.extra.left -= dt;
    const t = $('#rushT');
    if (t) t.textContent = fmtTime(Math.max(0, G.extra.left));
    if (G.extra.left <= 0 && !G.busy) return rushOver();
  } else {
    const c = $('#clock');
    if (c) c.textContent = fmtTime(G.elapsed);
  }
  if (Math.round(G.elapsed / 250) % 20 === 0) saveGame();
}, 250);
document.addEventListener('visibilitychange', () => { lastTick = performance.now(); if (document.hidden) { saveGame(); persist(true); } });

// ---------------- Daily leaderboard (Worker: worker/src.js) ----------------
// An official Daily Flow game gets a signed start token; on a win, the moves, undos and restarts are posted and
// the server replays them on the same puzzle before ranking: fewest moves, then fewest hints, then time.
const LB_API = 'https://bg27-hueflow.fc27-fpl.workers.dev';
const lbSt = () => (D.lb = D.lb || {});
async function lbFetch(path, body) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = setTimeout(() => ctl?.abort(), 8000);
  try {
    const r = await fetch(LB_API + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl?.signal } : { signal: ctl?.signal });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, ...j };
  } catch (e) { return { ok: false, status: 0, error: 'The leaderboard can’t be reached from here.' }; } finally { clearTimeout(t); }
}
async function lbToken(g) {
  if (g.extra.token || g.extra.practice) return;
  const r = await lbFetch('/api/start?date=' + g.opt);
  if (r.ok && r.token) { g.extra.token = r.token; if (G === g) saveGame(); }
}
function lbRow(e, me) {
  const medal = e.rank <= 3 ? ['🥇', '🥈', '🥉'][e.rank - 1] : e.rank;
  return `<li class="${me ? 'me' : ''}"><span class="rk">${medal}</span><span class="nm">${esc(e.name)}${e.p ? ' <i class="pp" title="Perfect Pour">◆</i>' : ''}</span><span class="mv">${e.m}<small> moves</small></span><span class="tm">${fmtTime(e.t * 1000)}${e.h ? ` · ${e.h} hint${e.h === 1 ? '' : 's'}` : ''}</span></li>`;
}
// The leaderboard block in the Daily win sheet: posts automatically once a nickname is saved, otherwise asks for one.
async function lbBox(box, date) {
  const res = D.daily.results[date];
  if (!box || !res) return;
  const L = lbSt();
  const seeBtn = `<button class="btn sm" id="lbSee">See leaderboard</button>`;
  const wireSee = () => { const b = $('#lbSee', box); if (b) b.onclick = () => go('board', date); };
  if (res.lb?.rank) { box.innerHTML = `<p class="note"><b>#${res.lb.rank}</b> of ${res.lb.total} worldwide as ${esc(res.lb.name)}.</p>${seeBtn}`; return wireSee(); }
  if (!res.lb?.acts) { box.innerHTML = `<p class="note">This result was saved before the leaderboard existed, so it can’t be ranked.</p>${seeBtn}`; return wireSee(); }
  if (!res.lb.token) { box.innerHTML = `<p class="note">This game started offline, so it can’t be ranked. Tomorrow’s will be.</p>${seeBtn}`; return wireSee(); }
  const post = async (name) => {
    box.innerHTML = '<p class="note">Posting your result…</p>';
    const r = await lbFetch('/api/score', { date, name, key: L.keys?.[name.toLowerCase()] || L.key || null, acts: res.lb.acts, secs: res.lb.secs, hints: res.hints, token: res.lb.token });
    if (r.ok) {
      L.name = r.name; if (r.key) { L.keys = L.keys || {}; L.keys[r.name.toLowerCase()] = r.key; L.key = r.key; }
      res.lb = { ...res.lb, rank: r.rank, total: r.total, name: r.name };
      persist(true);
      box.innerHTML = `<p class="note"><b>#${r.rank}</b> of ${r.total} worldwide so far.${r.p ? ' A Perfect Pour.' : ''}</p>${seeBtn}`;
      return wireSee();
    }
    if (r.already) { res.lb = { ...res.lb, rank: '–', total: '–', name }; }
    form(r.error || 'Couldn’t post your result. Try again.', r.claimed || r.already ? '' : name);
  };
  const form = (msg, val) => {
    box.innerHTML = `<p class="note">${msg ? esc(msg) : 'Put your result on today’s global leaderboard.'}</p>
      <form class="lbform" id="lbForm"><input id="lbName" maxlength="16" autocomplete="nickname" placeholder="Nickname" aria-label="Nickname" value="${esc(val || '')}"><button class="btn pri sm">Post</button></form>${seeBtn}`;
    $('#lbForm', box).onsubmit = (ev) => { ev.preventDefault(); const n = $('#lbName', box).value.trim(); if (n) post(n); };
    wireSee();
  };
  if (L.name) post(L.name); else form('');
}
const LB_CACHE = {};
async function drawBoard(el, date) {
  const today = localDate();
  const days = [prevDate(today), today];
  if (!days.includes(date)) days.unshift(date);
  const tab = (d) => `<button class="${d === date ? 'on' : ''}" data-d="${d}">${d === today ? 'Today' : d === prevDate(today) ? 'Yesterday' : d}</button>`;
  const mine = D.daily.results[date];
  el.innerHTML = `<div class="seg" role="tablist">${days.map(tab).join('')}</div><p class="lead">Daily Flow #${dailyNumber(date)} · ranked by fewest moves, then fewest hints, then time.</p><div id="lbList"><p class="note">Loading…</p></div>`;
  el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => drawBoard(el, b.dataset.d)));
  const r = LB_CACHE[date] && Date.now() - LB_CACHE[date].at < 15000 ? LB_CACHE[date].r : await lbFetch('/api/board?date=' + date);
  if (r.ok) LB_CACHE[date] = { r, at: Date.now() };
  const list = $('#lbList', el);
  if (!list) return;
  if (!r.ok) { list.innerHTML = `<p class="note">${esc(r.status === 0 ? 'The leaderboard needs an internet connection (it can’t be reached from this page).' : r.error || 'The leaderboard isn’t available right now.')}</p>`; return; }
  const myName = mine?.lb?.name || lbSt().name;
  const meIn = r.entries.find((e) => myName && e.name.toLowerCase() === myName.toLowerCase());
  let html = `<p class="note">${r.total} player${r.total === 1 ? '' : 's'}${r.par ? ` · ${r.optimal ? 'optimal' : 'target'} ${r.par} moves` : ''}</p>`;
  html += r.entries.length ? `<ol class="lb">${r.entries.map((e) => lbRow(e, e === meIn)).join('')}</ol>` : '<p class="note">No results yet. Be the first.</p>';
  if (!meIn && mine?.lb?.rank) html += `<ol class="lb" start="${mine.lb.rank}">${lbRow({ rank: mine.lb.rank, name: myName || 'You', m: mine.moves, t: Math.round((mine.lb.secs ?? mine.time / 1000)), h: mine.hints, p: mine.perfect ? 1 : 0 }, true)}</ol>`;
  if (date === today && !mine) html += `<button class="btn pri" id="lbPlay">Play today’s puzzle</button>`;
  else if (mine && !mine.lb?.rank && mine.lb?.token) html += `<div class="lbbox" id="lbBox2"></div>`;
  list.innerHTML = html;
  const pl = $('#lbPlay', list); if (pl) pl.onclick = playDaily;
  const b2 = $('#lbBox2', list); if (b2) lbBox(b2, date);
}

// ---------------- Screens ----------------
let cur = 'home';
function show(id) {
  cur = id;
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  window.scrollTo(0, 0);
}
function go(name, arg) {
  closeSheet();
  if (name === 'home') { drawHome(); show('home'); setHash('home'); }
  else if (name === 'play') { if (G) { show('play'); drawGame(true); } else go('home'); }
  else { drawPage(name, arg); show('page'); setHash(name); }
}
function setHash(h) { try { if (location.hash !== '#' + h) history.replaceState(null, '', '#' + h); } catch (e) { /* sandbox */ } }

// ---------------- Home (v1.1) ----------------
const TIERS = [[1, 10], [11, 25], [26, 50], [51, 75], [76, 100], [101, 150], [151, 200]];
const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Up late?' : h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.'; };
// Small flat tubes of the puzzle you're about to play (or the position you left it in).
function previewHTML(bottles) {
  const cols = palette(P.palette).colours;
  const maxCap = Math.max(...bottles.map((b) => b.cap));
  return bottles.slice(0, 9).map((b) => `<b style="height:${12 + b.cap * 10}px;${b.cap < maxCap ? '' : ''}">${b.l.map((c, k) => `<i style="background:${k < (b.hid || 0) ? 'rgba(0,0,0,.22)' : cols[c % 10]}"></i>`).join('')}</b>`).join('');
}
const untilMidnight = () => { const n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0); return m - n; };
const hms = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
let homeVer = 0;
function drawHome() {
  const v = ++homeVer;
  const today = localDate();
  const st = dailyStreak(D, today);
  $('#hGreet').textContent = `${greet()} Find order in colour.`;
  const chip = $('#hStreak');
  chip.innerHTML = `${IC.flame}${st}`;
  chip.classList.toggle('lit', st > 0);
  chip.setAttribute('aria-label', `Daily streak: ${st} day${st === 1 ? '' : 's'}`);
  // Hero: the game in progress, or the next Classic level.
  const s = D.lastKey && D.sessions[D.lastKey];
  const active = s && s.status === 'play';
  const L = D.prog.classic;
  if (active) {
    const g = revive(s);
    $('#hContK').textContent = 'Continue · ' + MODES[s.mode].name;
    $('#hContT').textContent = MODES[s.mode].title(g);
    $('#hContS').textContent = `${s.moves} move${s.moves === 1 ? '' : 's'} so far · ${fmtTime(s.elapsed)}`;
    $('#hPrev').innerHTML = previewHTML(g.state.b);
    const k = coloursInPlay(g.state), n = sealedCount(g.state);
    $('#hBar').innerHTML = `<span>Colours done</span><span class="tr"><i style="width:${Math.max(4, (n / Math.max(1, k)) * 100)}%"></i></span><span>${n}/${k}</span>`;
  } else {
    $('#hContK').textContent = 'Classic';
    $('#hContT').textContent = `Level ${L}`;
    $('#hContS').textContent = tierText(L);
    $('#hPrev').innerHTML = '';
    const t = TIERS.find(([a, b]) => L >= a && L <= b);
    $('#hBar').innerHTML = t ? `<span>${tierText(L)}</span><span class="tr"><i style="width:${Math.max(4, ((L - t[0]) / (t[1] - t[0] + 1)) * 100)}%"></i></span><span>${L - t[0] + 1}/${t[1] - t[0] + 1}</span>` : `<span>${Object.keys(D.prog.levels).length} levels completed</span>`;
    getPuzzle('classic', L).then((pz) => {
      if (v !== homeVer) return;
      const n = new Set(pz.bottles.flatMap((b) => b.l)).size;
      $('#hContS').textContent = `${n} colours · ${pz.optimal ? '' : 'about '}${pz.par} moves`;
      $('#hPrev').innerHTML = previewHTML(pz.bottles);
    }).catch(() => {});
  }
  $('#hCont').setAttribute('aria-label', `${active ? 'Continue' : 'Play'} ${$('#hContT').textContent}`);
  drawDailyCard(v, today);
  // Quick modes and stats.
  const wk = (D.weekly[isoWeek()]?.res || []).filter(Boolean).length;
  const qm = [['zen', 'leaf', 'Zen', '#8DB89A', '#4F8A63', ''], ['rush', 'bolt', 'Rush', '#E1C36F', '#A9862A', ''], ['mystery', 'eye', 'Mystery', '#AD8CC7', '#7D5BA0', ''], ['weekly', 'cal', 'Weekly', '#7FB3D5', '#3E7DA6', `${wk}/5`]];
  const mo = $('#hModes');
  mo.innerHTML = qm.map(([id, ic, t, bg, fg, sub]) => `<button data-qm="${id}"><i style="background:color-mix(in srgb, ${bg} 28%, transparent);color:${fg}">${IC[ic]}</i>${t}${sub ? `<small>${sub}</small>` : ''}</button>`).join('');
  mo.querySelectorAll('[data-qm]').forEach((b) => (b.onclick = () => MODE_LIST.find((m) => m.id === b.dataset.qm).go()));
  $('#hStats').innerHTML = [[st, 'Streak'], [D.stats.done, 'Solved'], [D.stats.perfect, 'Perfect'], [`${Object.keys(D.ach).length}/${ACHIEVEMENTS.length}`, 'Badges']].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('');
}
function drawDailyCard(v, today) {
  const card = $('#hDailyCard');
  const done = D.daily.results[today];
  const no = dailyNumber(today);
  const myName = (done?.lb?.name || lbSt().name || '').toLowerCase();
  const paint = (r) => {
    if (v !== homeVer) return;
    const ok = r && r.ok;
    if (!done) {
      const frac = 1 - untilMidnight() / 864e5;
      card.innerHTML = `<button class="dh" id="hDaily"><span class="dring" aria-hidden="true"><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="22" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="25" cy="25" r="22" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(frac * 138.2).toFixed(1)} 200" transform="rotate(-90 25 25)"/></svg>#${no}</span><span class="grow"><span class="t" style="display:block">Daily Flow #${no}</span><span class="s">${D.daily.streak && dailyStreak(D, today) ? `Keep your ${dailyStreak(D, today)}-day streak going` : 'Same puzzle for everyone today'}</span></span></button>
        <button class="dplay" id="hDailyGo">Play today’s puzzle</button>
        <div class="dmeta"><span>${ok ? (r.total ? `${r.total} played · best ${r.entries[0].m} moves` : 'Nobody has finished it yet') : 'Same puzzle worldwide'}</span><button id="hBoard">Leaderboard ›</button></div>`;
    } else {
      const lb = done.lb || {};
      let rank = lb.rank, total = lb.total, rows = [];
      if (ok) {
        total = r.total;
        const me = r.entries.find((e) => myName && e.name.toLowerCase() === myName);
        if (me) rank = me.rank;
        rows = r.entries.slice(0, 3);
        if (me && !rows.includes(me)) rows = [...r.entries.slice(0, 2), me];
      }
      const rk = rank > 0 ? `<span class="drank"><b>#${rank}</b><span>of ${total}</span></span>` : '';
      const pod = rows.length ? `<div class="dpod">${rows.map((e) => `<div class="${myName && e.name.toLowerCase() === myName ? 'me' : ''}"><span class="md ${e.rank <= 3 ? 'm' + e.rank : ''}">${e.rank}</span><span>${esc(e.name)}${e.p ? ' ◆' : ''}</span><span>${e.m}</span><em>${fmtTime(e.t * 1000)}</em></div>`).join('')}</div>` : '';
      const unposted = !(rank > 0) && lb.acts && lb.token;
      card.innerHTML = `<button class="dh" id="hDaily"><span class="dring done" aria-hidden="true">✓</span><span><span class="t" style="display:block">Daily Flow #${no}</span><span class="s">${done.moves} moves · ${done.optimal ? 'optimal' : 'target'} ${done.par}${done.perfect ? ' · Perfect Pour' : ''}</span></span>${rk}</button>${pod}
        <div class="dmeta"><span>Next puzzle in <span id="hNext">${hms(untilMidnight())}</span></span><button id="hBoard">${unposted ? 'Post to leaderboard ›' : 'Full board ›'}</button></div>`;
    }
    $('#hDaily', card).onclick = playDaily;
    const go2 = $('#hDailyGo', card); if (go2) go2.onclick = playDaily;
    $('#hBoard', card).onclick = () => go('board');
  };
  const c = LB_CACHE[today];
  if (c && Date.now() - c.at < 15000) return paint(c.r);
  paint(null);
  lbFetch('/api/board?date=' + today).then((r) => { if (r.ok) LB_CACHE[today] = { r, at: Date.now() }; paint(r); });
}
setInterval(() => { const n = document.getElementById('hNext'); if (n && cur === 'home') { const ms = untilMidnight(); n.textContent = hms(ms); if (ms < 1500) setTimeout(drawHome, 2000); } }, 1000);

function playDaily() {
  const today = localDate();
  const key = 'daily';
  const s = D.sessions[key];
  if (s && s.opt === today && s.status === 'play') return resumeGame(key);
  const done = D.daily.results[today];
  startGame('daily', 0, today, { practice: !!done });
}
function playWeekly() {
  const wk = isoWeek();
  const s = D.sessions.weekly;
  if (s && s.opt === wk && s.status === 'play') return resumeGame('weekly');
  const res = D.weekly[wk]?.res || [];
  const step = Math.min(4, res.filter(Boolean).length);
  startGame('weekly', step, wk);
}
function resumeOr(mode, fresh) {
  const s = D.sessions[mode];
  if (s && s.status === 'play') return resumeGame(mode);
  fresh();
}

const MODE_LIST = [
  { id: 'classic', ic: 'drop', t: 'Classic', d: () => `Level ${D.prog.classic} · ${Object.keys(D.prog.levels).length} levels completed`, go: () => go('levels') },
  { id: 'zen', ic: 'leaf', t: 'Zen', d: () => 'No timers, no limits, unlimited help', go: () => zenSheet() },
  { id: 'daily', ic: 'sun', t: 'Daily Flow', d: () => `Same puzzle for everyone · best streak ${D.daily.best}`, go: playDaily },
  { id: 'board', ic: 'medal', t: 'Daily leaderboard', d: () => 'Fewest moves worldwide, then fewest hints, then time', go: () => go('board') },
  { id: 'weekly', ic: 'cal', t: 'Weekly challenge', d: () => { const w = D.weekly[isoWeek()]; return w?.rating ? `This week: ${w.rating.grade}` : `${(w?.res || []).filter(Boolean).length}/5 done this week`; }, go: playWeekly },
  { id: 'mystery', ic: 'eye', t: 'Mystery', d: () => `Hidden layers · ${D.prog.mystery} solved`, go: () => resumeOr('mystery', () => startGame('mystery', D.prog.mystery)) },
  { id: 'precision', ic: 'target', t: 'Precision', d: () => 'Finish within a move limit', go: () => precisionSheet() },
  { id: 'rush', ic: 'bolt', t: 'Rush', d: () => `Best: ${D.records.rush[60]} · ${D.records.rush[180]} · ${D.records.rush[300]} (1, 3, 5 min)`, go: () => rushSheet() },
  { id: 'survival', ic: 'heart', t: 'Survival', d: () => `Three lives · best run ${D.records.survival}`, go: () => resumeOr('survival', () => startGame('survival', 0, null, { lives: 3, score: 0 })) },
  { id: 'expert', ic: 'flask', t: 'Expert', d: () => (D.prog.classic > 25 ? `Combined mechanics · ${D.prog.expert} solved` : 'Unlocks after Classic level 25'), locked: () => D.prog.classic <= 25, go: () => resumeOr('expert', () => startGame('expert', D.prog.expert)) },
  { id: 'collections', ic: 'book', t: 'Collections', d: () => 'Themed sets with their own mechanics', go: () => go('collections') },
];

function drawPage(name, arg) {
  const pg = $('#page');
  const head = (t, lead) => `<div class="top"><button class="ib back" data-back aria-label="Back" data-ic="back"></button><div class="grow"></div><button class="ib" data-set aria-label="Settings" data-ic="gear"></button></div><h2>${esc(t)}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}`;
  let html = '';
  if (name === 'modes') {
    html = head('Game modes', 'Pick how you want to play.') + `<div class="links modes">${MODE_LIST.map((m) => `<button class="link" data-mode="${m.id}" ${m.locked?.() ? 'disabled' : ''}><span class="ic" data-ic="${m.ic}"></span><span class="grow">${m.t}<span class="s">${esc(m.d())}</span></span><span class="chev" data-ic="chev"></span></button>`).join('')}</div>`;
  } else if (name === 'levels') {
    const max = Math.max(D.prog.classic + 4, 24);
    html = head('Classic', `Level ${D.prog.classic} is next. Replay any finished level to improve its rating.`) +
      `<button class="cont" data-lv="${D.prog.classic}" style="margin-bottom:16px"><div class="grow"><div class="t">Play level ${D.prog.classic}</div><div class="s">${tierText(D.prog.classic)}</div></div><span data-ic="play"></span></button>
      <div class="grid">${Array.from({ length: max }, (_, k) => k + 1).map((n) => { const L = D.prog.levels[n]; return `<button class="lv ${n === D.prog.classic ? 'cur' : ''}" data-lv="${n}" ${n > D.prog.classic ? 'disabled' : ''} aria-label="Level ${n}${L ? `, ${L.stars} stars` : ''}">${n}<small>${L ? (L.perfect ? '◆◆◆' : '★'.repeat(L.stars)) : ''}</small></button>`; }).join('')}</div>`;
  } else if (name === 'collections') {
    html = head('Collections', 'Twelve puzzles each, every set with a mechanic of its own.') + `<div class="links">${COLLECTIONS.map((c) => { const p = D.prog.collections[c.id] || {}; const n = Object.keys(p).length; const pal = palette(c.palette); return `<button class="link" data-col="${c.id}"><span class="sw2" style="display:flex;gap:2px;width:44px">${pal.colours.slice(0, 4).map((x) => `<i style="flex:1;height:22px;border-radius:4px;background:${x}"></i>`).join('')}</span><span class="grow">${c.name}<span class="s">${c.blurb} · ${n}/${COLLECTION_SIZE}</span></span><span class="chev" data-ic="chev"></span></button>`; }).join('')}</div>`;
  } else if (name === 'collection') {
    const c = COLLECTIONS.find((x) => x.id === arg);
    const p = D.prog.collections[c.id] || {};
    const next = Array.from({ length: COLLECTION_SIZE }, (_, k) => k).find((k) => !p[k]) ?? 0;
    html = head(c.name, c.blurb + '.') + `<div class="grid">${Array.from({ length: COLLECTION_SIZE }, (_, k) => { const L = p[k]; return `<button class="lv ${k === next ? 'cur' : ''}" data-cl="${k}" ${k > next && !L ? 'disabled' : ''}>${k + 1}<small>${L ? (L.perfect ? '◆◆◆' : '★'.repeat(L.stars)) : ''}</small></button>`; }).join('')}</div>`;
  } else if (name === 'flow') html = head('Your Flow') + flowHTML();
  else if (name === 'board') html = head('Daily leaderboard') + '<div id="lbPage"></div>';
  pg.innerHTML = html;
  icons(pg);
  pg.querySelector('[data-back]')?.addEventListener('click', () => (name === 'collection' ? go('collections') : name === 'collections' || name === 'levels' ? go('modes') : go('home')));
  pg.querySelector('[data-set]')?.addEventListener('click', settingsSheet);
  pg.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => MODE_LIST.find((m) => m.id === b.dataset.mode).go()));
  pg.querySelectorAll('[data-lv]').forEach((b) => (b.onclick = () => { const n = +b.dataset.lv; const s = D.sessions.classic; if (s && s.n === n && s.status === 'play') resumeGame('classic'); else startGame('classic', n); }));
  pg.querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => go('collection', b.dataset.col)));
  if (name === 'board') drawBoard($('#lbPage', pg), arg || localDate());
  pg.querySelectorAll('[data-cl]').forEach((b) => (b.onclick = () => startGame('collection', +b.dataset.cl, arg)));
}

function tierText(L) {
  if (L <= 10) return 'Getting started';
  if (L <= 25) return 'More colours';
  if (L <= 50) return 'Trickier arrangements';
  if (L <= 75) return 'Mystery layers';
  if (L <= 100) return 'Bottles of different sizes';
  if (L <= 150) return 'Locked bottles';
  if (L <= 200) return 'Restricted bottles';
  return 'Combined mechanics';
}

function flowHTML() {
  const S = D.stats;
  const tile = (v, k) => `<div class="tile"><div class="v">${v}</div><div class="k">${k}</div></div>`;
  const avgEff = S.effN ? Math.round((S.effSum / S.effN) * 100) + '%' : '—';
  const themes = PALETTES.filter((p) => unlockMet(D, p.unlock)).length;
  const bottles = BOTTLES.filter((b) => unlockMet(D, b.unlock)).length;
  const modes = Object.entries(S.byMode);
  return `<div class="tiles">
    ${tile(S.done, 'Puzzles completed')}${tile(S.pours.toLocaleString('en-GB'), 'Successful pours')}${tile(S.perfect, 'Perfect Pours')}${tile(avgEff, 'Average efficiency (verified puzzles)')}
    ${tile(dailyStreak(D, localDate()), 'Current daily streak')}${tile(D.daily.best, 'Longest daily streak')}${tile(Object.keys(D.daily.results).length, 'Daily puzzles completed')}${tile(D.prog.classic - 1, 'Highest Classic level')}
    ${tile(S.fastest === null ? '—' : fmtTime(S.fastest), 'Fastest completion')}${tile(S.timeN ? fmtTime(S.timeSum / S.timeN) : '—', 'Average time')}${tile(S.hints, 'Hints used')}${tile(S.undos, 'Undos used')}
  </div>
  <div class="sec">Personal bests</div>
  <table class="rec"><tr><th>Record</th><th style="text-align:right">Best</th></tr>
    <tr><td>Survival run</td><td class="n">${D.records.survival}</td></tr>
    <tr><td>Rush, 1 minute</td><td class="n">${D.records.rush[60]}</td></tr>
    <tr><td>Rush, 3 minutes</td><td class="n">${D.records.rush[180]}</td></tr>
    <tr><td>Rush, 5 minutes</td><td class="n">${D.records.rush[300]}</td></tr>
    <tr><td>Puzzles in a row</td><td class="n">${S.flowBest}</td></tr>
    <tr><td>Puzzles in a row without undo</td><td class="n">${S.noUndoBest}</td></tr>
  </table>
  ${modes.length ? `<div class="sec">By mode</div><table class="rec"><tr><th>Mode</th><th style="text-align:right">Done</th><th style="text-align:right">Perfect</th><th style="text-align:right">Fastest</th><th style="text-align:right">Efficiency</th></tr>${modes.map(([k, m]) => `<tr><td>${MODES[k]?.name || k}<br><span style="color:var(--ink2);font-size:12px">${Object.entries(m.byDiff || {}).map(([d, n]) => `${d} ${n}`).join(' · ')}</span></td><td class="n">${m.done}</td><td class="n">${m.perfect}</td><td class="n">${m.bestTime === null ? '—' : fmtTime(m.bestTime)}</td><td class="n">${m.effN ? Math.round((m.effSum / m.effN) * 100) + '%' : '—'}</td></tr>`).join('')}</table>` : ''}
  <div class="sec">Achievements · ${Object.keys(D.ach).length} of ${ACHIEVEMENTS.length}</div>
  <div class="links" style="margin-top:0">${ACHIEVEMENTS.map((a) => `<div class="ach ${D.ach[a.id] ? 'got' : ''}"><span class="medal">${IC.medal}</span><div><div class="t">${a.t}</div><div class="d">${a.d}</div></div></div>`).join('')}</div>
  <div class="sec">Themes ${themes} of ${PALETTES.length} · bottle styles ${bottles} of ${BOTTLES.length}</div>
  <button class="btn full" data-set>Change theme or bottle</button>`;
}

// ---------------- Option sheets ----------------
function zenSheet() {
  const s = sheet(`<h2>Zen</h2><p class="lead">No timer, no limits. Undo and hints are unlimited.</p>
    <div class="seg" id="zd">${Object.keys(ZEN_SPECS).map((k) => `<button data-d="${k}" class="${P.zenDiff === k ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
    <div class="opt"><div class="grow">Show move counter</div><button class="sw" role="switch" aria-checked="${P.zenCounter}" id="zc" aria-label="Show move counter"></button></div>
    <div class="acts"><button class="btn pri" id="zGo">Begin</button>${D.sessions.zen?.status === 'play' ? '<button class="btn" id="zRes">Resume last puzzle</button>' : ''}</div>`);
  s.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { P.zenDiff = b.dataset.d; s.querySelectorAll('[data-d]').forEach((x) => x.classList.toggle('on', x === b)); persist(); }));
  $('#zc', s).onclick = (e) => { P.zenCounter = !P.zenCounter; e.currentTarget.setAttribute('aria-checked', P.zenCounter); persist(); };
  $('#zGo', s).onclick = () => startGame('zen', Date.now() % 1e9, P.zenDiff);
  $('#zRes', s)?.addEventListener('click', () => { closeSheet(); resumeGame('zen'); });
}
function precisionSheet() {
  const s = sheet(`<h2>Precision</h2><p class="lead">Finish within a move limit set from a verified shortest solution. Undo doesn't give moves back.</p>
    <div class="links" style="margin-top:0">${Object.entries(PRECISION).map(([k, v]) => `<button class="link" data-t="${k}"><span class="grow">${v.name}<span class="s">${v.slack ? `Optimal + ${v.slack} moves` : 'Exactly the optimal number of moves'} · reached ${D.prog.precision[k] || 0}</span></span><span class="chev" data-ic="chev"></span></button>`).join('')}</div>`);
  s.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => startGame('precision', D.prog.precision[b.dataset.t] || 0, null, { tier: b.dataset.t })));
}
function rushSheet() {
  const s = sheet(`<h2>Rush</h2><p class="lead">Solve as many small puzzles as you can before time runs out.</p>
    <div class="links" style="margin-top:0">${[60, 180, 300].map((d) => `<button class="link" data-r="${d}"><span class="grow">${d / 60} minute${d > 60 ? 's' : ''}<span class="s">Best: ${D.records.rush[d]}</span></span><span class="chev" data-ic="chev"></span></button>`).join('')}</div>`);
  s.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => startRush(+b.dataset.r * 1000)));
}

function pauseSheet() {
  if (!G) return settingsSheet();
  const g = G;
  const s = sheet(`<h2>${esc(MODES[g.mode].name)} · ${esc(MODES[g.mode].title(g))}</h2><p class="lead">${g.puzzle.difficulty?.label || ''}${g.puzzle.mechanics.length ? ' · ' + g.puzzle.mechanics.join(', ') : ''}. Paused.</p>
    <div class="acts">
      <button class="btn pri" id="psRes">Resume</button>
      ${g.mode !== 'survival' && g.mode !== 'rush' ? '<button class="btn" id="psRe">Restart puzzle</button>' : ''}
      ${g.mode === 'survival' ? '<button class="btn" id="psSkip">Skip puzzle (costs a life)</button>' : ''}
      ${g.mode === 'rush' ? '<button class="btn" id="psEnd">End run</button>' : ''}
      <button class="btn" id="psSet">Settings</button>
      <button class="btn" id="psHow">How to play</button>
      <button class="btn ghost" id="psHome">Home</button>
    </div>`);
  $('#psRes', s).onclick = closeSheet;
  $('#psRe', s)?.addEventListener('click', restart);
  $('#psSkip', s)?.addEventListener('click', () => { closeSheet(); loseLife('Puzzle skipped'); });
  $('#psEnd', s)?.addEventListener('click', () => { closeSheet(); rushOver(); });
  $('#psSet', s).onclick = settingsSheet;
  $('#psHow', s).onclick = howTo;
  $('#psHome', s).onclick = () => { closeSheet(); go('home'); };
}

function settingsSheet() {
  const sw = (id, on, label, sub) => `<div class="opt"><div class="grow">${label}${sub ? `<span class="s">${sub}</span>` : ''}</div><button class="sw" role="switch" aria-checked="${on}" id="${id}" aria-label="${label}"></button></div>`;
  const s = sheet(`<h2>Settings</h2>
    <div class="sec">Appearance</div>
    <div class="seg" id="stTheme">${['auto', 'light', 'dark'].map((k) => `<button data-v="${k}" class="${P.theme === k ? 'on' : ''}">${k === 'auto' ? 'Auto' : k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
    <div class="sec">Colours</div>
    <div class="pals">${PALETTES.map((p) => { const ok = unlockMet(D, p.unlock); return `<button class="pal ${P.palette === p.id ? 'on' : ''}" data-pal="${p.id}" ${ok ? '' : 'disabled'}><div class="sw2">${p.colours.slice(0, 6).map((c) => `<i style="background:${c}"></i>`).join('')}</div>${p.name}<span class="s">${ok ? p.blurb || (p.dark ? 'Dark background' : 'Unlocked') : p.unlock.t}</span></button>`; }).join('')}</div>
    <div class="sec">Bottle style</div>
    <div class="pals">${BOTTLES.map((b) => { const ok = unlockMet(D, b.unlock); return `<button class="pal ${P.bottle === b.id ? 'on' : ''}" data-bot="${b.id}" ${ok ? '' : 'disabled'}>${b.name}<span class="s">${ok ? 'Unlocked' : b.unlock.t}</span></button>`; }).join('')}</div>
    <div class="sec">Animation</div>
    <div class="seg" id="stSpeed">${[['standard', 'Standard'], ['fast', 'Fast'], ['reduced', 'Reduced motion']].map(([k, t]) => `<button data-v="${k}" class="${P.speed === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="sec">Sound, touch and access</div>
    ${sw('stSound', P.sound, 'Sound effects')}
    <div class="opt"><div class="grow">Volume</div><input type="range" id="stVol" min="0" max="1" step="0.1" value="${P.volume}" aria-label="Volume"></div>
    ${sw('stHap', P.haptics, 'Haptic feedback', 'Where your device supports it')}
    ${sw('stSym', P.symbols, 'Symbols on colours', 'A shape on every layer, so colour is never the only cue')}
    <div class="sec">Keyboard</div>
    <p class="note" style="margin:0 4px">1–9 and 0 pick bottles (then Q–P for 11–20), arrows move focus, Enter or Space pours, U undo, H hint, R restart, Esc to deselect.</p>
    <div class="acts"><button class="btn" id="stHow">How to play</button><button class="btn ghost" id="stReset">Reset all progress</button><button class="btn pri" id="stDone">Done</button></div>
    <p class="note" style="text-align:center">HueFlow v${VERSION}</p>`);
  const redraw = () => { applyPrefs(); persist(); if (G && cur === 'play') drawGame(true); if (cur === 'home') drawHome(); };
  s.querySelectorAll('#stTheme [data-v]').forEach((b) => (b.onclick = () => { P.theme = b.dataset.v; s.querySelectorAll('#stTheme [data-v]').forEach((x) => x.classList.toggle('on', x === b)); redraw(); }));
  s.querySelectorAll('#stSpeed [data-v]').forEach((b) => (b.onclick = () => { P.speed = b.dataset.v; s.querySelectorAll('#stSpeed [data-v]').forEach((x) => x.classList.toggle('on', x === b)); redraw(); }));
  s.querySelectorAll('[data-pal]').forEach((b) => (b.onclick = () => { P.palette = b.dataset.pal; s.querySelectorAll('[data-pal]').forEach((x) => x.classList.toggle('on', x === b)); redraw(); }));
  s.querySelectorAll('[data-bot]').forEach((b) => (b.onclick = () => { P.bottle = b.dataset.bot; s.querySelectorAll('[data-bot]').forEach((x) => x.classList.toggle('on', x === b)); redraw(); }));
  const tog = (id, k) => ($('#' + id, s).onclick = (e) => { P[k] = !P[k]; e.currentTarget.setAttribute('aria-checked', P[k]); redraw(); });
  tog('stSound', 'sound'); tog('stHap', 'haptics'); tog('stSym', 'symbols');
  $('#stVol', s).oninput = (e) => { P.volume = +e.target.value; persist(); sfx.select(); };
  $('#stHow', s).onclick = howTo;
  $('#stDone', s).onclick = closeSheet;
  $('#stReset', s).onclick = (e) => {
    const b = e.currentTarget;
    if (b.dataset.arm) { D = resetSave(); Object.assign(P, D.prefs); D.prefs = P; G = null; genCache.clear(); applyPrefs(); persist(true); closeSheet(); go('home'); toast('Progress reset'); }
    else { b.dataset.arm = 1; b.textContent = 'Tap again to erase everything'; b.style.color = 'var(--bad)'; }
  };
}

// ---------------- Keyboard ----------------
const KEYS = '1234567890qwertyuiop';
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') { if (sheetEl && sheetEl._dismiss) return closeSheet(); if (G && G.sel >= 0) { G.sel = -1; R.setSel(-1); } return; }
  if (cur !== 'play' || !G || sheetEl) return;
  const k = e.key.toLowerCase();
  const idx = KEYS.indexOf(k);
  if (idx >= 0 && idx < G.state.b.length) { e.preventDefault(); tap(idx); R.els[idx]?.focus(); return; }
  if (k === 'u' || k === 'z') { e.preventDefault(); undo(); }
  else if (k === 'h') { e.preventDefault(); hintTap(); }
  else if (k === 'r') { e.preventDefault(); restart(); }
  else if (e.key.startsWith('Arrow')) {
    const i = R.els.indexOf(document.activeElement);
    const n = R.els.length;
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' ? -Math.ceil(n / Math.ceil(n / R.cols)) : Math.ceil(n / Math.ceil(n / R.cols));
    const j = i < 0 ? 0 : (i + step + n) % n;
    R.els[j]?.focus(); e.preventDefault();
  }
});

// ---------------- Wiring ----------------
$('#hCont').onclick = () => {
  const s = D.lastKey && D.sessions[D.lastKey];
  if (s && s.status === 'play') resumeGame(D.lastKey);
  else { const c = D.sessions.classic; if (c && c.n === D.prog.classic && c.status === 'play') resumeGame('classic'); else startGame('classic', D.prog.classic); }
};
$('#hSet').onclick = settingsSheet;
document.querySelectorAll('#home [data-go]').forEach((b) => (b.onclick = () => go(b.dataset.go)));
$('#pBack').onclick = () => { saveGame(); persist(true); go('home'); };
$('#pMenu').onclick = pauseSheet;
$('#tUndo').onclick = undo;
$('#tHint').onclick = hintTap;
$('#tRestart').onclick = restart;
let rz;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (G && cur === 'play' && !G.busy) drawGame(true); }, 150); });
window.addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (h === cur || (h === 'play' && cur === 'play')) return;
  if (['modes', 'flow', 'levels', 'collections', 'board'].includes(h)) go(h);
  else if (h === 'home') go('home');
});
window.addEventListener('pagehide', () => { saveGame(); persist(true); });
addEventListener('claude:export', (e) => e.detail?.setRows?.('#page', ACHIEVEMENTS.map((a) => ({ Achievement: a.t, Description: a.d, Unlocked: D.ach[a.id] ? 'Yes' : 'No' }))));

function boot(hot) {
  $('#hVer').textContent = 'v' + VERSION;
  if (hot && hot.v && !localStorageHas()) { D = hot; Object.assign(P, D.prefs); D.prefs = P; }
  icons();
  applyPrefs();
  initWorker();
  const h = location.hash.slice(1);
  if (['modes', 'flow', 'levels', 'collections', 'board'].includes(h)) go(h);
  else if (h === 'play' && D.lastKey && D.sessions[D.lastKey]?.status === 'play') resumeGame(D.lastKey);
  else go('home');
  getPuzzle('classic', D.prog.classic).catch(() => {});
  try { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* not allowed here (sandboxed frame) */ }
}
function localStorageHas() { try { return !!localStorage.getItem('hueflow:save'); } catch (e) { return false; } }

window.HF = { get G() { return G; }, get D() { return D; }, tap, undo, hintTap, restart, startGame, go };
const hot = self.claude?.hot;
if (hot?.ready) hot.ready((d) => boot(d)); else boot(hot?.data);
