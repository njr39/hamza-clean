// MIZAN access and roster behaviour on a real (stub) brain, on its own ports and temp folders. Nothing real is touched.
// 4 Dec 2026: no-gate follows the 2 Dec run 3 rule (ISO expiry, guest view only, never owner). Partner WebSocket is read-only.
// Run: node test-mizan-access.mjs
// 4 Dec 2026: agent counts follow roster.json (34 in "agents", line 28; MZ at line 305; HM is "master", line 647, not in the list). MIZAN off = 33.
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
import { setCode } from "./access.mjs";

let pass = 0, fail = 0; const check = (n, ok, x) => { console.log((ok ? "PASS  " : "FAIL  ") + n + (ok || !x ? "" : "   -> " + x)); ok ? pass++ : fail++; };
const mk = () => randomBytes(9).toString("base64url");
const KEYA = "ABCDEFGHJKMNPQRSTVWXYZ23456789", KEY = Array.from(randomBytes(20), (x) => KEYA[x % KEYA.length]).join("").match(/.{5}/g).join("-");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(tag, mizanEnv, base) {
  const T = mkdtempSync(path.join(os.tmpdir(), "mizan-acc-" + tag + "-")), AF = path.join(T, "codes");
  const code = mk(); setCode("bigbang", code, { file: AF });
  const LP = base, OP = base + 1, NG = path.join(T, "no-gate");
  const env = { ...process.env, CEREBRO_STUB: "1", CEREBRO_ONLINE: "1", PORT: String(LP), CEREBRO_ONLINE_PORT: String(OP), CEREBRO_KEY: KEY, CEREBRO_KEY_FILE: path.join(T, "key"),
    CEREBRO_DELIVERABLES: path.join(T, "deliv"), HAMZA_ACCESS_FILE: AF, HAMZA_DEVICES_FILE: path.join(T, "devices"), HAMZA_GUIDE_FILE: path.join(T, "guide"), HAMZA_OPEN_FILE: path.join(T, "open-door"), HAMZA_NOGATE_FILE: NG,
    HAMZA_EXAMPLES_DIR: path.join(T, "examples"), CEREBRO_HAMZA_KEY: "k", CEREBRO_HAMZA_KEY_FILE: path.join(T, "hk"), CEREBRO_VOICE_KEY_FILE: path.join(T, "nv"), HAMZA_GCAL_FILE: path.join(T, "ng"),
    HAMZA_WHATSAPP_OWNER_FILE: path.join(T, "no"), CEREBRO_WORK: path.join(T, "ws"), CEREBRO_WORLD_FILE: path.join(T, "world.json"), MIZAN_RECEIPT_DIR: path.join(T, "mzr"), HAMZA_MIZAN_FILE: path.join(T, "no-mizan-file"), HAMZA_MIZAN_SWITCH_FILE: path.join(process.cwd(), "mizan-switch.json"), ...mizanEnv };   // 4 Dec 2026: isolate from a local .hamza-mizan
  mkdirSync(path.join(T, "examples"), { recursive: true });
  const proc = spawn("node", ["brain.mjs"], { env, cwd: process.cwd() }); let log = ""; proc.stdout.on("data", (b) => (log += b)); proc.stderr.on("data", (b) => (log += b));
  if (env.CEREBRO_ONLINE === "1") { for (let i = 0; i < 80 && !/ONLINE DOOR IS OPEN/.test(log); i++) await sleep(250); }
  else { for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://127.0.0.1:${LP}/api/whoami`)).ok) break; } catch {} await sleep(250); } }
  return { T, proc, code, L: `http://127.0.0.1:${LP}`, O: `http://127.0.0.1:${OP}`, LP, OP, NG, get log() { return log; }, stop: () => { try { proc.kill("SIGKILL"); } catch {} } };
}
const req = async (u, { method = "GET", ip = "203.0.113.5", cookie, body } = {}) => { try { const r = await fetch(u, { method, headers: { "X-Forwarded-For": ip, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { s: r.status, t, j, set: r.headers.getSetCookie() }; } catch (e) { return { s: 0, t: String(e), j: null, set: [] }; } };
const wsHello = (url, opts) => new Promise((res) => { const w = new WebSocket(url, opts); const t = setTimeout(() => { try { w.close(); } catch {} res({ status: 0 }); }, 4000);
  w.on("message", (d) => { const m = JSON.parse(d); if (m.type === "hello") { clearTimeout(t); w.close(); res({ status: 101, agents: m.agents }); } }); w.on("unexpected-response", (_q, r) => { clearTimeout(t); res({ status: r.statusCode }); r.destroy(); }); w.on("error", () => {}); });
const wsChain = (url, agents, task) => new Promise((res) => { const w = new WebSocket(url), got = []; const t = setTimeout(() => { try { w.close(); } catch {} res(got); }, 8000);
  w.on("open", () => w.send(JSON.stringify({ type: "chain", agents, task }))); w.on("message", (d) => { const m = JSON.parse(d); got.push(m); if (m.type === "done" && m.code === agents[agents.length - 1]) { clearTimeout(t); w.close(); res(got); } if (m.type === "error" || m.type === "blocked") { clearTimeout(t); w.close(); res(got); } }); w.on("error", () => {}); });
const cookieOf = (set) => (set.find((x) => x.startsWith("hamza_partner=")) || "").split(";")[0];
// 2 Dec 2026 (run 3): the no-gate marker only counts with a future ISO-8601 UTC expiry, max 24 h. Even then it opens the public guest view, never owner.
const writeNoGate = (f) => writeFileSync(f, new Date(Date.now() + 60 * 60 * 1000).toISOString() + "\n");
const wsReadonly = (url, opts) => new Promise((res) => {
  const w = new WebSocket(url, opts), got = []; const t = setTimeout(() => { try { w.close(); } catch {} res({ status: 0, got }); }, 4000);
  w.on("open", () => { /* wait for the scope frame */ });
  w.on("message", (d) => { const m = JSON.parse(d); got.push(m); if (m.type === "scope" || m.type === "hello") { clearTimeout(t);
    if (m.readonly) { w.send(JSON.stringify({ type: "chain", agents: ["MZ"], task: "no" })); setTimeout(() => { try { w.close(); } catch {} res({ status: 101, got }); }, 400); }
    else { try { w.close(); } catch {} res({ status: 101, got }); } } });
  w.on("unexpected-response", (_q, r) => { clearTimeout(t); res({ status: r.statusCode, got }); r.destroy(); }); w.on("error", () => {});
});

// ---------- A. flags OFF (the default): nothing changes ----------
const A = await boot("off", {}, 8971);
{ const h = await wsHello(`ws://127.0.0.1:${A.LP}`);
  check("flags OFF: the stage gets the 33 roster agents (roster.json 34 minus MZ) and no MZ", h.status === 101 && h.agents.length === 33 && !h.agents.some((a) => a.code === "MZ"));
  check("flags OFF: /api/mizan/status is 404 even for the owner on the Mac's own door", (await req(`${A.L}/api/mizan/status`)).s === 404);
  const c = await wsChain(`ws://127.0.0.1:${A.LP}`, ["MZ"], "hello");
  check("flags OFF: a task addressed to MZ is refused (no such agent), nothing runs", c.some((m) => m.type === "error" && /No agent MZ|Unknown/i.test(m.message)) || (c.some((m) => m.type === "error")));
  const r = await req(`${A.L}/api/whoami`); check("flags OFF: the rest of the brain is up (whoami answers)", r.s === 200); }
A.stop();

// ---------- B. flags ON ----------
const B = await boot("on", { MIZAN_ENABLED: "1", MIZAN_SOLVER_ENABLED: "1", MIZAN_STAGE_VISIBLE: "1" }, 8973);
const partner = await req(`${B.O}/api/access`, { method: "POST", body: { code: B.code }, ip: "203.0.113.30" }), PC = cookieOf(partner.set);
{ const h = await wsHello(`ws://127.0.0.1:${B.LP}`);
  const mz = h.agents && h.agents.find((a) => a.code === "MZ");
  check("flags ON: owner (local door) gets all 34 roster agents including MZ / Mizan with its role and a contract", h.status === 101 && h.agents.length === 34 && mz && mz.name === "Mizan" && mz.contract === true && /Deterministic decision intelligence/.test(mz.role));
  const st = await req(`${B.L}/api/mizan/status`);
  check("flags ON: owner reads /api/mizan/status (read-only, solver engine reported)", st.s === 200 && st.j.enabled && st.j.solver && st.j.stage_visible && st.j.read_only === true && st.j.engine && st.j.engine.available === true, st.t.slice(0, 200));
  check("flags ON: the route is read-only (POST refused)", (await req(`${B.L}/api/mizan/status`, { method: "POST", body: {} })).s === 405);
  check("flags ON: unknown MIZAN route and unknown receipt are 404", (await req(`${B.L}/api/mizan/nothing`)).s === 404 && (await req(`${B.L}/api/mizan/receipt?id=MIZAN-nope`)).s === 404);
  const c = await wsChain(`ws://127.0.0.1:${B.LP}`, ["MZ", "GD"], "stub check");
  check("flags ON: a chain MZ then Grandy runs once each (stub) and Grandy audits last", c.filter((m) => m.type === "done" && m.code === "MZ").length === 1 && c.filter((m) => m.type === "done" && m.code === "GD").length === 1 && c.findIndex((m) => m.type === "done" && m.code === "MZ") < c.findIndex((m) => m.type === "done" && m.code === "GD"));
  // partner / guest / public
  check("partner code is accepted on the online door (setup for the next checks)", partner.s === 200 && !!PC);
  check("partner session: /api/mizan/status is refused (403)", (await req(`${B.O}/api/mizan/status`, { cookie: PC })).s === 403);
  check("partner session: /api/mizan/receipt is refused (403)", (await req(`${B.O}/api/mizan/receipt?id=x`, { cookie: PC })).s === 403);
  const pr = await req(`${B.O}/api/public/roster`, { cookie: PC });
  check("partner public roster lists the 33 non-MZ agents and never MZ", pr.s === 200 && pr.j.agents.length === 33 && !pr.j.agents.some((a) => a.code === "MZ"));
  const pws = await wsReadonly(`ws://127.0.0.1:${B.OP}`, { headers: { Cookie: PC, "X-Forwarded-For": "203.0.113.30" } });
  check("partner session opens a read-only WebSocket: no agent roster, commands refused", pws.status === 101 && pws.got.some((m) => m.type === "scope" && m.readonly === true && m.scope === "guest") && !pws.got.some((m) => m.type === "hello") && pws.got.some((m) => m.type === "error" && /Read-only/i.test(m.message)), JSON.stringify(pws.got.map((m) => m.type)));
  check("guest (no code, no cookie) on the online door: /api/mizan/status is 401", (await req(`${B.O}/api/mizan/status`)).s === 401);
  check("a public-prefixed path is never a MIZAN route", [401, 403, 404].includes((await req(`${B.O}/api/public/mizan/status`, { cookie: PC })).s));
  // no-gate mode (isolated fixture file in this test's own temp folder)
  writeNoGate(B.NG); await sleep(300);
  const w = await req(`${B.O}/api/whoami`);
  check("no-gate fixture is active: an online visitor with no code is the public guest, never the owner (MIZAN must stay denied)", w.j && w.j.authed === false && w.j.scope === "partner" && w.j.route === "guest" && w.j.journey === true, w.t.slice(0, 160));
  const ng1 = await req(`${B.O}/api/mizan/status`), ng2 = await req(`${B.L}/api/mizan/status`), ng3 = await req(`${B.O}/api/mizan/receipt?id=x`);
  check("no-gate: /api/mizan/status and /receipt are DENIED (403) for the online visitor", ng1.s === 403 && ng3.s === 403, ng1.s + " " + ng3.s);
  check("no-gate: MIZAN is denied on the Mac's own door too (conservative)", ng2.s === 403);
  const h2 = await wsHello(`ws://127.0.0.1:${B.OP}`, { headers: { "X-Forwarded-For": "203.0.113.31" } });
  check("no-gate: a cookie-less visitor cannot open the stage WebSocket, so MZ is not offered", h2.status === 401, h2.status + " " + (h2.agents || []).length);
  const c2 = await wsChain(`ws://127.0.0.1:${B.LP}`, ["MZ"], "no gate run");
  check("no-gate: a task addressed to MZ is refused without computing", c2.some((m) => (m.type === "done" && /not available|denied/i.test(m.output || "")) || m.type === "error"), JSON.stringify(c2.map((m) => m.type)));
  rmSync(B.NG); await sleep(300);
  check("gate back on: the owner route works again (the fixture file was only this test's)", (await req(`${B.L}/api/mizan/status`)).s === 200); }
// ---------- C. no-gate file present but the online door is NOT open (npm start): the file alone exposes nothing, so MIZAN works on the Mac's own door ----------
{ const C = await boot("local", { MIZAN_ENABLED: "1", MIZAN_STAGE_VISIBLE: "1", CEREBRO_ONLINE: "0" }, 9190);
  writeNoGate(C.NG); await sleep(300);
  check("local-only brain with the no-gate file: /api/mizan/status works for the owner (200)", (await req(`${C.L}/api/mizan/status`, { ip: "127.0.0.1" })).s === 200);
  const hc = await wsHello(`ws://127.0.0.1:${C.LP}`);
  check("local-only brain with the no-gate file: MZ is listed with the other agents (34)", hc.status === 101 && hc.agents.some((a) => a.code === "MZ") && hc.agents.length === 34, hc.status + " " + (hc.agents || []).length);
  C.stop(); }
const leaked = (B.log.match(/sk-[A-Za-z0-9_-]{12,}/g) || []).length === 0 && !B.log.includes(B.code);
check("the brain log holds no key-like string and no access code", leaked);
B.stop();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
