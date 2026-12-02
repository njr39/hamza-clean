#!/usr/bin/env node
// Hamza access codes for the online door.
//   npm run access-codes -- list                 routes that have a code (never the codes)
//   npm run access-codes -- add <route>          set a code for a new route      (typed at a hidden prompt)
//   npm run access-codes -- rotate <route>       replace a route's code           (typed at a hidden prompt)
//   npm run access-codes -- revoke <route>       remove a route; its sessions stop at once
//   npm run access-codes -- check <route>        type the code again: confirms it, then searches this folder for it in plaintext
//   npm run access-codes -- untrust-devices      forget every device trusted for owner access
//   npm run access-codes -- open | close | door  visitors need no code / need a code again / which is it now
// A code is never accepted as an argument, from a pipe or from a file: only typed, with nothing shown on screen.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ACCESS_FILE, DEVICES_FILE, OWNER_ROUTE, MIN_CODE, readCodes, setCode, revokeCode, matchCode, validRoute, untrustDevices, countDevices, scanPlaintext } from "../access.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);
const [cmd, route, ...extra] = process.argv.slice(2);
const die = (m) => { console.error(m); process.exit(1); };
// v1.29 the open door: visitors need no code while the file exists. The owner's stage is never opened by this.
const OPEN_FILE = process.env.HAMZA_OPEN_FILE || ".hamza-open-door";
if (cmd === "open" || cmd === "close" || cmd === "door") { const fs = await import("node:fs");
  if (cmd === "open") fs.writeFileSync(OPEN_FILE, "Visitors need no code while this file exists. Delete it (npm run access-codes -- close) to ask for codes again.\n");
  if (cmd === "close") { try { fs.unlinkSync(OPEN_FILE); } catch {} }
  console.log(fs.existsSync(OPEN_FILE) ? "The door is OPEN: visitors see the HAMZA journey with no code. Your own stage still needs your key." : "The door is CLOSED: visitors need an access code.");
  process.exit(0); }
// v1.30 no gate: the online door opens straight on the HQ stage for anyone, with no key. gate-off removes the gate, gate-on puts it back.
const NOGATE_FILE = process.env.HAMZA_NOGATE_FILE || ".hamza-no-gate";
if (cmd === "gate-off" || cmd === "gate-on" || cmd === "gate") { const fs = await import("node:fs");
  // 2 Dec 2026 (run 3, step 2): gate-off is time-boxed. It writes an ISO-8601 UTC expiry (default 1 h, never more than 24 h) and the brain ignores the marker after it.
  // The marker opens the public read-only guest view only; it never makes anyone the owner.
  if (cmd === "gate-off") { const h = Math.min(24, Math.max(0.1, Number(route) || 1)), exp = new Date(Date.now() + h * 3600e3).toISOString().replace(/\.\d{3}Z$/, "Z");
    fs.writeFileSync(NOGATE_FILE, `expires ${exp}\nWhile this file exists and the time above has not passed, the online door shows the public read-only guest view with no key. It never gives owner access. Delete it (npm run access-codes -- gate-on) to ask for the key again.\n`);
    console.log(`The marker expires at ${exp} (${h} h). Usage: npm run access-codes -- gate-off [hours, max 24]`); }
  if (cmd === "gate-on") { try { fs.unlinkSync(NOGATE_FILE); } catch {} }
  console.log(fs.existsSync(NOGATE_FILE) ? "NO GATE (guest view only): anyone who opens the online link sees the public read-only view until the expiry. No key is asked, and nobody becomes the owner." : "The gate is ON: the online door asks for your key (or shows the visitor journey if the door is open).");
  process.exit(0); }
const usage = () => die("Use:  npm run access-codes -- list | add <route> | rotate <route> | revoke <route> | check <route> | untrust-devices");

function hidden(label) {
  return new Promise((resolve, reject) => {
    const i = process.stdin, o = process.stdout;
    if (!i.isTTY || !o.isTTY) return reject(new Error("Codes are typed at a hidden prompt only. Run this in a Terminal window, without a pipe or a file."));
    o.write(label); i.setRawMode(true); i.resume(); i.setEncoding("utf8");
    let s = "";
    const done = (err) => { i.setRawMode(false); i.pause(); i.removeListener("data", on); o.write("\n"); err ? reject(err) : resolve(s); };
    const on = (d) => { for (const ch of d) {
      if (ch === "\r" || ch === "\n") return done();
      if (ch === "\u0003" || ch === "\u0004") return done(new Error("Cancelled. Nothing was changed."));
      if (ch === "\u007f" || ch === "\b") { s = [...s].slice(0, -1).join(""); continue; }
      if (ch === "\u0015") { s = ""; continue; }
      if (ch >= " ") s += ch;
    } };
    i.on("data", on);
  });
}
// after a code is set, look for it in plaintext anywhere in this folder (node_modules excluded)
function plaintextReport(code) {
  const r = scanPlaintext(ROOT, [code]);
  if (r.hits.length) { console.log(`PLAINTEXT CHECK: FOUND in ${r.hits.length} file(s). Remove it from these, then rotate the code:`); r.hits.forEach((h) => console.log("  " + path.relative(ROOT, h))); return false; }
  console.log(`PLAINTEXT CHECK: clean. The code is not in any of the ${r.files} files in this folder (node_modules excluded).`); return true;
}

try {
  if (!cmd) usage();
  if (cmd === "list") {
    if (route) die("list takes no other words.");
    const list = readCodes();
    if (!list.length) console.log(`No routes yet (${ACCESS_FILE} is empty). Add one:  npm run access-codes -- add <route>`);
    else { console.log(`Routes with a code (${ACCESS_FILE}):`); list.forEach((e) => console.log(`  ${e.route}${e.route === OWNER_ROUTE ? "   full owner access, only on a device already verified with the long Hamza key" : "   partner journey only"}`)); }
    console.log(`Devices trusted for owner access: ${countDevices()}`);
  } else if (cmd === "add" || cmd === "rotate") {
    if (!route) usage();
    if (extra.length) die("A code is never given on the command line. Run the command with the route only, then type the code at the prompt.\nIf you just typed a real code here, it is now in your shell history: choose a different code.");
    if (!validRoute(route)) die("A route name is 2 to 24 lowercase letters, digits or dashes.");
    const has = readCodes().some((e) => e.route === route);
    if (cmd === "add" && has) die(`Route "${route}" already has a code. Use:  npm run access-codes -- rotate ${route}`);
    if (cmd === "rotate" && !has) die(`Route "${route}" has no code yet. Use:  npm run access-codes -- add ${route}`);
    const a = await hidden(`Code for "${route}" (at least ${MIN_CODE} characters, nothing will show as you type): `);
    const b = await hidden("Type it again: ");
    if (a !== b) die("The two did not match. Nothing was changed.");
    const r = setCode(route, a, { mode: cmd });
    if (!r.ok) die(r.reason + " Nothing was changed.");
    console.log(`${cmd === "add" ? "Added" : "Rotated"} "${route}". Only its hash is saved in ${ACCESS_FILE} (readable by you alone).` +
      (cmd === "rotate" ? " Sessions opened with the old code have stopped." : "") + " No restart is needed.");
    if (!plaintextReport(a)) process.exitCode = 2;
  } else if (cmd === "check") {
    if (!route || extra.length) usage();
    const list = readCodes(), e = list.find((x) => x.route === route);
    if (!e) die(`Route "${route}" has no code.`);
    const a = await hidden(`Type the code for "${route}" to check it: `);
    const m = await matchCode(a, [e]);
    if (!m) die("That is not this route's code. Nothing was searched.");
    console.log("The code matches the saved hash.");
    if (!plaintextReport(a)) process.exitCode = 2;
  } else if (cmd === "revoke") {
    if (!route || extra.length) usage();
    const r = revokeCode(route);
    if (!r.ok) die(r.reason);
    console.log(`Revoked "${route}". Its code no longer works and its open sessions have stopped. No restart is needed.`);
  } else if (cmd === "untrust-devices") {
    if (route) die("untrust-devices takes no other words.");
    const n = untrustDevices();
    console.log(`Forgot ${n} trusted device(s) (${DEVICES_FILE}). The owner code now needs a device verified again with the long Hamza key.`);
  } else usage();
} catch (e) { die(String(e.message || e)); }
