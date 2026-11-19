// drive-local.mjs - Driver reads Google Drive through the Google Drive for desktop folder on this Mac.
// READ ONLY. This file only lists and reads. It has no code that writes, renames, moves, copies or deletes.
// Every path is resolved with realpath and must stay inside the Drive folder, so links cannot lead outside it.
import { readFileSync, readdirSync, statSync, realpathSync, existsSync, openSync, readSync, closeSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import zlib from "node:zlib";

const MAX_RESULTS = 15;
const MAX_CHARS = 20000;
const MAX_VISIT = 20000;          // stop a search after this many folder entries
const MAX_DEPTH = 8;
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const TEXT_EXT = new Set([".txt", ".md", ".csv", ".tsv", ".json", ".html", ".htm", ".css", ".js", ".mjs", ".ts", ".tsx", ".jsx", ".svg", ".xml", ".yml", ".yaml", ".srt", ".log"]);
const GOOGLE_NATIVE = { ".gdoc": "document", ".gsheet": "spreadsheets", ".gslides": "presentation", ".gform": "forms", ".gdraw": "drawings" };

// Where Google Drive for desktop puts Drive on a Mac.
export function findDriveRoot(home = os.homedir()) {
  if (process.env.CEREBRO_DRIVE_DIR) return existsSync(process.env.CEREBRO_DRIVE_DIR) ? process.env.CEREBRO_DRIVE_DIR : null;
  const cs = path.join(home, "Library", "CloudStorage");
  try {
    const hit = readdirSync(cs).filter((d) => d.startsWith("GoogleDrive-")).sort()[0];
    if (hit) return path.join(cs, hit);
  } catch {}
  if (existsSync("/Volumes/GoogleDrive")) return "/Volumes/GoogleDrive";
  return null;
}

export function makeLocalDrive(rootDir) {
  const root = realpathSync(rootDir);
  const inside = (p) => p === root || p.startsWith(root + path.sep);

  // Turns an id like "local:My Drive/Dr Wonder/brief.txt" into a safe absolute path, or throws.
  function resolveId(id) {
    const rel = String(id).replace(/^local:/, "").split("!")[0];
    if (!rel || path.isAbsolute(rel)) throw new Error("Bad file id");
    const abs = path.resolve(root, rel);
    if (!inside(abs)) throw new Error("Bad file id");
    if (!existsSync(abs)) throw new Error("File not found");
    const real = realpathSync(abs);
    if (!inside(real)) throw new Error("Bad file id: it points outside the Drive folder");
    return real;
  }
  const idFor = (abs) => "local:" + path.relative(root, abs);

  return {
    mode: "local",
    root,
    async search(name) {
      const q = String(name).toLowerCase().trim();
      if (!q) return [];
      const out = [];
      let visited = 0;
      const walk = (dir, depth) => {
        if (depth > MAX_DEPTH || out.length >= MAX_RESULTS || visited > MAX_VISIT) return;
        let entries = [];
        try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const e of entries) {
          if (out.length >= MAX_RESULTS || ++visited > MAX_VISIT) return;
          if (e.name.startsWith(".")) continue;
          const abs = path.join(dir, e.name);
          if (e.name.toLowerCase().includes(q)) {
            let st = null; try { st = statSync(abs); } catch {}
            out.push({ id: idFor(abs), title: e.name, folder: path.relative(root, dir) || ".",
                       kind: e.isDirectory() ? "folder" : path.extname(e.name).toLowerCase() || "file",
                       size: st && !e.isDirectory() ? st.size : null, modified: st ? st.mtime.toISOString() : null });
          }
          if (e.isDirectory() && !e.isSymbolicLink()) walk(abs, depth + 1);
        }
      };
      walk(root, 0);
      return out;
    },

    async read(id) {
      const abs = resolveId(id);
      const inner = String(id).includes("!") ? String(id).split("!").slice(1).join("!") : null;
      const title = path.basename(abs);
      const st = statSync(abs);
      const ext = path.extname(abs).toLowerCase();

      if (st.isDirectory()) {
        const items = readdirSync(abs, { withFileTypes: true }).filter((e) => !e.name.startsWith(".")).slice(0, 200)
          .map((e) => `${e.isDirectory() ? "[folder] " : ""}${e.name}   id: ${idFor(path.join(abs, e.name))}`);
        return { id, title, mimeType: "folder", text: items.join("\n") || "(empty folder)" };
      }
      if (st.size > MAX_FILE_BYTES) return { id, title, mimeType: ext, text: null, note: `File is ${Math.round(st.size / 1048576)} MB, over the 50 MB read limit: metadata only` };

      if (GOOGLE_NATIVE[ext]) {
        let link = null;
        try { const j = JSON.parse(readFileSync(abs, "utf8")); if (j.doc_id) link = `https://docs.google.com/${GOOGLE_NATIVE[ext]}/d/${j.doc_id}`; else if (j.url) link = j.url; } catch {}
        return { id, title, mimeType: `google-${GOOGLE_NATIVE[ext]}`, text: null,
                 note: "This is a Google Docs, Sheets or Slides file. Drive for desktop only keeps a shortcut to it, not its text. " +
                       "To read it here, save a copy as .docx, .pdf or .txt in Drive, or have it fetched in the chat." + (link ? ` Link: ${link}` : "") };
      }
      if (ext === ".zip") {
        const entries = zipEntries(readFileSync(abs));
        if (!inner) return { id, title, mimeType: "zip",
          text: `${entries.length} files inside:\n` + entries.slice(0, 400).map((e) => `${e.name}   ${e.size} bytes   id: ${idFor(abs)}!${e.name}`).join("\n") };
        const e = entries.find((x) => x.name === inner);
        if (!e) throw new Error("File not found inside the zip");
        const buf = zipExtract(readFileSync(abs), e);
        if (/\.docx$/i.test(e.name)) return { id, title: inner, mimeType: "docx", text: docxText(buf) };
        if (!TEXT_EXT.has(path.extname(e.name).toLowerCase())) return { id, title: inner, mimeType: "binary", text: null, note: "Not a text file: metadata only" };
        return { id, title: inner, mimeType: "text", text: buf.toString("utf8") };
      }
      if (ext === ".docx") return { id, title, mimeType: "docx", text: docxText(readFileSync(abs)) };
      if (TEXT_EXT.has(ext)) return { id, title, mimeType: "text", text: readHead(abs, MAX_CHARS * 4) };
      return { id, title, mimeType: ext || "file", text: null, note: `Not a text file (${ext || "no extension"}): metadata only. Size ${st.size} bytes.` };
    },
  };
}

function readHead(abs, bytes) {
  const fd = openSync(abs, "r");
  try { const b = Buffer.alloc(bytes); const n = readSync(fd, b, 0, bytes, 0); return b.subarray(0, n).toString("utf8"); }
  finally { closeSync(fd); }
}

// Minimal zip reader: central directory listing plus stored or deflated entries. Read only.
export function zipEntries(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Not a readable zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = [];
  for (let i = 0; i < count && p + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nlen).toString("utf8");
    if (!name.endsWith("/")) out.push({ name, method, csize, size, local });
    p += 46 + nlen + xlen + clen;
  }
  return out;
}
export function zipExtract(buf, e) {
  if (e.size > MAX_FILE_BYTES) throw new Error("File inside the zip is too large to read");
  const l = e.local;
  if (buf.readUInt32LE(l) !== 0x04034b50) throw new Error("Damaged zip entry");
  const start = l + 30 + buf.readUInt16LE(l + 26) + buf.readUInt16LE(l + 28);
  const data = buf.subarray(start, start + e.csize);
  if (e.method === 0) return Buffer.from(data);
  if (e.method === 8) return zlib.inflateRawSync(data);
  throw new Error("This zip uses a compression type Driver cannot read");
}
export function docxText(buf) {
  const e = zipEntries(buf).find((x) => x.name === "word/document.xml");
  if (!e) return "";
  return zipExtract(buf, e).toString("utf8")
    .replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, "\t").replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/\n{3,}/g, "\n\n").trim();
}
