// 2 Dec 2026 (39, Batch G + H): the brain's own assembly step. PO writes generations/<run>/cut-list.json; Samna's track is generations/<run>/music.(mp3|wav|m4a).
// ffmpeg runs here, never inside an agent. Three formats, all labelled "generated". No music -> silent export, said on the card.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
const rd = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
export const FORMATS = [{ id: "16x9", w: 1920, h: 1080 }, { id: "9x16", w: 1080, h: 1920 }, { id: "1x1", w: 1080, h: 1080 }];
// 2 Dec 2026: Homebrew no longer installs on this Intel Mac, so ffmpeg can also come from the imageio-ffmpeg package in .mizan-venv
// (one self-contained binary). Order: ffmpeg on the PATH, then that binary. Each candidate must answer -version before it is used.
export function ffmpegBin() {
  const ok = (b) => { try { return spawnSync(b, ["-version"], { encoding: "utf8" }).status === 0; } catch { return false; } };
  if (ok("ffmpeg")) return "ffmpeg";
  try { const lib = path.resolve(".mizan-venv", "lib");
    for (const py of readdirSync(lib)) { const d = path.join(lib, py, "site-packages", "imageio_ffmpeg", "binaries");
      for (const f of (existsSync(d) ? readdirSync(d) : [])) if (/^ffmpeg/.test(f)) { const b = path.join(d, f); if (ok(b)) return b; } } } catch {}
  return null;
}
// cut list: {"shots":[{"shot_id","file","in":0,"out":2.5}]} file relative to the run folder
export function assembleFilm({ chainId, runDir, bin = ffmpegBin() }) {
  const card = { chain_id: chainId, kind: "film", label: "generated", at: new Date().toISOString(), formats: [], silent: false, status: "BLOCKED", why: null };
  const done = (c) => { try { writeFileSync(path.join(runDir, "film-card.json"), JSON.stringify(c, null, 2)); } catch {} return c; };
  const cut = rd(path.join(runDir, "cut-list.json"));
  if (!cut || !Array.isArray(cut.shots) || !cut.shots.length) return done({ ...card, why: "PO has not written a cut list (cut-list.json) for this run" });
  if (!bin) return done({ ...card, why: "ffmpeg is not installed on Cerebro (run: .mizan-venv/bin/pip install imageio-ffmpeg); nothing was assembled" });
  const missing = cut.shots.filter((s) => !s.file || !existsSync(path.join(runDir, s.file)));
  if (missing.length) return done({ ...card, why: `shot file missing: ${missing.map((s) => s.shot_id).join(", ")}; no stretched clip is used to cover a gap` });
  const music = ["mp3", "wav", "m4a"].map((e) => path.join(runDir, "music." + e)).find(existsSync) || null;
  card.silent = !music; card.music = music ? path.basename(music) : null;
  mkdirSync(path.join(runDir, "film"), { recursive: true });
  for (const f of FORMATS) {
    const out = path.join(runDir, "film", `film-${f.id}-generated.mp4`);
    const args = ["-y", "-loglevel", "error"], parts = [];
    cut.shots.forEach((s, i) => { const isImg = /\.(png|jpe?g|webp)$/i.test(s.file), dur = Math.max(0.1, Number(s.out) - Number(s.in || 0));
      if (isImg) args.push("-loop", "1", "-t", String(dur), "-i", path.join(runDir, s.file)); else args.push("-ss", String(s.in || 0), "-t", String(dur), "-i", path.join(runDir, s.file));
      parts.push(`[${i}:v]scale=${f.w}:${f.h}:force_original_aspect_ratio=increase,crop=${f.w}:${f.h},setsar=1,fps=24[v${i}]`); });
    if (music) args.push("-i", music);
    const fc = parts.join(";") + ";" + cut.shots.map((_, i) => `[v${i}]`).join("") + `concat=n=${cut.shots.length}:v=1:a=0[v]`;
    args.push("-filter_complex", fc, "-map", "[v]"); if (music) args.push("-map", `${cut.shots.length}:a`, "-shortest", "-c:a", "aac"); else args.push("-an");
    args.push("-c:v", "libx264", "-pix_fmt", "yuv420p", out);
    const r = spawnSync(bin, args, { encoding: "utf8" });
    card.formats.push({ id: f.id, size: `${f.w}x${f.h}`, file: path.relative(runDir, out), ok: r.status === 0, error: r.status === 0 ? null : String(r.stderr).slice(0, 200) });
  }
  card.status = card.formats.every((x) => x.ok) ? (card.silent ? "DONE (silent: no music track from Samna)" : "DONE") : "FAIL";
  return done(card);
}
// Batch H: what each department generated, grouped under its own name, for the room (WD looks, PD sets, CA faces; all labelled generated)
export const DEPTS = { WD: "Wardrobe", PD: "Production Design", CA: "Casting" };
export function deptImages({ chainId, runDir }) {
  const plan = rd(path.join(runDir, "render-plan.json")), cost = rd(path.join(runDir, "cost-log.json")) || [];
  const by = {}; for (const s of (plan && plan.shots) || []) { const d = String(s.dept || "").toUpperCase(); if (!DEPTS[d]) continue;
    const e = cost.find((c) => c.shot_id === s.shot_id && c.status === "completed");
    (by[d] ||= { dept: d, name: DEPTS[d], label: "generated", images: [] }).images.push({ shot_id: s.shot_id, file: e ? e.file : null, status: e ? "delivered" : "not generated yet" }); }
  const out = { chain_id: chainId, at: new Date().toISOString(), departments: Object.values(by) };
  try { writeFileSync(path.join(runDir, "dept-images.json"), JSON.stringify(out, null, 2)); } catch {}
  return out;
}
