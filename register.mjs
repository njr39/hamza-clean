// register.mjs - Hamza's project register: every project, its tasks, dates, files, approvals and activity.
// One JSON file on the Mac: deliverables/_register/register.json. Briefs and chains fill it by themselves;
// Tarek (stage or voice) can add tasks, dates and reminders, move tasks and change a project's details.
// Statuses (locked 16 Nov 2026): On track, Waiting on 39, Blocked, Stale. Stale = 7 days with no activity.
// Progress = accepted + delivered tasks / all tasks. No tasks = "No tasks yet", never 0%.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import path from "node:path";

export const STATUSES = ["On track", "Waiting on 39", "Blocked", "Stale"];
export const TASK_STATES = ["Received", "In progress", "Review", "Awaiting approval", "Accepted", "Blocked", "Delivered"];
export const DATE_KINDS = ["deadline", "shoot", "approval", "meeting", "reminder", "task"];
const STALE_MS = 7 * 86400e3;
const DAY = 86400e3;
// Names that group older briefs into one project. Editable in register.json ("aliases").
const SEED_ALIASES = [
  ["Madinat Masr (MNHD)", ["madinat masr", "madinet masr", "mnhd"]],
  ["MKY partnership", ["mky", "mkycommunications"]],
  ["HAMZA Shark Tank", ["shark tank", "sharktank"]],
  ["Benban", ["benban", "bnbn"]],
  ["UNMADE", ["unmade"]],
  ["NOJARA Studios", ["nojara studios", "nojara"]],
];

const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clip = (s, n = 300) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "project";
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, " ").trim();
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const AR_DAYS = ["الحد", "الاتنين", "التلات", "الاربع", "الخميس", "الجمعة", "السبت"];

// "2026-11-20", "today", "tomorrow", "friday", "next monday", "in 3 days", "بكره", "النهارده" -> "YYYY-MM-DD" (local time)
export function parseDate(s, now = new Date()) {
  const t = String(s || "").trim().toLowerCase();
  if (!t) return null;
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = t.match(/^(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?$/);
  if (m) { const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : now.getFullYear(); return `${y}-${pad(m[2])}-${pad(m[1])}`; }
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const add = (n) => ymd(new Date(base.getTime() + n * DAY));
  if (/^(today|tonight|النهارده|انهارده)$/.test(t)) return add(0);
  if (/^(tomorrow|بكره|بكرة)$/.test(t)) return add(1);
  if (/^(day after tomorrow|بعد بكره|بعد بكرة)$/.test(t)) return add(2);
  m = t.match(/^in (\d+) (day|days|week|weeks)$/); if (m) return add(+m[1] * (/week/.test(m[2]) ? 7 : 1));
  m = t.match(/^(next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/);
  let wd = m ? WEEKDAYS.indexOf(m[2]) : AR_DAYS.findIndex((d) => t.replace(/^يوم\s*/, "") === d);
  if (wd >= 0) { const diff = (wd - base.getDay() + 7) % 7; return add(diff || 7); }   // the next one ahead; "next friday" means the same
  const d = new Date(s); if (!isNaN(d)) return ymd(d);
  return null;
}
const parseTime = (s) => { const m = String(s || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i); if (!m) return null;
  let h = +m[1]; const mi = +(m[2] || 0); if (m[3]) { if (/pm/i.test(m[3]) && h < 12) h += 12; if (/am/i.test(m[3]) && h === 12) h = 0; }
  return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : null; };
const localISO = (date, time) => { const [y, mo, d] = date.split("-").map(Number); const [h, mi] = (time || "09:00").split(":").map(Number); return new Date(y, mo - 1, d, h, mi).toISOString(); };

export function makeRegister({ root, roster, send = () => {}, now = () => Date.now(), seed = true }) {
  const dir = path.join(root, "_register"), file = path.join(dir, "register.json");
  mkdirSync(dir, { recursive: true });
  const fresh = !existsSync(file);
  let R = { version: 1, projects: [], dates: [], aliases: Object.fromEntries(SEED_ALIASES), lastBrief: null };
  try { if (!fresh) R = { ...R, ...JSON.parse(readFileSync(file, "utf8")) }; } catch (e) { console.log("Register: could not read register.json, starting a new one (" + e.message + ")"); }
  let saveT = null, rev = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { const tmp = file + ".tmp"; writeFileSync(tmp, JSON.stringify(R, null, 1)); renameSync(tmp, file); } catch (e) { console.log("Register: save failed", e.message); } }, 300); };
  const changed = (project) => { rev++; save(); send({ type: "register", rev, project: project ? project.id : null }); };
  const agentName = (code) => (roster.agents.find((a) => a.code === code) || {}).name || code;
  const iso = () => new Date(now()).toISOString();
  const act = (p, text, at = iso()) => { p.activity.unshift({ at, text: clip(text, 240) }); p.activity.length = Math.min(p.activity.length, 120); p.last_activity = at; };

  // ---------- finding the project a piece of work belongs to ----------
  function byId(q) { const s = String(q || "").trim(); if (!s) return null; const n = norm(s);
    return R.projects.find((p) => p.id === s) || R.projects.find((p) => norm(p.name) === n) || R.projects.find((p) => p.client && norm(p.client) === n)
      || R.projects.find((p) => norm(p.name).startsWith(n) && n.length >= 3) || R.projects.find((p) => (p.aliases || []).some((a) => norm(a) === n))
      || (() => { const g = Object.entries(R.aliases || {}).find(([, ws]) => ws.some((w) => norm(w) === n)); return g ? R.projects.find((p) => p.name === g[0]) : null; })()
      || (n.length >= 3 ? R.projects.find((p) => (" " + norm(p.name) + " " + norm(p.client) + " ").includes(" " + n + " ")) : null) || null; }
  function aliasHit(text) {
    const t = " " + norm(text) + " "; let best = null;
    // named groups win in their listed order (Shark Tank before NOJARA), then any project name, earliest in the text
    for (const [name, words] of Object.entries(R.aliases || {})) if (words.some((w) => t.indexOf(" " + norm(w) + " ") >= 0)) return name;
    for (const p of R.projects) for (const w of [p.name, p.client, ...(p.aliases || [])].filter(Boolean)) { const k = norm(w); if (k.length < 3) continue; const i = t.indexOf(" " + k + " "); if (i >= 0 && (!best || i < best.i)) best = { i, name: p.name }; }
    return best ? best.name : null;
  }
  function nameFrom(text) {
    const s = String(text || "");
    let m = s.match(/^\s*Project:\s*(.+)$/mi); if (m) return { name: clip(m[1], 70), explicit: true };
    m = s.match(/^\s*Client:\s*(.+)$/mi); if (m) return { name: clip(m[1], 70), client: clip(m[1], 70) };
    const hit = aliasHit(s); if (hit) return { name: hit };
    const body = s.replace(/^.*?(brief|request)[^:]*:\s*/i, "").split("\n")[0];
    m = body.match(/\bfor ([A-Z][\w&.'-]*(?:\s+[A-Z(][\w&.()'-]*){0,4})/); if (m) return { name: clip(m[1].replace(/[,.;:]+$/, ""), 60) };
    let w = body.replace(/https?:\/\/(www\.)?/i, "").split(/\s+/).slice(0, 6).map((x) => x.replace(/[,.;:!?]+$/, ""));
    while (w.length > 2 && /^(for|in|of|on|to|the|a|an|and|with|about|me)$/i.test(w[w.length - 1])) w.pop();
    const nm = w.join(" ").replace(/\/+$/, ""); return { name: clip(nm.charAt(0).toUpperCase() + nm.slice(1), 60) || "Untitled project" };
  }
  function create({ name, client = null, summary = "", source = "brief", at = iso() }) {
    let id = slug(name), k = 2; while (R.projects.some((p) => p.id === id)) id = slug(name) + "-" + k++;
    const p = { id, name, client, owner: "Tarek", priority: "normal", due: null, drive: null, summary: clip(String(summary || "").replace(/^\s*(client brief|brief)\s*(\([^)]*\))?\s*:\s*/i, "").split(/\n(?:Project|Client|Email to):/)[0], 280), created: at, last_activity: at,
      status_override: null, need: null, archived: false, aliases: client ? [client, ...(client.match(/\(([^)]+)\)/) ? [client.match(/\(([^)]+)\)/)[1]] : [])] : [],
      chains: [], tasks: [], files: [], approvals: [], activity: [], source };
    R.projects.push(p); act(p, `Project opened: ${name}`, at); return p;
  }
  function resolve(text, { project, client, summary, at } = {}) {
    if (project) { const p = byId(project); if (p) return p; return create({ name: clip(project, 70), client: client || null, summary: summary || text, at }); }
    const f = nameFrom(client ? `Client: ${client}\n${text}` : text);
    return byId(f.name) || create({ name: f.name, client: f.client || null, summary: summary || text, at });
  }

  // ---------- status and progress ----------
  const liveTasks = (p) => p.tasks.filter((t) => !t.superseded);
  function progress(p) { const t = liveTasks(p); if (!t.length) return null; return Math.round(t.filter((x) => x.status === "Accepted" || x.status === "Delivered").length / t.length * 100); }
  function status(p) {
    if (p.archived) return "Archived";
    if (p.status_override && STATUSES.includes(p.status_override)) return p.status_override;
    const t = liveTasks(p);
    if (p.need || p.approvals.some((a) => a.state === "waiting")) return "Waiting on 39";
    if (t.some((x) => x.status === "Blocked")) return "Blocked";
    const complete = t.length && t.every((x) => x.status === "Accepted" || x.status === "Delivered");
    if (!complete && now() - Date.parse(p.last_activity) > STALE_MS) return "Stale";
    return "On track";
  }
  function summary(p) {
    const t = liveTasks(p), next = upcoming(30).find((d) => d.project === p.id);
    const counts = Object.fromEntries(TASK_STATES.map((s) => [s, t.filter((x) => x.status === s).length]));
    return { id: p.id, name: p.name, client: p.client, owner: p.owner, priority: p.priority, due: p.due, status: status(p), progress: progress(p),
      tasks: t.length, counts, need: p.need, waiting: p.approvals.filter((a) => a.state === "waiting").length, last_activity: p.last_activity,
      crew: [...new Set(t.map((x) => x.owner).filter(Boolean))], next_date: next ? { title: next.title, date: next.date, kind: next.kind } : null, archived: p.archived, summary: p.summary };
  }
  const list = ({ filter, archived = false } = {}) => R.projects.filter((p) => archived ? p.archived : !p.archived).map(summary)
    .filter((s) => !filter || filter === "All" || s.status.toLowerCase() === String(filter).toLowerCase())
    .sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || Date.parse(b.last_activity) - Date.parse(a.last_activity));

  // ---------- dates and the calendar ----------
  function allDates() {
    const out = R.dates.map((d) => ({ ...d }));
    for (const p of R.projects) { if (p.archived) continue;
      if (p.due) out.push({ id: `due-${p.id}`, title: `${p.name} due`, date: p.due, time: null, kind: "deadline", project: p.id, derived: true });
      for (const t of liveTasks(p)) if (t.due && t.status !== "Accepted" && t.status !== "Delivered") out.push({ id: `task-${t.id}`, title: t.title, date: t.due, time: null, kind: "task", project: p.id, task: t.id, owner: t.owner, derived: true }); }
    return out.sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")));
  }
  function upcoming(days = 14, from = ymd(new Date(now()))) { const to = ymd(new Date(Date.parse(from + "T12:00:00") + days * DAY)); return allDates().filter((d) => !d.done && d.date >= from && d.date <= to); }
  function addDate({ title, date, time, kind = "deadline", project, remind_before_minutes, remind_at, note }) {
    title = clip(title, 140); if (!title) return { error: "Say what the date is for." };
    const day = parseDate(date, new Date(now())); if (!day) return { error: `I could not read the date "${date}". Say it like 2026-11-20, tomorrow, or Thursday.` };
    const tm = time ? parseTime(time) : null; if (time && !tm) return { error: `I could not read the time "${time}". Say it like 14:30 or 3pm.` };
    const p = project ? byId(project) : null; if (project && !p) return { error: `No project called ${project}. Ask for the project list.` };
    const k = DATE_KINDS.includes(kind) ? kind : "deadline";
    let ra = null;
    if (remind_at) { const rd = parseDate(remind_at, new Date(now())); ra = rd ? localISO(rd, parseTime(String(remind_at).split(" ").pop()) || "09:00") : null; }
    else if (remind_before_minutes != null && remind_before_minutes !== "") ra = new Date(Date.parse(localISO(day, tm || "09:00")) - Number(remind_before_minutes) * 60e3).toISOString();
    else if (k === "reminder") ra = localISO(day, tm || "09:00");
    const d = { id: `D-${now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, title, date: day, time: tm, kind: k, project: p ? p.id : null, remind_at: ra, reminded: false, done: false, note: clip(note, 200) || null, created: iso() };
    R.dates.push(d); if (p) act(p, `${k === "reminder" ? "Reminder" : "Date"} set: ${title} on ${day}${tm ? " " + tm : ""}`);
    changed(p); return { ok: true, date: d, say: `${title}: ${day}${tm ? " at " + tm : ""}${ra ? ", reminder set" : ""}${p ? ` (${p.name})` : ""}.` };
  }
  // v1.24 what goes to Google Calendar: every open date, with its project name and reminder offset
  function syncDates() { return allDates().filter((d) => !d.done).slice(-300).map((d) => ({ id: d.id, title: d.title, date: d.date, time: d.time || null, kind: d.kind,
    project_name: d.project ? (byId(d.project) || {}).name || null : null, note: d.note || null,
    remind_before: d.remind_at && d.time ? Math.max(0, Math.round((Date.parse(localISO(d.date, d.time)) - Date.parse(d.remind_at)) / 60e3)) : null })); }
  function tick() { const n = now(); let any = false;
    for (const d of R.dates) if (d.remind_at && !d.reminded && !d.done && Date.parse(d.remind_at) <= n) { d.reminded = true; any = true;
      const p = d.project ? byId(d.project) : null; send({ type: "reminder", id: d.id, title: d.title, date: d.date, time: d.time, project: p ? p.name : null, kind: d.kind }); }
    if (any) changed(null); }

  // ---------- the brain's events fill the register ----------
  const chainProject = new Map(), taskProject = new Map(), revOf = new Map();
  const pj = (chainId) => { const id = chainProject.get(chainId); if (id) return byId(id);
    const p = chainId ? R.projects.find((x) => (x.chains || []).includes(chainId) || (x.approvals || []).some((a) => a.chain === chainId)) : null;   // v1.25 after a restart the in-memory map is empty
    if (p) chainProject.set(chainId, p.id); return p || null; };
  function onEvent(e) {
    try {
      if (e.type === "brief_start" && e.task) { const p = resolve(e.task, { project: e.project, client: e.client }); taskProject.set(e.task, p.id); chainProject.set(e.briefId, p.id); act(p, "Brief to Karsa: " + clip(e.task.split("\n")[0], 160)); p.need = null; changed(p); }
      if (e.type === "chain_start") {
        if (String(e.chainId).startsWith("ROLL-")) return;
        const p = (e.revisionOf && pj(e.revisionOf)) || (taskProject.get(e.task) && byId(taskProject.get(e.task))) || resolve(e.task, { project: e.project });
        chainProject.set(e.chainId, p.id); if (!p.chains.includes(e.chainId)) p.chains.push(e.chainId); p.need = null;
        p.briefs = p.briefs || {}; p.briefs[e.chainId] = clip(String(e.task || "").split("\n")[0].replace(/^Client brief \(via Unmade intake\):\s*/i, ""), 160);
        if (e.revisionOf) { revOf.set(e.chainId, e.revisionOf); p.tasks.forEach((t) => { if (t.chain === e.revisionOf) t.superseded = true; }); }
        (e.agents || []).forEach((code, i) => p.tasks.push({ id: `${e.chainId}-${i + 1}`, title: clip((e.assign && e.assign[i]) || `${agentName(code)}: ${String(e.task).split("\n")[0]}`, 160),
          owner: code, status: "Received", chain: e.chainId, step: i + 1, due: null, created: iso(), updated: iso(), revision: e.revision || 0 }));
        act(p, `Team on it: ${(e.names || []).join(" → ")}${e.revision ? ` (revision ${e.revision})` : ""}`); changed(p);
      }
      const p = e.chainId ? pj(e.chainId) : null;
      if (!p) return;
      const stepTask = (st) => p.tasks.find((t) => t.chain === e.chainId && t.step === (st ?? e.step));
      if (e.type === "start" && e.step) { const t = stepTask(); if (t) { t.status = "In progress"; t.updated = iso(); act(p, `${e.agent} started`); changed(p); } }
      if (e.type === "done" && e.step) { const t = stepTask(); if (t) { t.status = "Review"; t.updated = iso(); t.receipt = e.receipt; t.result = clip(String(e.output || "").split("\n").find((l) => l.trim()) || "", 220); act(p, `${e.agent} finished: ${t.result}`); changed(p); } }
      if (e.type === "blocked" && e.step) { const t = stepTask(); if (t) { t.status = "Blocked"; t.updated = iso(); t.note = clip(e.message, 200); act(p, `${e.agent} blocked: ${clip(e.message, 140)}`); changed(p); } }
      if (e.type === "deliverable" && e.folder && e.file) { addFile(p, { name: e.file, folder: path.basename(e.folder), kind: "step", agent: e.agent, chain: e.chainId }); }
      if (e.type === "file" && e.path) addFile(p, { name: path.basename(e.path), path: e.path, kind: "work", agent: e.agent, chain: e.chainId });
      if (e.type === "deck_ready" && e.deck) { if (e.deck.pdf) addFile(p, { name: decodeURIComponent(e.deck.pdf.split("/").pop()), url: e.deck.pdf, kind: "deck", chain: e.chainId }); if (e.deck.html) addFile(p, { name: decodeURIComponent(e.deck.html.split("/").pop()), url: e.deck.html, kind: "deck", chain: e.chainId }); act(p, `Deck ready: ${e.deck.pages || "?"} pages`); changed(p); }
      if (e.type === "hold") { p.tasks.filter((t) => t.chain === e.chainId && !t.superseded).forEach((t) => { if (t.status !== "Blocked") { t.status = "Awaiting approval"; t.updated = iso(); } });
        p.approvals = p.approvals.filter((a) => a.chain !== e.chainId); p.approvals.unshift({ chain: e.chainId, state: "waiting", at: iso(), receipt: e.lastReceipt, revision: e.revision || 0 }); act(p, "Waiting for your approval"); changed(p); }
      if (e.type === "approved") { p.tasks.filter((t) => t.chain === e.chainId).forEach((t) => { t.status = "Accepted"; t.updated = iso(); });
        const a = p.approvals.find((x) => x.chain === e.chainId); if (a) { a.state = "approved"; a.decided = iso(); } act(p, "Approved by Tarek"); changed(p); }
      if (e.type === "mail_sent") { p.tasks.filter((t) => t.chain === e.chainId).forEach((t) => { t.status = "Delivered"; t.updated = iso(); }); act(p, `Emailed to ${(e.to || []).join(", ")}`); changed(p); }
      if (e.type === "sent_back") { const a = p.approvals.find((x) => x.chain === e.chainId); if (a) { a.state = "sent back"; a.note = clip(e.note, 200); a.decided = iso(); } act(p, `Sent back: ${clip(e.note, 160)}`); changed(p); }
      if (e.type === "chain_stopped") {
        p.tasks.filter((t) => t.chain === e.chainId && t.status === "Received").forEach((t) => { t.status = "Blocked"; t.note = "Not started: the chain stopped"; t.updated = iso(); });
        if (e.reason === "hold" || e.reason === "no_sources") p.need = clip(e.message || e.reason, 300);
        act(p, `Stopped: ${clip(e.message || e.reason, 200)}`); changed(p);
      }
    } catch (err) { console.log("Register event error:", err.message); }
  }
  function addFile(p, f) { if (p.files.some((x) => (x.url && x.url === f.url) || (x.folder === f.folder && x.name === f.name && !f.url) || (f.path && x.path === f.path))) return;
    p.files.unshift({ ...f, at: iso() }); p.files.length = Math.min(p.files.length, 200); changed(p); }

  // ---------- changes from Tarek (stage or voice) ----------
  function update(a = {}) {
    const p = byId(a.project); const action = String(a.action || "").toLowerCase();
    if (action === "create") { if (!String(a.name || a.project || "").trim()) return { error: "Say the project name." };
      if (byId(a.name || a.project)) return { error: `There is already a project called ${a.name || a.project}.` };
      const np = create({ name: clip(a.name || a.project, 70), client: a.client || null, summary: a.summary || "", source: "tarek" }); if (a.due) np.due = parseDate(a.due, new Date(now())); changed(np); return { ok: true, project: summary(np), say: `Project ${np.name} is on the register.` }; }
    if (!p) return { error: a.project ? `No project called ${a.project}. Ask for the project list.` : "Say which project." };
    const findTask = () => { const q = norm(a.task || a.task_id); return liveTasks(p).find((t) => t.id === a.task_id || t.id === a.task) || liveTasks(p).find((t) => norm(t.title).includes(q) && q); };
    switch (action) {
      case "add_task": { const title = clip(a.title || a.task, 160); if (!title) return { error: "Say the task." };
        const owner = a.owner ? ((roster.agents.find((x) => norm(x.name) === norm(a.owner) || (x.aka || []).some((n) => norm(n) === norm(a.owner)) || x.code.toLowerCase() === String(a.owner).toLowerCase()) || {}).code || clip(a.owner, 40)) : "Tarek";
        const due = a.due ? parseDate(a.due, new Date(now())) : null; if (a.due && !due) return { error: `I could not read the date "${a.due}".` };
        const t = { id: `T-${now().toString(36)}`, title, owner, status: TASK_STATES.includes(a.status) ? a.status : "Received", chain: null, due, created: iso(), updated: iso(), manual: true };
        p.tasks.push(t); act(p, `Task added: ${title}${owner ? ` (${agentName(owner)})` : ""}${due ? `, due ${due}` : ""}`);
        if (due && a.remind_before_minutes != null) addDate({ title: `Reminder: ${title}`, date: due, kind: "reminder", project: p.id, remind_before_minutes: a.remind_before_minutes });
        changed(p); return { ok: true, task: t, say: `Added to ${p.name}: ${title}${due ? `, due ${due}` : ""}.` }; }
      case "move_task": { const t = findTask(); if (!t) return { error: "I could not find that task on this project." };
        const st = TASK_STATES.find((s) => norm(s) === norm(a.status)); if (!st) return { error: "Status must be one of: " + TASK_STATES.join(", ") };
        const group = a.whole_brief && t.chain ? liveTasks(p).filter((x) => x.chain === t.chain) : [t];   // a brief card on the board moves all its steps together
        group.forEach((x) => { x.status = st; x.updated = iso(); }); const nm = group.length > 1 ? ((p.briefs || {})[t.chain] || t.title) : t.title;
        act(p, `${nm} moved to ${st}`); changed(p); return { ok: true, say: `${nm}: ${st}.` }; }
      case "set_task_due": { const t = findTask(); if (!t) return { error: "I could not find that task." }; const d = parseDate(a.due, new Date(now())); if (!d) return { error: `I could not read the date "${a.due}".` };
        t.due = d; act(p, `${t.title} due ${d}`); changed(p); return { ok: true, say: `${t.title} is due ${d}.` }; }
      case "set_due": { const d = parseDate(a.due, new Date(now())); if (!d) return { error: `I could not read the date "${a.due}".` }; p.due = d; act(p, `Project due ${d}`); changed(p); return { ok: true, say: `${p.name} is due ${d}.` }; }
      case "set_status": { if (!a.status || /^(auto|clear|none)$/i.test(a.status)) { p.status_override = null; act(p, "Status back to automatic"); changed(p); return { ok: true, say: `${p.name} is ${status(p)} again (automatic).` }; }
        const st = STATUSES.find((s) => norm(s) === norm(a.status)); if (!st) return { error: "Status must be one of: " + STATUSES.join(", ") + ", or auto." };
        p.status_override = st; act(p, `Status set to ${st}`); changed(p); return { ok: true, say: `${p.name}: ${st}.` }; }
      case "set_need": { const n = clip(a.need || a.note || a.what, 300); if (!n) return { error: "Say what the project is waiting for." }; p.need = n; act(p, "Waiting on Tarek: " + n); changed(p); return { ok: true, say: `${p.name} is waiting on you: ${n}.` }; }
      case "resolve_need": p.need = null; act(p, "Open question answered"); changed(p); return { ok: true, say: "Cleared." };
      case "add_note": { const n = clip(a.note, 400); if (!n) return { error: "Say the note." }; act(p, "Note: " + n); changed(p); return { ok: true, say: "Noted." }; }
      case "rename": { const n = clip(a.name, 70); if (!n) return { error: "Say the new name." }; act(p, `Renamed from ${p.name}`); p.aliases = [...new Set([...(p.aliases || []), p.name])]; p.name = n; changed(p); return { ok: true, say: `Renamed to ${n}.` }; }
      case "set_client": p.client = clip(a.client, 70) || null; if (p.client) p.aliases = [...new Set([...(p.aliases || []), p.client])]; act(p, `Client: ${p.client || "none"}`); changed(p); return { ok: true, say: `Client set.` };
      case "set_priority": { const pr = String(a.priority || "").toLowerCase(); if (!["low", "normal", "high", "urgent"].includes(pr)) return { error: "Priority must be low, normal, high or urgent." }; p.priority = pr; act(p, `Priority ${pr}`); changed(p); return { ok: true, say: `${p.name}: ${pr} priority.` }; }
      case "set_drive": p.drive = clip(a.drive, 400) || null; act(p, "Drive link set"); changed(p); return { ok: true, say: "Drive link saved." };
      case "set_summary": p.summary = clip(a.summary, 280); act(p, "Summary updated"); changed(p); return { ok: true, say: "Summary saved." };
      case "merge": { const into = byId(a.into); if (!into || into === p) return { error: "Say which project to merge it into." };
        into.tasks.push(...p.tasks); into.files.push(...p.files); into.approvals.push(...p.approvals); into.chains.push(...p.chains); into.aliases = [...new Set([...(into.aliases || []), p.name, ...(p.aliases || [])])];
        into.activity = [...p.activity, ...into.activity].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 120); for (const [k, v] of chainProject) if (v === p.id) chainProject.set(k, into.id);
        R.dates.forEach((d) => { if (d.project === p.id) d.project = into.id; }); R.projects = R.projects.filter((x) => x !== p); act(into, `Merged in: ${p.name}`); changed(into); return { ok: true, say: `${p.name} is now part of ${into.name}.` }; }
      case "archive": p.archived = true; act(p, "Archived"); changed(p); return { ok: true, say: `${p.name} is archived. Say restore to bring it back.` };
      case "restore": p.archived = false; act(p, "Restored"); changed(p); return { ok: true, say: `${p.name} is back, ${status(p)}.` };
      default: return { error: "Action must be one of: create, add_task, move_task, set_task_due, set_due, set_status, set_need, resolve_need, add_note, rename, set_client, set_priority, set_drive, set_summary, merge, archive, restore." };
    }
  }
  function dateOp(a = {}) {
    const action = String(a.action || "list").toLowerCase();
    if (action === "add") return addDate(a);
    if (action === "done" || action === "delete") { const q = norm(a.id || a.title); const d = R.dates.find((x) => x.id === a.id) || R.dates.find((x) => q && norm(x.title).includes(q) && !x.done);
      if (!d) return { error: "I could not find that date." }; if (action === "delete") R.dates = R.dates.filter((x) => x !== d); else d.done = true; changed(d.project ? byId(d.project) : null); return { ok: true, say: `${d.title}: ${action === "done" ? "done" : "removed"}.` }; }
    if (action === "move") { const q = norm(a.id || a.title); const d = R.dates.find((x) => x.id === a.id) || R.dates.find((x) => q && norm(x.title).includes(q)); if (!d) return { error: "I could not find that date." };
      const day = parseDate(a.date, new Date(now())); if (!day) return { error: `I could not read the date "${a.date}".` }; d.date = day; if (a.time) d.time = parseTime(a.time); if (d.remind_at) { d.remind_at = localISO(day, d.time || "09:00"); d.reminded = false; } changed(null); return { ok: true, say: `${d.title} moved to ${day}.` }; }
    const from = a.from ? parseDate(a.from, new Date(now())) : ymd(new Date(now())); const days = Math.max(1, Math.min(120, Number(a.days) || 14));
    const items = upcoming(days, from), today = ymd(new Date(now()));
    const overdue = allDates().filter((d) => !d.done && d.date < today && (d.kind !== "reminder" || !d.reminded));
    return { today, from, days, overdue: overdue.slice(0, 20), items: items.slice(0, 60),
      say: items.length ? items.slice(0, 5).map((d) => `${d.date}${d.time ? " " + d.time : ""}: ${d.title}${d.project ? ` (${(byId(d.project) || {}).name})` : ""}`).join("; ") : `Nothing on the calendar in the next ${days} days.` };
  }

  // ---------- one look at everything ----------
  function insightsCard() {
    const ps = list(), withP = ps.filter((s) => s.progress != null);
    const by = Object.fromEntries(STATUSES.map((s) => [s, ps.filter((x) => x.status === s).length]));
    const waiting = ps.filter((s) => s.status === "Waiting on 39").sort((a, b) => a.last_activity.localeCompare(b.last_activity));
    return { projects: ps.length, overall: withP.length ? Math.round(withP.reduce((s, x) => s + x.progress, 0) / withP.length) : null, by_status: by,
      needs_you: waiting[0] ? { project: waiting[0].name, id: waiting[0].id, what: waiting[0].need || `${waiting[0].waiting} approval${waiting[0].waiting === 1 ? "" : "s"} waiting`, since: waiting[0].last_activity } : null,
      due_soon: upcoming(7).slice(0, 6), today: ymd(new Date(now())) };
  }
  function morningBrief({ mark = false } = {}) {
    const n = now(), today = ymd(new Date(n)), since = R.lastBrief && Date.parse(R.lastBrief) > n - 3 * DAY ? R.lastBrief : new Date(n - DAY).toISOString();
    const moved = []; for (const p of R.projects) if (!p.archived) for (const a of p.activity) { if (a.at <= since) break; moved.push({ project: p.name, id: p.id, at: a.at, what: a.text }); }
    moved.sort((a, b) => b.at.localeCompare(a.at));
    const all = allDates().filter((d) => !d.done), dueToday = all.filter((d) => d.date === today), overdue = all.filter((d) => d.date < today && d.kind !== "reminder");
    const ps = list(), waiting = ps.filter((s) => s.status === "Waiting on 39"), blocked = ps.filter((s) => s.status === "Blocked"), stale = ps.filter((s) => s.status === "Stale");
    const nm = (d) => d.project ? ` (${(byId(d.project) || {}).name})` : "";
    const parts = [];
    if (moved.length) parts.push(`Since ${since.slice(0, 16).replace("T", " ")}: ${moved.length} update${moved.length === 1 ? "" : "s"}, latest ${moved[0].project}: ${clip(moved[0].what, 90)}`);
    if (dueToday.length) parts.push(`Today: ${dueToday.slice(0, 3).map((d) => d.title + nm(d)).join("; ")}`);
    if (overdue.length) parts.push(`Overdue: ${overdue.slice(0, 3).map((d) => d.title + nm(d)).join("; ")}`);
    if (waiting.length) parts.push(`Waiting on you: ${waiting.slice(0, 3).map((s) => s.name).join(", ")}`);
    if (blocked.length) parts.push(`Blocked: ${blocked.slice(0, 3).map((s) => s.name).join(", ")}`);
    if (!parts.length) parts.push("A quiet morning: nothing moved, nothing due today, nothing waiting on you.");
    if (mark) { R.lastBrief = new Date(n).toISOString(); save(); }
    return { date: today, since, moved: moved.slice(0, 15), due_today: dueToday, overdue: overdue.slice(0, 10), waiting_on_39: waiting.map((s) => ({ id: s.id, name: s.name, need: s.need, waiting: s.waiting })),
      blocked: blocked.map((s) => ({ id: s.id, name: s.name })), stale: stale.map((s) => ({ id: s.id, name: s.name, last_activity: s.last_activity })), say: parts.join(". ") + "." };
  }
  function detail(q) { const p = byId(q); if (!p) return null; const s = summary(p);
    return { ...s, drive: p.drive, created: p.created, aliases: p.aliases, status_override: p.status_override, tasks: p.tasks.filter((t) => !t.superseded), history_tasks: p.tasks.filter((t) => t.superseded).length,
      files: p.files, approvals: p.approvals, activity: p.activity.slice(0, 60), dates: allDates().filter((d) => d.project === p.id), chains: p.chains }; }
  const snapshot = () => ({ rev, projects: list(), archived: R.projects.filter((p) => p.archived).length, dates: upcoming(45), insights: insightsCard() });
  // v1.32 the board shows one card per brief. A brief's agent steps are kept underneath it (the crew pages and the numbers still count them),
  // but on the board they are one thing with one state: blocked, waiting on Tarek, in progress, in review, or done.
  const briefState = (ts) => { const has = (x) => ts.some((t) => t.status === x), all = (...xs) => ts.every((t) => xs.includes(t.status));
    if (has("Blocked")) return "Blocked"; if (has("Awaiting approval")) return "Awaiting approval"; if (has("In progress")) return "In progress";
    if (all("Received")) return "Received"; if (has("Received")) return "In progress"; if (all("Delivered")) return "Delivered"; if (all("Accepted", "Delivered")) return "Accepted"; return "Review"; };
  const briefCards = (p) => { const out = [], seen = new Map();
    for (const t of liveTasks(p)) { if (!t.chain) { out.push({ ...t, project: p.id, project_name: p.name }); continue; }
      let c = seen.get(t.chain); if (!c) { c = { id: t.id, chain: t.chain, brief: true, title: (p.briefs || {})[t.chain] || String(t.title || "").replace(/^[^:]{2,24}:\s+/, ""), owner: null, due: null, created: t.created, updated: t.updated, steps: [], project: p.id, project_name: p.name }; seen.set(t.chain, c); out.push(c); }
      c.steps.push({ id: t.id, owner: t.owner, status: t.status, title: t.title }); if (t.due && (!c.due || t.due < c.due)) c.due = t.due; if (String(t.updated) > String(c.updated)) c.updated = t.updated; if (t.result) c.result = t.result; }
    for (const c of out) if (c.brief) c.status = briefState(c.steps);
    return out; };
  const taskBoard = (q) => { const ps = q ? [byId(q)].filter(Boolean) : R.projects.filter((p) => !p.archived); const cards = ps.flatMap(briefCards);
    return TASK_STATES.map((s) => ({ status: s, tasks: cards.filter((t) => t.status === s) })); };

  // v1.32 one-time tidy, on Tarek's word (17 Nov 2026). Nothing is deleted: the register is copied first, stale reviews are closed, junk projects are archived.
  //  - A step left in "Review" for over two hours, on a brief that is not waiting for an approval, is finished work nobody closed: it becomes Accepted.
  //  - A project named after the first words of a message (not a real project) is archived; "restore" brings it back.
  (function tidy1117() { if (fresh || (R.cleanups || []).includes("2026-11-17")) return;
    try { writeFileSync(file.replace(/\.json$/, "") + `.before-tidy-${now()}.json`, JSON.stringify(R, null, 1)); } catch (e) { console.log("Register tidy: could not write the backup, nothing changed (" + e.message + ")"); return; }
    const JUNK = [/^all lovart index prompt livrary$/i, /^tarek shared this google drive folder/i, /^use your google drive access/i, /^list [\w-]{20,}/i]; let closed = 0, arch = 0;
    for (const p of R.projects) { const waiting = new Set((p.approvals || []).filter((a) => a.state === "waiting").map((a) => a.chain));
      for (const t of p.tasks || []) if (t.status === "Review" && !waiting.has(t.chain) && now() - Date.parse(t.updated || t.created || 0) > 2 * 3600e3) { t.status = "Accepted"; t.note = "Closed in the 17 Nov tidy: finished, nothing was waiting"; t.updated = iso(); closed++; }
      if (!p.archived && JUNK.some((re) => re.test(String(p.name || "").trim()))) { p.archived = true; act(p, "Archived in the 17 Nov tidy (named after a message, not a project)"); arch++; } }
    R.cleanups = [...(R.cleanups || []), "2026-11-17"]; changed(null); console.log(`Register tidy: ${closed} stale review step(s) closed, ${arch} project(s) archived. Backup kept beside register.json.`); })();

  // ---------- first run: older briefs become projects, grouped by name ----------
  function seedFromDeliverables() {
    if (!existsSync(root)) return 0; let n = 0;
    for (const d of readdirSync(root).filter((x) => /^\d{4}-\d\d-\d\d-/.test(x)).sort()) {
      const idx = path.join(root, d, "INDEX.txt"); if (!existsSync(idx)) continue; let t; try { t = readFileSync(idx, "utf8"); } catch { continue; }
      const brief = (t.match(/^Brief: (.*)$/m) || [])[1]; if (!brief) continue; const st = (t.match(/^Status: (.*)$/m) || [])[1] || ""; const chain = ((t.match(/^Chain: (\S+)/m) || [])[1]) || d;
      const at = new Date(d.slice(0, 10) + "T12:00:00").toISOString(); const p = resolve(brief, { at }); if (Date.parse(at) > Date.parse(p.last_activity)) p.last_activity = at;
      const steps = [...t.matchAll(/^(\d\d)-([^\s.]+)\.txt\s+(\S[^\n]*?)\s+receipt\s+(\S+)/gm)];
      const state = /APPROVED/.test(st) ? "Accepted" : /SENT BACK/.test(st) ? null : /blocked|stopped/i.test(st) ? "Blocked" : "Review";
      for (const s of steps) { const code = String(s[4]).split("-")[0]; p.tasks.push({ id: `${chain}-${+s[1]}`, title: clip(`${s[3]}: ${brief.split("\n")[0]}`, 160), owner: code, status: state || "Review", chain, step: +s[1], due: null, created: at, updated: at, superseded: state === null, imported: true }); }
      for (const f of readdirSync(path.join(root, d))) if (/\.(txt|pdf|html|md)$/i.test(f) && f !== "INDEX.txt") p.files.push({ name: f, folder: d, kind: /^(CEREBRO|HAMZA)-/.test(f) ? "deck" : "step", at, chain });
      if (/on hold/i.test(st)) { act(p, "Was waiting for approval before a restart; send it again to approve", at); if (!p.need) p.need = "Was waiting for your approval before a restart. Approve it again or tell Hamza what is missing."; }
      if (!p.chains.includes(chain)) p.chains.push(chain); n++;
    }
    for (const p of R.projects) p.activity.sort((a, b) => b.at.localeCompare(a.at));
    return n;
  }
  if (fresh && seed) { const n = seedFromDeliverables(); save(); if (n) console.log(`Register: ${n} earlier briefs grouped into ${R.projects.length} projects.`); }
  setInterval(() => { try { tick(); } catch {} }, 30e3).unref();

  // v1.25 needs written by hand into _register/needs-pending.json ([{project, need}]) are applied once at startup, then the file is renamed
  { const f = path.join(root, "_register", "needs-pending.json");
    if (existsSync(f)) { try { const list = JSON.parse(readFileSync(f, "utf8")); let n = 0;
      for (const x of Array.isArray(list) ? list : []) { const p = byId(x.project); if (p && x.need) { p.need = clip(x.need, 300); act(p, "Waiting on Tarek: " + p.need); changed(p); n++; } }
      renameSync(f, f.replace(/\.json$/, `.applied-${Date.now()}.json`)); if (n) { save(); console.log(`Register: ${n} open question${n === 1 ? "" : "s"} set from needs-pending.json.`); } } catch (e) { console.log("Register: needs-pending.json not applied: " + e.message); } } }
  // v1.25 an approval restored from disk after a restart shows as waiting on its project
  function ensureHold(chainId, h = {}) { let p = pj(chainId);
    if (!p && h.project) p = byId(h.project);
    if (!p && h.task) p = byId(nameFrom(h.task).name);
    if (!p) return false; chainProject.set(chainId, p.id); if (!p.chains.includes(chainId)) p.chains.push(chainId);
    if (!p.approvals.some((a) => a.chain === chainId && a.state === "waiting")) { p.approvals = p.approvals.filter((a) => a.chain !== chainId); p.approvals.unshift({ chain: chainId, state: "waiting", at: h.at || iso(), receipt: h.lastReceipt || null, revision: h.revision || 0, restored: true }); changed(p); }
    return true; }

  const projectOfChain = (chainId) => { const p = pj(chainId) || (chainId && chainProject.has(chainId) ? byId(chainProject.get(chainId)) : null); return p ? { id: p.id, name: p.name } : null; };
  return { ensureHold, syncDates, onEvent, projectOfChain, list, detail, summary: (q) => { const p = byId(q); return p ? summary(p) : null; }, update, dateOp, addDate, calendar: (a) => dateOp({ ...a, action: "list" }),
    morningBrief, insights: insightsCard, snapshot, taskBoard, resolve, byId, tick, file, data: () => R, STATUSES, TASK_STATES };
}
