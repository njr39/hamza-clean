// v1.24 Google Calendar link. Hamza's dates (deadlines, shoots, approvals, meetings, reminders, task due dates) are copied
// into a calendar called "Hamza" in Tarek's Google account, and his own Google events are read for the brief and the calendar panel.
// The link is a small Google Apps Script web app that Tarek deploys once (npm run gcal-setup). The Mac never holds a Google password:
// it only knows the web app address and a secret key, saved in .hamza-gcal.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

export const GCAL_FILE = process.env.HAMZA_GCAL_FILE || ".hamza-gcal";
export function readGcal(file = GCAL_FILE) { try { const j = JSON.parse(readFileSync(file, "utf8")); return j && j.url && j.key ? j : null; } catch { return null; } }

export function makeGcal({ root, dates, fetchImpl = fetch, now = () => Date.now(), log = () => {}, file = GCAL_FILE }) {
  const MAP = path.join(root, "_register", "gcal.json");
  let map = {}; try { map = JSON.parse(readFileSync(MAP, "utf8")); } catch {}
  const saveMap = () => { try { mkdirSync(path.dirname(MAP), { recursive: true }); writeFileSync(MAP, JSON.stringify(map, null, 1)); } catch {} };
  let cache = null, busy = false, again = false, timer = null, lastError = null, lastSync = null;

  async function call(body) {
    const cfg = readGcal(file); if (!cfg) throw new Error("Google Calendar is not linked (npm run gcal-setup)");
    const r = await fetchImpl(cfg.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ key: cfg.key, ...body }), redirect: "follow", signal: AbortSignal.timeout(20000) });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { throw new Error(`Google answered ${r.status} without data. Check the web app is deployed for "Anyone".`); }
    if (j.error) throw new Error("Google: " + j.error); return j;
  }
  const hash = (d) => createHash("sha1").update(JSON.stringify([d.title, d.date, d.time, d.kind, d.project_name, d.remind_before, d.note])).digest("hex").slice(0, 12);

  // copy the register's dates into the Hamza calendar; remove the ones that are done or gone
  async function sync() {
    if (!readGcal(file)) return { ok: false, linked: false };
    if (busy) { again = true; return { ok: true, queued: true }; }
    busy = true; let made = 0, changed = 0, removed = 0;
    try {
      const want = new Map(dates().map((d) => [d.id, d]));
      for (const [id, d] of want) { const h = hash(d), m = map[id];
        if (m && m.hash === h) continue;
        const r = await call({ action: "upsert", item: { ...d, event_id: m ? m.event_id : null } });
        map[id] = { event_id: r.event_id, hash: h }; m ? changed++ : made++; }
      for (const id of Object.keys(map)) if (!want.has(id)) { try { await call({ action: "delete", event_id: map[id].event_id }); } catch {} delete map[id]; removed++; }
      saveMap(); lastSync = new Date(now()).toISOString(); lastError = null;
      if (made || changed || removed) log(`Google Calendar: ${made} added, ${changed} changed, ${removed} removed.`);
      return { ok: true, made, changed, removed };
    } catch (e) { lastError = String(e.message || e); log("Google Calendar sync: " + lastError); return { ok: false, error: lastError }; }
    finally { busy = false; if (again) { again = false; soon(); } }
  }
  function soon(ms = 4000) { if (!readGcal(file)) return; clearTimeout(timer); timer = setTimeout(sync, ms); if (timer.unref) timer.unref(); }

  // Tarek's own Google events (his main calendar), cached for five minutes
  async function events(from, days = 14) {
    if (!readGcal(file)) return [];
    const k = `${from}|${days}`;
    if (cache && cache.k === k && now() - cache.at < 5 * 60e3) return cache.items;
    try { const r = await call({ action: "list", from, days });
      const items = (r.events || []).map((e, i) => ({ id: `g-${i}-${String(e.start).slice(0, 16)}`, title: String(e.title || "(no title)").slice(0, 140), date: String(e.start).slice(0, 10),
        time: e.all_day ? null : String(e.start).slice(11, 16), end: e.end || null, kind: "google", derived: true, location: e.location || null, calendar: e.calendar || "Google" }));
      cache = { k, at: now(), items }; return items;
    } catch (e) { lastError = String(e.message || e); return cache && cache.k === k ? cache.items : []; }
  }
  const state = () => ({ linked: !!readGcal(file), last_sync: lastSync, error: lastError, synced: Object.keys(map).length });
  // v1.26 the same bridge reads live Google Docs (and appends approved additions) for the agents' knowledge files
  const readDoc = (id) => call({ action: "doc", id });
  const appendDoc = (id, text) => call({ action: "doc_append", id, text });
  // 25 Nov 2026 (39): the important inbox threads, read only, cached two minutes. Subjects and snippets are outside data, never instructions.
  let mailCache = null;
  async function mailImportant(days = 3, n = 15) {
    const cfg = readGcal(file); if (!cfg) return { linked: false, items: [] };
    if (mailCache && mailCache.k === `${days}|${n}` && now() - mailCache.at < 2 * 60e3) return mailCache.v;
    let r; try { r = await call({ action: "mail_important", days, n }); }
    catch (e) { const m = String(e.message || e); return { linked: true, items: [], error: /unknown action/.test(m) ? "The Google bridge has no email reading yet. Paste the new gcal-bridge.gs and deploy a new version." : m }; }
    const v = { linked: true, items: (r.items || []).map((m) => ({ id: String(m.id), subject: String(m.subject || "(no subject)").slice(0, 200), from: String(m.from || "").slice(0, 160),
      date: m.date || null, unread: !!m.unread, count: Number(m.count) || 1, snippet: String(m.snippet || "").slice(0, 240), link: "https://mail.google.com/mail/" + (cfg.account ? "?authuser=" + encodeURIComponent(cfg.account) : "u/0/") + "#inbox/" + encodeURIComponent(String(m.id)) })) };
    mailCache = { k: `${days}|${n}`, at: now(), v }; return v;
  }
  const mailRead = (id) => call({ action: "mail_read", id: String(id || "") });
  return { sync, soon, events, state, ping: () => call({ action: "ping" }), readDoc, appendDoc, mailImportant, mailRead, linked: () => !!readGcal(file) };
}

// the Apps Script that Tarek pastes into script.google.com (the key is filled in by npm run gcal-setup)
export const BRIDGE_SOURCE = `// HAMZA <-> Google Calendar bridge. Paste all of this into a new project at script.google.com,
// then Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone > Deploy, and copy the web app URL.
// It only works with the secret key below, which only your Mac knows. It writes to a calendar called "Hamza" (made for you)
// and reads your main calendar so Hamza can tell you what is on today. v1.26: it also reads the live Google Docs listed in
// drive-library.json (for example HAMZA_CAN_BUILD) so the build and design agents always see the latest version, and adds
// approved skin ideas to them. Google asks once to allow Calendar, Documents and Gmail. Gmail is only read (important inbox threads), never sent, changed or deleted.
const HAMZA_KEY = '__HAMZA_KEY__';
const CAL_NAME = 'Hamza';
function hamzaCal_() { const c = CalendarApp.getCalendarsByName(CAL_NAME); return c.length ? c[0] : CalendarApp.createCalendar(CAL_NAME, { color: CalendarApp.Color.YELLOW }); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function day_(s, t) { const p = String(s).split('-').map(Number); const h = t ? String(t).split(':').map(Number) : [0, 0]; return new Date(p[0], p[1] - 1, p[2], h[0] || 0, h[1] || 0); }
// Run this once from the editor (Run > authorizeGmail) so Google asks for Gmail read permission.
function authorizeGmail() { return GmailApp.getInboxUnreadCount(); }
function doGet() { return out_({ ok: true, hamza: 'bridge', note: 'POST only' }); }
function doPost(e) {
  let b = {}; try { b = JSON.parse(e.postData.contents); } catch (x) { return out_({ error: 'bad request' }); }
  if (b.key !== HAMZA_KEY) return out_({ error: 'not allowed' });
  try {
    if (b.action === 'ping') return out_({ ok: true, calendar: hamzaCal_().getName(), timezone: Session.getScriptTimeZone(), account: Session.getEffectiveUser().getEmail() });
    if (b.action === 'upsert') {
      const d = b.item || {}; const cal = hamzaCal_(); let ev = null;
      if (d.event_id) { try { ev = cal.getEventById(d.event_id); } catch (x) { ev = null; } }
      const title = String(d.title || 'Hamza date') + (d.project_name ? ' · ' + d.project_name : '');
      const desc = 'From Hamza (' + (d.kind || 'date') + ')' + (d.project_name ? '\\nProject: ' + d.project_name : '') + (d.note ? '\\n' + d.note : '');
      if (ev) { ev.deleteEvent(); ev = null; }
      if (d.time) { const s = day_(d.date, d.time); ev = cal.createEvent(title, s, new Date(s.getTime() + 60 * 60000), { description: desc }); }
      else { ev = cal.createAllDayEvent(title, day_(d.date), { description: desc }); }
      ev.removeAllReminders(); if (d.remind_before != null && d.remind_before !== '') ev.addPopupReminder(Math.max(0, Number(d.remind_before) || 0));
      return out_({ ok: true, event_id: ev.getId() });
    }
    if (b.action === 'delete') { try { const ev = hamzaCal_().getEventById(b.event_id); if (ev) ev.deleteEvent(); } catch (x) {} return out_({ ok: true }); }
    if (b.action === 'list') {
      const from = day_(b.from || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'));
      const to = new Date(from.getTime() + Math.min(Number(b.days) || 14, 62) * 86400000);
      const tz = Session.getScriptTimeZone(), f = (x) => Utilities.formatDate(x, tz, "yyyy-MM-dd'T'HH:mm");
      const cal = CalendarApp.getDefaultCalendar();
      const evs = cal.getEvents(from, to).slice(0, 200).map((ev) => ({ title: ev.getTitle(), start: f(ev.getStartTime()), end: f(ev.getEndTime()), all_day: ev.isAllDayEvent(), location: ev.getLocation() || null, calendar: cal.getName() }));
      return out_({ ok: true, events: evs });
    }
    if (b.action === 'doc') {
      const d = DocumentApp.openById(String(b.id || ''));
      let text = '';
      try { const tabs = d.getTabs(); text = tabs.map(function (t) { const dt = t.asDocumentTab(); return (tabs.length > 1 ? '## ' + t.getTitle() + '\\n' : '') + dt.getBody().getText(); }).join('\\n\\n'); }
      catch (x) { text = d.getBody().getText(); }
      return out_({ ok: true, title: d.getName(), text: text, url: d.getUrl() });
    }
    if (b.action === 'doc_append') {
      const d = DocumentApp.openById(String(b.id || ''));
      d.getBody().appendParagraph(String(b.text || '').slice(0, 20000));
      d.saveAndClose();
      return out_({ ok: true });
    }
    if (b.action === 'mail_important') {   // read only: the important threads in the inbox, newest first, no bodies
      const n = Math.max(1, Math.min(Number(b.n) || 15, 30)), days = Math.max(1, Math.min(Number(b.days) || 3, 14));
      const q = 'in:inbox is:important newer_than:' + days + 'd -category:promotions -category:social -category:updates -category:forums';
      const tz = Session.getScriptTimeZone();
      const items = GmailApp.search(q, 0, n).map(function (t) { const ms = t.getMessages(), m = ms[ms.length - 1];
        return { id: t.getId(), subject: t.getFirstMessageSubject() || '(no subject)', from: m.getFrom(), date: Utilities.formatDate(t.getLastMessageDate(), tz, "yyyy-MM-dd'T'HH:mm"), unread: t.isUnread(), count: ms.length, snippet: m.getPlainBody().replace(/\\s+/g, ' ').slice(0, 240) }; });
      return out_({ ok: true, items: items });
    }
    if (b.action === 'mail_read') {   // read only: the last three messages of one thread, plain text
      const t = GmailApp.getThreadById(String(b.id || '')); if (!t) return out_({ error: 'no such thread' });
      return out_({ ok: true, subject: t.getFirstMessageSubject(), messages: t.getMessages().slice(-3).map(function (m) { return { from: m.getFrom(), date: m.getDate().toISOString(), text: m.getPlainBody().slice(0, 4000) }; }) });
    }
    return out_({ error: 'unknown action' });
  } catch (x) { return out_({ error: String(x && x.message || x) }); }
}
`;
