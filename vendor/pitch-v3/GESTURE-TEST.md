# V3 gesture engine: test procedure (Milestone 1)

Status: IMPLEMENTED and SYNTHETIC-TESTED. NOT REAL-CAMERA TESTED. NOT OWNER-APPROVED.

## Run it with your camera
```
cd /Users/apple/Downloads/ELCEREBRO && python3 -m http.server 8123
open "http://localhost:8123/vendor/pitch-studio-v3.html?gestures"
```
Press Live, allow the camera. The box at the bottom left lists every gesture event. Copy sends the log as JSON to the clipboard (`window.__hzGesture.dump()`). Press Panels (bHud) so a data panel is on screen. Cinema mode must be on (default). Run each case 5 times and note passes.

| Case | Do | Expect in the log |
|---|---|---|
| Point and hover | Index finger over a panel | `hover target=hud:...` then `hover_end` when you move off |
| Pinch select | Thumb to index over a panel | `grab grip=pinch target=panel:...` |
| Drag | Keep pinching, move | the panel follows, no retarget to another object |
| Release | Open the fingers | `release reason=released` |
| Throw | Flick and open | `throw kind=panel speed<=2600` |
| Tracking loss | Pinch, drag, drop the hand out of view | `release reason=tracking_lost`, and NO `throw` |
| Grasp | Close the whole hand on a node or panel | `grab grip=grasp` |
| Swipe sideways | Open palm, fast sideways | `swipe_h dir=1/-1`, the carousel moves |
| Swipe vertical | Open palm, fast up/down | `swipe_v` (logged only, `applied=false`: the data panels have nothing to scroll yet) |
| Push | Open palm aimed at a panel, push toward the screen so the hand shrinks | `push`, panel slides away and settles |
| Fist close | Fist held 0.8 s over a panel | `fist_close`, panel hides. Mode toggle or `__hzGesture.reopenAll()` brings it back |
| Thumbs | Thumbs up or down held 0.6 s | `review_request committed=false`, toast says nothing was approved |
| Two hands | Pinch one panel with both hands, spread, twist | `two_hand_start`, `two_hand scale=.. twist_deg=..`, `two_hand_end` |
| Lose one hand | During two-hand, drop one hand | `two_hand_end lost=true`, the panel returns to its start size |

## What the synthetic test does and does not show
Landmarks are injected through `__ironoj.feed`, with the classifier name supplied by the test. That proves the state machine, locking, release reasons, logging and the consequential-action blocks. It does NOT prove the real classifier, the real landmark noise, depth, or any gesture feel. Headless Chromium here renders about 7 fps, so the synthetic motions are stepped per frame. Files: `vendor/pitch-v3/tests/` (`gesture-synthetic-a.js`, `-b.js`, harness `load.mjs`; edit its ROOT path; needs Playwright).

## Not done in M1
- Vertical swipe does not scroll anything (nothing to scroll).
- Push works on data panels only, not nodes or the Core.
- Calibrated depth translation uses the existing hand-size ratio; not calibrated per user.
- Two-hand twist/scale on 3D objects (R2) comes with Milestone 3.
- Grasp of a "real 3D object" is the existing node and tower capture; the R2 object does not exist yet.
