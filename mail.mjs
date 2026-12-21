// Hamza mail: sends an approved deck by email, only after Tarek presses Approve.
// Settings live in .cerebro-mail (made by `npm run mail-setup`, readable only by this Mac user).
import { readFileSync, existsSync } from "node:fs";

export const MAIL_FILE = process.env.CEREBRO_MAIL_FILE || ".cerebro-mail";
export const DEFAULT_OWNER = "me@nojara.com";
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const ONE_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const ME_RE = /\b(my (e-?mail|inbox)|e-?mail (it )?(to )?me|send (it |this |the result )?to me|mail me|ايميلي|الايميل بتاعي|ابعتهولي)/i;

export function loadMailConfig() {
  if (!existsSync(MAIL_FILE)) return null;
  try { const c = JSON.parse(readFileSync(MAIL_FILE, "utf8")); return c && c.user && c.pass ? c : null; } catch { return null; }
}
export const ownerEmail = () => (loadMailConfig() || {}).owner || process.env.CEREBRO_OWNER_EMAIL || DEFAULT_OWNER;

/** Who the brief asks to send to: any written address, plus Tarek's own when he says "my email". */
export function recipientsFromBrief(task) {
  const t = String(task || "");
  const found = (t.match(EMAIL_RE) || []).map((e) => e.toLowerCase());
  if (ME_RE.test(t)) found.unshift(ownerEmail().toLowerCase());
  return [...new Set(found)].slice(0, 10);
}

/** Clean and check a recipient list typed on the hold screen. */
export function hasMeNojaraOverride(text) {
  return /\b(allow\s+me@nojara\.com|override\s+me@nojara\.com|send\s+to\s+me@nojara\.com)\b/i.test(String(text || ""));
}

export function formatMailReadback({ to = [], subject = "", text = "" } = {}) {
  const list = Array.isArray(to) ? to.join(", ") : String(to || "");
  return `EMAIL READ-BACK (Hamza-only send):\nTo: ${list}\nSubject: ${subject}\n\n${String(text || "").slice(0, 1200)}`;
}

export function cleanRecipients(list, { allowMeNojara = false } = {}) {
  const arr = (Array.isArray(list) ? list : String(list || "").split(/[,\s;]+/)).map((s) => String(s).trim().toLowerCase()).filter(Boolean);
  const bad = arr.filter((e) => !ONE_EMAIL.test(e));
  const blockedMe = !allowMeNojara && arr.includes("me@nojara.com");
  const reason = blockedMe
    ? "Sending to me@nojara.com is blocked by default unless explicitly overridden by Tarek."
    : bad.length ? `Invalid email address: ${bad.join(", ")}`
    : arr.length > 10 ? "At most 10 recipients are allowed."
    : null;
  return { ok: !bad.length && !blockedMe && arr.length <= 10, to: [...new Set(arr)], bad, blockedMe, tooMany: arr.length > 10, reason };
}

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ESC[c]);

/** The email itself: fixed Hamza subject tag, short clean body, PDF attached, Hamza signature. */
export function composeEmail({ deck, pages, hasPdf }) {
  const forWho = deck.client ? ` · for ${deck.client.name}` : "";
  const subject = `HAMZA · ${deck.title}${forWho}`;
  const what = hasPdf ? `The full deck is attached as a PDF (${pages} pages).` : `The full deck is attached as a web page; open it in any browser.`;
  const text = `Hello,\n\n${deck.subtitle || deck.title}\n\n${what}\n\n--\nSent by Hamza · NOJARA\nnojara.com\n`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#F5F0E8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F0E8;padding:32px 0"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFFFF;border-top:6px solid #223C73">
<tr><td style="padding:28px 32px 8px;font-family:Vonca,GE,Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:3px;color:#676767">NOJARA · HAMZA</td></tr>
<tr><td style="padding:4px 32px 0;font-family:Vonca,GE,Helvetica,Arial,sans-serif;font-size:26px;line-height:1.1;font-weight:700;text-transform:uppercase;color:#1D1D1B">${esc(deck.title)}</td></tr>
<tr><td style="padding:18px 32px 0;font-family:Vonca,GE,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#1D1D1B">Hello,<br><br>${esc(deck.subtitle || deck.title)}<br><br>${esc(what)}</td></tr>
<tr><td style="padding:28px 32px 28px"><div style="width:48px;height:4px;background:#B4403F"></div>
<div style="padding-top:14px;font-family:'Courier New',monospace;font-size:12px;letter-spacing:1px;color:#676767">SENT BY HAMZA · NOJARA<br><a href="https://nojara.com" style="color:#223C73;text-decoration:none">nojara.com</a></div></td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

/** Send. Returns { ok, reason?, id? }. Never throws. */
export async function sendDeckMail({ to, deck, pages, pdfFile, htmlFile }) {
  const cfg = loadMailConfig();
  if (!cfg && !process.env.CEREBRO_MAIL_TEST) return { ok: false, reason: "Email is not set up yet. In Terminal run: npm run mail-setup" };
  let nodemailer;
  try { nodemailer = (await import("nodemailer")).default; } catch { return { ok: false, reason: "The email part is missing (nodemailer). It ships in node_modules with v1.6." }; }
  const transport = process.env.CEREBRO_MAIL_TEST
    ? nodemailer.createTransport({ jsonTransport: true })
    : nodemailer.createTransport({ host: cfg.host, port: Number(cfg.port), secure: Number(cfg.port) === 465, auth: { user: cfg.user, pass: cfg.pass } });
  const { subject, text, html } = composeEmail({ deck, pages, hasPdf: !!pdfFile });
  const file = pdfFile || htmlFile;
  try {
    const info = await transport.sendMail({
      from: { name: "Hamza · NOJARA", address: (cfg && (cfg.from || cfg.user)) || DEFAULT_OWNER },
      to, subject, text, html,
      attachments: file ? [{ filename: file.split("/").pop(), path: file }] : [],
    });
    return { ok: true, id: info.messageId, subject, preview: process.env.CEREBRO_MAIL_TEST ? info.message : undefined };
  } catch (e) {
    const m = String(e && e.message || e);
    const hint = /535|auth|Invalid login|Username and Password/i.test(m) ? " The app password was refused. Run npm run mail-setup again." : "";
    return { ok: false, reason: "Sending failed: " + m.slice(0, 160) + hint };
  }
}

// ---------- Karsa -> Tarek: a plain-text note to the owner's own address, and nobody else ----------
// The recipient is fixed in code (ownerEmail()); Karsa cannot choose or add one. No attachments. Ten a hour, each one receipted.
const OWNER_MAIL_TIMES = [];
export const OWNER_MAIL_PER_HOUR = 10;
export async function sendOwnerMail({ subject, body, from = "Karsa" }) {
  const sub = String(subject || "").replace(/[\r\n]+/g, " ").trim().slice(0, 120), text = String(body || "").trim().slice(0, 8000);
  if (!sub || !text) return { ok: false, reason: "An email needs a subject and a body." };
  const now = Date.now(); while (OWNER_MAIL_TIMES.length && now - OWNER_MAIL_TIMES[0] > 3600e3) OWNER_MAIL_TIMES.shift();
  if (OWNER_MAIL_TIMES.length >= OWNER_MAIL_PER_HOUR) return { ok: false, reason: `That is ${OWNER_MAIL_PER_HOUR} emails in the last hour. Try again later.` };
  const cfg = loadMailConfig();
  if (!cfg && !process.env.CEREBRO_MAIL_TEST) return { ok: false, reason: "Email is not set up yet. In Terminal run: npm run mail-setup" };
  let nodemailer;
  try { nodemailer = (await import("nodemailer")).default; } catch { return { ok: false, reason: "The email part is missing (nodemailer)." }; }
  const transport = process.env.CEREBRO_MAIL_TEST ? nodemailer.createTransport({ jsonTransport: true })
    : nodemailer.createTransport({ host: cfg.host, port: Number(cfg.port), secure: Number(cfg.port) === 465, auth: { user: cfg.user, pass: cfg.pass } });
  const to = ownerEmail();
  try {
    const info = await transport.sendMail({ from: { name: `${from} · HAMZA`, address: (cfg && (cfg.from || cfg.user)) || DEFAULT_OWNER }, to, subject: `[${from}] ${sub}`, text: `${text}\n\n-- ${from}, HAMZA · NOJARA (sent at Tarek's request)` });
    OWNER_MAIL_TIMES.push(now);
    return { ok: true, to, subject: `[${from}] ${sub}`, id: info.messageId, preview: process.env.CEREBRO_MAIL_TEST ? info.message : undefined };
  } catch (e) {
    const m = String(e && e.message || e);
    return { ok: false, reason: "Sending failed: " + m.slice(0, 160) + (/535|auth|Invalid login|Username and Password/i.test(m) ? " The app password was refused. Run npm run mail-setup again." : "") };
  }
}

// ---------- El Batron talent self-assessment report (29 Nov 2026, WS) ----------
// Sent only after the person taking the assessment presses Send on the stage. The recipient is the address they typed; the body is built here from their own
// answers (every field length-capped), no attachments, five a hour in total. It is a self-report, never a measure of talent (SOP: Elbatron results).
const TALENT_MAIL_TIMES = [];
export const TALENT_MAIL_PER_HOUR = 5;
const cap = (s, n) => String(s ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, n);
export function composeTalentReport(r) {
  const lines = (Array.isArray(r.answers) ? r.answers : []).slice(0, 6).map((a, i) => ({ dim: cap(a.dim, 40), q: cap(a.q, 200), a: cap(a.label, 40), note: cap(a.note, 600) }));
  const c = { established: 0, partial: 0, notyet: 0 }; (Array.isArray(r.answers) ? r.answers : []).slice(0, 6).forEach((a) => { if (c[a.value] != null) c[a.value]++; });
  const role = cap(r.role, 40), spec = cap(r.spec, 60), lang = r.lang === "ar" ? "ar" : "en";
  const subject = `El Batron · Your creative practice reflection${spec ? " · " + spec : ""}`;
  const limits = "This is a self-report, not a score. It does not measure talent or predict career success, and no social or audio analytics were read. Unknown stays unknown.";
  const text = [`El Batron · Creative practice reflection`, `Role: ${role || "not set"}`, `Specialization: ${spec || "not set"}`, ``,
    `Established: ${c.established}   Partial: ${c.partial}   Not yet: ${c.notyet}`, ``,
    ...lines.map((l) => `${l.dim.toUpperCase()}\n  ${l.q}\n  Your answer: ${l.a}${l.note ? "\n  Your note: " + l.note : ""}`), ``, limits, ``, `-- El Batron, NOJARA (sent at your request)`].join("\n");
  const row = (l) => `<tr><td style="padding:12px 0;border-top:1px solid #d7e3ee;font-family:Vonca,GE,Helvetica,Arial,sans-serif;font-size:14px;color:#142632"><b style="font-size:11px;letter-spacing:2px;color:#3A6FB0">${esc(l.dim.toUpperCase())}</b><br>${esc(l.q)}<br><b>${esc(l.a)}</b>${l.note ? `<br><i style="color:#5b6f7e">${esc(l.note)}</i>` : ""}</td></tr>`;
  const html = `<!doctype html><html><body style="margin:0;background:#05090e"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#05090e;padding:28px 0"><tr><td align="center"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#eef4f7;border-top:6px solid #3A6FB0" dir="${lang === "ar" ? "rtl" : "ltr"}"><tr><td style="padding:24px 28px 0;font-family:Vonca,GE,Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:3px;color:#3A6FB0">EL BATRON · NOJARA</td></tr><tr><td style="padding:6px 28px 0;font-family:Vonca,GE,Helvetica,Arial,sans-serif;font-size:24px;font-weight:700;color:#142632">Creative practice reflection</td></tr><tr><td style="padding:8px 28px;font-family:Vonca,GE,Helvetica,Arial,sans-serif;font-size:14px;color:#142632">${esc(role)}${role && spec ? " · " : ""}${esc(spec)}<br>Established ${c.established} · Partial ${c.partial} · Not yet ${c.notyet}</td></tr><tr><td style="padding:0 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lines.map(row).join("")}</table></td></tr><tr><td style="padding:16px 28px 26px;font-family:Vonca,GE,Helvetica,Arial,sans-serif;font-size:12px;color:#5b6f7e">${esc(limits)}</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}
export async function sendTalentReport({ to, report }) {
  const one = cleanRecipients([to]);
  if (!one.ok || one.to.length !== 1) return { ok: false, reason: "That is not a valid email address." };
  if (!report || !Array.isArray(report.answers) || !report.answers.length) return { ok: false, reason: "There are no answers to send yet." };
  const now = Date.now(); while (TALENT_MAIL_TIMES.length && now - TALENT_MAIL_TIMES[0] > 3600e3) TALENT_MAIL_TIMES.shift();
  if (TALENT_MAIL_TIMES.length >= TALENT_MAIL_PER_HOUR) return { ok: false, reason: `That is ${TALENT_MAIL_PER_HOUR} reports in the last hour. Try again later.` };
  const cfg = loadMailConfig();
  if (!cfg && !process.env.CEREBRO_MAIL_TEST) return { ok: false, reason: "Email is not set up yet. In Terminal run: npm run mail-setup" };
  let nodemailer; try { nodemailer = (await import("nodemailer")).default; } catch { return { ok: false, reason: "The email part is missing (nodemailer)." }; }
  const transport = process.env.CEREBRO_MAIL_TEST ? nodemailer.createTransport({ jsonTransport: true })
    : nodemailer.createTransport({ host: cfg.host, port: Number(cfg.port), secure: Number(cfg.port) === 465, auth: { user: cfg.user, pass: cfg.pass } });
  const { subject, text, html } = composeTalentReport(report);
  try {
    const info = await transport.sendMail({ from: { name: "El Batron · NOJARA", address: (cfg && (cfg.from || cfg.user)) || DEFAULT_OWNER }, to: one.to[0], subject, text, html });
    TALENT_MAIL_TIMES.push(now);
    return { ok: true, to: one.to[0], subject, id: info.messageId, preview: process.env.CEREBRO_MAIL_TEST ? info.message : undefined };
  } catch (e) {
    const m = String(e && e.message || e);
    return { ok: false, reason: "Sending failed: " + m.slice(0, 160) + (/535|auth|Invalid login|Username and Password/i.test(m) ? " The app password was refused. Run npm run mail-setup again." : "") };
  }
}
