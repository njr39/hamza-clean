// agent-report.mjs (30 Nov 2026, 39): on WhatsApp 39 names an agent (or "team") and Hamza sends back ONE image:
// a one-page technical report: state, stoppers, what is waiting on 39, numbers, last runs, next move.
// Facts only from the ledger, the receipts and the stage events. Tool and vendor names never appear on the page.
// Served like the idea PDFs: /d/<token> (a page that previews in WhatsApp) and /d/<token>.png (the image). Unguessable links only.
import { writeFileSync, mkdirSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import path from "node:path";
import { findChrome } from "./deck.mjs";

export const REPORT_DIR = path.resolve(process.env.CEREBRO_WORK || "workspace", "_demo");
const FONTS = path.resolve(process.env.CEREBRO_FONTS || "assets/fonts");
const TZ = "Africa/Cairo";
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const lc = (s) => String(s || "").replace(/^([A-Z])(?![A-Z])/, (c) => c.toLowerCase()).replace(/^cerebro/i, "Cerebro");
const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const hhmm = (t) => t ? new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(t)) : "";
const dayTime = (t) => t ? new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(t)) : "never";
const ago = (t, now) => { if (!t) return "never"; const m = Math.round((now - new Date(t).getTime()) / 60000); return m < 60 ? `${Math.max(m, 0)}m ago` : m < 2880 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };

// House names only (39, 30 Nov 2026): no tool or vendor name ever reaches the page.
export function houseWords(s) {
  return String(s || "")
    .replace(/higgsfield|higgs field|lovart|midjourney|runway|kling|veo|sora|flux|nano banana|seedance|seedream|ideogram|leonardo/gi, "Maadi")   // every visual generation tool is Maadi
    .replace(/claude code|claude|anthropic|openai|gpt-?\d*|grok|x\.ai|xai|elevenlabs|eleven labs|playwright|chrome|tailscale/gi, "the engine")
    .replace(/\bthe mac\b|\bmacbook[\w ]*|\bmac\b/gi, "Cerebro")
    .replace(/\bapi (error|server)\b/gi, "connection").replace(/\bapi\b/gi, "service")
    .replace(/https?:\/\/\S+/g, "").replace(/\{[^}]*\}/g, "").replace(/\s+/g, " ").trim();
}
// One plain stopper per raw error, so repeated failures group together.
export function plainStopper(msg) {
  const m = String(msg || "");
  const reset = (m.match(/resets?\s+([0-9:apm ]+(?:\([^)]*\))?)/i) || [])[1];
  if (/weekly limit|usage limit|hit your .{0,20}limit|rate.?limit/i.test(m)) return { key: "limit", text: "Engine hit its usage limit" + (reset ? ` (resets ${reset.replace(/\s*\(.*\)/, "").trim()} Cairo)` : ""), fix: `Resume after the reset${reset ? " at " + reset.replace(/\s*\(.*\)/, "").trim() : ""}, then say: continue.` };
  if (/ENOTFOUND|can't reach|cannot reach|ECONN|EAI_AGAIN|fetch failed|network|offline/i.test(m)) return { key: "net", text: "Cerebro lost the internet mid-task", fix: "Check Cerebro's connection, then say: continue." };
  if (/\b402\b|credits|spending.?limit|billing|quota/i.test(m)) return { key: "credits", text: "A paid engine is out of credits", fix: "Top up the engine credits, then say: continue." };
  if (/\b401\b|\b403\b|unauthori[sz]ed|invalid.{0,10}key|forbidden/i.test(m)) return { key: "key", text: "A key on Cerebro needs renewing", fix: "Renew the key on Cerebro, then say: continue." };
  if (/timed? ?out|timeout|took too long/i.test(m)) return { key: "time", text: "The run ran out of time", fix: "Split the task smaller, or say: continue." };
  if (/no.?sources|no files|nothing to read/i.test(m)) return { key: "src", text: "No source files to work from", fix: "Attach the files or name the Drive folder." };
  if (/\bhold\b|approv|needs? (tarek|39)|waiting (for|on) (tarek|39)/i.test(m)) return { key: "you", text: "Waiting on your decision", fix: "Reply approve, or tell him what to change." };
  const t = clip(houseWords(m.replace(/^error:\s*/i, "")), 90) || "Stopped without a reason";
  return { key: "other:" + t.toLowerCase().slice(0, 40), text: t, fix: "Ask him what he needs, then say: continue." };
}

// Durable stoppers from the receipts folder (BLOCKED-<code>-<ms>.json), newest first. One folder read for the whole team.
export function blockersAll({ dir = "receipts", days = 7, now = Date.now() } = {}) {
  const by = new Map(); if (!existsSync(dir)) return by;
  for (const f of readdirSync(dir)) { const m = f.match(/^BLOCKED-([A-Z0-9]+)-(\d{12,})\.json$/); if (!m) continue;
    const t = Number(m[2]); if (now - t > days * 864e5) continue;
    let r; try { r = JSON.parse(readFileSync(path.join(dir, f), "utf8")); } catch { continue; } if (r.stub) continue;
    if (!by.has(m[1])) by.set(m[1], []); by.get(m[1]).push({ at: t, task: clip(houseWords(firstTaskLine(r.task)), 110), raw: r.message || r.reason || r.error || "" }); }
  for (const l of by.values()) l.sort((a, b) => b.at - a.at);
  return by;
}
export function blockersFor(code, opts = {}) { return blockersAll(opts).get(code) || []; }
const firstTaskLine = (t) => String(t || "").replace(/^tarek's brief:\s*/i, "").split(/\n\s*\n|\[Room style|\[from 39/)[0].trim();
export function groupStoppers(list) {
  const g = new Map();
  for (const b of list) { const p = plainStopper(b.raw || b.why); const k = p.key;
    if (!g.has(k)) g.set(k, { ...p, count: 0, last: 0, task: b.task || "" }); const x = g.get(k); x.count++; if ((b.at || 0) > x.last) { x.last = b.at || 0; x.task = b.task || x.task; } }
  return [...g.values()].sort((a, b) => b.last - a.last);
}

// ---------- the model: everything on the page, worked out before any HTML ----------
export function agentModel({ agent, crew, stoppers, waiting, analysis, now = Date.now() }) {
  const n = crew.numbers || {};
  const recent = (crew.recent || []).slice(0, 5);
  const lastDone = Math.max(0, ...(crew.recent || []).filter((t) => t.state === "done" && t.finished).map((t) => new Date(t.finished).getTime()), n.last ? new Date(n.last).getTime() : 0);
  const blockedRecently = stoppers.filter((s) => now - s.last < 864e5 && s.last > lastDone);   // a stop counts only if nothing finished after it
  const state = crew.now ? "WORKING" : waiting.length ? "WAITING ON 39" : blockedRecently.length ? "BLOCKED" : "FREE";
  const tone = state === "WORKING" ? "cyan" : state === "FREE" ? "ice" : state === "BLOCKED" ? "red" : "amber";
  const runs = (n.done || 0) + (n.blocked || 0);
  const successPct = runs ? Math.round(((n.done || 0) / runs) * 100) : null;
  const approvalPct = n.approval_rate == null ? null : Math.round(n.approval_rate * 100);
  let diagnosis;
  if (state === "WORKING") diagnosis = `Running since ${hhmm(crew.now.since)}. ${crew.now.steps && crew.now.steps.length ? "Last step: " + clip(houseWords(crew.now.steps[crew.now.steps.length - 1].text || crew.now.steps[crew.now.steps.length - 1]), 90) + "." : ""}`;
  else if (stoppers.length === 1) diagnosis = `${stoppers[0].count} stop${stoppers[0].count > 1 ? "s" : ""} this week, one cause: ${lc(stoppers[0].text)}.`;
  else if (stoppers.length) { const tot = stoppers.reduce((s, x) => s + x.count, 0); diagnosis = `${tot} stops this week from ${stoppers.length} causes. Newest: ${lc(stoppers[0].text)}.${blockedRecently.length ? "" : " He recovered and finished work after it."}`; }
  else if (runs) diagnosis = `${n.done || 0} finished runs, no stops this week.`;
  else diagnosis = "No runs on record yet.";
  let next;
  if (waiting.length) next = `Your approve on: ${clip(houseWords(firstTaskLine(waiting[0].task)), 80)}.`;
  else if (state === "BLOCKED") next = blockedRecently[0].fix;
  else if (state === "WORKING") next = "Nothing needed from you. He reports when done.";
  else next = `Free. Give ${crew.name} a task.`;
  return {
    kind: "agent", now, code: crew.code, name: crew.name, role: clip(houseWords(crew.role), 120), summary: clip(houseWords(crew.summary || ""), 220),
    state, tone, diagnosis: houseWords(diagnosis), next: houseWords(next), analysis: analysis ? clip(houseWords(analysis), 260) : "",
    current: crew.now ? { task: clip(houseWords(firstTaskLine(crew.now.task)), 140), since: crew.now.since } : null,
    numbers: { tasks: n.tasks || 0, done: n.done || 0, blocked: n.blocked || 0, approved: n.approved || 0, sentBack: n.sent_back || 0,
      successPct, approvalPct, avgMin: n.avg_minutes, last: n.last, days: Array.isArray(n.days) ? n.days : [] },
    stoppers: stoppers.slice(0, 4), waiting: waiting.slice(0, 3).map((w) => ({ task: clip(houseWords(firstTaskLine(w.task)), 100), id: w.chain_id })),
    recent: recent.map((t) => ({ task: clip(houseWords(firstTaskLine(t.task)), 80) || "Untitled run", state: t.state, at: t.finished })),
    delivers: (crew.delivers || []).slice(0, 4).map((d) => clip(houseWords(d), 60)),
  };
}
export function teamModel({ rows, waitingCount, now = Date.now(), analysis }) {
  const rank = { "BLOCKED": 0, "WAITING ON 39": 1, "WORKING": 2, "FREE": 3 };
  const all = rows.map((r) => ({ ...r, stopTxt: r.stoppers[0] ? r.stoppers[0].text : "" })).sort((a, b) => (rank[a.state] ?? 3) - (rank[b.state] ?? 3) || b.blocked7 - a.blocked7 || b.done14 - a.done14);
  const working = all.filter((r) => r.state === "WORKING"), blocked = all.filter((r) => r.state === "BLOCKED"), waitingOn = all.filter((r) => r.state === "WAITING ON 39");
  const causes = new Map(); for (const r of all) for (const s of r.stoppers) { const c = causes.get(s.key) || { text: s.text, fix: s.fix, count: 0, agents: new Set() }; c.count += s.count; c.agents.add(r.name); causes.set(s.key, c); }
  const top = [...causes.values()].sort((a, b) => b.count - a.count).slice(0, 3).map((c) => ({ text: c.text, fix: c.fix, count: c.count, agents: [...c.agents].slice(0, 5) }));
  const done14 = all.reduce((s, r) => s + r.done14, 0);
  const tot = top.reduce((s, x) => s + x.count, 0);
  const diagnosis = top.length ? `${tot} stop${tot > 1 ? "s" : ""} this week across ${new Set(all.filter((r) => r.blocked7).map((r) => r.code)).size} agents. Biggest cause: ${lc(top[0].text)}.` : "No stops this week.";
  const live = blocked.map((r) => r.stoppers[0]).filter(Boolean);   // only what is blocking right now, not last week's stops
  const next = waitingCount ? `${waitingCount} job${waitingCount > 1 ? "s" : ""} waiting on your approve.` : live.length ? `${blocked.map((r) => r.name).slice(0, 3).join(", ")}: ${live[0].fix}` : working.length ? `Nothing needed from you. ${working.length} at work.` : "Nothing needed from you.";
  return { kind: "team", now, rows: all, working: working.length, blocked: blocked.length, waitingOn: waitingOn.length, waitingCount, done14, top,
    diagnosis, next, analysis: analysis ? clip(houseWords(analysis), 260) : "" };
}

// ---------- the page (1080 x 1920, Hamza's locked stage palette) ----------
const CSS = (fonts) => `
@font-face{font-family:Brand;src:url("file://${fonts}/JaapokkiSubtract-Regular.otf")}
@font-face{font-family:Inter;src:url("file://${fonts}/Inter-Variable-latin.woff2") format("woff2");font-weight:100 900}
@font-face{font-family:Inter;src:url("file://${fonts}/Inter-Variable-latin-ext.woff2") format("woff2");font-weight:100 900}
@font-face{font-family:Cairo;src:url("file://${fonts}/Cairo-Arabic-400.woff2") format("woff2");font-weight:400}
@font-face{font-family:Cairo;src:url("file://${fonts}/Cairo-Arabic-700.woff2") format("woff2");font-weight:700}
@font-face{font-family:Mono;src:url("file://${fonts}/JetBrainsMono-Regular.ttf")}
:root{--bg:#07121a;--surf:rgba(20,38,50,.88);--line:rgba(180,221,255,.22);--text:#eef4f7;--dim:#9fb3c2;--cyan:#5ee1ff;--ice:#b4ddff;--cobalt:#3a6fb0;--amber:#ffb454;--red:#ff7d86}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden;background:var(--bg)}
body{font-family:Inter,Cairo,sans-serif;color:var(--text);position:relative;-webkit-font-smoothing:antialiased}
.bgfx{position:absolute;inset:0;background:radial-gradient(900px 700px at 85% -5%,rgba(94,225,255,.16),transparent 60%),radial-gradient(800px 900px at -10% 105%,rgba(58,111,176,.28),transparent 60%),linear-gradient(180deg,#0a1924,#06111a)}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(180,221,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(180,221,255,.05) 1px,transparent 1px);background-size:60px 60px;mask-image:linear-gradient(180deg,#000 0,transparent 55%)}
.grain{position:absolute;inset:0;opacity:.07;background-image:repeating-radial-gradient(circle at 17% 32%,#fff 0 1px,transparent 1px 3px),repeating-radial-gradient(circle at 71% 63%,#fff 0 1px,transparent 1px 4px)}
.wrap{position:relative;padding:64px 64px 48px;height:100%;display:flex;flex-direction:column;gap:22px}
.top{display:flex;justify-content:space-between;align-items:center}
.brand{font-family:Brand;font-size:44px;letter-spacing:.06em;color:var(--ice)}
.meta{font-family:Mono;font-size:20px;color:var(--dim);text-align:right;line-height:1.5}
.kicker{font-family:Mono;font-size:20px;letter-spacing:.24em;color:var(--dim);text-transform:uppercase}
.hero{display:flex;gap:34px;align-items:flex-end}
.code{font-family:Mono;font-size:132px;line-height:.82;color:transparent;-webkit-text-stroke:2px var(--ice);letter-spacing:-.02em}
.name{font-size:84px;font-weight:800;letter-spacing:-.03em;line-height:.95}
.role{font-size:26px;color:var(--dim);margin-top:12px;line-height:1.3;max-width:760px}
.state{display:inline-flex;align-items:center;gap:14px;font-family:Mono;font-size:26px;letter-spacing:.14em;padding:12px 22px;border:1px solid currentColor;border-radius:999px}
.state i{width:14px;height:14px;border-radius:50%;background:currentColor;box-shadow:0 0 18px currentColor}
.cyan{color:var(--cyan)}.ice{color:var(--ice)}.amber{color:var(--amber)}.red{color:var(--red)}
.card{background:var(--surf);border:1px solid var(--line);border-radius:28px;padding:26px 32px;backdrop-filter:blur(20px)}
.diag{font-size:38px;font-weight:600;line-height:1.18;letter-spacing:-.01em}
.diag small{display:block;font-size:24px;font-weight:400;color:var(--dim);margin-top:14px;line-height:1.4}
.row{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
.stat .v{font-family:Mono;font-size:58px;line-height:1;color:var(--ice)}.stat .v small{font-size:28px;color:var(--dim)}
.stat .l{font-size:20px;color:var(--dim);margin-top:10px;letter-spacing:.06em;text-transform:uppercase}
.two{display:grid;grid-template-columns:1.25fr 1fr;gap:18px}
h3{font-family:Mono;font-size:20px;letter-spacing:.22em;color:var(--dim);text-transform:uppercase;font-weight:400;margin-bottom:20px;display:flex;justify-content:space-between}
.stop{display:grid;grid-template-columns:60px 1fr;gap:16px;padding:13px 0;border-top:1px solid var(--line)}
.stop:first-of-type{border-top:0;padding-top:0}
.stop .n{font-family:Mono;font-size:40px;color:var(--red);line-height:1}
.stop .t{font-size:27px;font-weight:600;line-height:1.2}.stop .f{font-size:21px;color:var(--dim);margin-top:6px;line-height:1.35}
.empty{font-size:26px;color:var(--dim)}
.spark{display:flex;align-items:flex-end;gap:7px;height:130px;margin-top:6px}
.spark b{flex:1;background:linear-gradient(180deg,var(--cyan),rgba(94,225,255,.15));border-radius:6px 6px 2px 2px;min-height:4px}
.axis{display:flex;justify-content:space-between;font-family:Mono;font-size:17px;color:var(--dim);margin-top:10px}
.ring{display:flex;gap:26px;align-items:center;margin-top:24px}
.ring .t{font-size:21px;color:var(--dim);line-height:1.4}.ring .t b{color:var(--text);font-weight:600}
.log{display:flex;flex-direction:column;gap:12px}
.log div{display:grid;grid-template-columns:28px 1fr auto;gap:16px;align-items:center;font-size:23px;line-height:1.25}
.log i{width:14px;height:14px;border-radius:50%;justify-self:center}
.log span{font-family:Mono;font-size:18px;color:var(--dim)}
.next{border-color:rgba(94,225,255,.5);display:grid;grid-template-columns:auto 1fr;gap:26px;align-items:center}
.next .k{font-family:Mono;font-size:22px;letter-spacing:.2em;color:var(--cyan)}
.next .v{font-size:34px;font-weight:600;line-height:1.2}
.foot{margin-top:auto;display:flex;justify-content:space-between;font-family:Mono;font-size:18px;color:var(--dim);letter-spacing:.08em}
.trow{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 10px}
.tm{display:grid;grid-template-columns:10px 34px 1fr auto;gap:9px;align-items:center;padding:6px 12px;border:1px solid var(--line);border-radius:14px;background:rgba(20,38,50,.6)}
.tm i{width:10px;height:10px;border-radius:50%}
.tm .c{font-family:Mono;font-size:16px;color:var(--dim)}.tm .nm{font-size:19px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tm .x{font-family:Mono;font-size:16px;color:var(--dim);white-space:nowrap}
`;
const dot = (state) => ({ "WORKING": "var(--cyan)", "BLOCKED": "var(--red)", "WAITING ON 39": "var(--amber)", "FREE": "rgba(180,221,255,.35)", done: "var(--cyan)", blocked: "var(--red)", working: "var(--amber)" }[state] || "rgba(180,221,255,.35)");
function ringSVG(pct, label) {
  const r = 54, c = 2 * Math.PI * r, v = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  return `<svg width="140" height="140" viewBox="0 0 140 140"><circle cx="70" cy="70" r="${r}" fill="none" stroke="rgba(180,221,255,.14)" stroke-width="12"/>
<circle cx="70" cy="70" r="${r}" fill="none" stroke="#5ee1ff" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(c * v / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 70 70)"/>
<text x="70" y="78" text-anchor="middle" font-family="Mono" font-size="30" fill="#eef4f7">${pct == null ? "—" : pct + "%"}</text></svg>`;
}
function sparkHTML(days) {
  const d = days.length ? days : Array(14).fill(0), mx = Math.max(1, ...d);
  return `<div class="spark">${d.map((x) => `<b style="height:${Math.max(3, Math.round((x / mx) * 100))}%;opacity:${x ? 1 : .25}"></b>`).join("")}</div><div class="axis"><span>14 days ago</span><span>peak ${mx}/day</span><span>today</span></div>`;
}
const head = (m, title) => `<div class="top"><div class="brand">HAMZA</div><div class="meta">${esc(title)}<br>${esc(dayTime(m.now))} CAIRO</div></div>`;
const foot = (m) => `<div class="foot"><span>FROM THE LEDGER AND RECEIPTS ON CEREBRO</span><span>CONFIDENTIAL · 39</span></div>`;

export function reportHTML(m) {
  const body = m.kind === "team" ? teamBody(m) : agentBody(m);
  return `<!doctype html><html><head><meta charset="utf-8"><title>HAMZA report</title><style>${CSS(FONTS)}</style></head><body><div class="bgfx"></div><div class="grid"></div><div class="grain"></div><div class="wrap">${body}</div></body></html>`;
}
function agentBody(m) {
  const N = m.numbers;
  const stops = m.stoppers.length ? m.stoppers.map((s) => `<div class="stop"><div class="n">${s.count}×</div><div><div class="t">${esc(s.text)}</div><div class="f">${esc(s.fix)} Last: ${esc(dayTime(s.last))}${s.task ? " · " + esc(clip(s.task, 50)) : ""}</div></div></div>`).join("")
    : `<div class="empty">No stoppers in the last 7 days.</div>`;
  const wait = m.waiting.map((w) => `<div class="stop"><div class="n amber">!</div><div><div class="t">${esc(w.task)}</div><div class="f">Waiting on your approve · ${esc(w.id)}</div></div></div>`).join("");
  const log = m.recent.length ? m.recent.map((t) => `<div><i style="background:${dot(t.state)}"></i>${esc(t.task)}<span>${esc(t.state === "done" ? (t.at ? ago(t.at, m.now) : "done") : t.state)}</span></div>`).join("") : `<div class="empty">No runs on record yet.</div>`;
  return `${head(m, "AGENT REPORT · " + m.code)}
<div class="hero"><div class="code">${esc(m.code)}</div><div><div class="name">${esc(m.name)}</div><div class="role">${esc(m.role)}</div></div></div>
<div><span class="state ${m.tone}"><i></i>${esc(m.state)}</span></div>
<div class="card"><div class="diag">${esc(m.diagnosis)}${m.current ? `<small>Now: ${esc(m.current.task)}</small>` : ""}${m.analysis ? `<small>Hamza: ${esc(m.analysis)}</small>` : ""}</div></div>
<div class="row">
 <div class="card stat"><div class="v">${N.done}</div><div class="l">Finished</div></div>
 <div class="card stat"><div class="v ${N.blocked ? "red" : ""}">${N.blocked}</div><div class="l">Stopped</div></div>
 <div class="card stat"><div class="v">${N.avgMin == null ? "—" : N.avgMin}<small>${N.avgMin == null ? "" : "m"}</small></div><div class="l">Avg run</div></div>
 <div class="card stat"><div class="v">${N.approved}<small>/${N.approved + N.sentBack}</small></div><div class="l">Approved</div></div>
</div>
<div class="two">
 <div class="card"><h3><span>Stoppers · 7 days</span><span>${m.stoppers.reduce((s, x) => s + x.count, 0)}</span></h3>${wait}${stops}</div>
 <div class="card"><h3><span>Output · 14 days</span><span>${N.days.reduce((s, x) => s + x, 0)}</span></h3>${sparkHTML(N.days)}
  <div class="ring">${ringSVG(N.successPct)}<div class="t"><b>Run success</b><br>${N.done} of ${N.done + N.blocked} runs finished.<br>Last active ${esc(ago(N.last, m.now))}.</div></div></div>
</div>
<div class="card"><h3><span>Last runs</span><span>${m.recent.length}</span></h3><div class="log">${log}</div></div>
<div class="card next"><div class="k">NEXT MOVE</div><div class="v">${esc(m.next)}</div></div>
${foot(m)}`;
}
function teamBody(m) {
  const rows = m.rows.map((r) => `<div class="tm"><i style="background:${dot(r.state)}"></i><span class="c">${esc(r.code)}</span><span class="nm">${esc(r.name)}</span><span class="x">${r.done14}${r.blocked7 ? ` · <b class="red">${r.blocked7}</b>` : ""}</span></div>`).join("");
  const top = m.top.length ? m.top.map((c) => `<div class="stop"><div class="n">${c.count}×</div><div><div class="t">${esc(c.text)}</div><div class="f">${esc(c.fix)} Hit: ${esc(c.agents.join(", "))}</div></div></div>`).join("") : `<div class="empty">No stoppers in the last 7 days.</div>`;
  return `${head(m, "TEAM REPORT · " + m.rows.length + " AGENTS")}
<div class="kicker">The whole house</div>
<div class="name" style="font-size:88px">Team status</div>
<div class="card"><div class="diag">${esc(m.diagnosis)}${m.analysis ? `<small>Hamza: ${esc(m.analysis)}</small>` : ""}</div></div>
<div class="row">
 <div class="card stat"><div class="v cyan">${m.working}</div><div class="l">Working</div></div>
 <div class="card stat"><div class="v ${m.blocked ? "red" : ""}">${m.blocked}</div><div class="l">Blocked</div></div>
 <div class="card stat"><div class="v ${m.waitingCount ? "amber" : ""}">${m.waitingCount}</div><div class="l">Waiting on 39</div></div>
 <div class="card stat"><div class="v">${m.done14}</div><div class="l">Runs · 14d</div></div>
</div>
<div class="card"><h3><span>Top stoppers · 7 days</span><span>${m.top.reduce((s, x) => s + x.count, 0)}</span></h3>${top}</div>
<div class="card" style="padding:24px 26px"><h3><span>Every agent · runs 14d · stops 7d</span><span>${m.rows.length}</span></h3><div class="trow">${rows}</div></div>
<div class="card next"><div class="k">NEXT MOVE</div><div class="v">${esc(m.next)}</div></div>
${foot(m)}`;
}

// ---------- render + serve ----------
function shoot(htmlFile, pngFile, timeoutMs = 60000) {
  const chrome = findChrome();
  if (!chrome) return Promise.resolve({ ok: false, reason: "No browser on Cerebro to draw the image." });
  const args = ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--allow-file-access-from-files",
    "--window-size=1080,1920", "--force-device-scale-factor=1", "--virtual-time-budget=3000", `--screenshot=${pngFile}`, "file://" + path.resolve(htmlFile)];
  return new Promise((resolve) => execFile(chrome, args, { timeout: timeoutMs }, (err) => resolve(existsSync(pngFile) ? { ok: true } : { ok: false, reason: String(err && err.message || "no image").slice(0, 160) })));
}
const sharePage = (tok, base, title) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)}</title><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="One-page report from Hamza">
<meta property="og:image" content="${esc(base)}/d/${tok}.png"><meta property="og:image:width" content="1080"><meta property="og:image:height" content="1920"><meta name="twitter:card" content="summary_large_image">
<style>html,body{margin:0;background:#07121a}img{display:block;width:100%;max-width:1080px;margin:0 auto}</style></head><body><img src="/d/${tok}.png" alt="${esc(title)}"></body></html>`;

export async function makeReport(model, { base = "" } = {}) {
  mkdirSync(REPORT_DIR, { recursive: true });
  const tok = randomBytes(16).toString("hex"), html = path.join(REPORT_DIR, tok + ".report.html"), png = path.join(REPORT_DIR, tok + ".png");
  writeFileSync(html, reportHTML(model));
  const r = await shoot(html, png, 90000);
  if (!r.ok) return { error: "The report image could not be drawn just now.", reason: r.reason };
  const title = model.kind === "team" ? "HAMZA · Team report" : `HAMZA · ${model.name} report`;
  writeFileSync(path.join(REPORT_DIR, tok + ".page.html"), sharePage(tok, base, title));
  return { ok: true, token: tok, file: png };
}
// /d/<token>.png -> the image; /d/<token> -> the preview page. Anything else under /d/ is not a report.
export function reportFile(urlPath) {
  const u = String(urlPath || "");
  let m = u.match(/^\/d\/([a-f0-9]{32})\.png$/); if (m) { const f = path.join(REPORT_DIR, m[1] + ".png"); return existsSync(f) ? { file: f, type: "image/png" } : null; }
  m = u.match(/^\/d\/([a-f0-9]{32})$/); if (m) { const f = path.join(REPORT_DIR, m[1] + ".page.html"); return existsSync(f) ? { file: f, type: "text/html; charset=utf-8" } : null; }
  return null;
}
