// v1.6 tests: client deck (PDF/HTML), email on approve, phone-first stage, centred logo, Camera mode, GIF screens.
// Uses temp folders and a test mail transport: nothing real is emailed and the real .cerebro-mail is never read.
import { spawn } from "node:child_process";
import { readFileSync, existsSync, mkdtempSync, readdirSync } from "node:fs";
import WebSocket from "ws";
import os from "node:os";
import path from "node:path";
import { normalizeDeck, fallbackDeck, renderDeckHTML, parseDeckJson } from "./deck.mjs";
import { recipientsFromBrief, cleanRecipients, composeEmail } from "./mail.mjs";

const results = []; const check = (n, ok) => { results.push(!!ok); console.log(`${ok ? "PASS" : "FAIL"}  ${n}`); };
const TMP = mkdtempSync(path.join(os.tmpdir(), "cerebro-v16-"));
const DELIV = path.join(TMP, "deliverables");

// ---- deck, pure
const raw = { title: "Pitch", subtitle: "s", client: { name: "Shark Tank Egypt", kind: "investor" }, slides: [
  { type: "stats", headline: "h", items: [{ value: "19", label: "agents" }, { value: "3x", label: "faster" }] },
  { type: "bars", headline: "h", items: [{ label: "A", value: 14 }, { label: "B", value: "not a number" }, { label: "C", value: 2 }] },
  { type: "flow", headline: "h", steps: ["one", "two", "three"] }, { type: "donut", headline: "h", value: 140 }, { type: "nonsense" }] };
const d = normalizeDeck(raw, "x");
check("deck keeps only valid visual slides and drops bad values", d.slides.map((s) => s.type).join() === "stats,bars,flow,close" && d.slides[1].items.length === 2);
check("deck always ends on a next-move page", d.slides[d.slides.length - 1].type === "close");
const fb = fallbackDeck("Plan the home screen, send it to my email", [{ sender: "Fikra", output: "A calm home. More." }, { sender: "Maktob", output: "Copy done." }]);
check("offline deck never invents numbers (no stats, bars or donut)", !fb.slides.some((s) => ["stats", "bars", "donut"].includes(s.type)));
check("offline deck title drops the email instruction", !/send|email/i.test(fb.title));
const html = renderDeckHTML(d, { ref: "Nº 123456", date: "2026-11-14" });
check("deck pages are 9:16 (1080 x 1920)", /@page\{size:1080px 1920px/.test(html) && /\.page\{width:1080px;height:1920px/.test(html));
check("client deck: client name big in the header, NOJARA + HAMZA in the footer", /<div class="client">Shark Tank Egypt<\/div>/.test(html) && /<footer[^>]*><div class="fb"><img class="logo"[^>]*><span class="cer s">HAMZA<\/span>/.test(html));
const own = renderDeckHTML(normalizeDeck({ title: "Internal", slides: [] }), { ref: "x", date: "y" });
check("own deck: NOJARA logo left, HAMZA right in the header", /<header><img class="logo"[^>]*><div class="cer">HAMZA<\/div><\/header>/.test(own));
check("deck uses the Nojara palette only (no purple, no orange)", !/#(8b5cf6|7c3aed|a855f7|ff6b00|ff9a00)/i.test(html) && /#223C73/.test(html) && /#927352/.test(html));
check("deck escapes text from agents", /&lt;script&gt;/.test(renderDeckHTML(normalizeDeck({ title: "<script>x</script>" }), { ref: "", date: "" })));
check("model JSON is read even with a sentence around it", parseDeckJson('Here you go: {"title":"A"} thanks').title === "A" && parseDeckJson("no json") === null);

// ---- mail, pure
check("'send it to my email' adds me@nojara.com", recipientsFromBrief("Plan the launch and send it to my email").includes("me@nojara.com"));
check("written addresses in the brief are picked up", recipientsFromBrief("Pitch for Ali, email ali@example.com and Sara@Example.org").join() === "ali@example.com,sara@example.org");
check("a brief with no email asks for none", recipientsFromBrief("Write the shot list").length === 0);
check("bad addresses are refused before anything is sent", !cleanRecipients("ali@example.com, not-an-email").ok && cleanRecipients("a@b.co; c@d.io").to.length === 2);
check("more than ten recipients refused", !cleanRecipients(Array.from({ length: 11 }, (_, i) => `a${i}@b.co`)).ok);
const em = composeEmail({ deck: d, pages: 5, hasPdf: true });
check("email subject starts with the Hamza tag and names the client", em.subject === "HAMZA · Pitch · for Shark Tank Egypt");
check("email body is short and clean, signed by Hamza, no raw agent text", /Sent by Hamza · NOJARA/.test(em.text) && /SENT BY HAMZA · NOJARA/.test(em.html) && em.text.split("\n").length < 12);

// ---- stage and embed, static
const st = readFileSync("stage.html", "utf8");
check("NOJARA logo is centred at the top with HAMZA under it", /<div id="brand"><img src="assets\/nojara-logo-white.png"[^>]*><span>HAMZA<\/span><\/div>/.test(st) && /#brand\{position:fixed;top:12px;left:50%;transform:translateX\(-50%\)/.test(st));
check("the logo is never hidden by quiet mode or the tour", !/body\.(quiet|touring)[^{]*#brand/.test(st));
check("Hands is now Camera mode, and it is allowed inside the website frame", /Camera mode: off/.test(st) && !/does not run inside the website frame/.test(st));
check("the Wix embed gives the frame the camera", /allow="camera; microphone; (fullscreen; autoplay|autoplay; fullscreen)/.test(readFileSync("wix-embed.html", "utf8")));
check("phone opens on a wide shot that fits the whole sphere", /function baseRadius\(\)\{var a=innerWidth\/innerHeight,tv=Math\.tan/.test(st) && /baseRadius\(\)\*1\.9/.test(st));
check("phone names scale with distance so they stay readable, never huge", /PHONE_W&&n\.label/.test(st));
check("GIFs play on the 3D screens", /\.gif\$\/i\.test/.test(st) && /function tickGifs/.test(st) && /tickGifs\(dt\)/.test(st));
check("hold screen has the deck links and the email field", /id="deckrow"/.test(st) && /id="mailto"/.test(st) && /mailTo:\$\("mailrow"\)/.test(st));

// ---- end to end through the brain (stub agents, test mail transport)
const LP = 8791, OP = 8792, KEY = "ABCDE-FGHJK-MNPQR-STVWX";
const PF = path.join(TMP, "pf");
const b = await new Promise((res) => {
  const p = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", CEREBRO_ONLINE: "1", PORT: String(LP), CEREBRO_ONLINE_PORT: String(OP), CEREBRO_KEY: KEY,
    CEREBRO_KEY_FILE: path.join(TMP, "key"), CEREBRO_DELIVERABLES: DELIV, CEREBRO_MAIL_TEST: "1", CEREBRO_MAIL_FILE: path.join(TMP, "mail"), CEREBRO_PORTFOLIO: PF } });
  let out = ""; p.stdout.on("data", (x) => { out += x; if (out.includes("ONLINE DOOR IS OPEN")) res(p); }); p.stderr.on("data", (x) => { out += x; });
});
const seen = []; const ws = new WebSocket(`ws://127.0.0.1:${LP}`, { origin: `http://127.0.0.1:${LP}` });
await new Promise((r) => ws.on("open", r)); ws.on("message", (m) => seen.push(JSON.parse(m)));
const until = async (f, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const x = seen.find(f); if (x) return x; await new Promise((r) => setTimeout(r, 100)); } return null; };
ws.send(JSON.stringify({ type: "chain", agents: ["FK", "KT"], task: "Pitch for Ali, send it to my email and ali@example.com" }));
const hold = await until((e) => e.type === "hold");
check("hold comes at once, with the deck still being designed", hold && hold.deckPending === true);
check("hold suggests the recipients from the brief", hold && hold.mailTo.join() === "me@nojara.com,ali@example.com");
const ready = await until((e) => e.type === "deck_ready");
check("the deck is made (HTML always, PDF when Chrome is on the machine)", ready && ready.deck.html && (ready.deck.pdf || ready.deck.note));
const deckDir = ready && path.join(DELIV, decodeURIComponent(ready.deck.html.split("/")[2]));
check("the deck files sit in the chain's deliverables folder", deckDir && readdirSync(deckDir).some((f) => /^HAMZA-.*\.html$/.test(f)));
const L = `http://127.0.0.1:${LP}`, O = `http://127.0.0.1:${OP}`;
const fetchS = async (u, o) => { try { return (await fetch(u, o)).status; } catch { return 0; } };
check("the deck opens on the Mac", ready && (await fetchS(L + ready.deck.html)) === 200);
check("online, the deck needs the key", ready && (await fetchS(O + ready.deck.html)) === 401);
check("the deck route cannot reach other files", (await fetchS(L + "/deck/..%2F..%2F/brain.mjs")) === 404 && (await fetchS(L + "/deck/x/receipt.json")) === 404);
ws.send(JSON.stringify({ type: "decision", chainId: hold.chainId, decision: "approve", mailTo: "ali@example.com, nope" }));
const bad = await until((e) => e.type === "error" && /Not a valid email/.test(e.message), 5000);
check("approve with a bad address is refused and nothing is approved", bad && !seen.some((e) => e.type === "approved"));
ws.send(JSON.stringify({ type: "decision", chainId: hold.chainId, decision: "approve", mailTo: "me@nojara.com, ali@example.com" }));
const sent = await until((e) => e.type === "mail_sent" || e.type === "mail_failed");
check("after Approve the deck is emailed to exactly those addresses", sent && sent.type === "mail_sent" && sent.to.join() === "me@nojara.com,ali@example.com");
check("the email is recorded in receipts", existsSync(`receipts/EMAIL-${hold.chainId}.json`) && JSON.parse(readFileSync(`receipts/EMAIL-${hold.chainId}.json`, "utf8")).ok === true);
// approve without email sends nothing
seen.length = 0;
ws.send(JSON.stringify({ type: "chain", agents: ["FK", "KT"], task: "Internal note" }));
const h2 = await until((e) => e.type === "hold");
ws.send(JSON.stringify({ type: "decision", chainId: h2.chainId, decision: "approve", mailTo: "" }));
await until((e) => e.type === "approved"); await new Promise((r) => setTimeout(r, 800));
check("approve with no address emails nobody", !seen.some((e) => e.type === "mail_sending" || e.type === "mail_sent"));
ws.close(); b.kill();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
