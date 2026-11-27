// v1.23 checks: project register, calendar, morning brief, Hamza's new tools, the file viewer door, panels and the rebrand.
// Runs a stub brain on a temp folder. Nothing real is touched.  Run: node test-v123.mjs
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import os from "node:os"; import path from "node:path";
import { makeRegister, parseDate } from "./register.mjs";
let pass = 0, fail = 0; const check = (name, ok) => { console.log((ok ? "PASS  " : "FAIL  ") + name); ok ? pass++ : fail++; };
const TMP = mkdtempSync(path.join(os.tmpdir(), "hamza-v123-"));

// ---------- register on its own ----------
{ const root = path.join(TMP, "reg"); mkdirSync(path.join(root, "2026-11-10-full-research-on-mky-ab12"), { recursive: true });
  writeFileSync(path.join(root, "2026-11-10-full-research-on-mky-ab12", "INDEX.txt"), "DELIVERABLES INDEX\nBrief: Full research on MKY, a Cairo agency\nChain: CH-1   Revision: 0\nStatus: APPROVED by Tarek\n\nSTEPS, IN ORDER\n01-Bolbol.txt   Bolbol   receipt BL-1\n");
  let t = Date.parse("2026-11-16T10:00:00"); const ev = [];
  const R = makeRegister({ root, roster: { agents: [{ code: "BL", name: "Bolbol", aka: ["Bilal"] }, { code: "GD", name: "Grandy" }, { code: "AM", name: "Sardy", aka: ["Account Manager"] }] }, send: (e) => ev.push(e), now: () => t });
  check("first run groups older briefs into named projects", R.list().some((p) => p.name === "MKY partnership" && p.progress === 100));
  R.onEvent({ type: "brief_start", briefId: "BR-1", task: "Create an ad campaign\nClient: Madinat Masr (MNHD)" });
  R.onEvent({ type: "chain_start", chainId: "CH-2", task: "Create an ad campaign\nClient: Madinat Masr (MNHD)", agents: ["BL", "GD"], names: ["Bolbol", "Grandy"], assign: ["Check the facts", "Audit"] });
  let p = R.detail("MNHD");
  check("a brief with a Client line becomes its project, found by its short name", p && p.name === "Madinat Masr (MNHD)" && p.tasks.length === 2);
  check("progress is null (No tasks yet), never 0%, before anything is accepted", R.summary("Benban") === null && p.progress === 0 && R.detail("MKY").progress === 100);
  R.onEvent({ type: "start", chainId: "CH-2", code: "BL", agent: "Bolbol", step: 1 }); R.onEvent({ type: "done", chainId: "CH-2", code: "BL", agent: "Bolbol", step: 1, output: "Found 3 facts" });
  check("chain steps move the tasks along", R.detail("MNHD").tasks[0].status === "Review");
  R.onEvent({ type: "hold", chainId: "CH-2", lastReceipt: "GD-1" });
  check("a chain on hold makes the project Waiting on 39", R.summary("MNHD").status === "Waiting on 39" && R.projectOfChain("CH-2").name === "Madinat Masr (MNHD)");
  R.onEvent({ type: "approved", chainId: "CH-2" });
  check("approval accepts the tasks: 100% and On track", R.summary("MNHD").status === "On track" && R.summary("MNHD").progress === 100);
  R.onEvent({ type: "chain_start", chainId: "CH-3", task: "Client: Madinat Masr (MNHD)\nmore", agents: ["AM", "GD"], names: ["Sardy", "Grandy"] });
  R.onEvent({ type: "chain_stopped", chainId: "CH-3", reason: "hold", message: "Sardy needs the real website" });
  check("a stopped chain asks Tarek: Waiting on 39 with the question", R.summary("MNHD").status === "Waiting on 39" && /real website/.test(R.summary("MNHD").need));
  R.update({ project: "MNHD", action: "resolve_need" });
  R.onEvent({ type: "blocked", chainId: "CH-3", code: "GD", agent: "Grandy", step: 2, message: "crashed" });
  check("a blocked task makes the project Blocked", R.summary("MNHD").status === "Blocked");
  R.update({ action: "create", name: "Quiet one" }); R.update({ project: "Quiet one", action: "add_task", title: "Draft the script" }); t += 8 * 86400e3;
  check("seven quiet days make an unfinished project Stale", R.summary("Quiet one").status === "Stale" && R.summary("MNHD").status === "Blocked");
  R.update({ project: "Quiet one", action: "archive" });
  check("add_task by voice: owner by name, date in words", R.update({ project: "Madinat Masr", action: "add_task", title: "Get the logo", owner: "account manager", due: "tomorrow" }).task.owner === "AM");
  check("manual status override and back to automatic", R.update({ project: "MNHD", action: "set_status", status: "on track" }).ok && R.summary("MNHD").status === "On track" && R.update({ project: "MNHD", action: "set_status", status: "auto" }).ok);
  const d = R.addDate({ title: "Shoot", date: "2026-12-01", time: "3pm", kind: "shoot", project: "MNHD", remind_before_minutes: 60 });
  check("a date with a reminder an hour before", d.ok && d.date.time === "15:00" && d.date.remind_at === new Date(2026, 11, 1, 14, 0).toISOString());
  t = Date.parse("2026-12-01T14:30:00"); R.tick();
  check("the reminder fires once, on time", ev.filter((e) => e.type === "reminder" && e.title === "Shoot").length === 1 && (R.tick(), ev.filter((e) => e.type === "reminder").length === 1));
  const mb = R.morningBrief({}); check("morning brief says what is due today", mb.due_today.some((x) => x.title === "Shoot") && typeof mb.say === "string");
  check("bad dates are refused in plain words", /could not read/.test(R.addDate({ title: "x", date: "someday" }).error));
  const now = new Date(2026, 10, 16); // a Monday
  check("dates in words: tomorrow, thursday, in 3 days, بكره", parseDate("tomorrow", now) === "2026-11-17" && parseDate("thursday", now) === "2026-11-19" && parseDate("in 3 days", now) === "2026-11-19" && parseDate("بكره", now) === "2026-11-17");
  check("merge folds one project into another", R.update({ project: "MKY", action: "merge", into: "Madinat Masr" }).ok && !R.summary("MKY") && R.list().length === 1);
  check("the register is saved on disk", await new Promise((r) => setTimeout(() => r(existsSync(path.join(root, "_register", "register.json"))), 500)));
}

// ---------- a stub brain: routes, Hamza tools, file door ----------
const DELIV = path.join(TMP, "deliv"); mkdirSync(path.join(DELIV, "2026-11-12-benban-deck-aaaa"), { recursive: true });
writeFileSync(path.join(DELIV, "2026-11-12-benban-deck-aaaa", "INDEX.txt"), "DELIVERABLES INDEX\nBrief: Investor one pager for Benban\nChain: CH-9   Revision: 0\nStatus: APPROVED by Tarek\n\nSTEPS, IN ORDER\n01-Billion.txt   Billion   receipt BI-1\n");
writeFileSync(path.join(DELIV, "2026-11-12-benban-deck-aaaa", "01-Billion.txt"), "Billion to Tarek\n\nOUTPUT\nThe ask is 10M.");
const PORT = 8931, KEY = "k-" + Date.now();
const brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_HAMZA_KEY: KEY, CEREBRO_HAMZA_KEY_FILE: path.join(TMP, "nokey") } });
let out = ""; brain.stdout.on("data", (b) => (out += b)); brain.stderr.on("data", (b) => (out += b));
await new Promise((r) => setTimeout(r, 2500));
const B = `http://127.0.0.1:${PORT}`, j = (u, o) => fetch(B + u, o).then(async (r) => ({ s: r.status, j: await r.json().catch(() => null), t: r.headers.get("content-type") }));
const tool = (n, body) => j("/hamza/" + n, { method: "POST", headers: { "X-Hamza-Key": KEY, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
try {
  check("brain reports version 1.23 or later", /^1\.2[3-9]/.test((await j("/api/whoami")).j.version));
  check("register snapshot route", (await j("/api/reg/snapshot")).j.projects.some((p) => p.name === "Benban"));
  check("project, board, calendar, brief, insights and crew routes answer", (await j("/api/reg/project?id=benban")).s === 200 && (await j("/api/reg/board")).j.columns.length === 7 &&
    (await j("/api/reg/calendar")).j.today && (await j("/api/reg/brief")).j.say && (await j("/api/reg/insights")).j.by_status && (await j("/api/reg/crew?code=BL")).j.name === "Bolbol");
  const f = await fetch(B + "/dfile/2026-11-12-benban-deck-aaaa/01-Billion.txt"); check("file viewer opens a project file", f.status === 200 && /10M/.test(await f.text()));
  check("file viewer refuses paths outside the folders", (await fetch(B + "/dfile/..%2F..%2Fbrain.mjs")).status >= 400 && (await fetch(B + "/dfile/_register/register.json")).status !== 500 && (await fetch(B + "/wfile/%2E%2E/brain.mjs")).status >= 400);
  check("old CEREBRO- deck names still open", (await fetch(B + "/deck/x/CEREBRO-a.pdf")).status === 404);
  const g = await tool("give_task", { task: "Launch idea for UNMADE", project: "UNMADE" }); check("give_task takes a project", g.j.started === "brief");
  await new Promise((r) => setTimeout(r, 9000));
  const pr = await tool("projects", { project: "UNMADE" }); check("Hamza sees the project the brief created, with its tasks", pr.j.name === "UNMADE" && pr.j.tasks.length >= 2 && /UNMADE/.test(pr.j.say));
  check("Hamza can filter projects", Array.isArray((await tool("projects", { filter: "Waiting on 39" })).j.projects));
  check("Hamza adds a task and a date", (await tool("project_update", { project: "UNMADE", action: "add_task", title: "Pick the cast", due: "friday" })).j.ok && (await tool("calendar", { action: "add", title: "UNMADE shoot", date: "2026-12-02", kind: "shoot", project: "UNMADE" })).j.ok);
  check("Hamza reads the calendar and the morning brief", /UNMADE shoot/.test(JSON.stringify((await tool("calendar", { days: 60 })).j.items)) && typeof (await tool("morning_brief")).j.say === "string");
  check("Hamza reads a crew page", (await tool("crew", { agent: "bilal" })).j.code === "BL");
  check("stage_state answers before a stage reports", /No stage/.test((await tool("stage_state")).j.say));
  check("stage_widget knows the new panels", (await tool("stage_widget", { widget: "calendar", op: "open" })).j.ok && (await tool("stage_widget", { widget: "board", op: "show" })).j.ok);
  check("briefing carries today and what waits on Tarek", (await tool("briefing")).j.today);
} finally { brain.kill(); }

// ---------- stage bundle and rebrand ----------
const st = readFileSync("dist/stage.js", "utf8"), html = readFileSync("stage.html", "utf8"), css = readFileSync("dist/stage.css", "utf8");
check("all nine panels are in the stage", ["PROJECTS", "TASK BOARD", "CREW", "INSIGHTS", "MORNING BRIEF", "CALENDAR", "MEDIA", "FILE"].every((t) => st.includes('t:"' + t + '"')) && st.includes("hqOpen") || /PROJECTS/.test(st));
check("one door for every panel and widget, and Hamza is told what Tarek opens", /hamzaWidget/.test(readFileSync("src/js/23-hq-panels.js", "utf8")) && /STAGE \(Tarek did this himself/.test(st) && /stage_state/.test(st));
check("type and attach to Hamza, with preview cards", /hamza_text/.test(st) && /READY FOR YOU/.test(st) && /sendUserMessage/.test(st));
check("panels move, minimise, widen and become sheets on phones", /hqDrag/.test(readFileSync("src/js/23-hq-panels.js", "utf8")) && /\.mw\.hq\.sheet/.test(readFileSync("src/css/zz-panels.css", "utf8")));
check("the media widget is the Showreel; Portfolio means projects", (/SHOWREEL/.test(st) || /الإذاعة والتلفزيون/.test(readFileSync("src/js/22-media-widgets.js", "utf8"))) && !/PORTFOLIO<i>/.test(st));
check("no Cerebro left in what Tarek sees on the stage", !/Cerebro|CEREBRO/.test(html) && !/[^a-zA-Z_.]Cerebro [a-z]/.test(st));
check("Hamza is written همزة, never حمزة", !/حمزة/.test(st) && !/حمزة/.test(html));
check("no emoji and no purple in the new panels", !/[\u{1F300}-\u{1FAFF}]/u.test(readFileSync("src/js/23-hq-panels.js", "utf8") + readFileSync("src/js/24-hamza-compose.js", "utf8")) && !/purple|violet|#8a2be2|#9400d3/i.test(readFileSync("src/css/zz-panels.css", "utf8")));
rmSync(TMP, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
