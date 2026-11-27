// Hamza deck: turns an approved chain into a client-facing 9:16 presentation (HTML + PDF).
// Design: NJR_SYS_26 Vertical (master lock v1.0). 1080x1920 pages, margins 72/96/120, one thought per page, visuals before text,
// locked palette and type (Vonca for English, GE for Arabic; Jaapokki Subtract for the wordmark), corner radius 0, no shadows, no glass, no pie or donut charts.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFile } from "node:child_process";
import path from "node:path";

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return String(u || ""); } };
const words = (s, n) => String(s ?? "").trim().split(/\s+/).filter(Boolean).slice(0, n).join(" ");

// Page fields: one dominant colour per page, never the same twice in a row. Exact NJR_SYS_26 Vertical lock colours:
// black #1D1D1B, paper #F2F2F1, white #FFFFFF, red #D12128, navy #01344F, cream #FAE3AC, grey #676767. One accent per page.
export const NJR = { black: "#1D1D1B", paper: "#F2F2F1", white: "#FFFFFF", red: "#D12128", navy: "#01344F", charcoal: "#33322F", grey: "#676767", warmGrey: "#7D7B76", panel: "#CFCDC7", cream: "#FAE3AC" };
const FIELDS = {
  navy:  { bg: NJR.navy,  fg: NJR.white, dim: "rgba(255,255,255,.66)", accent: NJR.red,   track: "rgba(255,255,255,.18)", logo: "light" },
  black: { bg: NJR.black, fg: NJR.white, dim: "rgba(255,255,255,.6)",  accent: NJR.red,   track: "rgba(255,255,255,.16)", logo: "light" },
  paper: { bg: NJR.paper, fg: NJR.black, dim: NJR.grey,                accent: NJR.red,   track: "rgba(29,29,27,.1)",     logo: "dark" },
  cream: { bg: NJR.cream, fg: NJR.black, dim: NJR.warmGrey,            accent: NJR.navy,  track: "rgba(29,29,27,.12)",    logo: "dark" },
  white: { bg: NJR.white, fg: NJR.black, dim: NJR.grey,                accent: NJR.red,   track: "rgba(29,29,27,.08)",    logo: "dark" },
  red:   { bg: NJR.red,   fg: NJR.white, dim: "rgba(255,255,255,.76)", accent: NJR.black, track: "rgba(255,255,255,.22)", logo: "light" },
};
const ORDER = ["paper", "black", "white", "navy", "paper", "black", "white", "navy", "cream"];

export const VISUAL_TYPES = ["stats", "bars", "flow", "compare", "donut", "image"];
const ALL_TYPES = ["statement", "close", "findings", "sources", ...VISUAL_TYPES];
// every link and picture in a deck must come from the agents' own material (or a source page they cited)
export const urlsIn = (t) => [...new Set((String(t || "").match(/https?:\/\/[^\s<>"'`\])|,]+/g) || []).map((u) => u.replace(/[.;:!?]+$/, "")))];
const okUrl = (u, allow) => /^https?:\/\//.test(String(u || "")) && (!allow || allow.has(String(u)));

/** Clean whatever the composer returned into a deck the renderer can trust. */
export function normalizeDeck(raw, fallbackTitle, opts = {}) {
  const allow = opts.urls ? new Set(opts.urls) : null;
  const d = raw && typeof raw === "object" ? raw : {};
  const deck = {
    title: words(d.title || fallbackTitle || "Hamza brief", 8),
    subtitle: words(d.subtitle || "", 30),
    client: d.client && d.client.name ? { name: words(d.client.name, 6), kind: ["brand", "person", "investor"].includes(d.client.kind) ? d.client.kind : "brand" } : null,
    slides: [],
  };
  for (const s of Array.isArray(d.slides) ? d.slides.slice(0, 16) : []) {
    if (!s || !ALL_TYPES.includes(s.type)) continue;
    const h = words(s.headline, 10);
    if (s.type === "statement") deck.slides.push({ type: "statement", kicker: words(s.kicker, 4), headline: h, body: words(s.body, 40) });
    if (s.type === "close") deck.slides.push({ type: "close", headline: h, body: words(s.body, 40), next: words(s.next, 16) });
    if (s.type === "stats") { const items = (s.items || []).filter((i) => i && i.value != null).slice(0, 4).map((i) => ({ value: words(i.value, 2), label: words(i.label, 5) })); if (items.length >= 2) deck.slides.push({ type: "stats", headline: h, items }); }
    if (s.type === "bars") { const items = (s.items || []).filter((i) => i && Number.isFinite(Number(i.value))).slice(0, 7).map((i) => ({ label: words(i.label, 4), value: Number(i.value) })); if (items.length >= 2) deck.slides.push({ type: "bars", headline: h, unit: words(s.unit, 2), items }); }
    if (s.type === "flow") { const steps = (s.steps || []).map((x) => words(x, 4)).filter(Boolean).slice(0, 6); if (steps.length >= 2) deck.slides.push({ type: "flow", headline: h, steps }); }
    if (s.type === "compare" && s.left && s.right) deck.slides.push({ type: "compare", headline: h,
      left: { title: words(s.left.title, 3), points: (s.left.points || []).slice(0, 4).map((p) => words(p, 6)) },
      right: { title: words(s.right.title, 3), points: (s.right.points || []).slice(0, 4).map((p) => words(p, 6)) } });
    if (s.type === "findings") { const items = (s.items || []).filter((i) => i && i.claim).slice(0, 6).map((i) => ({ claim: words(i.claim, 26), source: words(i.source, 8), url: okUrl(i.url, allow) ? String(i.url) : "" })).filter((i) => i.url || !allow);   // no source, no claim
      if (items.length) deck.slides.push({ type: "findings", headline: h, items }); }
    if (s.type === "sources") { const items = (s.items || []).filter((i) => i && okUrl(i.url, allow)).slice(0, 14).map((i) => ({ title: words(i.title || i.url, 10), url: String(i.url) }));
      if (items.length) deck.slides.push({ type: "sources", headline: h || "Sources", items }); }
    if (s.type === "image" && okUrl(s.url, allow)) deck.slides.push({ type: "image", headline: h, url: String(s.url), caption: words(s.caption, 24), credit: okUrl(s.credit, allow) ? String(s.credit) : "" });
    if (s.type === "donut") { const v = Number(s.value); if (Number.isFinite(v) && v >= 0 && v <= 100) deck.slides.push({ type: "donut", headline: h, value: v, label: words(s.label, 6) }); }
  }
  if (!deck.slides.length) deck.slides.push({ type: "statement", kicker: "BRIEF", headline: deck.title, body: deck.subtitle });
  if (deck.slides[deck.slides.length - 1].type !== "close") deck.slides.push({ type: "close", headline: "Next move", body: "", next: "Reply to this email to approve the next step." });
  return deck;
}

/** Offline deck when no model is available (stub mode, or the composer failed). Never invents numbers. */
export function fallbackDeck(task, steps) {
  task = String(task || "").replace(/[,;]?\s*(and\s+)?(please\s+)?(send|email|mail)\b.*$/i, "").trim() || String(task || "");
  const clean = (t) => String(t || "").replace(/^\s*\|.*$/gm, "").replace(/^#+\s*/gm, "").replace(/^\s*[-*]\s+/gm, "").replace(/\*\*/g, "");
  const first = (t) => clean(t).replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s/)[0];
  const last0 = steps[steps.length - 1] || {}, last = { ...last0, output: clean(last0.output) };
  return normalizeDeck({
    title: words(task, 6),
    subtitle: first(last.output),
    client: null,
    slides: [
      { type: "statement", kicker: "THE BRIEF", headline: words(task, 8), body: words(task, 40) },
      { type: "flow", headline: "How the work moved", steps: steps.map((s) => s.sender) },
      { type: "statement", kicker: "THE OUTPUT", headline: words(first(last.output), 8), body: words(last.output, 40) },
      { type: "close", headline: "Next move", body: "", next: "Approve, or send it back with one note." },
    ],
  }, task);
}

/** Instructions for the model that turns raw agent text into a deck. */
export const COMPOSER_PROMPT = `You turn an approved NOJARA work chain into a client-facing presentation for NOJARA Studios, in the NJR_SYS_26 vertical system.
Return ONLY one JSON object, no prose, no code fence:
{"title": "max 6 words", "subtitle": "one plain sentence, max 25 words",
 "client": null or {"name": "client, brand, person or investor the deck is for", "kind": "brand" | "person" | "investor"},
 "slides": [ 6 to 14 slides, each one of:
  {"type":"statement","kicker":"max 3 words","headline":"max 8 words","body":"max 35 words"}
  {"type":"stats","headline":"max 8 words","items":[{"value":"short number like 42% or 3x","label":"max 4 words"}]}   (2 to 4 items)
  {"type":"bars","headline":"max 8 words","unit":"short unit","items":[{"label":"max 3 words","value":number}]}   (2 to 7 items)
  {"type":"flow","headline":"max 8 words","steps":["max 4 words"]}   (3 to 6 steps)
  {"type":"compare","headline":"max 8 words","left":{"title":"max 3 words","points":["max 6 words"]},"right":{"title":"...","points":["..."]}}
  {"type":"donut","headline":"max 8 words","value":0-100,"label":"max 6 words"}   (one share, drawn as a proportional bar)
  {"type":"findings","headline":"max 8 words","items":[{"claim":"one sourced finding, max 24 words","source":"site or page name","url":"the exact source URL from the material"}]}   (2 to 6 items)
  {"type":"image","headline":"max 8 words","url":"an image URL that appears in the material","caption":"what it shows, max 20 words","credit":"the page it came from"}
  {"type":"sources","headline":"Sources","items":[{"title":"page title","url":"exact URL from the material"}]}
  {"type":"close","headline":"max 8 words","body":"max 30 words","next":"one concrete next action"} ]}
Rules:
- Visual first. At least 3 slides must be stats, bars, flow, compare or donut. Show relationships, sequences and before/after, not styled lists.
- Use only numbers that appear in the material. Never invent a figure. If there are no numbers, use flow and compare instead of stats, bars or donut.
- Short, human, respectful client language. No jargon, no hype, no emoji. Do not use the words cool, trendy, chic, luxury, unique, awaken, empower, hip, the best, creative.
- client is null unless the brief clearly names who the deck is for.
- Research briefs: the deck must carry the findings themselves, not a summary of the process. Use findings slides for the real facts, each with its exact source URL copied from the material, then a sources slide with every URL the agents used.
- Images: use image slides for logos, people and work, only with image URLs that appear in the material (or in the IMAGES list given to you). Never invent or guess a URL.
- If the material says the agents could not find or open something, say so plainly on a statement slide. Never fill the gap.
- Last slide is close.`;

let LOGO = null;
const logoUri = () => {
  if (LOGO !== null) return LOGO;
  try { LOGO = "data:image/png;base64," + readFileSync(new URL("./assets/nojara-logo-deck.png", import.meta.url)).toString("base64"); } catch { LOGO = ""; }
  return LOGO;
};
const logo = (f, h) => logoUri() ? `<img class="logo" style="height:${h}px;${f.logo === "dark" ? "filter:invert(1)" : ""}" src="${logoUri()}" alt="NOJARA">` : `<b class="wm" style="font-size:${h}px">NOJARA</b>`;

function header(deck, f) {
  if (deck.client) return `<header><div class="client">${esc(deck.client.name)}</div><div class="tag" style="color:${f.dim}">PREPARED BY NOJARA</div></header>`;
  return `<header>${logo(f, 44)}<div class="cer">HAMZA</div></header>`;
}
function footer(deck, f, n, total, meta) {
  const brand = deck.client ? `${logo(f, 22)}<span class="cer s">HAMZA</span>` : "";
  return `<footer style="color:${f.dim}"><div class="fb">${brand}</div><div class="meta">${esc(meta.ref)} · ${esc(meta.date)} · ${String(n).padStart(2, "0")}/${String(total).padStart(2, "0")}</div></footer>`;
}

function slideBody(s, f) {
  const H = (t, size = 96) => `<h2 style="font-size:${size}px">${esc(t)}</h2>`;
  if (s.type === "statement") return `<div class="kick" style="color:${f.accent}">${esc(s.kicker || "")}</div>${H(s.headline, 120)}<div class="rule" style="background:${f.accent}"></div><p class="body">${esc(s.body)}</p>`;
  if (s.type === "close") return `<div class="kick" style="color:${f.accent}">NEXT MOVE</div>${H(s.headline, 120)}<p class="body">${esc(s.body)}</p><div class="next" style="border-color:${f.fg}"><span style="color:${f.dim}">ACTION</span>${esc(s.next)} ↗</div>`;
  if (s.type === "stats") return `${H(s.headline)}<div class="stats">${s.items.map((i) => `<div class="stat" style="border-color:${f.dim}"><b>${esc(i.value)}</b><span style="color:${f.dim}">${esc(i.label)}</span></div>`).join("")}</div>`;
  if (s.type === "bars") {
    const max = Math.max(...s.items.map((i) => Math.abs(i.value)), 1);
    return `${H(s.headline)}<div class="bars">${s.items.map((i) => `<div class="bar"><div class="bl">${esc(i.label)}</div><div class="bt" style="background:${f.track}"><i style="width:${(Math.abs(i.value) / max * 100).toFixed(1)}%;background:${f.accent}"></i></div><div class="bv">${esc(i.value)}${s.unit ? " " + esc(s.unit) : ""}</div></div>`).join("")}</div>`;
  }
  if (s.type === "flow") {
    const n = s.steps.length, h = 1180, gap = h / n;
    const nodes = s.steps.map((t, i) => {
      const y = 40 + i * gap;
      return `<g><rect x="50" y="${y}" width="80" height="80" fill="${f.accent}"/><text x="90" y="${y + 54}" text-anchor="middle" font-size="36" fill="${f.bg}" font-family="Vonca, sans-serif" font-weight="700">${i + 1}</text>` +
        `<text x="170" y="${y + 58}" font-size="58" fill="${f.fg}" class="ft">${esc(t.toUpperCase())}</text>` +
        (i < n - 1 ? `<line x1="90" y1="${y + 90}" x2="90" y2="${y + gap - 10}" stroke="${f.fg}" stroke-width="4"/><path d="M78 ${y + gap - 24} L90 ${y + gap - 6} L102 ${y + gap - 24}" fill="none" stroke="${f.fg}" stroke-width="4"/>` : "") + `</g>`;
    }).join("");
    return `${H(s.headline)}<svg class="flow" viewBox="0 0 936 ${h + 40}" width="936">${nodes}</svg>`;
  }
  if (s.type === "compare") {
    const col = (c, solid) => `<div class="col" style="${solid ? `background:${f.fg};color:${f.bg}` : `border:4px solid ${f.fg}`}"><div class="ct">${esc(c.title)}</div>${c.points.map((p) => `<div class="cp">${esc(p)}</div>`).join("")}</div>`;
    return `${H(s.headline)}<div class="compare">${col(s.left, false)}<div class="arrow">→</div>${col(s.right, true)}</div>`;
  }
  if (s.type === "findings") return `${H(s.headline, 84)}<div class="fnd">${s.items.map((i, k) => `<div class="fi" style="border-color:${f.dim}"><b style="color:${f.accent}">${String(k + 1).padStart(2, "0")}</b><div><p>${esc(i.claim)}</p>` +
    `<span style="color:${f.dim}">${i.url ? `<a href="${esc(i.url)}" style="color:inherit">${esc(i.source || host(i.url))} ↗</a>` : esc(i.source || "source not given")}</span></div></div>`).join("")}</div>`;
  if (s.type === "sources") return `${H(s.headline, 84)}<ol class="src">${s.items.map((i) => `<li style="border-color:${f.dim}"><a href="${esc(i.url)}" style="color:inherit"><b>${esc(i.title)}</b><span style="color:${f.dim}">${esc(i.url)}</span></a></li>`).join("")}</ol>`;
  if (s.type === "image") { const src = (f.img && f.img[s.url]) || ""; if (!src) return `${H(s.headline)}<p class="body">Picture could not be loaded: ${esc(s.url)}</p>`;
    return `${H(s.headline, 84)}<figure class="pic"><img src="${src}" alt=""><figcaption style="color:${f.dim}">${esc(s.caption)}${s.credit ? ` · <a href="${esc(s.credit)}" style="color:inherit">${esc(host(s.credit))} ↗</a>` : ""}</figcaption></figure>`; }
  if (s.type === "appendix") return `<div class="kick" style="color:${f.accent}">RESEARCH IN FULL · ${esc(s.who)}${s.part > 1 ? " · " + s.part : ""}</div><div class="apx">${s.html}</div>`;
  if (s.type === "donut")   // NJR_SYS_26: pie and donut charts are discouraged, so a share is a proportional field
    return `${H(s.headline)}<div class="share"><b class="ft">${esc(s.value)}%</b><div class="bt" style="background:${f.track}"><i style="width:${Math.max(0, Math.min(100, s.value))}%;background:${f.accent}"></i></div><div class="dl" style="color:${f.dim}">${esc(s.label)}</div></div>`;
  return "";
}

// FIRST_SLIDE_LOCK: one-line headline at about the canvas width (fallback: solid off-white type), never below 96 px
export function heroSize(title) {
  const t = String(title || "").toUpperCase(), lines = t.length > 16 ? 2 : 1;
  const longest = lines === 1 ? t.length : Math.max(...splitTwo(t).map((x) => x.length));
  return Math.max(96, Math.min(240, Math.floor(1000 / (Math.max(longest, 1) * 0.6))));
}
const splitTwo = (t) => { const w = t.split(/\s+/); let best = [t, ""], diff = Infinity;
  for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(" "), b = w.slice(i).join(" "), d = Math.abs(a.length - b.length); if (d < diff) { diff = d; best = [a, b]; } } return best; };

// Embed the UI faces so exported decks and PDFs render the same offline.
let FONT = null;
const embedFont = (family, file, weight) =>
  `@font-face{font-family:"${family}";src:url(data:font/otf;base64,${readFileSync(new URL("./assets/fonts/" + file, import.meta.url)).toString("base64")}) format("opentype");font-weight:${weight};font-style:normal;font-display:swap}`;
export const fontFace = () => {
  if (FONT !== null) return FONT;
  try { FONT = [
    embedFont("Jaapokki Subtract","JaapokkiSubtract-Regular.otf",400),
    embedFont("Vonca","Vonca-Regular.otf",400),embedFont("Vonca","Vonca-Medium.otf",500),
    embedFont("Vonca","Vonca-Semibold.otf",600),embedFont("Vonca","Vonca-Bold.otf",700),
    embedFont("GE","GE-SS-Text-Light.otf","300 400"),embedFont("GE","GE-Dinar-One-Medium.otf",500)
  ].join("\n"); } catch { FONT = ""; }
  return FONT;
};
export const NJR_TYPE = { display: `"Vonca",sans-serif`, text: `"Vonca","GE",sans-serif`, arabic: `"GE","Vonca",sans-serif` };

export function renderDeckHTML(deck, meta) {
  const pages = [];
  const total = deck.slides.length + 1;
  const cover = FIELDS.navy;
  pages.push(`<section class="page cover" style="background:${cover.bg};color:${cover.fg}">${header(deck, cover)}
    <div class="cv"><div class="kick" style="color:${cover.dim}">${deck.client ? "FOR " + esc(deck.client.name.toUpperCase()) : "NOJARA · HAMZA"}</div>
    <h1 style="font-size:${heroSize(deck.title)}px">${esc(deck.title)}</h1><div class="rule" style="background:${cover.accent}"></div><p class="body">${esc(deck.subtitle)}</p></div>
    ${footer(deck, cover, 1, total, meta)}</section>`);
  deck.slides.forEach((s, i) => {
    let key = ORDER[i % ORDER.length];
    if (s.type === "close") key = i % 2 ? "red" : "black";
    const f = { ...FIELDS[key], img: meta.img || {} };
    pages.push(`<section class="page t-${s.type}" style="background:${f.bg};color:${f.fg}">${header(deck, f)}<div class="main">${slideBody(s, f)}</div>${footer(deck, f, i + 2, total, meta)}</section>`);
  });
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(deck.title)} · NOJARA HAMZA</title>
<style>${fontFace()}
@page{size:1080px 1920px;margin:0}
*{box-sizing:border-box}html,body{margin:0;padding:0;background:#111}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:1080px;height:1920px;position:relative;overflow:hidden;padding:96px 72px 120px;display:flex;flex-direction:column;page-break-after:always;break-after:page}
h1,h2,.ft,.client,.ct,.stat b,.share b,.apx h4{font-family:${NJR_TYPE.display};text-transform:uppercase;font-weight:400;font-synthesis:none;letter-spacing:-.025em}
.wm{font-family:"Jaapokki Subtract","Vonca",sans-serif}
body,.body,.meta,.kick,.cer,.tag,.bl,.bv,.stat span,.cp,.dl,.next,.fi b,.fi p,.fi span,.src,.pic figcaption,.apx{font-family:${NJR_TYPE.text}}
:lang(ar),[dir=rtl]{font-family:${NJR_TYPE.arabic}}
header{display:flex;align-items:center;justify-content:space-between;min-height:70px}
.cer{font-size:24px;letter-spacing:.42em;font-weight:600}.cer.s{font-size:16px;margin-left:16px}
.client{font-size:64px;line-height:1}.tag{font-size:18px;letter-spacing:.24em}
footer{margin-top:auto;display:flex;align-items:center;justify-content:space-between;font-size:18px;letter-spacing:.18em;text-transform:uppercase}
.fb{display:flex;align-items:center}.meta{text-align:right}
.main{flex:1;display:flex;flex-direction:column;justify-content:center}
.kick{font-size:24px;letter-spacing:.32em;text-transform:uppercase;margin-bottom:36px;font-weight:600}
h1{font-size:150px;line-height:.9;margin:0}h2{line-height:.95;margin:0 0 72px}
.rule{width:160px;height:10px;margin:56px 0}
.body{font-size:38px;line-height:1.45;margin:0;max-width:880px}
.cover .cv{flex:1;display:flex;flex-direction:column;justify-content:center}
.stats{display:grid;grid-template-columns:1fr;gap:40px}.stat{border-top:4px solid;padding-top:24px;display:flex;align-items:baseline;gap:32px}
.stat b{font-size:190px;line-height:.86}.stat span{font-size:32px;letter-spacing:.06em;text-transform:uppercase}
.bars{display:flex;flex-direction:column;gap:46px}.bar{display:grid;grid-template-columns:1fr;gap:12px}.bl{font-size:30px;text-transform:uppercase;letter-spacing:.1em}
.bt{height:64px;width:100%}.bt i{display:block;height:100%}.bv{font-size:34px;font-weight:600}
.flow text{text-transform:uppercase}
.compare{display:grid;grid-template-rows:1fr auto 1fr;gap:28px;flex:0 0 auto}.col{padding:48px}.arrow{font-size:96px;text-align:center;line-height:1}
.ct{font-size:64px;margin-bottom:28px}.cp{font-size:34px;line-height:1.35;margin:14px 0}
.share{display:flex;flex-direction:column;gap:36px}.share b{font-size:220px;line-height:.86}.share .bt{height:96px}.share .bt i{display:block;height:100%}.dl{font-size:34px;letter-spacing:.06em;text-transform:uppercase}
.next{margin-top:80px;border-top:4px solid;padding-top:28px;font-size:44px;line-height:1.3}.next span{display:block;font-size:22px;letter-spacing:.3em;margin-bottom:14px}
.fnd{display:flex;flex-direction:column;gap:30px}.fi{display:grid;grid-template-columns:90px 1fr;gap:20px;border-top:3px solid;padding-top:22px}
.fi b{font-size:34px}.fi p{margin:0 0 10px;font-size:34px;line-height:1.3}.fi span{font-size:22px;letter-spacing:.04em}
.src{list-style:decimal;margin:0;padding-left:48px;display:flex;flex-direction:column;gap:22px}.src li{border-top:2px solid;padding-top:14px;font-size:26px}
.src a{text-decoration:none;display:flex;flex-direction:column;gap:6px}.src b{font-size:28px}.src span{font-size:20px;word-break:break-all}
.pic{margin:0;display:flex;flex-direction:column;gap:22px}.pic img{width:100%;max-height:1180px;object-fit:contain;background:rgba(0,0,0,.06)}.pic figcaption{font-size:24px;line-height:1.4}
.t-appendix .main{justify-content:flex-start}.apx{font-size:24px;line-height:1.45}
.apx h4{font-size:40px;margin:26px 0 10px}.apx p{margin:0 0 12px}.apx li{margin:0 0 6px}
.apx table{width:100%;border-collapse:collapse;font-size:18px;line-height:1.3;margin:10px 0}.apx th{text-align:left;border-bottom:2px solid;padding:6px 10px 6px 0}.apx td{border-bottom:1px solid rgba(127,127,127,.4);padding:6px 10px 6px 0;vertical-align:top}
.apx pre{white-space:pre-wrap;font-family:Menlo,"Courier New",monospace;font-size:19px;line-height:1.35;margin:10px 0;padding:14px;border:2px solid rgba(127,127,127,.35)}.apx a{color:inherit;word-break:break-all}
@media screen{body{display:flex;flex-direction:column;align-items:center;gap:24px;padding:24px 0}.page{transform-origin:top center}}${THUMB_CSS}
</style>${THUMB_JS}</head><body>${pages.join("\n")}</body></html>`;
}

const CHROME_PATHS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
];
export function findChrome() {
  if (process.env.CEREBRO_CHROME) return existsSync(process.env.CEREBRO_CHROME) ? process.env.CEREBRO_CHROME : null;
  return CHROME_PATHS.find((p) => existsSync(p)) || null;
}

// v1.26 checkpoint thumbnails: the first page of a 9:16 PDF as a 324x576 PNG (the "#thumb" hash removes the screen padding)
export function htmlToPng(htmlFile, pngFile, { timeoutMs = 60000 } = {}) {
  const chrome = findChrome();
  if (!chrome) return Promise.resolve({ ok: false, reason: "Chrome was not found, so there is no thumbnail." });
  const args = ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--window-size=1080,1920",
    "--force-device-scale-factor=0.3", "--virtual-time-budget=4000", `--screenshot=${pngFile}`, "file://" + path.resolve(htmlFile) + "#thumb"];
  return new Promise((resolve) => execFile(chrome, args, { timeout: timeoutMs }, (err) => resolve(existsSync(pngFile) ? { ok: true, file: pngFile } : { ok: false, reason: "Thumbnail failed: " + String(err && err.message || "no file").slice(0, 160) })));
}
const THUMB_JS = `<script>if(location.hash==="#thumb")document.documentElement.classList.add("thumb")</script>`;
const THUMB_CSS = `html.thumb body{padding:0!important;gap:0!important;display:block!important}`;

export function htmlToPdf(htmlFile, pdfFile, { timeoutMs = 60000 } = {}) {
  const chrome = findChrome();
  if (!chrome) return Promise.resolve({ ok: false, reason: "Chrome was not found, so only the HTML version was made." });
  const args = ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars",
    "--no-pdf-header-footer", "--virtual-time-budget=6000", `--print-to-pdf=${pdfFile}`, "file://" + path.resolve(htmlFile)];
  return new Promise((resolve) => {
    execFile(chrome, args, { timeout: timeoutMs }, (err) => {
      if (existsSync(pdfFile)) return resolve({ ok: true, file: pdfFile });
      resolve({ ok: false, reason: "PDF render failed: " + String(err && err.message || "no file").slice(0, 200) });
    });
  });
}

/** Pull a JSON object out of model text, tolerating a stray fence or sentence. */
export function parseDeckJson(text) {
  const s = String(text || ""); const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}

// research text to simple HTML pages (headings, lists, tables kept as monospace blocks, links clickable)
const RESEARCHERS = new Set(["Bolbol", "DAWWAR", "Sardy", "Billion", "Hesab", "Mansy", "Samna", "Karsa"]);
function mdToHtml(md) {
  const link = (t) => esc(t).replace(/https?:\/\/[^\s<>&"]+/g, (u) => `<a href="${u}">${u}</a>`).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  // markdown tables become real tables (rules, no boxes); anything that is not a clean table stays a monospace block
  const table = (rows) => { const r = rows.filter((l) => !/^\s*\|?\s*:?-{2,}/.test(l)).map(cells), n = Math.max(...r.map((x) => x.length));
    if (r.length < 2 || n > 6) return `<pre>${link(rows.join("\n"))}</pre>`;
    return `<table><thead><tr>${r[0].map((c) => `<th>${link(c)}</th>`).join("")}</tr></thead><tbody>${r.slice(1).map((x) => `<tr>${x.map((c) => `<td>${link(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`; };
  const out = []; let tbl = [], list = [];
  const flush = () => { if (tbl.length) { out.push(table(tbl)); tbl = []; } if (list.length) { out.push(`<ul>${list.map((l) => `<li>${link(l)}</li>`).join("")}</ul>`); list = []; } };
  for (const raw of String(md || "").split("\n")) { const l = raw.trimEnd();
    if (/^\s*\|/.test(l)) { if (list.length) flush(); tbl.push(l); continue; }
    if (tbl.length) flush();
    if (/^#{1,6}\s/.test(l)) { flush(); out.push(`<h4>${link(l.replace(/^#+\s*/, ""))}</h4>`); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) { list.push(l.replace(/^\s*([-*]|\d+\.)\s+/, "")); continue; }
    flush(); if (l.trim()) out.push(`<p>${link(l)}</p>`); }
  flush(); return out;
}
function appendixPages(steps) {
  const pages = [];
  for (const st of steps) { if (!RESEARCHERS.has(st.sender) || String(st.output || "").length < 200) continue;
    const blocks = mdToHtml(st.output); let cur = [], size = 0, part = 1;
    for (const b of blocks) { const w = b.replace(/<[^>]+>/g, "").length + (b.startsWith("<pre") ? 400 : 80);
      if (size + w > 2300 && cur.length) { pages.push({ type: "appendix", who: st.sender.toUpperCase(), part: part++, html: cur.join("") }); cur = []; size = 0; }
      cur.push(b); size += w; }
    if (cur.length) pages.push({ type: "appendix", who: st.sender.toUpperCase(), part, html: cur.join("") }); }
  return pages.slice(0, 24);
}
// pictures: embed them in the file so the PDF never shows a broken image
async function fetchImage(u, maxBytes = 4 << 20) {
  try { const h = new URL(u); if (!/^https?:$/.test(h.protocol) || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h.hostname)) return null;
    const r = await fetch(u, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (Macintosh) CerebroDeck/1.22" }, redirect: "follow" });
    const type = (r.headers.get("content-type") || "").split(";")[0].trim();
    if (!r.ok || !/^image\/(png|jpe?g|webp|gif)$/.test(type)) return null;
    const buf = Buffer.from(await r.arrayBuffer()); if (!buf.length || buf.length > maxBytes) return null;
    return `data:${type};base64,${buf.toString("base64")}`; } catch { return null; }
}
async function ogImage(pageUrl) {
  try { const r = await fetch(pageUrl, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (Macintosh) CerebroDeck/1.22" }, redirect: "follow" });
    if (!r.ok || !/text\/html/.test(r.headers.get("content-type") || "")) return null;
    const html = (await r.text()).slice(0, 400000);
    const m = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["'][^>]*content=["']([^"']+)["']/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["']/i);
    return m ? new URL(m[1].replace(/&amp;/g, "&"), r.url || pageUrl).href : null; } catch { return null; }
}

export async function buildDeck({ dir, chainId, task, steps, compose }) {
  const material = steps.map((s) => s.output || "").join("\n");
  const urls = urlsIn(material), isImg = (u) => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u);
  // pictures the agents named, plus the share image of the first source pages they cited
  const images = urls.filter(isImg).slice(0, 6);
  for (const u of urls.filter((u) => !isImg(u)).slice(0, 6)) { if (images.length >= 6) break; const og = await ogImage(u); if (og && !images.includes(og)) { images.push(og); urls.push(og); } }
  let deck = null, source = "composer";
  if (compose) { try { deck = parseDeckJson(await compose({ images })); } catch { deck = null; } }
  deck = deck ? normalizeDeck(deck, task, { urls }) : (source = "fallback", fallbackDeck(task, steps));
  const img = {};
  for (const s of deck.slides) if (s.type === "image" && !img[s.url]) { const d = await fetchImage(s.url); if (d) img[s.url] = d; }
  deck.slides = deck.slides.filter((s) => s.type !== "image" || img[s.url]);   // a picture that will not load is left out, never shown broken
  // no picture slide but pictures exist: add one after the opening slide
  if (!deck.slides.some((s) => s.type === "image") && images.length) for (const u of images) { const d = await fetchImage(u); if (d) { img[u] = d; deck.slides.splice(1, 0, { type: "image", headline: "From the source", url: u, caption: "", credit: "" }); break; } }
  // the research itself, in full, before the closing page
  const apx = appendixPages(steps), close = deck.slides[deck.slides.length - 1]?.type === "close" ? deck.slides.pop() : null;
  if (!deck.slides.some((s) => s.type === "sources") && urls.filter((u) => !isImg(u)).length) deck.slides.push({ type: "sources", headline: "Sources", items: urls.filter((u) => !isImg(u)).slice(0, 14).map((u) => ({ title: host(u), url: u })) });
  deck.slides.push(...apx); if (close) deck.slides.push(close);
  const meta = { ref: "Nº " + String(chainId).replace(/^CH-/, "").slice(-6), date: new Date().toISOString().slice(0, 10), img };
  const base = "HAMZA-" + (deck.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "deck");
  const htmlFile = path.join(dir, base + ".html"), pdfFile = path.join(dir, base + ".pdf");
  writeFileSync(htmlFile, renderDeckHTML(deck, meta));
  const pdf = await htmlToPdf(htmlFile, pdfFile, { timeoutMs: 120000 });
  const png = await htmlToPng(htmlFile, path.join(dir, base + ".png"));
  return { deck, source, htmlFile, thumbFile: png.ok ? png.file : null, pdfFile: pdf.ok ? pdfFile : null, pdfNote: pdf.ok ? null : pdf.reason, pages: deck.slides.length + 1, sources: urls.length, pictures: Object.keys(img).length };
}

// ---------- v1.26 every agent's own output as a PDF (NJR_SYS_26 Vertical) ----------
// Cover = the agent's first line as a declaration (S01) on navy; then the work itself on paper pages (D3 informational),
// paginated so nothing shrinks to fit (overflow makes the next page). Logo only on the cover (quiet provenance).
const stepWeight = (b) => { const t = b.replace(/<[^>]+>/g, ""), n = t.length;
  if (b.startsWith("<table")) return (b.match(/<tr>/g) || []).reduce((a) => a + 1.3, 1) + Math.ceil(n / 160);
  if (b.startsWith("<pre")) return t.split("\n").reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 78)), 0) * 0.62 + 1;
  if (b.startsWith("<h4")) return 2.6;
  if (b.startsWith("<ul")) return (b.match(/<li>/g) || []).length * 0.6 + Math.ceil(n / 58);
  return Math.ceil(n / 60) + 0.6; };
export function stepPages(output, budget = 35) {
  const blocks = [], pages = []; let cur = [], used = 0;
  for (const b of mdToHtml(output)) {   // a paragraph longer than half a page is cut at sentence ends into page-sized parts
    if (!b.startsWith("<p>") || stepWeight(b) <= budget / 2) { blocks.push(b); continue; }
    const parts = b.slice(3, -4).split(/(?<=[.!?])\s+/); let acc = "";
    for (const sn of parts) { if (acc && Math.ceil((acc.length + sn.length) / 60) > budget / 2) { blocks.push(`<p>${acc}</p>`); acc = ""; } acc += (acc ? " " : "") + sn; }
    if (acc) blocks.push(`<p>${acc}</p>`); }
  blocks.forEach((b, i) => { if (b.startsWith("<h4") && blocks[i + 1]) { blocks[i + 1] = b + blocks[i + 1]; blocks[i] = ""; } });   // a heading never ends a page alone
  for (const b of blocks.filter(Boolean)) { const w = b.startsWith("<h4") ? 2.6 + stepWeight(b.slice(b.indexOf("</h4>") + 5)) : stepWeight(b);
    if (used + w > budget && cur.length) { pages.push(cur.join("")); cur = []; used = 0; }
    cur.push(b); used += w; }
  if (cur.length) pages.push(cur.join(""));
  return pages.length ? pages : ["<p>(The agent returned no text.)</p>"];
}
// 27 Nov 2026 (39): the NASA_ON_AIR layout stays the master system, but every agent's document carries that agent's colour
// and face, dominant and clear, so 39 can tell whose document it is at a glance. Colours and faces: assets/agents/personas.json.
let PERSONAS = null;
export function personaOf(code) {
  if (!PERSONAS) { try { PERSONAS = JSON.parse(readFileSync(path.resolve("assets/agents/personas.json"), "utf8")).agents || []; } catch { PERSONAS = []; } }
  const p = PERSONAS.find((x) => x.code === code); if (!p) return null;
  let face = null; try { face = "data:image/png;base64," + readFileSync(path.resolve("assets/agents/face", code + ".png")).toString("base64"); } catch {}
  return { ...p, faceData: face };
}
const lum = (hex) => { const n = parseInt(String(hex).slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const mix = (hex, to, t) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16), ch = (x, s) => (x >> s) & 255;
  return "#" + [16, 8, 0].map((s) => Math.round(ch(a, s) * (1 - t) + ch(b, s) * t).toString(16).padStart(2, "0")).join(""); };
export function agentFields(color) {
  const light = lum(color) > .32, ink = light ? NJR.black : NJR.white;
  return {
    cover: { bg: color, fg: ink, dim: light ? "rgba(29,29,27,.72)" : "rgba(255,255,255,.78)", accent: ink, logo: light ? "dark" : "light" },
    mark: lum(color) > .25 ? mix(color, NJR.black, .45) : color,   // the agent colour, deep enough to read on paper
  };
}
export function renderStepHTML({ agent, code, output, task, chainId, project, date }) {
  const lines = String(output || "").split("\n").map((l) => l.replace(/^[#>*\-\s]+/, "").trim()).filter(Boolean);
  const first = (lines[0] || `${agent} delivery`).replace(/\*\*/g, ""), cut = words(first, 12);
  const head = first.split(/\s+/).length <= 12 ? first.replace(/[.:;]+$/, "") : (cut.includes(",") ? cut.slice(0, cut.lastIndexOf(",")) : cut);
  const blocks = mdToHtml(output);
  const P = personaOf(code), AF = P && P.color ? agentFields(P.color) : null;
  const ref = "Nº " + String(chainId || "").replace(/^CH-/, "").slice(-6), cover = AF ? { ...FIELDS.navy, ...AF.cover } : FIELDS.navy, doc = AF ? { ...FIELDS.paper, accent: AF.mark } : FIELDS.paper;
  const chip = AF ? `<span class="chip" style="background:${P.color};color:${AF.cover.fg}">${esc(agent.toUpperCase())}</span>` : esc(agent.toUpperCase());
  const foot = (f) => `<footer style="color:${f.dim}"><div class="fb">${f === cover ? esc(agent.toUpperCase()) : chip} · ${esc(code)}</div><div class="meta">${esc(ref)} · ${esc(date)} · <span class="pn"></span></div></footer>`;
  const faceBig = P && P.faceData ? `<div class="who"><img class="face" src="${P.faceData}" alt=""><div><div class="wn">${esc(agent)}</div><div class="wr">${esc(P.role || "")}</div></div></div>` : "";
  const coverPage = `<section class="page cover" style="background:${cover.bg};color:${cover.fg}"><header>${logo(cover, 40)}<div class="cer">HAMZA</div></header>
    <div class="cv">${faceBig}<div class="kick" style="color:${cover.dim}">${esc((project ? project + " · " : "") + agent).toUpperCase()}</div>
    <h1 style="font-size:${Math.min(heroSize(head), 150)}px">${esc(head)}</h1><div class="rule" style="background:${cover.accent}"></div>
    <p class="body" style="color:${cover.dim}">${esc(words(task, 40))}</p></div>${foot(cover)}</section>`;
  const band = AF ? `<div class="band" style="background:${P.color}"></div>` : "", mini = P && P.faceData ? `<img class="mface" src="${P.faceData}" alt="">` : "";
  const tpl = `<section class="page t-step" style="background:${doc.bg};color:${doc.fg}">${band}<div class="kick" style="color:${doc.accent}">${mini}${esc(agent.toUpperCase())}<span class="pk"></span></div><div class="apx"></div>${foot(doc)}</section>`;
  // the browser measures and paginates before printing: overflow makes the next page, nothing shrinks, nothing is cut,
  // a heading never ends a page alone, and a paragraph taller than a page is split at sentence ends
  const script = `<script>(function(){var B=${JSON.stringify(blocks).replace(/</g, "\\u003c")},T=${JSON.stringify(tpl).replace(/</g, "\\u003c")};
var body=document.body;function page(){var d=document.createElement("div");d.innerHTML=T;var p=d.firstElementChild;body.appendChild(p);return p.querySelector(".apx")}
function over(a){return a.scrollHeight>a.clientHeight+1}
function el(h){var d=document.createElement("div");d.innerHTML=h;return d.firstElementChild}
function carryTo(){var carry=[];while(a.lastElementChild&&a.lastElementChild.tagName==="H4"){carry.unshift(a.lastElementChild);a.removeChild(a.lastElementChild)}
 if(a.children.length)a=page();carry.forEach(function(c){a.appendChild(c)})}
var a=page();for(var i=0;i<B.length;i++){var e=el(B[i]);a.appendChild(e);if(!over(a))continue;
 if(e.tagName==="P"){var parts=e.textContent.split(/(?<=[.!?])\\s+/);a.removeChild(e);var cur=document.createElement("p");a.appendChild(cur);
  for(var k=0;k<parts.length;k++){var prev=cur.textContent;cur.textContent=(prev?prev+" ":"")+parts[k];if(!over(a))continue;
   cur.textContent=prev;if(!prev){a.removeChild(cur);carryTo()}else{a=page()}cur=document.createElement("p");cur.textContent=parts[k];a.appendChild(cur)}
  continue}
 a.removeChild(e);carryTo();a.appendChild(e)}
var ps=document.querySelectorAll(".page"),n=ps.length;ps.forEach(function(p,j){var s=p.querySelector(".pn");if(s)s.textContent=String(j+1).padStart(2,"0")+"/"+String(n).padStart(2,"0");var k=p.querySelector(".pk");if(k&&j>1)k.textContent=" · "+j});
document.documentElement.setAttribute("data-pages",n)})();</script>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(agent)} · ${esc(head)} · NOJARA HAMZA</title><style>${fontFace()}
@page{size:1080px 1920px;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#111}body{-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:${NJR_TYPE.text}}
.page{width:1080px;height:1920px;position:relative;overflow:hidden;padding:96px 72px 120px;display:flex;flex-direction:column;page-break-after:always;break-after:page}
h1,.apx h4{font-family:${NJR_TYPE.display};text-transform:uppercase;font-weight:400;font-synthesis:none;letter-spacing:-.025em}
header{display:flex;align-items:center;justify-content:space-between;min-height:70px}.cer{font-size:24px;letter-spacing:.42em}
.cover .cv{flex:1;display:flex;flex-direction:column;justify-content:center}h1{line-height:.9;margin:0}
.kick{font-size:22px;letter-spacing:.3em;text-transform:uppercase;margin-bottom:36px}.rule{width:160px;height:10px;margin:56px 0}
.body{font-size:36px;line-height:1.3;margin:0;max-width:880px}
.apx{font-size:32px;line-height:1.32;flex:1 1 auto;min-height:0;overflow:hidden}.apx>:first-child{margin-top:0}.apx h4{font-size:48px;line-height:.95;margin:30px 0 16px}.apx p{margin:0 0 18px}.apx ul{margin:0 0 18px;padding-left:36px}.apx li{margin:0 0 8px}
.apx pre{white-space:pre-wrap;font-family:Menlo,"Courier New",monospace;font-size:20px;line-height:1.35;margin:12px 0 20px;padding:16px 0;border-top:2px solid;border-bottom:2px solid}
.apx table{width:100%;border-collapse:collapse;font-size:22px;line-height:1.3;margin:12px 0 22px}.apx th{text-align:left;font-size:18px;letter-spacing:.1em;text-transform:uppercase;border-bottom:2px solid;padding:8px 12px 8px 0}
.apx td{border-bottom:1px solid rgba(29,29,27,.25);padding:10px 12px 10px 0;vertical-align:top}
.apx a{color:inherit;word-break:break-all}:lang(ar),[dir=rtl]{font-family:${NJR_TYPE.arabic}}
footer{margin-top:24px;display:flex;align-items:center;justify-content:space-between;font-size:18px;letter-spacing:.18em;text-transform:uppercase}
.band{position:absolute;left:0;top:0;bottom:0;width:56px}.band+.kick{margin-left:-8px}.t-step{padding-left:112px!important}.t-step .kick{display:flex;align-items:center;gap:20px}.mface{width:96px;height:96px;border-radius:50%;background:rgba(29,29,27,.06)}
.chip{display:inline-block;padding:6px 14px;border-radius:999px;letter-spacing:.18em}.who{display:flex;align-items:center;gap:36px;margin-bottom:64px}
.face{width:300px;height:300px;border-radius:50%;background:rgba(255,255,255,.14);box-shadow:0 0 0 8px rgba(255,255,255,.22)}.wn{font-family:${NJR_TYPE.display};font-size:84px;line-height:.9;text-transform:uppercase}.wr{font-size:28px;letter-spacing:.14em;text-transform:uppercase;margin-top:14px;opacity:.8}
.apx th{border-bottom-color:currentColor}
@media screen{body{display:flex;flex-direction:column;align-items:center;gap:24px;padding:24px 0}}${THUMB_CSS}
</style>${THUMB_JS}</head><body>${coverPage}${script}</body></html>`;
}
export async function buildStepPdf({ dir, step, task, chainId, project }) {
  const n = String(step.step ?? 0).padStart(2, "0"), safeName = String(step.agent || "agent").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const base = `${n}-${safeName}`, htmlFile = path.join(dir, base + ".html"), pdfFile = path.join(dir, base + ".pdf");
  // 28 Nov 2026 (39): the step PDF is the designed visual document (charts, numbers, insights, full pages) in the agent's colour;
  // the older text layout is only the fallback if the visual one cannot be built.
  let html = null;
  try { const { vizDocHTML } = await import("./viz-doc.mjs"); html = vizDocHTML({ code: step.code, name: step.agent, text: step.output }); } catch { html = null; }
  writeFileSync(htmlFile, html || renderStepHTML({ agent: step.agent, code: step.code, output: step.output, task, chainId, project, date: new Date().toISOString().slice(0, 10) }));
  const pdf = await htmlToPdf(htmlFile, pdfFile, { timeoutMs: 90000 });
  const png = await htmlToPng(htmlFile, path.join(dir, base + ".png"));
  return { htmlFile, pdfFile: pdf.ok ? pdfFile : null, thumbFile: png.ok ? png.file : null, note: pdf.ok ? null : pdf.reason };
}
