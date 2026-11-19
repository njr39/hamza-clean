// outputs.mjs - v1.26 where the team's work lands, and the live Google Docs some agents must read.
//
// 1) PROJECTS 26 (Google Drive, NOJARA_HQ_26 / NASA_ON_AIR / Projects 26). The brain, never an agent, copies every agent's
//    PDF and the client deck into  Projects 26 / <project folder> / <date — brief> /. An existing project folder is reused
//    ("01 — SEVEN — Saudi Entertainment Ventures" for SEVEN, "BNBN — Benban Projects" for Benban); a new project gets a new folder.
//    Agents still cannot write anywhere in the shared library: the read-only rule in tools.mjs is unchanged.
// 2) LIVE DOCS (drive-library.json "live_docs"). Google Docs never sync to the Mac as readable files, so the brain reads them through
//    the Hamza Google Apps Script bridge (the same one as the calendar) and keeps a dated copy in knowledge/ (read only for agents).
//    Named agents get the doc in their instructions as a main knowledge file. If the bridge is not linked, the last copy is used.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync, copyFileSync, realpathSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { LIBRARY_FILE } from "./drive-library.mjs";

const readJson = (file) => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return {}; } };

// ---------- Projects 26 ----------
export function resolveOutputs(driveRoot, file = LIBRARY_FILE, home = os.homedir()) {
  const o = readJson(file).outputs; if (!o || !o.path) return null;
  const rel = String(o.path).replace(/^\/+/, ""), inMy = rel.replace(/^My Drive\//, "");
  const tries = [driveRoot && path.join(driveRoot, rel), driveRoot && path.join(driveRoot, inMy), path.join(home, "My Drive", inMy)].filter(Boolean);
  for (const t of tries) { try { if (existsSync(t) && statSync(t).isDirectory()) return { name: o.name || path.basename(rel), id: o.id || null, abs: realpathSync(t), path: rel }; } catch {} }
  return { name: o.name || path.basename(rel), id: o.id || null, abs: null, path: rel };
}

const norm = (s) => String(s || "").toLowerCase().replace(/^\s*\d+\s*[—–-]\s*/, "").replace(/\(([^)]*)\)/g, " $1 ").replace(/[^a-z0-9؀-ۿ]+/g, " ").trim();
const tokens = (s) => norm(s).split(" ").filter((w) => w.length >= 3 && !["the", "and", "projects", "project", "for", "with", "nojara", "hamza", "master", "2026", "brief", "briefs", "campaign"].includes(w));
const safeName = (s) => String(s || "").replace(/[\/\\:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

/** The folder for a project inside Projects 26: an existing one that shares a distinctive word, or a new one. */
export function projectDirFor(outRoot, project) {
  const name = safeName(project) || "Hamza briefs";
  let dirs = []; try { dirs = readdirSync(outRoot, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith(".")).map((d) => d.name); } catch {}
  const want = tokens(name);
  const hit = dirs.find((d) => norm(d) === norm(name)) || dirs.find((d) => { const t = tokens(d); return want.some((w) => t.includes(w)); });
  const dir = path.join(outRoot, hit || name); mkdirSync(dir, { recursive: true }); return dir;
}

/** Copy finished files into Projects 26 / project / "YYYY-MM-DD — brief". Returns where they went. */
export function publishFiles(outRoot, { project, task, chainId, when = new Date() }, files) {
  if (!outRoot) return { ok: false, reason: "Projects 26 is not on this Mac yet (Google Drive for desktop has not synced it)." };
  const brief = safeName(String(task || "brief").replace(/https?:\/\/\S+/g, "").split(/\s+/).slice(0, 8).join(" ")) || "brief";
  const dir = path.join(projectDirFor(outRoot, project), `${when.toISOString().slice(0, 10)} — ${brief} ${String(chainId || "").slice(-4)}`.trim());
  mkdirSync(dir, { recursive: true });
  const copied = [];
  for (const f of files.filter((x) => x && existsSync(x))) { const to = path.join(dir, path.basename(f)); copyFileSync(f, to); copied.push(to); }
  return { ok: true, dir, copied };
}

// ---------- live Google Docs ----------
export const KNOWLEDGE_DIR = path.resolve(process.env.HAMZA_KNOWLEDGE || "knowledge");
export const readLiveDocs = (file = LIBRARY_FILE) => (Array.isArray(readJson(file).live_docs) ? readJson(file).live_docs : []).filter((d) => d && d.name && d.id);
const INLINE_MAX = 40000;

export function makeLiveDocs({ fetchDoc, appendDoc = null, dir = KNOWLEDGE_DIR, file = LIBRARY_FILE, now = () => Date.now(), log = () => {} }) {
  mkdirSync(dir, { recursive: true });
  const status = {};   // name -> { at, error, source }
  const snap = (d) => path.join(dir, `${d.name}.md`);
  async function refresh(only = null, maxAgeMs = 0) {
    for (const d of readLiveDocs(file)) {
      if (only && !(d.agents || []).includes(only)) continue;
      const st = status[d.name]; if (maxAgeMs && st && st.at && now() - st.at < maxAgeMs) continue;
      try { const r = await fetchDoc(d.id);
        const text = String(r.text || "").replace(/\r/g, "").replace(/\n{4,}/g, "\n\n\n").trim();
        if (!text) throw new Error("the doc came back empty");
        writeFileSync(snap(d), `<!-- ${d.name} · live Google Doc ${d.id} · read ${new Date(now()).toISOString()} -->\n${text}\n`);
        status[d.name] = { at: now(), error: null, source: "live", title: r.title || d.name };
      } catch (e) {
        const msg = String(e.message || e); if (!status[d.name] || status[d.name].error !== msg) log(`Live doc ${d.name}: ${msg}${existsSync(snap(d)) ? " (using the last saved copy)" : ""}`);
        status[d.name] = { at: now(), error: msg, source: existsSync(snap(d)) ? "saved copy" : "none" };
      }
    }
    return status;
  }
  const textOf = (d) => { try { return readFileSync(snap(d), "utf8"); } catch { return ""; } };
  /** The block an agent gets in its instructions when it is named on a live doc. */
  function promptFor(code) {
    const mine = readLiveDocs(file).filter((d) => (d.agents || []).includes(code));
    return mine.map((d) => { const t = textOf(d), st = status[d.name] || {};
      if (!t) return `\n\nMAIN KNOWLEDGE FILE: ${d.name} (${d.note || "live Google Doc"}). It could not be read yet, so say so if your task depends on it.`;
      const when = (t.match(/read (\S+) -->/) || [])[1] || "unknown";
      return `\n\nMAIN KNOWLEDGE FILE: ${d.name}, a live Google Doc Tarek and the team keep adding to (${d.note || ""}). Last read ${when}${st.error ? " (saved copy; the live read failed)" : ""}. Full copy: ${snap(d)}\n` +
        `Use it as your library of ideas before you design or build. Rules: it holds ideas, not locks. The locked Hamza stage system wins every conflict (navy glass surface, the five accents, no gold, cream, brown, bright green, royal blue, purple or magenta, Inter/Cairo/JetBrains Mono, the UI guardian gates). Name the idea you used. ` +
        (d.agents_can_add ? `To add a new skin idea to the doc, end your answer with a section headed exactly "ADD TO ${d.name}:" (short, dated, your code); it is added after Tarek approves the work.` : "") +
        `\n----- ${d.name} -----\n${t.length > INLINE_MAX ? t.slice(0, INLINE_MAX) + `\n[... continues: read the full copy at ${snap(d)}]` : t}\n----- end of ${d.name} -----`;
    }).join("");
  }
  // v1.26 studies and reports downloaded by npm run pull-library, given to each agent by topic (knowledge/library/agents.json)
  function studiesFor(code) {
    const j = readJson(path.join(dir, "library", "agents.json")), mine = (j.agents && j.agents[code]) || [];
    if (code === "KR" && existsSync(path.join(dir, "library", "INDEX.md")) && !mine.length) return `\n\nSTUDIES LIBRARY: the index of every study and report on this Mac, with the agent each one belongs to, is ${path.join(dir, "library", "INDEX.md")}. Name the study an agent should start from when you plan.`;
    if (!mine.length) return "";
    const abs = (r) => path.join(dir, "library", r), show = mine.slice(0, 40);
    return `\n\nYOUR STUDIES LIBRARY (${mine.length} PDFs on this Mac, chosen for your job; full list ${path.join(dir, "library", "by-agent", code + ".md")}, index of everything ${path.join(dir, "library", "INDEX.md")}). ` +
      `Before you state a number, a market size, an audience fact or a trend, look here first and open the PDF with Read. Cite the file and the year the figure refers to. Many are 2021 to 2023: say the year. A forecast is not an actual result. If nothing here covers it, say so and research it with sources.\n` +
      (mine.some((r) => /Higgsfield_Production_Rulebook/.test(r)) ? `HIGGSFIELD AND LOVART: before you write or run any Higgsfield or Lovart generation, open ${abs(mine.find((r) => /Higgsfield_Production_Rulebook/.test(r)))} and follow its pipeline. Nothing that spends credits runs before its gate and Tarek's approval. Reuse prompts from the Lovart index and prompt libraries below; name the one you used.\n` : "") +
      show.map((r) => "- " + abs(r)).join("\n") + (mine.length > show.length ? `\n- ... ${mine.length - show.length} more in the full list` : "");
  }
  // fixed knowledge files (drive-library.json "knowledge_files"): named agents are told where they are and what state they are in
  function filesFor(code) {
    const list = (Array.isArray(readJson(file).knowledge_files) ? readJson(file).knowledge_files : []).filter((k) => k && k.file && (k.agents || []).includes(code));
    return list.filter((k) => existsSync(path.join(dir, k.file))).map((k) => `\n\nKNOWLEDGE FILE: ${k.name} [${k.status || "reference"}] at ${path.join(dir, k.file)} (open it with Read before work it bears on). ${k.note || ""}`).join("") + studiesFor(code);
  }
  /** After approval: append what an agent asked to add. If the bridge cannot write, keep it in a local file and say so. */
  async function addFromOutput(code, agentName, output, ref = "") {
    const out = [];
    for (const d of readLiveDocs(file).filter((x) => x.agents_can_add && (x.agents || []).includes(code))) {
      const m = String(output || "").match(new RegExp(`ADD TO ${d.name}:\\s*([\\s\\S]{20,6000}?)(?=\\n[A-Z][A-Z ]{3,}:|$)`));
      if (!m) continue;
      const text = `\n\n--- Added by ${agentName} (${code}), ${new Date(now()).toISOString().slice(0, 10)}${ref ? ", " + ref : ""} ---\n${m[1].trim()}\n`;
      try { if (!appendDoc) throw new Error("the Google bridge is not linked"); await appendDoc(d.id, text); out.push({ doc: d.name, ok: true }); }
      catch (e) { const f = path.join(dir, `${d.name}.additions.md`); writeFileSync(f, (existsSync(f) ? readFileSync(f, "utf8") : "") + text); out.push({ doc: d.name, ok: false, kept: f, reason: String(e.message || e) }); }
    }
    return out;
  }
  return { refresh, promptFor: (code) => promptFor(code) + filesFor(code), addFromOutput, status: () => status, docs: () => readLiveDocs(file), snapshotPath: snap };
}
