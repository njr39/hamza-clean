#!/usr/bin/env node
// bn-env-copy (Banna, 2 Dec 2026): copy any environment, byte for byte, into Pitch Studio under a new id.
// usage: node scripts/bn-env-copy.mjs <sourceId> [--as <newId>] [--name "Label"] [--palette ice] [--stage] [--check]
// Copies vendor/env/<src>.js/.workflow.json/.settings.json to <new>.* (cp, never rewritten), adds one row to SX_WORLDS in vendor/pitch-studio-v4.html
// (backup first, idempotent), optionally (--stage) adds a separate world.json entry. Never touches the original files. --check only verifies.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const a = process.argv.slice(2), src = a[0], opt = (k) => { const i = a.indexOf(k); return i > 0 ? a[i + 1] : null; };
if (!src || !/^[a-z0-9-]{3,48}$/.test(src)) { console.error('usage: bn-env-copy.mjs <sourceId> [--as id] [--name L] [--palette p] [--stage] [--check]'); process.exit(2); }
const id = opt('--as') || src + '-pitch';
if (id === src || !/^[a-z0-9-]{3,48}$/.test(id)) { console.error('bad new id'); process.exit(2); }
const E = path.join(R, 'vendor/env'), P = path.join(R, 'vendor/pitch-studio-v4.html'), W = path.join(R, 'world.json');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const world = JSON.parse(fs.readFileSync(W, 'utf8')); const orig = world.environments.find((e) => e.id === src);
const name = opt('--name') || ((orig && orig.name) || src) + ' (Pitch copy)', palette = opt('--palette') || (orig && orig.palette) || 'ice';
const exts = ['.js', '.workflow.json', '.settings.json'], rep = { src, id, files: [] };
if (!fs.existsSync(path.join(E, src + '.js'))) { console.error('no scene file for ' + src); process.exit(1); }
const before = {}; exts.forEach((x) => { const f = path.join(E, src + x); if (fs.existsSync(f)) before[x] = sha(f); });
if (!process.argv.includes('--check')) {
  exts.forEach((x) => { const f = path.join(E, src + x), t = path.join(E, id + x); if (!before[x]) return;
    if (fs.existsSync(t) && sha(t) !== before[x]) { console.error('refusing to overwrite changed ' + t); process.exit(1); }
    fs.copyFileSync(f, t); });
  let html = fs.readFileSync(P, 'utf8');
  if (!html.includes('{id:"' + id + '",')) {
    const m = html.match(/var SX_WORLDS=\[(.*?)\];/); if (!m) { console.error('SX_WORLDS not found'); process.exit(1); }
    fs.copyFileSync(P, P + '.bak-envcopy-' + Date.now());
    html = html.replace(m[0], 'var SX_WORLDS=[' + m[1] + ',{id:"' + id + '",name:' + JSON.stringify(name) + ',palette:"' + palette + '"}];');
    fs.writeFileSync(P, html);
  }
  if (process.argv.includes('--stage') && !world.environments.find((e) => e.id === id)) {
    const c = JSON.parse(JSON.stringify(orig || { id: src, name: src })); c.id = id; c.name = name; c.created = new Date().toISOString(); delete c.chroma; world.environments.push(c);
    fs.copyFileSync(W, W + '.bak-envcopy'); fs.writeFileSync(W, JSON.stringify(world, null, 2) + '\n');
  }
}
exts.forEach((x) => { const t = path.join(E, id + x); if (before[x]) rep.files.push({ file: id + x, identical: fs.existsSync(t) && sha(t) === before[x], originalUnchanged: sha(path.join(E, src + x)) === before[x], sha256: before[x].slice(0, 12) }); });
rep.registered = fs.readFileSync(P, 'utf8').includes('{id:"' + id + '",'); console.log(JSON.stringify(rep, null, 1));
