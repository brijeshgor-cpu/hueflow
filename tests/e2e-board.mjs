// Browser check of the Daily leaderboard: the Worker runs in this process (Playwright routes its requests here),
// so it needs no network. node tests/e2e-board.mjs [url]   (serve the folder first)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/index.html';
execSync('python3 build.py', { cwd: new globalThis.URL('../worker/', import.meta.url).pathname, stdio: 'ignore' });
const W = (await import('../worker/dist/worker.js')).default;
const kv = new Map(), env = { KV: { get: async (k, t) => { const v = kv.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => kv.set(k, v) } };
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const b = await chromium.launch();
for (const [label, dev, theme] of [['iPhone light', devices['iPhone 13'], 'light'], ['desktop dark', { viewport: { width: 1280, height: 860 } }, 'dark']]) {
  console.log(label);
  const ctx = await b.newContext({ ...dev, deviceScaleFactor: 1, colorScheme: theme });
  await ctx.route('https://bg27-hueflow.fc27-fpl.workers.dev/**', async (route) => {
    const r = route.request();
    const res = await W.fetch(new Request(r.url(), { method: r.method(), body: r.method() === 'POST' ? r.postData() : undefined }), env);
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(600);
  await p.evaluate(() => HF.go('home'));
  ok(await p.isVisible('#hBoard'), 'home shows the leaderboard link');
  await p.click('#hDaily'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.scrim')?.remove());
  ok(await p.evaluate(() => !!HF.G.extra.token), 'official daily game got a start token');
  const sol = await p.evaluate(() => HF.G.puzzle.solution);
  // A wrong turn first: one pour, undo, then the solution.
  for (const [a, c] of [sol[0]]) { await p.evaluate(([a, c]) => { HF.tap(a); HF.tap(c); }, [a, c]); await p.waitForFunction(() => !HF.G.busy); }
  await p.evaluate(() => HF.undo());
  await p.waitForTimeout(3000); // the server needs at least 0.35 s a move
  for (const [a, c] of sol) { await p.evaluate(([a, c]) => { HF.tap(a); HF.tap(c); }, [a, c]); await p.waitForFunction(() => !HF.G.busy || HF.G.status === 'won'); }
  await p.waitForSelector('#lbName', { timeout: 6000 });
  ok(true, 'win sheet asks for a nickname');
  const name = label.startsWith('iPhone') ? 'Pip' : 'Dee';
  await p.fill('#lbName', name); await p.click('#lbForm button');
  await p.waitForFunction(() => /worldwide/.test(document.querySelector('#lbBox')?.textContent || ''), null, { timeout: 6000 });
  ok(true, 'posted: ' + (await p.textContent('#lbBox')).trim().split('\n')[0]);
  await p.screenshot({ path: `/tmp/claude-0/s/377256752866/scratchpad/lb-win-${theme}.png` });
  await p.click('#lbSee'); await p.waitForSelector('ol.lb li', { timeout: 6000 });
  const rows = await p.$$eval('ol.lb li', (l) => l.map((x) => x.textContent));
  ok(rows.some((r) => r.includes(name)), 'board lists the player: ' + rows.join(' | '));
  ok(await p.isVisible('ol.lb li.me'), 'your row is highlighted');
  const sw = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  ok(sw, 'no sideways scrolling');
  await p.waitForTimeout(900); await p.screenshot({ path: `/tmp/claude-0/s/377256752866/scratchpad/lb-board-${theme}.png` });
  await p.click('[data-d]:not(.on)'); await p.waitForTimeout(500);
  ok(/No results yet|player/.test(await p.textContent('#lbList')), 'yesterday tab loads');
  // Reload: the posted rank is remembered.
  await p.reload(); await p.waitForTimeout(600);
  ok(await p.evaluate(() => { const r = HF.D.daily.results[Object.keys(HF.D.daily.results).pop()]; return r.lb.rank >= 1 && !!HF.D.lb.key; }), 'rank and nickname key saved');
  ok(!errs.length, 'no page errors ' + errs.join('; '));
  await ctx.close();
}
// Offline: the board says so instead of breaking.
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.route('https://bg27-hueflow.fc27-fpl.workers.dev/**', (r) => r.abort());
const p = await ctx.newPage(); await p.goto(URL + '#board'); await p.waitForTimeout(1200);
ok(/internet connection/.test(await p.textContent('#lbList')), 'offline message shown');
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
