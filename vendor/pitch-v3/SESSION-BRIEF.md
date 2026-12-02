# Spatial Pitch Studio V3: session brief (28 Nov 2026)

You are working ONLY on the Spatial Pitch Studio, the local file `vendor/pitch-studio-v3.html` in this repo (`~/Downloads/ELCEREBRO`).
Pitch Studio is 39's own project, separate from Hamza work. Do not change the Hamza stage, brain.mjs or anything outside the Pitch Studio files unless 39 asks.

## How to run and check it
- Local: http://localhost:8787/vendor/pitch-studio-v3.html (the brain must be running: `npm run online`).
- Online (the link the 2D stage's Pitch Studio button opens): https://apples-macbook-pro.tail930d9f.ts.net/vendor/pitch-studio-v3.html
- After every change: syntax-check every inline script, reload with a cache-buster (`?t=N`), and confirm there are no console errors.
- Never claim anything was tested with a real camera or real hands unless 39 tested it.

## Rules from 39
- Answer first, short. One verdict line, then the facts. In voice, answer only the question asked.
- No emoji. No purple or violet anywhere.
- Private preview: do not push, merge or deploy without his explicit yes. Never `git reset --hard`, never force-push, never delete assets.
- Another session may edit this file too: before committing, check `git diff` is only your work.
- Back up before each big edit into `vendor/pitch-v3/backups-28nov/`.

## State right now (all UNCOMMITTED in vendor/pitch-studio-v3.html)
Done on 28 Nov, loads with no errors, not tried with real hands:
1. Hand mask from V4: tattoos only on body skin, never the face or clothes, in every mode (MediaPipe selfie_multiclass, `TMASK`). Tattoos still show if the mask fails to load.
2. Tattoos: the Eye of Ra only (brow, kohl line, iris, teardrop, spiral), drawn as heavy 3D energy tethers (hot core, glow, current). Fingers: one flowing wave each, no joint dots. Bound to all 21 points per hand (42).
3. Grabbing: towers and panels under the finger win the grab in every mode.
4. Fingertip glow on all five fingertips, always on, brighter on touch or grab.
5. Tethers: only while holding something, dimmer.
6. Cards: one spiral (helix) gallery, always turning; a drag turns the whole gallery (no single card moves); hologram frame (cyan edge, corner brackets, scan lines); drop a picture, clip or GIF on a card to replace its media. Reference: https://sketchbook.curllmooha.com/ (spiral mode). Light shafts, dust, glyph column and papyrus look removed.
7. Spatial Insights panel holds HUD A/B/C, Glass 1/2 and the 10 Insights. Every header and title box has an exact character limit measured from its font and space, with a live count. Colours: HUD A yellow, HUD B red, HUD C white, Glass 1 cobalt, Glass 2 steel. Clicking an object while the panel is open jumps to its boxes. Saved in localStorage `hz-pitch-titles-v1`.
8. Core sphere uses the live nojara.com/cerebro colours: amber core #F59E0B inside the stage's big glass shell (rim #7fe9ff, body #2f7bff).
9. Palette: 10 tokens, no violet or pink (`PAL`). Insight 03 Cobalt, 04 Amber; card frames, right tower and tattoo inks updated (Violet ink is now Cobalt).
10. Gloves: both hands glow one colour, the tattoo colour picked in the build (starts Blue).
11. Towers: clean glass-rail racks (glass uprights, top and base rail, a light line under each of the 5 screens). Ironwork removed.
12. Physics: fixed 1/60 s step, damping 2.2 linear and 3.2 spin per second.
13. Outline on glass panels when aimed at or held.
Already matching 39's list before today: bloom 0.30/0.45/0.85, 1-euro filter 1.2/10/1.0, pinch 0.22/0.34, grasp 0.42/0.56.

## Still to do (39's open requests)
- Globe (beta): show real data (39 to supply or approve the data; never invent numbers).
- Hologram (beta): show data.
- Cards: full hand control (pinch to turn the gallery, open and play a card).
- AI Pulse colour: no hex was given; #2EE6C9 is an assumption. Ask 39.
- Commit once 39 approves visually.

## Backups (newest last)
vendor/pitch-v3/backups-28nov/: before-tattoo, before-mask, before-grab, before-ra, before-helix, before-titles, before-list.
