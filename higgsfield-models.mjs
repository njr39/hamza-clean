// Lists the image models El Generator may use and their live price from Higgsfield's documented estimate endpoint, for one sample prompt.
// Run:  node higgsfield-models.mjs     (needs the key from npm run higgsfield-key). Estimates only: it generates nothing.
import { HF_IMAGE_MODELS, hfKey, hfEstimate } from "./higgsfield.mjs";
const key = hfKey();
if (!key) { console.log("No Higgsfield key on this Mac. Run npm run higgsfield-key first."); process.exit(1); }
const sample = { "z-image/turbo": { resolution: "1k", aspect_ratio: "16:9" }, "higgsfield-ai/soul/v2/standard": { resolution: "720p", aspect_ratio: "16:9", batch_size: 1 }, "recraft/v4.1/text-to-image": { resolution: "1k", aspect_ratio: "16:9" } };
for (const [id, m] of Object.entries(HF_IMAGE_MODELS)) {
  const r = await hfEstimate(id, { prompt: "A ceramic vase on a wooden table beside a sunlit window, editorial photograph.", ...sample[id] }, key).catch(() => ({ ok: false, why: "no answer" }));
  console.log(`${id.padEnd(34)} ${m.name.padEnd(20)} ${r.ok ? "$" + r.usd + " per image (estimate)" : "not available: " + r.why}`);
}
