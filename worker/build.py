#!/usr/bin/env python3
"""Build worker/dist/worker.js: src.js with the game's engine (js/engine.js) and the pre-built daily puzzles pasted in."""
import pathlib, re
here = pathlib.Path(__file__).parent
engine = (here.parent / 'js' / 'engine.js').read_text()
engine = re.sub(r'^export (function|const|let)', r'\1', engine, flags=re.M)
engine = re.sub(r'^export \{[^}]*\};?\s*$', '', engine, flags=re.M)
daily = (here / 'daily.json').read_text()
out = (here / 'src.js').read_text().replace('/*ENGINE*/', engine).replace('/*DAILY*/', daily)
(here / 'dist').mkdir(exist_ok=True)
(here / 'dist' / 'worker.js').write_text(out)
print('worker/dist/worker.js', len(out), 'bytes')
