// UNMADE v2 (build 4 Dec 2026): generation and charging open only after 39's client script approval at station 08.
// ASSUMPTION (owner 39): "Generation allowed once I approved" (05:53 Cairo, 4 Dec 2026) means the 08 approval (workflow step 12, gate_id SCRIPT).
// MOCK ONLY: Higgsfield is a stubbed fetch with a fake key in a temp folder (part A) or a preloaded fetch stub (part B). Nothing calls Higgsfield and nothing is spent.
// Run from the repo root: node test-unmade-generation.mjs   (part B needs the ws module, i.e. node_modules)
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os"; import path from "node:path"; import { spawn } from "node:child_process";
const ROOT = process.cwd();
let pass = 0, fail = 0; const ok = (n, c, x = "") => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${c ? "" : "  [" + x + "]"}`); };
const wf = JSON.parse(readFileSync(path.join(ROOT, "vendor/env/unmade.workflow.json"), "utf8"));
const HFSRC = path.join(ROOT, "higgsfield.mjs");

// ---------------- part A: the gates in higgsfield.mjs, mock fetch ----------------
const tmp = mkdtempSync(path.join(tmpdir(), "unmade-gen-")); process.chdir(tmp);   // the key file is read from the cwd: a fake one, in a temp folder
const M = await import(HFSRC);
ok("the approval step is the workflow's client script approval (08, gate_id SCRIPT, approval stop)", wf.steps[M.HF_APPROVAL_STEP - 1].gate_id === "SCRIPT" && wf.steps[M.HF_APPROVAL_STEP - 1].gate === "approval" && /^08 The Script:/.test(wf.steps[M.HF_APPROVAL_STEP - 1].title), wf.steps[M.HF_APPROVAL_STEP - 1].title);
ok("the render plan step is 09 The Plan (El Generator) and it is not a stop", /^09 The Plan:.*render plan/.test(wf.steps[M.HF_PLAN_STEP - 1].title) && wf.steps[M.HF_PLAN_STEP - 1].code === "EG" && wf.steps[M.HF_PLAN_STEP - 1].gate !== "approval", wf.steps[M.HF_PLAN_STEP - 1].title);
ok("the generation step is 10 The Shoot: generation (El Generator) and it is not a stop", /^10 The Shoot: generation/.test(wf.steps[M.HF_GEN_STEP - 1].title) && wf.steps[M.HF_GEN_STEP - 1].code === "EG" && wf.steps[M.HF_GEN_STEP - 1].gate !== "approval", wf.steps[M.HF_GEN_STEP - 1].title);
ok("08 comes before the plan, and the plan before generation", M.HF_APPROVAL_STEP < M.HF_PLAN_STEP && M.HF_PLAN_STEP < M.HF_GEN_STEP);
ok("no step-19 approval constant and no Go or draft export", M.HF_GATE_STEP === undefined && M.hfRecordGo === undefined);

const work = path.join(tmp, "work"), rec = path.join(tmp, "receipts"); mkdirSync(work); mkdirSync(rec);
writeFileSync(".cerebro-higgsfield-key", "fakekey123:fakesecret456\n");
let calls = [];
globalThis.fetch = async (url, o = {}) => {   // the whole of "Higgsfield": every call is counted, nothing leaves the process
  const u = String(url); calls.push({ method: o.method || "GET", url: u });
  const J = (st, j) => ({ status: st, ok: st < 300, headers: { get: () => null }, json: async () => j, arrayBuffer: async () => new TextEncoder().encode("PNGDATA").buffer });
  if (u.includes("/estimate/")) return J(200, { usd: "0.02" });
  if (u.startsWith("https://cdn.example.com/")) return J(200, {});
  if (o.method === "POST") return J(200, { status: "queued", request_id: "11111111-1111-4111-8111-111111111111", status_url: "https://api.higgsfield.ai/requests/11111111-1111-4111-8111-111111111111/status" });
  return J(200, { status: "completed", images: [{ url: "https://cdn.example.com/a.png" }], expires_at: "2026-12-06T00:00:00Z" });
};
const posts = () => calls.filter((c) => c.method === "POST" && !c.url.includes("/estimate/")).length;
const shots = [{ shot_id: "S1", still_prompt: "Cairo street at dusk", model: "z-image/turbo", settings: { resolution: "1k", aspect_ratio: "16:9" }, estimated_cost_usd: 0.02 }, { shot_id: "S2", still_prompt: "Egyptian woman, 30s, studio light", model: "z-image/turbo", settings: { resolution: "1k", aspect_ratio: "16:9" }, estimated_cost_usd: 0.02 }];
const plan = (c, cap = 0.5) => { const d = M.hfRunDir(work, c); mkdirSync(d, { recursive: true }); writeFileSync(path.join(d, "render-plan.json"), JSON.stringify({ cap_usd: cap, shots })); };
const receipt = (c, step, decision = "approved") => writeFileSync(path.join(rec, `APPROVAL-${c}-step${step}.json`), JSON.stringify({ chain_id: c, decision, step, by: "Tarek" }));
const ctx = (chainId, extra = {}) => ({ chainId, env: "UNMADE", workRoot: work, receipts: rec, pollStartMs: 1, pollTimeoutMs: 400, ...extra });
const A = { chainId: "CH-1", workRoot: work, receipts: rec };
let r;

// 1. no 08 approval -> refused everywhere, no network at all
plan("CH-1");
r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("WITHOUT the 08 approval: generation is refused", r.status === "refused" && /script \(08\)/.test(r.line), r.line);
ok("WITHOUT the 08 approval: the plan cannot be locked", M.hfSnapshotPlan(A).ok === false && /script \(08\)/.test(JSON.parse(readFileSync(path.join(rec, "SPEND-CH-1.json"), "utf8")).why));
ok("WITHOUT the 08 approval: hfScriptApproved is false, hfState.approved is false, nothing remains to run", M.hfScriptApproved(A) === false && M.hfState(A).approved === false && M.hfRemainingShots(A) === null);
r = await M.hfRunRemaining(ctx("CH-1")); ok("WITHOUT the 08 approval: the run-the-rest path generates nothing", r.ok === false && r.done.length === 0);
ok("WITHOUT the 08 approval: no call reached Higgsfield (no estimate, no submit)", calls.length === 0, JSON.stringify(calls));

// 2. other approvals do not open it
receipt("CH-1", 19); r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("the old step-19 approval does not open generation", r.status === "refused" && calls.length === 0, r.line);
receipt("CH-1", 12, "sent_back"); r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("a step-12 receipt that is not 'approved' does not open generation", r.status === "refused" && calls.length === 0, r.line);
receipt("CH-1", 20); r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("an approval at step 20 does not open generation", r.status === "refused" && calls.length === 0, r.line);
writeFileSync(path.join(rec, "APPROVAL-CH-1-step12.json"), JSON.stringify({ chain_id: "CH-1", decision: "approved", step: 19 })); r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("a step-12 file whose own step field is not 12 does not open generation", r.status === "refused" && calls.length === 0, r.line);

// 3. with the 08 approval -> allowed (and the other gates still apply)
receipt("CH-1", 12);
ok("WITH the 08 approval: hfScriptApproved is true", M.hfScriptApproved(A) === true && M.hfState(A).approved === true);
r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("WITH the 08 approval but no locked plan: still refused (plan lock is a separate gate)", r.status === "refused" && /no render plan locked/.test(r.line) && calls.length === 0, r.line);
ok("WITH the 08 approval: the plan locks", M.hfSnapshotPlan(A).ok === true);
r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("WITH the 08 approval: generation is allowed (first shot, no draft, no Go)", r.ok === true && r.mode === "final" && posts() === 1, r.line);
r = await M.hfRunRemaining(ctx("CH-1")); ok("WITH the 08 approval: the rest of the plan is generated with no Go", r.ok === true && r.done.join() === "S2" && posts() === 2, JSON.stringify(r));
ok("WITH the 08 approval: both shots are on disk and in the cost log, nothing left to run", existsSync(path.join(M.hfRunDir(work, "CH-1"), "S1-final.png")) && existsSync(path.join(M.hfRunDir(work, "CH-1"), "S2-final.png")) && M.hfRemainingShots(A).length === 0);

// 4. approval taken away (a sent-back script) -> closed again; other environments stay refused
rmSync(path.join(rec, "APPROVAL-CH-1-step12.json"));
r = await M.hfGenerate({ shot_id: "S2" }, ctx("CH-1")); ok("approval removed (script sent back): refused again", r.status === "refused" && /script \(08\)/.test(r.line), r.line);
plan("CH-2"); receipt("CH-2", 12); ok("CH-2 plan locks with its own 08 approval", M.hfSnapshotPlan({ ...A, chainId: "CH-2" }).ok === true);
const before = calls.length; r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-2", { env: "ELBATRON" })); ok("other environments: refused even with the 08 approval", r.status === "refused" && /not an UNMADE/.test(r.line) && calls.length === before, r.line);
r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1b")); ok("a different run has no approval of its own: refused", r.status === "refused" && calls.length === before, r.line);
process.chdir(ROOT); rmSync(tmp, { recursive: true, force: true });

// ---------------- part B: the brain, end to end, stub agents and a stubbed fetch ----------------
let WebSocket = null; try { ({ default: WebSocket } = await import("ws")); } catch {}
if (!WebSocket) console.log("SKIP  part B (the brain end to end) needs the ws module: run npm install, or link node_modules");
else if (existsSync(".cerebro-higgsfield-key")) console.log("SKIP  part B: a real .cerebro-higgsfield-key is present in this folder; this test never overwrites or uses it");
else {
  const T = mkdtempSync(path.join(tmpdir(), "unmade-gen-brain-")), DELIV = path.join(T, "deliv"), WORK = path.join(T, "ws"), FLOG = path.join(T, "fetch.log");
  mkdirSync(DELIV); mkdirSync(WORK);
  const WORLD = path.join(T, "world.json"); writeFileSync(WORLD, JSON.stringify({ skin: "atrium", environments: [{ id: "unmade", name: "UNMADE", palette: "jade", purpose: "test" }], subagents: [] }));
  writeFileSync(path.join(T, "stub-fetch.mjs"), `import { appendFileSync } from "node:fs";
globalThis.fetch = async (url, o = {}) => { const u = String(url), m = o.method || "GET"; appendFileSync(${JSON.stringify(FLOG)}, m + " " + u + "\\n");
  const J = (st, j) => ({ status: st, ok: st < 300, headers: { get: () => null }, json: async () => j, arrayBuffer: async () => new TextEncoder().encode("PNGDATA").buffer });
  if (u.includes("/estimate/")) return J(200, { usd: "0.02" }); if (u.startsWith("https://cdn.example.com/")) return J(200, {});
  if (m === "POST") return J(200, { status: "queued", request_id: "22222222-2222-4222-8222-222222222222", status_url: "https://api.higgsfield.ai/requests/22222222-2222-4222-8222-222222222222/status" });
  return J(200, { status: "completed", images: [{ url: "https://cdn.example.com/a.png" }], expires_at: "2026-12-06T00:00:00Z" }); };\n`);
  // the credit check reads balances from ./receipts; keep whatever is there and put it back
  mkdirSync("receipts", { recursive: true });
  const BAL = "receipts/CREDIT-BALANCES.json", PRC = "receipts/CREDIT-PRICES.json", keep = {};
  for (const f of [BAL, PRC]) keep[f] = existsSync(f) ? readFileSync(f) : null;
  writeFileSync(BAL, JSON.stringify({ higgsfield: 1500, lovart: null, source: "test" })); writeFileSync(PRC, JSON.stringify({ "z-image/turbo": 0.125 }));
  writeFileSync(".cerebro-higgsfield-key", "fakekey123:fakesecret456\n");   // fake, removed at the end; the stub fetch never leaves the process
  const PLAN = JSON.stringify({ cap_usd: null, shots: [{ shot_id: "G1", still_prompt: "Cairo street at dusk", model: "z-image/turbo", settings: { resolution: "1k", aspect_ratio: "16:9" }, estimated_cost_usd: 0.02, estimated_credits: 0.125 }, { shot_id: "G2", still_prompt: "Studio portrait", model: "z-image/turbo", settings: { resolution: "1k", aspect_ratio: "16:9" }, estimated_cost_usd: 0.02, estimated_credits: 0.125 }] });
  const stubPath = path.join(T, "stub-fetch.mjs");
  const run = async (port, task, onStart) => {
    const brain = spawn("node", ["--import", stubPath, "brain.mjs"], { env: { ...process.env, CEREBRO_STUB: "1", CEREBRO_HF_TEST: "1", CEREBRO_HF_TEST_PLAN: PLAN, MIZAN_ENABLED: "1", PORT: String(port), CEREBRO_DELIVERABLES: DELIV, CEREBRO_WORLD_FILE: WORLD, CEREBRO_HAMZA_KEY: "k",
      CEREBRO_HAMZA_KEY_FILE: path.join(T, "nk" + port), CEREBRO_VOICE_KEY_FILE: path.join(T, "nv"), HAMZA_GCAL_FILE: path.join(T, "ng"), HAMZA_WHATSAPP_OWNER_FILE: path.join(T, "no"), CEREBRO_WORK: WORK, CEREBRO_DRIVE_DIR: path.join(T, "nodrive") } });
    let log = ""; brain.stdout.on("data", (b) => (log += b)); brain.stderr.on("data", (b) => (log += b));
    for (let i = 0; i < 80 && !/listening on/.test(log); i++) await new Promise((r) => setTimeout(r, 250));
    await new Promise((r) => setTimeout(r, 800));
    const ev = [], ws = new WebSocket(`ws://127.0.0.1:${port}`); await new Promise((r) => ws.on("open", r)); ws.on("message", (m) => ev.push(JSON.parse(m)));
    const waitFor = async (fn, ms = 90000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const e = ev.find(fn); if (e) return e; await new Promise((r) => setTimeout(r, 150)); } console.log("INFO  nothing matched in " + ms + " ms; brain log tail:\n" + log.split("\n").slice(-25).join("\n")); return null; };
    return { brain, ws, ev, waitFor, log: () => log, send: (o) => ws.send(JSON.stringify(o)), done() { try { ws.close(); } catch {} brain.kill(); } };
  };
  const fetchLog = () => (existsSync(FLOG) ? readFileSync(FLOG, "utf8") : "");
  const submits = () => fetchLog().split("\n").filter((l) => /^POST https:\/\/api\.higgsfield\.ai\/(?!estimate)/.test(l)).length;
  try {
    // B1: a normal v2 run: holds at 01, 07, 08, 12; generation only after the 08 approve
    const b = await run(8957, "Video campaign from scratch for a test brand", null);
    b.send({ type: "brief", task: "Video campaign from scratch for a test brand", project: "UNMADE" });
    const h1 = await b.waitFor((e) => e.type === "hold" && e.gate, 40000); const id = h1 && h1.chainId;
    ok("B1 the run holds at the first stop (01 The Deal)", h1 && h1.atStep === 1);
    const holds = () => b.ev.filter((e) => e.type === "hold" && e.gate && e.chainId === id).map((e) => e.atStep);
    b.send({ type: "decision", chainId: id, decision: "approve" }); await b.waitFor((e) => e.type === "hold" && e.atStep === 9);
    b.send({ type: "decision", chainId: id, decision: "approve" }); const h12 = await b.waitFor((e) => e.type === "hold" && e.atStep === 12);
    ok("B1 the run holds at step 12 (08 The Script, client approval)", !!h12);
    ok("B1 BEFORE the 08 approve: no plan lock, no generated file, no call to Higgsfield", !existsSync(`receipts/SPEND-${id}.json`) && !b.ev.some((e) => e.type === "gen_output") && fetchLog() === "", fetchLog());
    b.send({ type: "decision", chainId: id, decision: "approve" });
    const h25 = await b.waitFor((e) => e.type === "hold" && e.atStep === 25, 240000);
    if (!h25) console.log("INFO  fetch calls seen by the stub:\n" + fetchLog());
    ok("B1 AFTER the 08 approve the run goes on by itself to the delivery stop (25), with no stop at 19 or 20", !!h25 && holds().join() === "1,9,12,25", holds().join());
    const outs = b.ev.filter((e) => e.type === "gen_output");
    ok("B1 AFTER the 08 approve: both planned shots are generated, no draft, no Go", outs.length === 2 && outs.every((e) => e.mode === "final") && submits() === 2, `${outs.length} outputs, ${submits()} submits`);
    const ap12 = existsSync(`receipts/APPROVAL-${id}-step12.json`) ? JSON.parse(readFileSync(`receipts/APPROVAL-${id}-step12.json`, "utf8")) : null, sp = existsSync(`receipts/SPEND-${id}.json`) ? JSON.parse(readFileSync(`receipts/SPEND-${id}.json`, "utf8")) : null;
    ok("B1 the 08 approval receipt exists and the plan lock is ok; there is no step-19 or step-20 approval receipt", ap12 && ap12.decision === "approved" && sp && sp.ok === true && !existsSync(`receipts/APPROVAL-${id}-step19.json`) && !existsSync(`receipts/APPROVAL-${id}-step20.json`));
    ok("B1 the credit check passed on its own (no stop)", b.ev.some((e) => e.type === "credit_gate" && e.state === "passed") && !b.ev.some((e) => e.type === "credit_gate" && e.state === "needs_39"));
    ok("B1 a Go message is answered with 'no Go step', and nothing more is generated", await (async () => { const n = submits(); b.send({ type: "gen_go", chainId: id }); const e = await b.waitFor((x) => x.type === "error" && /no Go step/.test(x.message || ""), 5000); return !!e && submits() === n; })());
    b.done();
    // B2: a run that starts after 08 (continue from step 13) has no 08 approval on its own chain: nothing is locked or generated
    rmSync(FLOG, { force: true });
    const c = await run(8958, "x", null);
    c.send({ type: "brief", task: "Continue from step 13 on the UNMADE video campaign for a test brand", project: "UNMADE" });
    const c25 = await c.waitFor((e) => e.type === "hold" && e.atStep === 25, 240000);
    const cid = c25 && c25.chainId;
    ok("B2 a run started after 08 reaches its end stop", !!c25);
    ok("B2 WITHOUT the 08 approval on that run: the plan is not locked, nothing is generated, no call to Higgsfield", !!cid && !existsSync(`receipts/SPEND-${cid}.json`) && !c.ev.some((e) => e.type === "gen_output") && fetchLog() === "", fetchLog());
    ok("B2 the brain says why", /has not approved the script \(08\)/.test(c.log()));
    c.done();
  } finally {
    rmSync(".cerebro-higgsfield-key", { force: true });
    for (const f of [BAL, PRC]) { if (keep[f]) writeFileSync(f, keep[f]); else rmSync(f, { force: true }); }
    rmSync(T, { recursive: true, force: true });
  }
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
