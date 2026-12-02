import { launch, sl } from './h.mjs';
const { browser, context } = await launch({ headless: true });
const p = await context.newPage(); const errs = [], bad = [];
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errs.push('pageerror ' + String(e).slice(0, 200)));
p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 120)); });
await p.goto('https://apples-macbook-pro.tail930d9f.ts.net/vendor/pitch-studio-v3-next.html?v=202612010122', { waitUntil: 'load', timeout: 60000 }); await sl(4000);
console.log(JSON.stringify(await p.evaluate(() => ({ mixer: !!window.HZMixer, store: !!window.HZStore, rec: !!window.HZRec, ui: !!document.getElementById('rcp'), secure: isSecureContext, title: document.title }))));
console.log('console errors', errs.length ? errs : 'none', '| failed requests', bad.length ? bad : 'none');
await browser.close();
