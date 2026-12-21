// Browser checks: node tests/e2e.cjs [url]   (serve the folder first, e.g. python3 -m http.server 8765)
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/index.html';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('  FAIL ' + m); } };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text())); // the leaderboard may be unreachable here
  await p.goto(URL); await p.waitForTimeout(500);
  const G = () => p.evaluate(() => { const g = HF.G; return g && { moves: g.moves, status: g.status, hist: g.hist.length, undos: g.undos, hints: g.hints, state: JSON.stringify(g.state.b.map((x) => x.l)), mode: g.mode, n: g.n, extra: g.extra }; });

  // Animation input handling: hammer taps while a pour animates.
  await p.evaluate(() => HF.startGame('classic', 20)); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.scrim')?.remove());
  const sol = await p.evaluate(() => HF.G.puzzle.solution);
  await p.evaluate(([a, c]) => { HF.tap(a); HF.tap(c); for (let k = 0; k < 20; k++) HF.tap(k % 9); HF.undo(); }, sol[0]);
  let g = await G();
  ok(g.moves === 1 && g.hist === 1, 'taps and undo during a pour animation are ignored (moves=' + g.moves + ')');
  await p.waitForTimeout(1200);
  const units = (s) => JSON.parse(s).flat().length;
  ok(units(g.state) === 24, 'colour units conserved in the UI state');
  const domUnits = await p.evaluate(() => document.querySelectorAll('#board .un').length);
  ok(domUnits === 24, 'rendered liquid matches the state after animation (' + domUnits + ')');

  // Undo then save/resume across a reload.
  await p.evaluate(() => HF.undo()); g = await G();
  ok(g.hist === 0 && g.undos === 1 && g.moves === 1, 'undo restores the position but keeps the move count and counts the undo');
  for (const [a, c] of sol.slice(0, 3)) { await p.evaluate(([a, c]) => { HF.tap(a); HF.tap(c); }, [a, c]); await p.waitForTimeout(1200); }
  const before = await G();
  await p.reload(); await p.waitForTimeout(600);
  await p.click('#hCont'); await p.waitForTimeout(600);
  g = await G();
  ok(g && g.state === before.state && g.moves === before.moves && g.undos === before.undos, 'resume after reload restores bottles, moves and undos');

  // Finish and check stats are recorded once, even after reload.
  const rest = await p.evaluate(() => { const S = HF.G; return S.puzzle.solution; });
  await p.evaluate(() => HF.restart()); await p.waitForTimeout(300);
  for (const [a, c] of rest) { await p.waitForFunction(() => !HF.G.busy); await p.evaluate(([a, c]) => { HF.tap(a); HF.tap(c); }, [a, c]); await p.waitForTimeout(150); }
  await p.waitForTimeout(3000);
  g = await G();
  ok(g.status === 'won', 'puzzle completes');
  const done1 = await p.evaluate(() => HF.D.stats.done);
  ok(!!(await p.$('.res')), 'completion sheet shown');
  await p.reload(); await p.waitForTimeout(600);
  await p.click('#hCont'); await p.waitForTimeout(600);
  const done2 = await p.evaluate(() => HF.D.stats.done);
  ok(done1 === done2, `reloading a finished puzzle doesn't count it twice (${done1} vs ${done2})`);

  // Hints are progressive and counted once.
  await p.evaluate(() => HF.startGame('classic', 30)); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.scrim')?.remove());
  await p.evaluate(() => HF.hintTap()); await p.waitForTimeout(800);
  const h1 = await p.evaluate(() => [...document.querySelectorAll('.bt.hint')].length);
  await p.evaluate(() => HF.hintTap()); await p.waitForTimeout(100);
  const h2 = await p.evaluate(() => [...document.querySelectorAll('.bt.hint')].length);
  g = await G();
  ok(h1 === 1 && h2 === 2 && g.hints === 1, 'hint highlights source, then source and destination, counted once');

  // Every mode starts without errors.
  for (const [m, n, opt, ex] of [['zen', 5, 'easy', {}], ['daily', 0, '2026-12-21', {}], ['weekly', 0, '2026-W52', {}], ['mystery', 0], ['precision', 0, null, { tier: 'tight' }], ['survival', 0, null, { lives: 3, score: 0 }], ['rush', 0, 'abc', { dur: 60000, left: 60000, score: 0, seed: 'abc' }], ['expert', 0], ['collection', 0, 'ocean'], ['collection', 3, 'retro']]) {
    await p.evaluate(([m, n, opt, ex]) => HF.startGame(m, n, opt, ex || {}), [m, n, opt, ex]); await p.waitForTimeout(1500);
    const c = await p.evaluate(() => document.querySelectorAll('#board .bt').length);
    ok(c > 0, `${m} starts (${c} bottles)`);
  }
  // Precision: exceeding the limit ends the attempt.
  await p.evaluate(() => HF.startGame('precision', 0, null, { tier: 'perfect' })); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('.scrim')?.remove());
  for (let k = 0; k < 40; k++) {
    const st = await G(); if (st.status !== 'play') break;
    await p.evaluate(() => { const s = HF.G.state; for (let a = 0; a < s.b.length; a++) for (let c = 0; c < s.b.length; c++) if (a !== c) { HF.tap(a); HF.tap(c); if (HF.G.busy) return; HF.G.sel = -1; } });
    await p.waitForTimeout(900);
  }
  g = await G();
  ok(g.status === 'lost' || g.status === 'won', 'precision ends when the limit is reached (' + g.status + ', ' + g.moves + '/' + g.extra.limit + ')');

  // Pages render.
  for (const h of ['modes', 'flow', 'levels', 'collections']) { await p.evaluate((h) => HF.go(h), h); await p.waitForTimeout(200); ok((await p.evaluate(() => document.querySelector('#page').innerText.length)) > 50, `page ${h} renders`); }
  // Keyboard
  await p.evaluate(() => HF.startGame('classic', 3)); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('.scrim')?.remove());
  const k0 = await p.evaluate(() => HF.G.puzzle.solution[0]);
  const keys = '1234567890';
  await p.keyboard.press(keys[k0[0]]); await p.keyboard.press(keys[k0[1]]); await p.waitForTimeout(1200);
  ok((await G()).moves === 1, 'keyboard: number keys pour');
  await p.keyboard.press('u'); await p.waitForTimeout(100);
  ok((await G()).hist === 0, 'keyboard: U undoes');
  const lab = await p.evaluate(() => document.querySelector('#board .bt').getAttribute('aria-label'));
  ok(/^Bottle 1\. bottom to top: /.test(lab), 'screen-reader label: ' + lab);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  ok(sw, 'no sideways scrolling');
  ok(errs.length === 0, 'no console or page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
