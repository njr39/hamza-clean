#!/usr/bin/env python3
"""Mizan first pass, step 1 (39, 30 Nov 2026): pull the text out of every readable file in a library folder.
Writes mizan/corpus/<source>/<id>.txt and mizan/corpus/<source>/index.jsonl. Read-only on the sources.
Resumable: a file already extracted with the same size and mtime is skipped. Stops cleanly after --budget seconds.
Usage: python3 mizan_extract.py <root> <source-name> [--budget 150]
"""
import sys, os, json, hashlib, time, subprocess, zipfile, re

READ = {".pdf", ".md", ".txt", ".docx", ".pptx", ".json", ".csv", ".html", ".rtf"}
SKIP_DIRS = {"node_modules", "dist", ".git", "build", ".next", "__pycache__", "assets", "public", "src"}
SKIP_JSON = re.compile(r"(package(-lock)?|tsconfig|manifest|\.schema)\.json$", re.I)
MAX_JSON = 300_000
MAX_CHARS = 400_000

def text_of(p, ext):
    if ext == ".pdf":
        r = subprocess.run(["pdftotext", "-q", "-layout", p, "-"], capture_output=True, timeout=60)
        return r.stdout.decode("utf8", "replace")
    if ext in (".docx", ".pptx"):
        z = zipfile.ZipFile(p); out = []
        names = [n for n in z.namelist() if (n.startswith("word/document") or n.startswith("ppt/slides/slide")) and n.endswith(".xml")]
        for n in sorted(names, key=lambda s: int(re.sub(r"\D", "", s) or 0)):
            x = z.read(n).decode("utf8", "replace")
            x = re.sub(r"</w:p>|</a:p>", "\n", x); out.append(re.sub(r"<[^>]+>", "", x))
        return "\n".join(out)
    if ext == ".json" and (os.path.getsize(p) > MAX_JSON or SKIP_JSON.search(p)):
        return ""
    with open(p, "rb") as f:
        t = f.read(MAX_CHARS * 2).decode("utf8", "replace")
    if ext == ".html":
        t = re.sub(r"<script.*?</script>|<style.*?</style>", " ", t, flags=re.S | re.I); t = re.sub(r"<[^>]+>", " ", t)
    return t

def main():
    root, source = sys.argv[1], sys.argv[2]
    budget = float(sys.argv[sys.argv.index("--budget") + 1]) if "--budget" in sys.argv else 150
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, "..", "mizan", "corpus", source) if os.path.basename(here) == "scripts" else os.path.join(here, "mizan", "corpus", source)
    out = os.path.abspath(out); os.makedirs(out, exist_ok=True)
    idx_path = os.path.join(out, "index.jsonl")
    done = {}
    if os.path.exists(idx_path):
        for line in open(idx_path, encoding="utf8"):
            try: r = json.loads(line); done[r["path"]] = r
            except Exception: pass
    t0, n_new, n_skip, n_err = time.time(), 0, 0, 0
    with open(idx_path, "a", encoding="utf8") as idx:
        for d, dirs, files in os.walk(root):
            dirs[:] = sorted(x for x in dirs if x not in SKIP_DIRS and not x.startswith(("_backup", ".")))
            for fn in sorted(files):
                ext = os.path.splitext(fn)[1].lower()
                if ext not in READ: continue
                p = os.path.join(d, fn); rel = os.path.relpath(p, root)
                try: st = os.stat(p)
                except OSError: continue
                prev = done.get(rel)
                if prev and prev.get("bytes") == st.st_size and prev.get("mtime") == int(st.st_mtime): n_skip += 1; continue
                if time.time() - t0 > budget:
                    print(json.dumps({"status": "paused", "new": n_new, "skipped": n_skip, "errors": n_err, "indexed": len(done)})); return
                fid = hashlib.sha1(rel.encode()).hexdigest()[:16]
                rec = {"path": rel, "id": fid, "ext": ext, "bytes": st.st_size, "mtime": int(st.st_mtime), "source": source}
                try:
                    t = text_of(p, ext)[:MAX_CHARS]
                    t = re.sub(r"[ \t]+", " ", t); t = re.sub(r"\n{3,}", "\n\n", t).strip()
                    rec["chars"] = len(t)
                    if t:
                        with open(os.path.join(out, fid + ".txt"), "w", encoding="utf8") as f: f.write(f"SOURCE: {source}/{rel}\n\n{t}")
                except Exception as e:
                    rec["error"] = str(e)[:160]; n_err += 1
                idx.write(json.dumps(rec, ensure_ascii=False) + "\n"); idx.flush(); done[rel] = rec; n_new += 1
    print(json.dumps({"status": "complete", "new": n_new, "skipped": n_skip, "errors": n_err, "indexed": len(done)}))

if __name__ == "__main__":
    main()
