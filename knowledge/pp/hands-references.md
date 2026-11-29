# PP: hand and glove references

Checked 29 Nov 2026 by Banna. Only items found on this Mac are listed.

## Not found
- drive/creative-technology/hands-references-verified-links.md: not on disk (drive/creative-technology holds only screens/bare-glow/*.png).
- drive/creative-technology/glove-mesh-references-21-points.md: not on disk.
PP asks Driver for them; nothing is invented in their place.

## On disk
| Item | Path | What it holds |
|---|---|---|
| Pitch Studio V3 hand tracker | vendor/pitch-studio-v3.html (about line 5373 on) | classify(landmarks) from 21 points; MediaPipe Tasks Vision 0.10.21 loaded from vendor/mediapipe, CDN fallback; model hand_landmarker float16 |
| MediaPipe copy | vendor/mediapipe/README.txt | Tasks Vision 0.10.21, Apache-2.0; hand model downloaded once from storage.googleapis.com/mediapipe-models |
| Glove rig | vendor/crb-gloves.js, glove3d.js, glove-lab.html | the approved glove system (preserve it) |
| Gesture notes | vendor/pitch-v3/GESTURE-TEST.md, hand-gesture.js, gesture-sm.js, hand-fx.js | existing gesture mapping and tests |
| Bare-glow fix frames | drive/creative-technology/screens/bare-glow/ | before and after frames |
| 21-landmark rig idea | knowledge/HAMZA_CAN_BUILD.md section 07B | palmScale pinch thresholds (0.28 engage, 0.38 release), smoothing, eight gestures. An idea library, not a lock |

## Official
https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js
https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer/web_js
