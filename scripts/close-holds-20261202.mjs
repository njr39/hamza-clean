// 2 Dec 2026, 11:29 Cairo. 39: "Close the nine stuck runs and keep only the Batch K review."
// Run ONLY while the brain is stopped (the brain rewrites holds.json from memory). Nothing is deleted:
// each run gets receipts/CLOSED-<chain>.json, its hold is removed, its register approval becomes "closed",
// its checkpoint shows "closed". Backups of holds.json and register.json are written first.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import path from "node:path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const P = (...a) => path.join(ROOT, ...a);
const KEEP = "CH-1796196669270";   // Align Shark Tank to Batch K: final review, kept for 39
const CLOSE = {
  "CH-1796141987498": "Remove red sphere: a stage fix sent down the campaign chain",
  "CH-1796174423854": "PP: UNMADE in Pitch Studio: already done",
  "CH-1796196762156": "Mount El Batron + UNMADE in Pitch Studio: already done",
  "CH-1796186029575": "'Stop the chain' order run as a job",
  "CH-1796088406549": "'Stop all re-dispatch' order run as a job",
  "CH-1796021592835": "Send upgrades to Karsa: duplicate",
  "CH-1796021043643": "Technical upgrades review: 18-shot image plan for a review job, not generated",
  "CH-1796183889829": "Route 1 PPM: Batch K (CH-1796017155161) is the only Shark Tank run",
  "CH-1795937767624": "Old Shark Tank run: superseded by Batch K",
};
try { const r = await fetch("http://127.0.0.1:8787/", { signal: AbortSignal.timeout(1500) }); if (r) { console.log("STOP: the brain is still running on 8787. Stop it first, then run this again."); process.exit(1); } } catch {}
const at = new Date().toISOString(), stamp = "close-20261202";
const HOLDS = P("deliverables/_ledger/holds.json"), REGF = P("deliverables/_register/register.json");
copyFileSync(HOLDS, HOLDS + ".bak-" + stamp); copyFileSync(REGF, REGF + ".bak-" + stamp);
const holds = JSON.parse(readFileSync(HOLDS, "utf8")), keep = [], closed = [];
for (const h of holds) {
  if (!CLOSE[h.id]) { keep.push(h); continue; }
  writeFileSync(P("receipts", `CLOSED-${h.id}.json`), JSON.stringify({ chain_id: h.id, decision: "closed", by: "Tarek", at, reason: CLOSE[h.id], gate: h.gateTitle || null, step: h.gateStep || null, last_receipt: h.lastReceipt, revision: h.revision, project: h.project, deleted: "nothing" }, null, 2));
  if (h.dir && existsSync(path.join(h.dir, "checkpoint.json"))) { try { const cp = JSON.parse(readFileSync(path.join(h.dir, "checkpoint.json"), "utf8")); cp.gate = { kind: "closed", reason: CLOSE[h.id], at }; cp.approve_does = null; cp.sendback_does = null; writeFileSync(path.join(h.dir, "checkpoint.json"), JSON.stringify(cp, null, 1)); } catch {} }
  closed.push(h.id);
}
writeFileSync(HOLDS, JSON.stringify(keep, null, 2));
const R = JSON.parse(readFileSync(REGF, "utf8")); let regN = 0;
for (const p of R.projects || []) for (const a of p.approvals || []) if (CLOSE[a.chain] && a.state === "waiting") { a.state = "closed"; a.decided = at; a.note = "Closed by Tarek, 2 Dec: " + CLOSE[a.chain]; regN++; }
writeFileSync(REGF, JSON.stringify(R, null, 1));
console.log(`Closed ${closed.length} runs (${regN} register approvals marked closed). Kept in holds: ${keep.map((h) => h.id).join(", ") || "none"}.`);
console.log(`Backups: holds.json.bak-${stamp}, register.json.bak-${stamp}. Receipts: receipts/CLOSED-<chain>.json. Now start the brain.`);
if (!keep.some((h) => h.id === KEEP)) console.log("Note: the Batch K review (" + KEEP + ") was not in holds.");
