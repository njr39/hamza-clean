// KARSA DIRECT DISPATCH (21 Nov 2026, Contract Section 4, Rev 1).
// Karsa used to plan in text and wait for someone to forward the jobs. This gives him a real tool: one call starts the named agents
// as one chain (in the order he lists them) with Grandy appended to audit. Nothing here can approve, send or publish: the chain
// still stops at Grandy's audit and then waits for Tarek, exactly like any other chain.
export const DISPATCH_TOOL = "dispatch_agents";
export const NEVER_DISPATCHED = new Set(["KR", "DR", "GD", "HM"]);   // Karsa does not dispatch himself, Driver is not a worker, Grandy is appended automatically
export const MAX_JOBS = 5;                                     // runChain allows 6 agents; the sixth is Grandy
import { applyAudit } from "./audit-policy.mjs";   // 30 Nov 2026 (39): Grandy audits project management for businesses only
import { resolveAgentKey } from "./mizan/core.mjs";   // extra spellings only: @Mizan / @Solver / MZ
export const FIXED_LOCKED = [
  "The core agent definitions and their roles (19 agents; 20 when the MIZAN candidate is enabled).",
  "The approval rule: no agent approves its own work or makes anything live without Tarek.",
];
const clip = (s, n) => { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

// Pure: turns Karsa's job list into a validated chain request. Returns { error } or { agents, assign, jobs, skipped }.
export function planDispatch(roster, input) {
  const raw = Array.isArray(input && input.jobs) ? input.jobs : [];
  if (!raw.length) return { error: "No jobs given. Pass jobs: [{agent, task}] with at least one job." };
  const jobs = [], skipped = [], seen = new Set();
  for (const j of raw) {
    const key = String((j && j.agent) || "").trim().toLowerCase().replace(/^@/, "");
    const alias = resolveAgentKey(key);   // additive: only MZ has aliases; every established name and code resolves exactly as before
    const a = roster.agents.find((x) => x.code.toLowerCase() === key || x.name.toLowerCase() === key || (alias && x.code === alias));
    if (!a) { skipped.push({ agent: j && j.agent, why: "no such agent on the roster" }); continue; }
    if (NEVER_DISPATCHED.has(a.code)) { skipped.push({ agent: a.code, why: a.code === "GD" ? "Grandy audits automatically at the end" : "not a dispatch target" }); continue; }
    if (seen.has(a.code)) { skipped.push({ agent: a.code, why: "already in this dispatch" }); continue; }
    const task = String((j && j.task) || "").trim();
    if (!task) { skipped.push({ agent: a.code, why: "empty task" }); continue; }
    seen.add(a.code);
    const done = [].concat((j && j.done_criteria) || []).map((x) => String(x).trim()).filter(Boolean);
    const locked = [].concat((j && j.locked_elements) || []).map((x) => String(x).trim()).filter(Boolean);
    jobs.push({ code: a.code, name: a.name, task, done, locked });
  }
  if (!jobs.length) return { error: "No valid jobs. " + skipped.map((s) => `${s.agent}: ${s.why}`).join("; "), skipped };
  if (jobs.length > MAX_JOBS) { for (const j of jobs.splice(MAX_JOBS)) skipped.push({ agent: j.code, why: `a chain holds at most ${MAX_JOBS} workers; dispatch these in a second call` }); }
  const assign = jobs.map((j) => {
    const locked = [...FIXED_LOCKED, ...j.locked], done = j.done.length ? j.done : ["Your part is delivered as real files, with the build record (what was built, tested, not tested, how to run it)."];
    return `${j.task}\n\nCONTRACT SECTION 4 (for Grandy's audit):\nRevision: Rev 1\nLocked elements (do not change):\n${locked.map((x) => `- ${x}`).join("\n")}\nDone criteria (exact, checkable):\n${done.map((x) => `- ${x}`).join("\n")}`;
  });
  assign.push("Audit this chain's work against the written done criteria and the locked elements. Pass it or send it back with a written note naming exactly what is missing.");
  return { agents: [...jobs.map((j) => j.code), "GD"], assign, jobs, skipped };
}

// state: one object per Karsa run ({ started: null | {...}, task, project, briefId }) so a second call in the same run cannot start a second chain.
// runChain / send / log are injected by brain.mjs. The chain runs in the background; the tool answers at once.
export function makeDispatcher({ roster, runChain, send, log = () => {} }) {
  return function dispatch(input, state, callerCode) {
    if (callerCode !== "KR") return { error: "Only Karsa dispatches. Nothing was started." };
    if (state && state.started) return { error: `Already dispatched in this run (${state.started.agents.join(", ")}). Nothing new was started.`, already: state.started };
    const plan = planDispatch(roster, input);
    if (plan.error) return { error: plan.error, skipped: plan.skipped || [] };
    const task = String((state && state.task) || input.brief || plan.jobs.map((j) => j.task).join("\n")).trim();
    const project = (state && state.project) || input.project || null;
    { const ch = applyAudit({ agents: plan.agents, assign: plan.assign, project, task }); plan.agents = ch.agents; plan.assign = ch.assign; plan.audit = ch.audit; }
    const rec = { at: new Date().toISOString(), agents: plan.agents, project, briefId: (state && state.briefId) || null };
    if (state) state.started = rec;
    send({ type: "karsa_dispatch", briefId: rec.briefId, agents: plan.agents, jobs: plan.jobs.map((j) => ({ code: j.code, name: j.name, task: clip(j.task, 200) })), project });
    log(`Karsa dispatched ${plan.jobs.map((j) => `${j.name} (${j.code})`).join(", ")} directly${plan.audit ? ", with Grandy auditing at the end (business project management)" : ", with no audit step: the result goes straight to Hamza and Tarek"}.`);
    send({ type: "brief_plan", briefId: rec.briefId, agents: plan.agents, assign: plan.assign });
    Promise.resolve().then(() => runChain({ agents: plan.agents, task, assign: plan.assign, project })).catch((e) => send({ type: "error", message: "Dispatch chain failed: " + String((e && e.message) || e) }));
    return { started: plan.agents, skipped: plan.skipped, say: `Started ${plan.jobs.map((j) => j.name).join(", ")} in that order; ${plan.audit ? "Grandy audits at the end and the result waits for Tarek" : "no audit step, the result goes straight to Tarek for his final review"}.` };
  };
}
