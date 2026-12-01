// Mizan first pass, source 2 (39, 30 Nov 2026): every conversation between Tarek and Hamza on Hamza HQ, as text, for Mizan to read.
// Only Tarek's own conversations: the stage and calls, and WhatsApp from his saved owner number(s). Other numbers (guests) are skipped.
// Writes mizan/corpus/hamza-conversations/<conversation_id>.txt + index.jsonl. Resumable; read-only on the voice account.
// Run on Cerebro: node scripts/mizan-hamza-convs.mjs   (uses .cerebro-voice-key; the key is never printed)
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from "node:fs";
import path from "node:path";

const AGENT = process.env.HAMZA_AGENT_ID || "agent_7201m53ed3kred6ba17rvzmyv9q4";
const keyFile = process.env.CEREBRO_VOICE_KEY_FILE || ".cerebro-voice-key";
const key = existsSync(keyFile) ? readFileSync(keyFile, "utf8").trim() : "";
if (!key) { console.log(JSON.stringify({ status: "no_key", say: "No voice key on Cerebro (npm run voice-key)." })); process.exit(1); }
const owners = (() => { try { return readFileSync(".hamza-whatsapp-owner", "utf8").split(/[\s,]+/).map((n) => n.replace(/\D/g, "")).filter(Boolean); } catch { return []; } })();
const OUT = path.resolve("mizan/corpus/hamza-conversations"); mkdirSync(OUT, { recursive: true });
const IDX = path.join(OUT, "index.jsonl");
const seen = new Set(); if (existsSync(IDX)) for (const l of readFileSync(IDX, "utf8").split("\n")) { try { seen.add(JSON.parse(l).id); } catch {} }
const budgetMs = Number(process.argv[2] || 150) * 1000, t0 = Date.now();
const api = async (u) => { const r = await fetch("https://api.elevenlabs.io" + u, { headers: { "xi-api-key": key } }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };
const when = (s) => new Date(s * 1000).toISOString().slice(0, 16).replace("T", " ");

let cursor = null, added = 0, skipped = 0, guests = 0, listed = 0;
outer: do {
  const j = await api(`/v1/convai/conversations?agent_id=${AGENT}&page_size=100${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`);
  for (const c of j.conversations || []) {
    listed++;
    if (seen.has(c.conversation_id)) { skipped++; continue; }
    if (Date.now() - t0 > budgetMs) { console.log(JSON.stringify({ status: "paused", added, skipped, guests, listed })); process.exit(0); }
    let d; try { d = await api(`/v1/convai/conversations/${c.conversation_id}`); } catch { continue; }
    const md = d.metadata || {}, wa = md.whatsapp || {};
    const waUser = String(wa.whatsapp_user_id || "").replace(/\D/g, "");
    const channel = waUser ? "whatsapp" : (md.phone_call ? "phone" : "stage");
    const isOwner = channel === "whatsapp" ? owners.includes(waUser) : channel === "stage";
    const rec = { id: c.conversation_id, at: c.start_time_unix_secs, channel, owner: isOwner, turns: (d.transcript || []).length, title: c.call_summary_title || "" };
    if (!isOwner) { guests++; appendFileSync(IDX, JSON.stringify({ ...rec, skipped: "not Tarek" }) + "\n"); continue; }   // guests' chats are theirs, not Mizan's
    const lines = (d.transcript || []).filter((t) => t.message).map((t) => `[${Math.round(t.time_in_call_secs || 0)}s] ${t.role === "user" ? "TAREK" : "HAMZA"}: ${String(t.message).trim()}`);
    const summary = ((d.analysis || {}).transcript_summary || "").trim();
    writeFileSync(path.join(OUT, c.conversation_id + ".txt"),
      `SOURCE: hamza-conversations/${c.conversation_id}\nWHEN: ${when(c.start_time_unix_secs)} UTC  CHANNEL: ${channel}  DURATION: ${md.call_duration_secs || 0}s\nTITLE: ${rec.title}\n${summary ? "SUMMARY: " + summary + "\n" : ""}\n${lines.join("\n")}\n`);
    appendFileSync(IDX, JSON.stringify(rec) + "\n"); added++;
  }
  cursor = j.has_more ? j.next_cursor : null;
} while (cursor);
console.log(JSON.stringify({ status: "complete", added, skipped, guests, listed }));
