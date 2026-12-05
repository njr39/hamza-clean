// 2 Dec 2026 (39, Batch F): the automatic CREDIT check for UNMADE. 4 Dec 2026 (pipeline v2): it runs when 09 The Plan is done, after which the plan is locked only if 39 approved the script (08). It is not an approval and not a spend gate. Credits only, no money wording.
// cap = 10% of the current credits on each account, per run. Fits -> passes by itself and logs one line. Goes to 39 only when:
// over the cap (with the cheapest plan that fits), a balance or price is missing, or a shot failed twice.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
export const CAP_SHARE = 0.10, RETRIES = 1;   // one retry per shot is an assumption owned by 39
export const ACCOUNT_OF = (model) => /lovart/i.test(model || "") ? "lovart" : "higgsfield";
// plan: [{shot_id, account?, model, credits (number|null), dept?, priority?}]; balances: {higgsfield, lovart} (numbers|null)
export function creditGate({ plan, balances, failed = [] }) {
  const why = [], per = {};
  const shots = (plan || []).map((s) => ({ ...s, account: s.account || ACCOUNT_OF(s.model) }));
  if (!shots.length) why.push("the plan has no shots");
  for (const s of shots) { per[s.account] ||= { before: balances?.[s.account], planned: 0, shots: [] }; per[s.account].shots.push(s); }
  for (const [acc, a] of Object.entries(per)) {
    if (!Number.isFinite(Number(a.before)) || a.before == null) why.push(`the ${acc} balance can't be read`);
    for (const s of a.shots) { if (s.credits == null || !Number.isFinite(Number(s.credits))) why.push(`no price for shot ${s.shot_id} (${s.model || "no model"})`); else a.planned += Number(s.credits) * (1 + RETRIES); }
    a.cap = Number.isFinite(Number(a.before)) ? Math.round(Number(a.before) * CAP_SHARE * 1e6) / 1e6 : null;
    a.planned = Math.round(a.planned * 1e6) / 1e6;
    a.after = a.cap == null ? null : Math.round((Number(a.before) - a.planned) * 1e6) / 1e6;
    a.over = a.cap != null && a.planned > a.cap;
  }
  const twice = (failed || []).filter((f) => Number(f.fails) >= 2).map((f) => f.shot_id);
  if (twice.length) why.push(`shot${twice.length > 1 ? "s" : ""} ${twice.join(", ")} failed twice`);
  let cheapest = null;
  const overs = Object.entries(per).filter(([, a]) => a.over);
  if (overs.length) {
    cheapest = { keep: [], drop: [] };
    for (const [acc, a] of overs) {   // fewest credits first: keep cheapest shots, then required (lower priority number), until the cap
      const ranked = [...a.shots].filter((s) => Number.isFinite(Number(s.credits))).sort((x, y) => (Number(x.priority ?? 9) - Number(y.priority ?? 9)) || (x.credits - y.credits));
      let sum = 0; for (const s of ranked) { const c = s.credits * (1 + RETRIES); if (sum + c <= a.cap) { sum += c; cheapest.keep.push(s.shot_id); } else cheapest.drop.push(s.shot_id); }
    }
    why.push(`the plan is over the cap on ${overs.map(([k, a]) => `${k} (${a.planned} planned, cap ${a.cap})`).join(", ")}`);
  }
  const pass = why.length === 0;
  const accounts = Object.entries(per).map(([k, a]) => ({ account: k, before: a.before ?? null, planned: a.planned, after: a.after, cap: a.cap }));
  const line = pass ? "Credit check: " + accounts.map((a) => `${a.account} credits before ${a.before}, planned ${a.planned}, after ${a.after}`).join(" | ") + " (cap 10%, one retry per shot is an assumption)" : null;
  return { pass, why, accounts, cheapest, line };
}
const rd = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
export function readBalances(receipts) { const b = rd(path.join(receipts, "CREDIT-BALANCES.json")) || {}; return { higgsfield: b.higgsfield ?? null, lovart: b.lovart ?? null, source: b.source || null }; }
// reads the render plan (shots may carry estimated_credits, or the per-account unit price file receipts/CREDIT-PRICES.json) and runs the gate
export function runCreditGate({ chainId, planFile, receipts, failed = [] }) {
  const plan = rd(planFile), prices = rd(path.join(receipts, "CREDIT-PRICES.json")) || {};
  const shots = (plan && Array.isArray(plan.shots) ? plan.shots : []).map((s) => ({ shot_id: String(s.shot_id ?? s.id ?? ""), model: s.model || "", dept: s.dept || null, priority: s.priority,
    credits: s.estimated_credits != null ? Number(s.estimated_credits) : (prices[s.model] != null ? Number(prices[s.model]) : null) })).filter((s) => s.shot_id);
  const g = creditGate({ plan: shots, balances: readBalances(receipts), failed });
  try { mkdirSync(receipts, { recursive: true }); writeFileSync(path.join(receipts, `CREDITGATE-${chainId}.json`), JSON.stringify({ chain_id: chainId, at: new Date().toISOString(), ...g }, null, 2)); } catch {}
  return g;
}
