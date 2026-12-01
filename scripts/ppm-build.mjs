#!/usr/bin/env node
/* NOJARA master PPM builder (29 Nov 2026, 39's order: "this should be locked as the master outputs, same exact format,
   mobile first and desktop, two clean versions").

   The structure is 39's HAMZA_MASTER_PPM.html: 46 slides, 9 acts, fixed order, fields, layouts, chrome and provenance labels.
   Agents never write slides. They write a PPM FILL SHEET (one line per slot). This file turns one sheet into:
     <name>-desktop.html   1920x1080, 16:9, the master's own markup with every slot filled
     <name>-mobile.html    1080x1920, 9:16, mobile first, the same 46 slides, same acts, same order, same slots
   A slot left empty keeps its labelled placeholder and is listed in the report, so a gap is visible, never invented.

   CLI:  node scripts/ppm-build.mjs <fill-sheet.txt> <out-dir> [name]
         node scripts/ppm-build.mjs --template <out-dir>      (the two clean templates, every slot a placeholder) */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PPM_DIR = path.resolve(HERE, "..", "contracts", "unmade", "ppm");
const NOJARA = { dark: "https://a.lovart.ai/artifacts/user/FbJUclucU16DuwOX.png", light: "https://a.lovart.ai/artifacts/user/aNZR3KcSNG1SI8ru.png" };
const START = "=== PPM FILL SHEET ===", END = "=== END PPM FILL SHEET ===";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escA = (s) => esc(s).replace(/"/g, "&quot;");
const lines = (s) => esc(s).split("\n").join("<br>");

export function loadModel(dir = PPM_DIR) { return JSON.parse(readFileSync(path.join(dir, "ppm-model.json"), "utf8")); }

/** Find a fill sheet inside an agent's output (between the markers) or take the whole text. */
export function findSheet(text) {
  const t = String(text || ""), a = t.lastIndexOf(START);
  if (a < 0) return null;
  const b = t.indexOf(END, a);
  return t.slice(a + START.length, b < 0 ? undefined : b);
}

export function parseSheet(text) {
  const out = {};
  for (const raw of String(text || "").split(/\r?\n/)) {
    const l = raw.replace(/^\s*[-*]\s+/, "").trim();
    if (!l || l.startsWith("#")) continue;
    const m = l.match(/^`?([a-z][a-z0-9]*(?:\.[a-z0-9]+)+)`?\s*[=:]\s*(.*)$/i);
    if (!m) continue;
    const v = m[2].trim().replace(/^`|`$/g, "");
    if (v) out[m[1].toLowerCase()] = v.split(/\s\|\s/).join("\n");
  }
  return out;
}

function phSvg(label, sub, tone = "#3a3d3f") {
  sub = String(sub || "").replace(/[<>&"']/g, "").slice(0, 46);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 1000' preserveAspectRatio='xMidYMid slice'><rect width='1000' height='1000' fill='${tone}'/><path d='M0 0L1000 1000M1000 0L0 1000' stroke='#4a4e51' stroke-width='2'/><text x='500' y='492' font-family='monospace' font-size='34' fill='#cfcdc7' text-anchor='middle' letter-spacing='4'>${label}</text><text x='500' y='540' font-family='monospace' font-size='22' fill='#9a9893' text-anchor='middle'>${sub}</text></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
const isUrl = (v) => /^(https?:\/\/|data:image\/|\.{0,2}\/|[\w-]+\/)[^\s]*$/i.test(v || "") && !/^pending/i.test(v || "");

function brandOf(fill) {
  const partners = [];
  for (const p of ["p1", "p2", "p3"]) {
    const dark = fill[`logo.${p}.dark`], light = fill[`logo.${p}.light`], name = fill[`logo.${p}.name`];
    if (dark || light) partners.push({ name: name || "Partner", dark: dark || light, light: light || dark });
  }
  return { partners };
}

/** Check a sheet against the model: what is filled, pending, missing or unknown. */
export function checkSheet(model, fill) {
  const slots = model.slides.flatMap((s) => s.items.filter((i) => i.slot));
  const known = new Set(slots.map((i) => i.slot));
  const missing = [], pending = [];
  for (const i of slots) { const v = fill[i.slot]; if (!v) missing.push(i.slot); else if (i.type === "image" && !isUrl(v)) pending.push(i.slot); }
  const unknown = Object.keys(fill).filter((k) => !known.has(k) && !/^(meta|logo)\./.test(k));
  return { slides: model.slides.length, slots: slots.length, filled: slots.length - missing.length, missing, pending, unknown, title: fill["meta.title"] || "" };
}

// ---------------- desktop: 39's markup, slots filled ----------------
export function renderDesktop(model, fill, dir = PPM_DIR) {
  let h = readFileSync(path.join(dir, "ppm-master-desktop.src.html"), "utf8");
  // text slots: <tag ... data-slot="sNN.tN" ...>placeholder</tag>
  h = h.replace(/<([a-z0-9]+)([^>]*?)data-slot="(s\d+\.t\d+)"([^>]*)>([\s\S]*?)<\/\1>/g, (all, tag, a, id, b) => {
    const v = fill[id]; return v ? `<${tag}${a}data-slot="${id}"${b}>${lines(v)}</${tag}>` : all;
  });
  // image slots and partner logos (attribute order is not fixed, so each <img> is read whole)
  const brand = brandOf(fill), used = Object.keys(fill).length > 0;
  h = h.replace(/<img\b[^>]*>/g, (tag) => {
    const slot = (tag.match(/data-slot="(s\d+\.i\d+)"/) || [])[1], logo = (tag.match(/data-logo="(p\d)"/) || [])[1];
    if (slot) {
      const v = fill[slot]; if (!v) return tag;
      const src = isUrl(v) ? v : phSvg(slot.toUpperCase().replace(".", " · ") + " · PENDING", v.replace(/^pending:?\s*/i, ""), "#4a3f32");
      return tag.replace(/src="[^"]*"/, `src="${escA(src)}"`);
    }
    if (logo) {
      const P = brand.partners[Number(logo.slice(1)) - 1], tone = (tag.match(/data-tone="(dark|light)"/) || [])[1];
      if (!P) return used ? `<!--logo ${logo} not used-->` : tag;
      return tag.replace(/src="[^"]*"/, `src="${escA(tone === "dark" ? P.dark : P.light)}"`).replace(/alt="[^"]*"/, `alt="${escA(P.name)}"`);
    }
    return tag;
  });
  if (used) h = h.replace(/<div class="logo-bar-divider"><\/div>\s*<!--logo p\d not used-->/g, "").replace(/<div style="width:1px;height:48px;background:#CFCDC7;margin:0 40px;"><\/div>\s*<!--logo p\d not used-->/g, "");
  h = h.replace("{{meta.title}}", esc(fill["meta.title"] || "NOJARA MASTER PPM"));
  h = h.replace("<head>", `<head>\n<script>window.PPM_BRAND=${JSON.stringify(brand)};</script>`);
  return h;
}

// ---------------- mobile first: 1080x1920, the same 46 slides ----------------
const PROV = /^(CINEMATIC RECONSTRUCTION|SOURCE \/ REFERENCE|HISTORICAL REFERENCE PLATE|CINEMATIC FRAME|IDENTITY LOCKED — DO NOT SUBSTITUTE)$/;
function mItem(it, fill, extra = "") {
  const v = it.type === "locked" ? it.text : (fill[it.slot] || it.placeholder);
  const empty = it.type === "text" && !fill[it.slot];
  const ds = it.slot ? ` data-slot="${it.slot}"` : "";
  if (it.type === "locked" && PROV.test(it.text)) return `<div class="cr"${ds}>${lines(v)}</div>`;
  if (it.type === "locked" && it.text === "→") return "";
  const cls = { display: "d", arabic: "ar", label: "lb", body: "bd" }[it.kind] || "bd";
  const num = it.type === "locked" && /^([IVX]+|\d{1,2})$/.test(it.text) ? " nm" : "";
  return `<div class="${cls}${num}${empty ? " ph" : ""}${extra}"${ds}${cls === "ar" ? ' dir="rtl"' : ""}>${lines(v)}</div>`;
}

function mImg(it, fill) {
  const v = fill[it.slot];
  const src = v ? (isUrl(v) ? v : phSvg(it.slot.toUpperCase().replace(".", " · ") + " · PENDING", v.replace(/^pending:?\s*/i, ""), "#4a3f32"))
                : phSvg(it.slot.toUpperCase().replace(".", " · ").replace(/\bI(\d+)$/, "IMAGE $1"), it.purpose);
  return `<img data-slot="${it.slot}" src="${escA(src)}" alt="${escA(it.purpose || "")}">`;
}

function mSlide(s, fill) {
  const dark = s.field === "black" || s.field === "petrol";
  const imgs = s.items.filter((i) => i.type === "image");
  const txt = s.items.filter((i) => i.type !== "image" && !i.chrome);
  const hero = imgs.length === 1 && imgs[0].bleed;
  const n = imgs.length;
  let body = "";
  if (hero) {
    body = `<div class="bg">${mImg(imgs[0], fill)}</div><div class="scrim"></div>` +
      `<div class="m-head hero">${txt.filter((t) => !(t.type === "locked" && PROV.test(t.text))).map((t) => mItem(t, fill)).join("")}</div>` +
      `<div class="hero-cr">${txt.filter((t) => t.type === "locked" && PROV.test(t.text)).map((t) => mItem(t, fill)).join("")}</div>` +
      (s.logos ? `<div class="m-logos"></div>` : "");
  } else {
    // a text is inside an image cell when the desktop placed it in that image's frame (and the slide has more than one place to put it)
    const inCell = (t) => t.frame && (n > 1 || (t.type === "locked" && PROV.test(t.text)));
    const free = txt.filter((t) => !inCell(t));
    const head = [], list = [];
    const freeLabels = free.filter((t) => t.kind === "label" || t.type === "locked").length;
    let seenBody = false;
    for (const t of free) {
      if (t.type === "locked" && PROV.test(t.text)) { list.push(t); continue; }
      if (t.kind === "display" && t.type === "text") head.push(t);
      else if (t.kind === "arabic") head.push(t);
      else if (t.kind === "body" && !seenBody && !list.length) { head.push(t); seenBody = true; }
      else if (t.kind === "label" && freeLabels <= 2 && !list.length) head.push(t);
      else list.push(t);
    }
    // a locked number or PHASE word joins the next item in one list cell
    const cells = []; let carry = [];
    for (const t of list) { if (t.type === "locked" && !PROV.test(t.text)) { carry.push(t); continue; } cells.push([...carry, t]); carry = []; }
    if (carry.length) cells.push(carry);
    const cols = n === 0 ? (cells.length > 6 ? 2 : 1) : 2;
    const listHtml = cells.length ? `<div class="m-list c${cols}">${cells.map((c) => `<div class="li">${c.map((t) => mItem(t, fill)).join("")}</div>`).join("")}</div>` : "";
    const gc = n <= 3 ? 1 : n <= 8 ? 2 : 3, gr = Math.ceil(n / gc);
    const grid = n ? `<div class="m-grid" style="grid-template-columns:repeat(${gc},minmax(0,1fr));grid-template-rows:repeat(${gr},minmax(0,1fr))">${imgs.map((im, k) => {
      const own = txt.filter((t) => inCell(t) && t.frame === im.slot);
      const nums = own.filter((t) => t.type === "locked" && /^[IVX]+$/.test(t.text));
      const rest = own.filter((t) => !nums.includes(t));
      const span = gc > 1 && k === n - 1 && n % gc ? ` style="grid-column:span ${gc - (n % gc) + 1}"` : "";
      return `<div class="cell"${span}>${mImg(im, fill)}<div class="cs"></div>${nums.map((t) => mItem(t, fill, " cn")).join("")}<div class="ov">${rest.map((t) => mItem(t, fill)).join("")}</div></div>`;
    }).join("")}</div>` : "";
    body = s.logos && !n
      ? `<div class="m-head solo colophon"><div class="m-logos"></div>${[...head, ...list].map((t) => mItem(t, fill)).join("")}</div>`
      : `<div class="m-head${n ? "" : " solo"}">${head.map((t) => mItem(t, fill)).join("")}</div>${listHtml}${grid}`;
  }
  const act = s.items.find((i) => i.chrome && /^ACT /.test(i.text));
  return `<div class="mw"><section class="m field-${s.field} ${dark ? "dk" : "lt"}${hero ? " is-hero" : ""}" id="m-${s.id}" data-n="${n}">
<div class="grain"></div>${body}
${act ? `<div class="m-act">${esc(act.text)}</div>` : ""}<div class="m-num">${String(s.n).padStart(2, "0")} / ${model_n(s)}</div><div class="m-mark"></div>
</section></div>`;
}
let MODEL_N = 46; const model_n = () => MODEL_N;

export function renderMobile(model, fill, dir = PPM_DIR) {
  MODEL_N = model.slides.length;
  const brand = brandOf(fill);
  const title = esc(fill["meta.title"] || "NOJARA MASTER PPM");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title} — PPM · mobile</title>
<!-- NOJARA MASTER PPM — LOCKED STRUCTURE, mobile first (1080x1920, 9:16). Same 46 slides, 9 acts and slots as the desktop master.
     Built by scripts/ppm-build.mjs from a PPM FILL SHEET. Do not edit by hand. -->
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Archivo:wght@400;500;700&family=Noto+Kufi+Arabic:wght@400;700&display=swap" rel="stylesheet">
<script>window.PPM_BRAND=${JSON.stringify(brand)};</script>
<style>
@font-face{font-family:'Jaapokki Subtract';src:url('https://a.lovart.ai/artifacts/user/jUOlxqs4k16mjQnU.otf') format('opentype');font-display:swap}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{--red:#D12128;--petrol:#01344F;--paper:#F2F2F1;--black:#1D1D1B;--warm:#FAE3AC;--grey:#CFCDC7;--hair-dk:rgba(242,242,241,.18);--hair-lt:rgba(29,29,27,.22);
--f-display:'Jaapokki Subtract','Arial Black',sans-serif;--f-mono:'Space Mono',monospace;--f-body:'Archivo','Helvetica Neue',Arial,sans-serif;--f-arabic:'Noto Kufi Arabic','Geeza Pro',serif;--k:.36}
html,body{background:#101214}
body{padding:12px 0 24px}
.mw{width:calc(1080px * var(--k));height:calc(1920px * var(--k));margin:0 auto 6px;overflow:hidden}
.m{position:relative;width:1080px;height:1920px;overflow:hidden;transform:scale(var(--k));transform-origin:0 0;display:flex;flex-direction:column;padding:150px 64px 160px}
.field-black{background:var(--black)}.field-petrol{background:var(--petrol)}.field-paper{background:var(--paper)}.field-red{background:var(--red)}
.dk{color:var(--paper)}.lt{color:var(--black)}
.grain{position:absolute;inset:0;pointer-events:none;z-index:201;opacity:.032;mix-blend-mode:overlay;background-size:400px 400px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.72' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='400' height='400' filter='url(%23g)' opacity='1'/%3E%3C/svg%3E")}
.m-act,.m-num{position:absolute;left:64px;z-index:220;font-family:var(--f-mono);font-size:22px;letter-spacing:.14em;text-transform:uppercase;pointer-events:none}
.m-act{top:64px;opacity:.72;right:64px}.m-num{bottom:64px}
.m-mark{position:absolute;right:64px;bottom:58px;z-index:220;display:flex;align-items:center}
.m-mark img{height:34px;width:auto;display:block;object-fit:contain}.m-mark .pd{width:1px;height:26px;margin:0 18px;background:rgba(242,242,241,.28)}.lt .m-mark .pd{background:#CFCDC7}
.is-hero .m-act,.is-hero .m-num{color:var(--paper)}
.m-head{position:relative;z-index:215;display:flex;flex-direction:column;gap:22px;flex:0 0 auto}
.m-head.solo{flex:1 1 auto;justify-content:center}
.d{font-family:var(--f-display);font-weight:normal;text-transform:uppercase;line-height:.88;letter-spacing:-.01em;font-size:128px;overflow-wrap:normal}
.m-head.solo .d{font-size:168px}
.m-head .d+.d{margin-top:-14px}
.ar{font-family:var(--f-arabic);direction:rtl;text-align:right;font-size:42px;line-height:1.5}
.dk .ar{color:var(--warm)}
.lb{font-family:var(--f-mono);font-size:24px;letter-spacing:.14em;text-transform:uppercase;line-height:1.45}
.bd{font-family:var(--f-body);font-size:34px;line-height:1.45;max-width:920px}
.cr{font-family:var(--f-mono);font-size:18px;letter-spacing:.1em;text-transform:uppercase;opacity:.65}
.ph{opacity:.55}
.m-list{position:relative;z-index:215;display:grid;gap:26px 40px;margin-top:40px}
.m-list.c2{grid-template-columns:1fr 1fr}.m-list.c1{grid-template-columns:1fr}
.m-head.solo+.m-list{margin-top:0}
.li{display:flex;flex-direction:column;gap:6px;border-top:1px solid var(--hair-dk);padding-top:16px}.lt .li{border-top-color:var(--hair-lt)}
.li .nm{font-size:64px}.li .d:not(.nm){font-size:64px}
.m-grid{position:relative;z-index:210;flex:1 1 auto;min-height:0;overflow:hidden;display:grid;margin:44px -64px 0;border-top:1px solid var(--hair-dk)}
.lt .m-grid{border-top-color:var(--hair-lt)}
.cell{position:relative;overflow:hidden;border-right:1px solid var(--hair-dk);border-bottom:1px solid var(--hair-dk);color:var(--paper)}
.cell img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.cs{position:absolute;inset:0;z-index:2;background:linear-gradient(to top,rgba(0,0,0,.82) 0%,rgba(0,0,0,.35) 38%,transparent 62%)}
.ov{position:absolute;left:24px;right:24px;bottom:22px;z-index:5;display:flex;flex-direction:column;gap:8px}
.ov .lb{font-size:22px}.ov .bd{font-size:26px;line-height:1.35}.ov .d{font-size:56px}.ov .cr{font-size:16px}
.cn{position:absolute;top:22px;left:24px;z-index:5;font-size:96px;line-height:.9}
.bg{position:absolute;inset:0;z-index:0}.bg img{width:100%;height:100%;object-fit:cover;display:block}
.scrim{position:absolute;inset:0;z-index:1;background:linear-gradient(to top,rgba(0,0,0,.86) 0%,rgba(0,0,0,.55) 34%,rgba(0,0,0,.12) 62%,transparent 100%)}
.m-head.hero{margin-top:auto;color:var(--paper)}.m-head.hero .d{font-size:150px}
.hero-cr{position:relative;z-index:215;margin-top:22px;color:var(--paper)}
.m-logos{position:relative;z-index:215;display:flex;align-items:center;gap:0;flex-wrap:wrap}
.is-hero .m-logos{margin-top:34px;padding-top:30px;border-top:1px solid var(--hair-dk)}
.m-logos img{height:52px;width:auto;object-fit:contain;display:block}.m-logos .pd{width:1px;height:52px;margin:0 30px;background:rgba(242,242,241,.28)}.lt .m-logos .pd{background:#CFCDC7}
.colophon{align-items:center;text-align:center}.colophon .m-logos{justify-content:center;margin-bottom:40px;padding-bottom:40px;border-bottom:1px solid var(--hair-lt)}
.m-head.solo.colophon .d{font-size:72px}.colophon .lb{font-size:22px;opacity:.6;max-width:900px}.colophon .cr{margin-top:30px}
@media print{html,body{background:#1D1D1B;padding:0}.mw{width:1080px;height:1920px;margin:0;break-after:page;page-break-after:always}.m{transform:none}@page{size:1080px 1920px;margin:0}}
</style>
<script>(function(){function f(){var w=document.documentElement.clientWidth||innerWidth;document.documentElement.style.setProperty('--k',Math.min(w,600)/1080);}f();addEventListener('resize',f);if(matchMedia)matchMedia('print').addListener(function(m){if(m.matches)document.documentElement.style.setProperty('--k',1);else f();});})();</script>
</head><body>
${model.slides.map((s) => mSlide(s, fill)).join("\n")}
<script>
(function(){
  var B=window.PPM_BRAND||{},P=(B.partners||[]).filter(function(p){return p&&(p.dark||p.light);});
  document.querySelectorAll('.m').forEach(function(s){
    var dk=s.classList.contains('dk')||s.classList.contains('is-hero');
    function im(u,a){var i=document.createElement('img');i.src=u;i.alt=a;return i;}
    [s.querySelector('.m-mark'),s.querySelector('.m-logos')].forEach(function(m){if(!m)return;
      m.appendChild(im(dk?'${NOJARA.dark}':'${NOJARA.light}','NOJARA Studios'));
      P.forEach(function(p){var d=document.createElement('div');d.className='pd';m.appendChild(d);m.appendChild(im(dk?(p.dark||p.light):(p.light||p.dark),p.name||'Partner'));});});
  });
  // fit: headlines shrink until nothing overflows its column and the image block keeps its room. Nothing is cut or hidden.
  function fit(){
    document.querySelectorAll('.m').forEach(function(s){
      var head=s.querySelector('.m-head'),n=+s.dataset.n||0;if(!head)return;
      var ds=[].slice.call(head.querySelectorAll('.d')),lim=s.classList.contains('is-hero')?1180:(n?620:1420),list=s.querySelector('.m-list');
      var fs=ds.length?parseFloat(getComputedStyle(ds[0]).fontSize):0,g=0;
      function ch(e){var c=e.children;if(!c.length)return 0;var a=c[0].getBoundingClientRect().top,z=c[c.length-1].getBoundingClientRect().bottom;return (z-a)/(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--k'))||1);}
      function over(){return ch(head)+(list&&n?list.scrollHeight:0)>lim+(list&&n?220:0)||(head.classList.contains('solo')&&head.scrollHeight>head.clientHeight+40)||ds.some(function(d){return d.scrollWidth>d.clientWidth+1;})||s.scrollHeight>s.clientHeight+1;}
      while(ds.length&&fs>44&&over()&&g++<60){fs-=4;ds.forEach(function(d){d.style.fontSize=fs+'px';});}
      [].slice.call(s.querySelectorAll('.ov')).forEach(function(o){var c=o.parentNode,k=0,f=1;while(o.scrollHeight>c.clientHeight-30&&k++<12){f-=.07;o.style.fontSize=f+'em';[].slice.call(o.children).forEach(function(ch){ch.style.fontSize=(parseFloat(getComputedStyle(ch).fontSize)*.93)+'px';});}});
    });
  }
  (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(fit);
})();
</script>
</body></html>`;
}

/** One sheet in, two clean versions out. Returns the file paths and the slot report. */
export function buildPpm({ sheet, outDir, name = "PPM", dir = PPM_DIR }) {
  const model = loadModel(dir), fill = parseSheet(sheet);
  mkdirSync(outDir, { recursive: true });
  const desktopFile = path.join(outDir, `${name}-desktop.html`), mobileFile = path.join(outDir, `${name}-mobile.html`);
  writeFileSync(desktopFile, renderDesktop(model, fill, dir));
  writeFileSync(mobileFile, renderMobile(model, fill, dir));
  return { desktopFile, mobileFile, report: checkSheet(model, fill), fill };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const a = process.argv.slice(2);
  if (a[0] === "--template") {
    const r = buildPpm({ sheet: "", outDir: a[1] || ".", name: "NOJARA-MASTER-PPM" });
    console.log(`clean templates: ${r.desktopFile}\n                 ${r.mobileFile}\n${r.report.slides} slides, ${r.report.slots} slots, every slot a placeholder`);
  } else if (a.length >= 2) {
    let t = readFileSync(a[0], "utf8"); const s = findSheet(t); if (s != null) t = s;
    const r = buildPpm({ sheet: t, outDir: a[1], name: a[2] || "PPM" });
    console.log(`${r.desktopFile}\n${r.mobileFile}\n${r.report.filled}/${r.report.slots} slots filled; ${r.report.missing.length} missing; ${r.report.pending.length} images pending; ${r.report.unknown.length} unknown keys`);
    if (r.report.missing.length) console.log("missing: " + r.report.missing.slice(0, 40).join(", ") + (r.report.missing.length > 40 ? " …" : ""));
    if (r.report.unknown.length) console.log("unknown: " + r.report.unknown.join(", "));
  } else { console.log("usage: node scripts/ppm-build.mjs <fill-sheet.txt> <out-dir> [name]  |  --template <out-dir>"); process.exit(1); }
}
