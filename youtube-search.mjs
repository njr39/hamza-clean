// youtube-search.mjs (39, 30 Nov 2026): "search me on YouTube" on WhatsApp. Cerebro opens YouTube's own results page and
// returns the top videos as plain links (WhatsApp shows them as video previews). No account, no key. Read-only.
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";

export function parseResults(html, limit = 5) {
  const m = String(html || "").match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s) || String(html || "").match(/ytInitialData"\]\s*=\s*(\{.+?\});/s);
  if (!m) return [];
  let data; try { data = JSON.parse(m[1]); } catch { return []; }
  const out = [], seen = new Set();
  const txt = (t) => t ? (t.simpleText || (t.runs || []).map((r) => r.text).join("")) : "";
  (function walk(o) {
    if (!o || typeof o !== "object" || out.length >= limit) return;
    if (o.videoRenderer && o.videoRenderer.videoId) {
      const v = o.videoRenderer;
      if (!seen.has(v.videoId)) { seen.add(v.videoId);
        out.push({ title: txt(v.title), channel: txt(v.ownerText || v.longBylineText), length: txt(v.lengthText), views: txt(v.viewCountText), age: txt(v.publishedTimeText), url: `https://youtu.be/${v.videoId}` }); }
      return;
    }
    for (const k of Object.keys(o)) walk(o[k]);
  })(data);
  return out;
}

export async function youtubeSearch(query, { limit = 5, fetchImpl = fetch } = {}) {
  const q = String(query || "").trim().slice(0, 200);
  if (!q) return { error: "Say what to search for." };
  const r = await fetchImpl(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=en`, { headers: { "User-Agent": UA, "Accept-Language": "en,ar;q=0.8" } });
  if (!r.ok) return { error: `YouTube answered ${r.status}.` };
  const list = parseResults(await r.text(), limit);
  if (!list.length) return { error: "No videos came back for that search." };
  return { query: q, results: list };
}
