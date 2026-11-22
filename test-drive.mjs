import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readdirSync, readFileSync, rmSync, existsSync } from "node:fs";
import WebSocket from "ws";
import { protectReceipts } from "./test-safe.mjs";

const PORT = 8798, DIR = "/tmp/fake-drive";
rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true });
writeFileSync(`${DIR}/HAMZA brief.txt`, "HAMZA brief: intent to reviewable system package.");
writeFileSync(`${DIR}/HAMZA financial model.txt`, "Base case figures live here.");
writeFileSync(`${DIR}/Other notes.txt`, "Unrelated.");
protectReceipts();   // 22 Nov 2026: never delete the real receipts (see test-safe.mjs)

const brain = spawn("node", ["brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", PORT: String(PORT), CEREBRO_DRIVE_STUB_DIR: DIR } });
const results = [];
const check = (n, ok) => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${n}`); };
await new Promise((r) => brain.stdout.on("data", (d) => String(d).includes("listening") && r()));
const ws = new WebSocket(`ws://localhost:${PORT}`);
const seen = [];
ws.on("message", (d) => seen.push(JSON.parse(d.toString())));
await new Promise((r) => ws.on("open", r));
const ask = async (task) => { const n = seen.length; ws.send(JSON.stringify({ agentCode: "DR", task })); await new Promise((r) => setTimeout(r, 400)); return seen.slice(n); };
const doneOut = (evs) => evs.find((e) => e.type === "done")?.output;
const before = () => readdirSync(DIR).map((f) => [f, readFileSync(`${DIR}/${f}`, "utf8")]).sort().join("|");
const snapshot = before();

let evs = await ask("FIND: HAMZA");
let out = JSON.parse(doneOut(evs));
check("FIND returns the two HAMZA files, not the unrelated one", out.count === 2 && out.results.every((r) => r.title.includes("HAMZA")));
check("FIND results carry ids, titles and modified dates", out.results.every((r) => r.id && r.title && r.modified));

evs = await ask("READ: stub:HAMZA brief.txt");
out = JSON.parse(doneOut(evs));
check("READ returns the file's text", out.text.includes("reviewable system package"));
check("READ is not truncated for a short file", out.truncated === false);

evs = await ask("READ: stub:../../etc/passwd");
check("path traversal is blocked", evs.some((e) => e.type === "blocked" && /Bad file id/.test(e.message)));
evs = await ask("READ: stub:missing.txt");
check("missing file reports not found, no invention", evs.some((e) => e.type === "blocked" && /File not found/.test(e.message)));

for (const bad of ["Rename HAMZA brief.txt to final.txt", "DELETE: HAMZA brief.txt", "WRITE: x", "share the financial model with someone", "MOVE: HAMZA brief.txt"]) {
  evs = await ask(bad);
  const o = doneOut(evs) || "";
  check(`refuses "${bad.slice(0, 30)}"`, /only retrieves/.test(o) && /cannot rename, move, edit, share or delete/.test(o));
}
check("no file in the drive changed after every attempt", before() === snapshot);
check("Driver wrote a receipt per request, all awaiting Tarek",
  readdirSync("receipts").filter((f) => f.startsWith("DR-")).map((f) => JSON.parse(readFileSync(`receipts/${f}`, "utf8"))).every((r) => r.approval_state === "awaiting Tarek"));
check("drive.mjs contains no write, delete or share code",
  !/method:\s*["'](POST|PUT|PATCH|DELETE)|files\.(create|update|delete)|permissions/i.test(readFileSync("drive.mjs", "utf8")));
check("read-only scope is the only scope named", (readFileSync("drive.mjs", "utf8").match(/auth\/drive[^"]*/g) || []).every((s) => s === "auth/drive.readonly"));

ws.close(); brain.kill();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
