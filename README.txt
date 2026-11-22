HAMZA v1.6 - brain and stage (built by Banna, for 39's Mac)

STATUS
Tested in a sandbox: the brain, receipts and stage page, in STUB mode (no real agent calls).
NOT tested: the live Claude call, on your Mac, in Safari, or inside a Wix embed.

FIRST RUN (stub mode, no Claude login needed)
1. Install Node.js 20 or newer from nodejs.org.
2. Open Terminal in this folder and run:  npm install
3. Run:  npm run stub
4. Open stage.html by double-clicking it. You should see nineteen agent cards, each saying contract loaded.
5. Pick El Generator, type a task, press Send. The card turns blue and shows a receipt.
6. In a second Terminal window run:  npm test   (171 checks should pass)

LIVE RUN (real agents) - v2.0, 22 Nov 2026: the agents run on GROK (xAI), not Claude
1. Create an API key at console.x.ai (API Keys). The API is billed there, separately from a SuperGrok app subscription.
2. In this folder run:  npm run grok-key   and paste the key. It is checked with xAI, then saved in .cerebro-grok-key (never uploaded).
3. Stop the stub with Ctrl+C, then run:  npm start   (or npm run online). The Terminal says:  Agents: Grok (grok-4.7).
4. Other model: start with  CEREBRO_GROK_MODEL=<model name> npm start
5. Cutover week only: CEREBRO_AI=claude npm start  runs the old Claude engine. That path is removed after the switch is confirmed.
6. Hamza's VOICE is set inside ElevenLabs, not here: check which model its agent uses in the ElevenLabs dashboard.
7. Tests never delete the real receipts folder any more: they move it aside and put it back (test-safe.mjs).
   Do not run tests while the live brain is running.  New tests:  npm run test:grok   and   node test-grok-brain.mjs

RULES BUILT IN
Only Tarek approves. Every handoff writes a receipt in the receipts folder.
Receipts are marked "awaiting Tarek". Nothing is sent, spent or published.

FILES
roster.json  the agents and their contracts (edit here to add agents)
brain.mjs    runs agents, writes receipts, streams events on port 8787
stage.html   the agent village page
test.mjs     40 automated checks

NEW IN v0.4: CHAINS
On the stage, use the Run chain row: pick the first agent, then the second, type the task, press Run chain.
The first agent's output goes to the second automatically. Each step writes a receipt naming who it came from
and who it goes to. When the chain ends it stops on HOLD: nothing goes further until Tarek approves.
Chains take 2 to 6 agents (the stage form does two; longer chains can be sent from code).
Status: tested in stub mode and in a headless browser. The live chain on your Mac is not yet tested.

TO UPDATE FROM v0.3
Replace brain.mjs, stage.html, test.mjs and README.txt in your Hamza folder. Keep your roster.json.
Stop the brain with Control and C, run npm start, refresh the stage.

NEW IN v0.5: APPROVE AND SEND BACK
When a chain stops on hold, the banner shows a note box, an Approve button and a Send back button.
Approve writes an APPROVAL file in the receipts folder naming Tarek and the approved receipt.
Send back needs a note. It reruns the whole chain from the first agent with your note added,
and writes a SENTBACK file. A chain can be sent back three times, then approve or start a new chain.
Status: tested in stub mode and a headless browser. Not yet tested live on your Mac.

TO UPDATE FROM v0.4
Replace brain.mjs, stage.html, test.mjs and README.txt. Keep roster.json and package.json.
Stop the brain with Control and C, run npm start, refresh the stage.

NEW IN v0.7: CONTRACTS, KARSA BRIEF, ROLL CALL, 19 AGENTS
1. The contracts folder holds one text file per agent. In live mode each agent gets its full contract as its instructions.
   Edit a file, save, and the next task uses it. No restart needed. If a file is missing, the agent falls back to the short
   contract in roster.json and its card says no contract file.
2. Two new agents: Hesab (digital CFO) and Billion (investment banker). 19 agents in total.
3. Give brief to Karsa: type a brief at the top and press the button. Karsa plans the work (1 to 5 agents, each with an
   assignment), the agents run in order, Grandy audits last, and the chain stops on HOLD for your Approve or Send back.
4. Roll call: asks all 19 agents at once (six at a time) to say their role and what they need from you. Do no work.
   Use it to watch the whole team light up. Live mode makes 19 real calls, so use it sparingly.
Status: all 59 checks pass in stub mode, and the stage script passes a syntax check. NOT tested: live Karsa planning on your Mac,
the real roll call under your Max login, the stage in a browser with 19 cards. Driver is still blocked (no Drive sign-in).

TO UPDATE FROM v0.5
Replace brain.mjs, stage.html, test.mjs, roster.json, package.json and README.txt, and add the contracts folder.
Keep your node_modules and receipts. Stop the brain with Control and C, run npm start, refresh the stage.

NEW IN v0.8: BANNA AND WASLA CAN WRITE FILES (FENCED)
Banna and Wasla now have file tools in live mode: Read, Write, Edit, Glob, Grep. Nobody else does.
The fence (checked in code, 14 tests):
- Only inside the workspace folder. Anything outside is refused.
- Write only html, css, js, mjs, json, txt, md, svg. Scripts and apps are refused.
- No terminal, no running code, no internet, no deploy.
Their cards say "can write files". The card shows each file written, or Denied with the reason.
Agents cannot run what they write. To test it, open workspace/dr-wonder/index.html yourself, or ask Claude Code to run and test it.
A starter brief is in workspace/dr-wonder/BRIEF.txt (12 screens, locked rules, known gaps).
Status: fence tested in sandbox. NOT tested: a live agent actually writing files on your Mac. Live tool runs use much more of your Max allowance than text-only tasks.

TO UPDATE FROM v0.7
Replace brain.mjs, stage.html, test.mjs, roster.json, README.txt, add tools.mjs, replace the contracts folder, add the workspace folder.
Stop the brain with Control and C, run npm start, refresh the stage.

NEW IN v0.9: SPATIAL STAGE, SPACE SOUND, DELIVERABLES FOLDER
1. Full-screen node map. Karsa sits at the centre, the other 18 agents in two rings, each a module with its name, code and role.
   Wires run from Karsa to every agent. While a chain runs, the active wire glows and flows; finished wires turn blue.
   Click a node to read its full output. Double-click the panel to close it. Full screen button at the top.
2. Space sound, made in the browser (no sound files). Each agent has its own pitch. A soft hum while it works, a three-note
   chime when it finishes, a low tone when it is blocked, a rising sweep when a chain stops on hold for you.
   Sound is off until you press Sound: on (browsers block sound before a click).
3. Deliverables folder. Every chain or brief gets its own folder in deliverables, named by date and title.
   Each step is saved as a text file (01-Bilal.txt, 02-Fakir.txt ...) plus INDEX.txt with the brief, the steps,
   any workspace files the agents wrote, and the status: running, on hold, APPROVED, or SENT BACK with your note.
   Roll call is not saved there.
Status: 89 checks pass in the sandbox, including the deliverables folder and the stage code checks.
NOT tested: the look in a real browser, the sound on your speakers, the layout on your screen size.

TO UPDATE FROM v0.8
Replace brain.mjs, stage.html, test.mjs, README.txt, add deliverables.mjs. Keep everything else.
Stop the brain with Control and C, run npm start, refresh the stage.

NEW IN v1.0: THE SPHERE (WebGL, three.js r128)
stage.html is now a 3D world. Karsa is the glowing core. The other 18 agents float on a sphere around him,
each a module with its name, code and a ring, joined to the core by a curved wire.
- Drag to orbit, scroll or pinch to zoom, click an agent (or the core) to open its output.
- When an agent starts, a light packet flies out along its wire and the camera glides to face it.
  When it finishes, a packet flies back to the core. Working agents spin and glow amber, done is blue, blocked is red.
- Hovering an agent makes it lean out and swell, with a soft click if sound is on.
- Spatial sound: each agent's hum and chime come from where it sits in the 3D space. Best with headphones.
- three.js is included in the vendor folder, so it works offline. If that file is missing it loads r128 from the web.
- No WebGL: the page shows a simple card view and everything still works. Reduced motion turns off spin and packets.
The old flat map is kept as stage-2d.html.
Status: 101 checks pass. Rendered in headless Chromium (software WebGL) at 1440x900 and 390x844 with the stub brain:
19 agents drawn, a brief ran, wires and packets lit, hold banner shown, click opened the panel, no console errors.
No-WebGL plus reduced motion also rendered and ran a brief.
NOT tested: Safari, a real GPU frame rate on your Mac, the sound on real speakers, touch on a real phone.

TO UPDATE FROM v0.9
Replace stage.html, test.mjs, README.txt. Add stage-2d.html and the vendor folder. Keep everything else.
Refresh the stage. The brain does not need a restart for this update.

NEW IN v1.1: DRIVER READS YOUR GOOGLE DRIVE (through Google Drive for desktop, read-only)
No Google Cloud, no tokens, no API key. It works with your Max login.
SET UP ONCE
1. Download Google Drive for desktop from google.com/drive/download and install it.
2. Sign in with the Google account that holds the HAMZA and Nojara folders.
3. Stop the brain (Control and C) and run npm start again. Driver finds the Drive folder by itself.
   (It looks in your Library/CloudStorage folder. If yours is somewhere else, start the brain with
   CEREBRO_DRIVE_DIR set to that folder.)
HOW TO USE IT
On the stage, open More, pick Driver, and send one of these:
  FIND: wonder                       finds files and folders with that word in the name (My Drive and Shared drives)
  READ: <id from a FIND result>      reads a text file, a .docx, or lists a folder
  LIST: My Drive/HAMZA               shows what is inside a folder
  READ: <zip id>                     lists every file inside a zip
  READ: <zip id>!START_HERE.md       reads one file inside a zip
WHAT IT CANNOT DO
- Change anything. No write, rename, move, share or delete code exists in drive-local.mjs (a test checks this).
- Leave the Drive folder. Links or paths that point outside it are refused.
- Read Google Docs, Sheets or Slides text: Drive for desktop only keeps a shortcut. Driver says so and gives the link.
  Save a copy as docx, pdf or txt if an agent needs the text.
- Read PDF text yet: PDFs return name, size and date only.
- Files must be synced. In stream mode, opening a file may make the Mac download it first, so the first read can be slow.
Status: 24 new Driver checks pass on a fake Drive folder built like Drive for desktop (nested folders, Shared drives,
a zip shaped like the Dr. Wonder Build Pack, a .docx, a Google Doc shortcut, a link pointing outside).
NOT tested: your real Drive for desktop folder on your Mac.

TO UPDATE FROM v1.0
Replace brain.mjs, drive.mjs, README.txt and the contracts folder. Add drive-local.mjs and test-drive-local.mjs.
Install Google Drive for desktop, then stop the brain and run npm start.

NEW IN v1.2: ORBIT, CINEMATIC TOUR, AGENT CARDS WITH LIVE CHARTS, AUTO-HIDE
1. The agents now orbit the core all the time.
2. Tour: after 12 seconds with no input, no agent working and nothing waiting for your approval, the camera flies
   from agent to agent, starting with Karsa, about 7 seconds each. Press T or the Tour button to start it yourself.
   Any click, drag, scroll or key stops it. Esc closes the card.
3. Agent card: name, role, the two-line summary from the agent's contract, four items from the contract,
   then live numbers: tasks, done, average time, blocked, a 14-day bar chart, an approval ring
   (approved against sent back), last active, and the latest output.
   Numbers are counted only from the receipts folder on your Mac. An agent with no runs shows zeros. Roll calls are not counted.
   In stub mode the card says STUB TEST DATA.
4. When an agent starts work, the camera flies to it and its card opens.
5. Panels hide after 5 seconds without mouse movement and come back when you move the mouse.
   The hold banner stays visible while something is waiting for your approval. B jumps to the brief box.
6. The brain now records how long each task took, and writes a BLOCKED file when an agent is blocked,
   so the cards can count both. Older receipts have no time, so average time starts counting from now.
Status: 118 checks pass. Rendered in headless Chromium at 1440x900 and 390x844: tour started on its own after idle,
panels hid, cards showed real counts from a stub brief, Esc stopped the tour, no console errors.
NOT tested: the real feel of the camera at 60 fps on your Mac, Safari.

TO UPDATE FROM v1.1
Replace brain.mjs, stage.html, roster.json, test.mjs, README.txt. Add stats.mjs.
Stop the brain with Control and C, run npm start, refresh the stage.

NEW IN v1.3: REAL MATERIALS, GLOWING CONNECTORS, HOLOGRAMS, YOUR WORK ON THE STAGE
LOOK
- Physical materials: the agents are polished metal with a clear coat, lit by a studio light environment.
- Karsa's core is a living plasma inside a glass sphere, with two spinning rings.
- Bloom: glowing parts bleed light like a real lens. Add ?lite=1 to the page address to turn it off on a slow computer.
CONNECTORS (shader tubes, pulsing by status)
- Idle: slow blue breathing.  Working: fast amber pulses running out to the agent.
- Done: steady blue.  Blocked: red blinking.  Each agent's ring pulses the same way.
HOLOGRAMS (each agent projects the kind of work it makes)
- Bilal, DAWWAR: bar charts.  Hesab, Billion: rising line charts.  Banna, Wasla: code on a screen.
- Katib, Zebda, Account Manager: pages of text.  El Generator, Musa: film frames sliding past.
- Rasma: a layout grid.  Haraka, Samna: waveforms.  Grandy: a checklist ticking.  Driver, Mansy: stacked files.
- Fakir: an idea crystal.  They brighten and speed up while the agent works.
- When you open an agent, its real latest output floats above it as holographic text.
YOUR WORK
- Portfolio: images and videos from one folder float as screens in a ring under the sphere. Click one to open it full size.
  By default the folder is the portfolio folder. To use a Google Drive folder, write its path on the first line of portfolio.txt,
  for example ~/Library/CloudStorage/GoogleDrive-YOUR-EMAIL/My Drive/Portfolio, then restart the brain.
  The brain only reads that folder: it refuses anything outside it, links that lead outside it, and non-media files.
- Work dock (W key or the Work button) with three tabs:
  Projects: every brief Hamza ran with its status and steps, plus anything you list in projects.txt (Name | Status | Note).
  Portfolio: thumbnails of your media.  Insights: tasks this week, approval rate, waiting, projects, media, blocked,
  a 14-day team chart and the busiest agents. All counted from your files, nothing estimated.
Status: 134 checks pass. Rendered in headless Chromium (software WebGL) with sample images: bloom, materials, connectors,
holograms, portfolio screens, dock tabs, lightbox and output hologram all drew, no console errors.
NOT tested: frame rate on your Mac's GPU, Safari, real videos (the test browser has no video codecs), your real portfolio folder.

TO UPDATE FROM v1.2
Replace brain.mjs, stage.html, test.mjs, README.txt and the vendor folder. Add media.mjs, portfolio.txt, projects.txt
and the portfolio folder. Stop the brain with Control and C, run npm start, refresh the stage.

NEW IN v1.4: HANDS, GLOVES, MOVING PANELS, CINEMATIC LENS
HOW YOU OPEN THE STAGE NOW
Start the brain as usual (npm start), then open  http://localhost:8787  in Chrome or Safari.
The browser only allows the camera on a proper address, so double-clicking stage.html still works but without hands.
The brain serves only the stage, hands.js and the vendor folder. It never serves your code, contracts, receipts or roster.

HANDS (press H or the Hands button)
The camera turns on and MediaPipe tracks your hands on this Mac. The video never leaves your computer.
The first time, the hand model (about 8 MB) downloads once from Google's MediaPipe site.
To work fully offline, put hand_landmarker.task in vendor/mediapipe and Hamza uses that instead.
Holographic gloves are drawn over your hands, with glowing fingertips and a trail on the index finger.
  Pinch quickly (tap)            click whatever is under your fingers: an agent, a screen, a button or a tab
  Pinch and hold, then move      on a panel: move the panel.  On empty space: rotate the sphere
  Two hands pinching             pull apart to zoom in, push together to zoom out
  Open hand, swipe sideways      next or previous agent
  Fist, hold about 1 second      close the card or the media viewer
  Thumbs up, hold 1.6 seconds    approve the chain waiting on hold (a ring fills around the cursor)
  Thumbs down, hold 1.2 seconds  start a send-back: the note box opens for you to type
Approval by gesture only counts while something is actually waiting, and it needs the full hold, so a passing
thumbs up cannot approve anything.

MOVING PANELS
Drag any panel by its background with the mouse, or pinch-hold it with your hand. Positions are remembered.
Press R to put every panel back. Panels drift slightly with your mouse or hand for depth.

CINEMATIC LOOK
- Gradients run cyan to blue to amber across the title, buttons, panel edges and the connectors.
- A slow nebula sky in navy, teal and amber haze. An anamorphic lens streak across the core.
- Depth of field pulls focus to the agent in view. A lens pass adds slight colour fringing at the edges,
  film grain, a vignette and a teal-shadow, warm-highlight grade.
- Focal length changes with the shot: wide when you are exploring, normal on an agent, long lens on the tour.
- On the tour, letterbox bars slide in and a lens readout shows focal length, focus distance and the agent.
- Add ?lite=1 to the address (http://localhost:8787/?lite=1) to turn off depth of field, bloom and the lens pass.

Status: 150 checks pass. In a headless browser: the stage loads over http, bloom, depth of field, lens, nebula,
gloves, letterbox and HUD all rendered; ten gesture tests pass with simulated hands at 60 frames a second
(tap opens an agent, fist closes, pinch moves a panel and saves it, pinch rotates without clicking, swipe changes agent,
thumbs up does nothing when nothing waits, a 1 s thumbs up does not approve, a 1.6 s one does, two-hand pinch zooms).
NOT tested: a real camera and real hands (the test machine has no camera), Safari, your Mac's frame rate.
Real hands are less tidy than test hands, so tell me which gestures misfire and I will tune them.

TO UPDATE FROM v1.3
Replace brain.mjs, stage.html, test.mjs, README.txt and the vendor folder. Add hands.js.
Stop the brain with Control and C, run npm start, then open http://localhost:8787

NEW IN v1.5: IPAD ACCESS WITH A CODE, BIGGER LOOPING ANALYTICS PANELS, NOJARA LOGO
SAFER BY DEFAULT
Until now the brain could be reached by any device on your Wi-Fi, with no code. From v1.5:
- npm start     only this Mac can connect.
- npm run share  devices on the same Wi-Fi can connect, but only with the access code.
A web page from another site can no longer read the brain or open its live connection through your browser.

USING IT FROM THE IPAD
1. On the Mac, in Terminal, in the Hamza folder:  npm run share
2. Terminal prints something like:
      On the iPad open:  http://192.168.1.23:8787
      Access code:  483920
3. On the iPad, same Wi-Fi, open that address in Safari and type the code. A new code is made every time you start sharing.
4. Use it by touch: drag to orbit, pinch to zoom, tap an agent or a screen, drag panels to move them.
   To make it full screen: Share button, Add to Home Screen, then open it from the home screen.
WHAT TO KNOW
- The Mac must stay on with the Terminal window open. While sharing, the brain keeps the Mac from sleeping
  (the screen can still dim). Closing the lid usually puts a MacBook to sleep, so keep it open or plugged into a display.
- Five wrong codes lock that device out for one minute. The code session lasts 12 hours.
- Hand tracking does not work on the iPad over Wi-Fi: Safari only allows the camera on a secure (https) address.
  Hands stay a Mac feature at http://localhost:8787. On the iPad you use touch.
- The Mac's address can change when it reconnects to Wi-Fi. Terminal always prints the current one.
- Away from your Wi-Fi it will not connect. Reaching it from outside needs a private network tool set up on both devices.
- The connection on your Wi-Fi is not encrypted. Use it on networks you trust, not public Wi-Fi.

AGENT PANELS: BIGGER, ALWAYS MOVING
The agent panel is wider with larger numbers, and every chart redraws itself on a 7-second loop:
- A large 14-day activity chart: columns rise, the line draws itself, dots pop, a scan bar sweeps across.
- An approval gauge that fills, inside a slowly turning tick ring.
- Outcome bars for Done, Approved, Sent back and Blocked that fill in turn.
On the tour the panel trims to the charts so it fits between the letterbox bars.
All numbers are still counted from the receipts on your Mac. Reduced motion turns the loops off.

LOGO
The NOJARA white logo (the file from your Drive, transparent background, unchanged) sits top-left and on the code screen.

Status: 171 checks pass, including sharing off by default, the code, lockout, cookie and other-site refusals,
tested over this computer's own network address. Rendered in a headless browser at iPad size through the network address:
code screen, wrong code refused, right code connected 19 agents, a tap opened a panel, charts looping.
NOT tested: a real iPad, Safari, your Wi-Fi router (some guest networks block devices from seeing each other).

TO UPDATE FROM v1.4
Replace brain.mjs, media.mjs, stage.html, package.json, test.mjs, README.txt. Add the assets folder.
Stop the brain with Control and C, then run npm start (Mac only) or npm run share (Mac and iPad).

NEW IN v1.5.1: ONLINE, ON NOJARA.COM, WITHOUT CHANGING THE WEBSITE OR THE DOMAIN
HOW IT WORKS
- The brain still runs on this Mac. nojara.com, Wix and your email are not changed.
- npm run online opens a second door, only on this Mac (127.0.0.1:8788), for an HTTPS tunnel.
- Tailscale Funnel gives the Mac a fixed https address (https://<mac-name>.<tailnet>.ts.net) that forwards to that door.
- A page on nojara.com shows that address inside an embed. Visitors and you see a key screen first.
- Everything through the online door needs your Hamza key. Nothing there is ever treated as being on the Mac.
  Port 8787 stays your Mac's own door and works exactly as before.
THE HAMZA KEY
- Made the first time you run npm run online, printed in Terminal, saved in the file .cerebro-key in this folder.
  The brain never serves that file. It looks like ABCDE-FGHJK-MNPQR-STVWX (about 100 bits; it cannot be guessed).
- Typed in any case, with or without dashes. A login lasts 12 hours in that browser tab.
- You can also open https://<your address>/#key=YOUR-KEY to log in without typing. The key never reaches the server
  in the address and is wiped from the address bar right away. Do not share that link.
- New key: stop the brain, run npm run new-key, then npm run online again. Old logins stop working on restart.
PROTECTION
- 5 wrong keys lock that visitor for 1 minute. 20 wrong keys in 10 minutes pause ALL online logins for 15 minutes
  (people already logged in, and the Mac itself, keep working). Every wrong key and every login is printed in Terminal.
- Other websites cannot use your login (origin check), and only nojara.com and Wix may embed the page.
SET UP ONCE
1. Install Tailscale on the Mac from tailscale.com/download and sign in.
2. In Terminal:  tailscale funnel --bg 8788
   The first time, it gives you a link to switch on Funnel and HTTPS for your account: open it, approve, run it again.
   It prints your address, like https://apples-macbook-pro.tail1234.ts.net
   (If the tailscale command is not found, use: /Applications/Tailscale.app/Contents/MacOS/Tailscale funnel --bg 8788)
3. In the Hamza folder:  npm run online   and note the key.
4. Open the https address on any device, anywhere, type the key.
5. On Wix: add a page (for example nojara.com/cerebro), add Embed Code > Embed HTML, paste the snippet from
   wix-embed.html with your address, stretch it to full width. Hide the page from the menu if you want it private.
WHAT TO KNOW
- The Mac must be on, awake, online, with Terminal running npm run online. If the Mac sleeps, the page shows the key screen
  with "Cannot reach the Mac".
- Funnel makes the address public on the internet. The key is what protects it.
- Hands work on the https address in its own tab (Mac or iPad, after Safari asks for the camera). Inside the Wix frame they
  do not: press Open in own tab.
- To stop being online: Control and C in the brain window, and  tailscale funnel --bg 8788 off
Status: 28 online-door tests pass (test-online.mjs), plus 171 + 15 + 1 + 24 existing. Browser-tested: key screen, wrong key,
reload, key in link, embedded in another site's page, blocked embedding from a site not on the list.
NOT tested: the real Tailscale Funnel, Wix's own embed frame, Safari on iPad.


NEW IN v1.6: PHONE FIRST, CLIENT DECKS, EMAIL
What changed
- NOJARA logo is centred at the top with HAMZA under it, on every screen. Quiet mode and the tour never hide it.
- Phone: opens on a wide shot with the whole sphere in view. Panels are slimmer, and agent names scale with distance so they stay readable.
- Hands is now "Camera mode". It works inside the nojara.com page once the Wix embed has the new line (see wix-embed.html).
- GIFs in the portfolio now play on the 3D screens, looping like the videos.
- Every finished chain becomes a client-facing deck: 9:16 pages (NJR_SYS_26 vertical), Nojara palette,
  ALL CAPS headlines, charts, flows and before/after instead of paragraphs. NOJARA on the left of the header, HAMZA on the right.
  For a client, investor or person, their name leads the header and NOJARA + HAMZA move to the footer.
  The deck never invents numbers: with no figures in the work, it uses flows and comparisons.
  Files: deliverables/<project>/HAMZA-<title>.pdf and .html. The PDF is made with Google Chrome on the Mac.
- Email: write "send it to my email" or any address in the brief. The hold screen shows EMAIL TO, filled in for you.
  Nothing is sent until you press Approve. Leave the field empty to send nothing.
  Subject: "HAMZA · <title>", short clean body, PDF attached, signed "Sent by Hamza · NOJARA". Each send is logged in receipts/EMAIL-*.json.

Set up email once
1. Google app password: https://myaccount.google.com/apppasswords (2-Step Verification must be on). Copy the 16 letters.
2. In Terminal, in the ELCEREBRO folder: npm run mail-setup. Answer the questions and paste the app password.
   It sends a test email to your inbox, and saves .cerebro-mail, readable only by you.
3. Restart Hamza: Ctrl+C, then npm run online.

Wix, once
Replace the code in the Embed HTML box with wix-embed.html (it adds camera to "allow"). Update, then Publish.
Every other change shows up on nojara.com on its own when you refresh, because Wix shows your Mac's live address.

Tested here: 171 + 29 + 36 checks pass (npm test, node test-online.mjs, node test-v16.mjs), phone and desktop screenshots, PDF render, email with a test transport.
Not tested yet: the real deck writer (needs your Claude login on the Mac), a real send from me@nojara.com, Camera mode inside Wix on an iPhone.

v1.24 (16 Nov 2026)
- Hamza remembers where you stopped: every call and WhatsApp chat is summarised by ElevenLabs (decisions, open items, next step); briefing reads the last ones even if you hung up without "round it up".
- WhatsApp: message Hamza's WhatsApp number to give tasks; the work runs on the stage. Only your number is served.
  First time: press "Allow, it's me" on the WhatsApp card that appears in the Hamza widget, or run: npm run whatsapp-owner
- Google Calendar: run npm run gcal-setup once. Hamza's dates go into a "Hamza" calendar in your Google account; your own events show in the brief and the calendar panel.
