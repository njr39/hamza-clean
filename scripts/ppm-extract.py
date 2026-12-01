#!/usr/bin/env python3
"""Turn 39's master PPM (HAMZA_MASTER_PPM.html) into:
   ppm-model.json          every slide, its act, field, layout and every text / image slot in order
   ppm-master-desktop.html the same markup and CSS, cleaned, with each project slot replaced by a labelled placeholder
The structure (46 slides, 9 acts, order, fields, layouts, chrome, provenance labels) is copied, never changed."""
import re, json, sys, html as H
from bs4 import BeautifulSoup, NavigableString, Comment

src, outdir = sys.argv[1], sys.argv[2]
raw = open(src, encoding="utf-8").read()

# slide comments: SLIDE 11 / 46 — TITLE \n Field: X · Layout: Y
meta = {}
for m in re.finditer(r"SLIDE (\d+) / 46 — (.*?)\n\s*Field: ([A-Z]+)(?: · Layout: (.*?))?\n", raw):
    meta[int(m.group(1))] = {"comment_title": m.group(2).strip(), "layout": (m.group(4) or "").strip()}

soup = BeautifulSoup(raw, "html.parser")
for c in soup.find_all(string=lambda s: isinstance(s, Comment)):
    c.extract()
for t in soup.find_all(True):
    for a in [a for a in t.attrs if a.startswith("data-lvt")]:
        del t[a]
if soup.html: soup.html.attrs.pop("data-lvt-canonical", None)

LOCKED_EXACT = {"CINEMATIC RECONSTRUCTION", "SOURCE / REFERENCE", "HISTORICAL REFERENCE PLATE", "CINEMATIC FRAME",
                "IDENTITY LOCKED — DO NOT SUBSTITUTE", "→", "PHASE"}
PROV = ("CINEMATIC RECONSTRUCTION", "SOURCE / REFERENCE")
INLINE = {"br", "span", "em", "strong", "b", "i", "small", "sup", "sub"}

def inner_text(tag):
    parts = []
    for d in tag.descendants:
        if isinstance(d, NavigableString): parts.append(re.sub(r"\s+", " ", str(d)))
        elif d.name == "br": parts.append("\n")
    t = "".join(parts)
    return "\n".join(re.sub(r"\s+", " ", l).strip() for l in t.split("\n")).strip()

def style_chain(tag, stop):
    s, cls, n = "", [], tag
    while n is not None and n is not stop.parent:
        s += " " + (n.get("style") or "") if hasattr(n, "get") else ""
        cls += (n.get("class") or []) if hasattr(n, "get") else []
        if n is stop: break
        n = n.parent
    return s, cls

def kind(tag, section, text):
    st, cl = style_chain(tag, section)
    own = (tag.get("style") or "") + " " + " ".join(tag.get("class") or [])
    if re.search(r"[؀-ۿ]", text): return "arabic"
    for probe in (own, st + " " + " ".join(cl)):
        if "Jaapokki" in probe or re.search(r"\bdisplay\b", probe): return "display"
        if "Space Mono" in probe or re.search(r"\b(mono|credit|chrome)\b", probe): return "label"
        if "Archivo" in probe or "body-copy" in probe: return "body"
    return "body"

def is_locked(text):
    if text in LOCKED_EXACT: return True
    if re.fullmatch(r"[IVX]+|\d{1,2}|\d{2} / 46", text): return True
    if re.fullmatch(r"ACT \d{2} — .+", text): return True
    return False

def placeholder(k, text, start=0):
    lines = text.split("\n")
    if k == "display":
        words = ["HEADLINE", "LINE TWO", "LINE THREE", "LINE FOUR", "LINE FIVE", "LINE SIX"]
        return "\n".join(words[start + i] if start + i < len(words) else "LINE" for i in range(len(lines)))
    if k == "arabic": return "سطر عربي"
    if k == "body":
        base = ["One line: what this slide must make the client feel or know.", "Second line, only if needed."]
        return "\n".join(base[min(i, 1)] for i in range(len(lines)))
    out = []
    for l in lines:
        segs = [s.strip() for s in l.split("·")]
        new = []
        for i, s in enumerate(segs):
            if s in PROV or s in LOCKED_EXACT: new.append(s)
            elif i == 0 and re.fullmatch(r"(SC)?\d{1,2}|[IVX]+", s) and len(segs) > 1: new.append(s)
            else: new.append("LABEL")
        out.append(" · ".join(new))
    return "\n".join(out)

def ph_svg(label, sub):
    sub = re.sub(r"[<>&\"']", "", sub)[:46]
    svg = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 1000' preserveAspectRatio='xMidYMid slice'>"
           "<rect width='1000' height='1000' fill='#3a3d3f'/>"
           "<path d='M0 0L1000 1000M1000 0L0 1000' stroke='#4a4e51' stroke-width='2'/>"
           f"<text x='500' y='492' font-family='monospace' font-size='34' fill='#cfcdc7' text-anchor='middle' letter-spacing='4'>{label}</text>"
           f"<text x='500' y='540' font-family='monospace' font-size='22' fill='#9a9893' text-anchor='middle'>{sub}</text></svg>")
    from urllib.parse import quote
    return "data:image/svg+xml," + quote(svg)

def logo_ph(name, dark):
    c = "#F2F2F1" if dark else "#1D1D1B"
    svg = (f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 420 80'><rect x='1' y='1' width='418' height='78' fill='none' stroke='{c}' stroke-dasharray='6 6' opacity='.6'/>"
           f"<text x='210' y='48' font-family='monospace' font-size='22' fill='{c}' text-anchor='middle' letter-spacing='3'>{name}</text></svg>")
    from urllib.parse import quote
    return "data:image/svg+xml," + quote(svg)

def frame_has_many(sec, frame):
    # a headline inside an image cell of a multi-image slide (e.g. SOLEMN. / HUMAN.) is its own HEADLINE, not line two of the title
    return bool(frame) and len([i for i in sec.find_all("img") if i.get("data-slot")]) > 1

model = {"name": "NOJARA master PPM", "source": "HAMZA_MASTER_PPM.html (39, 29 Nov 2026)", "slides": [], "acts": []}
partner_names = []

for sec in soup.find_all("section", class_="slide"):
    sid = sec["id"]; n = int(sid[1:])
    field = [c for c in sec["class"] if c.startswith("field-")][0].replace("field-", "")
    dark = field in ("black", "petrol")
    sl = {"id": sid, "n": n, "field": field, "act": "", **meta.get(n, {"comment_title": "", "layout": ""}), "items": []}
    # images
    ic = 0
    for img in sec.find_all("img"):
        alt = img.get("alt", "")
        if "NOJARA" in alt.upper():
            img["data-brand"] = "nojara"; continue
        st = img.get("style") or ""
        if re.search(r"height:\s*4\dpx", st) and "contain" in st:
            if alt not in partner_names: partner_names.append(alt)
            p = "p%d" % (partner_names.index(alt) + 1)
            img["data-logo"] = p; img["data-tone"] = "dark" if dark else "light"; img["src"] = logo_ph("PARTNER LOGO " + p[1], dark); img["alt"] = "Partner logo " + p[1]
            continue
        ic += 1; slot = f"{sid}.i{ic}"
        img["data-slot"] = slot
        ist = img.get("style") or ""; icl = " ".join(img.get("class") or [])
        bleed = img.parent is sec or bool(re.search(r"fullbleed|hero-img", icl)) or bool(re.search(r"width:\s*1920px", ist))
        sl["items"].append({"slot": slot, "type": "image", "purpose": alt, "example": img.get("src", ""), "bleed": bleed})
        img["src"] = ph_svg(f"{sid.upper()} · IMAGE {ic}", alt); img["alt"] = alt
        # data-slot first in the tag so the builder can find src reliably
        img.attrs = dict([("data-slot", slot)] + [(k, v) for k, v in img.attrs.items() if k != "data-slot"])
    content_imgs = [i for i in sec.find_all("img") if i.get("data-slot")]
    # text
    chosen = []
    tc = 0; dlines = 0
    sl["logos"] = bool(sec.find("img", attrs={"data-logo": True}))
    for tag in sec.find_all(True):
        if tag.name in ("img", "br", "script", "style") or any(tag in c.parents for c in [] ) : continue
        if any(p in chosen for p in tag.parents): continue
        if any(d.name not in INLINE for d in tag.find_all(True)): continue
        text = inner_text(tag)
        if not text: continue
        chosen.append(tag)
        cls = tag.get("class") or []
        if "act-tag" in cls: sl["act"] = text
        # which image frame does this text sit in
        frame = None
        for anc in tag.parents:
            if anc is None or anc.name == "[document]": break
            imgs = [i for i in anc.find_all("img") if i.get("data-slot")]
            if imgs:
                frame = imgs[0]["data-slot"] if (len(imgs) == 1 or anc is not sec) else None
                break
            if anc is sec: break
        k = kind(tag, sec, text)
        chrome = "chrome" in cls and ("act-tag" in cls or "slide-num" in cls)
        if chrome or is_locked(text):
            sl["items"].append({"type": "locked", "kind": k, "text": text, "frame": frame, "chrome": chrome})
            continue
        tc += 1; slot = f"{sid}.t{tc}"
        ph = placeholder(k, text, dlines if k == "display" and not frame_has_many(sec, frame) else 0)
        if k == "display" and not frame_has_many(sec, frame): dlines += len(text.split("\n"))
        sl["items"].append({"slot": slot, "type": "text", "kind": k, "example": text, "placeholder": ph, "frame": frame, "lines": len(text.split("\n"))})
        tag.clear()
        for i, l in enumerate(ph.split("\n")):
            if i: tag.append(soup.new_tag("br"))
            tag.append(l)
        tag["data-slot"] = slot
    model["slides"].append(sl)

acts = []
for sl in model["slides"]:
    if sl["act"] and (not acts or acts[-1]["act"] != sl["act"]): acts.append({"act": sl["act"], "from": sl["n"], "to": sl["n"]})
    elif acts and sl["act"] == acts[-1]["act"]: acts[-1]["to"] = sl["n"]
model["acts"] = acts
model["partners_in_source"] = partner_names

# clean head comment + page title; keep CSS and scripts (nav + production mark) but make the mark script read the brand config
head_note = Comment("""
  NOJARA MASTER PPM — LOCKED STRUCTURE (desktop 1920x1080, 16:9)
  Source: 39's HAMZA_MASTER_PPM.html, 29 Nov 2026. 46 slides, 9 acts, fixed order, fixed fields and layouts.
  Agents never edit this file. They write a PPM FILL SHEET; scripts/ppm-build.mjs fills every data-slot and builds this
  desktop version and the mobile-first 9:16 version from the same sheet.
""")
soup.head.insert(0, head_note)
if soup.title: soup.title.string = "{{meta.title}} — PPM"
html_out = str(soup)
# the production mark: NOJARA stays locked; the partner logos come from the fill sheet (window.PPM_BRAND)
a = html_out.index("<!-- ─── PRODUCTION MARK INJECTION") if "<!-- ─── PRODUCTION MARK INJECTION" in html_out else None
i0 = html_out.index("var NOJARA_W"); i1 = html_out.index("function makeMark")
html_out = html_out[:i0] + """var B = window.PPM_BRAND || {};
  var NOJARA_W  = 'https://a.lovart.ai/artifacts/user/FbJUclucU16DuwOX.png';
  var NOJARA_B  = 'https://a.lovart.ai/artifacts/user/aNZR3KcSNG1SI8ru.png';
  var PARTNERS  = (B.partners || []).filter(function (p) { return p && (p.dark || p.light); });

  """ + html_out[i1:]
j0 = html_out.index("div.appendChild(img(nojara, 'NOJARA Studios'));"); j1 = html_out.index("return div;", j0)
html_out = html_out[:j0] + """div.appendChild(img(isDark ? NOJARA_W : NOJARA_B, 'NOJARA Studios'));
    PARTNERS.forEach(function (p) { div.appendChild(divider()); div.appendChild(img(isDark ? (p.dark || p.light) : (p.light || p.dark), p.name || 'Partner')); });

    """ + html_out[j1:]
html_out = html_out.replace("""    var nojara = isDark ? NOJARA_W : NOJARA_B;
    var nasah  = isDark ? NASAH_W  : NASAH_B;
    var darah  = isDark ? DARAH_W  : DARAH_C;
""", "")
# phone and laptop screens: each 1920x1080 board is scaled to the window width; print and PDF keep 1920x1080
html_out = html_out.replace('<meta content="width=1920" name="viewport"/>', '<meta content="width=device-width, initial-scale=1" name="viewport"/>')
html_out = html_out.replace("</style>", """
/* ─── FIT TO SCREEN (clean master, 29 Nov 2026) ─────────────────── */
body { padding: 24px 0; }
.slide { zoom: var(--k, 1); }
@media print { .slide { zoom: 1 !important; width: 1920px !important; height: 1080px !important; margin: 0 !important; } @page { size: 1920px 1080px; margin: 0; } html, body { padding: 0 !important; background: #1D1D1B !important; } }
</style>
<script>(function(){function f(){document.documentElement.style.setProperty('--k',Math.min(1,(document.documentElement.clientWidth-0)/1920));}f();addEventListener('resize',f);})();</script>""", 1)
model_s = json.dumps(model, ensure_ascii=False, indent=1)
open(f"{outdir}/ppm-model.json", "w", encoding="utf-8").write(model_s)
open(f"{outdir}/ppm-master-desktop.src.html", "w", encoding="utf-8").write(html_out)
print("slides", len(model["slides"]), "acts", len(acts), "partners", partner_names)
print("text slots", sum(1 for s in model["slides"] for i in s["items"] if i["type"] == "text"),
      "image slots", sum(1 for s in model["slides"] for i in s["items"] if i["type"] == "image"),
      "locked", sum(1 for s in model["slides"] for i in s["items"] if i["type"] == "locked"))
for a in acts: print(a)
