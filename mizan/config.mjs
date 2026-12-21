// Mizan per-environment switch config & verdict formatter (21 Dec 2026).
// Environments: PMO, UNMADE, El Batron.
// Modes: "off" | "shadow" | "enforce".
// Default preset: all three environments in "shadow" (advisory solver active, non-blocking)
// so Tarek can confirm shadow vs enforce per environment on read-back before live rollout.
//
// Verdict rule: ALWAYS write "Mizan: FEASIBLE (<receipt_id>)" (NEVER "Mizan approved").

export const MIZAN_ENVIRONMENTS = Object.freeze(["PMO", "UNMADE", "El Batron"]);
export const MIZAN_MODES = Object.freeze(["off", "shadow", "enforce"]);

export const DEFAULT_MIZAN_ENV_MODES = Object.freeze({
  PMO: "shadow",
  UNMADE: "shadow",
  "El Batron": "shadow",
});

const ENV_KEY_MAP = {
  pmo: "PMO",
  hq: "PMO",
  unmade: "UNMADE",
  "el batron": "El Batron",
  elbatron: "El Batron",
  "el-batron": "El Batron",
  el_batron: "El Batron",
};

export function normalizeEnvironment(name) {
  const k = String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
  return ENV_KEY_MAP[k] || null;
}

// Invalid mode values are never applied silently: the fallback (last valid / default) is kept,
// a clear warning is logged, and the problem is recorded in INVALID_MIZAN_MODES for read-back (/api/mizan/config).
export const INVALID_MIZAN_MODES = [];
export function normalizeMode(mode, fallback = "shadow", { source = "mode", warn = (m) => console.warn(m) } = {}) {
  const m = String(mode || "").trim().toLowerCase();
  if (MIZAN_MODES.includes(m)) return m;
  if (String(mode ?? "").trim() !== "") {
    const rec = { source, value: String(mode).trim().slice(0, 60), kept: fallback, at: new Date().toISOString() };
    INVALID_MIZAN_MODES.push(rec);
    if (INVALID_MIZAN_MODES.length > 50) INVALID_MIZAN_MODES.shift();
    try { warn(`[mizan-config] invalid Mizan mode "${rec.value}" in ${source}; allowed: off | shadow | enforce. Keeping "${fallback}".`); } catch {}
  }
  return fallback;
}

export function loadMizanEnvConfig(env = process.env) {
  const out = { ...DEFAULT_MIZAN_ENV_MODES };

  // Optional bulk override: MIZAN_ENV_MODES="PMO=enforce,UNMADE=shadow,El Batron=shadow" or JSON
  const bulk = env.MIZAN_ENV_MODES;
  if (bulk && String(bulk).trim()) {
    const trimmed = String(bulk).trim();
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        for (const [k, v] of Object.entries(parsed || {})) {
          const canon = normalizeEnvironment(k);
          if (canon) out[canon] = normalizeMode(v, out[canon], { source: `MIZAN_ENV_MODES[${canon}]` });
        }
      } catch { try { console.warn("[mizan-config] MIZAN_ENV_MODES is not valid JSON; ignored."); } catch {} }
    } else {
      for (const pair of trimmed.split(",")) {
        const [k, v] = pair.split("=").map((s) => (s || "").trim());
        const canon = normalizeEnvironment(k);
        if (canon && v) out[canon] = normalizeMode(v, out[canon], { source: `MIZAN_ENV_MODES (${canon})` });
      }
    }
  }

  // Per-environment env vars take highest precedence
  if (env.MIZAN_ENV_PMO != null && env.MIZAN_ENV_PMO !== "") out.PMO = normalizeMode(env.MIZAN_ENV_PMO, out.PMO, { source: "MIZAN_ENV_PMO" });
  if (env.MIZAN_ENV_UNMADE != null && env.MIZAN_ENV_UNMADE !== "") out.UNMADE = normalizeMode(env.MIZAN_ENV_UNMADE, out.UNMADE, { source: "MIZAN_ENV_UNMADE" });
  if (env.MIZAN_ENV_EL_BATRON != null && env.MIZAN_ENV_EL_BATRON !== "") out["El Batron"] = normalizeMode(env.MIZAN_ENV_EL_BATRON, out["El Batron"], { source: "MIZAN_ENV_EL_BATRON" });

  return out;
}

// Formats a Mizan solver verdict strictly per contract:
//   "Mizan: FEASIBLE (<receipt_id>)" — NEVER "Mizan approved".
export function formatMizanVerdict(status, receiptId) {
  const s = String(status || "UNKNOWN").trim().toUpperCase();
  const id = String(receiptId || "no-receipt").trim();
  return `Mizan: ${s} (${id})`;
}

// Evaluates how Mizan acts for a given environment & solver result under the active switch table.
export function evaluateMizanGate(environment, solverResult, env = process.env) {
  const canon = normalizeEnvironment(environment);
  if (!canon) return { ok: false, error: `Unknown environment: ${environment}` };
  const modes = loadMizanEnvConfig(env);
  const mode = modes[canon];
  if (mode === "off") {
    return { ok: true, environment: canon, mode, active: false, blocked: false, verdict: null };
  }
  const status = String(solverResult?.status || "UNKNOWN").trim().toUpperCase();
  const receiptId = solverResult?.receipt_id || solverResult?.receiptId || "untracked";
  const verdict = formatMizanVerdict(status, receiptId);
  const isFeasible = status === "FEASIBLE";
  const blocked = mode === "enforce" && !isFeasible;
  return {
    ok: !blocked,
    environment: canon,
    mode,
    active: true,
    feasible: isFeasible,
    blocked,
    receipt_id: receiptId,
    verdict,
  };
}

// ---------- run-path gate (21 Dec 2026, Mizan B2 fix): applied by brain.mjs after every Mizan (MZ) run ----------
// Maps a run to one of the three switch environments: UNMADE, El Batron, otherwise PMO (the main HQ stage).
export function environmentForRun({ env = null, project = null, task = "" } = {}) {
  const direct = normalizeEnvironment(env) || normalizeEnvironment(project);
  if (direct) return direct;
  const blob = `${env || ""} ${project || ""} ${String(task || "").slice(0, 4000)}`;
  if (/\bunmade\b/i.test(blob)) return "UNMADE";
  if (/\bel[\s_-]*batron\b/i.test(blob)) return "El Batron";
  return "PMO";
}

// Picks the solver verdict of one MZ run from the receipts its tools produced.
// No solver receipt -> UNKNOWN (never treated as feasible). Any non-feasible decisive receipt wins over a feasible one.
export function pickRunVerdict(receipts) {
  const list = (Array.isArray(receipts) ? receipts : []).filter((r) => r && r.receipt_id);
  const decisive = list.filter((r) => r.status && String(r.status).toUpperCase() !== "VALID");
  if (!decisive.length) return { status: "UNKNOWN", receipt_id: list.length ? list[list.length - 1].receipt_id : "no-solver-receipt" };
  const bad = decisive.find((r) => !["FEASIBLE", "OPTIMAL"].includes(String(r.status).toUpperCase()));
  const pick = bad || decisive[decisive.length - 1];
  return { status: String(pick.status).toUpperCase(), receipt_id: pick.receipt_id };
}

// Applies the per-environment switch to one finished MZ run.
//   off     -> skipped, output unchanged
//   shadow  -> verdict line "Mizan: <STATUS> (<id>)" prepended + logged; never blocks
//   enforce -> same, and blocks (structured hold) when the verdict is not FEASIBLE/OPTIMAL
// FEASIBLE and OPTIMAL (CP-SAT proved an optimal feasible plan) both count as feasible.
export function applyMizanRunGate({ environment, receipts, text = "", env = process.env, enabled = true, log = (m) => console.log(m) } = {}) {
  const canon = normalizeEnvironment(environment) || environmentForRun({ env: environment });
  if (!enabled) return { skipped: true, blocked: false, environment: canon, mode: "off", verdict: null, text, reason: "MIZAN disabled" };
  const mode = loadMizanEnvConfig(env)[canon];
  if (mode === "off") {
    try { log(`[mizan-gate] ${canon}: off, gate skipped`); } catch {}
    return { skipped: true, blocked: false, environment: canon, mode, verdict: null, text };
  }
  const picked = pickRunVerdict(receipts);
  const feasible = picked.status === "FEASIBLE" || picked.status === "OPTIMAL";
  const verdict = formatMizanVerdict(picked.status, picked.receipt_id);
  const blocked = mode === "enforce" && !feasible;
  const warning = !feasible;
  try { log(`[mizan-gate] ${canon} (${mode}): ${verdict}${blocked ? " -> BLOCKED (enforce)" : warning ? " -> warning only (not blocking)" : ""}`); } catch {}
  let out = `${verdict}${warning && !blocked ? ` [shadow warning: not feasible, not blocking]` : ""}\n\n${text}`;
  let hold = null;
  if (blocked) {
    hold = { type: "mizan_hold", environment: canon, mode, status: picked.status, receipt_id: picked.receipt_id, verdict,
      message: `${verdict}. Execution stopped: Mizan is in enforce mode for ${canon} and the solver verdict is not feasible.` };
    out = `HOLD: ${verdict}\n${hold.message}\n\n${text}`;
  }
  return { skipped: false, blocked, environment: canon, mode, feasible, warning, status: picked.status, receipt_id: picked.receipt_id, verdict, hold, text: out };
}
