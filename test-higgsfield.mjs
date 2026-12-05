// Tests for higgsfield.mjs with a mocked Higgsfield (no network, no spend). Run in its own temp dir:  node test-higgsfield.mjs
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os"; import path from "node:path";
const SRC = path.resolve(path.dirname(new URL(import.meta.url).pathname), "higgsfield.mjs");
const tmp = mkdtempSync(path.join(tmpdir(), "hf-")); process.chdir(tmp);   // the key file is read from the current folder, so the test never touches the real one
const M = await import(SRC);
const work = path.join(tmp, "work"), rec = path.join(tmp, "receipts"); mkdirSync(work); mkdirSync(rec);
let pass = 0, fail = 0; const ok = (n, c, x = "") => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${c ? "" : "  " + x}`); };
const ctx = (chainId, extra = {}) => ({ chainId, env: "UNMADE", workRoot: work, receipts: rec, pollStartMs: 1, pollTimeoutMs: 400, ...extra });
const plan = (cap, shots) => { const d = M.hfRunDir(work, shots.chain); mkdirSync(d, { recursive: true }); writeFileSync(path.join(d, "render-plan.json"), JSON.stringify({ cap_usd: cap, shots: shots.list })); };
const approve = (c, step = 12) =>   // 4 Dec 2026: 39's script approval (08) is workflow step 12; there is no step-19 approval any more
   writeFileSync(path.join(rec, `APPROVAL-${c}-step${step}.json`), JSON.stringify({ chain_id: c, decision: "approved", step }));
const shots = [{ shot_id: "S1", still_prompt: "Egyptian woman, 30s, studio light", model: "z-image/turbo", settings: { resolution: "1k", aspect_ratio: "16:9" }, estimated_cost_usd: 0.02, draft_estimated_cost_usd: 0.02 }, { shot_id: "S2", still_prompt: "Cairo street at dusk", model: "z-image/turbo", settings: { resolution: "1k" }, estimated_cost_usd: 0.02 }];
// mock Higgsfield
let mode = "ok", calls = [], estUsd = "0.02";
globalThis.fetch = async (url, o = {}) => {
  const u = String(url); calls.push({ method: o.method || "GET", url: u, auth: (o.headers || {}).Authorization });
  const J = (st, j, h = {}) => ({ status: st, ok: st < 300, headers: { get: (k) => h[k.toLowerCase()] || null }, json: async () => j, arrayBuffer: async () => new TextEncoder().encode("PNGDATA").buffer });
  if (u.includes("/estimate/")) return mode === "nocredits-est" ? J(403, { detail: "Insufficient balance" }) : J(200, { usd: estUsd });
  if (u.startsWith("https://cdn.example.com/")) return J(200, {});
  if (o.method === "POST") { if (mode === "nocredits") return J(403, { detail: "Insufficient balance" }); return J(200, { status: "queued", request_id: "11111111-1111-4111-8111-111111111111", status_url: "https://api.higgsfield.ai/requests/11111111-1111-4111-8111-111111111111/status" }, { "x-correlation-id": "corr-1" }); }
  if (mode === "hang") return J(200, { status: "in_progress" });
  if (mode === "fail") return J(200, { status: "failed", error: "Generation failed" });
  return J(200, { status: "completed", images: [{ url: "https://cdn.example.com/a.png" }], expires_at: "2026-12-06T00:00:00Z" });
};
const lock = (c) => M.hfSnapshotPlan({ chainId: c, workRoot: work, receipts: rec });
const events = []; const nt = (e) => events.push(e);
let r;
r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1", { env: "ELBATRON" })); ok("refuses when the run is not UNMADE", r.status === "refused" && /not an UNMADE/.test(r.line), r.line);
r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("refuses before the script (08) is approved", r.status === "refused" && /script \(08\)/.test(r.line), r.line);
approve("CH-1", 19); r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("a step-19 approval no longer opens generation", r.status === "refused" && /script \(08\)/.test(r.line), r.line);
approve("CH-1", 18); r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("approval of a different step does not count", r.status === "refused", r.line);
approve("CH-1"); r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-1")); ok("refuses when no plan was locked", r.status === "refused" && /no render plan locked/.test(r.line), r.line);
plan(0.05, { chain: "CH-0", list: shots }); ok("plan is not locked without the script (08) approval", lock("CH-0").ok === false && /script \(08\)/.test(JSON.parse(readFileSync(path.join(rec, "SPEND-CH-0.json"), "utf8")).why));
plan(0, { chain: "CH-2", list: shots }); approve("CH-2"); ok("plan without a cap is not locked", lock("CH-2").ok === false);
plan(0.05, { chain: "CH-3", list: shots }); approve("CH-3"); ok("plan with a cap is locked", lock("CH-3").ok === true);
r = await M.hfGenerate({ shot_id: "S9" }, ctx("CH-3")); ok("refuses a shot not in the approved plan", r.status === "refused" && /not in the approved/.test(r.line), r.line);
const before = calls.length; r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-3")); ok("no key: BLOCKED in one line, no network call", r.status === "BLOCKED" && /no Higgsfield key/.test(r.line) && calls.length === before && !/\n/.test(r.line), r.line);
writeFileSync(".cerebro-higgsfield-key", "keyid12345:secretvalue99\n");
r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-3", { notify: nt })); ok("shot 1 generated as soon as the script is approved (no draft, no go)", r.ok && r.mode === "final" && !/go/i.test(r.line), r.line);
const d3 = M.hfRunDir(work, "CH-3"), log3 = JSON.parse(readFileSync(path.join(d3, "cost-log.json"), "utf8"));
ok("file saved in the run folder", existsSync(path.join(d3, "S1-final.png")) && existsSync(path.join(d3, "S1-final.png.json")));
ok("cost log has prompt, model, settings, estimated and billed cost", log3[0].prompt && log3[0].model === "z-image/turbo" && log3[0].settings.resolution === "1k" && log3[0].estimated_cost_usd === 0.02 && log3[0].billed_cost_usd === 0.02 && log3[0].label === "AI-generated", JSON.stringify(log3[0]));
ok("key sent in the Authorization header, never in the log file", calls.some((c) => c.auth === "Key keyid12345:secretvalue99") && !readFileSync(path.join(d3, "cost-log.json"), "utf8").includes("secretvalue99"));
ok("stage was notified of the output", events.some((e) => e.type === "gen_output" && e.rel === "generations/CH-3/S1-final.png"));
ok("there is no go or draft export any more", M.hfRecordGo === undefined && M.HF_GATE_STEP === undefined);
estUsd = "0.03"; r = await M.hfGenerate({ shot_id: "S2" }, ctx("CH-3")); ok("live price above the approved estimate is refused", r.status === "refused" && /above the/.test(r.line), r.line);
estUsd = "0.02"; r = await M.hfGenerate({ shot_id: "S2" }, ctx("CH-3")); ok("shot 2 generates under the cap", r.ok && r.mode === "final", r.line);
ok("hfRemainingShots is empty once every planned shot is generated", M.hfRemainingShots({ chainId: "CH-3", workRoot: work, receipts: rec }).length === 0);
r = await M.hfGenerate({ shot_id: "S2" }, ctx("CH-3")); ok("the same shot is not generated twice", r.status === "refused", r.line);
// cap
plan(0.03, { chain: "CH-4", list: shots }); approve("CH-4"); lock("CH-4");
await M.hfGenerate({ shot_id: "S1" }, ctx("CH-4"));
r = await M.hfGenerate({ shot_id: "S2" }, ctx("CH-4")); ok("refuses when spent + shot goes over the cap", r.status === "refused" && /over the approved cap/.test(r.line), r.line);
// plan tampering
plan(9, { chain: "CH-5", list: shots }); approve("CH-5"); lock("CH-5"); plan(999, { chain: "CH-5", list: shots });
r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-5")); ok("plan edited after approval is refused", r.status === "refused" && /changed after it was locked/.test(r.line), r.line);
// failures
plan(9, { chain: "CH-6", list: shots }); approve("CH-6"); lock("CH-6");
mode = "nocredits"; r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-6")); ok("out of credits: BLOCKED one line, billed 0", r.status === "BLOCKED" && /out of credits/.test(r.line) && JSON.parse(readFileSync(path.join(M.hfRunDir(work, "CH-6"), "cost-log.json"), "utf8"))[0].billed_cost_usd === 0, r.line);
mode = "nocredits-est"; r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-6")); ok("price check refused by Higgsfield: BLOCKED", r.status === "BLOCKED", r.line);
mode = "fail"; r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-6")); ok("Higgsfield failure: BLOCKED, not charged, no file", r.status === "BLOCKED" && /failed/.test(r.line) && !existsSync(path.join(M.hfRunDir(work, "CH-6"), "S1-final.png")), r.line);
mode = "hang"; r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-6")); ok("timeout: BLOCKED, nothing claimed", r.status === "BLOCKED" && /timed out/.test(r.line), r.line);
mode = "ok"; r = await M.hfGenerate({ shot_id: "S1" }, ctx("CH-6")); ok("an unresolved request blocks further spend", r.status === "refused" && /unresolved/.test(r.line), r.line);
ok("only the documented image models are allowed", Object.keys(M.HF_IMAGE_MODELS).length === 3 && M.hfCanUse("mcp__higgsfield__higgsfield_generate") && !M.hfCanUse("Bash"));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
