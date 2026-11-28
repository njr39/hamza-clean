# HAMZA V3 continuation checkpoint (branch feat/hamza-v3-approved-34-fixes-20261127)

Worktree: /Users/apple/Downloads/ELCEREBRO-dev. Dev preview: PORT=8791 node brain.mjs (serves this worktree). main is NOT updated by this branch; final release only after all gates (owner's order).
Untracked helper links in the worktree (not committed): node_modules, vendor/models/hand_landmarker.task, vendor/env/media, vendor/env/unmade-videos -> symlinks into /Users/apple/Downloads/ELCEREBRO.

## Done and tested (synthetic only: fake camera, SwiftShader)
01 Worker inference opt-in (?worker=1 &delegate=cpu|gpu &infer=N), single flight, fallback verified   | npm run test:infer-worker, test:spatial:infer-fault
04/26/34 deterministic reveal test on a virtual clock (core.vstep)                                    | npm run test:reveal, test:dismiss
14/27/29 cards retired from spatial flow, captions cleaned, click-through hidden control row          | shots.mjs
25/26/27 clean-stage gate desktop + mobile                                                              | npm run test:gate-shots (screenshots in vendor/pitch-v3/shots/gate-*)
32 in-app Camera benchmark (More > Hardware report, or ?bench)                                          | npm run test:bench-ui

## Fix 02 (done this session, synthetic)
vendor/pitch-v3/hand-id.js (+ tests/hand-id.test.mjs, hand-id-page.js, hand-id-shots.mjs). npm run test:hand-id | test:hand-id-page | test:hand-id-shots. Overlay: Shift+D or ?diag. Shots: vendor/pitch-v3/shots/hands-*.png.
Owner priority order now: 02 (done) -> 03 gesture state machine -> 23 Pitch Engine -> 05 gloves/tattoo -> 17 glass -> 18 ten Insights. Fix 03 module + tests done, shadow mode only (tests: npm run test:gesture-sm, test:gesture-sm-page). NEXT: make the state machine authoritative for pinch/grab/drag/release on holograms (replace the scattered pick/grab code behind a flag, keep the 8 legacy probes green), then Fix 23 (Pitch Engine), 05, 17, 18.

## Known open problems (do these first)
1. Fix 19: desktop full reveal still overlaps glass panels with HUD data panels / towers; phone glass panel clipped at the right edge. Needs the layout (stgSlot, HUD rects, tower rects) to share one collision/safe-area pass, and a face-safe zone.
2. Default of Worker/infer size is undecided: needs the owner's real-camera benchmark (More > Camera benchmark > Download report, once per mode).
3. Elements menu has no Agents / Effects / Environments groups yet (fix 25).

## Not started
02 two-hand identity (slot assignment is wrist-distance only; handedness unused), 03 gesture state tests, 05 gloves/tattoo (tattoos stay disabled), 06 true-3D picking audit,
07-13 renderer (r128 -> r187 audit, WebGPU/TSL, effects, render targets, GPU particles, scene graph),
15-18 textures/towers/glass/Insights, 20-24 roster agents, holograms from real data, world.json environments, Pitch Engine, storyboard model, 28 accent sync, 30 bunny, 31 recording audit, 33 preview receipts.

## Release rule (owner)
Single final merge to origin/main only after: all 34 IDs have evidence, 95/100 rubric with linked evidence, real-camera validation by the owner, recording playable, desktop+mobile screenshots reviewed. Rollback SHA at release time = origin/main head then (currently 1324a71 plus other sessions' commits).

## Commands
npm run build && node scripts/ui-guard.mjs palette && node scripts/ui-guard.mjs fonts && node scripts/copy-guard.mjs
npm run test:reveal && npm run test:dismiss && npm run test:spatial && npm run test:spatial:infer-fault && npm run test:infer-worker && npm run test:bench-ui && npm run test:gate-shots
legacy probes: PROBE=vendor/pitch-v3/tests/<name>.js VW=480 VH=270 node vendor/pitch-v3/tests/load.mjs   (gesture-synthetic-a/-b, gesture-panel-throw, holo-r1/-r2-gestures/-r3/-r4, holo-media-swap)
macOS has no `timeout`; do not use it.
