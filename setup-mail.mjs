// One-time email setup for Hamza. Run in Terminal:  npm run mail-setup
// Saves .cerebro-mail next to brain.mjs, readable only by you. The password never leaves this Mac.
import { writeFileSync, chmodSync } from "node:fs";
import readline from "node:readline";
import { MAIL_FILE, DEFAULT_OWNER } from "./mail.mjs";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q, def = "") => new Promise((r) => rl.question(def ? `${q} [${def}]: ` : `${q}: `, (a) => r(a.trim() || def)));
const askHidden = (q) => new Promise((r) => {
  process.stdout.write(q + ": ");
  const stdin = process.stdin; let val = "";
  rl.pause(); stdin.setRawMode && stdin.setRawMode(true); stdin.resume();
  const on = (ch) => {
    ch = String(ch);
    if (ch === "\r" || ch === "\n") { stdin.setRawMode && stdin.setRawMode(false); stdin.removeListener("data", on); process.stdout.write("\n"); rl.resume(); r(val.replace(/\s+/g, "")); }
    else if (ch === "\u0003") process.exit(1);
    else if (ch === "\u007f") val = val.slice(0, -1);
    else val += ch;
  };
  stdin.on("data", on);
});

console.log("\nCEREBRO EMAIL SETUP\n");
console.log("Hamza sends approved decks from your email. Nothing is sent until you press Approve.\n");
const user = await ask("Email address Hamza sends from", DEFAULT_OWNER);
console.log("\nWhich service hosts that email?\n  1  Google (Gmail or Google Workspace)\n  2  Microsoft 365 / Outlook\n  3  Something else");
const p = await ask("Type 1, 2 or 3", "1");
let host = "smtp.gmail.com", port = 465;
if (p === "2") { host = "smtp.office365.com"; port = 587; }
if (p === "3") { host = await ask("SMTP server (from your email provider)"); port = Number(await ask("SMTP port", "465")); }
if (p === "1") console.log("\nYou need a Google app password (16 letters), not your normal password.\nMake one at https://myaccount.google.com/apppasswords  (2-Step Verification must be on).\n");
const pass = await askHidden("Paste the app password (it will not show)");
const owner = await ask("Your own inbox, used when a brief says \"send it to my email\"", user);
rl.close();
if (!pass) { console.log("No password entered. Nothing saved."); process.exit(1); }
writeFileSync(MAIL_FILE, JSON.stringify({ user, pass, host, port, from: user, owner }, null, 2) + "\n", { mode: 0o600 });
try { chmodSync(MAIL_FILE, 0o600); } catch {}

const nodemailer = (await import("nodemailer")).default;
const t = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
try {
  await t.verify();
  await t.sendMail({ from: { name: "Hamza · NOJARA", address: user }, to: owner, subject: "HAMZA · Email is connected",
    text: "Hamza can now send approved decks from this address.\n\n--\nSent by Hamza · NOJARA" });
  console.log(`\nDone. A test email went to ${owner}. Restart Hamza (Ctrl+C, then npm run online).`);
} catch (e) {
  console.log("\nSaved, but the login was refused: " + String(e.message).slice(0, 160) + "\nCheck the app password and run npm run mail-setup again.");
  process.exit(1);
}
