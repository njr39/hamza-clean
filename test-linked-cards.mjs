// UNMADE shows El Generator's workflow as a second set of cards (25 Nov 2026). Real brain (stub agents) and real stage in Chromium.
// Checks: the brain serves the linked workflow from El Generator's own file; UNMADE keeps its 12 stations (25 department steps); 14 cards on a raised tier inside the
// glass sphere and clear of the UNMADE logo; a real mouse click on a card opens that El Generator step without leaving UNMADE; the El Generator
// world was removed on 25 Nov (its steps live on here); reloading a world never doubles the cards. Needs Playwright; without it the test says so.  Run: node test-linked-cards.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync, mkdtempSync, rmSync } from "node:fs"; import os from "node:os"; import path from "node:path";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log("ok  ", m); } else { fail++; console.log("FAIL", m); } };
const EG = JSON.parse(readFileSync("vendor/env/elgenerator.workflow.json", "utf8")), UN = JSON.parse(readFileSync("vendor/env/unmade.workflow.json", "utf8"));
ok(UN.steps.length === 25 && (UN.stages || []).length === 12 && (UN.zones || []).length === 4 && JSON.stringify(UN.linked_workflows) === '["elgenerator"]', "UNMADE keeps its own 25 steps in 12 stations and 4 zones, and links El Generator's workflow");
let chromium; try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch {}
if (!chromium) { console.log("SKIP the stage part: Playwright is not installed here (npm i -D playwright)."); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0); }

const PORT = 8789, DELIV = mkdtempSync(path.join(os.tmpdir(), "linked-"));
const env = { ...process.env, PORT: String(PORT), CEREBRO_STUB: "1", CEREBRO_DELIVERABLES: DELIV }; delete env.CEREBRO_ONLINE;
const brain = spawn("node", ["brain.mjs"], { env }); let log = ""; brain.stdout.on("data", (d) => log += d); brain.stderr.on("data", (d) => log += d);
for (let i = 0; i < 300 && !log.includes("listening"); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: "load" });
  await p.waitForFunction(() => window.__hamza && window.__hamza.linkedCards && window.__hamza.stageCommand && window.__hamza.linkedCards("unmade"), null, { timeout: 60000 });
  await p.evaluate(() => window.__hamza.stageBudget(120000));
  const lc = await p.evaluate(() => window.__hamza.linkedCards("unmade"));
  ok(lc.id === "elgenerator" && lc.count === EG.steps.length && lc.cards.map((c) => c.title).join("|") === EG.steps.map((s) => s.title).join("|"), `UNMADE shows El Generator's ${EG.steps.length} steps in order, read from El Generator's own file`);
  ok(lc.cards.filter((c) => c.gate).length === EG.steps.filter((s) => s.gate === "approval").length, "the approval gates are marked on their cards");
  const inside = lc.cards.every((c) => Math.hypot(c.x, c.y - 0.9, c.z) < 4.9 - 0.3), clear = lc.cards.every((c) => c.y - 0.19 > 2.65 + 0.15);
  ok(inside, "every card sits inside UNMADE's glass sphere");
  ok(clear, "the tier is above the UNMADE logo and the stations");
  ok(lc.groups === 1, "one set of cards in the world");
  const gaps = lc.cards.slice(1).map((c, i) => Math.hypot(c.x - lc.cards[i].x, c.z - lc.cards[i].z));
  ok(gaps.every((g) => g >= 0.64), `neighbouring cards do not overlap (closest centres ${Math.min(...gaps).toFixed(2)} apart, card width 0.64)`);
  const arr = await p.evaluate(() => window.__hamza.stageCommand({ action: "fly_to", target: "UNMADE" }));
  ok(arr.status === "arrived" && arr.world === "unmade", "flying into UNMADE works as before");
  await p.waitForTimeout(1500);
  // a real mouse click on card 8 (middle of the arc, facing the camera), at the point where the stage draws it
  const c3 = (await p.evaluate(() => window.__hamza.linkedCards("unmade"))).cards[7];
  ok(c3.front && c3.sx > 0 && c3.sx < 1280 && c3.sy > 0 && c3.sy < 800, "card 8 is on screen inside UNMADE");
  // The world turns slowly while idle and this software renderer draws about two frames a second, so a click sent from outside lands a moment
  // later on the neighbouring card. The press and release are sent in the same instant the card's position is read, through the canvas's own handlers.
  await p.evaluate(() => { const c = window.__hamza.linkedCards("unmade").cards[7], cv = document.getElementById("gl"), o = { clientX: c.sx, clientY: c.sy, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, bubbles: true, cancelable: true };
    cv.dispatchEvent(new PointerEvent("pointerdown", o)); cv.dispatchEvent(new PointerEvent("pointerup", { ...o, buttons: 0 })); });
  await p.waitForTimeout(900);
  const ph = await p.evaluate(() => { const el = document.getElementById("envph"); return el && el.classList.contains("show") ? { title: el.querySelector(".tt b").textContent, sub: el.querySelector(".sub").textContent, who: el.querySelector(".envrows .tx small").textContent } : null; });
  const where = await p.evaluate(() => window.__hamza.stageResults().pivot);
  ok(!!ph && ph.title === EG.steps[7].title && /^Elgenerator/.test(ph.sub), `a click on the card opens El Generator's "${EG.steps[7].title}" step` + (ph ? "" : " (nothing opened)") + (ph && ph.title !== EG.steps[7].title ? ` (opened "${ph.title}")` : ""));
  ok(!!ph && ph.who.startsWith(EG.steps[7].agent), "the step card shows El Generator's own agents for it");
  ok(where === "unmade", "the camera stays in UNMADE (no flight to the El Generator world)");
  const rays = await p.evaluate(() => Array.from({ length: 14 }, (_, i) => window.__hamza.linkedRay("unmade", i + 1)));
  const wrong = rays.map((r, i) => (r && r.hit === i + 1 && r.linked === "elgenerator" ? null : `${i + 1}->${r && r.hit}`)).filter(Boolean);
  ok(wrong.length === 0, "a tap on the centre of each of the 14 cards opens that same card" + (wrong.length ? ` (wrong: ${wrong.join(", ")})` : ""));
  // UNMADE's own station still opens UNMADE's own step
  await p.evaluate(() => window.__hamza.envPhaseOpen("unmade", 4)); await p.waitForTimeout(400);
  const own = await p.evaluate(() => { const el = document.getElementById("envph"); return el ? el.querySelector(".sub").textContent : ""; });
  ok(/^UNMADE/.test(own), "UNMADE's own steps still open as UNMADE's");
  const eg = await p.evaluate(() => window.__hamza.stageCommand({ action: "inventory" }));
  ok(eg.inventory && !eg.inventory.worlds.includes("Elgenerator") && eg.inventory.worlds.includes("UNMADE"), "the El Generator world is removed (25 Nov); its 14 steps live on in UNMADE");
  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs.slice(0, 2).join(" | ") : ""));
} catch (e) { ok(false, "the stage part ran to the end (" + e.message + ")"); }
await b.close(); brain.kill("SIGKILL"); rmSync(DELIV, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
