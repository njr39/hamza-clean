// v1.26: every agent's output becomes an NJR_SYS_26 Vertical PDF, filed by the brain in Projects 26 on Drive (by project),
// and the build/design agents read the live HAMZA_CAN_BUILD doc as a main knowledge file.
// Run: node test-v126.mjs   (fake Google Drive folders; nothing real is touched. PDFs need Chrome: CEREBRO_CHROME or a normal install)
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from "node:fs";
import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
import { projectDirFor, publishFiles, makeLiveDocs, resolveOutputs } from "./outputs.mjs";
import { renderDeckHTML, renderStepHTML, normalizeDeck, findChrome } from "./deck.mjs";
import { checkTool } from "./tools.mjs";
import { BRIDGE_SOURCE } from "./gcal.mjs";
let pass = 0, fail = 0; const check = (n, ok) => { console.log((ok ? "PASS  " : "FAIL  ") + n); ok ? pass++ : fail++; };
const T = mkdtempSync(path.join(os.tmpdir(), "hamza-v126-"));
const DRIVE = path.join(T, "GoogleDrive-me@nojara.com"), HQ = path.join(DRIVE, "My Drive", "NOJARA_HQ_26"), P26 = path.join(HQ, "NASA_ON_AIR", "Projects 26");
for (const d of ["01 — SEVEN — Saudi Entertainment Ventures", "02 — Al Ahram", "03 — Young & Human", "BNBN — Benban Projects", "SEVEN_X_NOJARA_MASTER_PROJECT_2026"]) mkdirSync(path.join(P26, d), { recursive: true });
const LIBF = path.join(T, "lib.json");
writeFileSync(LIBF, JSON.stringify({ folders: [{ name: "NOJARA_HQ_26", id: "151TXi5udU_tAWo-dyfOuzeufB1f4MBa0", path: "My Drive/NOJARA_HQ_26" }],
  outputs: { name: "Projects 26", id: "10fFwRNWH180PebOzJKwUdS4sIrttVNXm", path: "My Drive/NOJARA_HQ_26/NASA_ON_AIR/Projects 26" },
  live_docs: [{ name: "HAMZA_CAN_BUILD", id: "1bR7vEaC8nJLcGCu5y9GZO1vFXt2ltwLOmefcnQy4CfE", agents: ["BN", "WS", "RS", "HR"], agents_can_add: true, note: "skins library" }] }));

// ---------- Projects 26 ----------
const out = resolveOutputs(DRIVE, LIBF, T);
check("Projects 26 is found inside Google Drive for desktop", out && out.abs && out.abs.endsWith("Projects 26"));
check("an existing project folder is reused (SEVEN, Benban, Al Ahram)", projectDirFor(P26, "SEVEN").endsWith("01 — SEVEN — Saudi Entertainment Ventures") &&
  projectDirFor(P26, "Benban").endsWith("BNBN — Benban Projects") && projectDirFor(P26, "Al-Ahram for Investment").endsWith("02 — Al Ahram"));
check("a new project gets its own folder, and NOJARA alone never matches the SEVEN master folder", projectDirFor(P26, "Madinat Masr (MNHD)").endsWith("Madinat Masr (MNHD)") && projectDirFor(P26, "NOJARA relaunch film").endsWith("NOJARA relaunch film"));
const f1 = path.join(T, "01-Bolbol.pdf"); writeFileSync(f1, "%PDF-1.4 test");
const pub = publishFiles(P26, { project: "Madinat Masr (MNHD)", task: "Research MNHD for a launch film https://mnhd.com", chainId: "CH-123456", when: new Date("2026-11-17T10:00:00Z") }, [f1]);
check("a PDF is filed as Projects 26 / project / date — brief", pub.ok && existsSync(path.join(P26, "Madinat Masr (MNHD)", "2026-11-17 — Research MNHD for a launch film 3456", "01-Bolbol.pdf")));
check("without Projects 26 on the Mac, nothing is invented", publishFiles(null, { task: "x" }, [f1]).ok === false);
check("agents still cannot write in Projects 26 (only the brain files there)", !checkTool("Write", { file_path: path.join(P26, "x.md") }, path.join(T, "ws"), [HQ]).ok);

// ---------- live docs ----------
const KD = path.join(T, "knowledge");
let fetched = 0, appended = [];
const live = makeLiveDocs({ file: LIBF, dir: KD, fetchDoc: async (id) => { fetched++; return { title: "HAMZA_CAN_BUILD", text: "SKIN IDEA: brighter specular edge .16\nNEW: obsidian dock" }; },
  appendDoc: async (id, text) => { appended.push({ id, text }); } });
await live.refresh();
check("the live doc is read through the bridge and saved as a copy", fetched === 1 && /obsidian dock/.test(readFileSync(path.join(KD, "HAMZA_CAN_BUILD.md"), "utf8")));
const pb = live.promptFor("BN");
check("Banna gets it as a main knowledge file, with the locked palette winning conflicts", /MAIN KNOWLEDGE FILE: HAMZA_CAN_BUILD/.test(pb) && /obsidian dock/.test(pb) && /locked Hamza stage system wins/.test(pb) && /ADD TO HAMZA_CAN_BUILD:/.test(pb));
check("Wasla, Rasma and Haraka get it too; Bolbol does not", ["WS", "RS", "HR"].every((c) => /HAMZA_CAN_BUILD/.test(live.promptFor(c))) && live.promptFor("BL") === "");
await live.refresh("BN", 120000);
check("a copy younger than two minutes is not read again", fetched === 1);
const broken = makeLiveDocs({ file: LIBF, dir: KD, fetchDoc: async () => { throw new Error("Google Calendar is not linked (npm run gcal-setup)"); } });
await broken.refresh();
check("if the bridge is not linked, the last saved copy is used and marked", /obsidian dock/.test(broken.promptFor("RS")) && /saved copy/.test(broken.promptFor("RS")));
const r1 = await live.addFromOutput("BN", "Banna", "Built the dock.\n\nADD TO HAMZA_CAN_BUILD:\nMagnetic dock: pills snap together when a hand comes near (tested on iPad).", "CH-1");
check("after approval, an agent's idea is appended to the doc with its name and date", r1[0]?.ok && appended.length === 1 && /Added by Banna \(BN\)/.test(appended[0].text) && /Magnetic dock/.test(appended[0].text));
const r2 = await broken.addFromOutput("WS", "Wasla", "ADD TO HAMZA_CAN_BUILD:\nGaze ring that grows on hover for two seconds before select.", "CH-2");
check("if Google refuses the write, the idea is kept on the Mac, not lost", r2[0] && !r2[0].ok && /Gaze ring/.test(readFileSync(path.join(KD, "HAMZA_CAN_BUILD.additions.md"), "utf8")));
check("agents can read the knowledge folder but never change it", checkTool("Read", { file_path: path.join(KD, "HAMZA_CAN_BUILD.md") }, path.join(T, "ws"), [KD]).ok && !checkTool("Write", { file_path: path.join(KD, "HAMZA_CAN_BUILD.md") }, path.join(T, "ws"), [KD]).ok);
check("the Google bridge can read Google Docs (all tabs) and append to them", /action === 'doc'/.test(BRIDGE_SOURCE) && /getTabs/.test(BRIDGE_SOURCE) && /action === 'doc_append'/.test(BRIDGE_SOURCE));

// ---------- NJR_SYS_26 Vertical ----------
const deckHtml = renderDeckHTML(normalizeDeck({ title: "MNHD launch film", slides: [{ type: "donut", headline: "Share", value: 40, label: "families" }, { type: "flow", headline: "How", steps: ["a", "b", "c"] }] }, "x"), { ref: "Nº 1", date: "2026-11-17", img: {} });
const stepHtml = renderStepHTML({ agent: "Bolbol", code: "BL", output: "Three angles.\n## Found\n| a | b |\n|---|---|\n| 1 | 2 |", task: "t", chainId: "CH-1", project: "MNHD", date: "2026-11-17" });
const LOCK = ["#1D1D1B", "#F2F2F1", "#FFFFFF", "#D12128", "#01344F", "#33322F", "#676767", "#7D7B76", "#CFCDC7", "#FAE3AC"];
const hexes = (h) => [...new Set((h.match(/#[0-9a-fA-F]{6}\b/g) || []).map((x) => x.toUpperCase()))];
// 27 Nov 2026 (39): agent documents keep the NJR_SYS_26 master layout but carry the agent's own colour (assets/agents/personas.json); nothing else
const { personaOf, agentFields } = await import("./deck.mjs"); const BLc = personaOf("BL")?.color, OWN = BLc ? [BLc, agentFields(BLc).mark].map((x) => x.toUpperCase()) : [];
check("deck uses only the locked NJR_SYS_26 colours", hexes(deckHtml).every((c) => LOCK.includes(c)));
check("agent PDFs use the locked colours plus only that agent's own colour", OWN.length === 2 && hexes(stepHtml).every((c) => LOCK.includes(c) || OWN.includes(c)) && hexes(stepHtml).includes(OWN[0]));
check("Jaapokki Subtract is embedded; Archivo and IBM Plex are gone", /@font-face\{font-family:"Jaapokki Subtract";src:url\(data:font\/otf;base64,/.test(deckHtml) && /Jaapokki Subtract/.test(stepHtml) && !/Archivo|IBM Plex|fonts\.googleapis/.test(deckHtml + stepHtml));
check("no pie or donut chart, square flow nodes (corner radius 0)", !/<circle/.test(deckHtml) && /class="share"/.test(deckHtml) && /<rect x="50"/.test(deckHtml));
check("9:16 pages at 1080x1920 with the locked margins", /@page\{size:1080px 1920px/.test(stepHtml) && /padding:96px 72px 120px/.test(stepHtml));
check("tables become real tables, and the browser paginates (nothing shrinks or gets cut)", /\\u003ctable>\\u003cthead>/.test(stepHtml) && /function over\(a\)/.test(stepHtml));

// ---------- the brain: a chain makes one PDF per agent and files them in Projects 26 ----------
const PORT = 8946, DELIV = path.join(T, "deliv"), WORK = path.join(T, "ws"); mkdirSync(DELIV); mkdirSync(WORK);
const brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_HAMZA_KEY: "k", CEREBRO_HAMZA_KEY_FILE: path.join(T, "nk"),
  CEREBRO_VOICE_KEY_FILE: path.join(T, "nv"), HAMZA_GCAL_FILE: path.join(T, "ng"), HAMZA_WHATSAPP_OWNER_FILE: path.join(T, "no"), CEREBRO_DRIVE_DIR: DRIVE, HAMZA_DRIVE_LIBRARY: LIBF, CEREBRO_WORK: WORK, HAMZA_KNOWLEDGE: KD } });
let log = ""; brain.stdout.on("data", (b) => (log += b)); brain.stderr.on("data", (b) => (log += b));
for (let i = 0; i < 80 && !/listening on/.test(log); i++) await new Promise((r) => setTimeout(r, 250));
await new Promise((r) => setTimeout(r, 1200));
check("startup says Projects 26 is ready and which agents read HAMZA_CAN_BUILD", /Drive outputs: Projects 26 ready/.test(log) && /Live doc HAMZA_CAN_BUILD: using the saved copy.*BN, WS, RS, HR/.test(log));
try {
  const events = [];
  await new Promise((res) => { const ws = new WebSocket(`ws://127.0.0.1:${PORT}`); let filed = 0;
    ws.on("message", (m) => { const e = JSON.parse(m); events.push(e); if (e.type === "drive_filed" && e.folder) filed++; if (filed >= 3 && events.filter((x) => x.type === "step_pdf").length >= 2) { ws.close(); res(); } });
    ws.on("error", () => {}); ws.on("open", () => ws.send(JSON.stringify({ type: "chain", agents: ["FK", "KT"], task: "Concept for the Benban launch", project: "Benban" })));
    setTimeout(() => { try { ws.terminate(); } catch {} res(); }, 90000); });
  const steps = events.filter((e) => e.type === "step_pdf");
  check("each agent in the chain gets its own PDF", steps.length === 2 && steps.map((e) => e.agent).join(",") === "Fikra,Maktob");
  const dir = readdirSync(path.join(P26, "BNBN — Benban Projects")).find((d) => /Concept for the Benban launch/.test(d));
  const files = dir ? readdirSync(path.join(P26, "BNBN — Benban Projects", dir)) : [];
  const ext = findChrome() ? ".pdf" : ".html";
  check(`they are filed in Projects 26 / BNBN — Benban Projects / date — brief (${ext})`, files.includes("01-Fikra" + ext) && files.includes("02-Maktob" + ext));
  check("the client deck is filed there too", files.some((f) => /^HAMZA-.*\.(pdf|html)$/.test(f)));
  check("nothing was written into the library by an agent (only the brain filed)", !events.some((e) => e.type === "file_denied"));
} finally { brain.kill(); }
const src = readFileSync("brain.mjs", "utf8");
// ---------- checkpoints, the review stack, Banna and Wasla, Hamza's controls ----------
check("every chain keeps a visual checkpoint and the stage can read it and the review stack", /function checkpoint\(chainId/.test(src) && /what === "checkpoint"/.test(src) && /what === "review"/.test(src));
check("every agent is told Tarek only decides what he can see", /TAREK ONLY DECIDES WHAT HE CAN SEE/.test(src));
{ const SRC = path.resolve("src"), CON = path.resolve("contracts");
  check("Banna and Wasla may write the stage source and the workflows; nobody else may", checkTool("Write", { file_path: path.join(SRC, "js", "29-new.js") }, path.resolve("workspace"), [], [SRC, CON, path.resolve("stage.html")]).ok &&
    checkTool("Edit", { file_path: path.join(CON, "03-Bilal.txt") }, path.resolve("workspace"), [], [SRC, CON]).ok && !checkTool("Write", { file_path: path.join(SRC, "js", "29-new.js") }, path.resolve("workspace"), [], []).ok &&
    /BUILDERS = new Set\(\["BN", "WS"\]\)/.test(src) && /STAGE CHANGE ROLLED BACK/.test(src)); }
const stageJs = readFileSync("dist/stage.js", "utf8"), cpJs = readFileSync("src/js/27-checkpoint.js", "utf8"), rvJs = readFileSync("src/js/28-review.js", "utf8"), hzJs = readFileSync("src/js/26-hamza-control.js", "utf8");
check("approvals show the checkpoint: steps in order, each page as a picture that opens its PDF", /cprail/.test(cpJs) && /data-pdf/.test(cpJs) && /approve_does/.test(cpJs) && /data-cp=/.test(readFileSync("src/js/23-hq-panels.js", "utf8")));
check("review is one floating card at a time; swipe only moves, never approves", /rvSwipe/.test(rvJs) && /never approves/.test(rvJs) && !/rvSwipe[\s\S]*decision:"approve"[\s\S]*function rvOnEvent/.test(rvJs.replace(/c\.querySelector\("\.rvok"\)[^\n]*/, "")));
check("Hamza has the camera, fly-to, tour, press, scroll and point", ["orbit_left", "zoom_in", "spin_off", "hzFly", "hzTour", "hzPress", "hzScrollPanel", "hzPoint"].every((k) => hzJs.includes(k)) && stageJs.length > 200000);
check("Hamza never presses approve, send back, email or delete", /HZ_NEVER=\/\\b\(approve/.test(hzJs) && /وافق/.test(hzJs));
check("Hamza works with Tarek's glove from the repo (CRB hand, 21-point poses)", /CRBGloves\.make/.test(hzJs) && /var HP=\{"open":\[/.test(hzJs));
check("a gesture never approves (HAMZA Spatial v2.0): thumbs up opens the review only", !/\$\("approve"\)\.click\(\)/.test(readFileSync("src/js/17-hands.js", "utf8")) && /a gesture never approves/.test(readFileSync("src/js/17-hands.js", "utf8")));
check("every agent is told its output becomes an NJR_SYS_26 PDF filed in Projects 26", /YOUR OUTPUT BECOMES A PDF \(v1\.26\)/.test(src) && /Projects 26 \/ the project/.test(src));
rmSync(T, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
