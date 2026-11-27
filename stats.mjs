// stats.mjs - per-agent numbers for the stage cards, counted only from files in the receipts folder.
// Nothing is estimated. An agent with no runs shows zeros.
import { readdirSync, readFileSync, existsSync } from "node:fs";

const DAY = 86400000;
const tsFromId = (id) => { const m = String(id).match(/-(\d{12,})$/); return m ? Number(m[1]) : null; };

export function computeStats(dir, roster, { includeStub = false, days = 14, now = Date.now() } = {}) {
  const out = {};
  for (const a of roster.agents) out[a.code] = { tasks: 0, done: 0, blocked: 0, approved: 0, sentBack: 0, totalMs: 0, timed: 0,
                                                 avgMs: null, lastAt: null, days: Array(days).fill(0), approvalRate: null, stub: includeStub };
  if (!existsSync(dir)) return out;
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  const recs = [], decisions = [];
  for (const f of files) {
    let r; try { r = JSON.parse(readFileSync(`${dir}/${f}`, "utf8")); } catch { continue; }
    if (f.startsWith("APPROVAL-") || f.startsWith("SENTBACK-")) { decisions.push({ kind: f.startsWith("APPROVAL-") ? "approved" : "sentBack", chain: r.chain_id }); continue; }
    if (!includeStub && r.stub) continue;
    if (f.startsWith("BLOCKED-")) { const s = out[r.code]; if (s) { s.blocked++; s.tasks++; } continue; }
    recs.push(r);
  }
  const chainAgents = new Map();
  const codeOf = (r) => String(r.receipt_id).split("-")[0];
  for (const r of recs) {
    const code = codeOf(r), s = out[code];
    if (!s) continue;
    if (String(r.chain_id || "").startsWith("ROLL-")) continue; // roll calls are not work
    s.tasks++; s.done++;
    const t = tsFromId(r.receipt_id);
    if (t) {
      s.lastAt = Math.max(s.lastAt || 0, t);
      const ago = Math.floor((now - t) / DAY);
      if (ago >= 0 && ago < days) s.days[days - 1 - ago]++;
    }
    if (typeof r.duration_ms === "number") { s.totalMs += r.duration_ms; s.timed++; }
    if (r.chain_id) { if (!chainAgents.has(r.chain_id)) chainAgents.set(r.chain_id, new Set()); chainAgents.get(r.chain_id).add(code); }
  }
  for (const d of decisions) for (const code of chainAgents.get(d.chain) || []) out[code][d.kind]++;
  for (const s of Object.values(out)) {
    s.avgMs = s.timed ? Math.round(s.totalMs / s.timed) : null;
    s.approvalRate = s.approved + s.sentBack ? s.approved / (s.approved + s.sentBack) : null;
    s.lastAt = s.lastAt ? new Date(s.lastAt).toISOString() : null;
    delete s.totalMs; delete s.timed;
  }
  return out;
}

// Reads the role paragraph and the first deliverable-style list from a contract file.
export function contractSummary(text) {
  if (!text) return { summary: null, delivers: [] };
  const role = (text.match(/\n1\. ROLE\n([\s\S]*?)\n\n/) || [])[1] || "";
  const summary = role.split(/(?<=\.)\s+/).slice(0, 2).join(" ").trim() || null;
  const sections = text.split(/\n(?=\d+\. [A-Z][A-Z ,&-]+\n)/);
  const pick = sections.find((s) => /^\d+\. (DELIVERABLES|CONCEPT DELIVERABLE|AUDIT CHECKLIST|WHAT ZEBDA LOGS|INTERACTION STANDARD|STANDARDS|MOTION STANDARDS|DISPATCH RULES|VOICE RULES|CLIENT BRAND PACKAGE|EVIDENCE RULES|HOUSE SYSTEM|WHAT DRIVER RETURNS|CLIENT REGISTER|MEDIA PREPARATION RECORD)/.test(s));
  const listy = (sec) => sec && sec.split("\n").slice(1).some((l) => /^(\d+\.|-)\s/.test(l));
  const chosen = listy(pick) ? pick : sections.slice(1).find(listy);
  const delivers = chosen ? chosen.split("\n").slice(1).filter((l) => /^(\d+\.|-)\s/.test(l)).slice(0, 4)
    .map((l) => l.replace(/^(\d+\.|-)\s*/, "").split(/[:.]/)[0].trim()).filter(Boolean) : [];
  return { summary, delivers: delivers.map((d) => (d.length > 60 ? d.slice(0, 57).trim() + "..." : d)), steps: sopSteps(text) };
}
// 27 Nov 2026: the agent's SOP as a step list for the stage progress view: the contract's operating loop, else its main deliverables or checklist section, in order.
export function sopSteps(text) {
  if (!text) return [];
  const parts = text.split(/\n(?=\d+[A-Z]?\. [A-Z][A-Z0-9 ,&\/()'-]+\n)/), head = (p) => p.split("\n")[0];
  const clip = (d) => (d.length > 70 ? d.slice(0, 67).trim() + "..." : d);
  const items = (sec) => sec ? sec.split("\n").slice(1).filter((l) => /^(\d+[.)]|-)\s/.test(l)).map((l) => l.replace(/^(\d+[.)]|-)\s*/, "").split(/:|\.\s/)[0].trim()).filter(Boolean) : [];
  const fields = (sec) => { const m = sec && sec.split("\n")[1] && sec.split("\n")[1].match(/:\s*(.+)$/); if (!m) return [];
    return m[1].split(/\.\s|\.$/)[0].split(/,\s*(?:and\s+)?|\s+and\s+/).map((x) => x.trim()).filter((x) => x && x.length < 80).map((x) => x[0].toUpperCase() + x.slice(1)); };
  const lists = [/OPERATING LOOP/, /^\d+\. (DELIVERABLES|CONCEPT DELIVERABLE)$/, /AUDIT CHECKLIST|WHAT ZEBDA LOGS|CLIENT BRAND PACKAGE|BRIEF INTAKE/];
  for (const re of lists) { const it = items(parts.find((p) => re.test(head(p)))); if (it.length >= 2) return it.slice(0, 10).map(clip); }
  for (const p of parts) if (/RECORD|RETURNS|DELIVERABLE FORMAT|WHAT .* RECEIVES/.test(head(p))) { const f = fields(p); if (f.length >= 3) return f.slice(0, 10).map(clip); }
  for (const re of [/DISPATCH RULES|STANDARDS|INTERACTION STANDARD|HOUSE SYSTEM|RULES/]) { const it = items(parts.find((p) => re.test(head(p)))); if (it.length >= 2) return it.slice(0, 10).map(clip); }
  return [];
}
