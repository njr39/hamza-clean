import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const source = "knowledge/library/UNMADE_IMAGE_LIB";
const root = path.resolve("vendor/env/unmade-images");
const manifest = JSON.parse(readFileSync("vendor/env/unmade-images.manifest.json", "utf8"));
const ext = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
function scan(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const p = path.join(dir, entry.name);
    return entry.isDirectory() ? scan(p) : entry.isFile() && ext.has(path.extname(p).toLowerCase()) ? [path.relative(source, p).split(path.sep).join("/")] : [];
  });
}
const haveLib = existsSync(source) && existsSync(root);   // knowledge/library/ and the synced copies are not in git: on a fresh clone only the manifest and workflows are checked
if (!haveLib) console.log(`(no ${source} here: the image files are not compared, only the manifest and the two workflows)`);
if (haveLib) assert.deepEqual(manifest.assets.map((a) => a.sourcePath).sort(), scan(source).sort(), "every image must be in the manifest");
assert.equal(new Set(manifest.assets.map((a) => a.id)).size, manifest.assets.length);
for (const a of manifest.assets) {
  assert.equal(a.role, "candidate reference");
  assert.equal(a.state, "unreviewed");
  assert.equal(a.label, a.filename);
  assert.ok(a.width > 0 && a.height > 0 && Math.abs(a.aspectRatio - a.width / a.height) < 0.0001);
  const expected = "/vendor/env/unmade-images/" + a.sourcePath.split("/").map(encodeURIComponent).join("/");
  assert.equal(a.url, expected);
  if (!haveLib) continue;
  const output = path.resolve(root, a.sourcePath);
  assert.ok(output.startsWith(root + path.sep) && existsSync(output), `missing synced asset: ${a.sourcePath}`);
  assert.deepEqual(readFileSync(output), readFileSync(path.join(source, a.sourcePath)), `out-of-date asset: ${a.sourcePath}`);
}
const unmade = JSON.parse(readFileSync("vendor/env/unmade.workflow.json", "utf8"));
const generator = JSON.parse(readFileSync("vendor/env/elgenerator.workflow.json", "utf8"));
const unmadeCast = unmade.steps.findIndex((s) => /cast/i.test(s.title)) + 1;
const genCast = generator.steps.findIndex((s) => /cast/i.test(s.title)) + 1;
assert.equal(unmadeCast, 13, "UNMADE Casting is 09 The Plan: casting, step 13 of 25");
assert.match(unmade.steps[unmadeCast - 1].title, /cast/i);
assert.equal(genCast, 5, "El Generator Casting stays step 5, Cast and locations");
assert.match(generator.steps[genCast - 1].title, /Cast/);
assert.deepEqual(generator.steps.flatMap((step, i) => step.gate ? [i + 1] : []), [2, 3, 7, 10, 14]);
// targets on each asset must point at those current Cast steps (was unmade step 6 in the old 10-step file)
for (const a of manifest.assets) assert.deepEqual(a.targets, [{ environment: "unmade", step: unmadeCast }, { environment: "elgenerator", step: genCast }]);
console.log(`Verified ${manifest.assets.length} ${haveLib ? "synced candidates" : "manifest entries (files not here)"} and both node targets.`);
