// audit-policy.mjs: when Grandy audits.
// 30 Nov 2026 (39, in the Hamza text chat): "avoid grandy audit on everything, banna deliver direct to you,
// grandy audits project management only for businesses" and "anyone task passes without approval, I review final".
// One place decides it, so give_task, dispatch_with_contract, Karsa's dispatch tool and Karsa's planned chains all agree.
// Edit audit-policy.json to change the lists; no code change needed. A missing or broken file falls back to the defaults below.
import { readFileSync } from "node:fs";

const DEFAULTS = {
  mode: "never",                            // main stage: "never" (39, 30 Nov 2026) | "business-only" | "always" (the old rule)
  partnerMode: "business-only",             // the partners stage keeps the business-only audit
  // project management and business lanes: client register, CFO, investment, producer and budget, legal, economics, treatment producer
  businessAgents: ["AM", "HS", "BI", "PR", "LG", "DW", "DP"],
  // words that make a job project management for a business when a project is attached
  businessWords: "client|proposal|contract|invoice|budget|quote|pricing|term sheet|timeline|schedule|project plan|statement of work|scope of work|milestone|payment|cost study|spend gate",
};

export function auditPolicy(file = "audit-policy.json") {
  let p; try { p = { ...DEFAULTS, ...JSON.parse(readFileSync(file, "utf8")) }; } catch { p = { ...DEFAULTS }; }
  if (process.env.HAMZA_AUDIT_MODE) p.mode = process.env.HAMZA_AUDIT_MODE;   // tests of the older chain shape set "always"
  return p;
}

// agents: the worker codes of the chain (GD itself is ignored). Returns { audit: boolean, why: string }.
export function auditFor({ agents = [], project = null, task = "", partner = false } = {}, policy = auditPolicy()) {
  // 30 Nov 2026 (39, second ruling): the main stage is his alone, so no Grandy audit there at all. The business-only rule is kept for the partners stage.
  if (partner) policy = { ...policy, mode: policy.partnerMode || "business-only" };
  if (policy.mode === "always") return { audit: true, why: "policy: always" };
  if (policy.mode === "never") return { audit: false, why: "no audit on the main stage" };
  const workers = agents.filter((c) => c !== "GD");
  const biz = workers.filter((c) => (policy.businessAgents || []).includes(c));
  if (biz.length) return { audit: true, why: `business lane in the chain: ${biz.join(", ")}` };
  let words = null; try { words = new RegExp(`\\b(${policy.businessWords})\\b`, "i"); } catch {}
  if (project && words && words.test(String(task || ""))) return { audit: true, why: `project management on ${project}` };
  return { audit: false, why: "technical, creative or internal work goes straight to Hamza and 39" };
}

// Drops the trailing audit step (and its assignment line) from a chain when the policy says no audit.
export function applyAudit({ agents, assign = null, project = null, task = "", partner = false }, policy = auditPolicy()) {
  const d = auditFor({ agents, project, task, partner }, policy);
  if (d.audit || agents[agents.length - 1] !== "GD" || agents.length < 2) return { agents, assign, audit: d.audit && agents.includes("GD"), why: d.why };
  return { agents: agents.slice(0, -1), assign: assign ? assign.slice(0, agents.length - 1) : assign, audit: false, why: d.why };
}
