# Pitch Studio V3 fixes v2: private QA note

Branch `pitch-studio-v3-fixes-v2`, base `1b7eca4` (21117). Baseline `vendor/pitch-studio-v3.html` sha256 `581b974c10eebb016f063cf8c7357a097a8e7d94ab358cd3f53ceaea11860767`,
kept byte for byte as `vendor/pitch-studio-v3.pre-fixes-v2.html`. V1, V2, V4, the stage route and the stage button URL are untouched.

Every change is behind a flag in `window.__hzCinema` (stored in `localStorage` key `hz-pitch-v3-cinema-v1`, a JSON object; set a flag to `false` to return that part to baseline):
`bloom, pick, tat, glass, hero, truth, media, safe, cam`. The mode itself is `presentationMode`: `CINEMATIC_HERO` (default) or `LEGACY_V3` (the Mode button in the controls).
`hz-pitch-v3a` is never written by the new code.

## What was tested (headless Chromium, software WebGL, Chromium's fake camera, no real hands)
- Page loads and enters the Core with no console errors or shader errors at 1280x720, 1024x768, 820x1180 and 390x844.
- Mode switch restores the towers, cards, panels and bunny; the agent network is hidden until the Core is opened.
- Local MediaPipe: with the fake camera, no CDN or Google request is made (module, wasm and model all from `vendor/`).
- A synthetic pinch on a data panel followed by a lost hand leaves no throw (momentum zero). A hand-drag moves the panel.
- 30 image swaps onto one card succeed; an invalid manifest entry shows an error.
- A 4 s synthetic recording saves a file named by the real recorder type.

## Not verified (needs the owner)
Real camera, iPad Safari, hand over face, sustained fps (30 for five minutes), real microphone and captions in Arabic, the look of the bloom and glass against the reference images,
GPU texture count after 100 media swaps, tattoo placement on real hands.

## Left out on purpose
V3-07 (no hand-only mask; the supplied multiclass model has no hand class), V3-11 (depends on V3-07 and on frame matching against the references).
Until a validated mask exists, tattoos stay off in cinema and are an explicit opt-in. The stage button still opens the old V3: nothing here is live.

## Corrected status matrix (checkpoint dd74695, replaces the earlier summary line)

The earlier report said "1 of 17 fully APPLIED" while listing five. The correct count is below. Every row is without a real camera or iPad: automated checks are the build, the three guards and a headless page load with a fake camera and synthetic hand landmarks. None of that is real-world validation.

| Id | Status | Commit | What works (automated) | Still open against the locked spec |
|---|---|---|---|---|
| V3-00 | APPLIED | cc4fa32 | Byte-identical backup, sha 581b974c | none |
| V3-01 | PARTIAL | cb01c6f | Bloom pass restored, webcam luminance capped under threshold | No true selective bloom (needs a bloom-layer render path) |
| V3-02 | APPLIED | 6596c09, 42bafa8 | CINEMATIC_HERO / LEGACY_V3 switch, hidden legacy objects, network gated on Core open | none known |
| V3-03 | PARTIAL | f9542ea | Compact row, More, Record/Exit reachable, debug-only #tele | Person-aware panel placement |
| V3-04 | PARTIAL | 1d4e15c | Cinema pick order, capture lock, 120 ms cooldown | 20-transition test |
| V3-05 | PARTIAL | 6d17add | Local MediaPipe, camera ladder, 28 ms inference gap, slot keys | Left/right crossing identity, mirroring audit |
| V3-06 | PARTIAL | 56c9b5c | Cinema tattoo safety: forearm, trail, orbit off, opacity cap | Fitted articulated 3D hand surface, dorsal/palmar UVs, occlusion |
| V3-07 | SKIPPED | 569b41c, dd74695 | Fail closed: no tattoos in cinema without a validated mask | A hand-only mask (blocker below) |
| V3-08 | PARTIAL | 9a81e51 | Max 2 panels wide / 1 portrait, right column | Scene-blur glass, collision avoidance beyond the column |
| V3-09 | APPLIED | f2338d6 | Real text draws only stated figures, DEMO badge, honest telemetry | none known |
| V3-10 | PARTIAL | 17cfe73 | Video dispose, PLAY on paused only, error state, manifest adapter | 100-swap GPU count, GIF playback, no-media state |
| V3-11 | SKIPPED | 45a52ce | nothing | R1 to R4 reference scenes |
| V3-12 | PARTIAL | c82ec33 | Lost hand never throws/taps/clicks, 140 ms momentum, 300 ms recall, pair rollback | Full state machine, 20/30-repeat counts, two-hand twist, thumbs, fist-close audit |
| V3-13 | PARTIAL | 44e8f92 | No vignette in cinema, p95 frame time in ?debug | Colour encoding, adaptive resolution, 30 fps target |
| V3-14 | APPLIED | a1ecd8f | Synthetic 4 s recording produced a typed .mp4 | Real mic, Arabic captions |
| V3-15 | APPLIED | a8f90b2 | Covered by V3-02 | none |
| V3-16 | PARTIAL | 5da017a | This note | Real-device evidence, owner approval |

### V3-07 blocker
`selfie_multiclass_256x256.tflite` has classes background, hair, body-skin, face-skin, clothes, others. No hand-only class. Options that could be validated, each needing an owner decision or a new asset:
1. A hand segmentation model (new asset, must be tested on real hands and faces).
2. A landmark-fitted hand silhouette (capsules around the 21 landmarks) minus the face-skin class. No new asset, but it is geometric, not a pixel-accurate matte.
3. Keep tattoos off in cinema (current state).
