// drive.mjs - read-only Google Drive retrieval for Driver (DR).
// Only two operations exist: search and read. There is no write, rename, move, share or delete code here.
// Real mode uses Google's Drive API with a read-only scope. Stub mode uses a local folder so it can be tested.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

export const READ_ONLY_SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const MAX_RESULTS = 10;
const MAX_CHARS = 20000;

// Only plain-text-like files are read as text; everything else returns metadata only.
const TEXT_TYPES = ["text/", "application/json", "application/vnd.google-apps.document"];

export function makeStubDrive(dir) {
  return {
    mode: "stub",
    async search(name) {
      return readdirSync(dir)
        .filter((f) => f.toLowerCase().includes(String(name).toLowerCase()))
        .slice(0, MAX_RESULTS)
        .map((f) => ({ id: `stub:${f}`, title: f, mimeType: "text/plain", modified: statSync(join(dir, f)).mtime.toISOString() }));
    },
    async read(id) {
      const f = String(id).replace(/^stub:/, "");
      if (f.includes("/") || f.includes("..")) throw new Error("Bad file id");
      const p = join(dir, f);
      if (!existsSync(p)) throw new Error("File not found");
      return { id, title: f, mimeType: "text/plain", text: readFileSync(p, "utf8") };
    },
  };
}

export async function makeRealDrive(accessToken) {
  const base = "https://www.googleapis.com/drive/v3";
  const headers = { Authorization: `Bearer ${accessToken}` };
  const get = async (url) => {
    const r = await fetch(url, { headers });
    if (!r.ok) throw new Error(`Drive said ${r.status}`);
    return r;
  };
  return {
    mode: "real",
    async search(name) {
      const safe = String(name).replace(/['\\]/g, "");
      const q = encodeURIComponent(`name contains '${safe}' and trashed = false`);
      const r = await get(`${base}/files?q=${q}&pageSize=${MAX_RESULTS}&fields=files(id,name,mimeType,modifiedTime)`);
      return (await r.json()).files.map((f) => ({ id: f.id, title: f.name, mimeType: f.mimeType, modified: f.modifiedTime }));
    },
    async read(id) {
      const meta = await (await get(`${base}/files/${encodeURIComponent(id)}?fields=id,name,mimeType`)).json();
      if (!TEXT_TYPES.some((t) => meta.mimeType.startsWith(t))) return { id: meta.id, title: meta.name, mimeType: meta.mimeType, text: null };
      const url = meta.mimeType === "application/vnd.google-apps.document"
        ? `${base}/files/${encodeURIComponent(id)}/export?mimeType=text/plain`
        : `${base}/files/${encodeURIComponent(id)}?alt=media`;
      return { id: meta.id, title: meta.name, mimeType: meta.mimeType, text: await (await get(url)).text() };
    },
  };
}

// Driver's single entry point. Anything that is not "find" or "read" is refused.
export async function driverRun(drive, request) {
  const verb = String(request?.verb || "").toLowerCase();
  if (verb === "find") {
    const results = await drive.search(request.name);
    return { verb, query: request.name, count: results.length, results };
  }
  if (verb === "read") {
    const f = await drive.read(request.id);
    const truncated = typeof f.text === "string" && f.text.length > MAX_CHARS;
    return { verb, id: f.id, title: f.title, mimeType: f.mimeType,
             text: typeof f.text === "string" ? f.text.slice(0, MAX_CHARS) : null,
             truncated, note: f.note || (f.text === null ? "Not a text file: metadata only" : undefined) };
  }
  throw new Error(`Driver only does find or read, not "${verb}"`);
}
