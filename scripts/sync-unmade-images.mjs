import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(process.argv[2] || join(root, "knowledge/library/UNMADE_IMAGE_LIB"));
const destination = join(root, "vendor/env/unmade-images");
const manifestPath = join(root, "vendor/env/unmade-images.manifest.json");
const extensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, "en")).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Symlink not supported: ${path}`);
    return entry.isDirectory() ? files(path) : entry.isFile() && extensions.has(extname(entry.name).toLowerCase()) ? [path] : [];
  });
}

function dimensions(buffer, ext) {
  if (ext === ".png" && buffer.length >= 24 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return [buffer.readUInt32BE(16), buffer.readUInt32BE(20)];
  if (ext === ".gif" && buffer.length >= 10 && /^GIF8[79]a$/.test(buffer.toString("ascii", 0, 6))) return [buffer.readUInt16LE(6), buffer.readUInt16LE(8)];
  if ((ext === ".jpg" || ext === ".jpeg") && buffer.length >= 4 && buffer[0] === 255 && buffer[1] === 216) {
    let p = 2;
    while (p + 4 <= buffer.length) {
      if (buffer[p++] !== 255) break;
      while (buffer[p] === 255) p++;
      const marker = buffer[p++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (p + 2 > buffer.length) break;
      const length = buffer.readUInt16BE(p);
      if (length < 2 || p + length > buffer.length) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && length >= 7) return [buffer.readUInt16BE(p + 5), buffer.readUInt16BE(p + 3)];
      p += length;
    }
  }
  if (ext === ".webp" && buffer.length >= 30 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    const kind = buffer.toString("ascii", 12, 16);
    if (kind === "VP8X") return [1 + buffer.readUIntLE(24, 3), 1 + buffer.readUIntLE(27, 3)];
    if (kind === "VP8L" && buffer[20] === 0x2f) { const bits = buffer.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]; }
    if (kind === "VP8 " && buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) return [buffer.readUInt16LE(26) & 0x3fff, buffer.readUInt16LE(28) & 0x3fff];
  }
  throw new Error(`Could not read ${ext} image dimensions`);
}

const paths = files(source);
if (!paths.length) throw new Error(`No supported images found in ${source}`);
const assets = paths.map((path) => {
  const rel = relative(source, path).split(sep).join("/");
  const bytes = readFileSync(path);
  let size;
  try { size = dimensions(bytes, extname(path).toLowerCase()); }
  catch (error) { throw new Error(`${rel}: ${error.message}`); }
  if (!size[0] || !size[1]) throw new Error(`${rel}: invalid dimensions`);
  const output = join(destination, ...rel.split("/"));
  mkdirSync(dirname(output), { recursive: true });
  copyFileSync(path, output);
  return {
    id: createHash("sha256").update(rel).digest("hex").slice(0, 16),
    filename: rel.split("/").pop(), label: rel.split("/").pop(), sourcePath: rel,
    url: "/vendor/env/unmade-images/" + rel.split("/").map(encodeURIComponent).join("/"),
    category: rel.includes("/") ? rel.split("/")[0] : "uncategorized",
    tags: rel.replace(/\.[^.]+$/, "").split(/[\/_\s-]+/).filter(Boolean),
    width: size[0], height: size[1], aspectRatio: +(size[0] / size[1]).toFixed(4),
    role: "candidate reference", state: "unreviewed",
    targets: [{ environment: "unmade", step: 6 }, { environment: "elgenerator", step: 5 }]
  };
});
writeFileSync(manifestPath, JSON.stringify({ version: 1, source: "knowledge/library/UNMADE_IMAGE_LIB", assets }, null, 2) + "\n");
console.log(`Synced ${assets.length} images. All are unreviewed candidates; creative uses require selection.`);
