import { spawn } from "node:child_process";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import WebSocket from "ws";
import { protectReceipts } from "./test-safe.mjs";

const PORT = 8799;
process.env.CEREBRO_DELIVERABLES = "test-deliverables";
rmSync("test-deliverables", { recursive: true, force: true });
protectReceipts();   // 22 Nov 2026: never delete the real receipts (see test-safe.mjs)
const brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DELIVERABLES: "test-deliverables", HAMZA_AUDIT_MODE: "always" }   /* 30 Nov 2026: these checks cover the full chain with the audit step; the business-only rule is covered in test-audit-policy.mjs */ });
const results = [];
const check = (name, ok) => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); };

await new Promise((r) => brain.stdout.on("data", (d) => String(d).includes("listening") && r()));

const ws = new WebSocket(`ws://localhost:${PORT}`);
const seen = [];
ws.on("message", (d) => seen.push(JSON.parse(d.toString())));
await new Promise((r) => ws.on("open", r));
await new Promise((r) => setTimeout(r, 200));

check("hello lists 19 agents", seen[0]?.type === "hello" && seen[0].agents.length === 19);
check("hello names Hesab and Billion", ["HS","BI"].every((c) => seen[0]?.agents.some((a) => a.code === c)));
check("every agent has a contract file loaded", seen[0]?.agents.every((a) => a.contract === true));
check("hello names Fikra, Maktob and Banna", ["FK","KT","BN"].every((c) => seen[0]?.agents.some((a) => a.code === c)));
const rosterFile = JSON.parse(readFileSync("roster.json", "utf8"));
check("every agent has code, name, role and contract, no blanks", rosterFile.agents.every((a) => a.code && a.name && a.role && a.contract));
check("agent codes are unique", new Set(rosterFile.agents.map((a) => a.code)).size === rosterFile.agents.length);
check("hello names Sardy", seen[0]?.agents.some((a) => a.code === "AM" && a.name === "Sardy"));
check("Sardy contract bars contacting clients", /never to a client/.test(rosterFile.agents.find((a) => a.code === "AM").contract));
check("hello names El Generator", seen[0]?.agents.some((a) => a.code === "EG" && a.name === "El Generator"));

ws.send(JSON.stringify({ agentCode: "EG", task: "Write one shot record for a test shot" }));
await new Promise((r) => setTimeout(r, 500));
const types = seen.map((e) => e.type);
check("start event", types.includes("start"));
check("working event", types.includes("working"));
check("done event with receipt id", seen.some((e) => e.type === "done" && /^EG-\d+$/.test(e.receipt)));

const files = readdirSync("receipts");
check("one receipt file written", files.length === 1);
ws.send(JSON.stringify({ agentCode: "KT", task: "Write one line of copy" }));
await new Promise((r) => setTimeout(r, 400));
check("Maktob task completes with receipt", seen.some((e) => e.type === "done" && /^KT-\d+$/.test(e.receipt)));
const rec = JSON.parse(readFileSync(`receipts/${files[0]}`, "utf8"));
check("receipt awaits Tarek, not self-approved", rec.approval_state === "awaiting Tarek");
check("receipt marked stub", rec.stub === true);

ws.send(JSON.stringify({ agentCode: "ZZ", task: "x" }));
await new Promise((r) => setTimeout(r, 200));
check("unknown agent rejected", seen.some((e) => e.type === "error" && /No agent ZZ/.test(e.message)));

ws.send(JSON.stringify({ agentCode: "BL", task: "   " }));
await new Promise((r) => setTimeout(r, 200));
check("empty task rejected", seen.some((e) => e.type === "error" && e.message === "Empty task"));

ws.send("not json");
await new Promise((r) => setTimeout(r, 200));
check("bad message rejected", seen.some((e) => e.type === "error" && e.message === "Bad message"));
check("rejected tasks wrote no extra receipts", readdirSync("receipts").length === 2);


ws.send(JSON.stringify({ type: "chain", agents: ["FK", "KT"], task: "Concept for a test launch" }));
await new Promise((r) => setTimeout(r, 900));
const ev = seen.filter((e) => e.chainId);
const chainRecs = readdirSync("receipts").map((f) => JSON.parse(readFileSync(`receipts/${f}`, "utf8"))).filter((r) => r.chain_id);
chainRecs.sort((a, b) => a.chain_step - b.chain_step);
check("chain_start event", seen.some((e) => e.type === "chain_start"));
check("chain wrote two receipts in order FK then KT", chainRecs.length === 2 && chainRecs[0].sender === "Fikra" && chainRecs[1].sender === "Maktob");
check("Fikra receipt is addressed to Maktob", chainRecs[0]?.receiver === "Maktob");
check("Maktob receipt is addressed to Tarek", chainRecs[1]?.receiver === "Tarek");
check("Maktob's input carries Fikra's receipt id and output", chainRecs[1]?.task.includes(chainRecs[0]?.receipt_id) && chainRecs[1]?.task.includes(chainRecs[0]?.output));
check("chain ends in hold awaiting Tarek", seen.some((e) => e.type === "hold" && e.awaiting === "Tarek"));
check("no step ran after hold", ev.filter((e) => e.type === "start").length === 2);
ws.send(JSON.stringify({ type: "chain", agents: ["FK"], task: "x" }));
ws.send(JSON.stringify({ type: "chain", agents: ["FK", "ZZ"], task: "x" }));
ws.send(JSON.stringify({ type: "chain", agents: ["FK", "KT", "BN", "RS", "HR", "WS", "ZB"], task: "x" }));
await new Promise((r) => setTimeout(r, 300));
check("chain of one rejected", seen.some((e) => e.type === "error" && /needs 2 to 6/.test(e.message)));
check("chain with unknown agent rejected", seen.some((e) => e.type === "error" && /No agent ZZ/.test(e.message)));
check("chain of seven rejected", seen.filter((e) => e.type === "error" && /needs 2 to 6/.test(e.message)).length >= 2);
check("rejected chains wrote no extra receipts", readdirSync("receipts").length === 4);

// ---- decisions ----
const holdEv = seen.filter((e) => e.type === "hold").at(-1);
check("hold carries a chain id and revision 0", holdEv && holdEv.chainId && holdEv.revision === 0);
ws.send(JSON.stringify({ type: "decision", chainId: "CH-nope", decision: "approve" }));
await new Promise((r) => setTimeout(r, 200));
check("approving an unknown chain is rejected", seen.some((e) => e.type === "error" && /No chain on hold/.test(e.message)));
ws.send(JSON.stringify({ type: "decision", chainId: holdEv.chainId, decision: "send_back" }));
await new Promise((r) => setTimeout(r, 200));
check("send back without a note is rejected", seen.some((e) => e.type === "error" && e.message === "Send back needs a note"));
check("chain still on hold after rejected send back", !seen.some((e) => e.type === "sent_back"));
const before = seen.filter((e) => e.type === "start").length;
ws.send(JSON.stringify({ type: "decision", chainId: holdEv.chainId, decision: "send_back", note: "Make it shorter and warmer" }));
await new Promise((r) => setTimeout(r, 1000));
check("sent_back event with revision 1", seen.some((e) => e.type === "sent_back" && e.revision === 1));
check("reran both agents", seen.filter((e) => e.type === "start").length === before + 2);
const files2 = readdirSync("receipts");
check("send-back record written", files2.some((f) => f.startsWith("SENTBACK-")));
const rerun = files2.map((f) => JSON.parse(readFileSync(`receipts/${f}`, "utf8"))).filter((r) => r.chain_step === 1 && r.task.includes("Make it shorter and warmer"));
check("Fikra's rerun input contains Tarek's note", rerun.length === 1);
const hold2 = seen.filter((e) => e.type === "hold").at(-1);
check("new hold is revision 1 with a different chain id", hold2.revision === 1 && hold2.chainId !== holdEv.chainId);
ws.send(JSON.stringify({ type: "decision", chainId: holdEv.chainId, decision: "approve" }));
await new Promise((r) => setTimeout(r, 200));
check("old chain id can no longer be approved", seen.filter((e) => e.type === "error" && /No chain on hold/.test(e.message)).length >= 2);
ws.send(JSON.stringify({ type: "decision", chainId: hold2.chainId, decision: "approve" }));
await new Promise((r) => setTimeout(r, 300));
check("approved event", seen.some((e) => e.type === "approved" && e.chainId === hold2.chainId));
const appr = JSON.parse(readFileSync(`receipts/APPROVAL-${hold2.chainId}.json`, "utf8"));
check("approval record names Tarek and the approved receipt", appr.by === "Tarek" && appr.approved_receipt === hold2.lastReceipt);
ws.send(JSON.stringify({ type: "decision", chainId: hold2.chainId, decision: "approve" }));
await new Promise((r) => setTimeout(r, 200));
check("cannot approve the same chain twice", seen.filter((e) => e.type === "error" && /No chain on hold/.test(e.message)).length >= 3);


// ---- v0.7: contracts, brief, roll call ----
import { existsSync } from "node:fs";
import { checkTool } from "./tools.mjs";
import { computeStats, contractSummary } from "./stats.mjs";
import { listMedia, mediaResponse, listProjects, insights as mkInsights } from "./media.mjs";
import path from "node:path";
import { slug, projectFolder, saveStep, writeIndex, DELIVERABLES_ROOT } from "./deliverables.mjs";
import { readdirSync as rd, readFileSync as rf, statSync } from "node:fs";
check("19 contract files exist", rosterFile.agents.every((a) => a.file && existsSync(`contracts/${a.file}`)));
check("Karsa contract lists all nineteen agents", (() => { const t = readFileSync("contracts/01-Karsa.txt", "utf8"); return ["Hesab","Billion","Musa","Rasma","Samna","DAWWAR","Haraka","Zebda","Grandy","Driver"].every((n) => t.includes(n)); })());
check("no emoji in contract files", rosterFile.agents.every((a) => { const t = readFileSync(`contracts/${a.file}`, "utf8"); return !/[\u{1F300}-\u{1FAFF}]/u.test(t); }));
const beforeBrief = readdirSync("receipts").length;
ws.send(JSON.stringify({ type: "brief", task: "Prepare a launch concept for a test client" }));
await new Promise((r) => setTimeout(r, 1500));
const plan = seen.find((e) => e.type === "brief_plan");
check("Karsa receipt written for the plan", readdirSync("receipts").some((f) => f.startsWith("KR-")));
check("brief_plan lists BL, FK, KT, EG then GD", plan && plan.agents.join(",") === "BL,FK,KT,EG,GD");
check("Grandy audits last, Karsa is not in the chain", plan && plan.agents.at(-1) === "GD" && !plan.agents.includes("KR"));
check("each plan step has an assignment", plan && plan.assign.length === 5 && plan.assign.every((x) => x && x.length > 3));
const hold3 = seen.filter((e) => e.type === "hold").at(-1);
check("brief chain ends on hold awaiting Tarek", hold3 && hold3.chainId !== hold2.chainId && hold3.awaiting === "Tarek");
const briefRecs = readdirSync("receipts").filter((f) => /^(BL|FK|KT|EG|GD)-/.test(f)).map((f) => JSON.parse(readFileSync(`receipts/${f}`, "utf8"))).filter((r) => r.chain_id === hold3.chainId);
check("five brief receipts written, in order", briefRecs.length === 5 && briefRecs.sort((a, b) => a.chain_step - b.chain_step).map((r) => r.sender).join(",") === "Bolbol,Fikra,Maktob,El Generator,Grandy");
check("Fikra's task carries Karsa's assignment", briefRecs[1]?.task.includes("Karsa's assignment for you: Write the concept and tone"));
ws.send(JSON.stringify({ type: "brief", task: "   " }));
await new Promise((r) => setTimeout(r, 200));
check("empty brief rejected", seen.filter((e) => e.type === "error" && e.message === "Empty task").length >= 2);
ws.send(JSON.stringify({ type: "decision", chainId: hold3.chainId, decision: "approve" }));
await new Promise((r) => setTimeout(r, 300));
check("brief chain can be approved", seen.some((e) => e.type === "approved" && e.chainId === hold3.chainId));
const startsBefore = seen.filter((e) => e.type === "done").length;
ws.send(JSON.stringify({ type: "rollcall" }));
await new Promise((r) => setTimeout(r, 2500));
check("roll call finished", seen.some((e) => e.type === "rollcall_done"));
const rolled = new Set(seen.filter((e) => e.type === "done" && e.chainId && String(e.chainId).startsWith("ROLL-")).map((e) => e.code));
check("all 19 agents answered the roll call", rolled.size === 19);
check("roll call produced no hold and no approval", seen.filter((e) => e.type === "hold").length === 3);

// ---- v0.8: fenced tools ----
const R = path.resolve("workspace");
check("hello marks Banna and Wasla as able to write files", seen[0]?.agents.filter((a) => a.tools).map((a) => a.code).sort().join(",") === "BN,WS");
check("write inside workspace allowed", checkTool("Write", { file_path: "dr-wonder/index.html" }, R).ok);
check("read inside workspace allowed", checkTool("Read", { file_path: "dr-wonder/BRIEF.txt" }, R).ok);
check("write outside workspace denied", !checkTool("Write", { file_path: "../brain.mjs" }, R).ok);
check("absolute path outside denied", !checkTool("Write", { file_path: "/etc/hosts" }, R).ok);
check("read outside workspace denied", !checkTool("Read", { file_path: "../roster.json" }, R).ok);
check("sneaky dot-dot path denied", !checkTool("Edit", { file_path: "dr-wonder/../../brain.mjs" }, R).ok);
check("script file types denied", !checkTool("Write", { file_path: "dr-wonder/run.sh" }, R).ok && !checkTool("Write", { file_path: "x.command" }, R).ok);
// v1.1 (21 Nov 2026, Tarek): Banna and Wasla now get full, unrestricted Bash. checkTool is not agent-aware --
// the real gate is roster.json's per-agent "tools" list, which is what decides whether the SDK ever hands an
// agent the Bash tool in the first place (see "Bash granted only to Banna and Wasla in roster" below).
check("Bash allowed by checkTool (gate moved to roster.json tools list)", checkTool("Bash", { command: "ls" }, R).ok);
check("Bash granted only to Banna and Wasla in roster", rosterFile.agents.filter((a) => (a.tools || []).includes("Bash")).map((a) => a.code).sort().join(",") === "BN,WS");
check("web fetch denied", !checkTool("WebFetch", { url: "https://x.com" }, R).ok);
check("glob escaping workspace denied", !checkTool("Glob", { pattern: "../*" }, R).ok && !checkTool("Grep", { pattern: "x", path: ".." }, R).ok);
check("glob inside workspace allowed", checkTool("Glob", { pattern: "**/*.html" }, R).ok);
check("only Banna and Wasla have tools in roster", rosterFile.agents.filter((a) => a.tools).map((a) => a.code).sort().join(",") === "BN,WS");
check("Dr. Wonder brief exists in the workspace", existsSync("workspace/dr-wonder/BRIEF.txt"));

// ---- v0.9: deliverables folder, stage ----
check("slug makes a safe short name", slug("Dr. Wonder: the Wonderkind project!!") === "dr-wonder-the-wonderkind-project" && slug("???") === "project" && slug("a".repeat(100)).length <= 40);
const dirs = rd("test-deliverables").filter((d) => !d.startsWith("_"));
check("one project folder per chain, dated, no path tricks", dirs.length >= 3 && dirs.every((d) => /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+-[A-Za-z0-9_-]{1,4}$/.test(d)));
const briefDir = dirs.map((d) => `test-deliverables/${d}`).find((d) => rd(d).filter((f) => /^0\d-.*\.txt$/.test(f)).length === 5);
check("brief project folder has five step files in order", briefDir && rd(briefDir).filter((f) => /^0\d-.*\.txt$/.test(f)).join(",") === "01-Bolbol.txt,02-Fikra.txt,03-Maktob.txt,04-El_Generator.txt,05-Grandy.txt");
const idx = briefDir ? rf(`${briefDir}/INDEX.txt`, "utf8") : "";
check("index lists the brief, steps and approval status", /Brief: Prepare a launch concept/.test(idx) && /05-Grandy\.txt/.test(idx) && /Status: APPROVED by Tarek/.test(idx));
check("index says nothing is approved until Tarek approves", /Nothing here is approved until Tarek approves/.test(idx));
check("stub output is marked STUB in step files", briefDir && /STUB/.test(rf(`${briefDir}/03-Maktob.txt`, "utf8")));
check("step file shows task and output", briefDir && /TASK/.test(rf(`${briefDir}/02-Fikra.txt`, "utf8")) && /OUTPUT/.test(rf(`${briefDir}/02-Fikra.txt`, "utf8")));
check("deliverable event announced", seen.some((e) => e.type === "deliverable" && /test-deliverables/.test(e.folder)));
const sentBackIdx = dirs.map((d) => `test-deliverables/${d}/INDEX.txt`).map((p) => rf(p, "utf8")).some((t) => /SENT BACK by Tarek: Make it shorter and warmer/.test(t));
check("send-back status recorded in index", sentBackIdx);
check("roll call saved no project folders", rd("test-deliverables").filter((d) => !d.startsWith("_")).length === dirs.length);
const stage = rf("stage-2d.html", "utf8");
check("stage is full screen: fixed svg map and a full screen button", /position:fixed;inset:0/.test(stage) && /requestFullscreen/.test(stage));
check("stage has sound: per-agent tone, hum, chime, mute, no files", /createOscillator/.test(stage) && /chimeDone/.test(stage) && /humStart/.test(stage) && /Sound: off/.test(stage) && !/\.mp3|\.wav|<audio/.test(stage));
check("sound stays off until clicked", /soundOn=false/.test(stage) && /if\(!soundOn\|\|!AC\)/.test(stage));
check("stage has wires and nodes for every agent via roster", /wire hot|wire\.hot/.test(stage) && /class":"node"|"class":"node"/.test(stage));
check("stage respects reduced motion", /prefers-reduced-motion/.test(stage));
check("stage has no emoji and no purple or violet colours", !/[\u{1F300}-\u{1FAFF}]/u.test(stage) && !/purple|violet|#(8a2be2|9400d3|800080|9b59b6|7c3aed|8b5cf6|a855f7)/i.test(stage));

// ---- v1.0: WebGL sphere stage ----
// v1.21 the stage source lives in src/ (stage.html is a shell); test the joined source
const STAGE_SRC = rf("stage.html", "utf8") + "\n" + rf("dist/.stage.joined.js", "utf8") + "\n" + readdirSync("src/css").map((f) => rf("src/css/" + f, "utf8")).join("\n") + "\n" + rf("src/js/boot.js", "utf8");
const s3 = STAGE_SRC;
check("main stage loads three.js from the local vendor folder first", /<script src="vendor\/three\.min\.js"><\/script>/.test(s3) && existsSync("vendor/three.min.js") && statSync("vendor/three.min.js").size > 500000);
check("CDN fallback is pinned to r128", /three\.js\/r128\/three\.min\.js/.test(s3));
check("three.js licence included", existsSync("vendor/THREE-LICENSE.txt"));
check("sphere stage: core, shell, fibonacci sphere, wires, packets", /SphereGeometry/.test(s3) && /shell/.test(s3) && /function fib/.test(s3) && /QuadraticBezierCurve3/.test(s3) && /function packet/.test(s3));
check("orbit by drag, two-pointer pinch and raycast picking", /pointerdown/.test(s3) && /pointermove/.test(s3) && /"wheel"/.test(s3) && /Object\.keys\(touchPoints\)\.length>1/.test(s3) && /touchPoints\[e\.pointerId\]/.test(s3) && /Raycaster/.test(s3) && !/addEventListener\("touchmove"/.test(s3));
check("camera uses the workspace spring constants", /3\.8/.test(s3) && /\.88/.test(s3));
check("spatial sound: HRTF panner per agent and a moving listener", /HRTF/.test(s3) && /createPanner/.test(s3) && /updateListener/.test(s3));
check("v1.21 sound on by default, wakes on first touch, remembers off", /cerebro\.sound/.test(s3) && /function soundWake/.test(s3) && /visibilitychange/.test(s3));
check("no-WebGL fallback and reduced motion", /buildFallback/.test(s3) && /prefers-reduced-motion/.test(s3));
check("main stage has no emoji and no purple or violet", !/[\u{1F300}-\u{1FAFF}]/u.test(s3) && !/purple|violet|#(8a2be2|9400d3|800080|9b59b6|7c3aed|8b5cf6|a855f7)/i.test(s3));
check("main stage handles every brain event the old stage handled", ["hello","start","working","done","blocked","file","file_denied","deliverable","brief_start","brief_plan","brief_stopped","rollcall_start","rollcall_done","chain_start","hold","approved","sent_back","chain_stopped"].every((t) => s3.includes('"' + t + '"')));
check("2D stage kept as stage-2d.html", existsSync("stage-2d.html"));

// ---- v1.2: stats, cards, tour ----
check("brain sends a stats event when the stage connects", seen.some((e) => e.type === "stats" && e.agents && e.agents.GD));
check("hello carries contract summary and deliverables per agent", seen[0]?.agents.find((a) => a.code === "BL")?.summary?.startsWith("Bolbol holds three lanes") && seen[0].agents.find((a) => a.code === "BL").delivers.includes("Claim ledger"));
const someRec = readdirSync("receipts").filter((f) => /^[A-Z]{2}-\d+\.json$/.test(f)).map((f) => JSON.parse(rf(`receipts/${f}`, "utf8")));
check("receipts now record how long each task took", someRec.length > 0 && someRec.every((r) => typeof r.duration_ms === "number" && r.duration_ms >= 0));
const lastStats = seen.filter((e) => e.type === "stats").at(-1).agents;
check("stats count Grandy's audits and approvals from the brief", lastStats.GD.done >= 1 && lastStats.GD.approved >= 1);
check("roll call is not counted as work", lastStats.MU.tasks === 0 && lastStats.HS.tasks === 0);
// unit test on a fixed receipts folder
const SD = "/tmp/stats-test"; rmSync(SD, { recursive: true, force: true }); (await import("node:fs")).mkdirSync(SD, { recursive: true });
const W = (await import("node:fs")).writeFileSync, NOW = Date.UTC(2026, 10, 13, 12);
W(`${SD}/FK-${NOW - 3600e3}.json`, JSON.stringify({ receipt_id: `FK-${NOW - 3600e3}`, chain_id: "CH-1", duration_ms: 4000, stub: false }));
W(`${SD}/KT-${NOW - 3500e3}.json`, JSON.stringify({ receipt_id: `KT-${NOW - 3500e3}`, chain_id: "CH-1", duration_ms: 2000, stub: false }));
W(`${SD}/FK-${NOW - 2 * 86400e3}.json`, JSON.stringify({ receipt_id: `FK-${NOW - 2 * 86400e3}`, chain_id: "CH-2", duration_ms: 6000, stub: false }));
W(`${SD}/FK-${NOW - 100}.json`, JSON.stringify({ receipt_id: `FK-${NOW - 100}`, chain_id: "ROLL-1", stub: false }));
W(`${SD}/KT-${NOW - 50}.json`, JSON.stringify({ receipt_id: `KT-${NOW - 50}`, stub: true }));
W(`${SD}/APPROVAL-CH-1.json`, JSON.stringify({ chain_id: "CH-1" }));
W(`${SD}/SENTBACK-CH-2-r0.json`, JSON.stringify({ chain_id: "CH-2" }));
W(`${SD}/BLOCKED-KT-${NOW}.json`, JSON.stringify({ code: "KT", stub: false }));
const ust = computeStats(SD, rosterFile, { now: NOW });
check("stats: Fikra 2 tasks, roll call excluded, average time 5s", ust.FK.tasks === 2 && ust.FK.avgMs === 5000);
check("stats: Fikra 1 approved, 1 sent back, 50% rate", ust.FK.approved === 1 && ust.FK.sentBack === 1 && ust.FK.approvalRate === 0.5);
check("stats: Maktob's stub receipt excluded, blocked counted", ust.KT.done === 1 && ust.KT.blocked === 1 && ust.KT.tasks === 2);
check("stats: 14-day chart puts tasks on the right days", ust.FK.days.length === 14 && ust.FK.days[13] === 1 && ust.FK.days[11] === 1);
check("stats: agent with no runs shows zeros, not estimates", ust.HS.tasks === 0 && ust.HS.avgMs === null && ust.HS.approvalRate === null && ust.HS.lastAt === null);
check("contract summary reads Driver's rules as his list", contractSummary(rf("contracts/08-Driver.txt", "utf8")).delivers[0] === "Read-only, always");
const s12 = STAGE_SRC;
check("stage: mobile tour overview and sequenced agent cards", /function startTour/.test(s12) && /tourPhase="overview"/.test(s12) && /tourPhase==="overview"/.test(s12) && /tourPhase==="showcase"/.test(s12) && /id="acard"/.test(s12));
check("stage: mobile landing radius stays close to the sphere", /function initialRadius/.test(s12) && /R\*2\.85/.test(s12));
check("stage: mobile world load preserves the landing camera until user input", /innerWidth<=768&&!cameraTouched/.test(s12) && /cameraTouched=true/.test(s12));
check("stage: mobile top controls and environment pills avoid native touch handling", /#wsA #wsenv\{display:flex!important;position:fixed!important/.test(s12) && /#wsA #wsorbit/.test(s12) && /#stagemain\{overscroll-behavior:none;touch-action:none\}/.test(s12));
check("stage: top navigation keeps language, centered logos and menu in a three-column grid", /grid-template-columns:1fr auto 1fr/.test(s12) && /#hzTopBar #langb\{[^}]*display:inline-flex!important/.test(s12) && /#hzTopBar #brand\{[^}]*display:flex!important/.test(s12) && /#hzTopBar #wsmMenu/.test(s12));
check("stage: Tarek media plays with sound in its media panel (v2.1), and sound is retried on the first gesture", /\{id:"trk",ch:"Tarek",[^}]*sound:true\}/.test(s12) && /muted:typeof saved\.muted==="boolean"\?saved\.muted:!d\.sound/.test(s12) && /setTimeout\(mpSoundApply,0\)/.test(s12) && /CerebroTarekMediaUnlock/.test(s12));
check("stage: the old docked Tarek widget starts hidden; Tarek lives in the Media Panels (v2.1)", /hidden:st\.p21\?!!st\.hidden:true/.test(s12) && /\{id:"trk",ch:"Tarek"/.test(s12));
check("stage: sphere control opens all environments and camera mode is exposed", /id="wsenvtoggle"/.test(s12) && /function wsEnvMenuRender/.test(s12) && /#wsenvmenu\.open/.test(s12) && /#wsA #handsb\{[\s\S]*display:inline-flex!important/.test(s12));
check("stage: all supplied English and Arabic fonts are declared", ["Vonca-Regular.otf","Vonca-Medium.otf","Vonca-Semibold.otf","Vonca-Bold.otf","GE-SS-Text-Light.otf","GE-Dinar-One-Medium.otf"].every((f) => s12.includes(f)));
check("stage: 3D agent labels load Vonca and GE instead of Inter and Cairo", /document\.fonts\.load\('500 48px Vonca'\)/.test(s12) && /document\.fonts\.load\('500 48px GE'\)/.test(s12) && !/\bInter\b|\bCairo\b/.test(s12));
check("stage: full-screen atmosphere overlays never block canvas clicks", /\.app-viewport>\.hud-layer>\.grain[^{}]*\{[^}]*pointer-events:none!important/.test(s12) && /\.app-viewport>\.hud-layer>\.vig[^{}]*\{[^}]*pointer-events:none!important/.test(s12));
check("stage: agents orbit the core", /orbit\.rotation\.y\+=/.test(s12));
check("stage: card says where numbers come from, and marks stub data", /Counted from the receipts on this Mac/.test(s12) && /STUB TEST DATA/.test(s12));
check("stage: timers use real time, not frame count", /interactT\+=real/.test(s12));
check("stage: tap ripple radius stays non-negative on mid-frame input", /Math\.min\(1,Math\.max\(0,\(now-r\.t\)/.test(s12));
check("keyboard controls remain separate from the mobile tour", !/e\.key==="t"/.test(s12) && /e\.key==="b"/.test(s12) && /e\.key==="f"/.test(s12) && /Escape/.test(s12) && /camMom/.test(s12) && !/id="tour"/.test(s12));
check("stage handles the stats event", s12.includes('"stats"'));

// ---- v1.3: portfolio, projects, insights, realism ----
check("brain sends an overview with media, projects and insights", seen.some((e) => e.type === "overview" && Array.isArray(e.media) && Array.isArray(e.projects) && e.insights && Array.isArray(e.insights.daily)));
const PF = "/tmp/pf-test"; rmSync(PF, { recursive: true, force: true }); (await import("node:fs")).mkdirSync(`${PF}/Campaigns`, { recursive: true });
const WF = (await import("node:fs")).writeFileSync; WF(`${PF}/one.jpg`, "x"); WF(`${PF}/Campaigns/two.mp4`, "x"); WF(`${PF}/notes.txt`, "x"); WF("/tmp/pf-outside.jpg", "SECRET");
(await import("node:fs")).symlinkSync("/tmp/pf-outside.jpg", `${PF}/escape.jpg`);
const ml = listMedia(PF);
check("portfolio lists images and videos in subfolders, skips other files", ml.length === 2 && ml.some((m) => m.kind === "video" && m.folder === "Campaigns") && !ml.some((m) => m.file === "notes.txt"));
check("portfolio skips links that point outside the folder", !ml.some((m) => m.file === "escape.jpg"));
check("media server refuses paths outside the folder", mediaResponse(PF, "/media/..%2F..%2Fetc%2Fpasswd").status === 404 && mediaResponse(PF, "/media/escape.jpg").status === 403);
check("media server refuses non-media files", mediaResponse(PF, "/media/notes.txt").status === 403);
check("media server serves a range for video seeking", mediaResponse(PF, "/media/Campaigns/two.mp4", "bytes=0-0").status === 206);
const PJ = "/tmp/pj-test"; rmSync(PJ, { recursive: true, force: true }); (await import("node:fs")).mkdirSync(`${PJ}/d/2026-11-13-x-1234`, { recursive: true });
WF(`${PJ}/d/2026-11-13-x-1234/INDEX.txt`, "DELIVERABLES INDEX\nBrief: Test brief\nChain: CH-1   Revision: 0\nStatus: APPROVED by Tarek\n\nSTEPS, IN ORDER\n01-Bolbol.txt   Bolbol   receipt BL-1\n02-Grandy.txt   Grandy   receipt GD-1\n");
WF(`${PJ}/projects.txt`, "# my list\nMOJ submission | In review | Components A to E\nEl Batron OS\n");
const pl = listProjects(`${PJ}/d`, PJ);
check("projects come from deliverables and projects.txt", pl.length === 3 && pl[0].name === "Test brief" && pl[0].steps === 2 && /APPROVED/.test(pl[0].status) && pl[1].name === "MOJ submission" && pl[2].status === "not set");
const ins = mkInsights(ust, SD, { waiting: 0 });
check("insights are counted, not estimated", ins.approved === 1 && ins.sentBack === 1 && ins.approvalRate === 0.5 && ins.daily.length === 14 && ins.busiest[0].code === "FK");
const s13 = STAGE_SRC;
check("stage loads bloom, passes and studio lighting from the local vendor file", /vendor\/three-extras\.js/.test(s13) && existsSync("vendor/three-extras.js") && /UnrealBloomPass/.test(rf("vendor/three-extras.js", "utf8")));
check("PBR: physical materials and image-based lighting", /MeshPhysicalMaterial/.test(s13) && /PMREMGenerator/.test(s13) && /RoomEnvironment/.test(s13) && /clearcoat/.test(s13));
check("connectors are shader tubes whose glow follows status", /TubeGeometry/.test(s13) && /function flowMaterial/.test(s13) && /uBlink/.test(s13) && /state==="working"\?1\.3/.test(s13));
check("every agent except Karsa has a hologram kind", rosterFile.agents.filter((a) => a.code !== "KR").every((a) => new RegExp(a.code + ':"').test(s13)));
check("latest output shown as a holographic panel", /function showOutputHolo/.test(s13) && /holoTextMaterial/.test(s13));
check("portfolio ring in 3D, plus Projects, Portfolio and Insights dock, plus lightbox", /function buildGallery/.test(s13) && /data-t="portfolio"/.test(s13) && /data-t="insights"/.test(s13) && /id="lightbox"/.test(s13));
check("empty portfolio says how to add work, nothing invented", /YOUR WORK GOES HERE/.test(s13) && /No media yet/.test(s13));
check("lite mode switch turns bloom off", /lite=1/.test(s13));

// ---- v1.4: served stage, hands, cinema ----
const get = async (u, h = {}) => { const r = await fetch(`http://localhost:${PORT}${u}`, { headers: h }); return { s: r.status, t: r.headers.get("content-type") || "" }; };
check("stage is served at http://localhost/ for camera access", (await get("/")).s === 200 && /text\/html/.test((await get("/")).t));
check("vendor files served with the right types (js, wasm)", /javascript/.test((await get("/vendor/mediapipe/vision_bundle.mjs")).t) && /wasm/.test((await get("/vendor/mediapipe/wasm/vision_wasm_internal.wasm")).t));
check("Vonca and GE font files are served to the stage", (await Promise.all(["Vonca-Regular.otf","Vonca-Medium.otf","Vonca-Semibold.otf","Vonca-Bold.otf","GE-SS-Text-Light.otf","GE-Dinar-One-Medium.otf"].map((f) => get(`/assets/fonts/${f}`)))).every((r) => r.s === 200 && r.t === "font/otf"));
check("brain code, roster, contracts and receipts are never served", (await Promise.all(["/brain.mjs", "/roster.json", "/contracts/01-Karsa.txt", "/receipts/x.json", "/vendor/%2e%2e/brain.mjs", "/package.json"].map((u) => get(u)))).every((r) => r.s === 404 || r.s === 403));
const vm = await import("node:vm"); const hm = { exports: {} };
vm.runInNewContext(rf("hands.js", "utf8"), { module: hm, globalThis: {}, Math, Date });
const HAND = hm.exports;
const fakeHand = new Function("// Builds 21 landmarks for a right hand seen by the camera, palm facing camera, fingers up (image y grows downward).\nfunction fakeHand(pose, cx = 0.5, cy = 0.6, s = 0.18) {\n  const P = (x, y, z = 0) => ({ x: cx + x * s, y: cy + y * s, z });\n  const L = new Array(21);\n  L[0] = P(0, 0.5);\n  const fingers = { index: [1, -0.3], middle: [0.35, -0.35], ring: [-0.3, -0.3], pinky: [-0.85, -0.2] }; // x offset of MCP (mirrored hand)\n  const base = { index: 5, middle: 9, ring: 13, pinky: 17 };\n  const extended = { open: [\"index\", \"middle\", \"ring\", \"pinky\"], point: [\"index\"], pinch: [\"middle\", \"ring\", \"pinky\"], fist: [], thumbs_up: [], thumbs_down: [] }[pose];\n  for (const f of Object.keys(fingers)) {\n    const [mx] = fingers[f], b = base[f], up = extended.includes(f);\n    L[b] = P(mx * 0.35, -0.05);\n    if (up) { L[b + 1] = P(mx * 0.38, -0.45); L[b + 2] = P(mx * 0.4, -0.75); L[b + 3] = P(mx * 0.42, -1.0); }\n    else { L[b + 1] = P(mx * 0.35, -0.3); L[b + 2] = P(mx * 0.33, -0.15); L[b + 3] = P(mx * 0.32, 0.0); }\n  }\n  // thumb\n  if (pose === \"pinch\") { L[1] = P(0.55, 0.3); L[2] = P(0.75, 0.05); L[3] = P(0.6, -0.4); }\n  else if (pose === \"thumbs_up\") { L[1] = P(0.45, 0.3); L[2] = P(0.6, -0.1); L[3] = P(0.62, -0.5); L[4] = P(0.63, -0.85); }\n  else if (pose === \"thumbs_down\") { L[1] = P(0.45, 0.45); L[2] = P(0.6, 0.75); L[3] = P(0.62, 1.05); L[4] = P(0.63, 1.35); }\n  else if (pose === \"fist\") { L[1] = P(0.45, 0.35); L[2] = P(0.5, 0.15); L[3] = P(0.35, 0.05); L[4] = P(0.2, 0.0); }\n  else { L[1] = P(0.5, 0.35); L[2] = P(0.85, 0.15); L[3] = P(1.05, -0.05); L[4] = P(1.2, -0.2); }\n  if (pose === \"pinch\") { L[8] = P(0.62, -0.62); L[7] = P(0.5, -0.6); L[6] = P(0.4, -0.45); L[4] = P(0.64, -0.6); }\n  return L;\n}\n\n" + "; return fakeHand;")();
check("gestures: open, point, pinch, fist, thumbs up and thumbs down are read correctly",
  ["open", "point", "pinch", "fist", "thumbs_up", "thumbs_down"].every((p) => HAND.classify(fakeHand(p)).name === p));
check("gestures: a fist is never read as a pinch", HAND.classify(fakeHand("fist")).name !== "pinch");
check("gestures: reading is the same wherever the hand is in the picture", HAND.classify(fakeHand("pinch", 0.2, 0.3)).name === "pinch" && HAND.classify(fakeHand("open", 0.8, 0.7)).name === "open");
const stb = new HAND.Stabilizer(90);
check("gestures: a flicker shorter than 90 ms is ignored", stb.push("open", 0) === "none" && stb.push("open", 100) === "open" && stb.push("pinch", 120) === "open" && stb.push("open", 140) === "open");
check("gestures: a steady gesture is accepted after 90 ms", stb.push("pinch", 200) === "open" && stb.push("pinch", 250) === "open" && stb.push("pinch", 300) === "pinch");
const s14 = STAGE_SRC;
check("stage: hand tracking, gloves, gesture cursor and camera preview", /CerebroHands\.startTracker/.test(s14) && /makeGloves/.test(s14) && /id="hcursor"/.test(s14) && /id="hcam"/.test(s14));
check("stage: pinch tap clicks, pinch hold moves panels or rotates, two hands zoom, swipe, fist closes",
  /function endPinch/.test(s14) && /move panel/.test(s14) && /gest\("rotate"\)/.test(s14) && /gest\("zoom"\)/.test(s14) && /next agent/.test(s14) && /hold to close/.test(s14));
check("stage: thumbs-up approval needs a 1.6 s hold and only counts while something waits", /thumbs_up"\?1\.6/.test(s14) && /approval only counts once something is waiting/.test(s14));
check("stage: panels move with the mouse and remember their place", /function placePanel/.test(s14) && /cerebro\.panels/.test(s14) && /resetPanels/.test(s14));
check("stage: cinema: depth of field, lens pass, nebula, one anamorphic streak, no lens HUD text (v1.21)", /BokehPass/.test(s14) && /uCA/.test(s14) && /gradient nebula sky/.test(s14) && /anamorphic/.test(s14) && !/LENS "\+mm/.test(s14) && !/id="hud"/.test(s14));
check("stage: gradients run cyan, blue and amber with no purple or violet", /linear-gradient\(90deg,#5ee1ff/.test(s14) && !/purple|violet|#(8a2be2|9400d3|800080|9b59b6|7c3aed|8b5cf6|a855f7)/i.test(s14 + rf("hands.js", "utf8")));
check("stage: lite mode turns off depth of field, bloom and lens", /REDUCED_FX=\/\[\?&\]lite=1\//.test(s14) && /if\(THREE\.EffectComposer&&THREE\.UnrealBloomPass&&!REDUCED_FX\)/.test(s14));
check("MediaPipe is bundled locally and the hand model is the only download", existsSync("vendor/mediapipe/vision_bundle.mjs") && existsSync("vendor/mediapipe/wasm/vision_wasm_internal.wasm") && /storage\.googleapis\.com\/mediapipe-models/.test(rf("hands.js", "utf8")));

// ---- v1.5: sharing, access code, logo, looping analytics ----
const os2 = await import("node:os"); const lanIp = Object.values(os2.networkInterfaces()).flat().find((n) => n && n.family === "IPv4" && !n.internal)?.address;
const j = async (u, o = {}) => { try { const r = await fetch(u, o); return { s: r.status, c: r.headers.get("set-cookie") || "", b: await r.text() }; } catch (e) { return { s: 0, b: String(e) }; } };
const who = JSON.parse((await j(`http://localhost:${PORT}/api/whoami`)).b);
check("on the Mac itself no code is needed", who.local === true && who.authed === true && who.share === false);
check("by default the brain is not reachable from the network", !lanIp || (await j(`http://${lanIp}:${PORT}/`)).s === 0);
check("a web page from another site cannot read the brain", (await j(`http://localhost:${PORT}/api/overview`, { headers: { Origin: "https://evil.example" } })).s === 403);
const wsTry = (url, opts) => new Promise((r) => { const w = new WebSocket(url, opts); w.on("open", () => { w.close(); r(true); }); w.on("error", () => r(false)); });
check("a web page from another site cannot open the live connection", (await wsTry(`ws://localhost:${PORT}`, { origin: "https://evil.example" })) === false);
check("with sharing off, the code door does not exist", (await j(`http://localhost:${PORT}/auth?code=123456`)).s === 404);
const SP = 8795, sb = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", CEREBRO_SHARE: "1", CEREBRO_CODE: "424242", PORT: String(SP), CEREBRO_DELIVERABLES: "test-deliverables" } });
let sbOut = ""; await new Promise((r) => sb.stdout.on("data", (d) => { sbOut += d; if (sbOut.includes("Access code")) r(); }));
check("share mode prints the iPad address and the access code", /On the iPad open:\s+http:\/\//.test(sbOut) && /Access code:\s+424242/.test(sbOut));
if (lanIp) {
  const B = `http://${lanIp}:${SP}`;
  check("iPad can load the stage page before entering the code", (await j(`${B}/`)).s === 200);
  check("iPad sees no projects, media or data without the code", (await j(`${B}/api/overview`)).s === 401 && (await j(`${B}/media/x.jpg`)).s === 401);
  check("iPad cannot open the live connection without the code", (await wsTry(`ws://${lanIp}:${SP}`)) === false);
  check("a wrong code is refused", (await j(`${B}/auth?code=111111`)).s === 401);
  const ok = await j(`${B}/auth?code=424242`); const ck = (ok.c.match(/cerebro=[a-f0-9]{48}/) || [])[0];
  check("the right code gives a private session cookie", ok.s === 200 && JSON.parse(ok.b).token.length === 48 && !!ck && /HttpOnly/.test(ok.c) && /SameSite=Strict/.test(ok.c));
  check("with the code, the iPad gets data and the live connection", (await j(`${B}/api/overview`, { headers: { Cookie: ck } })).s === 200 && (await wsTry(`ws://${lanIp}:${SP}`, { headers: { Cookie: ck } })) === true);
  check("a made-up cookie does not work", (await j(`${B}/api/overview`, { headers: { Cookie: "cerebro=" + "a".repeat(48) } })).s === 401);
  for (let i = 0; i < 5; i++) await j(`${B}/auth?code=000000`);
  check("five wrong codes lock that device out for a minute", (await j(`${B}/auth?code=424242`)).s === 429);
} else console.log("SKIP  network sharing checks: this computer has no network address");
sb.kill();
const s15 = STAGE_SRC;
const png = (await import("node:fs")).readFileSync("assets/nojara-logo-white.png");
check("NOJARA logo is the supplied file, PNG with transparency, untouched", png.length === 32708 && png[25] === 6);
check("logo shown top-left and on the code screen, served by the brain", (s15.match(/assets\/nojara-logo-white\.png/g) || []).length === 2 && (await get("/assets/nojara-logo-white.png")).s === 200);
check("stage connects to whichever address it was opened from", /location\.host/.test(s15) && /api\/whoami/.test(s15) && /id="gate"/.test(s15));
check("agent panel: big line chart, gauge, outcome bars, all looping", /class="line"/.test(s15) && /class="area"/.test(s15) && /class="scan"/.test(s15) && /class="ticks"/.test(s15) && /class="ob"/.test(s15) &&
  ["cDraw", "cGrowY", "cGrowX", "cRing", "cScan", "cSpin"].every((k) => new RegExp("@keyframes " + k).test(s15)) && /7s [^;]*infinite/.test(s15));
check("agent panel is wider with larger numbers", /width:min\(560px/.test(s15) && /font-size:30px/.test(s15));
check("looping charts stop for reduced motion", /prefers-reduced-motion:reduce\)\{#acard \.bar/.test(s15));
check("Camera mode explains itself when the camera is not allowed", /Camera mode needs a secure address/.test(s15) && /camera was blocked in this frame/.test(s15));

ws.close(); brain.kill();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
