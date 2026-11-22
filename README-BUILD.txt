HAMZA STAGE: FILE LAYOUT AND BUILD

stage.html        short page shell (markup only, no inline CSS or JS)
src/css/          stylesheet source
src/js/NN-*.js    the stage script in 21 numbered sections (scene, agents, card, camera, work drawer, Hamza, hands, render loop, brain, PRD intake). They join in number order into one closure, so a section is not standalone JavaScript.
src/js/boot.js    three.js CDN fallback
dist/             minified output. This is the only code the browser downloads.
build.mjs         joins and minifies src into dist

Edit src, then run:  npm install   (first time only)   then   npm run build
Restart is not needed for stage changes; refresh the page.

Stage interaction: tap the Hamza circle to start or end an audio call; B opens
the text widget. Call speech is relayed to the brain for session history, not
drawn in the widget while the call is active. Agent panels and reference boards
open on request, and are dismissed when entering another world or starting a call.
On the canvas, drag to orbit and use two fingers to zoom.

UNMADE image references: run `node scripts/sync-unmade-images.mjs` to scan
knowledge/library/UNMADE_IMAGE_LIB and copy supported images into the ignored
vendor/env/unmade-images directory. An optional first argument selects a different
local source directory. The generated vendor/env/unmade-images.manifest.json is
tracked; the image files are not. Run the sync on each installation before using
the reference library. The files are served under /vendor/ and can be accessed
by clients that can reach the stage server; only sync material authorized for that
exposure. Images are unreviewed candidates, not approved creative assignments.
The Cast and locations node in Elgenerator and U22 Cast in UNMADE expose them
on demand, without replacing checkpoint outputs. Missing files are labelled.
The 17 intake questions shown at UNMADE's input node are draft atlas wording,
not an answer form; Arabic is a proposed translation pending review.
The separate 39 OS workflow described in knowledge/library/general/
39_OS_Technical_Review_v1.pdf is not implemented by the Elgenerator sphere.

Security rules the brain enforces: every /api, /media, /deck route and the WebSocket need a valid session from the key or code; Hamza webhooks need X-Hamza-Key; src and server files are not served.
