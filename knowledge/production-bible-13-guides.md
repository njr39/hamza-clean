# NOJARA Production Use-Case Bible — 13 reference guides
Source: Google Doc 1FjnQen8AVCpd62Z34q_H9fP1HWxqbuy1Q5VUeggc0mo (added 17 Nov 2026). Knowledge base for every agent. Read only; copy into your task folder to change it.
Covers FRAME, the Higgsfield / Cinema Studio / Seedance 2.5 production guides, Claude Motion Tips, and the Hamza Stage Design System v1.25 atlas.

## Master index
01 | FRAME — Cinematic Director's Desk | Interactive front-end director OS | Stages 01 to 06 | Cast → world → frames → approval → motion → edit
02 | Video Lighting Guide (34 styles, @rourkeblog) | Cinematography and relighting | 02 Cinematography / 08_LIGHTING | 34 reference-tagged lighting rigs (@video1 + @Image1–34)
03 | How to Control Camera Movement, Angles and Lens | Optics, apertures, motion vectors | 02 Cinematography / 08_OPTICS | 5 lens characters, 3 apertures, 5 movement locks
04 | DOP Optical Prompting (@ronin1dmr) | DOP syntax and film stock emulation | 02 Cinematography / Compiler | Matched linear vectors + micro-motions + Kelvin/stock
05 | The 180° Effect with Blender (@uixmax) | 3D camera previz and lookbook beats | 04 Frame board / 03_SHOOTING_BOARD | 24fps Blender Python arc previz (@Video1) + 4 outfit sheets
06 | Two Consistent Characters in One Scene | Multi-actor casting and blocking | 03 Cast + world / 04_CASTING | Anti-blending, Count Lock, Scale Ratio Lock (77%)
07 | AI Cartoon — Full Breakdown (@sanjii) | Episodic studio asset pipeline | 03 Cast + world / 05_LOCATIONS | 4-angle location sheets + @Voice dialogue tagging
08 | Cinematic Sports Ad with Seedance 2.5 (@adilinthewildtempo) | Multi-hero commercial and kit transfer | 07_WARDROBE / 06_ART_DIRECTION | Headless body panels, Seedream kit swap, hollow props
09 | Realistic AI Commercial Without Wasting Credits | Zero-waste storyboarding and prop states | 01 The idea / 04 Frame board | 8-sheet B&W storyboards, 3/4 empty room plate, prop states
10 | Cinema Studio 3.0 Guide: 100+ Prompts | Multi-shot action, ads, Liquid Glass | 04 Frame board / 09_DELIVERABLES | Cast vs Soul ID, @video1 continuation, Liquid Glass logo
11 | Art is Live Prompts (@kaye_creatives) | Single-take POV and world transitions | Spine: When art moves | 6 hard POV rules, 0.6s circular light spin, world relighting
12 | Claude Motion Tips (WithIan Notion) | Programmatic 2D/WebGL overlays | 05 Edit + export / 09_DELIVERABLES | Matter.js, Rough.js, PixiJS filters, Anime.js, p5.brush
13 | Hamza Stage Design System v1.25 | Spatial agent OS and UI/UX atlas | Hamza OS (stage.html) | Navy glass tokens, 8 hand gestures, 9 HQ panels, 5 gates

## 01 FRAME — Interactive Cinematic Director's Desk
Doctrine: "Cast → world → individual frames → approval → motion → edit."
Six stages:
- 01 The idea: project title, finished duration (15s default, 30, 45, 60, 90s), frame rate (24 fps default, 25, 30), aspect ratio (16:9 default, 9:16, 1:1, 4:5, 2.39:1), and 6 story spines.
- 02 Cinematography: camera body, focal length, lens character, aperture, movement vector, lighting.
- 03 Cast + world: character turnaround sheets, wardrobe locks, empty location plates, props.
- 04 Frame board: shot-by-shot storyboard with a hard approval counter (0 / 6 approved shots).
- 05 Edit + export: final cut, audio, export.
- 06 Reference library: central catalog of visual references and credits.
Six editable story spines: A material story (object, light, texture, form). The object ritual (a small gesture carrying larger meaning). Before the world wakes (preparation, effort, release). Two people. One moment (shared space versus separate selves). When art moves (a still world comes alive). A curious little world (one character, one discovery).
Use: clients click visual tiles in 01 and 02 instead of writing prompts; their choices compile DOP-grade prompts in the background. Video generation is locked behind the 0 / 6 approved shots gate in 04, so stills are approved before video credits are spent.

## 02 Video Lighting Guide — 34 reference-tagged styles (@rourkeblog)
Three-step relighting: (1) record or pick a base performance video (@video1) with original audio; (2) pick one of 34 lighting plates (@Image1–@Image34); (3) run the LIGHTING & COLOUR CHANGE ONLY prompt to relight @video1 without changing faces, wardrobe, camera motion or lip sync.
Master prompt (locked across all 34):
LIGHTING & COLOUR CHANGE ONLY - [STYLE NAME].
REFERENCES: @video1 is my original video and the only source for the subject, scene, framing and action. @Image[X] is a reference for lighting, colour and light effects only. Do not copy its people, clothes, location or composition, or use it as a start frame.
PRESERVE MY SHOT: Keep the same subjects, faces, hair, clothing, setting and objects. Preserve the camera movement, framing, duration, timing, expressions, gestures and lip sync. Do not add, remove or reposition subjects or objects.
LIGHTING: Relight my original scene using @Image[X] as the lighting reference. [Style-specific physical light rules]. Keep shadows, falloff and reflections physically believable and consistent as the subject and camera move.
FINISH: Photorealistic, natural skin texture and the original lens perspective. Preserve the original speech and audio. No added music or text.
The 34 styles:
01 High-key: bright, even, almost shadowless frontal soft sources + strong fill; airy whites, low contrast.
02 Low-key: deep shadow; single soft key pools light on face/upper body against near-black.
03 Rembrandt: key high and 45° to the side; small bright triangle under the far eye; warm painterly tones.
04 Butterfly / Paramount: key high and directly in front; butterfly shadow under the nose; Hollywood glamour.
05 Split: hard side light at 90° lighting exactly half the face.
06 Loop: soft key slightly off-axis above eye level; small nose shadow looping toward the cheek.
07 Broad: lights the side of the face turned toward camera; open, warm.
08 Short: lights the side turned away from camera; nearer cheek in sculpted shadow.
09 Chiaroscuro: extreme painterly contrast carving face and hands out of darkness.
10–16 Directional: 10 Silhouette, 11 Rim backlight, 12 Hard light, 13 Soft light, 14 Bounce, 15 Top light, 16 Under lighting.
17–23 Natural and practical: 17 Golden hour, 18 Blue hour, 19 Day for night, 20 Moonlight, 21 Window light, 22 Practical (only visible in-frame lamps), 23 Firelight/candlelight (warm flickering 2000K).
24–27 Atmospheric and pattern: 24 Venetian blinds, 25 Dappled gobo, 26 Volumetric god rays, 27 Overcast flat.
28–34 Stylized and kinetic: 28 Neon (cyan/magenta reflections), 29 Teal and orange, 30 Monochrome red, 31 Screen glow, 32 Passing light (headlight sweeps), 33 Strobe flicker, 34 Theatrical spotlight.
Use: a lighting picker in FRAME stage 02 (click a mood, inject the @Image reference and its physical rules); relighting flat live-action or AI takes into consistent grades without regenerating the performance.

## 03 Camera movement, angles and lens in AI video
Why text-only camera prompts fail: "slow dolly in" leaves speed curve, end framing, depth of field and dolly-vs-zoom unspecified, so the model guesses differently each time.
Cinema Studio 4.0 parameters:
- Genre (7): General, Action, Epic, Drama, Comedy, Horror, Noir. Era: Auto, 60s, 80s, 90s, 2000s, 2020s. Tempo: Auto, Chaotic, Dynamic, Calm, Single Shot.
- Lens character (5): Clean Sharp (max resolution, no aberration); Anamorphic (oval bokeh, horizontal flare, barrel distortion); Vintage Anamorphic (lower contrast, chromatic aberration); Warm Vintage (blooming highlights, skin diffusion); Halation Vintage (red-orange halo around highlights).
- Aperture (3): f/1.4 wide open (subject isolated); f/4 moderate; f/11 deep focus.
Five moves with mandatory exclusions:
- Pan: fixed tripod at [lens height], smooth horizontal rotation of [90]°. "No travel, no dolly, no truck, no arc, no zoom, no tilt. The horizon stays level throughout."
- Dolly: straight rails, forward travel at constant speed at locked lens height [1.5] m, decelerating into a static hold. "The field of view never changes, no zoom: the perspective shifts because the camera physically approaches, near objects sweeping out past the frame edges with strong parallax. No pan, no tilt, no crane, no handheld drift."
- Optical zoom: bolted tripod, zero rotation, zero travel; focal pull from [18] to [84]. "NOT a dolly out, NOT a pull-back, NOT a track backward. ZERO parallax: the far background keeps the exact same apparent size relative to the subject."
- 360° orbit: full circle on a constant [2.5] m radius and height, subject dead-centre. "The subject stays planted, facing one fixed direction in the world the entire time, it is the camera that circles them. No turntable effect where the subject spins in place."
- Lateral tracking: parallel glide at subject speed, strict 90° side view, three parallax layers (foreground posts sweep fast and briefly occlude; subject constant at centre; background slides slow).
Use: FRAME stage 02 appends these exclusions automatically to kill dolly-vs-zoom and turntable bugs.

## 04 From buzzwords to blueprints — DOP optical prompting (@ronin1dmr)
- Speak DOP language: replace "8K, masterpiece, stunning" with focal length, aperture, Kelvin and stock ("35mm anamorphic prime lens, f/2.0, 4000K fluorescent downlights, Kodak Vision3 500T").
- One dynamic action + micro-motions: one macro move (walking forward with slow strides) plus small isolated micro-motions (breath vapour, fabric edges in wind). Prevents limb warping and torso morphing.
- One clean matched camera vector: backward tracking speed matches the subject's walking speed so lens-to-subject distance never changes.
Use: the syntax linter in 39 OS / UNMADE that turns raw briefs into DOP blueprints.

## 05 The 180° effect — camera movement with Blender (@uixmax)
- Step 1, overhead plate (@Image1): 9:16 flat-lay straight down at a subject lying along the centreline of a centred sofa, head at top, deep focus; "no tilt, no diagonal perspective, no partial body crop, no missing shoes."
- Step 2, four 16:9 fashion triptychs (@Image2–5): left 32% front full-body, centre 32% rear full-body, right 36% close-up. Same character; only the outfit changes per 3-second beat (0–3, 3–6, 6–9, 9–12s).
- Steps 3–4, Blender Python previz (@Video1): 12 s (288 frames at 24 fps) grey-block scene, four 72-frame passes (71 visible + 1 black reset frame at 72, 144, 216, 288). Camera starts 5 cm above the floor at the foot end, arcs a 4.2 m radius semicircle over the sofa aimed at a point 0.85 m high on a fixed 43 mm lens, horizon inverts naturally; fast entrance, smooth deceleration near overhead, acceleration into exit.
- Step 5, Seedance 2.5 omni-reference: @Video1 controls camera path, speed and transition timing only; @Image1 locks room and sofa; @Image2–5 control outfit per beat. Test at 480p draft, upscale the approved take to 1080p.
Use: fashion lookbooks, music videos, impossible camera arcs choreographed in Blender before rendering.

## 06 Two consistent characters in one AI video scene
Five failure modes: blending (faces averaged), swapping (clothes/hair traded between cuts), duplication (the 3-panel sheet rendered on screen), scale drift (child and teen same height), shot-to-shot drift.
Four routes: motion transfer (Genjutsu, new sheets onto a 4–30 s two-person performance); object swap (Genjutsu, replace one actor); Cinema Studio 4.0 with separate references (16:9 3-panel sheets in Soul 2.0: left rear full-body, centre large face close-up, right front full-body; props and locations; up to 50 references); Soul ID + Elements for recurring characters.
Mandatory locks:
- Garment layering in rear view: spell out the cloth order (e.g. mustard T-shirt UNDER denim overall straps across the whole upper back, "never against bare skin").
- Count lock: "Show one Jerry and one Lucy. Character sheets supply identity only, not a split-screen layout."
- Height and scale ratio lock: exact heights in cm (163 vs 125) and the ratio (77%).
- Animals: same 3-panel 16:9 layout at animal eye level (70 mm, 29° FOV), "grounded quadrupedal stance, no upright human-like posing."
Use: multi-actor dialogue and family commercials in FRAME stage 03.

## 07 AI cartoon — full breakdown (@sanjii)
Golden rule: "Whatever you don't define, the AI will hallucinate. Everything in this pipeline exists to define things once and reuse them forever."
Seven stages: art direction (curated style library first); casting the lead (subject photos + 1 style reference, front 3/4 neutral pose, locked traits); character sheet (multi-angle, single source of truth); asset library (secondary characters and props such as @TimeRemote, styled from the lead's sheet); locations (master room plate, then 4 matched views: toward sofa, toward window, from above, floor level); voices (SeedAudio audition, upload as named @Voice assets such as @Leo_Voice); Claude scene builder skill (two-sentence summary → timestamped 15 s multi-shot prompt [0:00–0:04], [0:04–0:08], [0:08–0:11], [0:11–0:15], an ATTACH IN HIGGSFIELD checklist, and an @Voice tag after every line of dialogue so voices never mix).
Use: episodic content and animated IP where sets, props and voices are built once and reused.

## 08 Cinematic sports ad with Seedance 2.5 (@adilinthewildtempo)
- Four-beat multi-hero script: each hero (goalkeeper, dancer, schoolboy) gets Setup, Problem, Choice, Resolution, so problem and resolution beats can be intercut.
- Headless body panel formula (@char_gk_main1): 16:9 3-panel sheet on flat matte mid-grey. Panel 1 chest-up portrait, "the ONLY face and the ONLY head on the sheet". Panels 2 (front) and 3 (back) cropped from the base of the neck to the shoes: "HARD RULE: panels 2 and 3 contain NO head, NO face, NO cap, NO hair — only the neck stump at the top border. Do not draw a smaller head inside them."
- Product wardrobe transfer (Seedream 5.0 Pro): @char_gk_main1 + @outfit_match1 (front/back jersey sheet) dresses the actor in the exact client kit with legible crests and numbers, saved as @char_goalkeeper_match.
- Hollow wearable prop (@prop_bandage): generate the knee sleeve from two 3/4 angles completely hollow (no leg or mannequin inside).
- Two Claude skills: directing-workflow.md (scene requests → shot plans and acting beats) and dance-direction.md (choreography → support foot, weight shifts, arm mechanics).
Use: transferring real client clothing, kits and logos (@prop_logo) onto consistent digital talent.

## 09 Realistic AI commercial without wasting credits (@adilinthewildtempo)
Uses Higgsfield-Seedance-Prompt-Writer.skill and Higgsfield-Acting-Director.skill through the Higgsfield MCP in Claude.
- Step 1: 8 sequential 16:9 black-and-white pencil/ink storyboard sheets (Seedream 5.5; shots 1–21 for the "WYT" toothpaste ad) before any video. Each shot locks Start position → Action → End state, and the end state carries into the next shot. Explicit negative hand locks ("close-up of his finger pressing START. He must not turn the program dial").
- Step 2: the 3/4 empty location plate. The empty bathroom in 16:9 from front-left at chest height, three-quarter angle, so the sink/mirror wall, washing machine right, frosted window left and the mirror reflection (no camera or crew visible) lock 3D geography for the whole film.
- Step 3: before/after prop states as matched sheets for every object state in the script (tube closed vs open with clear gel; towel dull vs bright white; sneakers dirty vs clean; car grey vs white).
Use: the backbone of FRAME stage 04; angles, geography and prop changes approved in cheap stills before video.

## 10 Cinema Studio 3.0 prompt guide — 100+ prompts (Mariam Barova)
- Cast vs Soul ID: Cast makes fictional 3-view sheets by Genre, Budget, Era (e.g. Action / $100M / 2010s); Soul ID trains a permanent identity from 20+ photos of a real person, usable across Higgsfield models.
- Zero-prompt keyframe: pick character + location with an empty prompt to auto-compose a balanced keyframe.
- 7-shot corridor fight in one prompt: telephoto establishing → handheld tracking elbow → low-angle side flip → frontal close-up palm strike → shaky mid-hallway double takedown → dynamic sprint spinning elbow → static walk-away freeze before touching the door handle, with progressive wardrobe continuity.
- Scene continuation: feed the finished part 1 as @video1 to shoot part 2's 5-shot dialogue without new keyframes.
- Large-scale destruction: text-to-video street-level skyscraper demolition at dawn.
- Director mode (elements only, no start frame): 3 characters (@image_2, @image_3 …) + 1 location (@image_1), cutting between wides and close-ups via inline tags.
- Motion control background replacement: "In @video change location to @image_1" moves the actor's motion into a new setting with automatic relighting.
- 3-act 15 s commercial (pizza): 0–4 s problem + isolated phone tap ("No scrolling, no other interactions"); 4–9 s drone delivery arc; 9–15 s packshot rule: actor on the left two-thirds, right third left clean for the logo.
- Logo animation V1 (particle sweep) and V2 (Liquid Glass: transparent glass logo with internal flowing light, air bubbles, surface-tension solidification, chromatic edge dispersion, caustics, 360° orbital cuts on dark).
- 2D hand-drawn anime action: cel-shaded folding-city battle with rotating gravity and rolling camera.
Use: the 9–15 s right-third logo safe zone and Liquid Glass outro as standard 39 OS / UNMADE commercial deliverables.

## 11 Art is Live prompts — continuous POV and world transitions (@kaye_creatives)
- Character sheet: 3 equal vertical panels on white seamless: panel 1 headless full-body from the neckline down; panel 2 tight frontal face; panel 3 strict 90° profile.
- 30 s unbroken single-take POV (ONE SHOT, ONE CAMERA, NO CUTS):
  - First-person eye lock: 0.0–5.0 s and 7.0–30.0 s strictly through her eyes (only her hand/forearm enters from the lower edge). 5.0–7.0 s a fast motion-blurred physical swing onto her own running face with the crowd behind, never a cut.
  - Total device ban: no phone, camera, selfie stick, or reflection or shadow of a recording device.
  - 1:1 oil canvas mapping: each gilded frame on the ground shows, in thick brushstrokes with craquelure and varnish glare, the exact world she enters next.
  - 0.6 s circular light spin: passing through a canvas triggers a >360° spin around the frame centre with an expanding ring of white light and concentric motion-blur arcs, decelerating inside the next 3D world (no dissolve, morph or portal ring).
  - Full 3D volumetric parallax inside paintings (@Image2 Rembrandt's hall, @Image3 Dalí's desert, @Image4 Napoleon's mountain pass, @Image5 Hokusai's wave): figures across 20 m of real depth, already moving from frame 1.
  - Environmental relighting lock: "COMPLETELY IGNORE THE LIGHTING OF image_1. Its flat white studio light must appear NOWHERE. She takes her light from wherever she is standing, always."
Use: the "When art moves" spine for museum, cultural and archival films (Egyptian Cinema Museum, Drafteers Run, heritage activations).

## 12 Claude Motion Tips — programmatic graphic overlays (WithIan Notion)
- Matter.js: 2D rigid-body physics for dropping UI cards, pills and tags with gravity, walls and elastic collisions.
- Rough.js: hand-drawn sketchy vectors for callouts, arrows and blueprint notes over video.
- PixiJS + filters: WebGL post-processing (ASCII, CRT, glitch, bulge, displacement).
- Anime.js: timeline choreography for SVG stroke drawing, staggered type, counters.
- p5.brush: generative charcoal, ink and watercolour strokes in p5.js.
Use: stage 05 hybrid finishing; crisp code-driven type, physics badges and callouts over AI renders without diffusion text distortion.

## 13 Hamza Stage Design System and Screen Atlas v1.25
(The PDF is now 47 pages including the Hands section.)
- Principles: (1) one surface, #142632 at .88, ice hairline, 20px blur; (2) one launcher, the Panels button opens all panels and widgets, Menu holds settings only; (3) one Hamza, typed chat and voice call in one widget; (4) sphere first on small screens, bounded sheets, one at a time; (5) read it, never misread it: JaapokkiSubtract only on the HAMZA wordmark, Inter for English, Cairo for Arabic, JetBrains Mono for numbers.
- Colour: --hz-surface rgba(20,38,50,.88), --hz-surface2 (.94), --hz-stage #05090e, --hz-line rgba(180,221,255,.22), --hz-cyan #5ee1ff, --hz-ice #b4ddff, --hz-cobalt #3a6fb0, --hz-amber #ffb454 (only Waiting on 39 and call connecting), --hz-red #ff7d86. Banned by scripts/ui-guard.mjs: bright green, royal blue, purple/violet, gold/cream, brown/tan.
- Shape and depth: radii 999px pills, 22px phone sheets, 18–20px floating windows, 14px inner cards, 10–12px KPI tiles. Z-order: 10 HUD; 20–22 LIVE/Hamza/media widgets; 24 agent card; 28 approval hold; 34 references; 36 brand/language; 41–46 HQ panels, sheets, launcher; 48 dock; 60 access gate; 70–72 full-screen player.
- Responsive: >1100px desktop; 641–1100px iPad; <=640px phone (top max(56px, env(safe-area-inset-top)); max-height calc(100dvh - 140px); overflow-y auto).
- Components and interaction: dock, HQ panel frames, Hamza typed/voice widget with READY FOR YOU preview cards, full-bleed SHOWREEL (16:9) and TAREK (4:5) media widgets, approval hold, keyboard shortcuts (V, M, B, P, F, H, Esc), bilingual typed stage commands (open insights / افتح المؤشرات), and 8 camera-mode hand gestures (point, quick pinch still, pinch and move, two-hand pinch, open hand swipe, hold a fist, hold thumbs up, hold thumbs down).
- Screen atlas and gates: desktop 1440x900, iPad 820x1180, phone 390x844 proofs in English and Arabic (RTL), plus the ui-guard gates (palette, fonts, render, gesture gate 7, behaviour) mapped to src/css/zz-zz-system.css and src/js/17-hands.js.
Use: the canonical front-end and QA spec for stage.html on Mac, iPad and iPhone.
