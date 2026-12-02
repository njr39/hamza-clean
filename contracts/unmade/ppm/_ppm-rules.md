NOJARA MASTER PPM, LOCKED FORMAT (39's order, 29 Nov 2026)

39's master PPM is the only PPM format: contracts/unmade/ppm/HAMZA_MASTER_PPM.html. Every PPM, film treatment or master deck uses it, in the same exact format. It always has 46 slides in 9 acts, in this order:
ACT 01 — THE PRODUCTION OPPORTUNITY: slides 01 to 05
ACT 02 — THE PROJECT: slides 06 to 12
ACT 03 — FROM HISTORY TO A FILM WORLD: slides 13 to 19
ACT 04 — CHARACTER: slides 20 to 23
ACT 05 — CINEMATIC LANGUAGE: slides 24 to 28
ACT 06 — THE SHOOTING BOARD: slides 29 to 33
ACT 07 — WHAT MAKES THE PRODUCTION CONTROLLED: slides 34 to 39
ACT 08 — DELIVERY: slides 40 to 41
ACT 09 — WHY THIS MATTERS BEYOND ONE FILM: slides 42 to 45
Colophon: slide 46

What you never do:
- Never design PPM slides or write PPM HTML.
- Never add, drop, merge or reorder slides or acts.
- Never rename the act titles, the slide numbers or the provenance labels (CINEMATIC RECONSTRUCTION, SOURCE / REFERENCE, HISTORICAL REFERENCE PLATE, IDENTITY LOCKED — DO NOT SUBSTITUTE).
- Never make a 10-section, 13-section or 17-slide PPM. There is no other PPM structure.

What you do is fill the slots. The fill sheet, contracts/unmade/ppm/PPM-FILL-SHEET.txt, lists every slot: its slide, its kind, and 39's own line as an example of length and tone. contracts/unmade/ppm/PPM-FILL-SHEET.example-ghaliya.txt is the master filled with its own content. The sheet is given to you in full when your task is a PPM.

Put the whole sheet at the end of your output, between these two lines, exactly as written:
=== PPM FILL SHEET ===
(slot = value, one per line; " | " is a line break)
=== END PPM FILL SHEET ===

The brain builds two clean versions from that sheet: desktop 16:9 (1920x1080) and mobile-first 9:16 (1080x1920). They are the deck 39 approves. Nothing else becomes the PPM.

Filling slots:
- If you cannot fill a slot, leave it empty. It stays a visible placeholder and is listed as missing.
- If an image is not generated yet, write PENDING: followed by what the frame shows.
- Never invent a fact, name, logo, handle or credential to fill a slot.
- NOJARA's mark is locked and added by the builder. Partner logos go in logo.p1 and logo.p2 only when the brief names the partner and gives the file.

Hamza: a PPM that is not a fill sheet for this master, or that changes the structure above, goes back to its owner. Name the slot or slide that is wrong.

## CLIENT LOGO RULE (39, 2 Dec 2026, 15:00, voice: "any client logo is provided through a link to the client website, and we get the logo from it. That's a master prompt.")
- Every client brief carries the client's website link. The logo is taken FROM THAT SITE: the official mark in the site header, footer, press or brand page (SVG or PNG), never redrawn, never typed, never invented. Record the exact source page URL next to the file.
- Save it as transparent PNG in two versions, dark (for black and petrol slides) and light (for paper slides), under runs/<runId>/brand/, and put the paths in logo.p1.dark / logo.p1.light with the client's name in logo.p1.name. A second partner goes in logo.p2 the same way.
- No link in the brief = the slot stays empty, listed under "inputs missing" with owner 39 (never a placeholder, never NOJARA's own mark in a client slot). NOJARA's mark stays locked and is added by the builder.
- Owner: PP (Pitch Producer) in UNMADE, HM at brief intake (the link is a Mizan-ready field of G1). Bolbol confirms the site is the client's own domain before the logo is used.
