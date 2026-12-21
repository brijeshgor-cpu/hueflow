// HueFlow Daily Flow leaderboard (Cloudflare Worker + KV), built like ArrowFlow's and Word Rush's boards.
// build.py pastes the game's own engine (js/engine.js) and pre-built daily puzzles (daily.json) in place of the
// markers, so the server replays every solve with exactly the player's rules.
// Routes: GET /api/start?date=YYYY-MM-DD · GET /api/board?date=YYYY-MM-DD · POST /api/score
/*ENGINE*/
const DAILY = /*DAILY*/;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...extra } });
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
const newKey = () => hex(crypto.getRandomValues(new Uint8Array(18)));
let SECRET = null;
const secret = async (env) => {
  if (SECRET) return SECRET;
  let s = await env.KV.get('cfg:secret');
  if (!s) { s = newKey() + newKey(); await env.KV.put('cfg:secret', s); }
  return (SECRET = await crypto.subtle.importKey('raw', enc.encode(s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
};
const hmac = async (env, msg) => hex(await crypto.subtle.sign('HMAC', await secret(env), enc.encode(msg))).slice(0, 32);
const dayKey = (d) => `day:${d}`, nickKey = (n) => `nick:${n.toLowerCase()}`;

// A date's puzzle is open while it is that date somewhere on Earth (UTC+14 to UTC−12), plus an hour to post.
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const dayStart = (d) => Date.parse(d + 'T00:00:00Z');
const isOpen = (d, grace = 0) => { const now = Date.now(), s = dayStart(d); return now >= s - 14 * 3600e3 && now <= s + 36 * 3600e3 + grace; };
const isPast = (d) => Date.now() >= dayStart(d) - 14 * 3600e3;

function puzzleFor(d) {
  const p = DAILY.days[d];
  if (!p) return null;
  return { par: p.p, optimal: !!p.o, bottles: p.b.map((x) => ({ cap: x.c, l: x.l, hid: x.h || 0, lock: x.k || null, only: x.o ?? null, uses: x.u ?? null, io: x.i || null })) };
}

// Replays the player's actions: [a, b] pour, 'u' undo, 'r' restart, ['g', k] back k moves to a solvable position.
// Counts exactly as the game does: moves reset on restart and include undone pours.
function replay(p, acts) {
  if (!Array.isArray(acts) || acts.length > 4000) return null;
  const start = makeState(p);
  let s = start, stack = [], moves = 0, undos = 0;
  for (const a of acts) {
    if (a === 'u') { if (!stack.length) return null; s = stack.pop(); undos++; }
    else if (a === 'r') { s = start; stack = []; moves = 0; }
    else if (Array.isArray(a) && a[0] === 'g') { const k = a[1]; if (!Number.isInteger(k) || k < 1 || k > stack.length) return null; s = stack[stack.length - k]; stack.length -= k; undos++; }
    else if (Array.isArray(a) && a.length === 2 && Number.isInteger(a[0]) && Number.isInteger(a[1]) && a[0] >= 0 && a[1] >= 0 && a[0] < s.b.length && a[1] < s.b.length) {
      const r = pour(s, a[0], a[1]);
      if (!r.ok) return null;
      stack.push(s); s = r.state; moves++;
    } else return null;
  }
  return isWon(s) ? { moves, undos } : null;
}

const cmp = (a, b) => a.m - b.m || a.h - b.h || a.t - b.t || a.at - b.at;
const ranked = (rows) => {
  rows.sort(cmp);
  let r = 0;
  return rows.map((e, i) => ({ rank: i && rows[i - 1].m === e.m && rows[i - 1].h === e.h && rows[i - 1].t === e.t ? r : (r = i + 1), name: e.name, m: e.m, t: e.t, h: e.h, u: e.u, p: e.p }));
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const date = url.searchParams.get('date') || '';
    if (req.method === 'GET' && url.pathname === '/api/start') {
      if (!DATE_RE.test(date) || !isOpen(date) || !DAILY.days[date]) return json({ error: 'That puzzle isn\'t open.' }, 400);
      const ts = Date.now();
      return json({ token: `${date}.${ts}.${await hmac(env, `${date}.${ts}`)}` }, 200, { 'cache-control': 'no-store' });
    }
    if (req.method === 'GET' && url.pathname === '/api/board') {
      if (!DATE_RE.test(date) || !isPast(date)) return json({ error: 'Unknown day.' }, 400);
      const rows = (await env.KV.get(dayKey(date), 'json')) || [];
      const p = DAILY.days[date];
      return json({ date, total: rows.length, par: p ? p.p : null, optimal: p ? !!p.o : false, entries: ranked(rows).slice(0, 100) }, 200, { 'cache-control': 'max-age=15' });
    }
    if (req.method === 'POST' && url.pathname === '/api/score') {
      let b; try { b = await req.json(); } catch (e) { return json({ error: 'Bad request.' }, 400); }
      const d = String(b && b.date || '');
      if (!DATE_RE.test(d) || !isOpen(d, 3600e3)) return json({ error: 'That puzzle isn\'t open for results any more.' }, 400);
      const [td, ts, sig] = String(b.token || '').split('.');
      if (td !== d || !ts || sig !== await hmac(env, `${td}.${ts}`)) return json({ error: 'This game wasn\'t started online, so it can\'t be ranked.' }, 400);
      const name = String(b.name || '').replace(/[^\p{L}\p{N} _.'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
      if (!name) return json({ error: 'Pick a nickname using letters and numbers.' }, 400);
      const p = puzzleFor(d);
      if (!p) return json({ error: 'Unknown puzzle.' }, 400);
      const r = replay(p, b.acts);
      if (!r) return json({ error: 'That solve doesn\'t check out.' }, 400);
      const secs = Number(b.secs), hints = Number(b.hints), elapsed = (Date.now() - Number(ts)) / 1000;
      if (!Number.isInteger(hints) || hints < 0 || hints > 999) return json({ error: 'Bad request.' }, 400);
      if (!(secs >= Math.max(3, r.moves * 0.35)) || secs > elapsed + 30) return json({ error: 'That time doesn\'t check out.' }, 400);
      const claim = await env.KV.get(nickKey(name), 'json');
      let key = null;
      if (claim && !(b.key && claim.hs.includes(await sha(String(b.key))))) return json({ error: `"${name}" belongs to another player. Pick another nickname.`, claimed: true }, 403);
      const rows = (await env.KV.get(dayKey(d), 'json')) || [];
      if (rows.some((e) => e.name.toLowerCase() === name.toLowerCase())) return json({ error: `"${name}" has already posted a result for this puzzle.`, already: true }, 409);
      if (rows.length >= 5000) return json({ error: 'Today\'s board is full.' }, 429);
      if (!claim) { key = newKey(); await env.KV.put(nickKey(name), JSON.stringify({ name, hs: [await sha(key)], at: Date.now() })); }
      const e = { name, m: r.moves, h: hints, u: r.undos, t: Math.round(secs), p: p.optimal && r.moves === p.par && !hints && !r.undos ? 1 : 0, at: Date.now() };
      rows.push(e);
      await env.KV.put(dayKey(d), JSON.stringify(rows), { expirationTtl: 400 * 86400 });
      const list = ranked(rows.slice()), me = list.find((x) => x.name === name);
      return json({ ok: true, name, key, rank: me.rank, total: rows.length, m: e.m, p: e.p });
    }
    return json({ error: 'Not found' }, 404);
  },
};
