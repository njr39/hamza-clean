// Hamza v1.21 — Bolbol's reference scout.
// Tarek describes a world; Bolbol searches the open web and award archives, opens every page he cites,
// and streams real references (image + why it fits + source link) to the stage. Tarek swipes keep/drop,
// locks the board, and the board goes to Banna with the PRD.
// Safety: images are only proxied for URLs Bolbol returned in this session (no open proxy, no private addresses).
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve as pathResolve } from "node:path";
import { randomBytes } from "node:crypto";
import net from "node:net";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";
const AWARD_SITES = "Cannes Lions (lovethework.com), D&AD (dandad.org), The One Show (oneclub.org), ADC, LIA, Clio, Ciclope, Shots, LBB Online, Ads of the World, Dubai Lynx, Webby";
const OPEN_SITES = "Dezeen, ArchDaily, Designboom, Behance, It's Nice That, Awwwards, Frame, Wallpaper*, Nowness, film still archives (film-grab), artist and studio sites";

function privateHost(h) {
  h = String(h || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".ts.net")) return true;
  if (net.isIP(h)) return /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd|fe80)/.test(h);
  return false;
}
function okUrl(u) { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && !privateHost(x.hostname) ? x.href : null; } catch { return null; } }
function meta(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, "i"), m = html.match(re);
  if (!m) return null; const c = m[0].match(/content=["']([^"']+)["']/i); return c ? c[1].replace(/&amp;/g, "&") : null;
}
async function pageInfo(url) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error("page " + r.status);
  const html = (await r.text()).slice(0, 400000);
  let img = meta(html, "og:image") || meta(html, "og:image:url") || meta(html, "twitter:image") || meta(html, "twitter:image:src");
  if (img) try { img = new URL(img, r.url).href; } catch { img = null; }
  return { finalUrl: r.url, img, title: meta(html, "og:title") || (html.match(/<title[^>]*>([^<]{2,160})/i) || [])[1] || null };
}
function slug(s) { return String(s || "board").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "board"; }
function sampleSvg(i, label) {
  const hues = [[12, 28, 40], [40, 28, 18], [18, 30, 46], [44, 34, 22], [14, 22, 30]], h = hues[i % hues.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><defs><radialGradient id="g" cx="${30 + i * 9 % 50}%" cy="35%" r="80%"><stop offset="0" stop-color="rgb(${h[0] * 5},${h[1] * 5},${h[2] * 5})"/><stop offset="1" stop-color="rgb(${h[0]},${h[1]},${h[2]})"/></radialGradient></defs><rect width="900" height="1200" fill="url(#g)"/><text x="60" y="1100" font-family="Helvetica" font-size="44" fill="rgba(255,255,255,.55)">SAMPLE ${i + 1} · ${label}</text></svg>`;
  return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
}

export function makeScout({ query, send, STUB, runTask, intake, deliverablesRoot }) {
  const images = new Map();          // id -> image url (only these are proxied)
  const items = new Map();           // id -> item
  let running = null;

  async function scout({ query: q, sources }) {
    q = String(q || "").trim().slice(0, 400);
    if (!q) return send({ type: "refs_failed", message: "Say what you are looking for." });
    if (running) return send({ type: "refs_failed", message: "Bolbol is already scouting. Wait for this round to finish." });
    const useOpen = !sources || sources.open !== false, useAward = !sources || sources.award !== false;
    running = q; send({ type: "refs_start", query: q });
    let count = 0;
    const emit = (it) => { const id = randomBytes(6).toString("hex"); const item = { id, ...it }; items.set(id, item); count++; send({ type: "refs_item", item }); };
    try {
      if (STUB) {
        const lab = ["CANNES LIONS", "DEZEEN", "D&AD", "BEHANCE", "ARCHDAILY", "THE ONE SHOW", "NOWNESS", "LBB"];
        for (let i = 0; i < 8; i++) { await new Promise((r) => setTimeout(r, 250)); emit({ title: `Sample reference ${i + 1} for "${q.slice(0, 40)}"`, why: "Stub mode: this card shows the layout only. In live mode Bolbol opens the real page and says why it fits.", url: "https://example.com/reference-" + (i + 1), source: lab[i], year: "", img: sampleSvg(i, lab[i]) }); }
        return send({ type: "refs_done", count });
      }
      const where = [useAward ? `award archives (${AWARD_SITES})` : null, useOpen ? `the open web (${OPEN_SITES})` : null].filter(Boolean).join(" and ");
      const system = `You are Bolbol, NOJARA's evidence and research agent, scouting visual references for Tarek (NOJARA's founder, a film and campaign director).
Find 10 to 14 strong, real visual references for the brief, from ${where}.
Rules:
- Use WebSearch, then WebFetch to open every page you cite. Never cite a page you did not open. Never invent a URL, a title, an award or a year.
- Prefer award-winning or well-documented work; mix spatial design, film stills, installations, campaigns and architecture where the brief allows.
- For each reference give: title, the exact page url you opened, source label (e.g. "Cannes Lions 2024", "Dezeen"), year if stated on the page, the main image url if the page shows one, and one sentence on why it fits the brief (concrete: light, material, scale, camera, mood).
- Answer with ONLY a JSON array between <refs> and </refs>, fields: title, url, source, year, img, why. No other text.`;
      let text = "";
      for await (const m of query({ prompt: `Brief from Tarek: ${q}`, options: { systemPrompt: system, tools: ["WebSearch", "WebFetch"], settingSources: [], maxTurns: 40,
        canUseTool: async (name, input) => (name === "WebSearch" || name === "WebFetch") ? { behavior: "allow", updatedInput: input } : { behavior: "deny", message: "Only web search and fetch are allowed for scouting." } } })) {
        if (m.type === "assistant") for (const b of m.message.content) {
          if (b.type === "text") text += b.text;
          if (b.type === "tool_use") send({ type: "working", agent: "Bolbol", code: "BL", peek: b.name === "WebSearch" ? `Searching: ${String(b.input?.query || "").slice(0, 120)}` : `Opening: ${String(b.input?.url || "").slice(0, 120)}` });
        }
      }
      const block = (text.match(/<refs>([\s\S]*?)<\/refs>/) || [])[1] || (text.match(/\[[\s\S]*\]/) || [])[0] || "[]";
      let list; try { list = JSON.parse(block); } catch { list = []; }
      if (!Array.isArray(list)) list = [];
      // verify each page ourselves; keep only pages that open, use the page's own preview image when Bolbol gave none
      for (const r of list.slice(0, 16)) {
        const url = okUrl(r && r.url); if (!url) continue;
        let info = null; try { info = await pageInfo(url); } catch { continue; }
        const imgUrl = okUrl(r.img) || okUrl(info.img); if (!imgUrl) continue;
        const id = randomBytes(6).toString("hex"); images.set(id, imgUrl);
        const item = { id, title: String(r.title || info.title || "Reference").slice(0, 140), url: info.finalUrl || url, source: String(r.source || new URL(url).hostname.replace(/^www\./, "")).slice(0, 60), year: String(r.year || "").slice(0, 10), why: String(r.why || "").slice(0, 280), img: `/api/scoutimg?id=${id}` };
        items.set(id, item); count++; send({ type: "refs_item", item });
      }
      send({ type: "refs_done", count });
    } catch (e) {
      send({ type: "refs_failed", message: String(e && e.message || e).slice(0, 200) });
    } finally { running = null; }
  }

  // GET /api/scoutimg?id=…  (session-authed by the brain before it gets here)
  async function image(req, res) {
    const id = new URL(req.url, "http://x").searchParams.get("id") || "", src = images.get(id);
    if (!src) { res.writeHead(404); return res.end(); }
    try {
      const r = await fetch(src, { headers: { "User-Agent": UA, Accept: "image/*" }, redirect: "follow", signal: AbortSignal.timeout(12000) });
      const type = r.headers.get("content-type") || "";
      if (!r.ok || !/^image\//.test(type) || /svg/.test(type)) { res.writeHead(415); return res.end(); }
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 8 * 1024 * 1024) { res.writeHead(413); return res.end(); }
      res.writeHead(200, { "Content-Type": type, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" });
      res.end(buf);
    } catch { res.writeHead(502); res.end(); }
  }

  function lock({ query: q, kept }) {
    const list = (Array.isArray(kept) ? kept : []).map((k) => items.get(k && k.id) || null).filter(Boolean);
    if (!list.length) return send({ type: "refs_failed", message: "Nothing kept yet." });
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    const dir = pathResolve(deliverablesRoot, "_refboards", `${stamp}-${slug(q)}`); mkdirSync(dir, { recursive: true });
    const board = { query: q, locked: new Date().toISOString(), lockedBy: "Tarek", references: list.map((r, i) => ({ n: i + 1, title: r.title, source: r.source, year: r.year, why: r.why, url: r.url })) };
    writeFileSync(pathResolve(dir, "board.json"), JSON.stringify(board, null, 2));
    writeFileSync(pathResolve(dir, "REFERENCE BOARD.txt"), [`REFERENCE BOARD · locked by Tarek · ${board.locked.slice(0, 16).replace("T", " ")}`, `Brief: ${q}`, "",
      ...board.references.map((r) => `${String(r.n).padStart(2, "0")}  ${r.title}\n    ${r.source}${r.year ? " · " + r.year : ""}\n    Why: ${r.why}\n    ${r.url}\n`)].join("\n"));
    const prd = intake && intake.current && intake.current();
    if (prd && prd.dir) try { writeFileSync(pathResolve(prd.dir, "REFERENCE BOARD.txt"), readBoardText(board, q)); } catch {}
    const id = dir.split("/").slice(-1)[0];
    boards.set(id, { dir, board });
    send({ type: "refs_locked", board: id, count: list.length, folder: dir, prd: prd ? prd.name : null });
  }
  const boards = new Map();
  function readBoardText(board, q) { return `REFERENCE BOARD (locked by Tarek)\nBrief: ${q}\n\n` + board.references.map((r) => `${r.n}. ${r.title} (${r.source}${r.year ? ", " + r.year : ""})\n   Why: ${r.why}\n   ${r.url}`).join("\n"); }

  function build({ board: id }) {
    const b = boards.get(id); if (!b) return send({ type: "refs_failed", message: "Lock the board first." });
    const prd = intake && intake.current && intake.current();
    const task = `Tarek locked a reference board and wants it built.\nBrief: ${b.board.query}\n` + (prd ? `PRD: "${prd.name}" (full text in ${prd.dir}/PRD.txt)\n` : "No PRD is attached; ask Tarek through Hamza for one before building anything big.\n") +
      `Reference board (${b.board.references.length} references, saved at ${b.dir}):\n` + b.board.references.map((r) => `- ${r.title} (${r.source}) — ${r.why}`).join("\n") +
      `\n\nBanna: write the build plan first (environment, components, libraries, what each reference controls: light, material, camera, layout), then build the first working slice in the workspace. Say exactly what you tested and what you did not.`;
    runTask({ agentCode: "BN", task, receiver: "Tarek", chainId: `REFS-${Date.now()}` });
    send({ type: "refs_build_started", board: id });
  }

  return { scout, image, lock, build, decision: () => {}, running: () => running };
}
