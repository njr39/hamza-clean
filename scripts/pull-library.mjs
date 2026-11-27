// pull-library.mjs (v1.26): downloads the data folder (UNMADE_DATA_1611, الخزنة) and every study and report PDF in Google Drive
// to this Mac, into knowledge/library, and gives each agent the files that fit its job.
//   npm run pull-library            copy (Google Drive for desktop downloads each file as it is copied)
//   npm run pull-library -- --dry   list what would be copied, copy nothing
// Drive is only read. Nothing in Drive is changed. Agents read knowledge/library; they cannot change it.
import { readdirSync, statSync, existsSync, mkdirSync, copyFileSync, writeFileSync, realpathSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { resolveLibrary } from "../drive-library.mjs";
import { findDriveRoot } from "../drive-local.mjs";

const DRY = process.argv.includes("--dry");
const OUT = path.resolve(process.env.HAMZA_KNOWLEDGE || "knowledge", "library");
const HOME = os.homedir(), MY = path.join(HOME, "My Drive");
const DOC_EXT = new Set([".pdf"]);
const STUDY = /(^study_|statista|dossier|report|study|survey|outlook|index|insights|census|white ?paper)/i;
const SKIP = /^(HAMZA-|CEREBRO_.*_PROPOSED|.*\.gdoc$)/i;   // our own agent outputs are not studies

// ---------- what each agent gets ----------
// Topic -> agents. A file can fall in several topics. Bolbol (research) and DAWWAR (economics) see every study; Karsa sees the index.
const TOPICS = [
  { id: "music-talent", label: "Music, talent and creators (El Batron)", agents: ["SM", "FK", "KT", "MU", "AM", "EG"],
    re: /music|r_wallis|live-music|artist|creator|user-generated|ugc|celebrity|influenc|esport|gaming|game|nft|video-on-demand|vod|streaming|media-use|media-usage|children-s-media|social-media|events|youth|gen-?z|chartmetric/i },
  { id: "brands-campaigns", label: "Brands, audiences and campaigns (UNMADE)", agents: ["FK", "KT", "RS", "MU", "EG", "HR", "AM"],
    re: /consumer|content-marketing|marketing|cosmetic|personal-care|procter|p-?g|fmcg|shopping|retail|brand|film-production|motion-picture|sound-recording|arts-entertainment|entertainment|event-industry|sport|fifa|world-cup|laliga|bundesliga|uefa|airline|qatar-airways|advertis|digital-economy|digital-transformation|news|copolitan/i },
  { id: "economy-region", label: "Economy, industry and the region (Make in Egypt)", agents: ["BI", "HS", "KR"],
    re: /egypt|مصر|اتحاد|صناع|demograph|travel|tourism|industry-?4|industr|manufactur|food-security|gulf|gcc|saudi|ksa|riyadh|hotel|qatar|doha|mena|middle-east|africa|military|drone|nato|defen/i },
  { id: "finance-investment", label: "Finance, investment and the future of work", agents: ["BI", "HS"],
    re: /fintech|crypto|payment|bank|invest|valuation|pnl|p&l|financ|capital|wef|future-of-jobs|jobs|labou?r|economy/i },
  { id: "process-craft", label: "Process, production and studio practice", agents: ["KR", "ZB", "GD", "AM"],
    re: /pmp|project-management|examination|content-department|yah|assignment|workflow|process|production-pattern|lets-talk/i },
  { id: "health", label: "Health studies", agents: [], re: /cancer|health|medical|pharma/i },
  // v1.26 second pass (17 Nov): Saudi and culture, the music industry, production, Tarek's CV and portfolio, Young and Human, Benban.
  // These match the file name or the folder it sits in, anywhere in My Drive and NOJARA_HQ_26.
  { id: "saudi-culture", label: "Saudi Arabia, entertainment and culture", agents: ["BI", "KR", "FK", "KT", "AM"], extra: true,
    re: /saudi|ksa|riyadh|diriyah|ithra|qiddiya|vision[ _-]?2030|\bgea\b|general entertainment|entertainment|moc_|ministry of culture|state of culture|cultural|culture|cinema|film[- ]industry|creative[- ]econom|creative[- ]industr|gmr20|media[- ]kit|السعودية|الثقافة|الترفيه/i,
    not: /renewable|net zero|ghg|electricity|date palm|robot|3d[- ]printing|sustainability-\d/i },
  { id: "music-industry", label: "Music industry (El Batron)", agents: ["SM", "FK", "KT", "MU", "AM", "EG", "BI"], extra: true,
    re: /music|ifpi|spotify|anghami|\bprs\b|streaming|record label|hip-?hop|mahragan|kemet|chartmetric|bat_os|el ?batron|batron|artist|موسيق|مهرجان/i },
  { id: "production", label: "Production practice (PPM, treatments, shot lists, SOPs, proposals)", agents: ["KR", "FK", "MU", "EG", "HR", "RS", "ZB", "AM", "HS"], extra: true,
    re: /production|ppm|treatment|shot[ _-]?list|shots[ _-]?breakdown|call[ _-]?sheet|storyboard|\bsop\b|quotation|creative[ _-]?brief|media production|انتاج|إنتاج/i },
  { id: "tarek-portfolio", label: "Tarek and NOJARA: CV, profiles, portfolio, press", agents: ["KR", "AM", "KT", "FK", "BI", "GD"], extra: true,
    re: /\bcv\b|tarek|nojara.*profile|company[ _-]?profile|portfolio|portoflio|visual[ _-]?bio|consultant[ _-]?profile|\bgq\b|nojara[ _-]?hq[ _-]?explainer|pitch[ _-]?outline/i },
  { id: "young-and-human", label: "Young and Human", agents: ["FK", "KT", "RS", "AM", "KR", "HR"], extra: true,
    re: /\byah\b|yah[_ -]|young[ _-]?(and|&)[ _-]?human|y&h/i },
  { id: "lovart-prompts", label: "Lovart index, prompt libraries and the Higgsfield rulebook (El Generator)", agents: ["EG", "MU", "RS", "HR", "FK"], extra: true, text: true,
    re: /lovart|higgsfield|prompts?[ _-]?(library|templates?|bank|pack|index)|midj|midjourney|visual[ _-]?bank|asset[ _-]?(manifest|registry)|master[ _-]?index/i },
  { id: "benban", label: "Benban project", agents: ["KR", "BI", "HS", "AM", "FK", "KT"], extra: true, re: /benban|bnbn|بنبان/i },
];
const EXTRA = TOPICS.filter((t) => t.extra);
const hits = (t, s) => t.re.test(s) && !(t.not && t.not.test(s));
const TEXT_EXT = new Set([".md", ".csv", ".json", ".txt"]), CODE_DIR = /node_modules|\/dist\/|\/src\/|\/build\/|\.git/i;
const NOTION_EXPORT = /[0-9a-f]{32}(\.pdf)?$/i, MAX_ONE = 200 * 1048576;   // Notion page exports and giant files are left in Drive
const ALWAYS = ["BL", "DW"];   // research and economics read every study

// ---------- find the files ----------
function walk(dir, depth, out, seen) {
  if (depth < 0) return;
  let real; try { real = realpathSync(dir); } catch { return; }
  if (seen.has(real)) return; seen.add(real);
  let entries = []; try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.name.startsWith(".") || e.name === "Icon\r") continue;
    const p = path.join(dir, e.name);
    let st; try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) { if (!/^(Projects 26|node_modules|_backups?|\.Trash)$/i.test(e.name)) walk(p, depth - 1, out, seen); }
    else { out.push({ p, name: e.name, size: st.size, dir }); if (out.length % 2000 === 0) process.stdout.write(`  ${out.length} files looked at\r`); }
  }
}
const lib = resolveLibrary(findDriveRoot());
const data = lib.find((f) => /UNMADE_DATA/i.test(f.name));
const hq = lib.find((f) => /NOJARA_HQ/i.test(f.name));
const found = [], seen = new Set();
if (data && data.abs) { console.log("Reading the data folder: " + data.abs); walk(data.abs, 6, found, seen); console.log(`  ${found.length} files`); }   // the data folder: every PDF in it
const dataSet = new Set(found.map((f) => f.p));
const others = [];
for (const [root, depth] of [[MY, 8], [hq && hq.abs, 8]]) if (root && existsSync(root)) { console.log("Looking for studies and reports in " + root + " (this can take a minute)"); walk(root, depth, others, seen); }   // studies and reports anywhere else in My Drive

const pick = [
  ...found.filter((f) => DOC_EXT.has(path.extname(f.name).toLowerCase()) && !SKIP.test(f.name)).map((f) => ({ ...f, from: "UNMADE_DATA_1611" })),
  ...others.filter((f) => !dataSet.has(f.p) && TEXT_EXT.has(path.extname(f.name).toLowerCase()) && !CODE_DIR.test(f.p) && f.size < 5 * 1048576 &&
    TOPICS.filter((t) => t.text).some((t) => hits(t, f.name) || hits(t, path.relative(MY, f.dir || "")))).map((f) => ({ ...f, from: "My Drive", where: path.relative(MY, f.dir || "") })),
  ...others.filter((f) => !dataSet.has(f.p) && DOC_EXT.has(path.extname(f.name).toLowerCase()) && !SKIP.test(f.name) && !NOTION_EXPORT.test(f.name.replace(/\.pdf$/i, "")) && f.size <= MAX_ONE &&
    (STUDY.test(f.name) || EXTRA.some((t) => hits(t, f.name) || hits(t, path.relative(MY, f.dir || ""))))).map((f) => ({ ...f, from: "My Drive", where: path.relative(MY, f.dir || "") })),
];
// the same study is often in Drive two or three times ("x.pdf", "x 2.pdf", "x (1).pdf"): keep one
const key = (n) => n.toLowerCase().replace(/\.(pdf|md|csv|json|txt)$/, "").replace(/(\s+\d+|\s*\(\d+\))$/, "").trim();
const byKey = new Map();
for (const f of pick) { const k = key(f.name) + "|" + f.size, had = byKey.get(k); if (!had || f.name.length < had.name.length) byKey.set(k, f); }   // keep the plain name
const files = [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));

if (!data || !data.abs) console.log("The data folder UNMADE_DATA_1611 is not on this Mac yet. Check Google Drive for desktop is running and NOJARA_HQ_26 has a shortcut in My Drive. Studies elsewhere in My Drive are still copied.");
console.log(`${files.length} PDFs to bring to this Mac (${(files.reduce((s, f) => s + f.size, 0) / 1048576).toFixed(0)} MB).`);

// ---------- copy and distribute ----------
const agents = {}, rows = [];
const give = (code, rel) => { (agents[code] = agents[code] || []).includes(rel) || agents[code].push(rel); };
let copied = 0, kept = 0, failed = [];
for (const f of files) {
  const topics = TOPICS.filter((t) => t.extra ? (hits(t, f.name) || (f.where && hits(t, f.where))) : t.re.test(f.name));
  const topic = topics[0] ? topics[0].id : "general";
  const clean = f.name.replace(/[\/:]/g, "-");
  const rel = path.join(topic, clean), dst = path.join(OUT, rel);
  if (!DRY) {
    try { mkdirSync(path.dirname(dst), { recursive: true });
      if (existsSync(dst) && statSync(dst).size === f.size) kept++; else { copyFileSync(f.p, dst); copied++; process.stdout.write("."); } }
    catch (e) { failed.push(`${f.name}: ${e.message}`); continue; }
  }
  const who = new Set([...ALWAYS, ...topics.flatMap((t) => t.agents)]);
  if (!topics.length) ["KR", "GD"].forEach((c) => who.add(c));
  who.forEach((c) => give(c, rel));
  rows.push({ file: clean, topic, topics: topics.map((t) => t.id), agents: [...who], mb: +(f.size / 1048576).toFixed(1), from: f.from });
}
// Google Docs and Sheets cannot be copied off Drive for desktop; Claude exported the Lovart and prompt ones into lovart-prompts/_google
const GDIR = path.join(OUT, "lovart-prompts", "_google"), LP = TOPICS.find((t) => t.id === "lovart-prompts");
if (existsSync(GDIR)) for (const n of readdirSync(GDIR).sort()) { if (n.startsWith(".")) continue; const rel = path.join("lovart-prompts", "_google", n);
  new Set([...ALWAYS, ...LP.agents]).forEach((c) => give(c, rel)); rows.push({ file: n, topic: "lovart-prompts", topics: ["lovart-prompts"], agents: [...new Set([...ALWAYS, ...LP.agents])], mb: +(statSync(path.join(GDIR, n)).size / 1048576).toFixed(1), from: "Google Docs export" }); }
for (const c of Object.keys(agents)) agents[c].sort((a, b) => (/_google\/00_/.test(b) ? 1 : 0) - (/_google\/00_/.test(a) ? 1 : 0));   // the Higgsfield rulebook first
if (!DRY) {
  mkdirSync(path.join(OUT, "by-agent"), { recursive: true });
  writeFileSync(path.join(OUT, "agents.json"), JSON.stringify({ updated: new Date().toISOString(), root: OUT, agents }, null, 2) + "\n");
  const labels = Object.fromEntries(TOPICS.map((t) => [t.id, t.label]).concat([["general", "General"]]));
  const md = [`# Studies and reports library`, ``, `Downloaded from Google Drive on ${new Date().toISOString().slice(0, 16).replace("T", " ")}. ${rows.length} files. Drive is the source; these are read-only copies for the agents.`, ``,
    `| File | Topic | Agents | MB | From |`, `|---|---|---|---|---|`, ...rows.map((r) => `| ${r.file} | ${labels[r.topic]} | ${r.agents.join(" ")} | ${r.mb} | ${r.from} |`)].join("\n") + "\n";
  writeFileSync(path.join(OUT, "INDEX.md"), md);
  for (const [code, list] of Object.entries(agents))
    writeFileSync(path.join(OUT, "by-agent", code + ".md"), `# Studies for ${code}\n\n${list.length} files. Open them with Read; cite the file name and the year of each figure.\n\n${list.map((r) => "- " + path.join(OUT, r)).join("\n")}\n`);
}
console.log(`\n${DRY ? "Dry run: nothing copied." : `Copied ${copied}, already here ${kept}.`} Saved in ${OUT}.`);
console.log(Object.entries(agents).sort().map(([c, l]) => `${c} ${l.length}`).join(", "));
if (failed.length) { console.log(`\n${failed.length} could not be copied (often a file still downloading; run again):`); failed.slice(0, 20).forEach((l) => console.log("  " + l)); }
