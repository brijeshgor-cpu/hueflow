// Web Worker for the expensive parts: generation, hints and dead-end checks. Keeps the interface smooth.
import { generate, specFor, seedFor } from './generator.js';
import { hint, solve } from './solver.js';
import { fromJSON } from './engine.js';

self.onmessage = (e) => {
  const { id, op, args } = e.data;
  try {
    let out;
    if (op === 'gen') {
      const { mode, n, opt } = args;
      out = generate(specFor(mode, n, opt), seedFor(mode, n, opt));
    } else if (op === 'hint') {
      out = hint(fromJSON(args.state), args.budget);
    } else if (op === 'check') {
      const r = solve(fromJSON(args.state), { budget: args.budget || 25000, weight: 3 });
      out = { status: r.status };
    }
    self.postMessage({ id, ok: true, out });
  } catch (err) {
    self.postMessage({ id, ok: false, err: String(err && err.message || err) });
  }
};
