import path from "node:path";
import { mkdirSync, existsSync, realpathSync } from "node:fs";

export const WORK_ROOT = path.resolve(process.env.CEREBRO_WORK || "workspace");
mkdirSync(WORK_ROOT, { recursive: true });

const WRITE_EXT = new Set([".html", ".css", ".js", ".mjs", ".json", ".txt", ".md", ".svg"]);
const inside = (p, root) => p === root || p.startsWith(root + path.sep);
// v1.25 shared Drive library: folders every agent may READ (never write). Set by the brain at startup.
let READ_ROOTS = [];
export function setReadRoots(list) { READ_ROOTS = (list || []).filter(Boolean); }
const inRead = (p, roots) => roots.some((r) => inside(p, r));

// Decides whether a tool call is allowed. Pure function so it can be tested.
// v1.26 Banna and Wasla only: the stage source and the agents' workflows are writable for them (writeRoots). The brain snapshots
// those files before they work, runs the build and the UI guardian gates after, and puts everything back if a gate fails.
export function checkTool(toolName, input = {}, root = WORK_ROOT, readRoots = READ_ROOTS, writeRoots = []) {
  const inWrite = (p) => writeRoots.some((r) => inside(p, r));
  // v1.1 Bash (21 Nov 2026, Tarek, full unrestricted access for Banna/Wasla): any agent whose roster.json
  // "tools" list includes "Bash" gets it allowed unconditionally here -- no allowlist, no file_path logic,
  // since a Bash call has no file_path. This is the only gate; brain.mjs's canUseTool falls through to checkTool
  // for every tool it doesn't special-case itself, so returning ok here is what actually lets the command run.
  if (toolName === "Bash") return { ok: true };
  const allowedTools = ["Read", "Write", "Edit", "Glob", "Grep"];
  if (!allowedTools.includes(toolName)) return { ok: false, reason: `${toolName} is not allowed. Agents can only read and write files in the workspace folder.` };
  if (toolName === "Glob" || toolName === "Grep") {
    const pat = String(input.pattern ?? "");
    if (pat.includes("..")) return { ok: false, reason: "Pattern must stay inside the workspace folder" };
    if (path.isAbsolute(pat) && !inRead(path.resolve(pat.split(/[*?[{]/)[0] || "/"), readRoots) && !inside(path.resolve(pat.split(/[*?[{]/)[0] || "/"), root) && !inWrite(path.resolve(pat.split(/[*?[{]/)[0] || "/")))
      return { ok: false, reason: "Pattern must stay inside the workspace folder or the shared Drive library" };
    if (input.path) {
      const p = path.resolve(root, String(input.path));
      if (!inside(p, root) && !inRead(p, readRoots) && !inWrite(p)) return { ok: false, reason: "Path is outside the workspace folder and the shared Drive library" };
    }
    return { ok: true };
  }
  const fp = input.file_path;
  if (!fp || typeof fp !== "string") return { ok: false, reason: "Missing file path" };
  const p = path.resolve(root, fp);
  if (inRead(p, readRoots)) {
    if (toolName === "Read") { try { if (existsSync(p) && !inRead(realpathSync(p), readRoots.map((r) => { try { return realpathSync(r); } catch { return r; } }))) return { ok: false, reason: "That link leads outside the shared Drive library" }; } catch {}
      return { ok: true, path: p, library: true }; }
    return { ok: false, reason: "The shared Drive library is read only. Copy the file into the workspace and change the copy." };
  }
  if (inWrite(p)) {
    if (toolName !== "Read" && !WRITE_EXT.has(path.extname(p).toLowerCase())) return { ok: false, reason: `Cannot write ${path.extname(p) || "this file type"} in the stage source` };
    return { ok: true, path: p, build: true };
  }
  if (!inside(p, root)) return { ok: false, reason: "Path is outside the workspace folder" };
  if (toolName !== "Read" && !WRITE_EXT.has(path.extname(p).toLowerCase()))
    return { ok: false, reason: `Cannot write ${path.extname(p) || "this file type"}. Allowed: ${[...WRITE_EXT].join(" ")}` };
  return { ok: true, path: p };
}
