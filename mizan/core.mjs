// MIZAN core: feature flags, canonical JSON + SHA-256 hashing, agent aliases and the access policy. No I/O, no solver here.
import { createHash } from "node:crypto";

export const CANON_VERSION = "mizan-canon-1";   // sorted keys, no whitespace, UTF-8, integers as written; hashing is NOT signing
export const MODEL_VERSION = "mizan-model-0.1";

// Feature flags: every one defaults to OFF (read at call time so a test or an owner restart can flip them).
// On a machine they can also be switched on with a file named .hamza-mizan (one word per line: enabled, solver, stage), like .hamza-no-gate.
// An explicit environment variable always wins; the file is read only for the real process environment.
import { existsSync, readFileSync } from "node:fs";
const fileWords = (env) => { if (env !== process.env) return new Set(); try { const f = env.HAMZA_MIZAN_FILE || ".hamza-mizan"; return existsSync(f) ? new Set(readFileSync(f, "utf8").toLowerCase().split(/[\s,]+/).filter(Boolean)) : new Set(); } catch { return new Set(); } };
export const flags = (env = process.env) => {
  const w = fileWords(env), on = (v, word) => env[v] === "1" || (env[v] == null && w.has(word));
  const enabled = on("MIZAN_ENABLED", "enabled");
  return { enabled, solver: enabled && on("MIZAN_SOLVER_ENABLED", "solver"), stageVisible: enabled && on("MIZAN_STAGE_VISIBLE", "stage") };
};

export function canonicalize(v) {
  if (v === null || typeof v !== "object") {
    if (typeof v === "number" && !Number.isFinite(v)) throw new Error("non-finite number cannot be canonicalised");
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) return "[" + v.map(canonicalize).join(",") + "]";
  return "{" + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + canonicalize(v[k])).join(",") + "}";
}
export const sha256 = (s) => createHash("sha256").update(s).digest("hex");
export const hashOf = (obj) => sha256(canonicalize(obj));

// Additive alias resolution. Established names/codes are untouched; these are extra spellings only.
export const MZ_ALIASES = ["mizan", "solver", "mz", "ميزان"];
export function resolveAgentKey(q) {
  const s = String(q || "").trim().replace(/^@/, "").toLowerCase();
  return MZ_ALIASES.includes(s) ? "MZ" : null;
}

// Access policy. MIZAN runs only for the owner on a real owner path: never with the flag off, never in no-gate mode,
// never for a partner/guest scope, never through /api/public/*.
export function mizanAccess({ enabled, noGate = false, scope = "owner", url = "" } = {}) {
  if (!enabled) return { ok: false, status: 404, why: "MIZAN is not enabled" };
  if (noGate) return { ok: false, status: 403, why: "MIZAN is denied while the access gate is off" };
  if (String(url).startsWith("/api/public/")) return { ok: false, status: 403, why: "MIZAN is not available on public routes" };
  if (scope !== "owner") return { ok: false, status: 403, why: "MIZAN is owner-only" };
  return { ok: true };
}

// Secret scrubber for anything MIZAN logs or returns from the worker.
export function scrub(s) {
  return String(s == null ? "" : s)
    .replace(/(sk-[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9]{8,}|xox[bap]-[A-Za-z0-9-]{8,}|Bearer\s+[A-Za-z0-9._-]{12,})/g, "[redacted]")
    .replace(/((?:api[_-]?key|token|secret|password|access[_-]?code)["'\s:=]+)[^\s"',}]{4,}/gi, "$1[redacted]")
    .slice(0, 4000);
}
