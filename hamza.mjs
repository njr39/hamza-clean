// Hamza: the door Hamza HQ (ElevenLabs voice agent) calls to run the studio.
// POST /hamza/<tool> with JSON, header X-Hamza-Key. Every call leaves receipts/HAMZA-*.json.
// Approvals and live changes (environments, sub-agents, skins, upgrades) only run when Tarek's own words
// contain "approve" and they follow a read-back made less than 2 minutes earlier. This is checked here, in code.
import { resolveAgentKey } from "./mizan/core.mjs";
import { readFileSync, writeFileSync, existsSync, appendFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { randomBytes, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { computeStats } from "./stats.mjs";
import { templateConfig } from "./wa-out.mjs";
import { applyAudit } from "./audit-policy.mjs";   // 30 Nov 2026 (39): Grandy audits project management for businesses only

const APPROVE_WORD = /\b(approve|approved|i approve)\b|وافق|موافق/i;
export const HAMZA_KEY_FILE = process.env.CEREBRO_HAMZA_KEY_FILE || ".cerebro-hamza-key";
export const WORLD_FILE = process.env.CEREBRO_WORLD_FILE || "world.json";
const PALETTES = { atrium: ["#5ee1ff", "#ffb454"], ember: ["#ff8a3d", "#ff5a64"], ice: ["#dff6ff", "#5ee1ff"], gold: ["#ffd27a", "#b8862e"], mono: ["#eaf0ff", "#8d9ab5"], jade: ["#59f0a0", "#2fa37a"], ocean: ["#4f9dff", "#223C73"], eea: ["#b79aff", "#ffc4ab"] };
const SHAPES = ["lattice", "rings", "crystal", "particles"];
const MAX_BODY = 64 * 1024;
const DEMO_TOOLS = new Set(["whoami", "demo_pdf"]);
// 29 Nov 2026 (39): Hamza develops himself. self_upgrade proposals change his own ElevenLabs prompt or knowledge base,
// only through propose_change > prepare_change > Tarek says approve > confirm_change. The model is never touched except to keep it Gemini.
const SELF_AGENT_ID = process.env.HAMZA_AGENT_ID || "agent_7201m53ed3kred6ba17rvzmyv9q4";
const SELF_PROMPT_MAX = 34000;   // the prompt was cut from ~103k to ~31k on 29 Nov (v3.0); never let it bloat again
const SELF_TARGETS = { prompt: "prompt_add", prompt_add: "prompt_add", add_rule: "prompt_add", prompt_replace: "prompt_replace", replace_section: "prompt_replace", kb_add_url: "kb_add_url", kb_add: "kb_add_url", knowledge: "kb_add_url", kb_remove: "kb_remove", kb_drop: "kb_remove" };
function selfKey() { const f = process.env.CEREBRO_VOICE_KEY_FILE || ".cerebro-voice-key"; try { if (existsSync(f)) return readFileSync(f, "utf8").trim(); } catch {} return process.env.ELEVENLABS_API_KEY || ""; }
async function xi(method, url, body) {
  const key = selfKey(); if (!key) throw new Error("No ElevenLabs key on this Mac (npm run voice-key)");
  const r = await fetch("https://api.elevenlabs.io" + url, { method, headers: { "xi-api-key": key, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
  const t = await r.text(); let j = {}; try { j = t ? JSON.parse(t) : {}; } catch {}
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${String((j.detail && (j.detail.message || j.detail)) || t).slice(0, 200)}`);
  return j;
}
async function applySelfUpgrade(p) {
  const a = await xi("GET", `/v1/convai/agents/${SELF_AGENT_ID}`);
  const pr = (((a.conversation_config || {}).agent || {}).prompt) || {};
  let prompt = String(pr.prompt || ""); let kb = Array.isArray(pr.knowledge_base) ? pr.knowledge_base.slice() : [];
  const before = a.version_id || null;
  if (p.selfTarget === "prompt_add") prompt = prompt.trimEnd() + "\n\n" + p.details.trim();
  if (p.selfTarget === "prompt_replace") {
    const head = p.details.trim().split("\n")[0].trim(); const i = prompt.indexOf(head);
    if (i < 0) throw new Error(`No section called "${head}" in the prompt`);
    const rest = prompt.slice(i + head.length); const m = rest.search(/\n# /); const end = m < 0 ? prompt.length : i + head.length + m;
    prompt = prompt.slice(0, i) + p.details.trim() + prompt.slice(end);
  }
  if (p.selfTarget === "kb_add_url") { const d = await xi("POST", "/v1/convai/knowledge-base/url", { url: p.url, name: p.name || p.url }); kb.push({ type: "url", name: d.name || p.name || p.url, id: d.id, usage_mode: "auto" }); }
  if (p.selfTarget === "kb_remove") { const q = String(p.details).trim().toLowerCase(); const n = kb.length; kb = kb.filter((k) => k.id.toLowerCase() !== q && String(k.name || "").toLowerCase() !== q); if (kb.length === n) throw new Error(`No knowledge document called "${p.details}"`); }
  if (prompt.length > SELF_PROMPT_MAX) throw new Error(`That would make the prompt ${prompt.length} characters; the limit is ${SELF_PROMPT_MAX}. Propose a prompt_replace that tightens a section instead.`);
  const llm = /^gemini-/.test(String(pr.llm || "")) ? pr.llm : "gemini-3.8-flash";   // Gemini only, always
  const out = await xi("PATCH", `/v1/convai/agents/${SELF_AGENT_ID}`, { conversation_config: { agent: { prompt: { prompt, knowledge_base: kb, llm, backup_llm_config: { preference: "override", order: ["gemini-3.7-flash", "gemini-3.5-flash"] } } } } });
  p.rollback = before; p.version = out.version_id || null;
}
// v1.4 Tarek, 21 Nov 2026: Hamza's own technical KB (Technical Translator & Educator protocol) -- workspace/_kb
// for the lookup table + architecture map + reference summaries, src/js + src/css for inspecting the live UI.
const KB_DIR = path.resolve(process.env.CEREBRO_WORK || "workspace", "_kb");
const SRC_JS_DIR = path.resolve("src/js");
const SRC_CSS_DIR = path.resolve("src/css");
function kbFiles() {
  const out = [];
  (function walk(dir) {
    let entries; try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) { const p2 = path.join(dir, e.name); if (e.isDirectory()) walk(p2); else if (/\.(md|json)$/i.test(e.name)) out.push(p2); }
  })(KB_DIR);
  return out;
}

export const ENV_DIR = process.env.CEREBRO_ENV_DIR || "vendor/env";
// v1.26 an environment can carry its own scene (vendor/env/<id>.js) and workflow (vendor/env/<id>.workflow.json), built by Banna or Wasla
function envExtras(e) {
  const id = String(e.id || "").replace(/[^a-z0-9-]/gi, ""); if (!id) return e;
  const out = { ...e }, js = path.join(ENV_DIR, id + ".js"), wf = path.join(ENV_DIR, id + ".workflow.json");
  try { if (existsSync(js)) out.scene = `vendor/env/${id}.js?v=${Math.round(statSync(js).mtimeMs)}`; } catch {}
  try { if (existsSync(wf)) { const j = JSON.parse(readFileSync(wf, "utf8")); const steps = Array.isArray(j) ? j : j.steps; if (!Array.isArray(j) && j.orchestrator) { out.orchestrator = clip(j.orchestrator, 8); out.orchestratorNote = clip(j.orchestrator_note || "", 400); } if (Array.isArray(steps)) out.workflow = steps.slice(0, 30).map((s) => typeof s === "string" ? { title: clip(s, 80) } : { title: clip(s.title || s.name || "", 80), detail: clip(s.detail || s.does || "", 200), agent: clip(s.agent || "", 40), code: /^[A-Z]{2}$/.test(String(s.code || "")) ? s.code : null, gate: s.gate === "approval" ? "approval" : null });
    // v1.5 21 Nov 2026: a world can carry its phases, procedures and scoped alias agents (UNMADE Sphere): the brain serves them to Hamza
    if (!Array.isArray(j)) { if (Array.isArray(j.phases)) out.phases = j.phases.slice(0, 8).map((x) => clip(x, 40));
      if (Array.isArray(j.procedures)) out.procedures = j.procedures.slice(0, 12).map((pr) => ({ number: pr.number, name: clip(pr.name, 60), steps: (pr.steps || []).slice(0, 8).map((x) => clip(x, 220)) }));
      // v1.7 21 Nov 2026: asset clearance status and the role-map note reach Hamza, so he never claims a portrait or model that is not cleared (EEA Awards Sphere)
      if (j.assets && typeof j.assets === "object") out.assets = Object.fromEntries(Object.entries(j.assets).slice(0, 8).map(([k, v]) => [clip(k, 40), clip(v, 220)]));
      if (j.agent_map_note) out.agentMapNote = clip(j.agent_map_note, 400);
      // 25 Nov 2026 a world can show another world's workflow as a second set of cards (UNMADE shows El Generator's 14 steps):
      // "linked_workflows": ["elgenerator"] in its workflow file. The steps are read from that world's own file, so the two never drift apart.
      if (Array.isArray(j.linked_workflows)) out.linked = j.linked_workflows.slice(0, 3).map((lid) => {
        lid = String(lid || "").replace(/[^a-z0-9-]/gi, ""); if (!lid || lid === id) return null;
        try { const lj = JSON.parse(readFileSync(path.join(ENV_DIR, lid + ".workflow.json"), "utf8")), ls = Array.isArray(lj) ? lj : lj.steps; if (!Array.isArray(ls)) return null;
          return { id: lid, phases: Array.isArray(lj.phases) ? lj.phases.slice(0, 8).map((x) => clip(x, 40)) : [], workflow: ls.slice(0, 16).map((s) => typeof s === "string" ? { title: clip(s, 80) } : { title: clip(s.title || s.name || "", 80), detail: clip(s.detail || s.does || "", 200), agent: clip(s.agent || "", 40), code: /^[A-Z]{2}$/.test(String(s.code || "")) ? s.code : null, gate: s.gate === "approval" ? "approval" : null, phase: clip(s.phase || "", 40) }) };
        } catch { return null; } }).filter(Boolean);
      if (Array.isArray(j.aliases)) out.aliases = j.aliases.slice(0, 40).map((a) => ({ code: clip(a.code, 4), name: clip(a.name, 40), alias_of: clip(a.alias_of || a.code, 4), role: clip(a.role, 200), steps: (a.steps || []).slice(0, 16) })); } } } catch {}
  return out;
}
export function loadWorld() {
  try { const w = JSON.parse(readFileSync(WORLD_FILE, "utf8")); return { skin: w.skin || "atrium", environments: (w.environments || []).map(envExtras), subagents: w.subagents || [] }; }
  catch { return { skin: "atrium", environments: [], subagents: [] }; }
}
const saveWorld = (w) => writeFileSync(WORLD_FILE, JSON.stringify(w, null, 2) + "\n");
const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
const clip = (s, n = 900) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n) + " …" : s; };

// 1 Dec 2026 (fix 5): a status question is answered by Hamza at once; it never becomes a chain, even when the project is UNMADE (the 1 Dec 00:20 "what is
// stopping Karsa" question ran all 25 UNMADE steps). The classifier is conservative: it needs a status phrase AND no imperative build/do verb at the start of a clause,
// and it ignores long briefs and "continue from U7" style orders. Anything unsure still dispatches.
const STATUS_ASK = [/\bstatus\b/i, /\bprogress\b/i, /\bblockers?\b/i, /\bblocking\b/i, /\bstopping\b/i, /\bholding (it|things|us|karsa|the team) up\b/i,
  /\bwaiting (on|for) (me|tarek|39)\b/i, /\bwhat'?s (left|pending|next|going on|happening|open|waiting|stuck)\b/i, /\bwhat is (left|pending|open|waiting|happening|stuck)\b/i,
  /\bwhere (are|is) (we|it|this|that|the [a-z' -]{1,30})\b/i, /\b(are|is) (we|it|they|everything|this|that|the [a-z' -]{1,30}) (done|finished|ready|live|connected|linked|working|stuck|running|on track|removed|fixed|built|deployed|approved|sent|complete|completed)\b/i,
  /^\W*(connected|ready|done|finished|live|linked|working|any news|any update)\W*\?+\W*$/i, /\bany (update|news|progress)\b/i, /\bupdate me\b/i, /\bhow('?s| is) (it|this|that|the [a-z' -]{1,30}) going\b/i, /\bis anything (waiting|pending|blocked|stuck)\b/i];
const BUILD_CMD = /(?:^|[.!?;:\n]\s*|,\s*(?:and\s+|then\s+)?|\b(?:please|now|then|and|just|go|kindly)\s+)(?:build|make|create|generate|write|design|produce|render|draw|develop|implement|fix|remove|delete|add|change|rebuild|deliver|prepare|draft|compose|animate|film|shoot|send|email|publish|launch|run|start|continue|resume|finish|complete|do|dispatch|assign|approve|proceed|set up|install|upload|export|merge|deploy|move|resize|recolou?r|hide|show|open|update(?!\s+me\b))\b\s+(?!me\b|us\b|it all\b|what\b)/i;
export function isStatusQuestion(text) {
  let t = String(text || "").split(/\n\s*\n\s*\[Room style/i)[0].replace(/\s+/g, " ").trim();
  t = t.replace(/^(@\w+\s+)+/, "").replace(/^(hamza|karsa|kr|hey hamza)\s*[,:]\s*/i, "").trim();
  if (!t || t.length > 500) return false;
  if (/\bcontinue from\b|\bfrom U\d|\bContinue from U\d/i.test(t)) return false;
  if (!STATUS_ASK.some((rx) => rx.test(t))) return false;
  return !BUILD_CMD.test(t);
}
// 2 Dec 2026 (Batch B 3/5): questions about the system itself (why did a job stop, audits, "you finished?", a bare "hey") are answered by Hamza from the
// logs (the ledger Zebda keeps and Mizan's receipts). They never go to Bolbol for web research and never become a job that needs approval.
const SYS_ASK = [/\bwhy\b[^?.]{0,50}\b(stop(ped)?|stuck|block(ed)?|halt(ed)?|fail(ed)?|hold|held|pause[d]?|did(n'?t| not)? (finish|complete|run|go))\b/i,
  /\bwhat (happened|went wrong)\b/i, /\bwhy (is|was|did|has|are|were)\b[^?.]{0,40}\b(stop|stuck|blocked|wait)/i,
  /\b(audit|check|review)\b[^?.]{0,25}\b(the |last |that |this )?(run|job|chain|logs?|stop|blocker)s?\b/i,
  /\byou (finished|done|there|ready)\b/i, /^\W*((hey|hi|hello|yo)( there)?( hamza)?|hamza|are you there)\W*$/i, /\bwho (is|are) (waiting|blocking)\b/i,
  /\bwho('?s| is| are) (responsible|accountable|owns?|in charge|on|doing|handling)\b/i, /\bwho owns\b/i, /\bwhat is stopping\b|\bwhat'?s stopping\b/i];   // 2 Dec 2026 (Batch J 1): house questions go to Hamza or Zebda, never Bolbol
const SYS_BUILD = /\b(audit|review) (the |a |an )?(deck|pdf|ppm|script|film|campaign|brand|page|site|contract)\b/i;
export function isSystemQuestion(text) {
  let t = String(text || "").split(/\n\s*\n\s*\[Room style/i)[0].replace(/\s+/g, " ").trim();
  t = t.replace(/^(@\w+\s+)+/, "").replace(/^(hamza|karsa|kr|hey hamza)\s*[,:]\s*/i, "").trim();
  if (!t || t.length > 300) return false;
  if (/\bcontinue from\b|\bfrom U\d/i.test(t) || SYS_BUILD.test(t)) return false;
  if (!SYS_ASK.some((rx) => rx.test(t))) return false;
  return !BUILD_CMD.test(t);
}
export function makeHamza(ctx) {
  // ctx: { roster, runTask, runBrief, runRollCall, decide, held, send, STUB, contractDir, recipientsFromBrief, deliverablesRoot }
  const keyRaw = existsSync(HAMZA_KEY_FILE) ? readFileSync(HAMZA_KEY_FILE, "utf8").trim() : (process.env.CEREBRO_HAMZA_KEY || "");
  const KEY = keyRaw ? Buffer.from(keyRaw) : null;
  const working = new Map(), blocked = [], pending = new Map(), proposals = new Map();
  const log = (rec) => { try { writeFileSync(`receipts/HAMZA-${Date.now()}-${randomBytes(2).toString("hex")}.json`, JSON.stringify({ at: new Date().toISOString(), ...rec }, null, 2)); } catch {} };
  const agentBy = (q) => { const s = String(q || "").trim().toLowerCase(); if (!s) return null;
    const al = resolveAgentKey(s);   // @Mizan / @Solver resolve to MZ; everything else is looked up exactly as before
    return ctx.roster.agents.find((a) => a.code.toLowerCase() === s || a.name.toLowerCase() === s || (a.aka || []).some((n) => n.toLowerCase() === s) || (al && a.code === al) || a.name.toLowerCase().startsWith(s)) || null; };
  const subBy = (q) => { const s = slug(q); return loadWorld().subagents.find((x) => x.code.toLowerCase() === String(q || "").toLowerCase() || slug(x.name) === s) || null; };

  // Hamza listens to the same events as the stage
  // ---------- v1.21 the ledger: every task, step, file and result, kept on disk so Hamza never starts a call blank ----------
  const LEDGER_DIR = path.resolve(ctx.deliverablesRoot || "deliverables", "_ledger"), LEDGER = path.join(LEDGER_DIR, "ledger.jsonl");
  try { mkdirSync(LEDGER_DIR, { recursive: true }); } catch {}
  const steps = new Map();      // code -> last steps while working
  const tasks = [];             // newest last: {id, code, agent, task, chain, start, end, state, steps, files, result}
  const open = new Map();       // code -> task in progress
  const ledger = (rec) => { try { appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), ...rec }) + "\n"); } catch {} };
  try { // reload the last 300 lines so memory survives restarts
    const lines = readFileSync(LEDGER, "utf8").trim().split("\n").slice(-300);
    for (const l of lines) { let r; try { r = JSON.parse(l); } catch { continue; } if (r.kind === "task") tasks.push(r.task); if (r.kind === "call") lastCallAt = r.at; }
  } catch {}
  var lastCallAt = lastCallAt || null;
  function track(e) {
    const now = new Date().toISOString();
    if (e.type === "start" && e.code) { const t = { id: `${e.code}-${Date.now()}`, code: e.code, agent: e.agent, task: clip(e.task, 400), chain: e.chainId || null, start: now, end: null, state: "working", steps: [], files: [], result: "" }; open.set(e.code, t); }
    const t = e.code ? open.get(e.code) : null;
    if (e.type === "working" && t && e.step) { t.steps.push(clip(e.peek, 160)); if (t.steps.length > 12) t.steps.shift(); }
    if (e.type === "file" && t) t.files.push(e.path);
    if ((e.type === "done" || e.type === "blocked") && t) {
      t.end = now; t.state = e.type === "done" ? "done" : "blocked"; t.result = clip(e.type === "done" ? (e.output || "") : (e.message || e.reason || ""), 4000); t.receipt = e.receipt || null;
      open.delete(e.code); tasks.push(t); if (tasks.length > 300) tasks.shift(); ledger({ kind: "task", task: t });
    }
    if (e.type === "chain_stopped") ledger({ kind: "chain_stopped", chain: e.chainId, reason: e.reason || "", message: clip(e.message || "", 300) });
    if (e.type === "refs_done") ledger({ kind: "refs", count: e.count });
    if (e.type === "refs_locked") ledger({ kind: "refs_board", board: e.board, count: e.count, folder: e.folder });
  }
  const firstLine = (s) => clip(String(s || "").split("\n").map((x) => x.trim()).filter(Boolean)[0] || "", 220);
  function briefing() {
    const since = lastCallAt ? Date.parse(lastCallAt) : 0;
    const fresh = tasks.filter((t) => Date.parse(t.end || t.start) > since).slice(-12).reverse();
    const recent = (fresh.length ? fresh : tasks.slice(-8).reverse()).map((t) => ({ agent: t.agent, task: clip(t.task, 160), state: t.state, finished: t.end, found: firstLine(t.result), files: t.files.slice(0, 5), chain_id: t.chain }));
    const now_working = [...open.values()].map((t) => ({ agent: t.agent, task: clip(t.task, 160), since: t.start, last_steps: t.steps.slice(-4) }));
    const out = { since_last_call: lastCallAt, new_since_last_call: fresh.length, now_working, recent_tasks: recent, waiting_for_tarek: waitingList(), blocked_last_day: blocked.filter((x) => Date.now() - x.at < 86400e3).slice(0, 5).map((x) => `${x.name}: ${x.why}`),
      say_first: fresh.length ? `Since we last spoke: ${fresh.slice(0, 4).map((t) => `${t.agent} ${t.state === "done" ? "finished" : "got blocked on"} ${clip(t.task, 70)}${t.state === "done" ? ` (${clip(firstLine(t.result), 90)})` : ""}`).join("; ")}.` : "Nothing new finished since we last spoke." };
    lastCallAt = new Date().toISOString(); ledger({ kind: "call" });
    out.today = new Date().toString().slice(0, 21);
    if (ctx.register) try { const mb = ctx.register.morningBrief({}); out.due_today = mb.due_today.map((d) => d.title); out.overdue = mb.overdue.map((d) => d.title); out.projects_waiting_on_tarek = mb.waiting_on_39.map((w) => w.name); out.projects_blocked = mb.blocked.map((b) => b.name); } catch {}
    if (ctx.inbox && ctx.inbox.length) out.typed_on_stage = ctx.inbox.slice(0, 3).map((i) => clip(i.text || (i.attachment && i.attachment.name), 200));
    return out;
  }
  function onEvent(e) {
    track(e);
    if (e.type === "start") working.set(e.code, { name: e.agent, task: clip(e.task, 160), since: Date.now(), chainId: e.chainId });
    if (e.type === "done") working.delete(e.code);
    if (e.type === "blocked") { working.delete(e.code); blocked.unshift({ name: e.agent, code: e.code, why: clip(e.message || e.reason || e.error, 200), at: Date.now() }); blocked.length = Math.min(blocked.length, 20); }
    if (e.type === "proposal_ready" && proposals.has(e.id)) proposals.get(e.id).plan = e.plan;
  }

  // v1.5 Tarek, 21 Nov 2026: every waiting job says whose work it is (Grandy, the auditor, is never an owner)
  const chainOwners = (h) => (h.agents || []).filter((c) => c !== "GD").map((c) => { const x = ctx.roster.agents.find((r) => r.code === c); return x ? `${x.code} ${x.name}` : c; });
  const waitingList = () => [...ctx.held.entries()].reverse().map(([chainId, h]) => ({
    chain_id: chainId, owners: chainOwners(h), task: clip(h.task, 160), pages: h.deck ? h.deck.pages : null, deck_ready: !!h.deck,
    client: h.deck && h.deck.deck.client ? h.deck.deck.client.name : null, suggested_email: ctx.recipientsFromBrief(h.task) }));

  function plainStatus() {
    const w = [...working.values()], h = waitingList(), b = blocked.filter((x) => Date.now() - x.at < 3600e3).slice(0, 3);
    const parts = [];
    parts.push(w.length ? `Working now: ${w.map((x) => `${x.name} (${x.task})`).join("; ")}.` : "No agent is working right now.");
    parts.push(h.length ? `Waiting for Tarek: ${h.length} — ${h.map((x) => `${x.task}${x.pages ? `, ${x.pages}-page deck` : ""} [${x.chain_id}]`).join("; ")}.` : "Nothing is waiting for Tarek.");
    if (b.length) parts.push(`Blocked in the last hour: ${b.map((x) => `${x.name}: ${x.why}`).join("; ")}.`);
    const prd = ctx.intake && ctx.intake.current();
    if (prd) parts.push(prd.handed ? `PRD "${prd.name}" is with Karsa.` : `PRD attached and not yet sent to Karsa: "${prd.name}". Ask Tarek your questions, then give_task with his answers and no agent.`);
    const pr = [...proposals.values()].filter((p) => p.status === "waiting");
    if (pr.length) parts.push(`Changes waiting for approval: ${pr.map((p) => `${p.title} [${p.id}]`).join("; ")}.`);
    return parts.join(" ");
  }

  // 2 Dec 2026 (Batch B 3): a plain "why did it stop" answer, read from the ledger (tasks + chain_stopped lines) and the live blocked list. Source named, nothing guessed.
  const WHY = { no_sources: "the research came back with no web sources, so no PDF was made and nothing was sent for approval", hold: "an agent stopped to ask Tarek something before the team could go on" };
  function whyStopped() {
    let rows = []; try { rows = readFileSync(LEDGER, "utf8").trim().split("\n").slice(-400).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch {}
    const cs = rows.filter((r) => r.kind === "chain_stopped").slice(-1)[0], bt = tasks.filter((t) => t.state === "blocked").slice(-1)[0], live = blocked[0];
    const when = (iso) => { try { return new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " Cairo"; } catch { return ""; } };
    const waiting = waitingList(); const lines = [];
    const cand = [cs && { at: Date.parse(cs.at), kind: "chain", r: cs }, bt && { at: Date.parse(bt.end || bt.start), kind: "task", r: bt }, live && { at: live.at, kind: "live", r: live }].filter(Boolean).sort((a, b) => b.at - a.at)[0];
    if (!cand) lines.push("Nothing has stopped in the logs I can read. No job is marked blocked or stopped.");
    else if (cand.kind === "chain") lines.push(`The last job that stopped did so on ${when(cs.at)}: ${WHY[cs.reason] || "it ended early"}. ${cs.reason === "no_sources" ? "Missing: web sources. Next steps are blocked until the job is sent again with web access." : cs.reason === "hold" ? "Next steps wait for your answer." : "Steps after it are not running."} ${cs.message ? "Logged note: " + clip(cs.message, 220) : ""}`.trim());
    else if (cand.kind === "task") lines.push(`The last blocked task was ${bt.agent}'s, on ${when(bt.end)}: ${clip(bt.task, 120)}. Why: ${clip(firstLine(bt.result) || "no reason was logged", 200)}. Steps that depend on it are not running.`);
    else lines.push(`${live.name} got blocked on ${when(new Date(live.at).toISOString())}: ${live.why || "no reason was logged"}. Steps that depend on it are not running.`);
    lines.push(waiting.length ? `${waiting.length} item${waiting.length > 1 ? "s are" : " is"} waiting for you in Decisions.` : "Nothing else is waiting for you.");
    lines.push("Answered by Hamza from Zebda's ledger; Mizan's receipts are in /receipts if you want the full trail.");
    return lines.join(" ");
  }
  function needWords(words) { return APPROVE_WORD.test(String(words || "")); }
  function takePending(token, kind) {
    const p = pending.get(String(token || "").trim()); if (!p || p.kind !== kind) return { err: "That read-back is unknown. Make a new read-back first." };
    pending.delete(p.token); if (Date.now() > p.expires) return { err: "That read-back expired (2 minutes). Make a new one." }; return { p };
  }
  function newPending(kind, data) { const token = String(1000 + (randomBytes(2).readUInt16BE() % 9000)); const p = { token, kind, ...data, expires: Date.now() + 120e3 }; pending.set(token, p); return p; }

  // ---------- live changes ----------
  async function applyProposal(p) {
    if (p.kind === "self") { await applySelfUpgrade(p); return; }
    const w = (() => { try { const j = JSON.parse(readFileSync(WORLD_FILE, "utf8")); return { ...j, environments: j.environments || [], subagents: j.subagents || [] }; } catch { return { skin: "atrium", environments: [], subagents: [] }; } })();   // raw file: scene and workflow are never written into world.json
    let newEnv = null;
    if (p.kind === "skin") { w.skin = p.palette; }
    if (p.kind === "environment") { if (!w.environments.some((e) => e.id === p.envId)) { newEnv = { id: p.envId, name: p.name, palette: p.palette, shape: p.shape, purpose: p.details, created: new Date().toISOString() }; w.environments.push(newEnv); } }
    if (p.kind === "subagent") { if (!w.subagents.some((s) => s.code === p.subCode)) w.subagents.push({ code: p.subCode, name: p.name, parent: p.parent, env: p.env || null, role: p.details, workflow: `Copied from ${p.parentName}'s contract`, created: new Date().toISOString() }); }
    if (p.kind === "upgrade") {
      const a = ctx.roster.agents.find((x) => x.code === p.parent); if (!a || !a.file) throw new Error("This agent has no contract file to upgrade");
      const f = path.join(ctx.contractDir, a.file); const head = readFileSync(f, "utf8").includes("## Upgrades approved by Tarek") ? "" : "\n\n## Upgrades approved by Tarek\n";
      appendFileSync(f, `${head}- ${new Date().toISOString().slice(0, 10)}: ${p.details.replace(/\s+/g, " ").trim()}\n`);
    }
    if (p.kind !== "upgrade") saveWorld(w);
    ctx.send({ type: "world", world: loadWorld() });
    if (newEnv && ctx.onEnvironmentLive) try { ctx.onEnvironmentLive(newEnv, p.plan || ""); } catch {}   // v1.26 Banna builds its world while Tarek watches
  }
  function proposeSelf({ target, name, details }) {
    const st = SELF_TARGETS[String(target || "prompt_add").toLowerCase().replace(/[^a-z_]/g, "")];
    if (!st) return { error: "For self_upgrade, target must be prompt_add, prompt_replace, kb_add_url or kb_remove" };
    details = String(details || "").trim(); if (!details) return { error: "Say exactly what the upgrade is (the rule text, the section, the link or the document name)" };
    if (details.length > 4000) return { error: "Keep one upgrade under 4000 characters" };
    if (/\b(gpt|claude|llama|qwen|deepseek|grok|mistral)\b/i.test(details) && /\b(model|llm|switch|use)\b/i.test(details)) return { error: "Hamza's conversation runs on Google Gemini only. That upgrade is refused." };
    const id = `CHG-${Date.now().toString(36).toUpperCase()}`;
    const p = { id, kind: "self", selfTarget: st, status: "waiting", created: Date.now(), details, name: name ? clip(String(name), 80) : null };
    if (st === "kb_add_url") { if (!/^https:\/\/\S+$/.test(details)) return { error: "kb_add_url needs one https link in details" }; p.url = details; }
    if (st === "prompt_replace" && !/^# /.test(details)) return { error: "prompt_replace must start with the exact section heading line, beginning with # " };
    const what = { prompt_add: "add a rule to his instructions", prompt_replace: `rewrite his section "${details.split("\n")[0].slice(2, 70)}"`, kb_add_url: `add ${p.name || details} to his knowledge base`, kb_remove: `remove "${details}" from his knowledge base` }[st];
    p.title = `Hamza upgrades himself: ${what}`; p.worker = null;   // 30 Nov 2026 (39): no Grandy pre-check; Hamza's call stands and 39 approves
    p.prep = `Hamza proposes to upgrade himself: ${what}.\n---\n${clip(details, 3000)}\n---\nIn under 80 words: does it conflict with Tarek's hard rules (approval only by the word approve, Gemini only, no invented facts, no emailing anyone he did not name, privacy for guests), and is it clear enough to follow? PASS or FIX with the exact fix. Do no other work.`;
    proposals.set(id, p);
    ctx.send({ type: "proposal", id, title: p.title, kind: "self", status: "waiting" });
    p.plan = clip(details, 700); ctx.send({ type: "proposal_ready", id, plan: p.plan });
    return { proposal_id: id, title: p.title, say: `${p.title}. It is ready. When you want it live, I'll read it back and you say approve.` };
  }
  function propose({ kind, name, target, details, palette, shape, env }) {
    kind = String(kind || "").toLowerCase().replace(/[^a-z_]/g, "");
    const map = { new_environment: "environment", environment: "environment", sub_agent: "subagent", subagent: "subagent", skin: "skin", change_skin: "skin", upgrade: "upgrade", upgrade_agent: "upgrade", self_upgrade: "self", self: "self", hamza_upgrade: "self", upgrade_self: "self" };
    kind = map[kind]; if (!kind) return { error: "kind must be new_environment, sub_agent, skin, upgrade or self_upgrade" };
    if (kind === "self") return proposeSelf({ target, name, details });
    details = clip(String(details || "").trim(), 1200);
    const id = `CHG-${Date.now().toString(36).toUpperCase()}`;
    const p = { id, kind, status: "waiting", created: Date.now(), details };
    if (kind === "skin" || kind === "environment") { p.palette = PALETTES[String(palette || "").toLowerCase()] ? String(palette).toLowerCase() : (kind === "skin" ? "atrium" : "jade"); }
    if (kind === "environment") { p.name = clip(name || "New environment", 40); p.envId = slug(p.name) || id.toLowerCase(); p.shape = SHAPES.includes(shape) ? shape : "lattice";
      if (loadWorld().environments.some((e) => e.id === p.envId)) return { error: `An environment called ${p.name} already exists` };
      p.title = `New environment "${p.name}" (${p.shape}, ${p.palette})`; p.worker = "BN";
      p.prep = `Tarek wants a new environment "${p.name}" next to the main Hamza sphere, wired to it. Purpose: ${details}. In under 120 words: what it is for, which agents or sub-agents should live there, and the first job it should do. Do no other work.`; }
    if (kind === "subagent") { const parent = agentBy(target); if (!parent) return { error: `No agent called ${target}` };
      p.parent = parent.code; p.parentName = parent.name; p.name = clip(name || `${parent.name} 2`, 40); p.subCode = `${parent.code}-${slug(p.name).slice(0, 10).toUpperCase() || "SUB"}`;
      p.env = env ? slug(env) : null; if (p.env && !loadWorld().environments.some((e) => e.id === p.env)) return { error: `No environment called ${env}. Create it first.` };
      p.title = `Sub-agent "${p.name}" copied from ${parent.name}${p.env ? ` for ${p.env}` : ""}`; p.worker = parent.code;
      p.prep = `Tarek wants a sub-agent "${p.name}" that copies your workflow${p.env ? ` for the "${p.env}" environment` : ""}. Its role: ${details}. In under 120 words: which parts of your workflow it keeps, what it changes, and what it must never do. Do no other work.`; }
    if (kind === "skin") { p.title = `New skin "${p.palette}" for the stage`; p.worker = "RS"; p.prep = `Tarek wants the stage skin changed to the "${p.palette}" palette. Notes: ${details}. In under 80 words: how it should feel and anything to keep readable. Do no other work.`; }
    if (kind === "upgrade") { const a = agentBy(target); if (!a) return { error: `No agent called ${target}` }; if (!details) return { error: "Say what the upgrade is" };
      p.parent = a.code; p.title = `Upgrade for ${a.name}: ${clip(details, 80)}`; p.worker = a.code;
      p.prep = `Tarek wants to add this to your instructions: "${details}". In under 80 words: say how it changes your work and whether it conflicts with your contract or the hard rules. Do no other work.`; }
    proposals.set(id, p);
    ctx.send({ type: "proposal", id, title: p.title, kind, status: "waiting" });
    // the agent prepares it on stage, so Tarek sees the work happen
    ctx.runTask({ agentCode: p.worker, task: p.prep, receiver: "Tarek", chainId: id, step: null })
      .then((r) => { if (r) { p.plan = clip(r.output, 700); ctx.send({ type: "proposal_ready", id, plan: p.plan }); } }).catch(() => {});
    return { proposal_id: id, title: p.title, say: `${p.title}. ${AGENT_NAME(ctx, p.worker)} is preparing it now. When you want it live, I'll read it back and you say approve.` };
  }



  // ---------- memory from disk: survives restarts, so Hamza never says "nothing waiting" when work exists ----------
  function historyFromDisk(limit = 8) {
    const recs = [], decided = new Map();
    let files = []; try { files = readdirSync("receipts").filter((f) => f.endsWith(".json")); } catch { return { recent: [], awaiting: [] }; }
    for (const f of files) {
      if (f.startsWith("HAMZA-")) continue;
      let r; try { r = JSON.parse(readFileSync(`receipts/${f}`, "utf8")); } catch { continue; }
      if (f.startsWith("APPROVAL-")) { decided.set(r.chain_id, "approved"); continue; }
      if (f.startsWith("SENTBACK-")) { decided.set(r.chain_id, "sent back"); continue; }
      if (r.stub && !ctx.STUB) continue;
      if (f.startsWith("BLOCKED-")) { recs.push({ t: Number(String(f).match(/(\d{12,})/)?.[1] || 0), agent: AGENT_NAME(ctx, r.code), task: clip(r.task || r.message || "", 140), chain: r.chain_id, state: "blocked" }); continue; }
      if (String(r.chain_id || "").startsWith("ROLL-")) continue;
      const t = Number(String(r.receipt_id).match(/-(\d{12,})$/)?.[1] || 0);
      recs.push({ t, agent: r.sender || AGENT_NAME(ctx, String(r.receipt_id).split("-")[0]), task: clip(r.task, 140), chain: r.chain_id, state: "done" });
    }
    recs.sort((a, b) => b.t - a.t);
    const fmt = (x) => ({ when: x.t ? new Date(x.t).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "unknown", agent: x.agent, task: x.task, chain_id: x.chain || null,
      state: x.state === "blocked" ? "blocked" : (decided.get(x.chain) || "done, waiting for Tarek's decision") });
    const recent = recs.slice(0, limit).map(fmt);
    const seen = new Set(), awaiting = [];
    for (const x of recs) { if (!x.chain || seen.has(x.chain)) continue; seen.add(x.chain);
      if (x.state === "done" && !decided.has(x.chain)) awaiting.push({ chain_id: x.chain, agent: x.agent, task: x.task, when: new Date(x.t).toISOString().slice(0, 16).replace("T", " ") + " UTC" }); }
    return { recent, awaiting: awaiting.slice(0, 8) };
  }

  // ---------- team audit: Hamza keeps watching the whole team, not only when asked ----------
  const WORK_LONG_MS = 8 * 60e3, WAIT_LONG_MS = 10 * 60e3, seenWaiting = new Map(), told = new Set();
  const mins = (ms) => Math.max(1, Math.round(ms / 60e3));
  function teamAudit() {
    const now = Date.now(), st = computeStats("receipts", ctx.roster, { includeStub: !!ctx.STUB });
    const flags = [], lines = [];
    for (const [code, w] of working) if (now - w.since > WORK_LONG_MS) flags.push({ key: `long:${code}:${w.since}`, text: `${w.name} has been on "${w.task}" for ${mins(now - w.since)} minutes.` });
    const ids = new Set();
    for (const h of waitingList()) { ids.add(h.chain_id); if (!seenWaiting.has(h.chain_id)) seenWaiting.set(h.chain_id, now);
      const age = now - seenWaiting.get(h.chain_id); if (age > WAIT_LONG_MS) flags.push({ key: `wait:${h.chain_id}`, text: `"${h.task}" has waited ${mins(age)} minutes for Tarek.` }); }
    for (const k of [...seenWaiting.keys()]) if (!ids.has(k)) seenWaiting.delete(k);
    for (const b of blocked.filter((x) => now - x.at < 3600e3)) flags.push({ key: `blk:${b.code}:${b.at}`, text: `${b.name} was blocked: ${b.why}.` });
    for (const a of ctx.roster.agents) { const s = st[a.code] || {}, w = working.get(a.code);
      lines.push(`${a.name}: ${s.tasks || 0} tasks, ${s.done || 0} done, ${s.blocked || 0} blocked, ` + (s.avgMs != null ? `average ${Math.round(s.avgMs / 1000)}s, ` : "") +
        (s.approvalRate != null ? `${Math.round(s.approvalRate * 100)}% approved, ` : "") + (w ? `working now (${mins(now - w.since)} min)` : (s.lastAt ? `last active ${s.lastAt.slice(0, 16).replace("T", " ")}` : "no runs yet"))); }
    const tot = Object.values(st).reduce((m, s) => ({ t: m.t + s.tasks, d: m.d + s.done, b: m.b + s.blocked }), { t: 0, d: 0, b: 0 });
    const hist = historyFromDisk(), ranked = ctx.roster.agents.map((a) => ({ n: a.name, s: st[a.code] || {} })).filter((x) => x.s.done > 0);
    const best = [...ranked].sort((a, b) => (b.s.done - b.s.blocked) - (a.s.done - a.s.blocked) || ((b.s.approvalRate ?? 0) - (a.s.approvalRate ?? 0)))[0];
    const slow = [...ranked].filter((x) => x.s.avgMs != null).sort((a, b) => b.s.avgMs - a.s.avgMs)[0];
    const awaitingN = Math.max(ids.size, hist.awaiting.length);
    return { summary: `Team: ${tot.t} tasks, ${tot.d} done, ${tot.b} blocked. Working now: ${working.size}. Waiting for Tarek's decision: ${awaitingN}.`,
      best_performer: best ? `${best.n}: ${best.s.done} done, ${best.s.blocked} blocked${best.s.approvalRate != null ? `, ${Math.round(best.s.approvalRate * 100)}% approved` : ""}` : "not enough finished work yet",
      slowest: slow ? `${slow.n}: average ${Math.round(slow.s.avgMs / 1000)}s` : null,
      recent_tasks: hist.recent, awaiting_decision: hist.awaiting,
      flags: flags.map((f) => f.text), per_agent: lines, _keys: flags };
  }
  setInterval(() => { try { const a = teamAudit(), fresh = a._keys.filter((f) => !told.has(f.key));
    if (!fresh.length) return; fresh.forEach((f) => told.add(f.key));
    ctx.send({ type: "audit", say: fresh.map((f) => f.text).join(" "), flags: fresh.map((f) => f.text) }); } catch {} }, 60e3).unref();

  // v1.4 Tarek, 21 Nov 2026: "keep all agents' records clear and visible since day one" -- parses the agent's
  // permanent memory file (deliverables/_memory/<CODE>.md, never trimmed, built by brain.mjs's appendMemory /
  // the one-off backfill) into the same shape the Crew card already renders, so the stage can show the WHOLE
  // history on request instead of only the last 15 tasks kept in the in-memory ledger.
  function parseMemoryEntries(raw) {
    if (!raw) return [];
    return raw.split(/\n(?=###\s)/).map((b) => b.trim()).filter(Boolean).map((b) => {
      const when = (b.match(/^###\s*(.+)$/m) || [, ""])[1].trim();
      const task = (b.match(/\nTask:\s*([\s\S]*?)(?:\nDid:|$)/) || [, ""])[1].trim();
      const did = (b.match(/\nDid:\s*([\s\S]*)$/) || [, ""])[1].trim();
      return { when, task: clip(task, 200), found: clip(did, 300) };
    }).reverse(); // newest first, matching the "recent" ordering below
  }
  // ---------- v1.23 one agent's page: role, now, past tasks and numbers ----------
  function crew(code, opts = {}) {
    const a = ctx.roster.agents.find((x) => x.code === code || x.name.toLowerCase() === String(code || "").toLowerCase()); if (!a) return null;
    const st = opts.stats ? (opts.stats[a.code] || null) : ctx.stats ? (ctx.stats()[a.code] || null) : null, now = open.get(a.code);
    const mine = tasks.filter((t) => t.code === a.code && !String(t.chain || "").startsWith("ROLL-")).slice(-15).reverse();
    const cs = ctx.contractSummary ? ctx.contractSummary(a) : {};
    let fullHistory = null;
    if (opts.full && ctx.readMemoryFile) { try { fullHistory = parseMemoryEntries(ctx.readMemoryFile(a.code)); } catch { fullHistory = []; } }
    return { code: a.code, name: a.name, role: a.role, summary: cs.summary || null, delivers: cs.delivers || [],
      now: now ? { task: clip(now.task, 240), since: now.start, steps: now.steps.slice(-6) } : null,
      recent: mine.map((t) => ({ task: clip(t.task, 200), state: t.state, finished: t.end, found: firstLine(t.result), files: t.files.slice(0, 4), chain: t.chain })),
      fullHistory,
      numbers: st ? { tasks: st.tasks, done: st.done, blocked: st.blocked, approved: st.approved, sent_back: st.sentBack, approval_rate: st.approvalRate, avg_minutes: st.avgMs ? Math.round(st.avgMs / 6000) / 10 : null, last: st.lastAt, days: st.days } : null,
      say: `${a.name}, ${a.role}. ${now ? `Working now on: ${clip(now.task, 120)}.` : "Not working right now."} ${mine.length ? `Last: ${clip(mine[0].task, 100)} (${mine[0].state}).` : "No tasks yet."}` };
  }
  // ---------- 30 Nov 2026 (39): WhatsApp task window ----------
  // A task Tarek gives on WhatsApp gets an update every minute until it closes (done, stopped, or waiting for his approve),
  // for at most 5 minutes from his message; "extend" adds 5 more. Sent with the approved template (wa-out.mjs).
  const WIN_TICK = 60e3, WIN_SPAN = 5 * 60e3, windows = [];
  let winTimer = null;
  function openWindow({ task, code }) {
    const w = { id: Date.now(), task: clip(task, 160), code: code || null, start: Date.now(), deadline: Date.now() + WIN_SPAN, waitingAt: waitingList().length, quietTicks: 0, sent: 0 };
    windows.push(w); if (!winTimer) { winTimer = setInterval(tickWindows, WIN_TICK); if (winTimer.unref) winTimer.unref(); }
    return w;
  }
  function windowStatus(w) {
    const mine = (t) => (!w.code || w.code === "KR") ? true : t.code === w.code;
    const since = (t) => Date.parse(t.start) >= w.start - 5000;
    const working = [...open.values()].filter((t) => since(t) && mine(t));
    const finished = tasks.filter((t) => since(t) && mine(t) && t.end);
    if (working.length) { const t = working[working.length - 1]; return { closed: false, line: `${t.agent} working${t.steps.length ? ": " + clip(t.steps[t.steps.length - 1], 200) : ""}${finished.length ? ` (${finished.length} step${finished.length > 1 ? "s" : ""} finished)` : ""}` }; }
    if (waitingList().length > w.waitingAt) return { closed: true, line: "Done and waiting for your approve. Reply: what's waiting on me." };
    const last = finished[finished.length - 1];
    if (last && last.state === "blocked") return { closed: true, line: `Stopped: ${last.agent}: ${clip(firstLine(last.result), 220)}. Reply: continue, or status.` };
    if (last) { w.quietTicks++; if ((w.code && w.code !== "KR") || w.quietTicks >= 2) return { closed: true, line: `Done: ${last.agent}: ${clip(firstLine(last.result), 260)}` }; return { closed: false, line: `${last.agent} finished a step; the next one is starting.` }; }
    return { closed: false, line: "Queued, not started yet." };
  }
  async function tickWindows() {
    const { sendTaskUpdate } = await import("./wa-out.mjs");
    for (const w of [...windows]) {
      let st; try { st = windowStatus(w); } catch { st = { closed: false, line: "Checking." }; }
      const over = Date.now() >= w.deadline;
      const line = st.closed ? st.line : over ? `Window closed after ${Math.round((w.deadline - w.start) / 60000)} min. Still running: ${st.line}. Reply extend for 5 more minutes, or status anytime.` : st.line;
      try { await sendTaskUpdate(w.task, line); w.sent++; } catch {}
      if (st.closed || over) windows.splice(windows.indexOf(w), 1);
    }
    if (!windows.length && winTimer) { clearInterval(winTimer); winTimer = null; }
  }
  // ---------- the tools ----------
  const TOOLS = {
    // 27 Nov 2026 (39): first thing on WhatsApp. Tarek's number = the full studio; any other number = the demo.
    whoami: (a) => a._guest ? { guest: true, mode: "demo", say: a._say }
      : { owner: true, mode: "owner", name: "Tarek", channel: a._channel || "stage",
          say: "Verified: this is Tarek, the owner. Full studio on this chat: briefing, give_task, projects, project_update, status, calendar and approvals (his own word approve or وافق after a read-back). Execute what he asks and confirm with the real result; never claim work that a tool did not return." },
    demo_pdf: async (a) => { const { makeDemoPdf } = await import("./demo-pdf.mjs");
      const r = await makeDemoPdf({ title: a.title, idea: a.idea, caller: a._guest ? a._caller : null });
      if (r.error) return { error: r.error, say: r.error };
      const url = `${a._base}/d/${r.token}.pdf`; ctx.send({ type: "demo_pdf", guest: !!a._guest, title: clip(a.title || "", 90) });
      return { url, say: `PDF ready. Send this link as it is, in its own message: ${url}` }; },
    status: () => ({ say: plainStatus() }),
    why_stopped: () => ({ say: whyStopped() }),
    briefing: async (a) => { const out = briefing(); out.channel = a._channel || "stage";
      if (a._channel === "whatsapp") out.channel_rules = "This is WhatsApp text, not the stage: short typed replies, no stage_show, no voice cues. Work you start still runs on the stage.";
      if (ctx.channels) try { const lc = await ctx.channels.recentCalls({ exclude: a._conv, limit: 3 }); out.last_calls = lc.map((c) => ({ when: c.at, channel: c.channel, minutes: c.minutes, title: c.title, summary: c.summary, decisions: c.decisions || null, open_items: c.open_items || null, next_step: c.next_step || null }));
        out.where_we_stopped = ctx.channels.stopLine(lc[0]) || "No earlier call on record."; } catch (e) { out.where_we_stopped = "I could not read the last calls just now (" + String(e.message || e) + ")."; }
      if (ctx.gcal && ctx.gcal.state().linked) try { const g = await ctx.gcal.events(new Date().toISOString().slice(0, 10), 1); out.google_today = g.map((e) => `${e.time || "all day"} ${e.title}`); } catch {}
      return out; },
    last_calls: async (a) => { if (!ctx.channels) return { error: "Call history is not available on this brain." };
      const lc = await ctx.channels.recentCalls({ exclude: a._conv, limit: Math.min(5, Number(a.count) || 3) });
      return { calls: lc, say: lc.length ? lc.map((c) => ctx.channels.stopLine(c)).join(" ") : "No earlier calls on record." }; },
    live_steps: () => ({ working: [...open.values()].map((t) => ({ agent: t.agent, task: clip(t.task, 200), since: t.start, steps: t.steps.slice(-8), files: t.files })), say: open.size ? [...open.values()].map((t) => `${t.agent}: ${t.steps.length ? t.steps[t.steps.length - 1] : "starting"}`).join(". ") : "No agent is working right now." }),
    task_result: ({ agent, chain_id }) => {
      const a = agent ? agentBy(agent) : null; const list = tasks.filter((t) => (!a || t.code === a.code) && (!chain_id || t.chain === chain_id));
      const t = list[list.length - 1]; if (!t) return { error: agent ? `No finished task from ${agent} yet.` : "No finished task matches." };
      return { agent: t.agent, task: t.task, state: t.state, finished: t.end, steps: t.steps, files: t.files, result: clip(t.result, 3500) };
    },
    scout_references: ({ brief, open_web, award_archives }) => {
      if (!ctx.scout) return { error: "The reference scout is not available on this brain." };
      const q = String(brief || "").trim(); if (!q) return { error: "Say what the references are for, in one or two sentences." };
      ctx.scout.scout({ query: q, sources: { open: open_web !== false, award: award_archives !== false } });
      return { started: "BL", say: "Bolbol is scouting now. The references slide in on the stage; Tarek swipes right to keep, left to drop, up to open the source, then locks the board for the PRD." };
    },
    // v1.22 drive the widgets on every open stage: portfolio, tarek (personal media), live, hamza, work, references, card, all
    stage_widget: ({ widget, op, item }) => {
      const W = ["projects", "project", "board", "crew", "insights", "brief", "calendar", "media", "viewer", "showreel", "portfolio", "tarek", "live", "hamza", "work", "references", "card", "all"],
        O = ["show", "open", "hide", "close", "toggle", "minimize", "expand", "focus", "play", "next", "prev", "close_fullscreen", "reset", "list", "filter", "tab", "select"];
      widget = String(widget || "").toLowerCase().trim(); op = String(op || "show").toLowerCase().trim();
      if (!W.includes(widget)) return { error: "Widget must be one of: " + W.join(", ") };
      if (!O.includes(op)) return { error: "Op must be one of: " + O.join(", ") };
      ctx.send({ type: "stage_widget", widget, op, item: item == null ? "" : String(item).slice(0, 120) });
      return { ok: true, say: op === "play" ? "Playing it full screen on the stage." : "Done on the stage." };
    },
    team_audit: () => { const { _keys, ...a } = teamAudit(); return a; },
    // ---------- v1.23 the project register, the calendar and the morning brief ----------
    projects: ({ filter, project, archived }) => {
      if (!ctx.register) return { error: "The project register is not running on this brain." };
      if (project) { const d = ctx.register.detail(project); if (!d) return { error: `No project called ${project}. Ask for the project list.` };
        return { ...d, tasks: d.tasks.slice(-25).map((t) => ({ id: t.id, title: t.title, owner: t.owner, status: t.status, due: t.due })), files: d.files.slice(0, 12).map((f) => f.name), activity: d.activity.slice(0, 10),
          say: `${d.name}: ${d.status}${d.progress != null ? `, ${d.progress}% done` : ", no tasks yet"}${d.need ? `. Needs from you: ${clip(d.need, 160)}` : ""}${d.next_date ? `. Next: ${d.next_date.title} on ${d.next_date.date}` : ""}.` }; }
      const ps = ctx.register.list({ filter: filter || null, archived: !!archived });
      return { today: new Date().toISOString().slice(0, 10), count: ps.length, projects: ps.slice(0, 30).map((p) => ({ name: p.name, status: p.status, progress: p.progress, need: p.need, waiting: p.waiting, next: p.next_date, last_activity: p.last_activity })),
        say: ps.length ? ps.slice(0, 6).map((p) => `${p.name}: ${p.status}${p.progress != null ? ` ${p.progress}%` : ""}`).join("; ") : (filter ? `No projects are ${filter}.` : "No projects on the register yet.") };
    },
    project_update: (a) => ctx.register ? ctx.register.update(a || {}) : { error: "The project register is not running on this brain." },
    calendar: async (a) => { if (!ctx.register) return { error: "The calendar is not running on this brain." }; const r = ctx.register.dateOp(a || {});
      const linked = !!(ctx.gcal && ctx.gcal.state().linked);
      if (a && a.action && a.action !== "list") { if (linked && r.ok) ctx.gcal.soon(1500); return linked && r.ok ? { ...r, google: "It will appear in the Hamza calendar in Google within a minute." } : r; }
      const out = { ...r, now: new Date().toString().slice(0, 24), google_linked: linked };
      if (linked) try { out.google_events = await ctx.gcal.events(r.from, r.days); if (out.google_events.length) out.say += ` Google: ${out.google_events.slice(0, 4).map((e) => `${e.date}${e.time ? " " + e.time : ""} ${e.title}`).join("; ")}.`; } catch {}
      return out; },
    morning_brief: async () => { if (!ctx.register) return { error: "The register is not running on this brain." }; const mb = ctx.register.morningBrief({ mark: true });
      if (ctx.gcal && ctx.gcal.state().linked) try { const g = await ctx.gcal.events(mb.date, 1); mb.google_today = g; if (g.length) mb.say += ` On your Google calendar today: ${g.slice(0, 4).map((e) => `${e.time || "all day"} ${e.title}`).join("; ")}.`; } catch {}
      return mb; },
    crew: ({ agent }) => { const a = agentBy(agent); if (!a) return { error: `No agent called ${agent}` }; return crew(a.code); },
    // 30 Nov 2026 (39): extend or stop the 1-minute WhatsApp updates of a task
    task_window: ({ action }) => { const a = String(action || "list").toLowerCase();
      if (!windows.length) return { say: "No task updates are running right now." };
      if (a === "extend") { for (const w of windows) w.deadline += WIN_SPAN;
        const until = new Date(Math.max(...windows.map((w) => w.deadline))).toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" });
        return { say: `Extended 5 minutes. Updates every minute until ${until} Cairo.` }; }
      if (a === "stop") { windows.length = 0; return { say: "Updates stopped. Ask status anytime." }; }
      return { open: windows.map((w) => ({ task: w.task, minutes_left: Math.max(0, Math.round((w.deadline - Date.now()) / 60000)) })) }; },
    // 30 Nov 2026 (39): "search me on YouTube" on WhatsApp. Top videos as links; if YouTube can't be read, a tap-to-search link.
    youtube_search: async ({ query }) => {
      const { youtubeSearch } = await import("./youtube-search.mjs");
      const q = String(query || "").trim(); const link = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
      let r; try { r = await youtubeSearch(q, { limit: 5 }); } catch (e) { r = { error: "YouTube could not be reached." }; }
      if (r.error) return { error: r.error, search_link: link, say: `${r.error} Send this search link as it is: ${link}` };
      return { query: q, results: r.results, say: "Send the top 3 as links, one per message, each with one short line: title, channel, length. Offer the rest if he wants more." }; },
    // 30 Nov 2026 (39): on WhatsApp 39 names any agent, or "team", and gets ONE image back: a one-page report
    // (state, stoppers, what waits on him, numbers, last runs, next move). Facts from the ledger and receipts only.
    agent_report: async (a) => {
      const R = await import("./agent-report.mjs"); const now = Date.now();
      const waitAll = waitingList(), stops = R.blockersAll({ now }), stats = ctx.stats ? ctx.stats() : null;   // read the receipts once, not once per agent
      const one = (ag) => { const c = crew(ag.code, { stats }); const stp = R.groupStoppers(stops.get(ag.code) || []);
        const w = waitAll.filter((x) => x.owners.some((o) => o.startsWith(ag.code + " ")));
        return R.agentModel({ agent: ag, crew: c, stoppers: stp, waiting: w, analysis: a.analysis, now }); };
      const q = String(a.agent || "").trim();
      let model;
      if (!q || /^(all|team|everyone|everybody|the team|the house|house|crew|الكل|كله|كلهم|الفريق|الفريق كله)$/i.test(q)) {
        const rows = ctx.roster.agents.map((ag) => { const m = one(ag);
          return { code: ag.code, name: ag.name, state: m.state, done14: m.numbers.days.reduce((s, x) => s + x, 0), blocked7: m.stoppers.reduce((s, x) => s + x.count, 0), stoppers: m.stoppers }; });
        model = R.teamModel({ rows, waitingCount: waitAll.length, analysis: a.analysis, now });
      } else { const ag = agentBy(q); if (!ag) return { error: `No agent called ${q}`, say: `I don't have an agent called ${q}. Say the name again, or say: team.` }; model = one(ag); }
      const r = await R.makeReport(model, { base: a._base });
      if (r.error) return { error: r.error, say: `${r.error} Here it is in words: ${model.state ? model.name + " is " + model.state.toLowerCase() + ". " : ""}${model.diagnosis} Next: ${model.next}` };
      const url = `${a._base}/d/${r.token}`;
      return { url, image: url + ".png", state: model.state || null, diagnosis: model.diagnosis, next: model.next,
        say: `Report ready. Send this link as it is, in its own message, then one line with the next move: ${url}` }; },
    // v1.5 Tarek, 21 Nov 2026: asks the open screens for a fresh report first, and includes the 3D stage itself (nodes, worlds, overlaps)
    stage_state: async () => { let st = null; try { st = ctx.requestStageState ? await ctx.requestStageState() : (ctx.stageState ? ctx.stageState() : null); } catch { st = ctx.stageState ? ctx.stageState() : null; }
      if (!st || !st.at) return { say: "No stage is open right now, or it has not reported yet." };
      const open = st.panels.filter((p) => p.state !== "hidden"), sn = st.snap || null, parts = [];
      parts.push(open.length ? "Open on the stage: " + open.map((p) => `${p.title}${p.state === "min" ? " (minimised)" : ""}${p.focus ? " (in front)" : ""}`).join(", ") + "." : "No panels are open.");
      if (sn) { if (sn.view && sn.view.scene) parts.push(`Scene: ${sn.view.scene}${sn.view.focus ? `, focused on ${sn.view.focus}` : ""}.`);
        const busy = (sn.nodes || []).filter((n) => n.state && n.state !== "idle"); if (busy.length) parts.push("Agents active: " + busy.map((n) => `${n.code} (${n.state})`).join(", ") + ".");
        if (sn.envs && sn.envs.length) parts.push(`${sn.envs.length} worlds on the stage: ${sn.envs.map((e) => e.name).join(", ")}.`);
        parts.push(sn.overlaps && sn.overlaps.length ? "Overlapping: " + sn.overlaps.map((o) => `${o.a} and ${o.b} (by ${o.overlap_by})`).join("; ") + "." : "No worlds overlap.");
        if (sn.open && sn.open.agent_chat) parts.push(`Chat open with ${sn.open.agent_chat}.`); }
      const age = Math.round((Date.now() - Date.parse(st.at)) / 1000);
      return { ...st, reported_seconds_ago: age, say: parts.join(" ") + (age > 30 ? ` (last report ${age} s ago; the stage may be closed.)` : "") }; },
    inbox: () => { const box = (ctx.inbox || []).slice(0, 8).map((it, i) => it.attachment && it.attachment.text ? { ...it, attachment: { ...it.attachment, text: it.attachment.text.slice(0, i ? 400 : 6000) } } : it); return { items: box, say: box.length ? `${box.length} message${box.length === 1 ? "" : "s"} from Tarek on the stage; newest: ${clip(box[0].text || (box[0].attachment && box[0].attachment.name) || "", 160)}` : "Nothing typed or attached on the stage yet." }; },
    read_prd: ({ part }) => { const prd = ctx.intake && ctx.intake.current(); if (!prd) return { error: "No PRD is attached. Tarek can attach one with the Attach PRD button on the stage." };
      const n = Math.max(0, Number(part) || 0), size = 12000; const chunk = prd.text.slice(n * size, (n + 1) * size);
      return { name: prd.name, handed_to_karsa: prd.handed, part: n, parts: Math.ceil(prd.text.length / size), text: chunk }; },
    list_waiting: () => ({ waiting: waitingList(), changes: [...proposals.values()].filter((p) => p.status === "waiting").map((p) => ({ id: p.id, title: p.title, plan: p.plan || "being prepared" })) }),
    agents: () => ({ agents: ctx.roster.agents.map((a) => `${a.code} ${a.name}: ${a.role}`), subagents: loadWorld().subagents.map((s) => `${s.code} ${s.name} (from ${s.parent}${s.env ? `, ${s.env}` : ""}): ${clip(s.role, 100)}`), environments: loadWorld().environments.map((e) => `${e.name} [${e.id}] (${e.shape || "sphere"}, ${e.palette})${e.workflow ? `, ${e.workflow.length} steps` : ""}${e.procedures ? `, ${e.procedures.length} procedures` : ""}${e.aliases ? `, ${e.aliases.length} alias agents scoped here` : ""}`), skin: loadWorld().skin }),
    give_task: ({ task, agent, email_to, client, project, _channel }) => {
      task = String(task || "").trim(); if (!task) return { error: "The task is empty" };
      if (isSystemQuestion(task)) { ctx.logHamza?.(`Hamza answered a question about the system from the logs, no chain, no research: ${clip(task, 160)}`); return { answered: "system", say: whyStopped() + " " + plainStatus() }; }
      if (isStatusQuestion(task)) { ctx.logHamza?.(`Hamza answered a status question directly, no chain started: ${clip(task, 160)}`); return { answered: "status", say: plainStatus() }; }   // 1 Dec 2026 (fix 5)
      const wa = _channel === "whatsapp"; if (wa) task += "\nSent by Tarek on WhatsApp.";
      if (project) task += `\nProject: ${String(project).slice(0, 80)}`;
      if (client) task += `\nClient: ${client}`; if (email_to) task += `\nEmail to: ${[].concat(email_to).join(", ")}`;
      const sub = agent ? subBy(agent) : null, a = agent ? (sub ? ctx.roster.agents.find((x) => x.code === sub.parent) : agentBy(agent)) : null;
      if (agent && !a) return { error: `No agent called ${agent}. Ask for the agents list.` };
      // v1.6 Tarek, 21 Nov 2026: "give it to Karsa" is a brief, never a Karsa -> Grandy worker job. As a worker Karsa only wrote a plan
      // nobody started (the three-environment build at 09:10 and 09:20). As a brief he plans, his dispatch tool starts the agents,
      // and if he only writes the plan the brain starts it from his lines.
      // 29 Nov 2026 (39: "the unmade agents are not wired"): UNMADE production runs through the UNMADE workflow and its crew
      // (Director, Director's Producer, Casting, Wardrobe, Production Designer, DOP, AD, Post Producer, Producer, Legal), never one agent and Grandy.
      // "continue from U7" starts at that stage with the approved work carried in; generation (Higgsfield) only exists inside that run, and opens only after 39's client script approval at 08 (UNMADE pipeline v2, 4 Dec 2026; ASSUMPTION owner 39: that is the approval he means by "Generation allowed once I approved").
      if (a && !sub && a.code !== "KR" && /\bunmade\b/i.test(`${project || ""} ${task}`) &&
          (/\b(continue|resume|carry on|pick up|go on)\b[^\n]{0,60}\bfrom\b/i.test(task) || (a.code === "EG" && /\b(generat|video|render|higgsfield|shoot)/i.test(task)))) {
        const t2 = /\bfrom\s+(stage\s+|step\s+)?U?\d/i.test(task) ? task : `${task}\nContinue from U7.`;
        ctx.logHamza?.(`Hamza sent this UNMADE job into the UNMADE workflow (asked for ${a.name}): ${t2}`);
        ctx.runBrief({ task: t2, project: project || "UNMADE", client: client || null });
        return { started: "workflow", say: "That runs through the UNMADE crew on the stage, from the stage you named, with the approved work carried in. It stops at the script approval (08) for your approve, and nothing is generated before it; after it the plan is locked and the shots are generated." };
      }
      if (a && a.code === "KR" && !sub) { ctx.logHamza?.(`Hamza gave Karsa this brief: ${task}`); ctx.runBrief({ task, project: project || null, client: client || null });
        return { started: "brief", say: "Karsa has it as a brief: he plans it and the agents he picks start right away. The result comes straight to you, with no audit step." }; }
      const prd = ctx.intake && ctx.intake.current();
      if (!a && prd && !prd.handed) {
        // the attached PRD goes to Karsa with Tarek's answers from the call
        const body = prd.text.length > 40000 ? prd.text.slice(0, 40000) + "\n[PRD continues; full text saved at " + prd.dir + "/PRD.txt]" : prd.text;
        const full = `${task}\n\nThis brief comes with a PRD Tarek attached on the stage: "${prd.name}". Hamza already asked Tarek the open questions; his answers are in the lines above. ` +
          `Karsa: pick the team for it. If the PRD needs a specialist the team does not have, name it in your plan as a sub-agent to copy from the closest agent's workflow; Tarek approves new sub-agents through Hamza before they go live.\n\n--- PRD: ${prd.name} ---\n${body}\n--- END PRD ---`;
        ctx.logHamza?.(`Hamza gave Karsa (PRD "${prd.name}") this brief: ${task}`);
        ctx.runBrief({ task: full, project: project || null, client: client || null }); ctx.intake.handed(clip(task, 300));
        return { started: "brief", prd: prd.name, say: `The PRD and your answers went to Karsa. He is choosing the team now; watch it on the stage.` };
      }
      if (!a) { ctx.logHamza?.(`Hamza gave Karsa (brief, no agent named) this task: ${task}`); ctx.runBrief({ task, project: project || null, client: client || null }); return { started: "brief", say: wa ? "Brief sent to Karsa. The team is working on the stage now; message me 'status' anytime and I'll tell you where it is." : "Brief sent to Karsa. He is choosing the team now; you can watch it on the stage." }; }
      const t = sub ? `You are working as ${sub.name}, a sub-agent copied from your workflow${sub.env ? ` for the ${sub.env} environment` : ""}. Role: ${sub.role}\n\n${task}` : task;
      ctx.logHamza?.(`Hamza gave ${sub ? sub.name : a.name} (${sub ? sub.parent : a.code}) this task: ${t}`);
      const ch = applyAudit({ agents: [a.code, "GD"], task: t, project: project || null, assign: [t, "Audit this work against what done looks like and the locked elements. Pass it or send it back with a written note."] });
      ctx.runChain({ agents: ch.agents, task: t, project: project || null, assign: ch.assign });
      return { started: a.code, audit: ch.audit, say: ch.audit ? `${sub ? sub.name : a.name} is on it, then Grandy checks it (${ch.why}). It will wait for you at the end.` : `${sub ? sub.name : a.name} is on it and delivers straight to you, with no audit in between. You review the final.` };
    },
    ask_agent: async ({ agent, question }) => {
      if (isSystemQuestion(question) || isStatusQuestion(question)) return { answered: "system", say: whyStopped() };   // never to Bolbol or any agent as web research
      const a = agentBy(agent); if (!a) return { error: `No agent called ${agent}` }; if (!String(question || "").trim()) return { error: "The question is empty" };
      ctx.logHamza?.(`Hamza asked ${a.name} (${a.code}) directly: ${question}`);
      const run = ctx.runTask({ agentCode: a.code, task: `Tarek asks you directly. Answer in three sentences or fewer. Do no other work.\n\n${question}`, receiver: "Tarek", chainId: `ASK-${Date.now()}`, step: null });
      const r = await Promise.race([run, new Promise((res) => setTimeout(() => res("timeout"), ctx.STUB ? 5000 : 100000))]);
      if (r === "timeout") return { say: `${a.name} is still thinking. The answer will show on the stage.` };
      if (r) ctx.logHamza?.(`${a.name} (${a.code}) answered Hamza: ${r.output}`);
      return r ? { say: clip(r.output, 900) } : { error: `${a.name} could not answer. Check the blocked list.` };
    },
    // ---------- v1.4 Tarek, 21 Nov 2026: Technical Translator & Educator protocol ----------
    // Hamza translates Tarek's plain-language description into the exact term/file before acting on it, and never
    // dispatches a build task to Wasla/Banna without a Contract Section 4 record (revision, locked elements, done
    // criteria, assumptions) -- that's what these three tools are for.
    kb_lookup: ({ topic }) => {
      const q = String(topic || "").trim(); if (!q) return { error: "Say what you're looking up, in a few words." };
      const qLower = q.toLowerCase(), hits = [];
      for (const file of kbFiles()) {
        let text; try { text = readFileSync(file, "utf8"); } catch { continue; }
        text.split("\n").forEach((line, i) => { if (line.toLowerCase().includes(qLower)) hits.push({ file: path.relative(process.cwd(), file), line: i + 1, text: clip(line.trim(), 220) }); });
      }
      if (!hits.length) return { found: false, say: `Nothing in the KB matches "${q}" yet. Treat this as new ground -- ask Tarek what he means rather than guessing a file or a term.` };
      const top = hits.slice(0, 8);
      return { found: true, matches: top, say: top.slice(0, 3).map((h) => `${h.file}: ${h.text}`).join(" | ") };
    },
    inspect_ui_component: ({ component_name }) => {
      const q = String(component_name || "").trim(); if (!q) return { error: "Say which component, function, selector or uniform to inspect." };
      const qLower = q.toLowerCase(), hits = [];
      for (const dir of [SRC_JS_DIR, SRC_CSS_DIR]) {
        let names; try { names = readdirSync(dir); } catch { continue; }
        for (const name of names) {
          if (!/\.(js|css)$/i.test(name)) continue;
          const fp = path.join(dir, name); let text; try { text = readFileSync(fp, "utf8"); } catch { continue; }
          text.split("\n").forEach((line, i) => { if (line.toLowerCase().includes(qLower)) hits.push({ file: path.relative(process.cwd(), fp), line: i + 1, text: clip(line.trim(), 300) }); });
        }
      }
      if (!hits.length) return { found: false, say: `I don't see "${q}" anywhere in src/js or src/css. Don't describe a fix for it to Tarek as if it already exists -- ask him what he means, or say it needs checking with Wasla/Banna first.` };
      const top = hits.slice(0, 6);
      return { found: true, matches: top, say: top.map((h) => `${h.file}:${h.line}`).join(", ") };
    },
    dispatch_with_contract: ({ agent, task_summary, done_criteria, locked_elements, assumptions, revision }) => {
      const sub = agent ? subBy(agent) : null, a = agent ? (sub ? ctx.roster.agents.find((x) => x.code === sub.parent) : agentBy(agent)) : null;
      if (!a) return { error: `No agent called ${agent}. Ask for the agents list.` };
      const summary = String(task_summary || "").trim(); if (!summary) return { error: "Say what the task is, in one or two sentences." };
      if (a.code === "KR" && !sub) {   // v1.6 a job for Karsa is a brief: he plans and dispatches (see give_task)
        const L = (k, xs) => { xs = [].concat(xs || []).filter(Boolean); return xs.length ? `\n${k}:\n` + xs.map((x) => `- ${x}`).join("\n") : ""; };
        const brief = summary + L("Done criteria", done_criteria) + L("Locked elements (do not change)", locked_elements) + L("Labelled assumptions", assumptions);
        ctx.logHamza?.(`Hamza gave Karsa this brief (with a contract record): ${brief}`); ctx.runBrief({ task: brief });
        return { started: "brief", say: "Karsa has it as a brief with the contract record: he plans it and dispatches the agents right away, with no audit step on the main stage." }; }
      const doneList = [].concat(done_criteria || []).filter(Boolean), lockedList = [].concat(locked_elements || []).filter(Boolean), assumeList = [].concat(assumptions || []).filter(Boolean);
      if (!doneList.length) return { error: "Done criteria are required. Say what counts as finished, as one or more exact, checkable lines." };
      if (!lockedList.length) return { error: "Locked elements are required -- say what must NOT change (palette, fonts, the four master spheres, the approval rule, etc.)." };
      const rev = revision ? String(revision) : "Rev 1 of 1";
      const t = (sub ? `You are working as ${sub.name}, a sub-agent copied from your workflow${sub.env ? ` for the ${sub.env} environment` : ""}. Role: ${sub.role}\n\n` : "") +
        `${summary}\n\nCONTRACT SECTION 4 (for Grandy's audit):\nRevision: ${rev}\nLocked elements (do not change):\n` + lockedList.map((x) => `- ${x}`).join("\n") +
        `\nDone criteria (exact, checkable):\n` + doneList.map((x) => `- ${x}`).join("\n") +
        (assumeList.length ? `\nLabelled assumptions:\n` + assumeList.map((x) => `- ${x}`).join("\n") : "");
      ctx.logHamza?.(`Hamza dispatched ${sub ? sub.name : a.name} (${sub ? sub.parent : a.code}) with a Contract Section 4 job record: ${summary}`);
      const ch = applyAudit({ agents: [a.code, "GD"], task: t, assign: [t, "Audit this work against the written done criteria and the locked elements above. Pass it or send it back with a written note naming exactly what's missing."] });
      ctx.runChain({ agents: ch.agents, task: t, assign: ch.assign });
      return { started: a.code, audit: ch.audit, say: ch.audit ? `${sub ? sub.name : a.name} is on it with a full contract record, then Grandy checks it against the exact done criteria (${ch.why}).` : `${sub ? sub.name : a.name} is on it with a full contract record and delivers straight to you, with no audit in between. You review the final against the done criteria.` };
    },
    roll_call: () => { ctx.runRollCall(); return { say: "Roll call started. All agents will answer, six at a time." }; },
    prepare_approval: ({ chain_id, email_to }) => {
      const list = waitingList(); if (!list.length) return { error: "Nothing is waiting for approval." };
      const w = chain_id ? list.find((x) => x.chain_id === chain_id) : list[0]; if (!w) return { error: `Nothing waiting with id ${chain_id}` };
      const to = email_to ? [].concat(email_to).flatMap((x) => String(x).split(/[,\s;]+/)).filter(Boolean) : w.suggested_email;
      const p = newPending("approve", { chainId: w.chain_id, to });
      return { readback_id: p.token, say: `Approving "${w.task}"${w.pages ? `, ${w.pages} pages` : ""}${to.length ? `, and emailing ${to.join(" and ")}` : ", with no email"}. Say approve to confirm.` };
    },
    confirm_approval: ({ readback_id, owner_words }) => {
      if (!needWords(owner_words)) return { error: "Not approved. Tarek must say the word approve. Yes or ok does not count." };
      const { p, err } = takePending(readback_id, "approve"); if (err) return { error: err };
      if (!ctx.held.has(p.chainId)) return { error: "That item is no longer waiting." };
      ctx.decide({ chainId: p.chainId, decision: "approve", mailTo: p.to.join(", ") });
      log({ tool: "confirm_approval", chain_id: p.chainId, to: p.to, owner_words });
      return { say: `Approved by Tarek.${p.to.length ? ` Emailing ${p.to.join(" and ")} now.` : ""}` };
    },
    // v1.5 Tarek, 21 Nov 2026: send_back never guesses. It used to rerun "whatever is newest" when no chain was named, which sent
    // Banna's 3D tether fix into Wasla's UI chain. Now it needs the agent AND the job, checks the job is that agent's work, and on any
    // mismatch changes nothing and returns every reviewable job with its owners so the right one can be picked.
    send_back: ({ agent_code, job_id, chain_id, note }) => {
      const reviewable = () => [...ctx.held.entries()].reverse().map(([id, h]) => ({ job_id: id, owners: chainOwners(h), task: clip(h.task, 120) }));
      const jid = String(job_id || chain_id || "").trim(), who = String(agent_code || "").trim();
      if (!jid || !who) return { error: "send_back needs both agent_code and job_id. Nothing was sent back. Pick the job from the list.", reviewable: reviewable() };
      const a = agentBy(who); if (!a) return { error: `No agent called ${who}. Nothing was sent back.`, reviewable: reviewable() };
      const h = ctx.held.get(jid); if (!h) return { error: `Job ${jid} is not waiting for review. Nothing was sent back.`, reviewable: reviewable() };
      if (!(h.agents || []).includes(a.code)) return { error: `Job ${jid} is not ${a.name}'s work: it belongs to ${chainOwners(h).join(", ") || "no one on the roster"}. Nothing was sent back. If ${a.name} has work to redo that is not in this list, give it as a new task with dispatch_with_contract.`, reviewable: reviewable() };
      if (!String(note || "").trim()) return { error: "A send-back needs a note." };
      ctx.logHamza?.(`Hamza sent ${a.name}'s job ${jid} back: ${note}`);
      ctx.decide({ chainId: jid, decision: "send_back", note: String(note).trim() });
      return { say: `Sent ${a.name}'s job back with: "${clip(note, 160)}". ${a.name} is reworking it.` };
    },
    propose_change: (a) => propose(a),
    prepare_change: ({ proposal_id }) => {
      const p = proposals.get(String(proposal_id || "")) || [...proposals.values()].reverse().find((x) => x.status === "waiting");
      if (!p || p.status !== "waiting") return { error: "No change is waiting." };
      const pe = newPending("change", { proposalId: p.id });
      return { readback_id: pe.token, say: `Making live: ${p.title}.${p.plan ? ` Plan: ${clip(p.plan, 300)}` : ""} Say approve to make it live.` };
    },
    confirm_change: async ({ readback_id, owner_words }) => {
      if (!needWords(owner_words)) return { error: "Not approved. Tarek must say the word approve." };
      const { p, err } = takePending(readback_id, "change"); if (err) return { error: err };
      const pr = proposals.get(p.proposalId); if (!pr || pr.status !== "waiting") return { error: "That change is no longer waiting." };
      try { await applyProposal(pr); } catch (e) { return { error: "Could not apply: " + String(e.message || e) }; }
      pr.status = "live"; ctx.send({ type: "proposal", id: pr.id, title: pr.title, kind: pr.kind, status: "live" });
      log({ tool: "confirm_change", proposal: pr, owner_words });
      return { say: `Live: ${pr.title}.${pr.kind === "self" ? " It takes effect from the next call." : ""}`, ...(pr.rollback ? { rollback_version: pr.rollback } : {}) };
    },
    round_up: ({ summary, tasks }) => {
      const list = Array.isArray(tasks) ? tasks.slice(0, 8) : [];
      const dir = path.join(ctx.deliverablesRoot, "_sessions"); mkdirSync(dir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16);
      const lines = [`HAMZA SESSION ROUND-UP · ${new Date().toISOString().slice(0, 16).replace("T", " ")}`, "", "SUMMARY", String(summary || "(none given)").trim(), "", "TASKS STARTED"];
      const started = [];
      for (const t of list) { const r = TOOLS.give_task({ task: t.task, agent: t.agent }); lines.push(`- ${t.agent || "Karsa (brief)"}: ${t.task}${r.error ? `  [NOT STARTED: ${r.error}]` : ""}`); if (!r.error) started.push(t.agent || "Karsa"); }
      writeFileSync(path.join(dir, `${stamp}-round-up.txt`), lines.join("\n") + "\n");
      ctx.send({ type: "roundup", summary: clip(summary, 400), started });
      return { say: `Round-up saved. ${started.length ? `Started ${started.length} task${started.length > 1 ? "s" : ""}: ${started.join(", ")}. Watch them on the stage.` : "No tasks were started."}` };
    },
  };

  async function handler(req, res, tool) {
    const done = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); };
    if (!KEY) return done(503, { error: "Hamza is not set up on this Mac (no .cerebro-hamza-key)" });
    const got = Buffer.from(String(req.headers["x-hamza-key"] || ""));
    if (got.length !== KEY.length || !timingSafeEqual(got, KEY)) return done(401, { error: "Not allowed" });
    if (req.method !== "POST") return done(405, { error: "POST only" });
    const fn = TOOLS[tool]; if (!fn) return done(404, { error: `Unknown tool ${tool}` });
    let body = ""; for await (const c of req) { body += c; if (body.length > MAX_BODY) return done(413, { error: "Too large" }); }
    let args = {}; try { args = body ? JSON.parse(body) : {}; } catch { return done(400, { error: "Bad JSON" }); }
    // v1.24 who is talking: the stage, or WhatsApp from Tarek's number. Anyone else is refused before any tool runs.
    const conv = String((args && args.conv) || req.headers["x-hamza-conv"] || ""); if (args) delete args.conv;
    let gate = { ok: true, channel: "unknown" };
    // 27 Nov 2026 (39): a demo number may only ask who it is talking to and receive an idea PDF; every other tool returns the demo guide.
    if (ctx.channels) { gate = await ctx.channels.check(conv); if (!gate.ok) {
      if (!(gate.guest && DEMO_TOOLS.has(tool))) { log({ tool, refused: gate.channel, caller: gate.caller || null, guest: !!gate.guest }); return done(200, gate.guest ? { guest: true, mode: "demo", say: gate.say } : { error: gate.say, say: gate.say, refused: true }); }
      args._guest = true; args._caller = gate.caller || "unknown"; args._say = gate.say; } }
    args._channel = gate.channel; args._conv = conv;
    args._base = "https://" + String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    if (gate.channel === "whatsapp" && !/^(briefing|status|live_steps|task_result|projects|crew|stage_state|inbox|list_waiting|agents|team_audit|last_calls|read_prd|agent_report|youtube_search|task_window)$/.test(tool))
      try { ctx.send({ type: "whatsapp_in", tool, text: clip(args.task || args.title || args.note || args.question || args.summary || args.action || "", 200), project: args.project || null }); } catch {}
    // show Hamza's hand on the stage, pointing at what he is working on
    try { const tgt = args && (args.agent ? (subBy(args.agent) ? ctx.roster.agents.find((x) => x.code === subBy(args.agent).parent) : agentBy(args.agent)) : null);
      ctx.send({ type: "hamza_act", tool, code: tgt ? tgt.code : (tool === "give_task" || tool === "round_up" ? "KR" : null), text: clip(args.task || args.question || args.note || args.name || args.summary || "", 120) }); } catch {}
    try { const out = await fn(args || {}); const { _channel, _conv, ...shown } = args;
      if (tool === "give_task" && gate.channel === "whatsapp" && out && out.started && !out.error) {   // 30 Nov 2026 (39): 1-minute updates, 5-minute window
        openWindow({ task: args.task, code: out.started === "brief" || out.started === "workflow" ? null : out.started });
        if (templateConfig() && out.say) out.say += " I'll update you here every minute for 5 minutes; say extend for 5 more."; } log({ tool, channel: _channel, args: shown, result: out }); return done(200, out); }
    catch (e) { log({ tool, args, error: String(e) }); return done(500, { error: "Hamza tool failed: " + String(e.message || e) }); }
  }
  // In-process door for Karsa's chat (brain.mjs / karsa-ops.mjs). Same tool table, same checks, same receipts; only these tools, never the approvals of deliverables.
  const KARSA_ENV_TOOLS = new Set(["stage_widget", "stage_state", "agents", "list_waiting", "propose_change", "prepare_change", "confirm_change"]);
  async function call(tool, args) {
    if (!KARSA_ENV_TOOLS.has(tool)) return { error: `Karsa may not use ${tool} here.` };
    const a = { ...(args || {}), _channel: "stage_karsa" };
    try { const out = await TOOLS[tool](a); const { _channel, ...shown } = a; log({ tool, via: "karsa_chat", args: shown, result: out }); return out; }
    catch (e) { log({ tool, via: "karsa_chat", error: String(e) }); return { error: "Tool failed: " + String(e.message || e) }; }
  }
  return { handler, onEvent, status: () => plainStatus(), whyStopped: () => whyStopped(), enabled: !!KEY, tools: Object.keys(TOOLS), crew, call, karsaEnvTools: [...KARSA_ENV_TOOLS] };
}
const AGENT_NAME = (ctx, code) => (ctx.roster.agents.find((a) => a.code === code) || {}).name || code;
export const HAMZA_PALETTES = PALETTES;
