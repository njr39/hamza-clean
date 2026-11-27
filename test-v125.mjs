// v1.25 checks: approvals on hold survive a restart, MNHD-style open questions, the new UI system (no gold, one dock,
// Hamza's own widget with chat + call, full-bleed media, camera attributes), and the UI guardian gates.
// Run: node test-v125.mjs        (the render gate is separate: node scripts/ui-guard.mjs render)
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync } from "node:fs";
import os from "node:os"; import path from "node:path";
import { makeRegister } from "./register.mjs";
import { paletteCheck, fontCheck, banned, parseColor } from "./scripts/ui-guard.mjs";
let pass = 0, fail = 0; const check = (name, ok) => { console.log((ok ? "PASS  " : "FAIL  ") + name); ok ? pass++ : fail++; };
const TMP = mkdtempSync(path.join(os.tmpdir(), "hamza-v125-"));

// ---------- register: open questions and holds after a restart ----------
{ const root = path.join(TMP, "r"); mkdirSync(path.join(root, "_register"), { recursive: true });
  let R = makeRegister({ root, roster: { agents: [{ code: "BL", name: "Bolbol" }, { code: "KT", name: "Maktob" }] }, send: () => {}, seed: false });
  R.update({ action: "create", name: "Madinat Masr (MNHD)" });
  R.onEvent({ type: "chain_start", chainId: "CH-1", agents: ["BL", "KT"], names: ["Bolbol", "Maktob"], task: "MNHD campaign", project: "Madinat Masr (MNHD)" });
  check("set_need puts a project on Waiting on 39 with the reason", R.update({ action: "set_need", project: "MNHD", need: "Website, logo and price list" }).ok && R.summary("MNHD").status === "Waiting on 39" && /price list/.test(R.summary("MNHD").need));
  check("resolve_need clears it", R.update({ action: "resolve_need", project: "MNHD" }).ok && R.summary("MNHD").status !== "Waiting on 39");
  await new Promise((r) => setTimeout(r, 450));   // the register saves itself 300 ms after a change
  writeFileSync(path.join(root, "_register", "needs-pending.json"), JSON.stringify([{ project: "Madinat Masr", need: "Waiting on the client: the real website link, the logo, the price list" }]));
  R = makeRegister({ root, roster: { agents: [{ code: "BL", name: "Bolbol" }] }, send: () => {}, seed: false });
  const s = R.summary("MNHD");
  check("needs-pending.json is applied once at startup", s.status === "Waiting on 39" && /website/.test(s.need) && !existsSync(path.join(root, "_register", "needs-pending.json")) && readdirSync(path.join(root, "_register")).some((f) => /needs-pending\.applied-/.test(f)));
  check("a hold restored after a restart shows as an approval waiting on its project", R.ensureHold("CH-1", { task: "MNHD campaign", lastReceipt: "R1" }) && R.summary("MNHD").waiting === 1);
  R.onEvent({ type: "approved", chainId: "CH-1", receipt: "R1" });
  check("after a restart, approving still finds the project (no lost chain map)", R.summary("MNHD").waiting === 0);
}

// ---------- the brain: holds.json ----------
{ const DELIV = path.join(TMP, "deliv"); mkdirSync(path.join(DELIV, "_ledger"), { recursive: true });
  writeFileSync(path.join(DELIV, "_ledger", "holds.json"), JSON.stringify([{ id: "CH-777", agents: ["BL", "KT"], task: "Madinat Masr (MNHD) ad campaign", lastReceipt: "BL-1", revision: 0, project: null, deck: null }]));
  const PORT = 8935, KEY = "k-" + Date.now();
  const env = { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_HAMZA_KEY: KEY, CEREBRO_HAMZA_KEY_FILE: path.join(TMP, "nokey"), CEREBRO_VOICE_KEY_FILE: path.join(TMP, "novoice"), HAMZA_GCAL_FILE: path.join(TMP, "nogcal"), HAMZA_WHATSAPP_OWNER_FILE: path.join(TMP, "noowner") };
  const brain = spawn("node", ["brain.mjs"], { env }); let out = ""; brain.stdout.on("data", (b) => (out += b)); brain.stderr.on("data", (b) => (out += b));
  for (let i = 0; i < 40 && !/listening on/.test(out); i++) await new Promise((r) => setTimeout(r, 250));   // wait for the brain, however slow the disk
  try {
    const who = await fetch(`http://127.0.0.1:${PORT}/api/whoami`).then((r) => r.json());
    check("brain reports version 1.25", who.version === "1.25");
    const w = await fetch(`http://127.0.0.1:${PORT}/api/reg/waiting`).then((r) => r.json());
    check("an approval on hold before the restart is waiting again after it", Array.isArray(w.held) && w.held.includes("CH-777") && /restored/.test(out));
    const tool = await fetch(`http://127.0.0.1:${PORT}/hamza/list_waiting`, { method: "POST", headers: { "X-Hamza-Key": KEY, "Content-Type": "application/json" }, body: "{}" }).then((r) => r.json());
    check("Hamza sees it too", JSON.stringify(tool).includes("CH-777"));
    const f = await fetch(`http://127.0.0.1:${PORT}/assets/fonts/Inter-Variable-latin.woff2`);
    check("the brain serves the bundled Inter font as woff2", f.ok && f.headers.get("content-type") === "font/woff2");
  } finally { brain.kill(); }
}

// ---------- the UI ----------
const html = readFileSync("stage.html", "utf8"), js = readFileSync("dist/stage.js", "utf8"), css = readFileSync("dist/stage.css", "utf8");
check("the old bottom bar is gone: no Brief for Karsa, no Send, no Call in the dock", !/id="bf"|id="btask"|Brief for Karsa/.test(html) && !/<div id="top"[\s\S]*?id="hz"[\s\S]*?<div id="hold"/.test(html.replace(/<div id="hzw"[\s\S]*$/, "")));
check("the dock has one Hamza button", /id="hzopen"/.test(html));
check("Hamza's widget has the Call button and no Pop out", /<div id="hzw"[\s\S]*id="hz"[\s\S]*<\/div>/.test(html) && !/hzpop|Pop out/.test(html + js));
check("typing runs stage commands and starts a text-only session with Hamza", /textOnly:!0|textOnly:true/.test(js) && js.includes("sendUserMessage") && js.includes("open|show|bring up"));
check("Arabic stage commands are understood too", readFileSync("src/js/25-hamza-chat.js", "utf8").includes("افتح") && readFileSync("src/js/25-hamza-chat.js", "utf8").includes("الشوريل"));
check("panels are in one launcher only (the menu no longer repeats them)", !/mwrow hqrow/.test(js) && !/className="mwrow"/.test(js));
check("the menu shows Connected / Offline, never the host", !/Connected to "\+/.test(js) && js.includes('"Connected"'));
check("media widgets are full bleed with no name, type or duration", !/Play full screen<\/button>|class="insp"|class="strip"|class="tc"/.test(js) && /object-fit:cover/.test(css) && js.includes("webkit-playsinline"));
check("the camera video can play inline on iPad", /<video id="hcam"[^>]*muted[^>]*playsinline[^>]*autoplay/.test(html));
check("the Wix embed grants camera, microphone, autoplay and fullscreen", /allow="camera; microphone; autoplay; fullscreen; clipboard-write"/.test(readFileSync("wix-embed.html", "utf8")));
check("sheets are bounded under the status bar and above the dock", /max\(56px,env\(safe-area-inset-top\)\)/.test(css) && /100dvh - 140px/.test(css));
check("phone launcher: two columns of 48px pills", /#hqlaunch \.g button[^}]*height:48px/.test(css));
check("gate 7: a pinch only selects when it stayed put (the whole path is measured)", readFileSync("src/js/17-hands.js", "utf8").includes("hst.path=(hst.path||0)+Math.hypot(x-hst.lx,y-hst.ly)") && /function pinchIsTap\(held,path,dist\)\{return held<=TAP_MS&&path<TAP_PX&&dist<TAP_PX;\}/.test(readFileSync("src/js/17-hands.js", "utf8")));
check("gate 7: the hand cursor is smoothed every frame from the last raw position", readFileSync("src/js/17-hands.js", "utf8").includes("hst.raw={x:c.x,y:c.y}"));
check("gate 7: camera mode folds the launcher, the menu and the phone sheets away", readFileSync("src/js/17-hands.js", "utf8").includes("camCollapse();"));
check("gate 7: the camera stream sits in the page as an invisible 1px video (iPad Safari)", /hamza-gesture-video/.test(readFileSync("hands.js", "utf8")) && /#hcam\{display:block!important;position:fixed!important;[^}]*width:1px!important;height:1px!important;opacity:\.001/.test(css));
// colour classifier sanity
check("the classifier bans gold, brown, bright green, royal blue and purple, and allows the stage palette",
  ["#f0d3a0", "#d4af37", "rgba(26,19,10,.9)", "#3ff0a6", "#4f9dff", "#8a5cff"].every((c) => banned(parseColor(c))) &&
  ["#142632", "rgba(20,38,50,.88)", "rgba(180,221,255,.22)", "#5ee1ff", "#b4ddff", "#3a6fb0", "#ffb454", "#ff7d86", "#eef4f7"].every((c) => !banned(parseColor(c))));
const pal = paletteCheck(); check("UI guardian palette gate: 0 banned colours" + (pal.length ? " (" + pal.slice(0, 3).join("; ") + ")" : ""), pal.length === 0);
const fo = fontCheck(); check("UI guardian font gate: brand font only on the wordmark" + (fo.length ? " (" + fo.join("; ") + ")" : ""), fo.length === 0);
{ const sk = [".claude/skills/hamza-ui-guardian/SKILL.md", "skills/hamza-ui-guardian/SKILL.md"].find((f) => existsSync(f)); check("the guardian skill is in the project", !!sk && /390x844/.test(readFileSync(sk, "utf8"))); }
check("no emoji, no purple in the new code", !/[\u{1F300}-\u{1FAFF}]/u.test(readFileSync("src/js/25-hamza-chat.js", "utf8") + readFileSync("src/css/zz-zz-system.css", "utf8")) && !/purple|violet/i.test(readFileSync("src/css/zz-zz-system.css", "utf8").replace(/no purple|purple\/violet|or purple/gi, "")));
rmSync(TMP, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
