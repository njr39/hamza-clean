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
