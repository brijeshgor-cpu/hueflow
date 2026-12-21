// Pre-builds Daily Flow puzzles so the leaderboard Worker can replay solves without running the generator
// (the generator's solver checks are too heavy for a Worker request). Usage: node make_daily.mjs 2026-12-01 2028-12-31
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { generate, specFor, seedFor, GEN_VERSION } from '../js/generator.js';
const [from = '2026-12-01', to = '2028-12-31'] = process.argv.slice(2);
const out = existsSync('daily.json') ? JSON.parse(readFileSync('daily.json', 'utf8')) : { v: GEN_VERSION, days: {} };
if (out.v !== GEN_VERSION) { out.v = GEN_VERSION; out.days = {}; }
const pad = (n) => String(n).padStart(2, '0');
let d = new Date(from + 'T12:00:00Z'); const end = new Date(to + 'T12:00:00Z'); let n = 0; const t0 = Date.now();
while (d <= end) {
  const ds = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  if (!out.days[ds]) {
    const p = generate(specFor('daily', 0, ds), seedFor('daily', 0, ds));
    out.days[ds] = { b: p.bottles.map((x) => { const o = { c: x.cap, l: x.l }; if (x.hid) o.h = x.hid; if (x.lock) o.k = x.lock; if (x.only != null) o.o = x.only; if (x.uses != null) o.u = x.uses; if (x.io) o.i = x.io; return o; }), p: p.par, o: p.optimal ? 1 : 0 };
    n++;
  }
  d = new Date(d.getTime() + 864e5);
}
writeFileSync('daily.json', JSON.stringify(out));
console.log(`${n} new days in ${((Date.now() - t0) / 1000).toFixed(0)} s; ${Object.keys(out.days).length} total`);
