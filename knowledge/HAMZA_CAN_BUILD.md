<!-- HAMZA_CAN_BUILD · live Google Doc 1bR7vEaC8nJLcGCu5y9GZO1vFXt2ltwLOmefcnQy4CfE · read 2026-11-17T00:40:00.000Z (saved copy; the doc repeats the 111 Spatial board analysis three times, kept once here) -->
# HAMZA_CAN_BUILD — library of ideas for Hamza front-end skins

## 1. Proposed upgrade: Hamza Stage Design System v1.30 (spatial and 3D)
Status: a proposal Tarek pasted for Claude Design. Not approved as a whole. Tarek's earlier ruling kept four parts only: the brighter specular top edge, the cyan glow on working agent spheres, the joined dock pill on phone and iPad, and a desktop density pass.

### Locked tokens (unchanged from v1.25)
--hz-surface rgba(20,38,50,.88); --hz-surface2 rgba(20,38,50,.94); --hz-stage #05090e / #04060b; --hz-line rgba(180,221,255,.22); --hz-line2 rgba(180,221,255,.14); --hz-in rgba(180,221,255,.06); --hz-text #eef4f7; --hz-dim #9fb3c2; --hz-cyan #5ee1ff; --hz-ice #b4ddff; --hz-cobalt #3a6fb0; --hz-amber #ffb454 (only "Waiting on 39" and call connecting); --hz-red #ff7d86. Banned (scripts/ui-guard.mjs): bright green, royal blue, purple/violet, gold/cream, brown/tan.

### Glass recipe for physical depth (idea)
- Top specular edge from .06 to .16, plus a contact and ambient shadow stack, so every floating window (Projects, Task board, Crew, Insights, Hamza, Agent card) reads as a glass slab in front of the sphere:
  backdrop-filter: blur(20px) saturate(145%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.16), inset 0 -1px 0 rgba(180,221,255,.08), 0 24px 60px rgba(0,0,0,.58), 0 4px 16px rgba(0,0,0,.35);
- Desktop draggable panels: perspective 1200px on the stage container, translate3d during drag; camera.setViewOffset damped lerp so the sphere moves into free space when side sheets open.

### Section 03B idea — 3D stage shaders, Karsa core, agent node materials
- Karsa core: Fresnel transmission sphere, #5ee1ff inner rim, core pulse tied to active task count, refractive index 1.18, internal caustics texture.
- Outer shell: translucent Fresnel, opacity .14 at centre, .42 at grazing angles, --hz-ice rim.
- 19 agent spheres: glass/ice with internal point-cloud or neural filament texture; idle --hz-ice rim at .25; working --hz-cyan pulsing halo plus a light packet along the spline from Karsa; waiting on 39 --hz-amber rim; blocked --hz-red rim.
- Label depth: front hemisphere labels opacity 1, scale 1; back hemisphere opacity .18, scale .88; fade to 0 where they cross an open panel.

### Section 07B idea — 21-landmark hand rig and hybrid DOM/3D gesture engine (src/js/17-hands.js)
- Full 21-point MediaPipe diagram: 0 wrist; 1–4 thumb; 5–8 index; 9–12 middle; 13–16 ring; 17–20 pinky. Bones --hz-ice, active joints --hz-cyan on 4, 8, 0, 9.
- Scale-invariant: palmScale = distance(wrist 0, middle MCP 9). Pinch engage pinchDist/palmScale < 0.28, release > 0.38. Velocity-adaptive smoothing alpha = clamp(velocity*14, 0.18, 0.85). Mirrored X (1 - rawX).
- #hz-hand-reticle at z-index 999 (18px cyan ring, 0.72 scale on pinch). Every frame document.elementFromPoint under the smoothed index/thumb midpoint:
  1 Point: reticle over 3D and panels, .hz-gesture-hover (border-color cyan) on buttons, pills, rows.
  2 Quick pinch still (<=350 ms, <28 px): real DOM click on a control; on empty canvas, raycast and select the agent sphere.
  3 Pinch and move (>=28 px): scroll inside a panel body; drag on a panel header; orbit on empty canvas; never a false tap on release.
  4 Two-hand pinch: dolly along the Karsa axis (distance between both index tips).
  5 Open hand swipe (4 fingers extended > 1.85 x palmScale, horizontal velocity spike): next/previous agent or tab.
  6 Hold a fist (all 4 tips < 0.95 x palmScale from wrist for 400 ms): close card, sheet or player (Esc).
  7 Hold thumbs up (thumb tip above thumb MCP, fingers curled, 500 ms): Approve when an approval hold is waiting.
  8 Hold thumbs down (thumb tip below thumb MCP, fingers curled, 500 ms): Send back and focus the note field.

### Widgets, voice orb, captions, density (ideas)
- Hamza widget 3D particle voice orb: --hz-ice idle drift, --hz-cyan radial expansion while listening or moving the stage, --hz-amber wave while Hamza speaks (note: amber is locked to waiting/connecting; this use needs Tarek's ruling).
- Live bilingual captions (Inter EN, Cairo AR) with cyan stage-action pills and inline READY FOR YOU / NEEDS YOU preview cards.
- SHOWREEL 16:9 and TAREK 4:5 stay full-bleed, top story progress bars, no file metadata. MEDIA panel as a bento wall with 1px --hz-line2 cells and hover elevation.
- Dock: one joined glass capsule on phone (Hamza · Panels · Menu) and iPad portrait (Hamza · Panels · References · Menu); six separate pills on desktop (>1100px).
- Tighter desktop density in Projects, Task board, Insights; keep 44–48px touch targets on phone and iPad.

## 2. 111 —— Spatial (Pinterest board analysis)
Private research board, 9 pins. Focus: spatial computing, visionOS interaction, mixed reality hardware, AR gestures.
- Interface type: volumetric windows 70%, hand tracking 20%, ambient portals 10%. Interaction: gaze-and-pinch 85%, touch/tactile simulation 15%. Colour profiles: translucent frosted glass, pure black/white, refractive specular edges.
- Pin 1 Mixed reality typing / spatial keyboard: tactile micro-feedback replaces mechanical travel; CSS backdrop-filter plus pseudo-element specular borders.
- Pin 2 Retro gaming in spatial windows: legacy 2D/3D assets inside volumetric viewports; layered depth planes with z separation.
- Pin 3 visionOS hand gesture and telemetry console: skeletal anchors drive contextual floating menus (WebXR DOM overlay).
- Pin 4 Multi-display workspace: floating panes without monitor limits; grids mapped to curved cylinder projections.
- Pins 5–9 Ambient room integration and portals: glowing architectural borders, blue ambient light, portal windows into other worlds; radial gradients with real-time blur.

### Three aesthetic themes from the board (ideas; check against the locked palette before use)
1. visionOS frosted glass: blur 40px, luminous white borders rgba(255,255,255,.3), 32px radii.
2. Cyber-physical neon dark: OLED black, cyan rim light, reactive gaze beacons. (The board's magenta rim is banned on the stage.)
3. Organic earth / warm alabaster: cream frosted plates, soft daylight shadows. (Cream and gold are banned on the stage; only usable outside Hamza.)

### Code ideas in the doc
- A spatial glass window component (HTML/CSS): 400px card, rgba(255,255,255,.12) fill, blur 30px, 1px rgba(255,255,255,.25) border, 32px radius, hover translateZ(20px) scale(1.02); pill button that glows white on hover.
- A React Three Fiber suite: VolumetricCard with drei Float, MeshTransmissionMaterial (samples 16, thickness .2, ior 1.5, chromaticAberration .05), an Html overlay panel, pointer-driven tilt, and a theme switcher (visionOS / neonDark / warmAlabaster). Its theme colours include #0A84FF (royal blue) and #D4AF37 (gold), both banned on the stage.
The full code is in the live doc.
