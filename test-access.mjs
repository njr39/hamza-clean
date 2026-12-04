// Access codes on the online door: partner codes open the public journey only, the owner code needs a device the long key verified.
// 4 Dec 2026: public roster is 33 agents (roster.json 34 minus MZ). No-gate follows the 2 Dec run 3 rule (ISO expiry, guest view only). Partner WebSocket is read-only. /hamza/* is keyed, not a partner 403.
// Run: node test-access.mjs   (stub brain on its own ports, throwaway codes made up at run time, temp files only; nothing real is touched)
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, statSync, readdirSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
import { setCode, revokeCode, readCodes, matchCode, untrustDevices, scanPlaintext } from "./access.mjs";

const printed = []; const say = (l) => { printed.push(l); console.log(l); };
let pass = 0, fail = 0; const check = (n, ok) => { say((ok ? "PASS  " : "FAIL  ") + n); ok ? pass++ : fail++; };
const T = mkdtempSync(path.join(os.tmpdir(), "hamza-access-"));
const AF = path.join(T, "codes"), DF = path.join(T, "devices"), GF = path.join(T, "guide"), EX = path.join(T, "examples"), DELIV = path.join(T, "deliv"), KF = path.join(T, "key");
const LP = 8961, OP = 8962, O = `http://127.0.0.1:${OP}`, L = `http://127.0.0.1:${LP}`;
const mk = () => randomBytes(9).toString("base64url");               // a throwaway code, never written anywhere by this test
const KEYA = "ABCDEFGHJKMNPQRSTVWXYZ23456789", KEY = Array.from(randomBytes(20), (x) => KEYA[x % KEYA.length]).join("").match(/.{5}/g).join("-");
const PARTNERS = ["bigbang", "youlyou", "mky", "shark", "digisay"], CODES = { owner: mk() }; for (const r of PARTNERS) CODES[r] = mk();

// ---------- the access file ----------
for (const r of Object.keys(CODES)) check(`a code is added for ${r}`, setCode(r, CODES[r], { file: AF }).ok === true);
const raw = readFileSync(AF, "utf8");
check("the access file holds one line per route: route, scrypt hash, salt", raw.trim().split("\n").length === 6 && raw.trim().split("\n").every((l) => /^[a-z0-9-]+\t[a-f0-9]{64}\t[a-f0-9]{32}$/.test(l)));
check("the access file is readable by its owner only (600)", (statSync(AF).mode & 0o777) === 0o600);
check("no code is in the access file", Object.values(CODES).every((c) => !raw.includes(c)));
check("add refuses a route that already has a code", setCode("mky", mk(), { file: AF }).ok === false);
check("two routes cannot share a code", setCode("another", CODES.shark, { file: AF }).ok === false);
check("a short code is refused", setCode("tiny", "abc", { file: AF }).ok === false);
check("rotate refuses a route with no code", setCode("nobody", mk(), { file: AF, mode: "rotate" }).ok === false);
check("a code finds its own route and no other", (await matchCode(CODES.mky, readCodes(AF)))?.route === "mky" && (await matchCode(mk(), readCodes(AF))) === null);
const cli = (...a) => spawnSync("node", ["scripts/access-codes.mjs", ...a], { env: { ...process.env, HAMZA_ACCESS_FILE: AF, HAMZA_DEVICES_FILE: DF }, encoding: "utf8", input: "" });
const listed = cli("list");
check("list shows the routes and never a code", PARTNERS.every((r) => listed.stdout.includes(r)) && listed.stdout.includes("owner") && Object.values(CODES).every((c) => !listed.stdout.includes(c)) && !/[a-f0-9]{64}/.test(listed.stdout));
const asArg = cli("add", "newroute", "typed-on-the-line");
check("a code given as an argument is refused and nothing is saved", asArg.status !== 0 && /never given on the command line/.test(asArg.stderr) && !readCodes(AF).some((e) => e.route === "newroute"));
const piped = cli("add", "newroute");
check("a code from a pipe is refused: hidden prompt only", piped.status !== 0 && /hidden prompt only/.test(piped.stderr) && !readCodes(AF).some((e) => e.route === "newroute"));

// ---------- the brain, online, stub ----------
for (const [n, name] of [[1, "Concepts"], [2, "PPM"], [3, "Shots"], [4, "Film"]]) mkdirSync(path.join(EX, `${n} ${name}`), { recursive: true });
writeFileSync(path.join(EX, "1 Concepts", "Concept A.png"), Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
writeFileSync(path.join(EX, "1 Concepts", ".hidden.png"), "x"); writeFileSync(path.join(EX, "1 Concepts", "notes.txt"), "not an example");
writeFileSync(path.join(T, "outside.png"), "x");
const brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", CEREBRO_ONLINE: "1", PORT: String(LP), CEREBRO_ONLINE_PORT: String(OP), CEREBRO_KEY: KEY, CEREBRO_KEY_FILE: KF,
  CEREBRO_DELIVERABLES: DELIV, HAMZA_ACCESS_FILE: AF, HAMZA_DEVICES_FILE: DF, HAMZA_GUIDE_FILE: GF, HAMZA_OPEN_FILE: path.join(T, "open-door"), HAMZA_NOGATE_FILE: path.join(T, "no-gate"), HAMZA_EXAMPLES_DIR: EX, CEREBRO_HAMZA_KEY: "k", CEREBRO_HAMZA_KEY_FILE: path.join(T, "nk"),
  CEREBRO_VOICE_KEY_FILE: path.join(T, "nv"), HAMZA_GCAL_FILE: path.join(T, "ng"), HAMZA_WHATSAPP_OWNER_FILE: path.join(T, "no"), CEREBRO_WORK: path.join(T, "ws"), CEREBRO_WORLD_FILE: path.join(T, "world.json") } });
let log = ""; brain.stdout.on("data", (b) => (log += b)); brain.stderr.on("data", (b) => (log += b));
for (let i = 0; i < 80 && !/ONLINE DOOR IS OPEN/.test(log); i++) await new Promise((r) => setTimeout(r, 250));
const req = async (u, { method = "GET", ip = "203.0.113.1", cookie, body, headers = {} } = {}) => {
  try { const r = await fetch(u, { method, headers: { "X-Forwarded-For": ip, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { s: r.status, t, j, set: r.headers.getSetCookie() }; } catch (e) { return { s: 0, t: String(e), j: null, set: [] }; } };
const enter = (code, o = {}) => req(`${O}/api/access`, { method: "POST", body: { code }, ...o });
const wsStatus = (url, opts) => new Promise((r) => { const w = new WebSocket(url, opts); w.on("open", () => { w.close(); r(101); }); w.on("unexpected-response", (_q, res) => { r(res.statusCode); res.destroy(); }); w.on("error", () => r(0)); });
const cookieOf = (set, name) => { const c = set.find((x) => x.startsWith(name + "=")); return c ? c.split(";")[0] : null; };
const writeNoGate = (f) => writeFileSync(f, new Date(Date.now() + 60 * 60 * 1000).toISOString() + "\n");
const wsReadonly = (url, opts) => new Promise((res) => {
  const w = new WebSocket(url, opts), got = []; const t = setTimeout(() => { try { w.close(); } catch {} res({ status: 0, got }); }, 4000);
  w.on("message", (d) => { const m = JSON.parse(d); got.push(m); if (m.type === "scope" || m.type === "hello") { clearTimeout(t);
    if (m.readonly) { w.send(JSON.stringify({ type: "brief", task: "x" })); setTimeout(() => { try { w.close(); } catch {} res({ status: 101, got }); }, 400); }
    else { try { w.close(); } catch {} res({ status: 101, got }); } } });
  w.on("unexpected-response", (_q, r) => { clearTimeout(t); res({ status: r.statusCode, got }); r.destroy(); });
  w.on("error", () => r(0)); w.on("open", () => {});
});

check("the brain started with the online door", /ONLINE DOOR IS OPEN/.test(log));
check("access codes do not exist on the Mac's own door or in share mode", (await req(`${L}/api/access`, { method: "POST", body: { code: CODES.mky } })).s === 404);
check("the public journey is closed without a code", (await req(`${O}/api/public/roster`)).s === 401 && (await req(`${O}/api/public/plan`, { method: "POST", body: { want: "x" } })).s === 401);
const w0 = (await req(`${O}/api/whoami`)).j;
check("whoami says the journey is available and nobody is signed in", w0.journey === true && w0.authed === false && w0.scope === null);

// ---------- partner codes ----------
const SESS = {};
for (const r of PARTNERS) { const a = await enter(CODES[r], { ip: "203.0.113.20" }); SESS[r] = cookieOf(a.set, "hamza_partner");
  const rt = SESS[r] ? (await req(`${O}/api/public/route`, { cookie: SESS[r] })).j : null;
  check(`the ${r} code opens the ${r} route only`, a.s === 200 && a.j.scope === "partner" && a.j.route === r && rt && rt.route === r && typeof rt.welcome === "string" && rt.welcome.length > 0); }
const first = await enter(CODES.bigbang, { ip: "203.0.113.21" }), pc = first.set.find((x) => x.startsWith("hamza_partner=")) || "";
check("the partner cookie is HttpOnly, Secure, SameSite=Strict and lasts 12 hours", /HttpOnly/.test(pc) && /Secure/.test(pc) && /SameSite=Strict/.test(pc) && /Max-Age=43200/.test(pc) && !/SameSite=None/.test(pc));
check("the partner session is in the cookie only: no token in the answer", !/token/.test(first.t) && !/[a-f0-9]{48}/.test(first.t));
const P = SESS.bigbang, PT = P.split("=")[1];
const who = (await req(`${O}/api/whoami`, { cookie: P })).j;
check("whoami for a partner says partner and its route, and that it is not signed in as owner", who.scope === "partner" && who.route === "bigbang" && who.authed === false && !("version" in who) && !("gcal" in who));

// the public journey
const ros = (await req(`${O}/api/public/roster`, { cookie: P })).j;
check("public roster: 33 agents (roster.json 34 minus MZ) with code, name, aka, role and one delivery line, nothing else", ros.agents.length === 33 && !ros.agents.some((a) => a.code === "MZ") && ros.agents.every((a) => Object.keys(a).sort().join(",") === "aka,code,delivers,name,role" && /^[A-Z]{2}$/.test(a.code) && a.name && a.role && a.delivers && !/\n/.test(a.delivers) && Array.isArray(a.aka)));
const exs = (await req(`${O}/api/public/examples`, { cookie: P })).j;
check("public examples: the four steps in order, only real example files", exs.steps.map((s) => s.n + " " + s.name).join("|") === "1 Concepts|2 PPM|3 Shots|4 Film" && exs.steps[0].files.length === 1 && exs.steps[0].files[0].name === "Concept A" && exs.steps[0].files[0].kind === "image");
check("public examples are labelled as example work", exs.label === "Example work. Not a real client." && ros.label === exs.label);
check("an example file opens", (await req(O + exs.steps[0].files[0].url, { cookie: P })).s === 200);
check("example files cannot be written or reached outside the folder", [403, 405].includes((await req(O + exs.steps[0].files[0].url, { cookie: P, method: "POST" })).s) && [403, 404].includes((await req(`${O}/api/public/examples/1/..%2F..%2Foutside.png`, { cookie: P })).s) &&
  (await req(`${O}/api/public/examples/1/.hidden.png`, { cookie: P })).s === 404 && (await req(`${O}/api/public/examples/1/notes.txt`, { cookie: P })).s === 404 && (await req(`${O}/api/public/examples/9/Concept%20A.png`, { cookie: P })).s === 404);
const snap = () => JSON.stringify([existsSync(DELIV) ? readdirSync(DELIV, { recursive: true }).filter((f) => !String(f).endsWith("access.log")).sort() : [], existsSync("receipts") ? readdirSync("receipts").length : 0, existsSync(path.join(T, "ws")) ? readdirSync(path.join(T, "ws")).length : 0]);
const before = snap(), evBefore = (log.match(/"type":"(start|done|receipt|hold)"/g) || []).length;
const plan = (await req(`${O}/api/public/plan`, { cookie: P, method: "POST", body: { want: "a campaign for our new advertising brief" } })).j;
check("public plan: a draft workflow from the project models, with its stages and gates", plan.status === "draft" && plan.model.id === "01" && plan.stages.length === 6 && plan.stages.every((s) => s.title && s.gate) && /Proposed/.test(plan.label) && plan.models.length === 20);
const plan2 = (await req(`${O}/api/public/plan`, { cookie: P, method: "POST", body: { want: "zzzz qqqq" } })).j;
const plan3 = (await req(`${O}/api/public/plan`, { cookie: P, method: "POST", body: { model: "05" } })).j;
check("public plan: nothing close offers the 20 models, and one can be picked", plan2.status === "no_match" && plan2.models.length === 20 && plan3.status === "draft" && plan3.model.id === "05");
await new Promise((r) => setTimeout(r, 400));
check("public plan ran no agent, called no tool and wrote nothing", snap() === before && (log.match(/"type":"(start|done|receipt|hold)"/g) || []).length === evBefore);
check("with no guide agent file, partners get no voice", (await req(`${O}/api/public/route`, { cookie: P })).j.voice === null);
writeFileSync(GF, "agent_7201m53ed3kred6ba17rvzmyv9q4\n");
check("the owner agent is never handed to a partner, even if it is put in the guide file", (await req(`${O}/api/public/route`, { cookie: P })).j.voice === null);
writeFileSync(GF, "agent_0000testguide0000000000\n");
check("a separate guide agent is handed to partners", (await req(`${O}/api/public/route`, { cookie: P })).j.voice === "agent_0000testguide0000000000");

// ---------- everything else is 403 for a partner ----------
// 28 Nov 2026 (39): portfolio media (/media/, /api/mcache/) is public read-only for the stage panels, so it is no longer in this list
const CLOSED = ["/api/overview", "/api/world", "/api/voice", "/api/scoutimg", "/api/reg/snapshot", "/api/reg/project?id=x", "/api/reg/board", "/api/reg/calendar", "/api/reg/brief", "/api/reg/insights",
  "/api/reg/crew?code=KR", "/api/reg/waiting", "/api/reg/review", "/api/reg/checkpoint?chain=x", "/api/reg/envcp?env=unmade", "/deck/a/HAMZA-x.pdf", "/dfile/x/y.pdf", "/wfile/y.txt",
  "/receipts/x.json", "/deliverables/_ledger/calls.json", "/knowledge/hamza/HAMZA_Master_Instructions_v0.1.md", "/kb/x.txt", "/drive-library.json", "/roster.json", "/brain.mjs",
  "/vendor/env/unmade.workflow.json", "/api/public/unknown/../../overview", "/api/anything-else"];
const closed = await Promise.all(CLOSED.map((u) => req(O + u, { cookie: P })));
const open403 = CLOSED.filter((u, i) => closed[i].s !== 403);
check(`a partner session gets 403 on every non-public endpoint (${CLOSED.length} checked)` + (open403.length ? ": NOT 403 -> " + open403.join(", ") : ""), open403.length === 0);
const hz = await Promise.all(["/hamza/give_task", "/hamza/inbox"].map((u) => req(O + u, { cookie: P })));
check("a partner session cannot call Hamza's tools: missing X-Hamza-Key is 401, the tool does not run", hz.every((r) => r.s === 401) && hz.every((r) => r.j && /Not allowed/i.test(r.j.error || r.t)));
const posts = await Promise.all(["/hamza/give_task", "/api/overview", "/api/public/roster", "/api/reg/snapshot"].map((u) => req(O + u, { cookie: P, method: "POST", body: { x: 1 } })));
check("a partner session cannot POST anywhere but the plan and the code screen", posts[0].s === 401 && posts.slice(1).every((r) => r.s === 403));
const pws = await wsReadonly(`ws://127.0.0.1:${OP}`, { origin: O, headers: { Cookie: P } });
check("a partner session opens a read-only WebSocket: no roster, commands refused", pws.status === 101 && pws.got.some((m) => m.type === "scope" && m.readonly === true) && !pws.got.some((m) => m.type === "hello") && pws.got.some((m) => m.type === "error" && /Read-only/i.test(m.message)));
check("a partner token does not work as an owner token (cookie, header or link)", (await req(`${O}/api/overview`, { cookie: `cerebro=${PT}` })).s === 401 && (await req(`${O}/api/overview`, { headers: { Authorization: `Bearer ${PT}` } })).s === 401 &&
  (await req(`${O}/api/overview?t=${PT}`)).s === 401 && (await wsStatus(`ws://127.0.0.1:${OP}/?t=${PT}`, { origin: O })) === 401);
check("a partner session does not work on the Mac's own door or from another site", (await req(`${O}/api/public/roster`, { cookie: P, headers: { Origin: "https://evil.example" } })).s === 403);
check("without any session the WebSocket is refused with 401", (await wsStatus(`ws://127.0.0.1:${OP}`, { origin: O })) === 401);
check("the page itself still loads for a partner", (await req(`${O}/`, { cookie: P })).s === 200 && (await req(`${O}/dist/stage.js`, { cookie: P })).s === 200);

// ---------- revoke and rotate stop sessions at once ----------
revokeCode("digisay", AF);
check("a revoked route: the code stops working and its session is closed", (await enter(CODES.digisay, { ip: "203.0.113.22" })).s === 401 && (await req(`${O}/api/public/roster`, { cookie: SESS.digisay })).s === 401);
const newShark = mk(); setCode("shark", newShark, { file: AF, mode: "rotate" });
check("a rotated route: the old code and old session stop, the new code works", (await enter(CODES.shark, { ip: "203.0.113.23" })).s === 401 && (await req(`${O}/api/public/roster`, { cookie: SESS.shark })).s === 401 && (await enter(newShark, { ip: "203.0.113.23" })).j?.route === "shark");
CODES.shark2 = newShark;
const left = await req(`${O}/api/access/leave`, { cookie: SESS.mky, method: "POST" });
check("leaving ends the partner session", left.s === 200 && (await req(`${O}/api/public/roster`, { cookie: SESS.mky })).s === 401);

// ---------- the owner code ----------
const o1 = await enter(CODES.owner, { ip: "203.0.113.30" });
check("the owner code on an unverified device is refused", o1.s === 403 && o1.j.message === "Owner access needs this device verified first" && !o1.set.some((c) => c.startsWith("cerebro=")));
check("a made-up device cookie does not help", (await enter(CODES.owner, { ip: "203.0.113.30", cookie: "hamza_dev=" + "a".repeat(64) })).s === 403);
const k = await req(`${O}/auth?code=${KEY}`, { ip: "203.0.113.31" }), dev = cookieOf(k.set, "hamza_dev"), devFull = k.set.find((c) => c.startsWith("hamza_dev=")) || "";
check("the long Hamza key still works, and marks the device as verified for 30 days", k.s === 200 && !!cookieOf(k.set, "cerebro") && !!dev && /HttpOnly/.test(devFull) && /Secure/.test(devFull) && /Max-Age=2592000/.test(devFull));
check("the device list holds a hash, not the device token", existsSync(DF) && (statSync(DF).mode & 0o777) === 0o600 && !readFileSync(DF, "utf8").includes(dev.split("=")[1]));
check("the long key session opens the stage as before", (await req(`${O}/api/overview`, { cookie: cookieOf(k.set, "cerebro") })).s === 200);
const o2 = await enter(CODES.owner, { ip: "203.0.113.32", cookie: dev }), oc = cookieOf(o2.set, "cerebro");
check("the owner code on a verified device is accepted with full owner access", o2.s === 200 && o2.j.scope === "owner" && !!oc && (await req(`${O}/api/overview`, { cookie: oc })).s === 200 && (await wsStatus(`ws://127.0.0.1:${OP}`, { origin: O, headers: { Cookie: oc } })) === 101);
check("an owner login ends a partner session on the same device", o2.set.some((c) => /^hamza_partner=;/.test(c) && /Max-Age=0/.test(c)));
check("a partner code never gives owner access, even on a verified device", (await enter(CODES.bigbang, { ip: "203.0.113.33", cookie: dev })).j?.scope === "partner");
check("a device with both sessions is treated as a partner (the stricter one)", (await req(`${O}/api/overview`, { cookie: `${oc}; ${P}` })).s === 403);
untrustDevices(DF);
check("untrust-devices: the owner code is refused again on that device", (await enter(CODES.owner, { ip: "203.0.113.34", cookie: dev })).s === 403);

// ---------- wrong codes and the lock ----------
check("a wrong code is refused", await (async () => { const r = await enter(mk(), { ip: "198.51.100.5" }); return r.s === 401 && r.j.message === "That code didn't work. Ask Tarek for your code." && !r.set.length; })());
check("an empty or oversized code is refused", (await enter("", { ip: "198.51.100.6" })).s === 401 && (await req(`${O}/api/access`, { method: "POST", ip: "198.51.100.6", body: { code: "x".repeat(9000) } })).s === 401);
const tries = []; for (let i = 0; i < 5; i++) tries.push((await enter(mk(), { ip: "198.51.100.50" })).s);
const sixth = await enter(mk(), { ip: "198.51.100.50" });
check("five wrong tries are refused, the sixth is locked", tries.every((s) => s === 401) && sixth.s === 429 && sixth.j.message === "Too many tries. Try again in 15 minutes.");
check("while locked even the right code is refused", (await enter(CODES.bigbang, { ip: "198.51.100.50" })).s === 429);
check("the lock is per address: another visitor still gets in", (await enter(CODES.bigbang, { ip: "198.51.100.51" })).s === 200);
const mixed = []; for (let i = 0; i < 4; i++) mixed.push((await enter(mk(), { ip: "198.51.100.60" })).s); mixed.push((await enter(CODES.youlyou, { ip: "198.51.100.60" })).s); mixed.push((await enter(mk(), { ip: "198.51.100.60" })).s); mixed.push((await enter(mk(), { ip: "198.51.100.60" })).s);
check("a right code does not reset the wrong-try count", mixed.join(",") === "401,401,401,401,200,401,429");
const alog = readFileSync(path.join(DELIV, "_ledger", "access.log"), "utf8");
check("every try is logged with time, address and result", /^\d{4}-\d\d-\d\dT[\d:.]+Z\tonline:198\.51\.100\.50\twrong$/m.test(alog) && /\tonline:198\.51\.100\.50\tlocked$/m.test(alog) && /\tok partner:bigbang$/m.test(alog) && /\tok owner$/m.test(alog) && /device not verified$/m.test(alog));

// ---------- no code in plaintext anywhere ----------
// ---------- the open door (v1.29): visitors need no code, the owner's stage stays shut ----------
writeFileSync(path.join(T, "open-door"), "open\n");
const gw = await req(`${O}/api/whoami`), gr = await req(`${O}/api/public/roster`), gp = await req(`${O}/api/public/plan`, { method: "POST", body: { want: "a newspaper" } });
check("open door: a visitor with no code gets the public journey as a guest", gw.j && gw.j.scope === "partner" && gw.j.route === "guest" && gw.j.authed === false && gr.s === 200 && gr.j.agents.length === 33 && !gr.j.agents.some((a) => a.code === "MZ") && gp.s === 200);
// /media/ and /api/mcache/ are public read-only while the open door is on (28 Nov 2026): a missing file is 404, not 403. They are not in this list.
const shut = await Promise.all(["/api/overview", "/api/reg/snapshot", "/receipts/x.json", "/roster.json", "/brain.mjs", "/knowledge/hamza/HAMZA_Master_Instructions_v0.1.md", "/drive-library.json"].map((u) => req(O + u)));
const hzGuest = await req(`${O}/hamza/give_task`);
const mediaMissing = await req(`${O}/media/x.mp4`);
check("open door: a guest is refused everything that is not the public journey", shut.every((r) => r.s === 403) && hzGuest.s === 401 && mediaMissing.s === 404);
check("open door: a guest cannot open the stage's live connection", (await wsStatus(`ws://127.0.0.1:${OP}`, { headers: { Origin: O } })) === 401);
rmSync(path.join(T, "open-door"));
check("door closed again: the public journey needs a code", (await req(`${O}/api/public/roster`)).s === 401);
// ---------- no gate (v1.30): the online door opens straight on the HQ stage ----------
writeNoGate(path.join(T, "no-gate"));
const ng = await req(`${O}/api/whoami`);
check("no gate: a visitor with nothing is the public guest, never the owner", ng.j && ng.j.authed === false && ng.j.journey === true && ng.j.scope === "partner" && ng.j.route === "guest");
check("no gate: the stage's live connection stays shut without a key", (await wsStatus(`ws://127.0.0.1:${OP}`, { headers: { Origin: O } })) === 401);
check("no gate: another site still cannot drive the brain", (await wsStatus(`ws://127.0.0.1:${OP}`, { headers: { Origin: "https://evil.example" } })) !== 101);
const badNg = path.join(T, "no-gate");
writeFileSync(badNg, "1\n");
const ngBad = await req(`${O}/api/whoami`);
check("no gate: a marker with no ISO expiry is ignored", ngBad.j && ngBad.j.authed === false && ngBad.j.scope === null);
writeNoGate(badNg);
rmSync(path.join(T, "no-gate"));
const ng2 = await req(`${O}/api/whoami`);
check("gate back on: the key is asked for again", ng2.j && ng2.j.authed === false && ng2.j.journey === true && (await wsStatus(`ws://127.0.0.1:${OP}`, { headers: { Origin: O } })) === 401);
brain.kill(); await new Promise((r) => setTimeout(r, 400));
const ALL = Object.values(CODES);
check("no code in the brain's log or the access log", ALL.every((c) => !log.includes(c) && !alog.includes(c)));
const here = scanPlaintext(process.cwd(), ALL), tmp = scanPlaintext(T, ALL);
check(`no code in plaintext in this folder, dist included (${here.files} files searched, node_modules excluded)` + (here.hits.length ? ": " + here.hits.join(", ") : ""), here.hits.length === 0 && here.files > 100);
check("no code in plaintext in the test's own files (access file, devices, ledger)", tmp.hits.length === 0 && tmp.files > 0);
check("no code in this test's output", ALL.every((c) => !printed.join("\n").includes(c)));
rmSync(T, { recursive: true, force: true });
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
