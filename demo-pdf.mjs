// 27 Nov 2026 (39): a visual idea PDF any WhatsApp number can receive. Same visual system as the room (assets/viz):
// charts, big numbers, flows, one idea per page, negative space, Hamza's colour. Served at /d/<token>.pdf (unguessable link).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { htmlToPdf, personaOf, agentFields } from "./deck.mjs";

export const DEMO_DIR = path.resolve(process.env.CEREBRO_WORK || "workspace", "_demo");
let VIZ = null;
function viz() { if (!VIZ) VIZ = new Function(readFileSync(path.resolve("assets/viz/viz.js"), "utf8") + ";return VIZ;")(); return VIZ; }
const font = (f) => "file://" + path.resolve("assets/fonts", f);

export function demoHTML({ title, idea }) {
  const P = personaOf("HM") || { color: "#86c1eb", name: "Hamza", role: "Executive Producer" }, AF = agentFields(P.color || "#86c1eb");
  const M = { col: P.color, ink: AF.cover.fg, mark: AF.mark, face: P.faceData || "", name: P.name || "Hamza", role: P.role || "", code: "HM" };
  const raw = (title ? String(title).trim() + ".\n\n" : "") + String(idea || "");
  const out = viz().html(raw, M), css = readFileSync(path.resolve("assets/viz/viz.css"), "utf8");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${String(title || "HAMZA").replace(/</g, "")}</title><style>
@font-face{font-family:Vonca;src:url("${font("Vonca-Bold.otf")}");font-weight:700}@font-face{font-family:Inter;src:url("${font("Inter-Variable-latin.woff2")}");font-weight:100 900}
@font-face{font-family:Cairo;src:url("${font("Cairo-Arabic-400.woff2")}")}@font-face{font-family:Jaap;src:url("${font("JaapokkiSubtract-Regular.otf")}")}@font-face{font-family:JBM;src:url("${font("JetBrainsMono-Regular.ttf")}")}
:root{--ui:Inter,Cairo,system-ui,sans-serif;--mono:JBM,ui-monospace,Menlo,monospace}@page{size:540px 960px;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;font-family:var(--ui)}
${css}
.vp{width:540px!important;height:960px!important;aspect-ratio:auto!important;border-radius:0!important;box-shadow:none!important;break-after:page;page-break-after:always;-webkit-print-color-adjust:exact;print-color-adjust:exact}.vp:last-child{break-after:auto}.vb .t i{animation:none!important}
</style></head><body>${out.html}</body></html>`;
}

const used = new Map();   // caller -> [timestamps]; a guest number gets 5 PDFs a day, Tarek is not limited
export async function makeDemoPdf({ title, idea, caller = null, limit = 5, now = Date.now() }) {
  if (!String(idea || "").trim()) return { error: "Write the idea first, then call demo_pdf with it." };
  if (caller) { const list = (used.get(caller) || []).filter((t) => now - t < 864e5); if (list.length >= limit) return { error: "This number has had today's PDFs. Keep going in the chat; a new one is possible tomorrow." }; list.push(now); used.set(caller, list); }
  mkdirSync(DEMO_DIR, { recursive: true });
  const tok = randomBytes(16).toString("hex"), html = path.join(DEMO_DIR, tok + ".html"), pdf = path.join(DEMO_DIR, tok + ".pdf");
  writeFileSync(html, demoHTML({ title: String(title || "").slice(0, 90), idea: String(idea).slice(0, 6000) }));
  const r = await htmlToPdf(html, pdf, { timeoutMs: 90000 });
  return r.ok ? { ok: true, token: tok, file: pdf } : { error: "The PDF could not be made just now. Send the idea as text instead." };
}
export function demoFile(urlPath) {
  const m = String(urlPath || "").match(/^\/d\/([a-f0-9]{32})\.pdf$/); if (!m) return null;
  const f = path.join(DEMO_DIR, m[1] + ".pdf"); return existsSync(f) ? f : null;
}
