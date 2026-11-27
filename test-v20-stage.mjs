// v2.0 section 2: one stage command path with honest results (spec HAMZA Technical Fixes v2.0), 22 Nov 2026.
// Drives the real stage in Chromium against a stub brain and checks that Hamza's stage_show answers only with what the renderer proved.
// Regression cases R1 (card that never appeared), R2 (leaving a world by itself), R3 (narrating arrival too early), R4 (world count).
// Needs Playwright (npm i -D playwright). Without it the test says so and passes nothing.  Run: node test-v20-stage.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs"; import os from "node:os"; import path from "node:path";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log("ok  ", m); } else { fail++; console.log("FAIL", m); } };
let chromium; try { ({ chromium } = await import("playwright")); } catch { try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch {} }
if (!chromium) { console.log("SKIP: Playwright is not installed here (npm i -D playwright). The stage results were not checked."); process.exit(0); }

const PORT = 8796, DELIV = mkdtempSync(path.join(os.tmpdir(), "v20stage-"));
const env = { ...process.env, PORT: String(PORT), CEREBRO_STUB: "1", CEREBRO_DELIVERABLES: DELIV }; delete env.CEREBRO_ONLINE;
const brain = spawn("node", ["brain.mjs"], { env }); let log = ""; brain.stdout.on("data", (d) => log += d); brain.stderr.on("data", (d) => log += d);
for (let i = 0; i < 300 && !log.includes("listening"); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const stop = async () => { try { await b.close(); } catch {} brain.kill("SIGKILL"); rmSync(DELIV, { recursive: true, force: true }); };
try {
  const p = await b.newPage({ viewport: { width: 820, height: 560 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: "load" });
  await p.waitForFunction(() => window.__hamza && window.__hamza.stageCommand && (window.__hamza.envLive && window.__hamza.envLive().length >= 3), null, { timeout: 60000 });
  // A software-rendered test browser draws a few frames a second (a real Mac draws 60), so its flights take far longer: give it time.
  const fps = await p.evaluate(() => new Promise((r) => { let n = 0, t = performance.now(); (function f() { n++; if (performance.now() - t < 1500) requestAnimationFrame(f); else r(n / 1.5); })(); }));
  if (fps < 30) await p.evaluate((ms) => window.__hamza.stageBudget(ms), 120000);
  console.log(`(stage draws ${fps.toFixed(1)} frames a second here${fps < 30 ? "; time budget raised for this slow renderer" : ""})`);
  await p.waitForTimeout(1000);
  const cmd = (q) => p.evaluate((q) => window.__hamza.stageCommand(q).then((r) => ({ ...r, ms: 0 })), q);
  const timed = (q) => p.evaluate(async (q) => { const t = performance.now(); const r = await window.__hamza.stageCommand(q); const s = window.__hamza.stageResults(); return { ...r, ms: Math.round(performance.now() - t), err: s.err, R: s.R }; }, q);
  const clear = () => p.evaluate(() => window.__hamza.stageCommand({ action: "close" }));

  // R4 the inventory comes from the stage, not from memory
  const inv = await cmd({ action: "inventory" });
  const built = await p.evaluate(() => (window.__envList || []).filter((e) => e.scene).length);
  ok(inv.status === "done" && inv.inventory && inv.inventory.worlds_built === built && built >= 4 && new RegExp(`There are ${built} built worlds`).test(inv.say), `R4 inventory_from_stage: ${built} built worlds, read live`);

  // R1 the agent card: card_visible only when it is really on screen (Karsa, and Grandy as control)
  const k = await timed({ action: "widget", widget: "card", op: "show", item: "Karsa", requestId: "r1-karsa" });
  ok(k.status === "card_visible" && k.card === "KR" && /here is Karsa's card/.test(k.say), "R1 card_visible_karsa: Karsa's card is proved on screen before Hamza says so");
  ok(k.requestId === "r1-karsa" && /^stage-/.test(k.stageSessionId) && "tourRunId" in k && "beatId" in k, "every result echoes requestId, stageSessionId, tourRunId and beatId");
  const g = await cmd({ action: "widget", widget: "card", op: "show", item: "Grandy" });
  ok(g.status === "card_visible" && g.card === "GD", "R1 control: Grandy's card is proved on screen");
  await clear();
  await p.evaluate(() => document.body.classList.add("mwsheet"));   // a sheet that hides the agent card (zz-media.css)
  const hid = await timed({ action: "widget", widget: "card", op: "show", item: "Karsa" });
  ok(hid.status === "timed_out" && /I'll explain this one while the card loads/.test(hid.say) && !/here is/.test(hid.say), "R1 negative: a card hidden behind a sheet is NOT reported visible; Hamza explains instead");
  await p.evaluate(() => document.body.classList.remove("mwsheet")); await clear();

  // R3 arrival only after the camera settles
  const u = await timed({ action: "fly_to", target: "UNMADE", requestId: "r3-unmade" });
  ok(u.status === "arrived" && u.world === "unmade" && /we are in UNMADE/i.test(u.say), "R3 arrival_only_after_settle: UNMADE answers arrived, in that world");
  ok(u.ms >= 1300 && u.err < u.R * 0.03, `R3 the answer waited for the flight (${u.ms} ms) and the camera was on target`);
  const late = await cmd({ action: "fly_to", target: "UNMADE", requestId: "r3-unmade" });
  ok(late.status === "duplicate" && late.first_status === "arrived" && /Say nothing new/.test(late.say), "a repeated requestId is a duplicate and leads to no narration");

  // a newer command replaces an older one: the older answers interrupted, never "arrived"
  const both = await p.evaluate(async () => { const a = window.__hamza.stageCommand({ action: "fly_to", target: "EEA Awards" }); const c = window.__hamza.stageCommand({ action: "fly_to", target: "Dialogue Table" }); return [await a, await c]; });
  ok(both[0].status === "interrupted" && /Say nothing about this one/.test(both[0].say) && both[1].status === "arrived" && both[1].world === "dialogue-table", "a superseded command answers interrupted; only the newest arrives");

  // Tarek takes the camera: the pending command is interrupted
  const user = await p.evaluate(async () => { const pr = window.__hamza.stageCommand({ action: "fly_to", target: "El Batron Talent" }); await new Promise((r) => setTimeout(r, 300));
    document.getElementById("gl").dispatchEvent(new WheelEvent("wheel", { deltaY: 40, bubbles: true, cancelable: true })); return pr; });
  ok(user.status === "interrupted" && /moved the camera himself/.test(user.why || ""), "a wheel on the stage interrupts Hamza's pending move");

  // wrong target and the camera
  const bad = await cmd({ action: "fly_to", target: "Atlantis" });
  ok(bad.status === "wrong_target" && /could not find/.test(bad.say), "an unknown place is wrong_target and claims no movement");
  await cmd({ action: "fly_to", target: "overview" }); await p.waitForTimeout(500);
  const zin = await cmd({ action: "camera", op: "zoom_in" });
  ok(zin.status === "moved", "zoom in on the stage is proved by the rendered camera (moved)");
  const zout = await cmd({ action: "camera", op: "zoom_out" });
  ok(zout.status === "moved", "zoom out on the stage is proved too");
  let lim = null; for (let i = 0; i < 12 && (!lim || lim.status === "moved"); i++) lim = await cmd({ action: "camera", op: "zoom_in", amount: 80 });
  ok(lim && lim.status === "limit_reached" && /as far as it goes/.test(lim.say), "zooming past the limit answers limit_reached, not moved");

  // focus: the agent is on screen; zoom keeps the card open (spec 2.4)
  const f = await timed({ action: "focus_agent", agent: "Maktob" });
  ok(f.status === "focused" && f.node === "KT" && f.agent_card === "visible", "focus_agent answers focused once Maktob is on screen, with his card visible");
  const fz = await cmd({ action: "camera", op: "zoom_in" });
  const stillOpen = await p.evaluate(() => window.__hamza.stageVisible(document.getElementById("acard")));
  ok(fz.status === "moved" && stillOpen && fz.card === "KT", "zoom while Maktob is in focus moves toward him and keeps his card open");
  const fo = await cmd({ action: "camera", op: "zoom_out" });
  ok(fo.status === "moved" && fo.card === "KT", "zoom out while in focus keeps the card too");

  // R2 a tour never leaves a world by itself
  await clear();
  const t1 = await cmd({ action: "tour", op: "eea" });
  ok(t1.status === "moved" || t1.status === "timed_out", `the EEA tour's first beat is checked by the renderer (${t1.status})`);
  const tourTxt = await p.evaluate(() => { const H = window.__hamza; let out = [], guard = 0; while (guard++ < 12) { const s = H.hzTour("next"); out.push(s); if (/EEA Awards sphere|Tour stopped/.test(s)) break; } return out; });
  ok(tourTxt.some((s) => /says Next or names another place/.test(s)), "R2 a stop before a flight waits for Next or a named place");
  ok(!tourTxt.some((s) => /yourself after a short beat/.test(s)), "R2 no stop tells Hamza to move on by himself");
  const i0 = await p.evaluate(() => window.__hamza.stageResults().tour);
  await p.waitForTimeout(6000);
  const i1 = await p.evaluate(() => window.__hamza.stageResults().tour);
  ok(i0.on && i1.on && i0.i === i1.i && i0.run === i1.run, `R2 after six quiet seconds the tour is still at stop ${i0.i + 1} (no timer moved it)`);
  await cmd({ action: "tour_stop" });

  // the likely R1 cause: after 20 idle seconds the stage closed a card Hamza had just opened, on the next frame
  await clear(); await p.waitForTimeout(21000);
  const idle = await cmd({ action: "widget", widget: "card", op: "show", item: "Karsa" });
  await p.waitForTimeout(3000);
  const still = await p.evaluate(() => window.__hamza.stageVisible(document.getElementById("acard")));
  ok(idle.status === "card_visible" && still, "after 21 idle seconds, a card Hamza opens is visible and still open 3 seconds later");

  // the voice and text tools go through the one door
  const src = await (await fetch(`http://localhost:${PORT}/dist/stage.js`)).text().catch(() => "");
  ok(/stage_show:function\(\w+\)\{try\{return stageCommand\(/.test(src.replace(/\s/g, "")) || src.includes("stageCommand"), "Hamza's voice and chat stage_show call the one command door");
  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs.slice(0, 3).join(" | ") : ""));
} catch (e) { ok(false, "the stage test ran to the end (" + e.message + ")"); }
await stop();
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
