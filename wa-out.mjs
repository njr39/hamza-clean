// wa-out.mjs (39, 30 Nov 2026): Hamza messages Tarek on WhatsApp first (task updates). WhatsApp only allows this through a
// Meta-approved template, sent with ElevenLabs' outbound-message API. Template name and language live in .hamza-wa-template
// ({"name":"hamza_task_update","lang":"en"}). Until that file exists nothing is sent; updates are only logged.
import { readFileSync, existsSync, appendFileSync } from "node:fs";

const AGENT = process.env.HAMZA_AGENT_ID || "agent_7201m53ed3kred6ba17rvzmyv9q4";
const PHONE_ID = process.env.HAMZA_WA_PHONE_ID || "1158663964003659";
const keyFile = process.env.CEREBRO_VOICE_KEY_FILE || ".cerebro-voice-key";
const oneLine = (s, n) => { s = String(s || "").replace(/[\r\n\t]+/g, " · ").replace(/ {4,}/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };   // Meta refuses newlines/tabs in params
const log = (o) => { try { appendFileSync("runs/wa-out.log", JSON.stringify({ at: new Date().toISOString(), ...o }) + "\n"); } catch {} };

export function templateConfig() {
  try { const t = JSON.parse(readFileSync(".hamza-wa-template", "utf8")); return t && t.name ? { name: t.name, lang: t.lang || "en" } : null; } catch { return null; }
}
export function ownerNumber() {
  try { return readFileSync(".hamza-whatsapp-owner", "utf8").split(/[\s,]+/).map((n) => n.replace(/\D/g, "")).filter(Boolean)[0] || null; } catch { return null; }
}
// title = what the update is about (the task), line = where it stands now
export async function sendTaskUpdate(title, line, { fetchImpl = fetch } = {}) {
  const tpl = templateConfig(), to = ownerNumber();
  const key = existsSync(keyFile) ? readFileSync(keyFile, "utf8").trim() : (process.env.ELEVENLABS_API_KEY || "");
  const params = [oneLine(title, 160), oneLine(line, 600)];
  if (!tpl || !to || !key) { const reason = !tpl ? "no template yet (.hamza-wa-template)" : !to ? "no owner number" : "no voice key"; log({ sent: false, reason, params }); return { sent: false, reason }; }
  try {
    const r = await fetchImpl("https://api.elevenlabs.io/v1/convai/whatsapp/outbound-message", { method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ whatsapp_phone_number_id: PHONE_ID, whatsapp_user_id: to, agent_id: AGENT, template_name: tpl.name, template_language_code: tpl.lang,
        template_params: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] }) });
    const body = await r.text(); log({ sent: r.ok, status: r.status, params, body: body.slice(0, 200) });
    return r.ok ? { sent: true } : { sent: false, reason: `HTTP ${r.status}` };
  } catch (e) { log({ sent: false, reason: String(e.message || e), params }); return { sent: false, reason: "network" }; }
}
