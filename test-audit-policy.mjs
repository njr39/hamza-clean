// 30 Nov 2026 (39): Grandy audits project management for businesses only. Run: node test-audit-policy.mjs
import { auditFor, applyAudit } from "./audit-policy.mjs";
import { makeDispatcher } from "./dispatch.mjs";
import { readFileSync } from "node:fs";
let pass = 0, fail = 0; const check = (n, ok) => { ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + n); };
const P = { mode: "business-only", businessAgents: ["AM", "HS", "BI", "PR", "LG", "DW", "DP"], businessWords: "client|proposal|contract|invoice|budget|quote|pricing|timeline" };
check("Banna alone: no audit", !auditFor({ agents: ["BN", "GD"], task: "fix the vendor files" }, P).audit);
check("Wasla on an internal project: no audit", !auditFor({ agents: ["WS", "GD"], project: "HAMZA", task: "chat rooms next to the avatar" }, P).audit);
check("PP lab drop: no audit", !auditFor({ agents: ["PP", "GD"], task: "energy tethers" }, P).audit);
check("creative chain on a client project, no project-management words: no audit", !auditFor({ agents: ["FK", "KT", "GD"], project: "Madinet Masr", task: "three concept routes" }, P).audit);
check("Producer in the chain: audit", auditFor({ agents: ["PR", "GD"], project: "Shark Tank", task: "cost study" }, P).audit);
check("Hesab in the chain: audit", auditFor({ agents: ["HS", "GD"], task: "pricing" }, P).audit);
check("client proposal and timeline on a project: audit", auditFor({ agents: ["FK", "KT", "GD"], project: "Madinet Masr", task: "write the client proposal and timeline" }, P).audit);
check("project-management words with no project: no audit", !auditFor({ agents: ["BN", "GD"], task: "timeline of the build" }, P).audit);
{ const c = applyAudit({ agents: ["BL", "BN", "GD"], assign: ["a", "b", "audit"], task: "list and push" }, P); check("the audit step and its assignment are dropped together", c.agents.join() === "BL,BN" && c.assign.join() === "a,b" && c.audit === false); }
{ const c = applyAudit({ agents: ["PR", "GD"], assign: ["a", "audit"], project: "Shark Tank", task: "budget" }, P); check("a business chain keeps Grandy last", c.agents.join() === "PR,GD" && c.assign.length === 2 && c.audit === true); }
check("mode always keeps the old rule", auditFor({ agents: ["BN", "GD"] }, { ...P, mode: "always" }).audit);
check("mode never drops every audit", !auditFor({ agents: ["PR", "GD"] }, { ...P, mode: "never" }).audit);
{ const roster = JSON.parse(readFileSync("roster.json", "utf8")), runs = [];
  const mk = () => makeDispatcher({ roster, runChain: (a) => { runs.push(a.agents.join(">")); }, send: () => {}, log: () => {} });
  const a = mk()({ jobs: [{ agent: "Banna", task: "build" }, { agent: "Wasla", task: "ui" }] }, { task: "build the panel", project: null }, "KR");
  const b = mk()({ jobs: [{ agent: "Producer", task: "budget and quote" }] }, { task: "budget", project: "Shark Tank" }, "KR");
  await new Promise((r) => setTimeout(r, 30));
  check("Karsa's dispatch of builders runs with no audit step", runs[0] === "BN>WS" && /no audit step/.test(a.say));
  check("Karsa's dispatch of a business job on the main stage has no audit either", runs[1] === "PR" && /no audit step/.test(b.say)); }
check("Grandy's contract carries the new scope", /On the main stage Grandy audits nothing/.test(readFileSync("contracts/02-Grandy.txt", "utf8")));
check("no contract still says every deliverable passes through Grandy", !["01-Karsa", "02-Grandy", "09-Banna", "21-Hamza", "22-PP"].some((f) => /Grandy audits every|passes through Grandy before/.test(readFileSync(`contracts/${f}.txt`, "utf8"))));
{ const L = (await import("./audit-policy.mjs")).auditPolicy(); check("live setting: no audit on the main stage", L.mode === "never" && !auditFor({ agents: ["PR", "GD"], project: "Shark Tank", task: "budget" }, L).audit); check("live setting: partners stage keeps the business-only audit", auditFor({ agents: ["PR", "GD"], project: "X", task: "budget", partner: true }, L).audit && !auditFor({ agents: ["BN", "GD"], partner: true }, L).audit); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
