---
name: hamza-ui-guardian
description: Mandatory gates for any change to the Hamza stage UI (stage.html, src/css, src/js, the panels, widgets, dock, sheets). Use before editing and before reporting a UI change as done.
---

# Hamza UI guardian

The Hamza stage has one design system. A change is not done until it passes every gate below at the three viewports.
Report back only after the gates pass. If a gate cannot run here, say which one and why. Never claim it passed.

## 0. Before editing

1. Read `src/css/zz-zz-system.css`. It loads last and is the final word: tokens, fonts, dock, Hamza widget, sheets and launcher.
2. Run `node scripts/ui-guard.mjs palette` and `node scripts/ui-guard.mjs fonts` to get a baseline.
3. Name the elements you will touch and the viewports they appear at.

## 1. Locked tokens (do not change, do not add new colours)

| Token | Value | Use |
|---|---|---|
| Surface | `#142632` at .88: `rgba(20, 38, 50, 0.88)` | every floating panel, widget, sheet, pill, menu, launcher |
| Line | `1px solid rgba(180, 221, 255, 0.22)` | every surface border |
| Blur | `backdrop-filter: blur(20px)` | every surface |
| Text | `#eef4f7`; dim `#9fb3c2` | |
| Cyan | `#5ee1ff` | live, on track, focus rings, the send button |
| Ice | `#b4ddff` | headings, small accents |
| Cobalt | `#3a6fb0` | selected state, primary form buttons |
| Amber | `#ffb454` | waiting on Tarek (39), a call connecting |
| Red | `#ff7d86` | blocked, end call, mute on |

**Banned anywhere in the UI:** gold, brown/tan, bright green, royal blue, purple/violet.
The classifier in `scripts/ui-guard.mjs` (`banned()`) is the definition. Only the exact stage amber passes in the warm range.
Use the CSS variables `--hz-*`. Do not hard-code a new hex value.

## 2. Type

- **Brand font (`JaapokkiSubtract`) is only for the HAMZA wordmark** under the NOJARA logo (`#brand span`). Never use it on buttons, chips, statuses, titles, labels, body copy or the 3D agent name labels: it misreads ("Blocked" reads as "3locked", "Brief" as "3rief", "E" as "Ξ").
- **English UI:** `Inter`. **Arabic UI:** `Cairo`. Both are bundled in `assets/fonts` (no network fonts).
- **Numbers, percentages, times, counts, codes:** `JetBrains Mono` with tabular figures.

## 3. Layout rules

- **Dock** (bottom, the only bottom element):
  - Phone: `Hamza | Panels | Menu`, three equal 48px pills.
  - Desktop adds References, Camera mode and Attach PRD.
  - No text box, no Send, no Call, no Pop out in the dock.
- **Hamza widget** (`#hzw`): his own widget with text chat and the Call button in its header.
  - Typed clear stage commands run at once (`hzLocal`). Anything else goes to Hamza HQ as a text-only session; he runs the stage through `stage_show`.
  - Desktop: floating and draggable. Phone and iPad portrait: a sheet.
- **Panels live in one launcher** (`#hqlaunch`). The menu never repeats panel or widget chips.
  - Phone launcher: two columns of 48px pills, everything visible without scrolling.
- **Sheets** (phone `<=640` and iPad portrait), covering Panels, Menu, Insights and every HQ panel, Hamza and the media widgets:
  - top no higher than `max(56px, env(safe-area-inset-top))`;
  - `max-height: calc(100dvh - 140px)`, never past the dock;
  - `overflow-y: auto`;
  - the title and close button always on screen.
- **Media widgets** (Showreel, Tarek):
  - full bleed, `object-fit: cover`, `autoplay muted playsinline`, and auto-advance;
  - no file name, type or duration on the widget.
- **Menu status:** "Connected" or "Offline" only. Never show the host name.
- **No sideways page scroll** at any viewport.

## 4. The gates (run all, in this order)

```bash
npm run build
node scripts/ui-guard.mjs palette     # 0 banned colours in stage.html, dist/stage.css and the UI scripts
node scripts/ui-guard.mjs fonts       # brand font only on the wordmark; Inter + Cairo set
# with the brain running (CEREBRO_STUB=1 is fine):
node scripts/ui-guard.mjs render http://localhost:8914/
node scripts/ui-guard.mjs gesture http://localhost:8914/   # gate 7
```

`render` opens the stage at **390x844 (iPhone)**, **820x1180 (iPad portrait)** and **1440x900 (desktop)**. It opens these states in turn: home, Panels launcher, Insights, Menu, Hamza widget, Showreel. For every visible element it checks:

- the computed colours: no banned family;
- the brand font: not on any text outside the wordmark;
- each open sheet:
  - inside the screen, and not under the status bar (phone: top at 56px or lower);
  - its header and close button visible;
  - its content scrolls when it is cut;
  - the 20px glass on phone and iPad;
- the launcher: 48px pills, and no scrolling on the phone;
- that the old Brief bar and the Pop out button are gone;
- page errors.

It saves a screenshot of every state in `ui-guard-shots/`. **Open and look at the phone and iPad shots of the launcher, Insights, Menu and Hamza** before reporting. The script catches numbers; your eyes catch overlap, crowding and anything that looks wrong.

Then run the behaviour tests: `node test.mjs`, `node test-v123.mjs`, `node test-v124.mjs`, `node test-v125.mjs`.

## 4b. Gate 7: Camera mode and the hand gestures (S12 / S17)

Run `node scripts/ui-guard.mjs gesture` with the brain running. It runs at all three viewports. These rules must hold in the code:

- **Tap or drag.** A pinch selects an agent or presses a button only when it was short (350 ms or less) and the hand stayed put. Both the total path travelled during the pinch and the distance from the start must be under 28 px. This is `pinchIsTap(held, path, dist)` in `src/js/17-hands.js`. Orbiting the sphere and coming back to the start must never open an agent card.
- **Cursor.** The cursor follows the hand on every frame, pinching or not. `handSmooth` works from the last raw position, so a slow hand gives a steady cursor and a fast hand gives no lag. Never update the previous position only inside the pinch branch.
- **Hysteresis.** The pinch stays sticky (`A.g.pinch < .48` keeps an active pinch) so it doesn't flicker on and off.
- **Camera mode on.** `camCollapse()` closes the Panels launcher and the menu. On phone and iPad portrait it also closes the open sheets and the Hamza sheet, so the sphere is free. It's a one-time fold: the Menu button still opens, so Camera mode can be turned off.
- **Webcam picture.** It is never shown. `#hcam` and the tracker video (`#hamza-gesture-video`) stay in the page as 1px, opacity .001 nodes with `playsinline`, `muted` and `autoplay`. iPad Safari stops sending frames to a video that is not in the page.
- **Hand model.** It falls back to the CPU when the GPU path fails on an iPad.
- **Camera mode button.** "Camera mode: off" / "Camera mode: on" (`#handsb`) is always one line: `white-space: nowrap; flex-shrink: 0`.
- **Wix.** The iframe for nojara.com uses `allow="camera; microphone; autoplay; fullscreen; clipboard-write"` and goes in through Wix **Custom Code**. The Embed HTML box blocks the camera.

The gate fails if any of these breaks:
- a moved, long or orbit-and-return pinch selects;
- the cursor does not speed up with a fast hand;
- the Camera mode button wraps;
- the webcam picture is visible;
- the launcher or the menu stays open after `camCollapse()`.

## 5. Report

Report only after every gate passes. Include:

- what changed;
- the gate results (counts);
- where the screenshots are;
- anything you could not verify.

For example, the Mac VM has no browser: the render gate ran on identical files elsewhere. Say so.
