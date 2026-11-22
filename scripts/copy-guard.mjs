#!/usr/bin/env node
// HAMZA COPY GUARD (spec v2.0, 0.3.8): no vendor, tool or model names in anything a visitor can see or hear.
//   node scripts/copy-guard.mjs            checks, prints every hit, exits 1 if there is one (npm run build runs it first)
//   node scripts/copy-guard.mjs --list     the banned terms
// What is checked:
//   src/js/*.js and src/audio/*.js  every quoted string and template text (comments and code names such as ElevenLabsClient are not copy)
//   src/css/*.css                    content:"…" text only (class names are not copy)
//   vendor/env/*.json, world.json    every text value, except "source" (where a world's data came from, for developers; never served)
//   exports/hamza-prompt*.txt|md     the whole text, when Tarek exports Hamza's ElevenLabs prompt there
// A line a developer must keep as it is can end with the comment  copy-guard: allow  (say why next to it).
// Not covered: brain.mjs and hamza.mjs messages, raw errors and internal ids. Those need a person's review.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const BANNED = [
  ["Lovart", /lovart/i], ["Higgsfield", /higgs\s*field/i], ["prompt(s)", /\bprompts?\b/i],
  ["ElevenLabs", /eleven\s*labs/i], ["Claude", /\bclaude\b/i], ["Anthropic", /anthropic/i],
  ["Grok / xAI", /\bgrok\b|\bx\.?ai\b/i], ["OpenAI / GPT", /open\s*ai|\bchat\s*gpt\b|\bgpt-?\d/i], ["Gemini", /\bgemini\b/i],
  ["Midjourney", /mid\s*journey/i], ["Runway", /\brunway\s*(ml|gen)/i], ["Kling", /\bkling\b/i], ["Veo", /\bveo\s*\d/i], ["Sora", /\bsora\b/i],
  ["Sonnet / Opus / Haiku (model)", /\b(claude[- ])?(sonnet|opus|haiku)[- ]?\d/i],
  // Arabic transliterations
  ["لوفارت", /لوفارت/], ["هيغز فيلد", /هيغز|هيجز/], ["إيلفن لابز", /[إا]يل?ف[ين]\s*لاب/], ["كلود", /كلود/], ["أنثروبيك", /[أا]نثروب/], ["جروك", /جروك|غروك/], ["برومبت", /برومبت/],
];
const hitsIn = (text) => BANNED.filter(([, re]) => re.test(text)).map(([n]) => n);

// ---------- quoted text in a JS file: a small tokenizer (strings, templates, comments, regex literals)
export function jsStrings(src) {
  const out = []; let i = 0, line = 1, prev = "";   // prev: last significant char, to tell a regex from a division
  const push = (s, ln) => { if (s.trim()) out.push({ text: s, line: ln }); };
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === "\n") { line++; i++; continue; }
    if (c === "/" && d === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && d === "*") { i += 2; while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] === "\n") line++; i++; } i += 2; continue; }
    if (c === "'" || c === '"') { const q = c, ln = line; let s = ""; i++;
      while (i < src.length && src[i] !== q) { if (src[i] === "\\") { s += src[i + 1] || ""; i += 2; continue; } if (src[i] === "\n") { line++; break; } s += src[i++]; }
      i++; push(s, ln); prev = q; continue; }
    if (c === "`") { const ln = line; let s = "", depth = 0; i++;   // template text; ${…} code is skipped, nested strings in it are rare in this repo
      while (i < src.length) { const t = src[i];
        if (t === "\\") { s += src[i + 1] || ""; i += 2; continue; }
        if (t === "\n") line++;
        if (!depth && t === "`") break;
        if (t === "$" && src[i + 1] === "{") { depth++; i += 2; s += " "; continue; }
        if (depth && t === "{") depth++;
        if (depth && t === "}") { depth--; i++; continue; }
        if (!depth) s += t; i++; }
      i++; push(s, ln); prev = "`"; continue; }
    if (c === "/" && (prev === "" || "(,=:[!&|?{};+-*%<>~^".includes(prev) || /(?:return|typeof|case|in|of)$/.test(src.slice(Math.max(0, i - 8), i).trimEnd()))) {
      i++; let cls = false; while (i < src.length && (src[i] !== "/" || cls)) { if (src[i] === "\\") i++; else if (src[i] === "[") cls = true; else if (src[i] === "]") cls = false; else if (src[i] === "\n") break; i++; }
      i++; while (/[a-z]/i.test(src[i] || "")) i++; prev = "/"; continue; }
    if (!/\s/.test(c)) prev = c; i++;
  }
  return out;
}
function cssContent(src) { const out = []; src.split("\n").forEach((l, k) => { for (const m of l.matchAll(/content\s*:\s*(["'])(.*?)\1/g)) out.push({ text: m[2], line: k + 1 }); }); return out; }
function jsonTexts(obj, p = "", out = []) {
  if (typeof obj === "string") out.push({ text: obj, line: p });
  else if (obj && typeof obj === "object") for (const [k, v] of Object.entries(obj)) { if (k === "source") continue; jsonTexts(v, p ? `${p}.${k}` : k, out); }
  return out;
}

export function scan(root = ROOT) {
  const found = [], rel = (f) => path.relative(root, f);
  const files = (dir, re) => existsSync(dir) ? readdirSync(dir).filter((f) => re.test(f)).map((f) => path.join(dir, f)) : [];
  const allow = (src, line) => typeof line === "number" && /copy-guard:\s*allow/.test(src.split("\n")[line - 1] || "");
  for (const f of [...files(path.join(root, "src/js"), /\.js$/), ...files(path.join(root, "src/audio"), /\.js$/)]) {
    const src = readFileSync(f, "utf8");
    for (const s of jsStrings(src)) { const h = hitsIn(s.text); if (h.length && !allow(src, s.line)) found.push({ file: rel(f), where: s.line, terms: h, text: s.text }); }
  }
  for (const f of files(path.join(root, "src/css"), /\.css$/)) {
    const src = readFileSync(f, "utf8");
    for (const s of cssContent(src)) { const h = hitsIn(s.text); if (h.length && !allow(src, s.line)) found.push({ file: rel(f), where: s.line, terms: h, text: s.text }); }
  }
  for (const f of [...files(path.join(root, "vendor/env"), /\.json$/), path.join(root, "world.json")].filter(existsSync)) {
    let j; try { j = JSON.parse(readFileSync(f, "utf8")); } catch (e) { found.push({ file: rel(f), where: "-", terms: ["unreadable JSON"], text: e.message }); continue; }
    for (const s of jsonTexts(j)) { const h = hitsIn(s.text); if (h.length) found.push({ file: rel(f), where: s.line, terms: h, text: s.text }); }
  }
  for (const f of files(path.join(root, "exports"), /^hamza-prompt.*\.(txt|md)$/)) {
    readFileSync(f, "utf8").split("\n").forEach((l, k) => { const h = hitsIn(l); if (h.length) found.push({ file: rel(f), where: k + 1, terms: h, text: l }); });
  }
  return found;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--list")) { console.log(BANNED.map(([n]) => n).join("\n")); process.exit(0); }
  const found = scan();
  if (!found.length) { console.log("copy-guard: clean. No vendor, tool or model names in the stage copy, worlds or Hamza's exported prompt."); process.exit(0); }
  console.log(`copy-guard: ${found.length} place(s) name a vendor, tool or model in what a visitor can see or hear:\n`);
  for (const h of found) { const t = h.text.replace(/\s+/g, " "); const m = t.search(BANNED.find(([n]) => n === h.terms[0])[1]);
    console.log(`  ${h.file}:${h.where}  [${h.terms.join(", ")}]  …${t.slice(Math.max(0, m - 50), m + 70)}…`); }
  console.log("\nRewrite the copy (spec 0.3.8), or end the line with  // copy-guard: allow  and say why.");
  process.exit(1);
}
