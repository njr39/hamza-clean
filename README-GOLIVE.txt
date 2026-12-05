HAMZA GO-LIVE RUNBOOK (1–10)
Target: hamza.nojara.com  ·  Mac live tree = git main
Code: origin/build/4dec-final-pipeline (UNMADE v2 / Dec 4)

HOW LIVE WORKS
hamza.nojara.com is a Wix page. It iframes the Mac through Tailscale Funnel.
The brain must be running on the Mac: npm run online → 127.0.0.1:8788
Funnel: tailscale funnel --bg 8788 → https://apples-macbook-pro.tail930d9f.ts.net/
Wix embed: wix-embed.html (Custom Code, camera allow list). Refresh shows new builds.

────────────────────────────────────────
CLOUD / GIT (this agent does 1–5)
────────────────────────────────────────
1. Freeze truth: confirm main is the Mac live tip; fetch origin/build/4dec-final-pipeline.
2. Ship branch: create cursor/4dec-golive-1cb6 from main; fast-forward merge the Dec 4 pipeline.
3. Build: npm install && npm run build  → writes dist/ (build-id in dist/build-id.js).
4. Gate tests on the ship commit (expected on a full Mac; Cloud may lack ortools):
     node test-unmade-v2.mjs
     node test-unmade-generation.mjs
     node test-stage-slot.mjs
     node test-access.mjs
     node test-higgsfield.mjs
     node test-unmade.mjs
     node test-mizan-access.mjs   (needs OR-Tools on the Mac)
5. Push the ship branch and open (or merge) the PR into main. main is the Mac live tree.

────────────────────────────────────────
MAC CUTOVER (39 / Banna on the Mac — steps 6–10)
────────────────────────────────────────
6. On the Mac, in the live Hamza folder:
     git fetch origin && git checkout main && git pull origin main
   Confirm tip matches the merged Dec 4 commit (1e973e4 or later).
7. Rebuild and restart the online door:
     npm install
     npm run build
     Ctrl+C the old brain if it is running
     npm run online
   Note the Hamza key if it prints a new one.
8. Keep Funnel up (once per boot if needed):
     tailscale funnel --bg 8788
   Open https://apples-macbook-pro.tail930d9f.ts.net/dist/build-id.js
   and confirm it matches the local dist/build-id.js (after this ship: 99054d60dfa0).
9. Smoke hamza.nojara.com: key screen, stage load, UNMADE 12 stations
   (01 Deal … 10 The Shoot … 12 Premiere), no Spend Gate / G3 in the pipeline UI.
   Camera: Wix Custom Code must keep allow="camera; microphone; autoplay; fullscreen; clipboard-write".
10. Record the go-live: tip SHA, build-id, funnel URL, and that Wix was unchanged
    (embed already points at the Mac). Rollback: git checkout <previous SHA> on the Mac,
    npm run build, restart npm run online; Funnel and Wix stay as they are.

DO NOT
- Force-push main.
- Change the Wix domain or replace the funnel URL unless the Tailscale host changed.
- Claim live until step 8 build-id matches and step 9 smoke passes.
