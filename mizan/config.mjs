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

export function normalizeMode(mode, fallback = "shadow") {
  const m = String(mode || "").trim().toLowerCase();
  return MIZAN_MODES.includes(m) ? m : fallback;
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
          if (canon) out[canon] = normalizeMode(v, out[canon]);
        }
      } catch {}
    } else {
      for (const pair of trimmed.split(",")) {
        const [k, v] = pair.split("=").map((s) => (s || "").trim());
        const canon = normalizeEnvironment(k);
        if (canon && v) out[canon] = normalizeMode(v, out[canon]);
      }
    }
  }

  // Per-environment env vars take highest precedence
  if (env.MIZAN_ENV_PMO != null && env.MIZAN_ENV_PMO !== "") out.PMO = normalizeMode(env.MIZAN_ENV_PMO, out.PMO);
  if (env.MIZAN_ENV_UNMADE != null && env.MIZAN_ENV_UNMADE !== "") out.UNMADE = normalizeMode(env.MIZAN_ENV_UNMADE, out.UNMADE);
  if (env.MIZAN_ENV_EL_BATRON != null && env.MIZAN_ENV_EL_BATRON !== "") out["El Batron"] = normalizeMode(env.MIZAN_ENV_EL_BATRON, out["El Batron"]);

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
