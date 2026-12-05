// UNMADE pipeline v2 (build 4 Dec 2026, Karsa). Run from the repo root: node test-unmade-v2.mjs
// No installs. (a) uses headless Chrome (google-chrome / chromium on PATH, or CHROME=/path) with test-unmade-v2-harness.html;
// without Chrome it falls back to a node parse of the workflow plus `node --check` of the scene files, and says so.
import { readFileSync, existsSync } from "node:fs";
import { spawnSync, spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";

let pass = 0, fail = 0;
const ok = (name, cond, info) => { console.log((cond ? "PASS " : "FAIL ") + name + (info ? "  [" + info + "]" : "")); cond ? pass++ : fail++; };
const note = (s) => console.log("INFO " + s);
const read = (f) => readFileSync(f, "utf8");

const STATIONS = ["01 The Deal", "02 The Brief", "03 The Market", "04 The Insight", "05 The Strategy", "06 The Routes",
  "07 The Verdict", "08 The Script", "09 The Plan", "10 The Shoot", "11 The Final Cut", "12 The Premiere"];
const ZONES = { Win: ["01", "02", "03"], Think: ["04", "05", "06"], Decide: ["07", "08", "09"], Ship: ["10", "11", "12"] };
const WF_FILES = ["vendor/env/unmade.workflow.json", "vendor/env/unmade-pitch.workflow.json"];
const JS_FILES = ["vendor/env/unmade.js", "vendor/env/unmade-pitch.js"];
const KN_FILES = ["knowledge/unmade/stations-v2.md", "knowledge/unmade/raci-v2.csv"];

// ---------- workflow shape ----------
for (const f of WF_FILES) {
  const wf = JSON.parse(read(f));
  ok(`${f}: 12 stages, names exact`, wf.stages.length === 12 && wf.stages.every((s, i) => `${s.code} ${s.name}` === STATIONS[i]), wf.stages.map((s) => s.code + " " + s.name).join(" | "));
  ok(`${f}: 4 zones Win/Think/Decide/Ship`, wf.stages.every((s) => (ZONES[s.zone] || []).includes(s.code)) && JSON.stringify(wf.zones.map((z) => [z.name, z.stations])) === JSON.stringify(Object.entries(ZONES)));
  ok(`${f}: every step starts with a station number that exists`, wf.steps.every((s) => wf.stages.some((g) => String(s.title).startsWith(g.code + " " + g.name + ":"))));
  ok(`${f}: every station has at least one step`, wf.stages.every((g) => wf.steps.some((s) => String(s.title).startsWith(g.code + " "))));
  const stops = wf.steps.map((s, i) => s.gate === "approval" ? String(s.title).slice(0, 2) : null).filter(Boolean);
  ok(`${f}: approval stops at 01 (G0), 07 (G2), 08 (script), 12 (G4)`, stops.join(",") === "01,07,08,12", stops.join(","));
  ok(`${f}: gates are G0, G1, G2, client script approval, G4`, wf.gates.map((g) => g.id).join(",") === "G0,G1,G2,SCRIPT,G4");
  ok(`${f}: step 19 is not a stop (the old spend-stop slot, HF_PLAN_STEP in higgsfield.mjs; the approval it needs is 08, step 12)`, wf.steps[18] && wf.steps[18].gate !== "approval", wf.steps[18] && wf.steps[18].title);
  ok(`${f}: no step title could trigger the removed draft-clip stop (the old /^U9 ... generation/ rule is gone from brain.mjs)`, !wf.steps.some((s) => s.code === "EG" && /^U9\b[^\n]*generation/i.test(String(s.title || ""))));
  ok(`${f}: every step code is a 2-letter agent code`, wf.steps.every((s) => /^[A-Z]{2}$/.test(s.code || "")));
}
ok("unmade.workflow.json and unmade-pitch.workflow.json are identical", read(WF_FILES[0]) === read(WF_FILES[1]));

// ---------- (a) the stage opens headless ----------
const chrome = process.env.CHROME || ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"].find((c) => spawnSync("which", [c]).status === 0);
for (const f of JS_FILES) { const r = spawnSync(process.execPath, ["--check", f]); ok(`(a) ${f} parses (node --check)`, r.status === 0, String(r.stderr || "").split("\n")[0]); }
if (!chrome) {
  note("(a) headless Chrome not found: SKIP the render check; only the node parse of the workflow and the scene files ran");
} else {
  const root = process.cwd();
  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".hdr": "application/octet-stream", ".glb": "model/gltf-binary", ".mp4": "video/mp4" };
  const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split("?")[0]); const p = path.join(root, u); if (!p.startsWith(root) || !existsSync(p)) { s.writeHead(404); return s.end(); }
    try { s.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); s.end(readFileSync(p)); } catch { s.writeHead(404); s.end(); } });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const port = srv.address().port;
  for (const env of ["unmade", "unmade-pitch"]) {
    const url = `http://127.0.0.1:${port}/test-unmade-v2-harness.html?env=${env}`;
    const out = await new Promise((res) => { const c = spawn(chrome, ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--virtual-time-budget=30000", "--dump-dom", url]); let b = ""; c.stdout.on("data", (d) => (b += d)); c.on("close", () => res(b)); setTimeout(() => { try { c.kill(); } catch {} }, 120000); });
    const m = /<pre id="result">([\s\S]*?)<\/pre>/.exec(out); let r = null; try { r = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")); } catch {}
    ok(`(a) ${env} world opens headless in Chrome with no errors`, !!r && r.ok === true && r.frames === 30, r ? (r.errors || []).join(" ; ").slice(0, 300) || `${r.frames} frames, ${r.meshes} meshes` : "no result");
    const titles = r ? r.stations.map((s) => s.split(" | ")[1]) : [];
    ok(`(a) ${env}: 12 stations in order, THE DEAL first at the entrance`, JSON.stringify(titles) === JSON.stringify(STATIONS), titles.join(" | "));
    const stopK = r ? r.stations.filter((s) => /^STOP/.test(s)).map((s) => s.slice(7, 9)).join(",") : "";
    ok(`(a) ${env}: stop gates drawn at 01, 07, 08, 12`, stopK === "01,07,08,12", stopK);
    ok(`(a) ${env}: 4 lit zones labelled`, r && r.zoneLabels.map((s) => s.split(" | ")[1]).join(",") === "WIN,THINK,DECIDE,SHIP", r && r.zoneLabels.join(" ; "));
  }
  srv.close();
}

// ---------- (b) no spend-stop / G3 / Go gate text in the UNMADE files ----------
const GATE_RX = /Spend Gate|\bG3\b|\bGo\b/g;
const scan = (files, rx) => files.flatMap((f) => read(f).split("\n").map((l, i) => ({ f, n: i + 1, l })).filter((x) => { rx.lastIndex = 0; return rx.test(x.l); }));
const bHits = scan([...WF_FILES, ...JS_FILES, ...KN_FILES], GATE_RX);
ok("(b) no 'Spend Gate', 'G3' or 'Go' text in the UNMADE pipeline files", bHits.length === 0, bHits.map((h) => `${h.f}:${h.n}`).join(", "));
const OTHER = ["vendor/env/unmade.js.new-me3dall", "knowledge/unmade/sops-mizan-v2.md", "knowledge/unmade/MZ-contract-v2.md", "knowledge/unmade/mizan-role-update-v2.md",
  "contracts/unmade/_pipeline.md", "contracts/unmade/_sops.md", "contracts/unmade/_raci.md", "contracts/unmade/unmade-raci.csv", "contracts/unmade/EG.md", "contracts/unmade/roles/PR.md",
  "contracts/unmade/UNMADE-Operating-Pack-v1.0.md", "brain.mjs", "higgsfield.mjs", "creditgate.mjs", "hamza.mjs", "roster.json"].filter(existsSync);
for (const f of OTHER) { const h = scan([f], GATE_RX); if (h.length) note(`(b) outside this commit, still names the old stops: ${f} (${h.length} lines: ${h.slice(0, 6).map((x) => x.n).join(",")}${h.length > 6 ? ",…" : ""})`); }

// ---------- (c) no price / quote / invoice / currency / cost text in the UNMADE client outputs ----------
const PRICE_RX = /\b(price[sd]?|pricing|quotes?|quotation|invoices?|invoiced|currency|costs?|costed|budgets?|deposit|USD|EGP|SAR|AED)\b|US\$|\$\s?\d|£|€/i;
const cHits = [];
for (const f of WF_FILES) {
  const wf = JSON.parse(read(f));
  wf.stages.forEach((s) => ["name", "client_output", "stop", "gate", "note"].forEach((k) => { if (s[k] && PRICE_RX.test(s[k])) cHits.push(`${f} stage ${s.code}.${k}: ${s[k]}`); }));
  wf.steps.forEach((s, i) => { const t = `${s.title} ${s.detail}`; if (PRICE_RX.test(t)) cHits.push(`${f} step ${i + 1}: ${t.match(PRICE_RX)[0]}`); });
  wf.gates.forEach((g) => { const t = `${g.name} ${g.passes_when} ${g.if_not || ""}`; if (PRICE_RX.test(t)) cHits.push(`${f} gate ${g.id}: ${t.match(PRICE_RX)[0]}`); });
}
for (const f of JS_FILES) { const m = /var SNAME = \{[\s\S]*?\};/.exec(read(f)); if (!m) cHits.push(`${f}: SNAME not found`); else if (PRICE_RX.test(m[0])) cHits.push(`${f} station titles: ${m[0].match(PRICE_RX)[0]}`); }
{ const rows = read("knowledge/unmade/stations-v2.md").split("\n").filter((l) => /^\| \d{2} \|/.test(l)); 
  ok("(c) stations-v2.md lists 12 stations", rows.length === 12, rows.length + " rows");
  rows.forEach((l) => { const c = l.split("|")[4] || ""; if (PRICE_RX.test(c)) cHits.push(`stations-v2.md client output ${l.slice(2, 4)}: ${c.trim()}`); }); }
ok("(c) no price, quote, invoice, currency or cost text in any UNMADE client output (stages, steps, gates, station titles, stations-v2 client column)", cHits.length === 0, cHits.join(" ; "));

// ---------- (d) exactly one A per RACI row ----------
{ const lines = read("knowledge/unmade/raci-v2.csv").trim().split("\n");
  const parse = (l) => { const out = []; let cur = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === "," && !q) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out; };
  const hdr = parse(lines[0]); const bad = [];
  lines.slice(1).forEach((l) => { const r = parse(l); if (r.length !== hdr.length) bad.push(r[0] + " (columns " + r.length + ")"); const a = r.slice(3).filter((c) => /^A/.test(c)).length; if (a !== 1) bad.push(`${r[0]} (${a} A)`); });
  ok(`(d) raci-v2.csv: exactly one A in each of ${lines.length - 1} rows`, bad.length === 0, bad.join(", "));
  const st = new Set(lines.slice(1).map((l) => parse(l)[1]).filter((s) => /^\d{2} /.test(s)));
  ok("(d) raci-v2.csv: UNMADE rows use the 12 station names only", [...st].every((s) => STATIONS.includes(s)) && STATIONS.every((s) => st.has(s)), [...st].join(" | "));
  const gone = lines.filter((l) => /\bS1[35]\b|Spend|\bG3\b|before Go|Invoice and collection/.test(l));
  ok("(d) raci-v2.csv: the spend-stop, draft-clip and invoice rows are gone", gone.length === 0, gone.map((l) => l.split(",")[0]).join(","));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
