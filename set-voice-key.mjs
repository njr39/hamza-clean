// Saves the ElevenLabs key that lets the stage start a private call with Hamza.  Run:  npm run voice-key
// The key stays on this Mac in .cerebro-voice-key, readable only by you. The page never sees it.
import { writeFileSync, chmodSync } from "node:fs";
import readline from "node:readline";

const AGENT = process.env.HAMZA_AGENT_ID || "agent_7201m53ed3kred6ba17rvzmyv9q4";
console.log("\nHAMZA VOICE KEY\n\nPaste your ElevenLabs API key (it starts with sk_). It is saved on this Mac only.\n");
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const key = await new Promise((r) => rl.question("Key: ", (a) => r(a.replace(/\s+/g, ""))));
rl.close();
if (!/^sk_[A-Za-z0-9]{20,}$/.test(key)) { console.log("\nThat does not look like an ElevenLabs key (it starts with sk_). Nothing saved. Run npm run voice-key again."); process.exit(1); }
const r = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${AGENT}`, { headers: { "xi-api-key": key } }).catch(() => null);
if (!r || !r.ok) {
  console.log(`\nElevenLabs did not accept this key for Hamza HQ (${r ? r.status : "no connection"}). Nothing saved.`);
  console.log("If you made a restricted key, give it access to ElevenLabs Agents (Conversational AI), then run npm run voice-key again.");
  process.exit(1);
}
writeFileSync(".cerebro-voice-key", key + "\n", { mode: 0o600 }); try { chmodSync(".cerebro-voice-key", 0o600); } catch {}
console.log("\nKey checked with ElevenLabs and saved. Restart Hamza: Ctrl+C in its window, then npm run online.");
