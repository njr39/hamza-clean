// v1.24 checks: last-call recall, the WhatsApp owner guard, Google Calendar link. Nothing real is called: ElevenLabs and Google are faked.
// Run: node test-v124.mjs
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
import { makeChannels, readOwners } from "./channels.mjs";
import { makeGcal, BRIDGE_SOURCE } from "./gcal.mjs";
import { makeRegister } from "./register.mjs";
let pass = 0, fail = 0; const check = (name, ok) => { console.log((ok ? "PASS  " : "FAIL  ") + name); ok ? pass++ : fail++; };
const TMP = mkdtempSync(path.join(os.tmpdir(), "hamza-v124-"));
const J = (o, status = 200) => ({ ok: status < 400, status, json: async () => o, text: async () => JSON.stringify(o) });

// ---------- channels: who is talking ----------
{ const keyFile = path.join(TMP, "vk"); writeFileSync(keyFile, "sk_test\n");
  const owners = path.join(TMP, "owners"); process.env.HAMZA_WHATSAPP_OWNER_FILE = owners;
  const convs = {
    conv_wa: { metadata: { conversation_initiation_source: "whatsapp", whatsapp: { whatsapp_user_id: "201000000001" } }, conversation_initiation_client_data: { dynamic_variables: { system__channel: "whatsapp", system__caller_id: "201000000001" } } },
    conv_web: { metadata: { conversation_initiation_source: "js_sdk" }, conversation_initiation_client_data: { dynamic_variables: {} } },
    conv_old: { metadata: { conversation_initiation_source: "js_sdk" }, analysis: { data_collection_results: { next_step: { value: "Send Bolbol the real MNHD website" }, open_items: { value: "Logo, price list" } } } },
  };
  const list = { conversations: [
    { conversation_id: "conv_now", status: "in-progress", user_message_count: 2 },
    { conversation_id: "conv_old", status: "done", user_message_count: 9, start_time_unix_secs: Math.floor(Date.now() / 1000) - 7200, call_duration_secs: 600, call_summary_title: "Madinat Masr Ad Campaign", transcript_summary: "Campaign on hold: website link wrong, logo missing.", conversation_initiation_source: "js_sdk" },
    { conversation_id: "conv_empty", status: "done", user_message_count: 0 } ] };
  let calls = 0; const events = [];
  const fakeFetch = async (url) => { calls++; const u = String(url);
    if (u.includes("/conversations?")) return J(list);
    const id = decodeURIComponent(u.split("/conversations/")[1] || ""); return convs[id] ? J(convs[id]) : J({ detail: "nope" }, 404); };
  const CH = makeChannels({ keyFile, ownerFile: owners, agentId: "agent_x", root: path.join(TMP, "deliv"), send: (e) => events.push(e), fetchImpl: fakeFetch });
  check("a call with no conversation id still works (old tool setups)", (await CH.check("")).ok);
  CH.markStage("conv_stage"); check("a call the stage reported is trusted without asking ElevenLabs", (await CH.check("conv_stage")).channel === "stage");
  check("a web call is allowed", (await CH.check("conv_web")).ok);
  const r1 = await CH.check("conv_wa");
  check("WhatsApp from a number not on the list gets the demo only (27 Nov 2026: never a refusal, never real work)", !r1.ok && r1.guest === true && r1.demo === true && /DEMO ON WHATSAPP/.test(r1.say));
  check("and the stage is asked whether to allow that number", events.some((e) => e.type === "whatsapp_request" && e.number === "201000000001"));
  check("the stage's Allow saves the number", CH.allow("+20 100 000 0001") && readOwners(owners).includes("201000000001"));
  check("then WhatsApp from that number works", (await CH.check("conv_wa")).ok && events.some((e) => e.type === "whatsapp_allowed"));
  const r2 = await CH.check("conv_unknown");
  check("a conversation ElevenLabs cannot confirm is refused (fail closed)", !r2.ok);
  const lc = await CH.recentCalls({ exclude: "conv_now" });
  check("last calls come back with ElevenLabs' summary, skipping the live call and empty ones", lc.length === 1 && lc[0].title === "Madinat Masr Ad Campaign" && /website/.test(lc[0].summary));
  check("the next step and open items from the call analysis are kept", lc[0].next_step === "Send Bolbol the real MNHD website" && lc[0].open_items === "Logo, price list");
  check("where we stopped reads naturally", /Last call \(2 hours ago, "Madinat Masr Ad Campaign"\): Send Bolbol/.test(CH.stopLine(lc[0])));
  const before = calls; await CH.recentCalls({ exclude: "conv_now" });
  check("call summaries are cached, not fetched every time", calls === before);
  check("call summaries are saved on disk for after a restart", existsSync(path.join(TMP, "deliv", "_ledger", "calls.json")));
}

// ---------- Google Calendar ----------
{ const root = path.join(TMP, "g"); mkdirSync(root, { recursive: true });
  let t = Date.parse("2026-11-16T10:00:00");
  const R = makeRegister({ root, roster: { agents: [{ code: "BL", name: "Bolbol" }] }, send: () => {}, now: () => t, seed: false });
  R.update({ action: "create", name: "UNMADE" });
  R.addDate({ title: "UNMADE shoot", date: "2026-12-02", time: "15:00", kind: "shoot", project: "UNMADE", remind_before_minutes: 60 });
  R.addDate({ title: "Send deck", date: "2026-11-18", kind: "deadline" });
  const cfg = path.join(TMP, "gcal.json"), calls = [];
  const G = makeGcal({ root, dates: () => R.syncDates(), file: cfg, now: () => t, fetchImpl: async (url, o) => { const b = JSON.parse(o.body); calls.push(b);
    if (b.key !== "k1") return J({ error: "not allowed" });
    if (b.action === "upsert") return J({ ok: true, event_id: "ev-" + b.item.id });
    if (b.action === "list") return J({ ok: true, events: [{ title: "Lunch with Khalid", start: "2026-11-16T13:00", end: "2026-11-16T14:00", all_day: false }] });
    return J({ ok: true }); } });
  check("not linked: nothing is sent to Google", (await G.sync()).linked === false && calls.length === 0 && (await G.events("2026-11-16")).length === 0);
  writeFileSync(cfg, JSON.stringify({ url: "https://script.google.com/macros/s/x/exec", key: "k1" }));
  const s1 = await G.sync();
  check("linked: every open date is copied into the Hamza calendar", s1.made === 2 && calls.filter((c) => c.action === "upsert").length === 2);
  const shoot = calls.find((c) => c.action === "upsert" && c.item.title === "UNMADE shoot");
  check("with its time, project name and the reminder an hour before", shoot.item.time === "15:00" && shoot.item.project_name === "UNMADE" && shoot.item.remind_before === 60);
  calls.length = 0; await G.sync(); check("nothing changed: nothing re-sent", calls.length === 0);
  R.dateOp({ action: "move", title: "Send deck", date: "2026-11-19" }); await G.sync();
  check("a moved date is updated in Google", calls.length === 1 && calls[0].item.date === "2026-11-19" && calls[0].item.event_id === "ev-" + calls[0].item.id);
  calls.length = 0; R.dateOp({ action: "done", title: "Send deck" }); await G.sync();
  check("a date marked done leaves the Google calendar", calls.length === 1 && calls[0].action === "delete");
  const ev = await G.events("2026-11-16", 1);
  check("Tarek's own Google events are read for the brief", ev.length === 1 && ev[0].kind === "google" && ev[0].time === "13:00" && ev[0].derived === true);
  writeFileSync(cfg, JSON.stringify({ url: "https://script.google.com/macros/s/x/exec", key: "wrong" })); R.addDate({ title: "New one", date: "2026-11-25" });
  const s3 = await G.sync(); check("a bad key is reported, not hidden", s3.ok === false && /not allowed/.test(G.state().error));
  check("the bridge script carries the key placeholder and only writes to the Hamza calendar", BRIDGE_SOURCE.includes("__HAMZA_KEY__") && /CAL_NAME = 'Hamza'/.test(BRIDGE_SOURCE) && !/getDefaultCalendar\(\)\.create/.test(BRIDGE_SOURCE));
}

// ---------- the brain: the guard in front of every Hamza tool ----------
const DELIV = path.join(TMP, "deliv2"); mkdirSync(DELIV, { recursive: true });
const PORT = 8933, KEY = "k-" + Date.now();
const brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_HAMZA_KEY: KEY, CEREBRO_HAMZA_KEY_FILE: path.join(TMP, "nokey"), CEREBRO_VOICE_KEY_FILE: path.join(TMP, "novoice"), HAMZA_GCAL_FILE: path.join(TMP, "nogcal"), HAMZA_WHATSAPP_OWNER_FILE: path.join(TMP, "noowner") } });
let out = ""; brain.stdout.on("data", (b) => (out += b)); brain.stderr.on("data", (b) => (out += b));
await new Promise((r) => setTimeout(r, 2500));
const tool = (n, body) => fetch(`http://127.0.0.1:${PORT}/hamza/${n}`, { method: "POST", headers: { "X-Hamza-Key": KEY, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }).then((r) => r.json());
try {
  check("brain reports version 1.2x and says whether Google is linked", await fetch(`http://127.0.0.1:${PORT}/api/whoami`).then((r) => r.json()).then((w) => /^1\.2[4-9]/.test(w.version) && w.gcal === false));
  check("startup says how to link Google and WhatsApp", /gcal-setup/.test(out) && /whatsapp-owner/.test(out));
  const refused = await tool("projects", { conv: "conv_from_somewhere" });
  check("a conversation that cannot be confirmed gets no project data", refused.refused === true && !refused.projects);
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}`); await new Promise((r) => ws.on("open", r));
  ws.send(JSON.stringify({ type: "hamza_conv", id: "conv_stage_call" })); await new Promise((r) => setTimeout(r, 300));
  const ok = await tool("projects", { conv: "conv_stage_call" });
  // 27 Nov 2026 (39): whoami tells Hamza who is on the chat; an unconfirmed chat gets neither the owner nor a PDF
  check("whoami on Tarek's own session says owner, full studio", (await tool("whoami", { conv: "conv_stage_call" })).owner === true);
  check("whoami and demo_pdf on a chat that cannot be confirmed are refused", (await tool("whoami", { conv: "conv_from_somewhere" })).refused === true && (await tool("demo_pdf", { conv: "conv_from_somewhere", idea: "x" })).refused === true);
  check("idea PDF links: an unknown or malformed /d/ link is 404, nothing else is listed", (await fetch(`http://127.0.0.1:${PORT}/d/00000000000000000000000000000000.pdf`)).status === 404 && (await fetch(`http://127.0.0.1:${PORT}/d/../brain.mjs`)).status !== 200);
  check("the stage's own call is served", Array.isArray(ok.projects));
  const b = await tool("briefing", { conv: "conv_stage_call" });
  check("briefing says the channel and where we stopped (or why it can't)", b.channel === "stage" && typeof b.where_we_stopped === "string");
  const cal = await tool("calendar", { conv: "conv_stage_call" });
  check("the calendar says Google is not linked yet", cal.google_linked === false);
  const panel = await fetch(`http://127.0.0.1:${PORT}/api/reg/calendar`).then((r) => r.json());
  check("the calendar panel gets the Google link state", panel.google && panel.google.linked === false);
  ws.close();
} finally { brain.kill(); }

// ---------- stage ----------
const st = readFileSync("dist/stage.js", "utf8");
check("the stage reports its call id to the brain", /type:"hamza_conv"/.test(st));
check("WhatsApp tasks and the Allow card appear in the Hamza widget", /"whatsapp_request"/.test(st) && /whatsapp_allow/.test(st) && /\[WhatsApp\]/.test(st));
check("Google events show in the calendar and the morning brief", /GOOGLE CALENDAR TODAY/.test(st) && /hqgsync/.test(st));
check("no emoji and no purple in the new parts", !/[\u{1F300}-\u{1FAFF}]/u.test(readFileSync("channels.mjs", "utf8") + readFileSync("gcal.mjs", "utf8") + st.slice(-6000)) && !/purple|violet/i.test(readFileSync("src/css/zz-panels.css", "utf8")));
rmSync(TMP, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
