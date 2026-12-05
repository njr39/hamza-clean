// El Generator's only generation tool: higgsfield_generate. In-process, schema-bound, gated on the server side, like MIZAN's tools.
// Documented API only (docs.higgsfield.ai, read 29 Nov 2026): base https://api.higgsfield.ai, header "Authorization: Key ID:SECRET",
// POST /<endpoint id> with Idempotency-Key -> request_id, GET /requests/{id}/status (queued, in_progress, completed, failed, nsfw, canceled),
// POST /estimate/<endpoint id> -> {"usd": "..."}. Failed and nsfw requests are not charged. Files are kept 7 days: we download at once.
// The key is read from .cerebro-higgsfield-key (written by npm run higgsfield-key). It is never logged, printed or returned.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";

export const HF_SERVER = "higgsfield", HF_TOOL = "higgsfield_generate";
export const HF_ALLOWED = new Set([`mcp__${HF_SERVER}__${HF_TOOL}`]);
export const hfCanUse = (toolName) => HF_ALLOWED.has(toolName);   // El Generator may call this one tool and nothing else from this server
export const HF_BASE = "https://api.higgsfield.ai";
// UNMADE pipeline v2 (4 Dec 2026), vendor/env/unmade.workflow.json. ASSUMPTION (owner 39): the approval 39 means by "Generation allowed once I approved"
// (05:53 Cairo, 4 Dec 2026) is the client script approval at station 08 (workflow step 12, gate_id SCRIPT). Generation and charging open only after it.
// There is no spend stop, no step-19 approval, no draft clip and no second go any more. test-unmade-generation.mjs checks these numbers against the workflow file.
export const HF_APPROVAL_STEP = 12;   // 08 The Script: script and copy EN/AR, client approval (gate_id SCRIPT, KT). The only approval generation needs
export const HF_PLAN_STEP = 19;   // 09 The Plan: production package, render plan and Master PPM (El Generator writes render-plan.json; no stop here)
export const HF_GEN_STEP = 20;   // 10 The Shoot: generation (El Generator; the brain then generates every planned shot, no Go)
// Image text-to-image endpoints whose request schema was read in the official docs (docs.higgsfield.ai/docs/models/<name>/...). Nothing else is called.
export const HF_IMAGE_MODELS = {
  "z-image/turbo": { name: "Z-Image Turbo", doc: "https://docs.higgsfield.ai/docs/models/z-image-turbo/generate.md" },
  "higgsfield-ai/soul/v2/standard": { name: "SOUL V2", doc: "https://docs.higgsfield.ai/docs/models/soul-2/generate.md" },
  "recraft/v4.1/text-to-image": { name: "Recraft V4.1 (1K)", doc: "https://docs.higgsfield.ai/docs/models/recraft-v4-1/text-to-image.md" },
};
const KEYFILE = ".cerebro-higgsfield-key";
const BODY_KEYS = new Set(["resolution", "aspect_ratio", "seed", "enhance_prompt", "batch_size", "prompt_extend", "output_format"]);   // documented scalar settings only
const sha = (b) => createHash("sha256").update(b).digest("hex");
const rd = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
const money = (n) => "$" + (Math.round(n * 10000) / 10000);

export function hfKey() { try { const k = readFileSync(KEYFILE, "utf8").trim(); return /^[^:\s]{6,}:[^\s]{6,}$/.test(k) ? k : null; } catch { return null; } }
const scrub = (s, key) => { let t = String(s || ""); if (key) for (const p of [key, ...key.split(":")]) if (p && p.length > 5) t = t.split(p).join("[key]"); return t.slice(0, 300); };

// ---- the render plan, locked after 09 The Plan and only once 39 has approved the script (08) --------------------------------------------------------------
export const hfRunDir = (workRoot, chainId) => path.join(workRoot, "generations", chainId);
const spendFile = (receipts, chainId) => path.join(receipts, `SPEND-${chainId}.json`);
const approvalFile = (receipts, chainId) => path.join(receipts, `APPROVAL-${chainId}-step${HF_APPROVAL_STEP}.json`);
// True only when 39's approval of the script (08) is on file for this run: decision "approved" and the receipt's step is the 08 approval step.
export function hfScriptApproved({ chainId, receipts }) { const ap = rd(approvalFile(receipts, chainId)); return !!(ap && ap.decision === "approved" && Number(ap.step) === HF_APPROVAL_STEP); }

// Called by the brain once 09 The Plan has written render-plan.json. Refuses unless 39 approved the script (08). Copies render-plan.json into a receipt with its hash, so what runs is exactly the plan on file.
export const HF_CAP_MAX = 500;   // 1 Dec 2026: the largest cap (USD) a run accepts; a bigger number is a typo or needs a decision outside this tool
export function hfSnapshotPlan({ chainId, workRoot, receipts, cap: capIn }) {
  const src = path.join(hfRunDir(workRoot, chainId), "render-plan.json"), plan = rd(src);
  const snap = { chain_id: chainId, step: HF_PLAN_STEP, approval_step: HF_APPROVAL_STEP, approved_at: new Date().toISOString(), source: path.relative(workRoot, src) };
  const bad = (why) => { writeFileSync(spendFile(receipts, chainId), JSON.stringify({ ...snap, ok: false, why }, null, 2)); return { ok: false, why }; };
  if (!plan) return bad("no render plan was saved for this run");
  if (!hfScriptApproved({ chainId, receipts })) return bad("39 has not approved the script (08) on this run");
  // El Generator writes the plan without a cap (it cannot know it). The cap comes from the credit check (10% of the account's credits) or from 39;
  // it is checked, written into render-plan.json, and only then is the plan locked (hashed).
  if (capIn != null && capIn !== "") {
    const c = Number(capIn);
    if (!Number.isFinite(c) || c <= 0) return bad("the cap must be a number above zero (USD)");
    if (c > HF_CAP_MAX) return bad(`the cap is above the ${HF_CAP_MAX} USD limit`);
    plan.cap_usd = c; plan.cap_set_by = "the cap on this run (the credit check, or 39 when it asked)"; plan.cap_set_at = snap.approved_at;
    try { writeFileSync(src, JSON.stringify(plan, null, 2)); } catch (e) { return bad("could not save the cap into the render plan"); }
  }
  const cap = Number(plan.cap_usd);
  const nShots = (Array.isArray(plan.shots) ? plan.shots : []).filter((s) => String((s && (s.shot_id ?? s.id)) ?? "").trim()).length;
  if (!nShots) return bad("the render plan has no shots");
  if (!(cap > 0)) return bad("the render plan has no cap (USD) yet");
  if (cap > HF_CAP_MAX) return bad(`the cap is above the ${HF_CAP_MAX} USD limit`);
  const shots = (Array.isArray(plan.shots) ? plan.shots : []).map((s) => ({
    shot_id: String(s.shot_id ?? s.id ?? "").trim(), prompt: String(s.still_prompt || s.prompt || "").trim(), model: String(s.model || "").trim(),
    settings: s.settings && typeof s.settings === "object" ? s.settings : {},
    estimated_cost_usd: s.estimated_cost_usd == null ? null : Number(s.estimated_cost_usd),
  })).filter((s) => s.shot_id);
  if (!shots.length) return bad("the render plan has no shots");
  writeFileSync(spendFile(receipts, chainId), JSON.stringify({ ...snap, ok: true, plan_sha256: sha(readFileSync(src)), cap_usd: cap, shots }, null, 2));
  return { ok: true, shots: shots.length, cap };
}

// After 10 The Shoot, the brain runs El Generator's tool for every planned shot that is not generated yet, one at a time, through the same
// gates (UNMADE, script approval 08, locked plan hash, cap, cost log). It stops at the first refusal or block and says why. Nothing here bypasses a gate.
export function hfRemainingShots({ chainId, workRoot, receipts }) {
  const spend = rd(spendFile(receipts, chainId)); if (!spend || !spend.ok) return null;
  const log = rd(path.join(hfRunDir(workRoot, chainId), "cost-log.json")) || [];
  return spend.shots.map((s) => s.shot_id).filter((id) => !log.some((e) => e.shot_id === id && e.status === "completed"));
}
export async function hfRunRemaining(ctx) {
  const ids = hfRemainingShots(ctx); if (!ids) return { ok: false, why: "there is no locked render plan on this run", done: [], failed: null };
  const done = [];
  for (const id of ids) { const r = await hfGenerate({ shot_id: id }, ctx); if (!r.ok) return { ok: false, why: String(r.line || r.status || "refused").replace(/^(Refused|BLOCKED): /, ""), done, failed: id }; done.push(id); }
  return { ok: true, done };
}
export function hfState({ chainId, workRoot, receipts }) {   // read-only, for the stage
  const log = rd(path.join(hfRunDir(workRoot, chainId), "cost-log.json")) || [], spend = rd(spendFile(receipts, chainId));
  const spent = log.reduce((a, e) => a + (e.status === "completed" ? Number(e.billed_cost_usd) || 0 : 0), 0);
  return { chainId, approved: hfScriptApproved({ chainId, receipts }), plan: !!(spend && spend.ok), cap_usd: spend && spend.ok ? spend.cap_usd : null, spent_usd: spent, files: log.filter((e) => e.status === "completed").map((e) => e.file) };
}

// ---- HTTP, documented calls only ---------------------------------------------------------------------------------------------
async function hf(method, url, key, body, extra = {}) {
  const r = await fetch(url, { method, headers: { Authorization: `Key ${key}`, ...(body ? { "Content-Type": "application/json" } : {}), ...extra }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(45000) });
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, json: j, corr: r.headers.get("x-correlation-id") || null, retryAfter: r.headers.get("retry-after") };
}
const httpWhy = (r) => ({ 401: "Higgsfield rejected the key", 403: "out of credits on the Higgsfield account", 404: "that model is not available to this account", 423: "that model is temporarily blocked", 429: "the Higgsfield queue is full, try later", 503: "that model is not ready" }[r.status]
  || (r.status === 400 || r.status === 422 ? "Higgsfield refused the request settings" : `Higgsfield answered ${r.status}`));
export async function hfEstimate(model, body, key) {   // documented: POST /estimate/<endpoint id>
  const r = await hf("POST", `${HF_BASE}/estimate/${model}`, key, body);
  const usd = r.json && r.json.usd != null ? Number(r.json.usd) : NaN;
  return r.status === 200 && Number.isFinite(usd) ? { ok: true, usd } : { ok: false, why: httpWhy(r) };
}

// ---- the tool -----------------------------------------------------------------------------------------------------------------
const chains = new Map();   // one generation at a time per run, so two calls can never overshoot the cap together
export function hfGenerate(args, ctx) { const prev = chains.get(ctx.chainId) || Promise.resolve(); const p = prev.catch(() => {}).then(() => run(args, ctx)); chains.set(ctx.chainId, p); return p; }

async function run(args, { chainId, env, workRoot, receipts, notify = () => {}, pollTimeoutMs = 6 * 60 * 1000, pollStartMs = 2000 }) {
  const refuse = (why) => ({ ok: false, status: "refused", line: `Refused: ${why}.` });
  const blocked = (why) => { notify({ type: "gen_blocked", chainId, why }); return { ok: false, status: "BLOCKED", line: `BLOCKED: ${why}. Nothing was generated for this step.` }; };
  const shotId = String(args && args.shot_id || "").trim();
  // Gate 1: the run is UNMADE
  if (String(env || "").toUpperCase() !== "UNMADE" || !chainId) return refuse("this is not an UNMADE run");
  // Gate 2: 39 approved the client script at station 08 (ASSUMPTION owner 39: this is the approval he means). Nothing else opens generation.
  if (!hfScriptApproved({ chainId, receipts })) return refuse("39 has not approved the script (08) on this run");
  // Gate 3: the shot is in the approved render-plan.json (locked copy made at approval)
  const spend = rd(spendFile(receipts, chainId));
  if (!spend || !spend.ok) return refuse(`there is no render plan locked after 09 The Plan (${spend && spend.why ? spend.why : "missing"})`);
  const dir = hfRunDir(workRoot, chainId), planNow = (() => { try { return sha(readFileSync(path.join(dir, "render-plan.json"))); } catch { return null; } })();
  if (planNow !== spend.plan_sha256) return refuse("render-plan.json changed after it was locked; send it back to 09 The Plan");
  const shot = spend.shots.find((s) => s.shot_id === shotId);
  if (!shot) return refuse(`shot ${shotId || "(none)"} is not in the approved render-plan.json`);
  if (!shot.prompt) return refuse(`shot ${shotId} has no prompt in the approved plan`);
  for (const m of [shot.model]) if (!HF_IMAGE_MODELS[m]) return refuse(`model ${m || "(none)"} is not one of the documented image models this tool uses (${Object.keys(HF_IMAGE_MODELS).join(", ")})`);
  // Order: every planned shot is generated as a final, once. A shot already generated (including a draft from an older run) is not made again.
  mkdirSync(dir, { recursive: true });
  const logPath = path.join(dir, "cost-log.json"), log = rd(logPath) || [];
  if (log.some((e) => e.status === "submitted")) return refuse("an earlier request is still unresolved; check it with Higgsfield before spending again");
  if (log.some((e) => e.shot_id === shotId && e.status === "completed")) return refuse(`shot ${shotId} is already generated`);
  const mode = "final";
  // Gate 4: the total spent so far plus this shot stays under the approved cap
  const model = shot.model;
  const body = { prompt: shot.prompt, ...Object.fromEntries(Object.entries(shot.settings || {}).filter(([k, v]) => BODY_KEYS.has(k) && (v === null ? false : typeof v !== "object"))) };
  const key = hfKey();
  if (!key) return blocked("no Higgsfield key on this Mac. 39 runs npm run higgsfield-key");
  const spent = log.reduce((a, e) => a + (e.status === "completed" ? Number(e.billed_cost_usd) || 0 : 0), 0);
  let est; try { est = await hfEstimate(model, body, key); } catch (e) { est = { ok: false, why: "no answer from Higgsfield" }; }
  if (!est.ok) return blocked(`could not get a price for ${shotId}: ${est.why}`);
  if (spent + est.usd > spend.cap_usd + 1e-9) return refuse(`${money(spent)} spent + ${money(est.usd)} for shot ${shotId} is over the approved cap of ${money(spend.cap_usd)}`);
  const approvedEst = shot.estimated_cost_usd;
  if (approvedEst != null && Number.isFinite(approvedEst) && est.usd > approvedEst * 1.1 + 0.005) return refuse(`the live price ${money(est.usd)} for shot ${shotId} is above the ${money(approvedEst)} in the plan`);

  // submit, poll, download. The idempotency key is saved before sending, so a timeout can never double-charge.
  const idem = randomUUID(), entry = { shot_id: shotId, mode, model, prompt: shot.prompt, settings: body, estimated_cost_usd: est.usd, billed_cost_usd: null, billed_basis: null, status: "pending", idempotency_key: idem, at: new Date().toISOString(), label: "AI-generated" };
  const save = () => { writeFileSync(logPath, JSON.stringify([...log.filter((e) => e !== entry), entry], null, 2)); };
  log.push(entry); save();
  let sub; try { sub = await hf("POST", `${HF_BASE}/${model}`, key, body, { "Idempotency-Key": idem }); } catch (e) { entry.status = "submitted"; entry.error = "no answer on submit; the request may exist (same idempotency key can be replayed)"; save(); return blocked(`no answer from Higgsfield when sending shot ${shotId}; it may still be running, nothing is claimed`); }
  entry.correlation_id = sub.corr;
  if (sub.status !== 200 || !sub.json || !sub.json.request_id) { entry.status = "failed"; entry.error = httpWhy(sub); entry.billed_cost_usd = 0; entry.billed_basis = "refused at submit, nothing charged"; save(); return blocked(`${httpWhy(sub)} (shot ${shotId})`); }
  entry.request_id = sub.json.request_id; entry.status = "submitted"; save();
  const statusUrl = sub.json.status_url || `${HF_BASE}/requests/${entry.request_id}/status`;
  if (!/^https:\/\/api\.higgsfield\.ai\//.test(statusUrl)) { entry.error = "unexpected status url"; save(); return blocked("Higgsfield returned an unexpected status address"); }
  const t0 = Date.now(); let delay = pollStartMs, st = null;
  while (Date.now() - t0 < pollTimeoutMs) {
    await new Promise((r) => setTimeout(r, delay)); delay = Math.min(delay * 1.5, 10000);
    let r; try { r = await hf("GET", statusUrl, key); } catch { continue; }
    if (r.status === 401) { entry.error = "key rejected while waiting"; save(); return blocked("Higgsfield rejected the key while waiting"); }
    if (r.status === 200 && r.json) { st = r.json; if (["completed", "failed", "nsfw", "canceled"].includes(st.status)) break; }
  }
  if (!st || !["completed", "failed", "nsfw", "canceled"].includes(st.status)) { entry.error = "timeout"; save(); return blocked(`shot ${shotId} timed out after ${Math.round(pollTimeoutMs / 60000)} minutes; request ${entry.request_id} may still finish, nothing is claimed`); }
  if (st.status !== "completed") { entry.status = st.status; entry.error = scrub(st.error || st.status, key); entry.billed_cost_usd = 0; entry.billed_basis = "failed, nsfw and canceled requests are not charged (docs: concepts/billing-and-retention)"; save(); return blocked(`Higgsfield ended shot ${shotId} as ${st.status}${st.error ? ": " + scrub(st.error, key) : ""}`); }
  const url = st.images && st.images[0] && st.images[0].url;
  if (!url || !/^https:\/\//.test(url)) { entry.status = "failed"; entry.error = "completed with no image url"; save(); return blocked(`Higgsfield finished shot ${shotId} but returned no image`); }
  let buf; try { const d = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (!d.ok) throw new Error("download " + d.status); buf = Buffer.from(await d.arrayBuffer()); } catch (e) { entry.status = "submitted"; entry.error = "finished but download failed: " + scrub(e.message, key); save(); return blocked(`shot ${shotId} finished at Higgsfield but the download failed; request ${entry.request_id} is kept 7 days`); }
  const ext = (/\.(png|jpe?g|webp)(\?|$)/i.exec(url) || [0, "jpg"])[1].toLowerCase().replace("jpeg", "jpg"), file = `${shotId}-${mode}.${ext}`.replace(/[^\w.-]/g, "_");
  writeFileSync(path.join(dir, file), buf);
  Object.assign(entry, { status: "completed", file, bytes: buf.length, sha256: sha(buf), expires_at: st.expires_at || null,
    billed_cost_usd: est.usd, billed_basis: "completed request, charged the estimate (docs: billing-and-retention). The status endpoint reports no cost, so reconcile against the invoice / GET /models/usage" });
  save();
  writeFileSync(path.join(dir, file + ".json"), JSON.stringify({ file, label: "AI-generated", shot_id: shotId, mode, prompt: shot.prompt, model, settings: body, estimated_cost_usd: est.usd, billed_cost_usd: entry.billed_cost_usd, billed_basis: entry.billed_basis, request_id: entry.request_id, at: entry.at }, null, 2));
  notify({ type: "gen_output", chainId, file: path.join(dir, file), rel: `generations/${chainId}/${file}`, shot_id: shotId, mode, model, estimated_cost_usd: est.usd, billed_cost_usd: entry.billed_cost_usd, spent_usd: spent + est.usd, cap_usd: spend.cap_usd });
  return { ok: true, status: "completed", file: `generations/${chainId}/${file}`, mode, estimated_cost_usd: est.usd, billed_cost_usd: entry.billed_cost_usd, spent_usd: spent + est.usd, cap_usd: spend.cap_usd,
    line: `Shot ${shotId} saved to generations/${chainId}/${file} (${money(est.usd)}; ${money(spent + est.usd)} of ${money(spend.cap_usd)} cap).` };
}

// ---- MCP server, same shape as buildMizanServer ------------------------------------------------------------------------------
export function buildHiggsfieldServer({ createSdkMcpServer, sdkTool, zod, getCtx }) {
  const z = zod;
  const schema = z ? { shot_id: z.string() } : { type: "object", required: ["shot_id"], properties: { shot_id: { type: "string" } } };
  const desc = "Generate one still image for one shot of the locked UNMADE render plan. Gated server-side: UNMADE run, 39's approval of the script (08) on file, shot in the locked render-plan.json, spend under the cap. Returns one line; a refusal or failure is never a generation.";
  return createSdkMcpServer({ name: HF_SERVER, version: "1.0.0", tools: [sdkTool(HF_TOOL, desc, schema, async (a) => {
    let out; try { out = await hfGenerate(a || {}, getCtx()); } catch (e) { out = { ok: false, status: "BLOCKED", line: "BLOCKED: the generation tool failed (" + scrub(e && e.message) + "). Nothing was generated." }; }
    return { content: [{ type: "text", text: out.line }], isError: !out.ok };
  })] });
}
