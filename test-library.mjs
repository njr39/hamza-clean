// v1.25 shared Drive library: every agent reads it, nobody writes it, Driver reads Drive links and copies into the workspace.
// Run: node test-library.mjs   (uses a fake Google Drive for desktop folder; nothing real is touched)
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from "node:fs";
import os from "node:os"; import path from "node:path";
import WebSocket from "ws";
import { resolveLibrary, driveIdFrom, copyIntoWorkspace, libraryPrompt } from "./drive-library.mjs";
import { checkTool } from "./tools.mjs";
let pass = 0, fail = 0; const check = (n, ok) => { console.log((ok ? "PASS  " : "FAIL  ") + n); ok ? pass++ : fail++; };
const T = mkdtempSync(path.join(os.tmpdir(), "hamza-lib-"));
const DRIVE = path.join(T, "GoogleDrive-me@nojara.com"), HQ = path.join(DRIVE, "My Drive", "NOJARA_HQ_26"), UN = path.join(HQ, "Hamza_Os_Brain", "Systems Factory", "03 UNMADE", "Knowledge Source Archive — 2026-11-11", "UNMADE_DATA_1611");
mkdirSync(UN, { recursive: true }); mkdirSync(path.join(HQ, "Agents"), { recursive: true });
writeFileSync(path.join(HQ, "Agents", "BL_instructions.md"), "# Bolbol\nAlways cite the UNMADE data folder.\n");
writeFileSync(path.join(UN, "MNHD_price_list.csv"), "unit,price\nA,1\n");
writeFileSync(path.join(UN, "logo.png"), Buffer.from([137, 80, 78, 71]));
const LIBF = path.join(T, "lib.json");
writeFileSync(LIBF, JSON.stringify({ folders: [
  { name: "NOJARA_HQ_26", id: "151TXi5udU_tAWo-dyfOuzeufB1f4MBa0", path: "My Drive/NOJARA_HQ_26" },
  { name: "UNMADE_DATA_1611", id: "1gL5dKJth31JShpqzLTSGoG_MIw41-l05", path: "My Drive/NOJARA_HQ_26/Hamza_Os_Brain/Systems Factory/03 UNMADE/Knowledge Source Archive — 2026-11-11/UNMADE_DATA_1611" },
  { name: "NOT_SYNCED", id: "1zzzzzzzzzzzzzzzzzzzzzzzz", path: "My Drive/NOT_SYNCED" } ] }));

const lib = resolveLibrary(DRIVE, LIBF, T);
check("both library folders are found inside Google Drive for desktop", lib[0].abs && lib[1].abs && lib[1].abs.endsWith("UNMADE_DATA_1611"));
check("a folder not synced yet is reported, not invented", lib[2].abs === null && /Not reachable right now: NOT_SYNCED/.test(libraryPrompt(lib)));
check("Drive links and ids are understood", driveIdFrom("https://drive.google.com/drive/folders/151TXi5udU_tAWo-dyfOuzeufB1f4MBa0?usp=drive_link") === "151TXi5udU_tAWo-dyfOuzeufB1f4MBa0" && driveIdFrom("https://docs.google.com/document/d/1-qdVn0MxNsAQ4HQPhhLBjwzyka3aB03y2aA2YazSQaE/edit") === "1-qdVn0MxNsAQ4HQPhhLBjwzyka3aB03y2aA2YazSQaE");
const WORK = path.join(T, "workspace"); mkdirSync(WORK); const roots = lib.map((f) => f.abs).filter(Boolean);
check("every agent may read a library file", checkTool("Read", { file_path: path.join(UN, "MNHD_price_list.csv") }, WORK, roots).ok);
check("and search the library", checkTool("Grep", { pattern: "price", path: lib[0].abs }, WORK, roots).ok && checkTool("Glob", { pattern: "**/*.md", path: lib[0].abs }, WORK, roots).ok);
check("nobody may write into the library", !checkTool("Write", { file_path: path.join(UN, "new.md") }, WORK, roots).ok && !checkTool("Edit", { file_path: path.join(HQ, "Agents", "BL_instructions.md") }, WORK, roots).ok);
check("the refusal says to copy into the workspace", /read only. Copy the file into the workspace/.test(checkTool("Write", { file_path: path.join(UN, "x.md") }, WORK, roots).reason));
check("writing the copy in the workspace is allowed", checkTool("Write", { file_path: path.join(WORK, "BL-mnhd", "price_list.md") }, WORK, roots).ok);
check("anything outside the library and the workspace stays closed", !checkTool("Read", { file_path: "/etc/passwd" }, WORK, roots).ok);
const c1 = copyIntoWorkspace(path.join(UN, "logo.png"), WORK);
check("copy brings a binary file into the workspace and leaves the original", existsSync(path.join(WORK, c1.copied)) && existsSync(path.join(UN, "logo.png")));
const c2 = copyIntoWorkspace(UN, WORK);
check("copy brings a whole folder", readdirSync(path.join(WORK, c2.copied)).length === 2);

// the brain: Driver with a Drive link, COPY, and every agent told about the library
const PORT = 8941, DELIV = path.join(T, "deliv"); mkdirSync(DELIV);
const brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DELIVERABLES: DELIV, CEREBRO_HAMZA_KEY: "k", CEREBRO_HAMZA_KEY_FILE: path.join(T, "nk"),
  CEREBRO_VOICE_KEY_FILE: path.join(T, "nv"), HAMZA_GCAL_FILE: path.join(T, "ng"), HAMZA_WHATSAPP_OWNER_FILE: path.join(T, "no"), CEREBRO_DRIVE_DIR: DRIVE, HAMZA_DRIVE_LIBRARY: LIBF, CEREBRO_WORK: WORK } });
let out = ""; brain.stdout.on("data", (b) => (out += b)); brain.stderr.on("data", (b) => (out += b));
for (let i = 0; i < 80 && !/listening on/.test(out); i++) await new Promise((r) => setTimeout(r, 250));
await new Promise((r) => setTimeout(r, 1500));
check("startup says which library folders are ready", /Drive library: NOJARA_HQ_26 ready/.test(out) && /UNMADE_DATA_1611 ready/.test(out) && /NOT_SYNCED not on this Mac yet/.test(out));
const ask = (task) => new Promise((res) => { const ws = new WebSocket(`ws://127.0.0.1:${PORT}`); let done = false;
  ws.on("message", (m) => { const e = JSON.parse(m); if (e.type === "done" && e.code === "DR" && !done) { done = true; ws.close(); res(String(e.output || "")); } });
  ws.on("error", () => {}); ws.on("open", () => ws.send(JSON.stringify({ agentCode: "DR", task }))); setTimeout(() => { if (!done) { try { ws.terminate(); } catch {} res(""); } }, 45000); });
try {
  const r1 = await ask("READ: https://drive.google.com/drive/folders/1gL5dKJth31JShpqzLTSGoG_MIw41-l05?usp=drive_link");
  check("Driver opens the UNMADE folder from its Drive link (no more File not found)", /MNHD_price_list\.csv/.test(r1) && /lib:UNMADE_DATA_1611\//.test(r1));
  const r2 = await ask("READ: lib:UNMADE_DATA_1611/MNHD_price_list.csv");
  check("and reads a file in it", /unit,price/.test(r2));
  const r3 = await ask("COPY: lib:UNMADE_DATA_1611/logo.png");
  check("COPY puts it in the workspace", /"to": "workspace\/_from_drive\/logo/.test(r3));
  const r4 = await ask("FIND: instructions");
  check("FIND searches the library first", /BL_instructions\.md/.test(r4));
  const r5 = await ask("Brief: use the Drive folder https://drive.google.com/drive/folders/151TXi5udU_tAWo-dyfOuzeufB1f4MBa0 for the agents");
  check("inside a chain, a Drive link in the brief is opened", /Hamza_Os_Brain/.test(r5));
  const r6 = await ask("READ: https://drive.google.com/drive/folders/1AAAAAAAAAAAAAAAAAAAAAAAAAA");
  check("a link outside the library gets a clear answer, not File not found", /not in the shared library/.test(r6));
} finally { brain.kill(); }
const src = readFileSync("brain.mjs", "utf8");
check("every agent's instructions include the library (read only, copy to use)", src.includes("libraryPrompt(LIB)") && /SHARED DRIVE LIBRARY \(read only\)/.test(readFileSync("drive-library.mjs", "utf8")));
rmSync(T, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
