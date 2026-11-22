// Saves the Grok (xAI) API key that runs Hamza's agents.  Run:  npm run grok-key
// Get the key at console.x.ai (API Keys). The API is billed there, separately from a SuperGrok app subscription.
// The key stays on this Mac in .cerebro-grok-key, readable only by you. It is checked with xAI before it is saved.
import { writeFileSync, chmodSync } from "node:fs";
import readline from "node:readline";

const FILE = process.env.CEREBRO_GROK_KEY_FILE || ".cerebro-grok-key";
const BASE = (process.env.CEREBRO_GROK_BASE_URL || "https://api.x.ai/v1").replace(/\/+$/, "");
const MODEL = process.env.CEREBRO_GROK_MODEL || "grok-4.7";

console.log("\nCEREBRO · GROK KEY\n\nCreate an API key at console.x.ai (API Keys), copy it, then paste it below.");
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const key = await new Promise((r) => rl.question("\nPaste the Grok API key and press Enter: ", (a) => r(a.replace(/\s+/g, ""))));
rl.close();
if (key.length < 20) { console.log("That is too short to be an API key. Nothing saved. Run npm run grok-key again."); process.exit(1); }

console.log("\nChecking the key with xAI…");
try {
  const r = await fetch(`${BASE}/responses`, { method: "POST", signal: AbortSignal.timeout(60000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: MODEL, input: [{ role: "user", content: "Reply with the single word: ready" }] }) });
  const body = await r.text();
  if (r.status === 401 || r.status === 403) { console.log("xAI refused this key. Nothing saved. Check it at console.x.ai and run npm run grok-key again."); process.exit(1); }
  if (!r.ok) { console.log(`xAI answered ${r.status}: ${body.slice(0, 300)}\nThe key was NOT saved. If the message names the model, set CEREBRO_GROK_MODEL to a model your account has.`); process.exit(1); }
  console.log(`The key works with ${MODEL}.`);
} catch (e) { console.log(`Could not reach xAI (${e.message}). Check the internet connection and try again. Nothing saved.`); process.exit(1); }

writeFileSync(FILE, key + "\n", { mode: 0o600 }); try { chmodSync(FILE, 0o600); } catch {}
console.log(`\nSaved to ${FILE}. Restart Hamza: Ctrl+C in its window, then npm run online. The Terminal will say: Agents: Grok (${MODEL}).`);
