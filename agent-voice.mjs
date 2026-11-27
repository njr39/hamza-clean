// Agent voices (24 Nov 2026): every agent reads its replies aloud in its own voice, for the talking avatars in the direct chats.
// The stage posts { code, text } to /api/tts (behind the same access key as every /api address). The brain turns it into speech with the
// ElevenLabs key already on this Mac (npm run voice-key, the one Hamza's voice and the mic dictation use) and returns the audio.
//   Voices    deliverables/_voices/agent-voices.json. Made on first use from the account's own ready-made voices, one per agent in roster
//             order. Tarek can change any voice_id in that file; it is read again on every request, so no restart is needed.
//   Model     eleven_flash_v2_5 by default (fast, speaks Arabic, half the price per character of the default model). CEREBRO_TTS_MODEL changes it.
//   Cost      one reply speaks at most 700 characters; at most CEREBRO_TTS_DAILY_CHARS a day (default 30000, about 15000 credits on Flash);
//             the same words in the same voice are spoken from the cache (deliverables/_voices/cache) and cost nothing the second time.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const TTS_MAX_CHARS = 700;

export function makeAgentVoice({ root, roster, keyFn, base = process.env.CEREBRO_ELEVEN_BASE || "https://api.elevenlabs.io", fetchFn = globalThis.fetch,
  model = process.env.CEREBRO_TTS_MODEL || "eleven_flash_v2_5", dailyChars = Number(process.env.CEREBRO_TTS_DAILY_CHARS || 30000), log = () => {} }) {
  const dir = path.resolve(root, "_voices"), cacheDir = path.join(dir, "cache"), voicesFile = path.join(dir, "agent-voices.json"), usageFile = path.join(dir, "usage.json");
  const agents = (roster.agents || roster).map((a) => ({ code: a.code, name: a.name }));
  const B = String(base).replace(/\/+$/, "");
  const readJson = (f, d) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return d; } };
  const today = () => new Date().toISOString().slice(0, 10);

  async function voices(key) {
    let file = readJson(voicesFile, null);
    const fits = (a, v) => !a.gender || !v || !v.gender || v.gender === a.gender;   // 27 Nov 2026: an agent with a set gender (Fikra is female) keeps a matching voice
    if (file && file.voices) for (const a of agents) if (file.voices[a.code] && !fits(a, file.voices[a.code])) delete file.voices[a.code];
    if (file && file.voices && agents.every((a) => file.voices[a.code] && file.voices[a.code].voice_id)) return file;
    // first use, or a new agent: take the account's ready-made voices and give each agent without a voice the next unused one
    const r = await fetchFn(`${B}/v2/voices?category=premade&page_size=100`, { headers: { "xi-api-key": key }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw Object.assign(new Error(r.status === 401 || r.status === 403 ? "The voice key cannot list voices. Give it voice read access, or set the voices in " + voicesFile : "Could not list the voices (" + r.status + ")."), { status: 502 });
    const list = ((await r.json()).voices || []).filter((v) => v && v.voice_id).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    if (!list.length) throw Object.assign(new Error("The account has no ready-made voices to give the agents. Set them in " + voicesFile), { status: 502 });
    file = file && file.voices ? file : { note: "One voice per agent. Change any voice_id to another voice from the ElevenLabs voice library; saved on the next request, no restart.", voices: {} };
    const used = new Set(Object.values(file.voices).map((v) => v.voice_id)); let i = 0;
    for (const a of agents) {
      if (file.voices[a.code] && file.voices[a.code].voice_id) continue;
      let v = list.find((x) => !used.has(x.voice_id) && (!a.gender || (x.labels && x.labels.gender) === a.gender)) || list.find((x) => !used.has(x.voice_id)) || list[i++ % list.length];
      used.add(v.voice_id); file.voices[a.code] = { agent: a.name, voice_id: v.voice_id, voice: v.name, gender: (v.labels && v.labels.gender) || "" };
    }
    mkdirSync(dir, { recursive: true }); writeFileSync(voicesFile, JSON.stringify(file, null, 2));
    log(`Agent voices: ${Object.keys(file.voices).length} agents have a voice (${voicesFile}).`);
    return file;
  }

  // POST /api/tts  body { code, text }  ->  audio (audio/mpeg), or JSON { error }
  async function handle(req, res) {
    const fail = (code, error) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify({ error })); };
    if (req.method !== "POST") return fail(405, "POST { code, text } to this address.");
    let body = ""; for await (const c of req) { body += c; if (body.length > 20000) return fail(413, "Too much text."); }
    let j; try { j = JSON.parse(body || "{}"); } catch { return fail(400, "Send JSON: { code, text }."); }
    const code = String(j.code || "").toUpperCase(), text = String(j.text || "").replace(/\s+/g, " ").trim().slice(0, TTS_MAX_CHARS);
    if (!agents.some((a) => a.code === code)) return fail(400, "No agent with the code " + (code || "(none)") + ".");
    if (!text) return fail(400, "Nothing to say.");
    const key = keyFn(); if (!key) return fail(503, "The voice key is not set on this Mac. Run npm run voice-key, then restart the brain.");
    try {
      const vf = await voices(key), vid = vf.voices[code].voice_id;
      const hash = createHash("sha256").update([vid, model, text].join("\n")).digest("hex").slice(0, 40), cf = path.join(cacheDir, hash + ".mp3");
      if (existsSync(cf)) { res.writeHead(200, { "Content-Type": "audio/mpeg", "Cache-Control": "no-store", "X-Voice-Cache": "hit" }); return res.end(readFileSync(cf)); }
      const u = readJson(usageFile, {}); const used = u.day === today() ? u.chars || 0 : 0;
      if (used + text.length > dailyChars) return fail(429, `Today's voice budget is used up (${used} of ${dailyChars} characters). The replies stay in the transcript; voices come back tomorrow.`);
      const r = await fetchFn(`${B}/v1/text-to-speech/${encodeURIComponent(vid)}?output_format=mp3_44100_64`, { method: "POST", signal: AbortSignal.timeout(30000),
        headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" }, body: JSON.stringify({ text, model_id: model }) });
      if (!r.ok) { log("Agent voice: speech service " + r.status); return fail(502, r.status === 401 || r.status === 403 ? "The voice key was refused. Run npm run voice-key again." : r.status === 429 ? "The voice service is busy or out of credit right now." : "The voice service could not speak this (" + r.status + ")."); }
      const audio = Buffer.from(await r.arrayBuffer());
      mkdirSync(cacheDir, { recursive: true }); writeFileSync(cf, audio);
      mkdirSync(dir, { recursive: true }); writeFileSync(usageFile, JSON.stringify({ day: today(), chars: used + text.length }));
      res.writeHead(200, { "Content-Type": r.headers.get("content-type") || "audio/mpeg", "Cache-Control": "no-store", "X-Voice-Cache": "miss" }); res.end(audio);
    } catch (e) { log("Agent voice: " + e.message); fail(e.status || 502, e.message); }
  }
  return { handle, voicesFile, usageFile };
}
