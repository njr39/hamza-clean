// Tests Driver reading Google Drive through a Drive-for-desktop style folder. Read only.
import { spawn, execSync } from "node:child_process";
import { mkdirSync, writeFileSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync } from "node:fs";
import path from "node:path";
import WebSocket from "ws";
import { protectReceipts } from "./test-safe.mjs";
import { findDriveRoot } from "./drive-local.mjs";

const PORT = 8796, HOME = "/tmp/fake-home", ROOT = `${HOME}/Library/CloudStorage/GoogleDrive-39@nojara.com`;
rmSync(HOME, { recursive: true, force: true });
const MY = `${ROOT}/My Drive/HAMZA/Systems Factory/07 Dr Wonder`;
mkdirSync(MY, { recursive: true }); mkdirSync(`${ROOT}/Shared drives/Nojara`, { recursive: true });
writeFileSync(`${MY}/Review_Summary.txt`, "Dr Wonder review: twelve screens, guardian gate.");
writeFileSync(`${MY}/Dr Wonder Notes.gdoc`, JSON.stringify({ doc_id: "abc123", email: "39@nojara.com" }));
writeFileSync(`${ROOT}/Shared drives/Nojara/Team plan.md`, "# Team plan\nShared drive file.");
writeFileSync("/tmp/outside-secret.txt", "SECRET OUTSIDE DRIVE");
symlinkSync("/tmp/outside-secret.txt", `${MY}/sneaky-link.txt`);
// a zip like the Build Pack, with a text file and a docx inside
const Z = "/tmp/zipsrc"; rmSync(Z, { recursive: true, force: true }); mkdirSync(`${Z}/pack/word`, { recursive: true });
writeFileSync(`${Z}/START_HERE.md`, "Start here: run the Wonderkind build.");
writeFileSync(`${Z}/pack/word/document.xml`, '<w:document><w:body><w:p><w:r><w:t>Wonderkind brief line one</w:t></w:r></w:p><w:p><w:r><w:t>Line two &amp; more</w:t></w:r></w:p></w:body></w:document>');
execSync(`cd ${Z}/pack && zip -q -r ../brief.docx word && cd ${Z} && zip -q build.zip START_HERE.md brief.docx && cp build.zip "${MY}/DRWONDERKIND_BUILD_PACK.zip" && cp brief.docx "${MY}/Wonder brief.docx"`);
writeFileSync(`${MY}/Wonder brief.pdf`, "%PDF-1.4 fake");

const snapshot = () => execSync(`cd "${ROOT}" && find . -type f -o -type l | sort | xargs -I{} sh -c 'echo {}; cat "{}" 2>/dev/null | md5sum'`).toString();
const before = snapshot();
protectReceipts();   // 22 Nov 2026: never delete the real receipts (see test-safe.mjs)

const results = [];
const check = (n, ok) => { results.push(!!ok); console.log(`${ok ? "PASS" : "FAIL"}  ${n}`); };
check("finds the Drive for desktop folder in Library/CloudStorage", findDriveRoot(HOME) === ROOT);

const env = { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), HOME };
delete env.CEREBRO_DRIVE_STUB_DIR; delete env.GOOGLE_ACCESS_TOKEN; delete env.CEREBRO_DRIVE_DIR;
const brain = spawn("node", ["brain.mjs"], { env });
await new Promise((r) => brain.stdout.on("data", (d) => String(d).includes("listening") && r()));
const ws = new WebSocket(`ws://localhost:${PORT}`); const seen = [];
ws.on("message", (d) => seen.push(JSON.parse(d.toString())));
await new Promise((r) => ws.on("open", r));
const ask = async (task) => { const n = seen.length; ws.send(JSON.stringify({ agentCode: "DR", task })); await new Promise((r) => setTimeout(r, 400)); return seen.slice(n); };
const out = (evs) => { const d = evs.find((e) => e.type === "done"); return d ? JSON.parse(d.output) : null; };
const blocked = (evs) => evs.find((e) => e.type === "blocked")?.message || "";

let o = out(await ask("FIND: wonder"));
check("FIND searches nested folders in My Drive", o && o.count >= 4 && o.results.some((r) => r.title === "Review_Summary.txt" || r.title === "07 Dr Wonder"));
check("FIND results carry id, title, folder and modified date", o && o.results.every((r) => r.id.startsWith("local:") && r.title && r.folder && r.modified));
o = out(await ask("FIND: team plan"));
check("FIND reaches Shared drives too", o && o.results.some((r) => r.title === "Team plan.md"));
const reviewId = out(await ask("FIND: Review_Summary")).results[0].id;
o = out(await ask(`READ: ${reviewId}`));
check("READ returns a text file's content", o && /twelve screens/.test(o.text));
o = out(await ask("LIST: My Drive/HAMZA/Systems Factory/07 Dr Wonder"));
check("LIST shows a folder's contents with ids", o && /Review_Summary\.txt/.test(o.text) && /DRWONDERKIND_BUILD_PACK\.zip/.test(o.text));
o = out(await ask("READ: My Drive/HAMZA/Systems Factory/07 Dr Wonder/DRWONDERKIND_BUILD_PACK.zip"));
check("READ on a zip lists the files inside", o && /2 files inside/.test(o.text) && /START_HERE\.md/.test(o.text));
o = out(await ask("READ: My Drive/HAMZA/Systems Factory/07 Dr Wonder/DRWONDERKIND_BUILD_PACK.zip!START_HERE.md"));
check("READ zip!file reads one file inside the zip", o && /run the Wonderkind build/.test(o.text));
o = out(await ask("READ: My Drive/HAMZA/Systems Factory/07 Dr Wonder/DRWONDERKIND_BUILD_PACK.zip!brief.docx"));
check("READ zip!file.docx gives the Word text", o && /Wonderkind brief line one/.test(o.text) && /Line two & more/.test(o.text));
o = out(await ask("READ: My Drive/HAMZA/Systems Factory/07 Dr Wonder/Wonder brief.docx"));
check("READ on a .docx gives its text", o && /Wonderkind brief line one/.test(o.text));
o = out(await ask("READ: My Drive/HAMZA/Systems Factory/07 Dr Wonder/Dr Wonder Notes.gdoc"));
check("Google Doc shortcut is explained, with its link, not faked", o && o.text === null && /only keeps a shortcut/.test(o.note) && /docs\.google\.com\/document\/d\/abc123/.test(o.note));
o = out(await ask("READ: My Drive/HAMZA/Systems Factory/07 Dr Wonder/Wonder brief.pdf"));
check("PDF returns metadata only, honestly", o && o.text === null && /metadata only/.test(o.note));
check("path traversal is blocked", /Bad file id/.test(blocked(await ask("READ: ../../../../etc/passwd"))));
check("absolute path is blocked", /Bad file id/.test(blocked(await ask("READ: /etc/passwd"))));
check("a link pointing outside the Drive folder is blocked", /outside the Drive folder/.test(blocked(await ask("READ: My Drive/HAMZA/Systems Factory/07 Dr Wonder/sneaky-link.txt"))));
check("missing file reports not found", /File not found/.test(blocked(await ask("READ: My Drive/nope.txt"))));
check("missing file inside a zip reports not found", /not found inside the zip/.test(blocked(await ask("READ: My Drive/HAMZA/Systems Factory/07 Dr Wonder/DRWONDERKIND_BUILD_PACK.zip!nope.txt"))));
for (const bad of ["DELETE: My Drive/HAMZA", "RENAME: Review_Summary.txt", "WRITE: x", "MOVE: My Drive/HAMZA"]) {
  const evs = await ask(bad); const d = evs.find((e) => e.type === "done")?.output || "";
  check(`refuses "${bad}"`, /only retrieves/.test(d) && /cannot rename, move, edit, share or delete/.test(d));
}
check("nothing in the Drive folder changed", snapshot() === before);
check("the secret outside the Drive was never returned", !seen.some((e) => String(e.output || "").includes("SECRET OUTSIDE DRIVE")));
const src = readFileSync("drive-local.mjs", "utf8");
check("drive-local.mjs has no write, delete, rename, move or copy calls", !/writeFile|appendFile|unlink|rmSync|rmdir|renameSync|rename\(|copyFile|mkdirSync|createWriteStream|chmod|symlink/.test(src));

ws.close(); brain.kill();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
