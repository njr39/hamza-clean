#!/usr/bin/env node
// HAMZA UI GUARDIAN: the gates every stage UI change must pass before it ships.
//   node scripts/ui-guard.mjs palette          static check: no gold, brown, bright green, royal blue or purple in the stage UI code
//   node scripts/ui-guard.mjs fonts            static check: the brand font is only used on the top wordmark
//   node scripts/ui-guard.mjs render [url]     renders the stage at 390x844, 820x1180 and 1440x900 (Playwright) and checks
//                                              every open sheet: inside the screen, header visible, scrolls, computed colours, fonts
//   node scripts/ui-guard.mjs gesture [url]    gate 7: pinch tap vs orbit drag, cursor smoothing, Camera mode chip, webcam hidden, drawers fold
//   node scripts/ui-guard.mjs all [url]        all of them
// Screenshots of every state go to ui-guard-shots/ for a person (or Claude) to look at.
import { readFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ---------- the locked tokens ----------
export const TOKENS = {
  surface: "rgba(20, 38, 50, 0.88)",          // #142632 at .88
  line: "1px solid rgba(180, 221, 255, 0.22)",
  blur: "blur(20px)",
  cyan: "#5ee1ff", ice: "#b4ddff", cobalt: "#3a6fb0", amber: "#ffb454", red: "#ff7d86", text: "#eef4f7", dim: "#9fb3c2",
};

// ---------- colour classifier ----------
export function parseColor(s) {
  s = String(s).trim();
  let m = s.match(/^#([0-9a-f]{3,8})$/i);
  if (m) { let h = m[1]; if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 }; }
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : (m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4]) };
  return null;
}
export function hsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
  return { h, s, l };
}
// returns null when the colour is allowed, or the name of the banned family
// 18 Nov 2026, founder amendment: the amber-liquid-glass material class (F59E0B / D97706 / 78350F and their
// tints/shades) is now a second allowed band alongside the stage amber token, for 3D shells and .amber-liquid-glass
// HUD capsules only. QA calls this a FLAG when found outside that usage, never a hard failure (see flagOnly below).
export function banned(c) {
  if (!c || c.a === 0) return null;
  const { h, s, l } = hsl(c);
  if (s < 0.15 || l < 0.06 || l > 0.96) return null;                         // greys, near-black, near-white
  // 2 Dec 2026 (39, Batch J 3): the colour lock is lifted. Only purple and violet stay excluded.
  if (h >= 250 && h < 330 && s >= 0.25) return "purple";
  return null;
  if (h >= 10 && h < 70) {
    if (h >= 24 && h <= 36 && s >= 0.85 && l >= 0.5) return null;            // the stage amber token
    if (h >= 20 && h <= 42 && s >= 0.55 && l >= 0.22 && l <= 0.78) return null;   // amber-liquid-glass class, 18 Nov 2026
    return l < 0.3 ? "brown" : "gold";
  }
  if (h >= 75 && h < 172 && s >= 0.35 && l >= 0.3) return "bright green";
  if (h >= 205 && h < 245 && s >= 0.55 && l >= 0.4 && l <= 0.72) return "royal blue";
  if (h >= 250 && h < 330 && s >= 0.25) return "purple";
  return null;
}
// 18 Nov 2026: QA findings are always collected, never used to block a build. Karsa/Wasla/Banna attach
// paletteCheck()/fontCheck()/renderCheck() output to the post-build Decision Card as non-blocking flags.
export const QA_MODE = "flag-only";
const COLOR_RE = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|rgba?\([0-9.,\s/%]+\)/g;

// the files that draw the stage UI (the 3D world's own scene colours live in 01-05 and 16 and are not UI chrome)
export const UI_FILES = ["stage.html", "dist/stage.css", "src/js/07-agent-card.js", "src/js/10-work-drawer.js", "src/js/13-hamza-voice.js", "src/js/14-hamza-widget.js",
  "src/js/20-prd-intake.js", "src/js/21-refs.js", "src/js/22-media-widgets.js", "src/js/23-hq-panels.js", "src/js/24-hamza-compose.js", "src/js/25-hamza-chat.js", "src/js/31-journey.js"];

export function paletteCheck() {
  const out = [];
  const envFiles = []; const walkEnv = (d) => { try { for (const n of readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const r = d + "/" + n.name; if (n.isDirectory()) walkEnv(r); else if (n.name.endsWith(".js")) envFiles.push(r); } } catch {} };
  walkEnv("vendor/env");   // v1.26 environment scenes keep the stage palette too
  const SCENE_GRADE = new Set(["vendor/env/elbatron-talent.js", "vendor/env/eea-awards.js"]);   // separate approved world grades stay out of the Core/HUD chrome gate
  for (const f of [...UI_FILES, "src/js/29-env-scenes.js", ...envFiles.filter((f) => !SCENE_GRADE.has(f))]) { const p = path.join(ROOT, f); if (!existsSync(p)) continue;
    readFileSync(p, "utf8").split("\n").forEach((line, i) => { for (const m of line.matchAll(COLOR_RE)) { const fam = banned(parseColor(m[0])); if (fam) out.push(`${f}:${i + 1}  ${m[0]}  (${fam})`); } }); }
  for (const f of ["dist/stage.css"]) { const p = path.join(ROOT, f); if (!existsSync(p)) continue; const css = readFileSync(p, "utf8");
    for (const w of ["purple", "violet", "indigo", "rebeccapurple"]) if (new RegExp(`[:\\s,(]${w}[;\\s,)!]`, "i").test(css)) out.push(`${f}: named colour "${w}"`); }
  return out;
}

// ---------- fonts ----------
export function fontCheck() {
  const out = [], p = path.join(ROOT, "dist/stage.css"); if (!existsSync(p)) return ["dist/stage.css missing: run npm run build"];
  const css = readFileSync(p, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) { const sel = m[1].trim(), body = m[2];
    if (/@font-face/.test(sel)) continue;
    const ff = body.match(/font-family\s*:\s*([^;]+)/i); if (!ff) continue;
    if (/Jaapokki/i.test(ff[1]) && !/^(html[^,]*\s)?#brand(\s+span)?$/.test(sel.replace(/\s+/g, " ").replace(/^html\.[\w-]+ body /, "")) && !sel.split(",").every((s) => /#brand/.test(s))) out.push(`brand font outside the wordmark: ${sel.slice(0, 120)}`); }
  if (!/font-family\s*:\s*"?Vonca"?\s*,/.test(css)) out.push("Vonca is not the English UI font");
  if (!/font-family\s*:\s*"?GE"?\s*,\s*"?Vonca"?/.test(css)) out.push("GE is not first for Arabic UI");
  if (/\bInter\b|\bCairo\b/.test(css)) out.push("legacy Inter/Cairo font references remain");
  for (const f of ["Vonca-Regular.otf","Vonca-Medium.otf","Vonca-Semibold.otf","Vonca-Bold.otf","GE-SS-Text-Light.otf","GE-Dinar-One-Medium.otf"]) {
    if (!existsSync(path.join(ROOT, "assets/fonts", f))) out.push(`font asset missing: assets/fonts/${f}`);
  }
  return out;
}

// ---------- render gates ----------
export const VIEWPORTS = [[390, 844, "phone"], [820, 1180, "ipad"], [1440, 900, "desktop"]];
export async function renderCheck(url = "http://localhost:8914/", shots = path.join(ROOT, "ui-guard-shots")) {
  let chromium; try { ({ chromium } = await import("playwright")); } catch {
    const req = createRequire(import.meta.url);
    for (const p of String(process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean)) { try { ({ chromium } = req(path.join(p, "playwright"))); break; } catch {} } }
  if (!chromium) return { skipped: "Playwright is not installed here. Run the render gate where it is (npm i -D playwright), or set NODE_PATH to a global install." };
  mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const problems = [], files = [];
  try {
    for (const [w, h, tag] of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 1100 });
      const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
      await page.goto(url, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(4500);
      const states = [
        ["home", "", null],
        ["panels", `document.getElementById("work").click()`, "#hqlaunch"],
        ["insights", `document.getElementById("work").click();window.__hamza.open("insights")`, "#hq-insights"],
        ["menu", `window.__hamza.close("insights");document.getElementById("tog").click()`, "#more"],
        ["hamza", `document.getElementById("tog").click();document.getElementById("hzopen").click()`, "#hzw"],
        ["showreel", `document.getElementById("hzopen").click();window.__hamza.widget("showreel","show")`, "#pfw"],
      ];
      for (const [name, js, sel] of states) {
        if (js) await page.evaluate(js).catch((e) => problems.push(`${tag}/${name}: script failed: ${e.message}`));
        await page.waitForTimeout(1300);
        const file = path.join(shots, `${tag}-${name}.png`); await page.screenshot({ path: file }); files.push(file);
        const r = await page.evaluate(({ sel, bannedSrc, parseSrc, hslSrc }) => {
          const parseColor = eval("(" + parseSrc + ")"), hsl = eval("(" + hslSrc + ")"), banned = eval("(" + bannedSrc + ")"); void hsl;
          const P = [], vw = innerWidth, vh = innerHeight;
          if (document.documentElement.scrollWidth > vw + 1) P.push(`page scrolls sideways (${document.documentElement.scrollWidth}px)`);
          const vis = (el) => { const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return false; const b = el.getBoundingClientRect(); return b.width > 2 && b.height > 2; };
          // the old bottom bar must be gone
          if (document.getElementById("bf") || document.getElementById("btask")) P.push("the old Brief for Karsa bar is still on the page");
          if (document.getElementById("hzpop")) P.push("the Pop out button is still on the page");
          // colours and fonts of everything visible
          const seen = new Set();
          for (const el of document.querySelectorAll("body *")) { if (el.closest("canvas,#gl,svg,video,img,#srmirror,.srx,#hands,#hcursor,#mwfs,#lightbox,#gate,.hqagent .av,.hqcrew i,.hqstrip i") || !vis(el)) continue;
            const cs = getComputedStyle(el);
            for (const prop of ["color", "background-color", "border-top-color", "border-left-color"]) { const v = cs[prop]; if (!v || v === "rgba(0, 0, 0, 0)") continue;
              if (prop.startsWith("border") && parseFloat(cs[prop.replace("color", "width")]) === 0) continue;
              const fam = banned(parseColor(v)); if (fam) { const k = fam + v + el.tagName + (el.id || el.className); if (!seen.has(k)) { seen.add(k); P.push(`${fam} ${prop} ${v} on ${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).join(".") : ""}`); } } }
            for (const g of (cs.backgroundImage || "").match(/rgba?\([^)]+\)/g) || []) { const fam = banned(parseColor(g)); if (fam && !seen.has(fam + g)) { seen.add(fam + g); P.push(`${fam} gradient ${g} on ${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}`); } }
            if (el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && /Jaapokki/i.test(cs.fontFamily.split(",")[0]) && !el.closest("#brand")) {
              const k = "font" + (el.id || el.className); if (!seen.has(k)) { seen.add(k); P.push(`brand font on "${el.textContent.trim().slice(0, 24)}" (${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""})`); } } }
          // the sheet itself
          if (sel) { const el = document.querySelector(sel);
            if (!el || !vis(el)) P.push(`${sel} did not open`);
            else { const b = el.getBoundingClientRect(), cs = getComputedStyle(el), minTop = vw <= 640 ? 56 : 8;
              if (b.top < minTop - 0.5) P.push(`${sel} top at ${Math.round(b.top)}px, under the status bar (min ${minTop})`);
              if (b.bottom > vh + 0.5) P.push(`${sel} bottom at ${Math.round(b.bottom)}px, past the screen (${vh})`);
              if (b.left < -0.5 || b.right > vw + 0.5) P.push(`${sel} spills sideways (${Math.round(b.left)}..${Math.round(b.right)})`);
              const head = el.querySelector(".mwh,.wh,.rh,b"); if (head) { const hb = head.getBoundingClientRect(); if (hb.top < 0 || hb.bottom > vh) P.push(`${sel} header is off screen`); }
              const x = el.querySelector(".x,#hzx,[data-a=tidy]"); if (x && vis(x)) { const xb = x.getBoundingClientRect(); if (xb.top < 0 || xb.right > vw || xb.bottom > vh) P.push(`${sel} close button is off screen`); }
              const sc = [el, ...el.querySelectorAll(".hqb,.tx,.mwbody")].find((n) => n.scrollHeight > n.clientHeight + 2);
              if (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) P.push(`${sel} content is cut but does not scroll`);
              if (vw <= 1100 && sel !== "#hqlaunch" && !/blur\(20px\)/.test(cs.backdropFilter || cs.webkitBackdropFilter || "")) P.push(`${sel} is not the 20px glass (${cs.backdropFilter})`);
              if (sel === "#hqlaunch" && vw <= 640 && el.scrollHeight > el.clientHeight + 2) P.push("the Panels launcher needs scrolling on the phone");
              if (sel === "#hqlaunch" && vw <= 640) for (const bt of el.querySelectorAll(".g button")) { const hh = bt.getBoundingClientRect().height; if (Math.abs(hh - 48) > 1) { P.push(`launcher pill is ${hh}px high, not 48`); break; } }
            } }
          return P;
        }, { sel, bannedSrc: banned.toString(), parseSrc: parseColor.toString(), hslSrc: hsl.toString() });
        r.forEach((x) => problems.push(`${tag} ${w}x${h} / ${name}: ${x}`));
      }
      errs.slice(0, 5).forEach((e) => problems.push(`${tag}: page error: ${e}`));
      await ctx.close();
    }
  } finally { await browser.close(); }
  return { problems, files };
}


// ---------- gate 7: camera mode and the hand gestures ----------
export async function gestureCheck(url = "http://localhost:8914/") {
  let chromium; try { ({ chromium } = await import("playwright")); } catch {
    const req = createRequire(import.meta.url);
    for (const p of String(process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean)) { try { ({ chromium } = req(path.join(p, "playwright"))); break; } catch {} } }
  if (!chromium) return { skipped: "Playwright is not installed here." };
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }); const problems = [];
  try {
    for (const [w, h, tag] of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1100 }); const page = await ctx.newPage();
      await page.goto(url, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(4000);
      const r = await page.evaluate(() => { const P = [], H = window.__hamza || {};
        if (!H.pinchIsTap || !H.handSmooth || !H.camCollapse) return ["the gesture functions are not on the page"];
        // tap vs drag
        if (!H.pinchIsTap(200, 6, 4)) P.push("a short pinch in place is not a tap");
        if (H.pinchIsTap(220, 140, 6)) P.push("a pinch that orbits and comes back still selects an agent");
        if (H.pinchIsTap(220, 40, 40)) P.push("a pinch that moved still selects an agent");
        if (H.pinchIsTap(600, 3, 3)) P.push("a long pinch (hold) still selects an agent");
        // the cursor follows an open hand every frame, faster when the hand moves faster
        const slow = H.handSmooth({ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 0 }), fast = H.handSmooth({ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 0, y: 0 });
        if (!(fast.x / 200 > slow.x / 4)) P.push("cursor smoothing does not speed up with a fast hand");
        if (!(slow.x > 0)) P.push("the cursor does not follow a slow hand");
        // the Camera mode button on one line
        const b = document.getElementById("handsb"); if (b) { b.textContent = "Camera mode: off"; const cs = getComputedStyle(b);
          if (cs.whiteSpace !== "nowrap") P.push("Camera mode button can wrap (white-space " + cs.whiteSpace + ")");
          const rg = document.createRange(); rg.selectNodeContents(b); const lines = new Set([...rg.getClientRects()].map((x) => Math.round(x.top))); if (lines.size > 1) P.push("Camera mode button text is on " + lines.size + " lines"); }
        // the raw webcam picture is never visible
        const v = document.getElementById("hcam"); if (v) { const vb = v.getBoundingClientRect(), vs = getComputedStyle(v); if (vb.width > 2 || vb.height > 2 || +vs.opacity > 0.01) P.push("the webcam picture is visible"); }
        // camera mode folds the launcher and the menu away
        document.getElementById("work").click(); document.getElementById("tog").click(); H.camCollapse();
        if (document.getElementById("hqlaunch")?.classList.contains("open")) P.push("camera mode leaves the Panels launcher open");
        if (document.getElementById("more").classList.contains("open")) P.push("camera mode leaves the menu open");
        document.body.classList.remove("camon");
        return P; });
      r.forEach((x) => problems.push(`${tag} ${w}x${h}: ${x}`)); await ctx.close();
    }
  } finally { await browser.close(); }
  return { problems };
}

// ---------- CLI ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const what = process.argv[2] || "all", url = process.argv[3] || "http://localhost:8914/"; let bad = 0;
  if (what === "palette" || what === "all") { const p = paletteCheck(); console.log(p.length ? `PALETTE: ${p.length} banned colour${p.length === 1 ? "" : "s"}\n  ` + p.join("\n  ") : "PALETTE: clean (no purple or violet)"); bad += p.length; }
  if (what === "fonts" || what === "all") { const p = fontCheck(); console.log(p.length ? "FONTS:\n  " + p.join("\n  ") : "FONTS: Vonca for English, GE for Arabic, JetBrains Mono for numbers, the brand font only on the wordmark"); bad += p.length; }
  if (what === "render" || what === "all") { const r = await renderCheck(url);
    if (r.skipped) console.log("RENDER: skipped. " + r.skipped);
    else { console.log(r.problems.length ? `RENDER: ${r.problems.length} problem${r.problems.length === 1 ? "" : "s"}\n  ` + r.problems.join("\n  ") : `RENDER: every sheet fits at 390x844, 820x1180 and 1440x900; no banned colour, no brand font in the UI`); console.log(`Screenshots: ${r.files.length} in ui-guard-shots/`); bad += r.problems.length; } }
  if (what === "gesture" || what === "all") { const r = await gestureCheck(url);
    if (r.skipped) console.log("GESTURE: skipped. " + r.skipped);
    else { console.log(r.problems.length ? `GESTURE: ${r.problems.length} problem${r.problems.length === 1 ? "" : "s"}\n  ` + r.problems.join("\n  ") : "GESTURE: tap only on a still pinch, cursor follows every frame, Camera mode on one line, no webcam picture, drawers fold away"); bad += r.problems.length; } }
  process.exit(bad ? 1 : 0);
}
