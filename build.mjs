// Hamza stage build.  Run: npm run build
// Source:  src/css/*.css, src/audio/tactileSpaceAudio.js, src/js/NN-*.js (numbered sections of one closure, joined in order), src/js/boot.js
// Output:  dist/stage.css, dist/stage.js, dist/boot.js  (minified; this is what the browser gets)
import { build, transform } from "esbuild";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
mkdirSync("dist", { recursive: true });
const read = (p) => readFileSync(p, "utf8");
const parts = readdirSync("src/js").filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
const js = "(function(){\n" + read("src/audio/tactileSpaceAudio.js") + "\n" + parts.map((f) => `/* ${f} */\n` + read("src/js/" + f)).join("\n") + "\n})();\n";
writeFileSync("dist/.stage.joined.js", js);
const j = await transform(js, { minify: true, target: "es2019", legalComments: "none" });
writeFileSync("dist/stage.js", j.code);
const b = await transform(read("src/js/boot.js"), { minify: true, legalComments: "none" });
writeFileSync("dist/boot.js", b.code);
const c = await transform(readdirSync("src/css").filter((f) => f.endsWith(".css")).sort().map((f) => read("src/css/" + f)).join("\n"), { loader: "css", minify: true });
writeFileSync("dist/stage.css", c.code);
console.log(`built ${parts.length} sections: stage.js ${j.code.length}B, stage.css ${c.code.length}B`);
