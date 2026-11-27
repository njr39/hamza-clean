// 28 Nov 2026 (39): every output is a designed 9:16 PDF: charts, numbers and insights share each page (no near-empty pages),
// in the agent's colour and face. One system for the room, the stage, WhatsApp and the studio's step PDFs (assets/viz).
import { readFileSync } from "node:fs";
import path from "node:path";
import { personaOf, agentFields } from "./deck.mjs";

let VIZ = null, SRC = "";
function viz() { if (!VIZ) { SRC = readFileSync(path.resolve("assets/viz/viz.js"), "utf8"); VIZ = new Function(SRC + ";return VIZ;")(); } return VIZ; }
const font = (f) => "file://" + path.resolve("assets/fonts", f);

export function vizDocHTML({ code = "HM", name, title = "", text = "" }) {
  const P = personaOf(code) || { color: "#86c1eb", name: name || code, role: "" }, color = P.color || "#86c1eb", AF = agentFields(color);
  const M = { col: color, ink: AF.cover.fg, mark: AF.mark, face: P.faceData || "", name: name || P.name || code, role: P.role || "", code };
  const raw = (title ? String(title).trim().replace(/[.:]+$/, "") + ".\n\n" : "") + String(text || "");
  const out = viz().html(raw, M), css = readFileSync(path.resolve("assets/viz/viz.css"), "utf8");
  // the browser measures before printing: blocks that fit move up, an overflowing page pushes its last block down
  const fit = `<script>${SRC.replace(/<\/script/gi, "<\\/script")};(document.fonts&&document.fonts.ready||Promise.resolve()).then(function(){VIZ.fit(document.body)});VIZ.fit(document.body)</script>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${String(M.name + " · " + (title || out.head || "HAMZA")).replace(/</g, "")}</title><style>
@font-face{font-family:Vonca;src:url("${font("Vonca-Bold.otf")}");font-weight:700}@font-face{font-family:Inter;src:url("${font("Inter-Variable-latin.woff2")}");font-weight:100 900}
@font-face{font-family:Cairo;src:url("${font("Cairo-Arabic-400.woff2")}")}@font-face{font-family:Jaap;src:url("${font("JaapokkiSubtract-Regular.otf")}")}@font-face{font-family:JBM;src:url("${font("JetBrainsMono-Regular.ttf")}")}
:root{--ui:Inter,Cairo,system-ui,sans-serif;--mono:JBM,ui-monospace,Menlo,monospace}@page{size:540px 960px;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;font-family:var(--ui)}
${css}
.vp{width:540px!important;height:960px!important;aspect-ratio:auto!important;border-radius:0!important;box-shadow:none!important;break-after:page;page-break-after:always;-webkit-print-color-adjust:exact;print-color-adjust:exact}.vp:last-child{break-after:auto}.vb .t i{animation:none!important}
</style></head><body>${out.html}${fit}</body></html>`;
}
