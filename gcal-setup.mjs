// Links Hamza to your Google Calendar and to the live Google Docs the agents read (HAMZA_CAN_BUILD). Run:  npm run gcal-setup
// 1) This writes gcal-bridge.gs (with a fresh secret key) and copies it to your clipboard.
// 2) You paste it into a new project at script.google.com and deploy it as a web app.
// 3) You paste the web app address here. It is tested, then saved in .hamza-gcal (on this Mac only).
import { writeFileSync, chmodSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import readline from "node:readline";
import { BRIDGE_SOURCE, GCAL_FILE } from "./gcal.mjs";

const key = randomBytes(24).toString("base64url");
writeFileSync("gcal-bridge.gs", BRIDGE_SOURCE.replace("__HAMZA_KEY__", key), { mode: 0o600 });
let copied = false; try { copied = spawnSync("pbcopy", { input: BRIDGE_SOURCE.replace("__HAMZA_KEY__", key) }).status === 0; } catch {}
console.log(`
HAMZA x GOOGLE CALENDAR

1. Open https://script.google.com and press "New project" (signed in as the Google account whose calendar you use).
2. Delete what is in the editor and paste the bridge. ${copied ? "It is already on your clipboard: press Cmd+V." : "Open gcal-bridge.gs in this folder and copy all of it."}
3. Press Deploy > New deployment > the gear > Web app.
   Execute as: Me.  Who has access: Anyone.  Press Deploy, then Authorize access and allow Calendar and Documents.
4. Copy the "Web app" URL (it ends with /exec) and paste it below.
`);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const url = await new Promise((r) => rl.question("Web app URL: ", (a) => r(a.trim())));
rl.close();
if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) { console.log("\nThat is not an Apps Script web app URL (https://script.google.com/macros/s/.../exec). Nothing saved. Run npm run gcal-setup again."); process.exit(1); }
const r = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ key, action: "ping" }), redirect: "follow" }).catch((e) => ({ ok: false, text: async () => String(e) }));
const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
if (!j || !j.ok) { console.log("\nGoogle did not accept the test (" + (j && j.error ? j.error : "no answer") + ").\nCheck: Who has access is Anyone, you pressed Authorize, and you pasted the whole bridge from THIS run (each run makes a new key). Nothing saved."); process.exit(1); }
writeFileSync(GCAL_FILE, JSON.stringify({ url, key, linked: new Date().toISOString(), account: j.account || null }, null, 2) + "\n", { mode: 0o600 }); try { chmodSync(GCAL_FILE, 0o600); } catch {}
console.log(`\nLinked to ${j.account || "your Google account"} (calendar "${j.calendar}", time zone ${j.timezone}).\nHamza's dates go into the "Hamza" calendar; your main calendar is read for the brief.\nRestart Hamza: Ctrl+C in its window, then npm run online.`);
