// One-off backfill: read every real project folder under deliverables/ (dated, since day one) and turn each
// agent's step file into permanent memory entries, in the same append-only markdown format brain.mjs itself
// writes to. Safe to run once; writes a sentinel so a second run does nothing.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = process.argv[2] || process.cwd();
const DELIVERABLES = path.join(ROOT, "deliverables");
const MEMORY_DIR = path.join(DELIVERABLES, "_memory");
const SENTINEL = path.join(MEMORY_DIR, ".backfilled-since-day-one");

if (existsSync(SENTINEL)) { console.log("Already backfilled (sentinel found at", SENTINEL + "). Nothing to do."); process.exit(0); }

mkdirSync(MEMORY_DIR, { recursive: true });

const folders = readdirSync(DELIVERABLES, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^\d{4}-\d{2}-\d{2}-/.test(d.name))
  .map((d) => d.name)
  .sort(); // date-prefixed names sort chronologically

const perAgent = new Map(); // code -> array of entries {date, task, did}
let filesSeen = 0, filesParsed = 0;

for (const folder of folders) {
  const dir = path.join(DELIVERABLES, folder);
  const date = folder.slice(0, 10);
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
  const steps = entries
    .filter((e) => e.isFile() && /^\d\d-.*\.txt$/.test(e.name))
    .map((e) => e.name)
    .sort(); // 01-, 02-, ... in step order

  for (const fname of steps) {
    filesSeen++;
    let text;
    try { text = readFileSync(path.join(dir, fname), "utf8"); } catch { continue; }
    const codeMatch = text.match(/^Receipt:\s*([A-Z]{2})-/m);
    if (!codeMatch) continue;
    const code = codeMatch[1];
    const taskMatch = text.match(/\nTASK\n([\s\S]*?)\n\nOUTPUT\n/);
    const outputMatch = text.match(/\nOUTPUT\n([\s\S]*)$/);
    const task = taskMatch ? taskMatch[1] : "";
    const output = outputMatch ? outputMatch[1] : "";
    if (!task && !output) continue;
    filesParsed++;
    if (!perAgent.has(code)) perAgent.set(code, []);
    perAgent.get(code).push({
      date,
      task: task.replace(/\s+/g, " ").trim().slice(0, 220),
      did: output.replace(/\s+/g, " ").trim().slice(0, 300),
      folder,
    });
  }
}

let agentsWritten = 0, entriesWritten = 0;
for (const [code, list] of perAgent) {
  const file = path.join(MEMORY_DIR, `${code}.md`);
  let existing = ""; try { existing = readFileSync(file, "utf8"); } catch {}
  const backfillBlock = list.map((e) =>
    `\n### ${e.date} (backfilled from ${e.folder})\nTask: ${e.task}\nDid: ${e.did}\n`
  ).join("");
  // Backfilled history goes BEFORE whatever the agent already logged since the memory system went live,
  // so the file reads in true chronological order (day one first).
  writeFileSync(file, backfillBlock + existing);
  agentsWritten++; entriesWritten += list.length;
}

writeFileSync(SENTINEL, `Backfilled ${entriesWritten} entries across ${agentsWritten} agents from ${folders.length} project folders, at ${new Date().toISOString()}.\n`);

console.log(`Folders scanned: ${folders.length}`);
console.log(`Step files seen: ${filesSeen}, parsed: ${filesParsed}`);
console.log(`Agents backfilled: ${agentsWritten}, total entries: ${entriesWritten}`);
for (const [code, list] of [...perAgent.entries()].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`  ${code}: ${list.length} entries`);
}
