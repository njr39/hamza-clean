/* 29 Nov 2026, 39's order: the master PPM is locked. When an agent's output carries a PPM FILL SHEET, the end-of-chain deck is
   39's master PPM, built in two clean versions (desktop 16:9 and mobile-first 9:16) by scripts/ppm-build.mjs, instead of the
   generic composer deck. */
import path from "node:path";
import { buildPpm, findSheet, parseSheet } from "./scripts/ppm-build.mjs";
import { htmlToPdf, htmlToPng } from "./deck.mjs";

/** Every fill sheet the steps wrote, merged in step order (a later line for the same slot wins), or null.
    29 Nov 2026: in an UNMADE run each crew member writes only their own slots, so the sheets are merged, not replaced. */
export function ppmSheetIn(steps) {
  const all = {}; let any = false;
  for (const s of steps || []) { const f = findSheet(s && s.output); if (f) { any = true; Object.assign(all, parseSheet(f)); } }
  if (!any) return null;
  return Object.entries(all).map(([k, v]) => `${k} = ${String(v).split("\n").join(" | ")}`).join("\n");
}

export async function buildPpmDeck({ dir, sheet }) {
  const r = buildPpm({ sheet, outDir: dir, name: "HAMZA-PPM" });
  const pdfFile = path.join(dir, "HAMZA-PPM-desktop.pdf"), mPdf = path.join(dir, "HAMZA-PPM-mobile.pdf");
  const pdf = await htmlToPdf(r.desktopFile, pdfFile, { timeoutMs: 180000 });
  const mp = await htmlToPdf(r.mobileFile, mPdf, { timeoutMs: 180000 });
  const png = await htmlToPng(r.mobileFile, path.join(dir, "HAMZA-PPM.png"));
  const rep = r.report;
  return {
    deck: { title: rep.title || "Master PPM", client: r.fill["meta.client"] || "" }, source: "ppm-master",
    htmlFile: r.desktopFile, mobileFile: r.mobileFile, mobilePdfFile: mp.ok ? mPdf : null,
    thumbFile: png.ok ? png.file : null, pdfFile: pdf.ok ? pdfFile : null, pdfNote: pdf.ok ? null : pdf.reason,
    pages: rep.slides, report: rep,
    note: `${rep.filled} of ${rep.slots} slots filled, ${rep.missing.length} missing, ${rep.pending.length} images pending` + (rep.unknown.length ? `, ${rep.unknown.length} unknown keys ignored` : ""),
  };
}
