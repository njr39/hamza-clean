GLOBAL UI AND SCENE CONTRACT v1 (HAMZA / CEREBRO)
Approved by 39 on 25 Nov 2026, private preview only. This file replaces the raw "Global UI/UX Standards" brief and UI_AND_SCENE_SPEC.md wherever they disagree.
Bound to: Karsa (routes), Wasla (owns UI), Banna (builds), Bilal (researches), Mizan (solves layout), Grandy (audits). 39 approves.
HAMZA's HQ voice guidance is kept separate and is not part of this file.

THE SEVEN RULINGS

1. Palette and contrast
- Use only the locked tokens:
  - surface #142632 at 0.88
  - line rgba(180,221,255,0.22)
  - text #eef4f7, dim text #9fb3c2
  - cyan #5ee1ff, ice #b4ddff, cobalt #3a6fb0, amber #ffb454, red #ff7d86
- Chat bubbles: the user's bubble is cobalt at about 0.32, the agent's bubble is the surface.
- Agent status:
  - Ready: ice, with the word "Ready"
  - Working: amber, with "Working"
  - Speaking: cyan, with a waveform icon
  - Blocked: red, with "Blocked"
- Colour is never the only cue. Every state also has a word or an icon.
- Banned: royal blue, bright green, gold, brown, purple. The palette gate enforces this.
- Contrast is measured on the rendered screen, not assumed from the CSS. Text over images or 3D must pass WCAG AA (4.5:1, or 3:1 for large text). Use a dark scrim where needed.

2. Dock and HAMZA
- Tapping HAMZA opens the text chat. The microphone stays off.
- Voice starts only when the person presses Call.
- The dock holds:
  - Call, which turns into a live call pill with a timer, Mute and End
  - the command input, where "@" lists the agents with avatar, role and status
  - the Workspace pill
- The dock and the UI guardian rule change together.

3. Spacing on Core
- Use tiered rings and screen-space label collision handling. Labels that would overlap are offset or faded by priority.
- Keep every node ID, tether and camera target unchanged.
- No blanket 1.6x multiplier.
- A single world may be retuned only after its framing has been checked at 390x844, 820x1180 and 1440x900. Mizan calculates the layout; Banna applies it.

4. Postprocessing on the interactive stage
- Selective bloom of 0.30 or less, threshold 0.88 or more.
- No full-screen depth of field.
- Grain and vignette stay subtle.
- Custom shaders and an eased camera rig are still required in every world.

5. Roles (real roster)
- Karsa routes. Wasla owns UI. Banna builds. Bilal researches. Mizan solves layout. Grandy audits. 39 approves.
- No agent approves for 39.

6. Libraries
- Stay on three.js r128, vanilla JS. Never load a second three.js runtime.
- Reference projects stay as links (vendor/env/_templates/UI_REFERENCES.md).
- A dependency is added only after all four checks pass:
  - its licence is checked
  - its version is checked
  - it is tested on r128
  - it is checked for clashing globals, by comparing window before and after it loads
- It then gets a line in vendor/LIBRARIES.txt.
- No bulk cloning.
- Lesson of 25 Nov: GSAP 3 overwrote the stage's global "Elastic" and froze dragging.

7. Fonts
- Vonca for English, GE for Arabic, JetBrains Mono for numbers. The brand font is used only on the wordmark.
- Sizes: titles 16px, metadata 13px, chat 14 to 15px.

SCREEN SPECIFICATIONS
(Kept from the brief, adjusted to the rulings. Built only after the two rehearsals pass.)

S0 Loader
- A glass card on the locked surface, over a dark radial gradient. Never a pure black frame.
- It shows the emblem, "Initializing <world>..." and a 2px progress bar.
- It fades out over 0.45s after the first frame and the labels have mounted.

S1 Top bar
- Emblem and a breadcrumb pill (Sphere Core > The Studio > Step 03).
- A segmented control: Spatial | Flat | Overview.
- A status pill (Live, with the frame rate) that opens telemetry.
- EN, audio and camera as 36px round buttons with 44px touch areas.

S2 Core
- Tiered rings with label collision handling (ruling 3).
- Billboarded glass avatar rings, drawn once and redrawn only when the state changes. No per-frame canvas work.
- Hover 1.06x on desktop. A slow pulse ring on touch screens.

S3 Station interior
- A curved step carousel built on the existing UNMADE ribbon.
- Steps are placed by stable step ID, not by array position.
- A dark scrim on every card. A step pill, a 16px title, a 13px summary and one action chip.
- The empty state is a glass card with one sentence and "+ Start New Brief".

S4 Hands
- The webcam view is a glass squircle with a 22px radius. It folds to a 40px status orb.
- Rigged hand meshes are prototyped on an isolated page first, with no second three.js.

S5 Agents and chat
- Profile header:
  - a 56px avatar, a role pill, a one-line bio and a stat strip
  - Chat, Tasks and Outputs tabs
- No raw JSON, hash or file path in the main feed. These go under "View System Receipt".
- Handoff card: sender, an arrow, the receiver, one sentence, Approve and Details. Only the authorised reviewer can approve, and the approval is tied to the revision shown.

S6 Dock
- As ruling 2. Kept inside the safe areas, with 44x44 touch targets. Chat and Send stay reachable with the keyboard open.

ACCEPTANCE (Grandy checks before 39 reviews)
a. No pure black frame on load or when switching worlds.
b. No page errors after 10 minutes of use. Dragging, pinch and agent chat still work.
c. No overlapping labels at the three test sizes.
d. Measured AA contrast on text over images and 3D.
e. The palette and font gates pass.
f. Safe areas respected, 44px targets, chat and Send reachable with the keyboard open, in portrait and landscape.
g. No raw logs in the main chat feed.
h. Every new library is listed in LIBRARIES.txt with its licence and the r128 and globals checks.
i. Every receipt names what passed, what failed and what was not tested.
