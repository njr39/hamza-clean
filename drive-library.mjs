// drive-library.mjs - v1.25 the shared Drive library every agent can read.
// The folders are listed in drive-library.json (name, Drive id, path inside Google Drive for desktop).
// Agents read them with Read / Glob / Grep. Nobody writes there: to use a file, an agent copies it into the workspace.
// Google Drive for desktop only shows folders that are in My Drive, so a folder shared with you needs a shortcut in My Drive.
import { readFileSync, existsSync, realpathSync, statSync, mkdirSync, cpSync, readdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";

export const LIBRARY_FILE = process.env.HAMZA_DRIVE_LIBRARY || "drive-library.json";
const MAX_COPY_FILES = 400, MAX_COPY_BYTES = 300 * 1024 * 1024;

export function readLibrary(file = LIBRARY_FILE) {
  try { const j = JSON.parse(readFileSync(file, "utf8")); return Array.isArray(j.folders) ? j.folders.filter((f) => f && f.name && f.path) : []; } catch { return []; }
}

// Finds each library folder on this Mac. Tries the Drive root Driver uses, then ~/My Drive (mirror mode).
export function resolveLibrary(driveRoot, file = LIBRARY_FILE, home = os.homedir()) {
  return readLibrary(file).map((f) => {
    const rel = String(f.path).replace(/^\/+/, ""), inMy = rel.replace(/^My Drive\//, "");
    const tries = [driveRoot && path.join(driveRoot, rel), driveRoot && path.join(driveRoot, inMy), path.join(home, "My Drive", inMy)].filter(Boolean);
    let abs = null;
    for (const t of tries) { try { if (existsSync(t) && statSync(t).isDirectory()) { abs = realpathSync(t); break; } } catch {} }
    if (!abs) for (const t of tries) { try {   // the folder was renamed in Drive (for example "UNMADE_DATA_1611- الخزنة"): match the start of its name
      const parent = path.dirname(t), base = path.basename(t).normalize("NFC").split(/[-\s]/)[0].toLowerCase(); if (!existsSync(parent)) continue;
      const hit = readdirSync(parent).find((n) => n.normalize("NFC").toLowerCase().startsWith(base) && statSync(path.join(parent, n)).isDirectory());
      if (hit) { abs = realpathSync(path.join(parent, hit)); break; } } catch {} }
    return { name: f.name, id: f.id || null, path: rel, abs, note: f.note || "" };
  });
}

// "https://drive.google.com/drive/folders/<id>?usp=..." or ".../file/d/<id>/view" or "...?id=<id>" or a bare id
export function driveIdFrom(s) {
  const t = String(s || "").trim();
  const m = t.match(/\/folders\/([\w-]{10,})/) || t.match(/\/d\/([\w-]{10,})/) || t.match(/[?&]id=([\w-]{10,})/);
  if (m) return m[1];
  return /^[\w-]{20,}$/.test(t) ? t : null;
}

export const insideAny = (p, roots) => roots.some((r) => r && (p === r || p.startsWith(r + path.sep)));

// Copies a file or a folder out of the library (or Drive) into the workspace. The source is only read.
export function copyIntoWorkspace(srcAbs, workRoot, sub = "_from_drive") {
  const st = statSync(srcAbs);
  let files = 0, bytes = 0;
  if (st.isDirectory()) {
    const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith(".")) continue; const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else { files++; try { bytes += statSync(p).size; } catch {} }
      if (files > MAX_COPY_FILES || bytes > MAX_COPY_BYTES) throw new Error(`Too big to copy at once (over ${MAX_COPY_FILES} files or ${MAX_COPY_BYTES / 1048576} MB). Copy a smaller folder.`); } };
    walk(srcAbs);
  } else { files = 1; bytes = st.size; if (bytes > MAX_COPY_BYTES) throw new Error("File is over 300 MB."); }
  const destDir = path.join(workRoot, sub); mkdirSync(destDir, { recursive: true });
  let dest = path.join(destDir, path.basename(srcAbs)), n = 2;
  while (existsSync(dest)) dest = path.join(destDir, `${path.basename(srcAbs, path.extname(srcAbs))} (${n++})${st.isDirectory() ? "" : path.extname(srcAbs)}`);
  cpSync(srcAbs, dest, { recursive: true, dereference: true, filter: (s) => !path.basename(s).startsWith(".") });
  return { copied: path.relative(workRoot, dest), files, bytes };
}

// The lines every agent gets in its instructions
export function libraryPrompt(lib) {
  const ok = lib.filter((f) => f.abs), missing = lib.filter((f) => !f.abs);
  if (!lib.length) return "";
  return `\n\nSHARED DRIVE LIBRARY (read only). These Google Drive folders are on this Mac. Read them with Read, Glob and Grep using the full path:\n` +
    ok.map((f) => `- ${f.name}: ${f.abs}${f.note ? `  (${f.note})` : ""}`).join("\n") +
    (missing.length ? `\nNot reachable right now: ${missing.map((f) => f.name).join(", ")} (Google Drive for desktop has not synced it yet).` : "") +
    `\nRules: never write, edit or delete anything in these folders. To use or change a file, copy it into the workspace first (Read it, then Write it under the workspace; for PDFs, images or video ask Driver: COPY: <path>). ` +
    `Use these files as the source for facts, design systems and instructions; name the file you used.`;
}
