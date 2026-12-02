# PP sources

Link check: 29 Nov 2026, curl (follows redirects, 20 s timeout), by Banna. 47 of 52 returned 200 and are listed as OK. Four returned 403 to scripts (bot-blocked: they open in a browser) and are listed as "bot-blocked". One failed twice (timeout, no response) and is dropped. Licence column is the licence of the platform or repo; individual projects on CodePen, Codrops demos, Shadertoy and Awwwards are per-author and are checked every time.

Registry versions, 29 Nov 2026 (registry.npmjs.org): three 0.187.0 (MIT, published 30 Oct 2026); @mediapipe/tasks-vision 1.2.3 (Apache-2.0, published 11 Nov 2026). Pitch Studio V3 loads three r128 and Tasks Vision 0.10.21. Recheck on the build day.

## Official: MediaPipe
| Use | Link | Status |
|---|---|---|
| Solutions overview | https://ai.google.dev/edge/mediapipe/solutions/guide | OK |
| Hand Landmarker (web) | https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js | OK |
| Gesture Recognizer (web) | https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer/web_js | OK |
| Face Landmarker (web) | https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js | OK |
| Pose Landmarker (web) | https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js | OK |
| Image Segmenter (web) | https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter/web_js | OK |
| Object Detector (web) | https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector/web_js | OK |
| MediaPipe Studio | https://mediapipe-studio.webapps.google.com/home | OK |
| Source repo (Apache-2.0) | https://github.com/google-ai-edge/mediapipe | OK |
| Licence file | https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE | OK |
| Releases (check dates) | https://github.com/google-ai-edge/mediapipe/releases | OK |
| Official samples | https://github.com/google-ai-edge/mediapipe-samples | OK |
| npm package | https://www.npmjs.com/package/@mediapipe/tasks-vision | bot-blocked; registry API confirms 1.2.3 |
| Developer hub | https://developers.google.com/mediapipe | OK |

## Official: Apple LiDAR, ARKit, RoomPlan
| Use | Link | Status |
|---|---|---|
| ARKit docs | https://developer.apple.com/documentation/arkit | OK |
| RoomPlan docs | https://developer.apple.com/documentation/roomplan | OK |
| RoomPlan overview | https://developer.apple.com/augmented-reality/roomplan/ | OK |
| Scene depth point cloud sample | https://developer.apple.com/documentation/arkit/displaying-a-point-cloud-using-scene-depth | OK |
| Environment texturing | https://developer.apple.com/documentation/arkit/arworldtrackingconfiguration/environmenttexturing | OK |
| ARKit in iOS | https://developer.apple.com/documentation/arkit/arkit_in_ios | OK |
| RealityKit | https://developer.apple.com/documentation/realitykit | OK |
| AR Quick Look (USDZ in Safari) | https://developer.apple.com/augmented-reality/quick-look/ | OK |
| WebKit blog | https://webkit.org/blog/ | OK |
Note: the arscenereconstruction page returned 404 in the spec's check and is not listed. Find scene-mesh reconstruction (ARMeshAnchor, sceneReconstruction) from the ARKit docs index.

## Official: Three.js, WebGL, WebGPU, WebXR, glTF
| Use | Link | Note |
|---|---|---|
| Three.js releases | https://github.com/mrdoob/three.js/releases | npm latest 0.187.0; Pitch Studio is r128 |
| Migration guide | https://github.com/mrdoob/three.js/wiki/Migration-Guide | read before any upgrade question |
| Examples | https://threejs.org/examples/ | MIT |
| Licence | https://github.com/mrdoob/three.js/blob/dev/LICENSE | MIT |
| Docs | https://threejs.org/docs/ | |
| WebXR in three | https://github.com/mrdoob/three.js/tree/dev/examples/jsm/webxr | hand models, controllers |
| postprocessing | https://github.com/pmndrs/postprocessing | needs three >= 0.168; not usable on r128 |
| drei | https://github.com/pmndrs/drei | R3F only, if a React lab is approved |
| WebGPU samples | https://webgpu.github.io/webgpu-samples/ | |
| WebGPU support table | https://caniuse.com/webgpu | check the Safari row each time |
| WebXR samples | https://immersive-web.github.io/webxr-samples/ | |
| WebXR API (MDN) | https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API | iOS Safari has no immersive AR; confirm on caniuse |
| glTF spec | https://github.com/KhronosGroup/glTF | |
| model-viewer | https://github.com/google/model-viewer | GLB/USDZ AR viewer |
All 200 on 29 Nov 2026.

## Community and inspiration (study; check each licence)
| Source | Link | Use and status |
|---|---|---|
| Codrops | https://tympanus.net/codrops/ | bot-blocked; demo repos at https://github.com/codrops (OK), usually MIT, check each |
| Awwwards, WebGL | https://www.awwwards.com/websites/webgl/ | reference only, closed source (OK) |
| Awwwards, Three.js | https://www.awwwards.com/websites/three-js/ | reference only (OK) |
| mesh3d.gallery | https://mesh3d.gallery/ | curated 3D web (OK) |
| Shadertoy | https://www.shadertoy.com/ | bot-blocked; licence per shader, default CC BY-NC-SA unless stated |
| CodePen | https://codepen.io/ | bot-blocked; licence per pen, verify |
| Active Theory | https://activetheory.net/ | closed source: study behaviour only (OK) |
| GitHub topic mediapipe | https://github.com/topics/mediapipe | sort by recently updated (OK) |
| GitHub topic threejs | https://github.com/topics/threejs | OK |
| GitHub trending, weekly | https://github.com/trending/javascript?since=weekly | OK |
Dropped: https://lusion.co/ (timed out twice at 25 s, no HTTP response; also tried www.lusion.co, no response). Retest later; Lusion stays a named study target in the guide.

## Licence tools
https://choosealicense.com/ (OK) · https://opensource.org/licenses (OK) · https://spdx.org/licenses/ (OK). Use SPDX ids in the Idea Bank licence column.

## Internal KB (read first on Day 1)
vendor/pitch-studio-v3.html · vendor/pitch-v3/ · contracts/_preamble.txt · contracts/guides/PP.txt · knowledge/library/INDEX.md (the spec says knowledge/_INDEX.md; that file does not exist) · knowledge/pp/{sources.md, idea-bank.csv, devices.md, hands-references.md}.
Drive files named in the spec (drive/creative-technology/pitch-studio-v3-ui-ux-audit.md, glowing-bare-hands-gesture-colors-fix.md, hamza-runtime-contract-review-and-build-plan.md, drive/chief/pitch-studio-v3-review.md) are not on this Mac: drive/ holds only creative-technology/screens/bare-glow. PP asks Driver for them.
