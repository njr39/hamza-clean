/* TEST 5: the existing gesture tests, run against the live v3 and against -next, same flags. Results go to the scratch out folder, not into the repo. */
import { spawnSync } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs'; import { ROOT, OUT } from './h.mjs';
const T = path.join(ROOT, 'vendor/pitch-v3/tests');
const suites = {
  'test:spatial (smoke)': { probe: 'bench-spatial.js', env: { KIND: 'synthetic', VW: '480', VH: '270', BENCH_WARMUP_MS: '2000', BENCH_MS: '5000' } },
  'test:reveal': { probe: 'reveal-snap.js', env: { VW: '1024', VH: '576' } },
  'test:dismiss': { probe: 'dismiss-queue.js', env: { VW: '1024', VH: '576' } },
  'test:gesture-sm-page': { probe: 'gesture-sm-page.js', env: { VW: '1024', VH: '576' } }
};
const files = { 'live v3': 'vendor/pitch-studio-v3.html', 'next': 'vendor/pitch-studio-v3-next.html' };
const rows = [];
for (const [name, s] of Object.entries(suites)) for (const [label, f] of Object.entries(files)) {
  const r = spawnSync(process.execPath, [path.join(T, 'load.mjs'), f], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PROBE: path.join(T, s.probe), REQUIRE_OK: '1', ...s.env, JSON_OUT: path.join(OUT, 't5-' + name.replace(/\W+/g, '_') + '-' + label.replace(/\W+/g, '_') + '.json'), SHOT: path.join(OUT, 't5.png') } });
  const txt = (r.stdout || '') + (r.stderr || ''), pr = /^PROBE (.*)$/m.exec(txt), verdict = /^(PASS|FAIL.*)$/m.exec(txt);
  let key = ''; try { const j = JSON.parse(pr[1]); key = JSON.stringify(j, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)).slice(0, 160); } catch (e) {}
  rows.push({ suite: name, file: label, exit: r.status, verdict: verdict && verdict[1], probe: key }); console.log(name.padEnd(24), label.padEnd(8), 'exit', r.status, verdict && verdict[1], '\n   ', key);
}
fs.writeFileSync(path.join(OUT, 't5-summary.json'), JSON.stringify(rows, null, 1));
