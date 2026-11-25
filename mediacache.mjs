// mediacache.mjs - poster frames, media facts and web-safe copies for the stage widgets.
// It READS the portfolio folder and WRITES ONLY into cerebro/.cache/media. Nothing in the portfolio folder is changed.
// Needs ffmpeg + ffprobe on the Mac (brew install ffmpeg). Without them the widgets still work, just without posters.
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, statSync, readFileSync, writeFileSync, createReadStream, renameSync, rmSync } from "node:fs";
import path from "node:path";

const has = (bin) => { try { execFileSync(bin, ["-version"], { stdio: "ignore", timeout: 5000 }); return true; } catch { return false; } };

export function makeMediaCache({ root, cwd = process.cwd(), onReady = () => {} }) {
  const dir = path.join(cwd, ".cache", "media");
  try { mkdirSync(dir, { recursive: true }); } catch {}
  const FF = has("ffmpeg"), FP = has("ffprobe");
  // 25 Nov 2026: this Mac has no ffmpeg (and no Homebrew to install it), so no poster was ever made and every video panel sat black until its
  // first frame arrived. macOS can do the two small jobs itself: Quick Look (qlmanage) draws a poster frame, Spotlight (mdls) reads length,
  // size and codec. ffmpeg, when present, still wins. Web-safe H.264 copies still need ffmpeg.
  const NAT = process.platform === "darwin" && existsSync("/usr/bin/qlmanage") && existsSync("/usr/bin/sips") && existsSync("/usr/bin/mdls");
  const dbFile = path.join(dir, "info.json");
  let db = {}; try { db = JSON.parse(readFileSync(dbFile, "utf8")); } catch {}
  const saveDb = () => { try { writeFileSync(dbFile, JSON.stringify(db)); } catch {} };
  const queue = [], slowQ = [], queued = new Set(); let busy = false, readyT = null;
  const ready = () => { clearTimeout(readyT); readyT = setTimeout(onReady, 400); };

  const absOf = (url) => { try { const rel = decodeURIComponent(String(url).replace(/^\/media\//, "")); const a = path.resolve(root, rel); return a.startsWith(root + path.sep) ? a : null; } catch { return null; } };
  const keyOf = (abs) => { try { const s = statSync(abs); return createHash("sha1").update(abs + "|" + s.size + "|" + s.mtimeMs).digest("hex").slice(0, 20); } catch { return null; } };
  const run = (bin, args, ms) => new Promise((res) => execFile(bin, args, { timeout: ms, maxBuffer: 4 << 20 }, (err, out) => res(err ? null : String(out))));

  async function work(job) {
    const { abs, key, kind } = job, rec = db[key] || (db[key] = {});
    if (FP && rec.dur === undefined) {
      const out = await run("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height:format=duration", "-of", "json", abs], 20000);
      try { const j = JSON.parse(out || "{}"), v = (j.streams || []).find((s) => s.codec_type === "video") || {};
        rec.dur = Number(j.format && j.format.duration) || 0; rec.w = v.width || 0; rec.h = v.height || 0; rec.codec = v.codec_name || "";
        rec.audio = (j.streams || []).some((s) => s.codec_type === "audio"); } catch { rec.dur = 0; }
    }
    if (!FP && NAT && rec.dur === undefined) {
      const out = await run("/usr/bin/mdls", ["-raw", "-name", "kMDItemDurationSeconds", "-name", "kMDItemPixelWidth", "-name", "kMDItemPixelHeight", "-name", "kMDItemCodecs", abs], 20000);
      try { const f = String(out || "").split("\0"), cod = String(f[3] || "");
        rec.dur = Number(f[0]) || 0; rec.w = Number(f[1]) || 0; rec.h = Number(f[2]) || 0;
        rec.codec = /HEVC|H\.265/i.test(cod) ? "hevc" : /H\.264|AVC/i.test(cod) ? "h264" : /ProRes/i.test(cod) ? "prores" : ""; } catch { rec.dur = 0; }
    }
    const poster = path.join(dir, key + ".jpg");
    if (!FF && NAT && !existsSync(poster)) {
      const tdir = path.join(dir, "ql-" + key); try { mkdirSync(tdir, { recursive: true }); } catch {}
      await run("/usr/bin/qlmanage", ["-t", "-s", "960", "-o", tdir, abs], 60000);
      const png = path.join(tdir, path.basename(abs) + ".png");
      if (existsSync(png) && await run("/usr/bin/sips", ["-s", "format", "jpeg", "-s", "formatOptions", "70", png, "--out", poster + ".tmp.jpg"], 30000) !== null && existsSync(poster + ".tmp.jpg")) renameSync(poster + ".tmp.jpg", poster);
      else rec.posterTried = true;   // not a file Quick Look can draw: do not try again on every overview
      try { rmSync(tdir, { recursive: true, force: true }); } catch {}
    }
    if (FF && !existsSync(poster)) {
      const ss = kind === "video" ? String(Math.min(2, Math.max(0, (rec.dur || 2) / 4)).toFixed(2)) : null;
      const args = ["-y", "-v", "error", ...(ss ? ["-ss", ss] : []), "-i", abs, "-frames:v", "1", "-vf", "scale='min(960,iw)':-2", "-q:v", "4", poster + ".tmp.jpg"];
      if (await run("ffmpeg", args, 60000) !== null && existsSync(poster + ".tmp.jpg")) renameSync(poster + ".tmp.jpg", poster);
    }
    rec.poster = existsSync(poster);
    // a web-safe H.264 copy when the original will not play in every browser (HEVC, ProRes, etc.); made after every poster is done
    const web = path.join(dir, key + ".mp4");
    if (FF && kind === "video" && rec.codec && rec.codec !== "h264" && !existsSync(web) && !job.slow) { rec.web = false; saveDb(); ready(); slowQ.push({ ...job, slow: true }); return; }
    if (FF && kind === "video" && rec.codec && rec.codec !== "h264" && !existsSync(web)) {
      const args = ["-y", "-v", "error", "-i", abs, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
                    "-vf", "scale='min(1920,iw)':-2", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", web + ".tmp.mp4"];
      if (await run("ffmpeg", args, 30 * 60000) !== null && existsSync(web + ".tmp.mp4")) renameSync(web + ".tmp.mp4", web);
      else try { rmSync(web + ".tmp.mp4", { force: true }); } catch {}
    }
    rec.web = existsSync(web);
    saveDb(); ready();
  }
  async function pump() {
    if (busy) return; busy = true;
    while (queue.length || slowQ.length) { const j = queue.length ? queue.shift() : slowQ.shift(); try { await work(j); } catch {} if (j.slow || !slowQ.some((x) => x.key === j.key)) queued.delete(j.key); }
    busy = false;
  }

  // Adds poster / web / duration / size to each channel item. Missing pieces are made in the background, then onReady() fires.
  function enrich(channels) {
    for (const c of Object.values(channels || {})) for (const it of c.items || []) {
      const abs = absOf(it.url), key = abs && keyOf(abs); if (!key) continue;
      const rec = db[key] || {};
      it.key = key;
      if (rec.poster) it.poster = "/api/mcache/" + key + ".jpg";
      if (rec.web) it.web = "/api/mcache/" + key + ".mp4";
      if (rec.dur) it.dur = Math.round(rec.dur * 10) / 10;
      if (rec.w) { it.w = rec.w; it.h = rec.h; }
      if (rec.codec) it.codec = rec.codec;
      const need = (FF || FP || NAT) && (rec.dur === undefined || ((FF || NAT) && !rec.poster && !rec.posterTried) || (FF && it.kind === "video" && rec.codec && rec.codec !== "h264" && !rec.web));
      if (need && !queued.has(key) && !rec.failedOnce) { queued.add(key); queue.push({ abs, key, kind: it.kind }); }
    }
    pump();
    return channels;
  }

  // GET /api/mcache/<key>.jpg|.mp4  (only files this cache made)
  function serve(req, res, url) {
    const m = String(url).match(/^\/api\/mcache\/([a-f0-9]{20})\.(jpg|mp4)$/);
    const abs = m && path.join(dir, m[1] + "." + m[2]);
    if (!abs || !existsSync(abs)) { res.writeHead(404); return res.end("Not found"); }
    const type = m[2] === "jpg" ? "image/jpeg" : "video/mp4", size = statSync(abs).size;
    const r = req.headers.range && String(req.headers.range).match(/bytes=(\d*)-(\d*)/);
    if (r && (r[1] || r[2])) {
      let start = r[1] ? Number(r[1]) : size - Number(r[2]), end = r[1] && r[2] ? Number(r[2]) : size - 1;
      start = Math.max(0, start); end = Math.min(size - 1, end);
      if (start > end) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
      res.writeHead(206, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1, "Cache-Control": "private, max-age=86400" });
      return req.method === "GET" ? createReadStream(abs, { start, end }).pipe(res) : res.end();
    }
    res.writeHead(200, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": size, "Cache-Control": "private, max-age=86400" });
    return req.method === "GET" ? createReadStream(abs).pipe(res) : res.end();
  }
  return { enrich, serve, tools: { ffmpeg: FF, ffprobe: FP, native: NAT } };
}
