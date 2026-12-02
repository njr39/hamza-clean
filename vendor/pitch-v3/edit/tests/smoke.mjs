import { launch, serve, sl, OUT, rss } from './h.mjs';
const { srv, port } = await serve();
const { browser, context } = await launch({ headless: process.env.HEADED ? false : true });
const p = await context.newPage(); const errs = [];
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errs.push('pageerror ' + String(e).slice(0, 300)));
p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
const until = async (f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(f)) return true; await sl(200); } return false; };
try {
  await p.goto(`http://localhost:${port}/vendor/pitch-studio-v3-next.html`, { waitUntil: 'load' });
  await sl(2000); await p.click('#live'); await sl(6000);
  console.log('fps before', await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); })(); })));
  await p.evaluate(() => document.getElementById('bRec').click());
  console.log('recording reached', await until(() => HZRec.state === 'RECORDING'), await p.evaluate(() => HZRec.message));
  await sl(8000);
  console.log('rec', JSON.stringify(await p.evaluate(() => ({ s: HZRec.state, d: HZRec.info().dur, st: HZRec.stats(), mic: HZMixer.levels().mic.db }))));
  await p.screenshot({ path: OUT + '/smoke-rec.png' });
  await p.evaluate(() => document.getElementById('bRec').click());
  console.log('ready', await until(() => HZRec.state === 'READY' || HZRec.state === 'ERROR'), await p.evaluate(() => HZRec.message));
  console.log('last', JSON.stringify(await p.evaluate(() => { const l = HZRec.last; return l && { n: l.name, d: l.dur, b: l.bytes, mime: l.mime, hdr: l.durationInHeader }; })));
  await p.screenshot({ path: OUT + '/smoke-after.png' });
} catch (e) { console.log('EXC', e.message); }
console.log('ERRS', errs.length ? errs : 'none'); console.log(rss());
await browser.close(); srv.close();
