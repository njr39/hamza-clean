// Hamza AI engine & public brain URL resolver (21 Dec 2026).
// Contract v2 model lock: Google Gemini is the default and primary engine.
// Legacy engines ("claude", "grok") require explicit opt-in via HAMZA_ALLOW_LEGACY_ENGINE=1.

export const DEFAULT_AI_ENGINE = "gemini";
export const DEFAULT_BRAIN_URL = "https://hamza.nojara.com";

export function resolveBrainUrl(env = process.env) {
  const raw = env.HAMZA_BRAIN_URL || env.BRAIN_URL || DEFAULT_BRAIN_URL;
  return String(raw).trim().replace(/\/+$/, "");
}

export function resolveAiEngine(env = process.env) {
  const raw = String(env.HAMZA_AI || env.CEREBRO_AI || DEFAULT_AI_ENGINE).trim().toLowerCase();
  if (!raw || raw === "gemini") return "gemini";
  if (raw === "claude" || raw === "grok") {
    if (env.HAMZA_ALLOW_LEGACY_ENGINE === "1") return raw;
    throw new Error(
      `AI engine "${raw}" is locked off under the Gemini-only contract. ` +
      `Use Google Gemini (default) or set HAMZA_ALLOW_LEGACY_ENGINE=1 to opt in explicitly.`
    );
  }
  throw new Error(`Unknown AI engine "${raw}". Supported: gemini (default), or claude/grok with HAMZA_ALLOW_LEGACY_ENGINE=1.`);
}
