// Tells Hamza which WhatsApp number is yours. Only numbers on this list can give Hamza tasks on WhatsApp.  Run:  npm run whatsapp-owner
// It lists the numbers that have messaged Hamza on WhatsApp so you can pick yours. Saved in .hamza-whatsapp-owner (this Mac only).
import { readFileSync, existsSync } from "node:fs";
import readline from "node:readline";
import { readOwners, addOwner } from "./channels.mjs";

const AGENT = process.env.HAMZA_AGENT_ID || "agent_7201m53ed3kred6ba17rvzmyv9q4";
const keyFile = process.env.CEREBRO_VOICE_KEY_FILE || ".cerebro-voice-key";
const key = existsSync(keyFile) ? readFileSync(keyFile, "utf8").trim() : "";
console.log("\nHAMZA ON WHATSAPP: YOUR NUMBER\n");
const now = readOwners(); console.log(now.length ? "Allowed now: " + now.map((n) => "+" + n).join(", ") : "No number is allowed yet.");
const seen = new Map();
if (key) {
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/convai/conversations?agent_id=${AGENT}&page_size=50&conversation_initiation_source=whatsapp`, { headers: { "xi-api-key": key } });
    const j = await r.json();
    for (const c of j.conversations || []) {
      const d = await (await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${c.conversation_id}`, { headers: { "xi-api-key": key } })).json().catch(() => ({}));
      const n = String(((d.metadata || {}).whatsapp || {}).whatsapp_user_id || d.user_id || "").replace(/\D/g, "");
      if (n && !seen.has(n)) seen.set(n, new Date(c.start_time_unix_secs * 1000).toISOString().slice(0, 16).replace("T", " ") + "  " + (c.call_summary_title || ""));
      if (seen.size >= 6) break;
    }
  } catch (e) { console.log("Could not read the WhatsApp chats (" + e.message + ")."); }
} else console.log("No ElevenLabs key on this Mac (npm run voice-key), so I can't list who messaged.");
const list = [...seen.entries()];
if (list.length) { console.log("\nNumbers that messaged Hamza on WhatsApp:"); list.forEach(([n, w], i) => console.log(`  ${i + 1}. +${n}   last: ${w}`)); }
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const a = await new Promise((r) => rl.question(`\n${list.length ? "Type the number of the line that is YOUR phone, or type your number with country code" : "Type your WhatsApp number with country code (e.g. 2010...)"}: `, (x) => r(x.trim())));
rl.close();
const pick = list.length && /^\d$/.test(a) && list[+a - 1] ? list[+a - 1][0] : a;
if (!addOwner(pick)) { console.log("That is not a phone number. Nothing saved."); process.exit(1); }
console.log(`\nSaved: +${String(pick).replace(/\D/g, "")} can now use Hamza on WhatsApp. No restart needed.`);
