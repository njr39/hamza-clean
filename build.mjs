// Hamza stage build.  Run: npm run build
// Source:  src/css/*.css, src/audio/tactileSpaceAudio.js, src/js/NN-*.js (numbered sections of one closure, joined in order), src/js/boot.js
// Output:  dist/stage.css, dist/stage.js, dist/boot.js  (minified; this is what the browser gets)
import { build, transform } from "esbuild";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { scan as copyScan } from "./scripts/copy-guard.mjs";
// v2.0 (spec 0.3.8) a vendor, tool or model name in the stage copy or a world stops the build, before dist/ changes
{ const hits = copyScan(); if (hits.length) { console.log(`Build stopped by copy-guard: ${hits.length} place(s) name a vendor, tool or model. Run  node scripts/copy-guard.mjs  to see them.`); for (const h of hits.slice(0, 8)) console.log(`  ${h.file}:${h.where}  [${h.terms.join(", ")}]`); process.exit(1); } }
mkdirSync("dist", { recursive: true });
const read = (p) => readFileSync(p, "utf8");
const parts = readdirSync("src/js").filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
const js = "(function(){\n" + read("src/audio/tactileSpaceAudio.js") + "\n" + parts.map((f) => `/* ${f} */\n` + read("src/js/" + f)).join("\n") + "\n})();\n";
writeFileSync("dist/.stage.joined.js", js);
const j = await transform(js, { minify: true, target: "es2019", legalComments: "none" });
writeFileSync("dist/stage.js", j.code);
// 21 Nov 2026: a tiny fingerprint of the build, so open screens can tell a new build landed without downloading the whole bundle
writeFileSync("dist/build-id.js", `window.HAMZA_BUILD_ID="${createHash("sha1").update(j.code).digest("hex").slice(0, 12)}";\n`);
const b = await transform(read("src/js/boot.js"), { minify: true, legalComments: "none" });
writeFileSync("dist/boot.js", b.code);
// Audit A1 + A3 (25 Nov 2026, 39): the contract type scale and radius set are enforced here for every stylesheet, old and new.
// Text never renders under 13px (12px for JetBrains Mono numbers and codes). Radii 10/12/16 become 14, 24/26/30 become 22. font-size:0 (hidden labels) is kept.
function uiScale(css) {
  return css.replace(/([^{}]*)\{([^{}]*)\}/g, (m, sel, body) => {
    if (/@font-face/.test(sel) || !/font|radius/.test(body)) return m;
    const mono = /mono|JetBrains/i.test(body) || /\bkbd\b|\bcode\b|\bpre\b|-num\b|mono/i.test(sel), floor = mono ? 12 : 13;
    const up = (v) => v.replace(/(\d*\.?\d+)px/g, (x, n) => (+n > 0 && +n < floor ? floor + "px" : x));
    body = body.replace(/(font-size\s*:\s*)([^;]+)/g, (a, p, v) => p + up(v));
    body = body.replace(/((?:^|;|\s)font\s*:\s*)([^;]+)/g, (a, p, v) => p + v.replace(/(\d*\.?\d+)px(?=\s*\/|\s)/, (x, n) => (+n > 0 && +n < floor ? floor + "px" : x)));
    body = body.replace(/(border-radius\s*:\s*)(9|10|11|12|16|18|20|24|26|30|32)px(?=\s*(!important)?\s*(;|$))/g, (a, p, n) => p + (+n <= 16 ? 14 : 22) + "px");
    return sel + "{" + body + "}";
  });
}
const c = await transform(uiScale(readdirSync("src/css").filter((f) => f.endsWith(".css")).sort().map((f) => read("src/css/" + f)).join("\n")), { loader: "css", minify: true });
writeFileSync("dist/stage.css", c.code);
console.log(`built ${parts.length} sections: stage.js ${j.code.length}B, stage.css ${c.code.length}B`);
