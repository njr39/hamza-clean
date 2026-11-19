HAMZA STAGE: FILE LAYOUT AND BUILD

stage.html        short page shell (markup only, no inline CSS or JS)
src/css/          stylesheet source
src/js/NN-*.js    the stage script in 21 numbered sections (scene, agents, card, camera, work drawer, Hamza, hands, render loop, brain, PRD intake). They join in number order into one closure, so a section is not standalone JavaScript.
src/js/boot.js    three.js CDN fallback
dist/             minified output. This is the only code the browser downloads.
build.mjs         joins and minifies src into dist

Edit src, then run:  npm install   (first time only)   then   npm run build
Restart is not needed for stage changes; refresh the page.

Security rules the brain enforces: every /api, /media, /deck route and the WebSocket need a valid session from the key or code; Hamza webhooks need X-Hamza-Key; src and server files are not served.
