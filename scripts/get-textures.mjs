// Downloads two CC0 textures from Poly Haven (polyhaven.com/license: CC0, no attribution needed) for the El Batron world:
// raw concrete for the silo and sand for the floor. Saved to vendor/env/tex/. Run once: node scripts/get-textures.mjs
import { mkdirSync, writeFileSync } from "node:fs";
const UA = { "User-Agent": "NOJARA-Hamza-stage/1.27 (me@nojara.com)" };
const OUT = new URL("../vendor/env/tex/", import.meta.url);
mkdirSync(OUT, { recursive: true });
const want = [
  { file: "concrete.jpg", cat: "concrete", prefer: /concrete_wall|raw_concrete|concrete/ },
  { file: "sand.jpg", cat: "sand", prefer: /sand|dirt|ground/ },
];
const assets = await (await fetch("https://api.polyhaven.com/assets?t=textures", { headers: UA })).json();
for (const w of want) {
  const ids = Object.keys(assets).filter((id) => (assets[id].categories || []).includes(w.cat)).sort((a, b) => (w.prefer.test(b) ? 1 : 0) - (w.prefer.test(a) ? 1 : 0));
  let done = false;
  for (const id of ids.slice(0, 6)) {
    try {
      const files = await (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA })).json();
      const url = files?.Diffuse?.["1k"]?.jpg?.url || files?.diffuse?.["1k"]?.jpg?.url;
      if (!url) continue;
      const buf = Buffer.from(await (await fetch(url, { headers: UA })).arrayBuffer());
      writeFileSync(new URL(w.file, OUT), buf);
      console.log(`${w.file}: Poly Haven "${assets[id].name}" (${id}), ${Math.round(buf.length / 1024)} KB, CC0`);
      done = true; break;
    } catch (e) { console.log(`${id}: ${e.message}`); }
  }
  if (!done) console.log(`${w.file}: nothing downloaded; the world keeps its procedural ${w.cat}.`);
}
