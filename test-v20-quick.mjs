// v2.0 quick fixes (spec HAMZA Technical Fixes v2.0, sections 0.3.8, 2.6 and 3.7), 22 Nov 2026. Static checks, no browser, no network.
// Run: node test-v20-quick.mjs
import { readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log("ok  ", m); } else { fail++; console.log("FAIL", m); } };
const read = (p) => readFileSync(p, "utf8");

// 2.6 the world HUD draws the bar its tick fills, so the status line and progress show in every world
const env = read("src/js/29-env-scenes.js");
const show = env.slice(env.indexOf("function envHudShow"), env.indexOf("function envHudTick"));
ok(/class="bar"[^>]*role="progressbar"[^>]*><i><\/i><\/div>/.test(show), "envHudShow draws the progress bar (.bar > i)");
ok(/class="hint"/.test(show), "envHudShow draws the hint line");
const tick = env.slice(env.indexOf("function envHudTick"), env.indexOf("setInterval(function(){try{envHudTick"));
ok(/fill=bar&&bar\.querySelector\("i"\)/.test(tick) && /if\(fill\)/.test(tick), "envHudTick no longer throws when the bar is missing");

// 2.6 world cards read HZORB from the bundle (window.HZORB never existed)
const cards = read("src/js/47-ws-env-cards.js");
ok(!/window\.HZORB/.test(cards), "47-ws-env-cards.js never reads window.HZORB");
ok(/id=id\|\|WSEC\.sel\|\|\(HZORB&&HZORB\.id\)/.test(cards), "a card op with no world named uses the world you are in");

// 2.6 the three worlds whose stations got ctx.phase (Film Studio, Wonderlab, Young and Human) were removed by Tarek on 25 Nov 2026,
// together with Elgenerator and Arc Showcase: none is registered and their scene files are gone (El Generator's workflow file stays, UNMADE shows it)
const worldIds = JSON.parse(read("world.json")).environments.map((e) => e.id);
for (const w of ["elgenerator", "hamza-film-studio", "wonderlab", "young-and-human", "showcase-arc"])
  ok(!worldIds.includes(w) && !existsSync(`vendor/env/${w}.js`), `${w}: removed (not in world.json, no scene file)`);
ok(existsSync("vendor/env/elgenerator.workflow.json"), "El Generator's workflow file stays, for its cards in UNMADE");

// 2.6 El Generator workflow: the note matches the gates, step 14 names agents
const eg = JSON.parse(read("vendor/env/elgenerator.workflow.json"));
const gates = eg.steps.map((s, i) => (s.gate ? i + 1 : 0)).filter(Boolean);
ok(gates.join() === "2,3,7,10,14" && /five approval gates/.test(eg.orchestrator_note) && !/four approval gates/.test(eg.orchestrator_note), "El Generator note says five gates (2, 3, 7, 10, 14)");
ok(eg.steps[13].agent === "Mansy, Zebda, Account Manager, Wasla, Banna", "El Generator step 14 names its agents");
ok(!existsSync("orld.json"), "no stray orld.json in the repo root");

// 3.7 Hamza never moves a tour on by himself; leaving a world waits for Next
const ctl = read("src/js/26-hamza-control.js");
ok(!/call tour next yourself/i.test(ctl) && !/after a short beat/i.test(ctl), "the EEA tour no longer tells Hamza to call tour next himself");
ok(/function hzTourWait\(\)/.test(ctl) && /says Next or names another place/.test(ctl), "a stop that leaves the world waits for Next or a named place");
ok(!/setTimeout\([^;]*hzTour\(/.test(ctl), "no timer moves the tour");

// 0.3.8 copy guard: clean now, and it catches a vendor name in stage copy and in a world file
const { scan, jsStrings } = await import("./scripts/copy-guard.mjs");
ok(scan().length === 0, "copy-guard: the stage copy, worlds and world.json name no vendor, tool or model");
ok(jsStrings('var r=/elevenlabs/i; // Claude\nx="made with Lovart"').map((s) => s.text).join("|") === "made with Lovart", "copy-guard reads quoted text only (not comments, regexes or code names)");
writeFileSync("src/js/99-copy-probe.js", 'toast(L("Made with Higgsfield","برومبت"));');
writeFileSync("vendor/env/zz-copy-probe.workflow.json", JSON.stringify({ source: "notes from Claude", steps: [{ title: "Write the Lovart prompts" }] }));
try {
  const hits = scan();
  const pt = hits.filter((h) => h.file.endsWith("99-copy-probe.js")).flatMap((h) => h.terms);
  ok(pt.includes("Higgsfield") && pt.includes("برومبت"), "copy-guard catches a vendor name and an Arabic transliteration in stage copy");
  ok(hits.some((h) => h.file.endsWith("zz-copy-probe.workflow.json") && h.terms.includes("Lovart")) && !hits.some((h) => /source/.test(String(h.where))), "copy-guard catches a world's text but not its developer source note");
} finally { writeFileSync("src/js/99-copy-probe.js", ""); writeFileSync("vendor/env/zz-copy-probe.workflow.json", "{}"); try { rmSync("src/js/99-copy-probe.js"); rmSync("vendor/env/zz-copy-probe.workflow.json"); } catch {} }   // blanked first, so a no-delete folder still passes
ok(/copyScan\(\)/.test(read("build.mjs")) && /process\.exit\(1\)/.test(read("build.mjs")), "npm run build stops on a copy-guard hit");

console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
