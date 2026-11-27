// 27 Nov 2026 (39): a visual idea PDF any WhatsApp number can receive. Same visual system as the room (assets/viz):
// charts, big numbers, flows, one idea per page, negative space, Hamza's colour. Served at /d/<token>.pdf (unguessable link).
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { htmlToPdf } from "./deck.mjs";
import { vizDocHTML } from "./viz-doc.mjs";

export const DEMO_DIR = path.resolve(process.env.CEREBRO_WORK || "workspace", "_demo");
export function demoHTML({ title, idea }) { return vizDocHTML({ code: "HM", title, text: idea }); }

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
