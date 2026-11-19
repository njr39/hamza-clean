// Tests the online door (npm run online): every request through it needs the Hamza key, whatever it claims to be.
import { spawn } from "node:child_process";
import { rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import WebSocket from "ws";
import os from "node:os";
import path from "node:path";
const KF = path.join(os.tmpdir(), `cerebro-test-key-${process.pid}`); // never the real .cerebro-key

const realKeyBefore = existsSync(".cerebro-key") ? readFileSync(".cerebro-key", "utf8") : null;
const results = []; const check = (n, ok) => { results.push(!!ok); console.log(`${ok ? "PASS" : "FAIL"}  ${n}`); };
const LP = 8781, OP = 8782, KEY = "ABCDE-FGHJK-MNPQR-STVWX";
rmSync(KF, { force: true });
const start = (env) => new Promise((res) => { env = { CEREBRO_ONLINE: "1", ...env };
  const p = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(LP), CEREBRO_ONLINE_PORT: String(OP), CEREBRO_DELIVERABLES: path.join(os.tmpdir(), `cerebro-test-deliv-${process.pid}`), CEREBRO_KEY_FILE: KF, ...env } });
  let out = ""; p.stdout.on("data", (d) => { out += d; if (out.includes("ONLINE DOOR IS OPEN")) res({ p, out: () => out }); });
  p.stderr.on("data", (d) => { out += d; });
});
const get = async (u, o = {}) => { try { const r = await fetch(u, o); return { s: r.status, h: r.headers, b: await r.text() }; } catch (e) { return { s: 0, b: String(e) }; } };
const wsTry = (url, opts) => new Promise((r) => { const w = new WebSocket(url, opts); w.on("open", () => { w.close(); r(true); }); w.on("error", () => r(false)); });

// 1. a key is generated and kept when none exists
let b = await start({});
check("online mode creates a long Hamza key and saves it", existsSync(KF) && /^[A-Z0-9]{5}(-[A-Z0-9]{5}){3}$/.test(readFileSync(KF, "utf8").trim()));
const saved = readFileSync(KF, "utf8").trim();
check("the key is printed once in the Terminal with the tunnel command", b.out().includes(saved) && b.out().includes(`tailscale funnel --bg ${OP}`));
b.p.kill(); await new Promise((r) => setTimeout(r, 300));
b = await start({});
check("the same key is reused after a restart", b.out().includes(saved));
b.p.kill(); await new Promise((r) => setTimeout(r, 300));
rmSync(KF, { force: true });

b = await start({ CEREBRO_KEY: KEY, CEREBRO_SESSION_MS: "1500" });
const O = `http://127.0.0.1:${OP}`, L = `http://127.0.0.1:${LP}`;
// 2. the local door is unchanged
check("the Mac's own door still needs no key", JSON.parse((await get(`${L}/api/whoami`)).b).authed === true && (await get(`${L}/api/overview`)).s === 200);
check("the Mac's own door refuses to be framed by other sites", ((await get(`${L}/`)).h.get("content-security-policy") || "").includes("frame-ancestors 'self'"));
// 3. the online door, no key
const w0 = JSON.parse((await get(`${O}/api/whoami`)).b);
check("the online door is never treated as local, even from 127.0.0.1", w0.local === false && w0.authed === false && w0.online === true);
check("the online door serves the stage page so the key screen can show", (await get(`${O}/`)).s === 200);
check("without the key: no data, no media, no projects", (await get(`${O}/api/overview`)).s === 401 && (await get(`${O}/media/x.jpg`)).s === 401);
check("without the key: no live connection", (await wsTry(`ws://127.0.0.1:${OP}`, { origin: O })) === false);
check("forged forwarding headers do not make a visitor local", (await get(`${O}/api/overview`, { headers: { "X-Forwarded-For": "127.0.0.1", Host: "localhost:8787", "X-Real-IP": "127.0.0.1" } })).s === 401);
check("the brain's code, roster, contracts, receipts and key file are never served", (await Promise.all(["/brain.mjs", "/roster.json", "/contracts/01-Karsa.txt", "/.cerebro-key", "/receipts/x.json", "/vendor/%2e%2e/.cerebro-key", "/package.json"].map((u) => get(O + u)))).every((r) => r.s === 404 || r.s === 403));
// 4. wrong keys
check("a wrong key is refused", (await get(`${O}/auth?code=AAAAA-AAAAA-AAAAA-AAAAA`, { headers: { "X-Forwarded-For": "203.0.113.9" } })).s === 401);
check("the 6-digit share code does not open the online door", (await get(`${O}/auth?code=424242`, { headers: { "X-Forwarded-For": "203.0.113.9" } })).s === 401);
check("a key that only starts right is refused", (await get(`${O}/auth?code=ABCDE-FGHJK`, { headers: { "X-Forwarded-For": "203.0.113.10" } })).s === 401);
// 5. right key, three ways to carry the session
const ok = await get(`${O}/auth?code=abcde fghjk mnpqr stvwx`, { headers: { "X-Forwarded-For": "198.51.100.7" } });
const tok = ok.s === 200 ? JSON.parse(ok.b).token : "";
check("the right key works, typed in any case or spacing, and gives a 48-character session", ok.s === 200 && /^[a-f0-9]{48}$/.test(tok));
check("the online cookie is Secure, HttpOnly, SameSite=None, Partitioned (works when embedded)", /Secure/.test(ok.h.get("set-cookie")) && /HttpOnly/.test(ok.h.get("set-cookie")) && /SameSite=None/.test(ok.h.get("set-cookie")) && /Partitioned/.test(ok.h.get("set-cookie")));
check("session works by cookie, by header and by link parameter", (await get(`${O}/api/overview`, { headers: { Cookie: "cerebro=" + tok } })).s === 200 &&
  (await get(`${O}/api/overview`, { headers: { Authorization: "Bearer " + tok } })).s === 200 && (await get(`${O}/api/overview?t=${tok}`)).s === 200);
check("with the key, the live connection opens", (await wsTry(`ws://127.0.0.1:${OP}/?t=${tok}`, { origin: O })) === true);
check("another website cannot use your session (origin check)", (await wsTry(`ws://127.0.0.1:${OP}/?t=${tok}`, { origin: "https://evil.example" })) === false && (await get(`${O}/api/overview?t=${tok}`, { headers: { Origin: "https://evil.example" } })).s === 403);
check("a made-up session is refused", (await get(`${O}/api/overview?t=${"b".repeat(48)}`)).s === 401);
check("only nojara.com and Wix may embed the online page", ((await get(`${O}/`)).h.get("content-security-policy") || "").includes("https://*.nojara.com") && ((await get(`${O}/`)).h.get("content-security-policy") || "").includes("https://*.filesusr.com") && !((await get(`${O}/`)).h.get("content-security-policy") || "").includes("*;"));
// 6. sessions expire
await new Promise((r) => setTimeout(r, 1700));
check("sessions expire", (await get(`${O}/api/overview?t=${tok}`)).s === 401);
// 7. lockouts
for (let i = 0; i < 5; i++) await get(`${O}/auth?code=WRONG-WRONG-WRONG-WRONG`, { headers: { "X-Forwarded-For": "192.0.2.50" } });
check("five wrong keys lock that visitor for a minute, even with the right key", (await get(`${O}/auth?code=${KEY}`, { headers: { "X-Forwarded-For": "192.0.2.50" } })).s === 429);
for (let i = 0; i < 25; i++) await get(`${O}/auth?code=WRONG-WRONG-WRONG-WRON${i % 10}`, { headers: { "X-Forwarded-For": `198.18.0.${i}` } });
const g = await get(`${O}/auth?code=${KEY}`, { headers: { "X-Forwarded-For": "198.51.100.99" } });
check("20 wrong keys from many places pause all online logins for 15 minutes", g.s === 429 && /paused for 15 minutes/.test(g.b));
check("the Mac's own door keeps working during an online lockout", (await get(`${L}/api/overview`)).s === 200);
check("wrong keys are logged in the Terminal", /Wrong Hamza key from online:198\.18\.0\./.test(b.out()) && /ONLINE LOGIN PAUSED/.test(b.out()));
b.p.kill(); await new Promise((r) => setTimeout(r, 300));

// 8. a short key is refused at start
const bad = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(LP), CEREBRO_ONLINE_PORT: String(OP), CEREBRO_ONLINE: "1", CEREBRO_KEY: "short", CEREBRO_KEY_FILE: KF } });
const code = await new Promise((r) => bad.on("exit", r));
check("the brain refuses to open the online door with a short key", code === 1);
// 9. without online mode the online door does not exist
const plain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(LP), CEREBRO_ONLINE_PORT: String(OP), CEREBRO_DELIVERABLES: path.join(os.tmpdir(), `cerebro-test-deliv-${process.pid}`) } });
await new Promise((r) => setTimeout(r, 1500));
check("npm start does not open the online door", (await get(`${O}/`)).s === 0);
plain.kill();
rmSync(KF, { force: true }); rmSync(path.join(os.tmpdir(), `cerebro-test-deliv-${process.pid}`), { recursive: true, force: true });
check("the test never touched the real .cerebro-key", realKeyBefore === (existsSync(".cerebro-key") ? readFileSync(".cerebro-key", "utf8") : null));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
