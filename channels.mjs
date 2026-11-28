// v1.24 Hamza's channels: who is talking (the stage or WhatsApp), and what was said in the last calls.
// Every Hamza tool call carries the ElevenLabs conversation id. The stage reports its own call ids, so those are trusted.
// Any other conversation is looked up with the ElevenLabs API: a WhatsApp chat is only served when the sender's number
// is on the owner list (.hamza-whatsapp-owner, one number per line). An unknown number is refused and the stage asks Tarek.
// The same API gives the summaries of the last calls, so Hamza can say where we stopped even when a call was not rounded up.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

export const OWNER_FILE = process.env.HAMZA_WHATSAPP_OWNER_FILE || ".hamza-whatsapp-owner";
const digits = (s) => String(s || "").replace(/\D+/g, "");
const clip = (s, n) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n) + " …" : s; };

export function readOwners(file = OWNER_FILE) {
  try { return readFileSync(file, "utf8").split(/\n/).map((l) => digits(l.split("#")[0])).filter((n) => n.length >= 8); } catch { return []; }
}
export function addOwner(number, file = OWNER_FILE) {
  const n = digits(number); if (n.length < 8) return false; const now = readOwners(file); if (now.includes(n)) return true;
  writeFileSync(file, [...now, n].join("\n") + "\n", { mode: 0o600 }); return true;
}

// v1.28 WhatsApp guests: numbers Tarek invites to talk to Hamza. They get the explainer only, never tasks, tools or private data.
export const GUEST_FILE = process.env.HAMZA_WHATSAPP_GUEST_FILE || ".hamza-whatsapp-guests";
export function readGuests(file = GUEST_FILE) { return readOwners(file); }
export function addGuest(number, file = GUEST_FILE, ownerFile = OWNER_FILE) {
  const n = digits(number); if (n.length < 8 || readOwners(ownerFile).includes(n)) return false; return addOwner(n, file);
}
export function removeGuest(number, file = GUEST_FILE) {
  const n = digits(number), now = readOwners(file); if (!now.includes(n)) return false;
  writeFileSync(file, now.filter((x) => x !== n).join("\n") + (now.length > 1 ? "\n" : ""), { mode: 0o600 }); return true;
}
// What a guest may hear. Public only: no clients, projects, figures, files, calendar or people outside the roster.
export const GUEST_EXPLAINER = [
  "GUEST ON WHATSAPP: this number was invited by Tarek to learn about HAMZA. Explainer mode only. Do not call any other tool in this chat, do not start, change or approve work, and never share projects, clients, files, figures, calendar, history or anything private. If they want to work with HAMZA, tell them to message Tarek directly.",
  "WHAT HAMZA IS: a producer-led operating system for creative and business work by NOJARA Studios. You tell HAMZA what you want to achieve; it proposes the steps, the people, the evidence and the decisions, shows the workflow taking shape, and a team of specialist AI agents does the work. Nothing important moves without a human yes.",
  "CAPABILITIES: UNMADE is HAMZA's content, advertising and film-production capability. The journey: the brief (17 easy questions), creative concepts to choose from, the pre-production meeting book (PPM), every shot as its own video for approval, then the final edit. El Batron is the music and talent world. Make in Egypt is the industry and local-production world.",
  "THE TEAM: Karsa orchestrates and picks the team for every brief. Sosta manages the client account and handoffs. Bolbol does research and strategy with sources. Fikra leads creative direction. Maktob writes copy in Arabic and English. El Generator runs UNMADE production. Musa curates media and frames. Rasma designs. Haraka makes motion. Wasla designs UX and UI. Banna builds. Grandy checks every deliverable before it reaches a client. Zebda keeps the notes. Samna reads music. DAWWAR does economic research. Hesab handles budgets. Billion handles investment material. Mansy keeps brand assets. Driver retrieves files.",
  "HOW TO TALK TO A GUEST: short, warm WhatsApp messages in Egyptian Arabic (or their language), one idea per message, end with a question about what they would want to build. Say plainly that HAMZA is in active development and that what you describe is how it is designed to work; do not claim a client result, a price or a deployment."
].join("\n");
// 27 Nov 2026 (39): demo mode for every number that is not Tarek's.
export const DEMO_GUIDE = [
  "DEMO ON WHATSAPP: this number is not Tarek's. It gets the HAMZA demo: answer any question about HAMZA, the team and how a brief becomes finished work, and help them shape their own idea. Never start, change or approve real work, never call any tool except whoami and demo_pdf, and never share projects, clients, files, figures, calendar, history or anything private. If they want real work done, they message Tarek.",
  "MENUS: end every reply with a short numbered menu they can answer with one digit, for example: 1 Shape a campaign idea  2 See how the team would run it  3 Get it as a PDF. Read a lone digit as their pick from your last menu.",
  "IDEATION: ask one sharp question at a time (what, for whom, why now), then give two or three directions with a one-line hook each, and let them pick by number. Demo ideas are sketches, not deliverables: no prices, no dates, no promised results.",
  "PDF: when they pick the PDF or ask for it on paper, write the idea as a short title plus a few headings with one-line bullets, and a VISUALS block (STAT | value | label, FLOW | step | step | step, COMPARE | A | line | B | line, QUOTE | line), then call demo_pdf. Send the link it returns exactly as it is, in its own message.",
].concat(GUEST_EXPLAINER.split("\n").slice(1)).join("\n");

export function makeChannels({ keyFile, agentId, root, ownerFile = OWNER_FILE, guestFile = GUEST_FILE, send = () => {}, fetchImpl = fetch, now = () => Date.now() }) {
  const stageConvs = new Map();          // conv id -> time the stage reported it
  const info = new Map();                // conv id -> {channel, caller, at}
  const asked = new Map();               // number -> time we last asked Tarek about it
  const CALLS = path.join(root, "_ledger", "calls.json");
  let calls = {}; try { calls = JSON.parse(readFileSync(CALLS, "utf8")); } catch {}
  const saveCalls = () => { try { mkdirSync(path.dirname(CALLS), { recursive: true }); writeFileSync(CALLS, JSON.stringify(calls, null, 1)); } catch {} };
  let listCache = null;

  const key = () => { try { return existsSync(keyFile) ? readFileSync(keyFile, "utf8").trim() : (process.env.ELEVENLABS_API_KEY || ""); } catch { return ""; } };
  async function api(p) {
    const k = key(); if (!k) throw new Error("no ElevenLabs key on this Mac (npm run voice-key)");
    const r = await fetchImpl("https://api.elevenlabs.io" + p, { headers: { "xi-api-key": k }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`ElevenLabs answered ${r.status}`); return r.json();
  }
  function markStage(id) { if (id && /^[\w-]{6,80}$/.test(id)) { stageConvs.set(id, now()); if (stageConvs.size > 200) stageConvs.delete(stageConvs.keys().next().value); } }

  async function lookup(id) {
    if (info.has(id)) return info.get(id);
    const c = await api(`/v1/convai/conversations/${encodeURIComponent(id)}`);
    const md = c.metadata || {}, dv = (c.conversation_initiation_client_data || {}).dynamic_variables || {};
    const src = String(md.conversation_initiation_source || "").toLowerCase();
    const channel = String(dv.system__channel || "").toLowerCase() || (md.whatsapp ? "whatsapp" : src) || "unknown";
    const caller = digits((md.whatsapp && (md.whatsapp.whatsapp_user_id || (md.whatsapp.recipient || {}).phone)) || dv.system__caller_id || c.user_id || "");
    const v = { channel: /whatsapp/.test(channel + src) ? "whatsapp" : /twilio|sip|exotel|phone/.test(channel + src) ? "phone" : "web", caller, at: now() };
    info.set(id, v); if (info.size > 300) info.delete(info.keys().next().value); return v;
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // Decide whether a tool call may run. Returns {ok, channel, caller, say?}
  async function check(conv) {
    if (!conv || /^\{\{|undefined|null/.test(conv)) return { ok: true, channel: "unknown" };
    if (stageConvs.has(conv)) return { ok: true, channel: "stage" };
    let v = null;
    try { v = await lookup(conv); } catch (e) {
      for (let i = 0; i < 6 && !stageConvs.has(conv); i++) await wait(250);          // the stage may report its call id a moment later
      if (stageConvs.has(conv)) return { ok: true, channel: "stage" };
      return { ok: false, channel: "unknown", say: `I could not confirm who is on this conversation (${String(e.message || e)}). Try again in a minute, or call from the stage.` };
    }
    if (v.channel === "web") return { ok: true, channel: "web" };
    const owners = readOwners(ownerFile);
    if (v.caller && owners.includes(v.caller)) return { ok: true, channel: v.channel, caller: v.caller };
    // 27 Nov 2026 (39): every number that is not Tarek's gets the demo, never a refusal: questions, ideation, tap-style menus and idea PDFs. No real work.
    if (v.caller && readGuests(guestFile).includes(v.caller)) return { ok: false, guest: true, demo: true, channel: v.channel, caller: v.caller, say: DEMO_GUIDE };
    if (v.caller && (!asked.has(v.caller) || now() - asked.get(v.caller) > 10 * 60e3)) { asked.set(v.caller, now()); send({ type: "whatsapp_request", number: v.caller, channel: v.channel, demo: true }); }
    if (v.caller) return { ok: false, guest: true, demo: true, channel: v.channel, caller: v.caller, say: DEMO_GUIDE };
    return { ok: false, channel: v.channel, caller: v.caller, say: "I could not see which number this is, so this chat stays in demo mode. Tarek's own number gets the full studio." };
  }

  // ---------- where we stopped: the last calls, from ElevenLabs' own summaries ----------
  async function recentCalls({ exclude, limit = 3 } = {}) {
    if (!agentId) return [];
    if (!listCache || now() - listCache.at > 60e3) {
      const j = await api(`/v1/convai/conversations?agent_id=${encodeURIComponent(agentId)}&page_size=8&summary_mode=include`);
      listCache = { at: now(), list: (j.conversations || []).filter((c) => c.status === "done" && (c.user_message_count || 0) > 0) };
    }
    const out = [];
    for (const c of listCache.list.filter((x) => x.conversation_id !== exclude).slice(0, limit)) {
      let rec = calls[c.conversation_id];
      if (!rec) {
        rec = { id: c.conversation_id, at: new Date((c.start_time_unix_secs || 0) * 1000).toISOString(), minutes: Math.max(1, Math.round((c.call_duration_secs || 0) / 60)),
          channel: c.conversation_initiation_source === "whatsapp" ? "whatsapp" : "voice", title: c.call_summary_title || "", summary: clip(c.transcript_summary || "", 900) };
        try { const d = await api(`/v1/convai/conversations/${encodeURIComponent(c.conversation_id)}`); const dc = ((d.analysis || {}).data_collection_results) || {};
          for (const k of ["decisions", "open_items", "next_step"]) if (dc[k] && dc[k].value != null && String(dc[k].value).trim()) rec[k] = clip(dc[k].value, 600); } catch {}
        calls[c.conversation_id] = rec; const ids = Object.keys(calls); if (ids.length > 60) delete calls[ids[0]]; saveCalls();
      }
      out.push(rec);
    }
    return out;
  }
  function stopLine(c) {
    if (!c) return "";
    const ago = Math.round((now() - Date.parse(c.at)) / 3600e3);
    const when = ago < 1 ? "less than an hour ago" : ago < 24 ? `${ago} hour${ago === 1 ? "" : "s"} ago` : `${Math.round(ago / 24)} day${Math.round(ago / 24) === 1 ? "" : "s"} ago`;
    return `Last ${c.channel === "whatsapp" ? "WhatsApp chat" : "call"} (${when}${c.title ? `, "${c.title}"` : ""}): ${c.next_step || c.open_items || clip(c.summary, 300)}`;
  }
  // ---------- 27 Nov 2026 (39): every WhatsApp chat runs through the stage, live ----------
  // Polls Hamza's WhatsApp conversations and sends each new message, tool step and failure to the stage as "whatsapp_msg".
  const seen = new Map(), waLog = [];
  const mask = (n) => (n ? "..." + String(n).replace(/\D/g, "").slice(-4) : "hidden");
  function pushWa(e) { waLog.push(e); if (waLog.length > 160) waLog.shift(); send(e); }
  async function mirrorTick() {
    if (!agentId || !key()) return;
    // 28 Nov 2026 (39): look back 3 days (20 chats) so the stage shows the recent chats after a restart, not only the last 3 hours
    const j = await api(`/v1/convai/conversations?agent_id=${encodeURIComponent(agentId)}&page_size=20`);
    const list = (j.conversations || []).filter((c) => c.conversation_initiation_source === "whatsapp" && (c.status === "in-progress" || c.status === "processing" || now() / 1000 - (c.start_time_unix_secs || 0) < 3 * 86400));
    for (const c of list.reverse()) {
      const id = c.conversation_id, prev = seen.get(id);
      if (prev && prev.done) continue;
      const d = await api(`/v1/convai/conversations/${encodeURIComponent(id)}`);
      const md = d.metadata || {}, wa = md.whatsapp || {};
      const caller = digits(wa.whatsapp_user_id || (wa.recipient || {}).phone || d.user_id || "");
      const who = readOwners(ownerFile).includes(caller) ? "owner" : "demo";
      const tr = d.transcript || [], from = prev ? prev.n : Math.max(0, tr.length - 12);
      for (let i = from; i < tr.length; i++) {
        const t = tr[i], tools = (t.tool_calls || []).map((x) => x.tool_name), bad = (t.tool_results || []).filter((x) => x.is_error).map((x) => x.tool_name);
        const text = clip(t.message || "", 900);
        if (!text && !tools.length && !bad.length) continue;
        pushWa({ type: "whatsapp_msg", conv: id, who, caller: mask(caller), role: t.role === "user" ? "user" : "hamza", text, tools, failed: bad,
          at: new Date(((md.start_time_unix_secs || c.start_time_unix_secs || 0) + (t.time_in_call_secs || 0)) * 1000).toISOString() });
      }
      const done = d.status !== "in-progress" && d.status !== "processing";
      if (done && (!prev || !prev.done)) pushWa({ type: "whatsapp_end", conv: id, who, caller: mask(caller), title: d.analysis && d.analysis.call_summary_title || "", at: new Date(now()).toISOString() });
      seen.set(id, { n: tr.length, done });
    }
    if (seen.size > 200) seen.delete(seen.keys().next().value);
  }
  let mirrorTimer = null, mirrorBusy = false;
  function startMirror(ms = 6000) {
    if (mirrorTimer) return;
    const tick = async () => { if (mirrorBusy) return; mirrorBusy = true; try { await mirrorTick(); } catch (e) { /* offline or no key: try again next tick */ } finally { mirrorBusy = false; } };
    tick(); mirrorTimer = setInterval(tick, ms); if (mirrorTimer.unref) mirrorTimer.unref();
  }
  return { markStage, check, recentCalls, stopLine, lookup, startMirror, mirrorTick, whatsappLog: () => waLog.slice(), owners: () => readOwners(ownerFile), guests: () => readGuests(guestFile), allowGuest: (n) => { const ok = addGuest(n, guestFile, ownerFile); if (ok) send({ type: "whatsapp_guest_allowed", number: digits(n) }); return ok; }, allow: (n) => { const ok = addOwner(n, ownerFile); if (ok) send({ type: "whatsapp_allowed", number: digits(n) }); return ok; } };
}
