// Saves the Higgsfield API credential that lets El Generator generate on the stage.  Run:  npm run higgsfield-key
// The credential stays on this Mac in .cerebro-higgsfield-key, readable only by you, outside git. The page never sees it.
// Higgsfield issues a key ID and a secret (console.higgsfield.ai). Both are typed hidden; nothing is printed or logged.
import { writeFileSync, chmodSync } from "node:fs";
import readline from "node:readline";

const BASE = "https://api.higgsfield.ai";   // https://docs.higgsfield.ai/docs/api-reference/overview.md
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
const lines = []; let waiter = null; let closed = false;
rl.on("line", (l) => { if (waiter) { const w = waiter; waiter = null; w(l); } else lines.push(l); });
rl.on("close", () => { closed = true; if (waiter) { const w = waiter; waiter = null; w(""); } });
let muted = false; const wo = rl._writeToOutput && rl._writeToOutput.bind(rl);
if (wo) rl._writeToOutput = (s) => { if (!muted) wo(s); else if (s === "\r\n" || s === "\n") wo(s); };   // typed characters are not echoed
function ask(label) {
  process.stdout.write(label); muted = true;
  return new Promise((resolve) => { const done = (l) => { muted = false; resolve(String(l).replace(/\s+/g, "")); }; if (lines.length) done(lines.shift()); else if (closed) done(""); else waiter = done; });
}
console.log("\nHIGGSFIELD KEY\n\nCreate an API key in console.higgsfield.ai. It has a key ID and a secret. Paste each one below (nothing shows as you type).\nBoth are saved on this Mac only.\n");
let id = await ask("Key ID (or the whole key as ID:SECRET): ");
let secret = "";
if (id.includes(":")) { const k = id.indexOf(":"); secret = id.slice(k + 1); id = id.slice(0, k); }   // 29 Nov: Higgsfield often shows one combined ID:SECRET string
else secret = await ask("Key secret: ");
console.log(`\nRead a key ID of ${id.length} characters and a secret of ${secret.length} characters.`);
rl.close();
if (!id || !secret || /[:\s]/.test(id) || id.length < 8 || secret.length < 8) { console.log("\nThat does not look like a Higgsfield key ID and secret. Nothing saved. Run npm run higgsfield-key again."); process.exit(1); }

// Free, documented check: GET /requests/{id}/status with an unused id. 401 = credentials rejected; 404 = credentials accepted, request unknown.
const probe = "00000000-0000-4000-8000-000000000000";
const r = await fetch(`${BASE}/requests/${probe}/status`, { headers: { Authorization: `Key ${id}:${secret}` }, signal: AbortSignal.timeout(20000) }).catch(() => null);
if (!r) { console.log("\nCould not reach Higgsfield. Nothing saved. Check the connection and run npm run higgsfield-key again."); process.exit(1); }
if (r.status === 401) { console.log("\nHiggsfield did not accept this key ID and secret (401). Nothing saved. Run npm run higgsfield-key again."); process.exit(1); }
if (r.status !== 404 && !r.ok) { console.log(`\nHiggsfield answered ${r.status} to the check. Nothing saved. Try again in a minute.`); process.exit(1); }

writeFileSync(".cerebro-higgsfield-key", `${id}:${secret}\n`, { mode: 0o600 }); try { chmodSync(".cerebro-higgsfield-key", 0o600); } catch {}
console.log("\nKey accepted and saved to .cerebro-higgsfield-key (this Mac only, not in git). Nothing was generated and nothing was spent.\nRestart Hamza: Ctrl+C in its window, then npm run online.");
