// media.mjs - portfolio media, projects and insights for the stage.
// READ ONLY. Serves image and video files from ONE folder Tarek chooses, and nothing outside it.
// It has no code that writes, renames, moves or deletes anything in that folder.
import { readFileSync, readdirSync, statSync, existsSync, realpathSync, createReadStream, mkdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";

const IMG = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };
const VID = { ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".m4v": "video/mp4" };
const TYPES = { ...IMG, ...VID };
const MAX_ITEMS = 60, MAX_DEPTH = 3;

// 25 Nov 2026: the stage has five media panels (33-media-panels.js MPDEF). The brain only reported three, so the UNMADE Examples panel
// showed "not reported by the brain yet" and Channel 2412 never filled. The folder names are exactly the panel names.
export const CHANNELS = ["NOJARA", "Tarek", "Insights", "UNMADE Examples", "Channel 2412"];
// Where the portfolio lives: CEREBRO_PORTFOLIO, else the first line of portfolio.txt, else the portfolio folder.
export function portfolioRoot(cwd = process.cwd()) {
  let p = process.env.CEREBRO_PORTFOLIO;
  if (!p && existsSync(path.join(cwd, "portfolio.txt"))) {
    p = readFileSync(path.join(cwd, "portfolio.txt"), "utf8").split("\n").map((l) => l.trim()).find((l) => l && !l.startsWith("#"));
  }
  if (p) {
    if (p.startsWith("~")) p = path.join(os.homedir(), p.slice(1));
    return existsSync(p) ? realpathSync(p) : null;
  }
  const def = path.join(cwd, "portfolio");
  mkdirSync(def, { recursive: true });
  // Only the local default folder gets the channel folders made for you. A Drive folder is never written to.
  for (const c of CHANNELS) mkdirSync(path.join(def, c), { recursive: true });
  return realpathSync(def);
}

export function listMedia(root) {
  if (!root) return [];
  const out = [];
  const walk = (dir, depth) => {
    if (depth > MAX_DEPTH) return;
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name.startsWith(".")) continue;
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) { walk(abs, depth + 1); continue; }
      const ext = path.extname(e.name).toLowerCase();
      if (!TYPES[ext]) continue;
      let st; try { st = statSync(abs); if (!realpathSync(abs).startsWith(root + path.sep)) continue; } catch { continue; }
      const rel = path.relative(root, abs);
      out.push({ name: e.name.slice(0, e.name.length - path.extname(e.name).length), file: e.name, kind: VID[ext] ? "video" : "image",
                 folder: path.dirname(rel) === "." ? "" : path.dirname(rel), size: st.size, modified: st.mtime.toISOString(),
                 url: "/media/" + rel.split(path.sep).map(encodeURIComponent).join("/") });
    }
  };
  walk(root, 0);
  return out.sort((a, b) => b.modified.localeCompare(a.modified)).slice(0, MAX_ITEMS);
}

// Returns { status, headers, stream|body } for GET /media/<path>. Refuses anything outside the root or not media.
export function mediaResponse(root, urlPath, range) {
  const cors = {};   // same-origin only: the stage is served by the brain itself
  if (!root) return { status: 404, headers: cors, body: "No portfolio folder" };
  let rel;
  try { rel = decodeURIComponent(urlPath.replace(/^\/media\//, "")); } catch { return { status: 400, headers: cors, body: "Bad path" }; }
  const abs = path.resolve(root, rel);
  if (!(abs === root || abs.startsWith(root + path.sep)) || !existsSync(abs)) return { status: 404, headers: cors, body: "Not found" };
  const real = realpathSync(abs);
  if (!(real.startsWith(root + path.sep))) return { status: 403, headers: cors, body: "Outside the portfolio folder" };
  const type = TYPES[path.extname(real).toLowerCase()];
  if (!type) return { status: 403, headers: cors, body: "Not a media file" };
  const size = statSync(real).size;
  const m = range && String(range).match(/bytes=(\d*)-(\d*)/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]), end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start); end = Math.min(size - 1, end);
    if (start > end) return { status: 416, headers: { ...cors, "Content-Range": `bytes */${size}` }, body: "" };
    return { status: 206, headers: { ...cors, "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 },
             stream: createReadStream(real, { start, end }) };
  }
  return { status: 200, headers: { ...cors, "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": size }, stream: createReadStream(real) };
}

// Projects: real Hamza deliverables folders, plus any lines Tarek writes in projects.txt ("Name | Status | Note").
export function listProjects(deliverablesRoot, cwd = process.cwd()) {
  const out = [];
  if (existsSync(deliverablesRoot)) {
    for (const d of readdirSync(deliverablesRoot).sort().reverse().slice(0, 30)) {
      const idx = path.join(deliverablesRoot, d, "INDEX.txt");
      if (!existsSync(idx)) continue;
      const t = readFileSync(idx, "utf8");
      const brief = (t.match(/^Brief: (.*)$/m) || [])[1] || d;
      const status = (t.match(/^Status: (.*)$/m) || [])[1] || "unknown";
      const steps = (t.match(/^\d\d-[^\n]+\.txt/gm) || []).length;
      out.push({ name: brief.length > 70 ? brief.slice(0, 67) + "..." : brief, status, steps, source: "cerebro", folder: d, date: d.slice(0, 10) });
    }
  }
  const pf = path.join(cwd, "projects.txt");
  if (existsSync(pf)) {
    for (const line of readFileSync(pf, "utf8").split("\n")) {
      const l = line.trim();
      if (!l || l.startsWith("#")) continue;
      const [name, status = "", note = ""] = l.split("|").map((x) => x.trim());
      if (name) out.push({ name, status: status || "not set", note, source: "projects.txt" });
    }
  }
  return out;
}

// Insights: counted from receipts and decision files only.
export function insights(stats, receiptsDir, extra = {}) {
  const codes = Object.keys(stats);
  const week = codes.reduce((s, c) => s + (stats[c].days || []).slice(-7).reduce((a, b) => a + b, 0), 0);
  const daily = Array(14).fill(0); codes.forEach((c) => (stats[c].days || []).forEach((v, i) => (daily[i] += v)));
  let approved = 0, sentBack = 0;
  if (existsSync(receiptsDir)) for (const f of readdirSync(receiptsDir)) { if (f.startsWith("APPROVAL-")) approved++; else if (f.startsWith("SENTBACK-")) sentBack++; }
  const busiest = codes.map((c) => ({ code: c, tasks: stats[c].tasks })).sort((a, b) => b.tasks - a.tasks).slice(0, 5).filter((x) => x.tasks > 0);
  const blocked = codes.reduce((s, c) => s + stats[c].blocked, 0);
  return { tasksThisWeek: week, daily, approved, sentBack, approvalRate: approved + sentBack ? approved / (approved + sentBack) : null,
           busiest, blocked, ...extra };
}

// The three stage channels: one folder each inside the portfolio folder, played in file-name order
// (name files 01-, 02- ... to set the order). A missing folder is reported, never created outside the default folder.
const natural = (a, b) => a.file.localeCompare(b.file, undefined, { numeric: true, sensitivity: "base" });
export function listChannels(root) {
  const out = {};
  for (const c of CHANNELS) {
    const dir = root ? path.join(root, c) : null;
    if (!dir || !existsSync(dir)) { out[c] = { name: c, missing: true, items: [] }; continue; }
    let real; try { real = realpathSync(dir); } catch { out[c] = { name: c, missing: true, items: [] }; continue; }
    if (!real.startsWith(root + path.sep)) { out[c] = { name: c, missing: true, items: [] }; continue; }
    const items = [];
    const walk = (d, depth) => {
      if (depth > 2) return;
      let entries = []; try { entries = readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        if (e.name.startsWith(".")) continue;
        const abs = path.join(d, e.name);
        if (e.isDirectory()) { walk(abs, depth + 1); continue; }
        const ext = path.extname(e.name).toLowerCase();
        if (!TYPES[ext]) continue;
        let st; try { st = statSync(abs); if (!realpathSync(abs).startsWith(root + path.sep)) continue; } catch { continue; }
        const rel = path.relative(root, abs);
        items.push({ name: e.name.slice(0, e.name.length - path.extname(e.name).length), file: path.relative(dir, abs), kind: VID[ext] ? "video" : "image",
                     size: st.size, modified: st.mtime.toISOString(), url: "/media/" + rel.split(path.sep).map(encodeURIComponent).join("/") });
      }
    };
    walk(dir, 0);
    out[c] = { name: c, missing: false, items: items.sort(natural).slice(0, 80) };
  }
  return out;
}
export const channelsSignature = (ch) => JSON.stringify(Object.values(ch).map((c) => [c.name, c.missing, c.items.map((i) => i.url + i.modified + i.size)]));
