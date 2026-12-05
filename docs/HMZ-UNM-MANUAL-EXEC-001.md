<!-- Captured proposed directive HMZ-UNM-MANUAL-EXEC-001; status PROPOSED; no live deploy -->

HAMZA × UNMADE

MASTER SYSTEM CORRECTION DIRECTIVE

Spatial Production Intelligence · Manual Execution · MIZAN Validation

Directive ID: HMZ-UNM-MANUAL-EXEC-001
Priority: P0
Target: Existing HAMZA environment and UNMADE Simulation
Execution mode: HUMAN_CONTROLLED
Automatic media generation: DISABLED
Status: Proposed implementation directive

⸻

01. MISSION

Transform UNMADE into a complete cinematic production intelligence system capable of designing, simulating, planning, approving and packaging an entire advertising film before external execution begins.

The system must not depend on automatic image or video generation to demonstrate its value.

The primary deliverable is a complete, technically accurate, version-controlled production package containing everything required for a human production operator to execute the film.

This includes:

* Creative concept and treatment.
* Locked script and narrative structure.
* Casting identity and performance direction.
* Locations and architectural references.
* Art direction, props, wardrobe and materials.
* Camera specifications and cinematography.
* Lighting configurations.
* Shooting board.
* Frame generation prompts.
* Video generation prompts.
* Editing instructions.
* Transitions.
* Dialogue and voiceover.
* Sound design, Foley and SFX.
* Music direction.
* Color grading.
* Graphics and typography.
* Composition and continuity.
* Final delivery specifications.

The user must be able to copy the complete instructions or individual production prompts and execute them independently using their preferred tools.

HAMZA orchestrates. UNMADE prepares and controls production. El Generator compiles execution instructions. MIZAN validates feasibility and quality. The human retains final creative and execution authority.

⸻

02. NON-NEGOTIABLE EXECUTION POLICY

02.1 Manual Execution Mode

Create a first-class execution policy:

executionMode = MANUAL_COPY

In this mode:

* Automatic image generation calls: 0.
* Automatic video generation calls: 0.
* Automatic voice-generation calls: 0.
* Automatic music or SFX generation calls: 0.
* Automatic external production spending: 0.
* Automatic retries: 0.
* Automatic publication or delivery: 0.

Local WebGL simulation, local rendering, document compilation, numerical validation and authorized research remain available.

Remove automatic provider submission from the active user journey.

Do not delete existing provider integrations. Keep them disabled behind a separate authorization policy.

An exported prompt is an instruction package, not a completed generation.

02.2 Replace Generate buttons

Replace primary generation actions with:

* Prepare Prompt
* Review Instructions
* Copy Image Prompt
* Copy Video Prompt
* Copy Audio Instructions
* Copy Editing Instructions
* Copy Complete Production Package
* Download Production Package
* Import Generated Output
* Submit for Review

Every copy operation must identify the exact project, scene, shot, revision and prompt hash.

Never claim that media has been generated merely because a prompt has been prepared or copied.

⸻

03. SOURCE OF TRUTH AND VERSION CONTROL

Before implementing changes, inspect the actual contents of:

* world.json
* vendor/env/unmade.js
* vendor/env/unmade.workflow.json
* vendor/env/unmade.settings.json
* brain.mjs
* Current UNMADE Simulation RC3 source.
* Current PPM template and field map.
* Approved UNMADE SOPs.
* MIZAN solver configuration and validation rules.
* Existing asset registries.
* Approved cinematic and motion standards.

Record the current source versions, hashes and implementation status.

Preserve:

* 4 spatial workflow zones.
* 12 workflow stations.
* 25 existing workflow steps.
* Existing stable station and workflow IDs.
* Approved stop gates.
* Existing project records.
* Original brand assets.
* Original production and cinematic standards.

Do not silently replace existing workflow definitions with a newly invented system.

Resolve the documented Station 08/09 script-versus-plan inconsistency through a migration mapping. Preserve both source versions until the authorized owner confirms the canonical order.

⸻

04. MASTER WORKFLOW ARCHITECTURE

The 12 stations remain the spatial representation of the operational production workflow.

Each station must read from one authoritative project state rather than maintaining its own disconnected data.

Every step must have:

1. Stable step ID.
2. Station ID.
3. Input contract.
4. Output contract.
5. Responsible owner.
6. Accountable owner.
7. Consulted roles.
8. Informed roles.
9. Linked SOP and SOP version.
10. Required dependencies.
11. Validation rules.
12. Approval requirements.
13. Revision number.
14. Evidence references.
15. Status.
16. Next permitted action.

No step may be marked complete solely because an agent has produced text.

04.1 Proposed 25-step acceptance mapping

The following is the required functional coverage. These proposed IDs are not replacements for existing canonical IDs. Builders must map them to the actual 25-step workflow.

Step	Station	Required operation	Required output
W01	The Deal	Register project	Project ID and client record
W02	The Deal	Define commercial scope	Scope and commercial approval
W03	The Brief	Collect structured brief	Complete intake record
W04	The Brief	Confirm understanding	Locked brief and assumptions ledger
W05	The Market	Brand and market research	Verified research dossier
W06	The Market	Audience and competitors	Audience and competitive evidence
W07	The Insight	Cultural and human insight	Evidence-backed insight statement
W08	The Strategy	Strategy and messaging	Strategic direction
W09	The Routes	Develop creative alternatives	Comparable concept routes
W10	The Verdict	MIZAN feasibility assessment and selection	Approved concept baseline
W11	Script / Plan dependency	Narrative structure	Scene and story-beat architecture
W12	Script / Plan dependency	Dialogue, VO and timing	Locked timed script
W13	The Plan	Locations and spatial environments	Location registry
W14	The Plan	Sets, props and products	Art direction and asset registry
W15	The Plan	Casting	Locked character identities
W16	The Plan	Wardrobe and performance	Approved continuity variations
W17	The Plan	Cinematography and lighting	Executable camera and lighting plan
W18	The Plan	Shooting board	Complete shot-by-shot visual plan
W19	The Plan	Pre-generation edit and sound plan	Frame-accurate assembly manifest
W20	The Plan	Master PPM and resource approval	Approved production baseline
W21	The Shoot	Compile and validate execution package	Locked manual prompt package
W22	The Shoot	Import and review externally executed shots	Versioned shot media and approvals
W23	The Final Cut	Assembly and finishing	Actual edit, audio and grade
W24	The Final Cut	MIZAN QC and independent review	Final QC receipt and approval
W25	The Premiere	Delivery preparation	Master assets and delivery manifest

The order of dependencies is authoritative. The visual placement of a station must never permit a production step to bypass its prerequisites.

⸻

05. STATE MACHINE AND APPROVAL GATES

Implement deterministic state transitions on the backend.

Supported states:

NOT_STARTED
IN_PROGRESS
DRAFT
NEEDS_INPUT
BLOCKED
READY_FOR_REVIEW
CHANGES_REQUESTED
APPROVED
STALE
LOCKED
PROMPT_PREPARED
PROMPT_COPIED
AWAITING_EXTERNAL_OUTPUT
OUTPUT_IMPORTED
QC_FAILED
QC_PASSED
READY_FOR_DELIVERY
DELIVERED

Distinguish production-state transitions from activity events. Copying a prompt is an event, not evidence that a shot has been executed.

Maintain the approved gate IDs in the canonical workflow.

Functional gates must cover:

Gate	Required validation
Deal	Commercial scope and authorized owner
Brief Lock	Required brief fields, confirmed assumptions and HAMZA understanding
Route Approval	Selected creative direction, MIZAN feasibility and human approval
Script / Client Approval	Exact narrative, claims, dialogue and creative baseline
PPM Approval	Production plan, shooting board, edit plan, rights and references
Manual Package Lock	Complete prompts, timing, dependencies and MIZAN validation
Shot Approval	Actual imported media and continuity QC
Final Film Approval	Actual picture, sound, edit, grade and output verification
Delivery	Authorized release and delivery evidence

Additional internal gates may be implemented as sub-gates, without renumbering existing external gates.

No gate may pass when:

* Required fields are missing.
* Dependencies are stale.
* Asset rights are unresolved.
* Required evidence is missing.
* The approving user lacks permission.
* The relevant MIZAN hard-gate validation fails.
* The approval refers to an older revision.
* External output is represented only by a reference image or prompt.

⸻

06. LOCKED PRODUCTION DNA

Create one project-level ProductionDNA record.

It must contain:

{
  "projectId": "UNM-PROJECT-ID",
  "revision": 1,
  "market": "EG",
  "language": "ar-EG",
  "executionMode": "MANUAL_COPY",
  "creativeRouteId": null,
  "cinematographyProfileId": null,
  "castingRegistryVersion": null,
  "locationRegistryVersion": null,
  "wardrobeRegistryVersion": null,
  "brandAssetManifestVersion": null,
  "scriptVersion": null,
  "shootingBoardVersion": null,
  "editManifestVersion": null,
  "audioManifestVersion": null,
  "ppmVersion": null,
  "promptPackageVersion": null,
  "approvalStatus": "DRAFT"
}

The values above illustrate the required structure, not a completed project.

Every production element must inherit the relevant approved DNA unless a specific authorized exception exists.

Prevent unapproved changes to:

* Character identity.
* Facial features.
* Age and body proportions.
* Wardrobe geometry.
* Product identity.
* Brand logo.
* Location architecture.
* Narrative sequence.
* Approved visual references.
* Spoken copy.
* Cinematography rules.
* Approved film runtime.
* Delivery requirements.

An approved variant must be stored as a new version. Never overwrite the original.

⸻

07. CINEMATOGRAPHY INTELLIGENCE ENGINE

Do not treat cinematography as a descriptive text field or a LUT.

Create a structured cinematography profile that controls every applicable visual output.

07.1 Camera registry

Each camera requires:

* Manufacturer.
* Camera body.
* Recording mode.
* Sensor width and height in millimeters.
* Sensor crop.
* Lens family.
* Focal length in millimeters.
* Aperture and transmission values.
* Focus distance in meters.
* Shutter angle.
* Frame rate.
* ISO or exposure index.
* ND optical density.
* Anamorphic squeeze.
* Output aspect ratio.
* Camera position XYZ.
* Camera orientation.
* Physical mounting system.
* Camera movement path.
* Source documentation.

Camera bodies, lenses and mounting systems must be independent records.

07.2 Initial selectable values

Proposed MVP control ranges:

Control	Values
Focal length	14, 18, 21, 24, 28, 32, 35, 40, 50, 65, 75, 85, 100, 135mm
Aperture	f/1.4–f/16, subject to lens capability
Shutter angle	45°, 90°, 144°, 172.8°, 180°, 270°, 360°
Frame rate	23.976, 24, 25, 29.97, 30, 50, 59.94, 60, 120 FPS
Anamorphic squeeze	1×, 1.33×, 1.5×, 1.8×, 2×
Focus adjustment	0.01m precision
Camera XYZ	0.01m precision
Rotation	0.1° precision
Standard movement snap	0.10m
Precision movement snap	0.01m

These are interface capabilities, not claims that every camera and lens supports every combination.

Validate selections against the chosen camera, recording mode and lens.

07.3 Optical calculations

Calculate horizontal field of view for a rectilinear spherical lens:

HFOV = 2 × atan(activeSensorWidth / (2 × focalLength))

Calculate vertical field of view using actual active sensor height.

Calculate exposure duration:

ExposureSeconds = shutterAngle / (360 × FPS)

For example:

24 FPS with a 180° shutter gives approximately 1/48 second exposure.

Anamorphic modes require proper capture and desqueeze calculations. Do not approximate them by widening the image arbitrarily.

Depth-of-field calculations must use optical f-number, focal length, focus distance and a declared circle-of-confusion assumption. Do not confuse T-stop with f-number.

07.4 Frame composition

Every shot must specify:

* Extreme wide, wide, full, medium wide, medium, medium close-up, close-up, extreme close-up or insert.
* Camera height.
* Eye-level, low-angle, high-angle, overhead or Dutch angle.
* Eyeline.
* Headroom.
* Lead room.
* Negative space.
* Subject placement.
* Foreground, midground and background.
* Focus target.
* Screen direction.
* Intended visual emphasis.

All relevant settings must compile into both the simulation and the exported prompt.

⸻

08. SPATIAL SIMULATION AND LIVE CAMERA

The main workspace is named LOCATION.

The Location is not a dashboard background. It is the physical film set.

08.1 Renderer

Use the existing Three.js implementation as the starting point.

Required rendering architecture:

* One authoritative scene graph.
* One render scheduler.
* One production clock.
* WebGL2 compatibility baseline.
* Separately tested WebGPU/TSL upgrade path.
* PBR materials.
* Color-managed texture inputs.
* HDR environment lighting and PMREM reflections.
* Physically coherent light and shadow behavior.
* GLB/glTF asset support.
* GPU-compressed textures where supported.
* Geometry LOD.
* Instanced repeated assets.
* Adaptive resolution.

Do not upgrade dependencies blindly. Validate compatibility against the actual HAMZA renderer and environment contracts.

08.2 Integrated live camera monitor

The stage must contain a permanently available viewfinder showing exactly what the active production camera sees.

When the user:

* Moves a camera.
* Changes focal length.
* Rotates the camera.
* Moves talent.
* Changes wardrobe.
* Replaces a prop.
* Changes a wall material.
* Adjusts a light.

The monitor must show the resulting scene automatically.

Use the actual production camera against the same scene graph.

Do not use stock images, a detached illustration or an independent mock scene.

Starting monitor rendering budgets:

* Phone: approximately 320px render width.
* Tablet: approximately 480px render width.
* Desktop: approximately 640px render width.
* Interactive monitor refresh target: 15–30 FPS, adaptive.
* Full-screen playback: prioritize the production camera and suspend unnecessary editor passes.

Preserve framing accuracy when reducing preview resolution.

08.3 Contextual interaction

Only one primary contextual inspector may be visible at a time.

Selected entity	Available inspector
Camera	Optics, framing, focus, rig and motion
Cast	Identity, wardrobe, pose, blocking and performance
Light	Fixture, photometric data, lighting style and direction
Wall	Materials, dimensions, textures and openings
Prop	Asset identity, material, pivot and narrative interaction
Floor	Surface, scale and spatial measurements
Shot	Timing, camera, narrative and continuity
Audio object	Audio source, timing, position and gain

The inspector must follow selection automatically.

All primary touch targets should be at least 44×44 CSS pixels.

Keep keyboard shortcuts, custom pivots, world/local transforms, snapping, undo, redo, multi-selection and numeric precision editing.

Selected objects receive localized amber illumination. Selection effects must never appear in the production render.

⸻

09. MATERIALS AND VISUAL QUALITY

Create a reusable MaterialRegistry.

Every material must record:

* Material ID.
* Source asset.
* License.
* Physical scale.
* Base color.
* Albedo map.
* Normal map.
* Roughness map.
* Metalness.
* Ambient occlusion where applicable.
* Displacement or bump.
* Texture resolution.
* UV tiling.
* Shader version.
* Applicable quality tiers.

Use real material references for wood, concrete, fabric, stone, glass, leather, ceramic, brushed metal and painted surfaces.

Metalness and roughness must remain within 0–1.

Use material-specific behavior rather than applying generic gloss to everything.

Visual quality rules

* No plastic skin.
* No artificial beauty-filter appearance.
* No excessive decorative glow.
* No fake chrome.
* No floating holograms without a functional purpose.
* No generic stock portraiture.
* No reference image presented as an actual scene render.
* No photorealism claim for procedural blocking stand-ins.

Use Egyptian and Saudi casting contexts first unless the brief defines another market.

Maintain the exact approved UNMADE logo and the parent HAMZA/NOJARA branding where required.

Preserve the Receipt System palette:

* Butterscotch: #D4914A
* Jasper: #B74D37
* Persian Blue: #1B3A4E
* Dark Slate Grey: #385054
* Paper Cream: #F7E5CC
* Carbon: #161616

Use the approved typography and brand asset files, not approximated replacements.

⸻

10. LOCKED CASTING SYSTEM

Build a permanent, reusable casting library.

The casting list must support:

* Adult men.
* Adult women.
* Boys.
* Girls.
* Different age groups.
* Egyptian identities.
* Saudi identities.
* Other approved casting markets.

Each cast asset must have:

* Stable CAST_ID.
* Approved character references.
* Asset source and usage rights.
* Rigged 3D model where available.
* Fixed facial identity.
* Body scale.
* Skeletal animation profile.
* Facial expression controls.
* Hair identity.
* Wardrobe IDs.
* Approved material variations.
* Voice identity where applicable.
* Performance direction.
* Continuity status.

Changing wardrobe color must not regenerate the person.

Changing pose must not alter facial identity.

Changing camera angle must not create a different person.

For the MVP, allow three controlled wardrobe color variants per approved outfit, unless the creative brief requires more.

Store every variant under its original cast and wardrobe IDs.

Do not claim a real character asset is available until the model or authorized reference has been loaded and inspected.

Use explicitly labeled blocking proxies where necessary.

⸻

11. LIGHTING LIBRARY

Preserve actual cinematic terminology and original source references.

Each lighting recipe must contain:

* Source name.
* Reference URL or authorized local asset.
* Lighting technique.
* Number of sources.
* Key, fill, rim and practical roles.
* Color temperature.
* Color values.
* Azimuth.
* Elevation.
* Fixture distance.
* Intensity.
* Beam angle.
* Diffusion.
* Modifier.
* Shadow behavior.
* Exposure intention.
* Recommended applications.
* Limitations.

Initial lighting families should include:

* Rembrandt.
* Split lighting.
* Butterfly lighting.
* Loop lighting.
* Short lighting.
* Broad lighting.
* Low-key.
* High-key.
* Chiaroscuro.
* Motivated practicals.
* Natural window light.
* Golden hour.
* Overcast daylight.
* Moonlight.
* Hard overhead light.
* Negative fill.
* Rim lighting.
* Neon cross-lighting.
* Product beauty lighting.
* Soft editorial lighting.

These are proposed library coverage requirements, not a claim that all are present in a particular external guide.

Preserve the actual verified 16 Higgsfield Relight configurations already integrated into RC3.

The full Rourke visual lighting guide must be imported only after its exact content and asset references become accessible.

Every recipe must modify actual spatial light parameters.

A reference look must never be implemented merely as a background color or photographic filter.

⸻

12. THE MASTER SHOOTING BOARD

The shooting board is the source of truth for execution.

Use the stable ID pattern:

SC01-SH01

Example sequence:

UNM-001-SC01-SH01
UNM-001-SC01-SH02
UNM-001-SC02-SH01

Each shot requires the following record groups.

A. Narrative

* Scene and shot IDs.
* Story beat.
* Purpose of the shot.
* Action.
* Character motivation.
* Performance.
* Dialogue.
* Voiceover.
* Required emotional response.

B. Visual

* Approved reference frame.
* Cast IDs.
* Wardrobe IDs.
* Location ID.
* Prop IDs.
* Product ID.
* Camera profile.
* Lighting profile.
* Art direction.
* Color grade.
* Framing.
* Composition.
* Visual continuity constraints.

C. Timing

* Start frame.
* End frame, exclusive.
* Duration in frames.
* Frame rate.
* Source and record timecode.
* Action timing.
* Camera movement timing.
* Dialogue timing.
* Voiceover timing.
* Sound cue timing.
* Transition timing.
* Required handles.

D. Execution

* Image prompt.
* Video prompt.
* Reference attachments.
* Negative constraints.
* Provider compatibility.
* Model-specific parameters.
* Required source assets.
* Estimated attempts.
* Estimated external cost where known.
* MIZAN validation result.

E. Review

* Revision.
* Approval identity.
* Approval timestamp.
* Asset hash.
* Rejection reason.
* Required corrections.
* Replacement dependencies.
* Actual imported outputs.

⸻

13. FRAME-ACCURATE EDITORIAL ENGINE

The complete edit must be planned before video execution.

Create a versioned EditManifest.

Use integer frame positions and a rational frame rate. Do not calculate the authoritative timeline by accumulating rounded decimal seconds.

For a 30-second film at exactly 24 FPS:

TOTAL_FRAMES = 720

For a 25-second film at exactly 24 FPS:

TOTAL_FRAMES = 600

For a 15-second film at exactly 24 FPS:

TOTAL_FRAMES = 360

The total film duration must match its approved delivery specification exactly.

13.1 Editorial tracks

Support at minimum:

V1  Primary picture
V2  Overlays / inserts
V3  Graphics and titles
V4  VFX / compositing
A1  Dialogue
A2  Voiceover
A3  Foley
A4  Environmental ambience
A5  Designed sound effects
A6  Music
A7  Additional sound layers
A8  Master mix reference

These are logical tracks and may map to the actual NLE differently.

13.2 Example timing structure

Illustrative 30-second film at 24 FPS:

Shot	Start frame	End frame exclusive	Duration	Editorial intention
SH01	0	120	5s	Establish
SH02	120	216	4s	Introduce conflict
SH03	216	336	5s	Anticipation
SH04	336	480	6s	Reveal or payoff
SH05	480	648	7s	Resolution
SH06	648	720	3s	End card

This is an example, not the default narrative structure for every campaign.

13.3 Transition schema

Every transition must specify:

* Incoming shot.
* Outgoing shot.
* Transition type.
* Start frame.
* Duration in frames.
* Alignment.
* Required source handles.
* Visual motivation.
* Audio behavior.
* Whether the effect is executed during generation or in post.

Supported transition terminology:

* Hard cut.
* Match cut.
* Jump cut.
* J-cut.
* L-cut.
* Cut on action.
* Graphic match.
* Whip pan.
* Cross-dissolve.
* Dip to black.
* Dip to white.
* Fade.
* Sound bridge.
* Motivated occlusion transition.
* Speed ramp.

Suggested starting values, editable per project:

* Hard cut: 0 transition frames.
* Cross-dissolve: 8–16 frames at 24 FPS.
* J-cut/L-cut audio overlap: 6–24 frames.
* Short fade: 12–24 frames.
* Additional source handles: 12 frames per applicable side.

Do not automatically add transitions to every shot.

MIZAN must validate that transitions have enough source handles and do not accidentally extend or shorten the approved film.

⸻

14. VOICEOVER AND DIALOGUE ENGINE

Voiceover must be treated as an authored production asset, not an incidental instruction inside a video prompt.

Create a VoiceoverManifest.

Each line requires:

{
  "cueId": "VO-001",
  "speakerId": "VOICE-01",
  "language": "ar-EG",
  "dialect": "Egyptian Arabic",
  "text": "",
  "pronunciationNotes": [],
  "emotion": "grounded",
  "paceWpmEstimate": 125,
  "startFrame": 0,
  "endFrameExclusive": 96,
  "linkedShotIds": ["SC01-SH01"],
  "voiceAssetId": null,
  "status": "DRAFT"
}

The example is a schema illustration. An empty spoken line cannot pass approval.

Required controls

* Exact approved script.
* Spoken language and dialect.
* Speaker identity.
* Delivery style.
* Emotional intention.
* Emphasis.
* Pronunciation.
* Pauses.
* Breathing.
* Pace.
* Start and end timestamps.
* Relationship to picture.
* Dialogue or narration type.

Preserve Egyptian Arabic as Egyptian Arabic, and Saudi dialects according to the approved brief.

Do not translate colloquial dialogue into formal Arabic unless required.

Do not introduce new claims, lines, dialogue or brand copy after approval.

Estimate spoken duration during planning. Verify actual duration from the imported recording.

If the voiceover does not fit:

1. MIZAN reports the conflict.
2. Suggest an approved timing adjustment, script revision or rerecording.
3. Show the affected shots.
4. Obtain authorization.
5. Compile a new revision.

Never silently speed up, truncate or rewrite an approved voiceover.

Voice export

Provide:

* Copy complete VO script.
* Copy individual voice line.
* Download timed VO cue sheet.
* Download pronunciation instructions.
* Download subtitles in SRT/VTT where applicable.
* Import actual recorded VO.
* Review actual waveform and duration.

Voiceover generation remains manual.

⸻

15. SOUND DESIGN, FOLEY, SFX AND MUSIC

Build a separate executable sound-design manifest.

Each sound cue must have:

* Cue ID.
* Category.
* Description.
* Source location.
* Start frame.
* End frame.
* Fade-in and fade-out.
* Gain intention.
* Pan or spatial position.
* Distance and perspective.
* Synchronization event.
* Narrative purpose.
* Linked shot.
* Source or search instructions.
* License.
* Review status.

Required sound categories

1. Environmental ambience.
2. Room tone.
3. Dialogue.
4. Voiceover.
5. Cloth movement.
6. Footsteps.
7. Prop interaction.
8. Impact.
9. Mechanical sounds.
10. Atmospheric textures.
11. Transition effects.
12. Musical score.
13. Intentional silence.

Silence must be explicitly authored as a creative decision.

No sound cue should exist solely to make the production feel futuristic.

Sound technical specifications

Proposed production defaults:

* Sample rate: 48 kHz.
* Intermediate PCM WAV: 24-bit.
* Independent dialogue, VO, music and effects stems.
* Sample-accurate timing for audio assembly.
* Frame-accurate synchronization for audiovisual cues.
* No unintended clipping.
* Final loudness target configured according to the approved delivery platform.

For an illustrative web-review mix, use a proposed target of -16 LUFS integrated and a true-peak ceiling of -1 dBTP. These are not universal broadcast delivery standards.

Measure actual imported audio before certifying compliance.

Where possible, preserve at least 2 seconds of usable room tone for each relevant location recording.

Sound restrictions

Separate:

* HAMZA voice interaction.
* Application ambience.
* UI feedback.
* Reference media playback.
* Production sound.
* Finished-film sound.

Never mix the HAMZA environment’s ambient brown noise into the film automatically.

Never allow reference-media audio to interfere with voice interaction or a controlled presentation.

Preserve all previously approved sound restrictions.

⸻

16. THE CODED PROMPT COMPILER

Create a deterministic ProductionPromptCompiler.

Its job is to translate approved production state into human-executable instructions.

Do not ask a language model to invent a different interpretation of an approved shot each time the user presses Copy.

The same approved input, template version and provider configuration must produce the same compiled prompt.

16.1 Mandatory prompt anatomy

Every applicable media prompt must include:

01 PROJECT AND SHOT IDENTIFICATION
02 REFERENCE ASSETS AND THEIR EXACT ROLES
03 CREATIVE INTENTION
04 CAST IDENTITY LOCK
05 LOCATION LOCK
06 WARDROBE AND PROP LOCK
07 ACTION AND PERFORMANCE
08 CAMERA AND OPTICS
09 LIGHTING
10 ART DIRECTION AND MATERIALS
11 SHOT TIMING
12 CAMERA MOVEMENT
13 CONTINUITY FROM PREVIOUS SHOT
14 CONTINUITY INTO NEXT SHOT
15 EDITORIAL INTENTION
16 SOUND / VO SYNCHRONIZATION
17 COLOR AND FINISHING
18 NEGATIVE CONSTRAINTS
19 OUTPUT SPECIFICATION
20 EXECUTION LIMITATIONS

Fields that do not apply must be explicitly recorded as NONE or NOT_APPLICABLE, with an explanation when necessary.

Do not fill missing required fields with invented creative decisions.

16.2 Reference asset structure

Preserve the existing reference-control standard:

@image_1
ROLE: Character identity.
TAKE: Exact approved facial identity, hair, skin detail and body proportions.
IGNORE: Reference background, lighting and original camera angle.
@image_2
ROLE: Approved location.
TAKE: Architecture, openings, furniture placement and spatial relationships.
IGNORE: Original camera framing.
@image_3
ROLE: Wardrobe.
TAKE: Approved garment construction, fit, fabric and color.
IGNORE: Unrelated identity or pose.
@image_4
ROLE: Cinematography and lighting reference.
TAKE: Relevant light direction, contrast, composition and photographic intention.
IGNORE: Unrelated cast, wardrobe, branding and environment.

Actual references must be attached in the exact declared order.

The reference identifiers above are illustrative. The compiler must not invent image URLs, attachment IDs or provider tokens.

Provider adapters must translate reference syntax into the actual supported input format.

If a model does not support a requested reference, control or number of attachments, MIZAN must flag the incompatibility.

⸻

17. IMAGE PROMPT, VIDEO PROMPT AND ASSEMBLY SEPARATION

The system must not attempt to solve every production requirement inside one enormous video-generation prompt.

Create five separate execution contracts.

Contract A: Asset preparation

For cast, locations, wardrobe, props, product and materials.

Output:

* Individual reference asset prompts.
* Required attachments.
* Identity lock instructions.
* Required asset views.
* Approval criteria.

Contract B: Shot keyframe

For the exact approved scene composition.

Output:

* Full image prompt.
* Camera and lighting configuration.
* Visual continuity.
* Reference attachment instructions.
* Output aspect ratio and resolution.
* Negative constraints.

Contract C: Shot motion

For converting an approved frame into the intended moving shot.

Output:

* Start-frame reference.
* End-frame reference where supported.
* Character action.
* Camera movement.
* Action timing.
* Camera timing.
* Motion constraints.
* Continuity into the next shot.
* Video output settings.

Contract D: Audio production

For dialogue, voiceover, music, Foley and SFX.

Output:

* Exact spoken copy.
* Voice direction.
* Sound cue descriptions.
* Frame/timecode synchronization.
* Required stems.
* Audio source and licensing instructions.

Contract E: Final assembly

For editing and post-production.

Output:

* Clip order.
* Source in/out.
* Record in/out.
* Transition configuration.
* Audio cue placement.
* Color grading.
* Titles.
* Subtitles.
* Brand assets.
* Export settings.
* QC requirements.

Every contract must derive from the same approved production baseline.

⸻

18. EXAMPLE COMPILED SHOT INSTRUCTION

This is a proposed structure demonstrating the level of precision required. It is not an approved or externally executed shot.

UNMADE / MANUAL SHOT CONTRACT
PROJECT: UNM-DEMO-001
SCENE: SC01
SHOT: SH03
REVISION: 004
STATUS: DRAFT
FORMAT
5 seconds of finished picture.
24 FPS.
120 timeline frames.
16:9 master framing.
REFERENCES
Attach the approved CAST-01 identity reference.
Attach the approved LOC-01 location reference.
Attach the approved WARDROBE-01 reference.
Attach the approved lighting reference.
Do not substitute character, location or wardrobe references.
NARRATIVE INTENTION
A controlled reaction shot. The comedy comes from
the character's delayed recognition of the situation,
not exaggerated facial expression.
CAST
Use CAST-01 only.
Preserve the approved facial identity, body proportions,
hair, skin texture and wardrobe.
CAMERA
35mm spherical lens.
Super 35 active sensor, exact dimensions defined by
the selected camera recording profile.
Eye-level medium close-up.
Locked camera orientation.
No unrequested reframing.
LIGHTING
Motivated soft window key.
Controlled negative fill.
Natural environmental practicals.
Maintain continuity with SH02.
PERFORMANCE AND TIMING
Frames 0–35:
Character remains composed and observes.
Frames 36–71:
Character notices the interruption.
Minimal eyeline movement.
Frames 72–119:
Hold the reaction.
No exaggerated expression.
EDIT
Hard cut in.
Hard cut out.
The reaction hold must survive the final edit.
AUDIO
Maintain approved room tone.
No music or dialogue during this shot.
Place the approved practical sound cue at frame 72
in the edit, unless separately approved for generation.
NEGATIVE CONSTRAINTS
No identity drift.
No wardrobe mutation.
No invented props.
No unauthorized camera movement.
No added text.
No subtitles baked into picture.
No added music.
No random facial movement.
No artificial beauty-filter skin.
OUTPUT
Return the shot as an individual clip.
Do not assemble an unrelated sequence.
POST
Use the approved source clip in the master edit.
Apply the specified sound cue, grade and transition
through the separate edit/audio manifests.

The actual generated prompt must use real approved reference identifiers and numerical production parameters from the project.

Do not use the demonstration above as a universal template for performance or cinematography.

⸻

19. REVISION AND COMMENT ENGINE

Every amendment must target a stable field.

Example:

{
  "command": "UPDATE_SHOT",
  "shotId": "SC01-SH03",
  "expectedRevision": 4,
  "changes": [
    {
      "path": "/camera/focalLengthMm",
      "oldValue": 35,
      "newValue": 50
    }
  ],
  "reason": "Tighter reaction framing"
}

The backend must:

1. Validate the command.
2. Verify permissions.
3. Check the expected revision.
4. Calculate affected dependencies.
5. Present the proposed impact.
6. Apply the authorized change.
7. Create revision 005.
8. Preserve revision 004.
9. Mark affected approvals stale.
10. Recompile affected prompts.
11. Run MIZAN again.
12. Request only the necessary approvals.

Do not regenerate or invalidate the entire project when an isolated change is sufficient.

Dependency examples

Changed element	Outputs potentially invalidated
Creative concept	Treatment, script, production plan, shots and prompts
Casting identity	Referencing wardrobe, frames, clips and continuity
Wardrobe color	Affected cast appearances and visual references
Location geometry	Blocking, lights, camera paths and frames
Focal length	Framing, camera preview and affected shots
Shot duration	Edit, audio cues, transitions and related prompts
Voiceover wording	VO asset, subtitles and synchronization
Music selection	Music cues, edit timing and rights
Brand asset	Every affected graphic, product reference or final frame

The impact graph must determine the actual affected records.

Every revision requires a visible before/after comparison.

Approved history remains immutable.

⸻

20. LOCKING AND EXPORT

Each locked production package must contain:

* Stable package ID.
* Project revision.
* Script revision.
* PPM revision.
* Scene graph hash.
* Asset manifest hash.
* Edit manifest hash.
* Audio manifest hash.
* Prompt template version.
* Selected provider profile version.
* MIZAN validation receipt.
* Approval records.
* Creation timestamp.
* SHA-256 content hash.

Canonicalize structured JSON consistently before calculating hashes.

Exclude non-content metadata, such as copy-event timestamps, from the reproducible prompt-content hash.

An identical production baseline must produce an identical prompt-content hash.

If the user changes any execution instruction, create a new draft revision and invalidate the applicable lock.

Do not imply that text pasted into an external application is technically immutable. UNMADE locks its authoritative source package. External changes must be recorded through reimport and version comparison.

Export package

UNMADE_PROJECT/
  00_README.md
  01_PROJECT_MANIFEST.json
  02_APPROVED_BRIEF.json
  03_CREATIVE_TREATMENT.pdf
  04_MASTER_PPM.pdf
  05_ASSET_REGISTRY.json
  06_ASSET_PROMPTS/
    CAST/
    LOCATIONS/
    WARDROBE/
    PROPS/
    PRODUCTS/
  07_SHOT_PROMPTS/
    SC01-SH01/
      IMAGE_PROMPT.txt
      VIDEO_PROMPT.txt
      REFERENCES.json
      CONTINUITY.json
      TECHNICAL_SPEC.json
  08_EDIT/
    MASTER_EDIT_MANIFEST.json
    SHOT_LIST.csv
    EDIT_INSTRUCTIONS.md
    TIMELINE.otio
  09_AUDIO/
    VO_SCRIPT.txt
    VO_CUES.json
    SOUND_DESIGN.json
    SFX_CUES.csv
    MUSIC_DIRECTION.md
    SUBTITLES.srt
  10_APPROVALS/
    APPROVAL_LEDGER.json
    MIZAN_VALIDATION.json
    QC_REPORT.md
  11_OUTPUTS/
    IMPORTED_MEDIA_MANIFEST.json
    DELIVERY_MANIFEST.json

OTIO export is required only after an actual valid exporter is implemented and tested.

Files requiring actual approved assets must remain explicitly pending until those assets exist.

⸻

21. MIZAN — PRODUCTION VALIDATION AND FEASIBILITY

MIZAN must operate throughout the workflow, not appear only at final QA.

MIZAN is an independent validation and feasibility layer. It must not override human creative authority or certify its own untested assumptions.

21.1 MIZAN responsibilities

At concept:

* Validate that the concept is executable.
* Identify required assets.
* Assess production complexity.
* Report resource and schedule constraints.
* Identify rights or technical blockers.

At pre-production:

* Validate casting and location availability.
* Check camera and scene measurements.
* Check shot dependencies.
* Check production timing.
* Check continuity requirements.
* Check estimated attempts and resource needs.
* Identify conflicting constraints.

Before prompt lock:

* Validate every prompt against approved source records.
* Validate required reference attachments.
* Check provider compatibility.
* Check timing and output specifications.
* Verify the complete editorial and audio plan.
* Reject invented or unsupported execution instructions.

After media import:

* Inspect actual media.
* Compare against locked production decisions.
* Validate duration, resolution and frame rate.
* Detect continuity differences.
* Identify missing or incorrect audio cues.
* Report corrections.

Before delivery:

* Validate the actual film master.
* Validate the approved edit.
* Validate final picture and sound.
* Verify brand assets.
* Verify usage rights and required approvals.
* Produce a final evidence-backed validation receipt.

21.2 Hard constraints

MIZAN must check:

* Required-field completeness: 100%.
* Required reference resolution: 100%.
* Shot-to-script traceability: 100%.
* Shot-to-edit traceability: 100%.
* Required SOP evidence: 100%.
* Required approval records: 100%.
* Unresolved hard blockers: 0.
* Unauthorized media generation calls: 0.
* Unauthorized external spending: 0.
* Unauthorized published assets: 0.
* Stale dependencies in a locked package: 0.
* Unaccounted timeline frames: 0.

The percentages apply to required applicable fields, not irrelevant optional fields.

21.3 Solver integration

Where a formal solver is used, confirm the actual solver runtime and dependencies before claiming feasibility.

For applicable constraint-solving tasks:

* OPTIMAL: eligible for independent validation.
* FEASIBLE: eligible for independent validation.
* INFEASIBLE: blocked.
* MODEL_INVALID: blocked.
* UNKNOWN: blocked pending resolution.
* ENGINE_NONE: blocked for any solver-dependent claim.
* NOT_TESTED: never treated as a pass.

A successful solver result must still be checked against the original constraints and recorded evidence.

Do not accept an expression equivalent to status !== INFEASIBLE as sufficient proof of feasibility.

Verify the current solver environment, including the required OR-Tools and JSON schema dependencies where applicable.

Do not assume previously reported solver failures remain present or have been resolved without a fresh run.

21.4 Cinematic quality scoring

Proposed review rubric:

Dimension	Weight
Creative intention	10
Cultural and casting authenticity	15
Cinematography	15
Lighting and materials	15
Art direction	10
Identity and spatial continuity	15
Editorial timing	10
Voiceover and sound design	10
Total	100

Proposed thresholds:

* Below 80: revision required.
* 80–89: review candidate.
* 90 and above: eligible for human approval.

The scoring system requires approval and calibration.

A score cannot override a hard-gate failure.

Artistic judgement must be supported by reviewer notes. It is not equivalent to an objectively measured physical result.

21.5 MIZAN receipt

{
  "validationId": "MZ-VAL-ID",
  "artifactId": "PROMPT-PACK-ID",
  "artifactRevision": 5,
  "artifactHash": null,
  "validatorVersion": "TO_BE_RESOLVED",
  "hardGateStatus": "NOT_TESTED",
  "solverStatus": "NOT_TESTED",
  "cinematicScore": null,
  "blockingIssues": [],
  "warnings": [],
  "affectedShotIds": [],
  "evidenceReferences": [],
  "humanApproval": "PENDING"
}

Never populate a PASS result or score without actual validation.

⸻

22. RACI AND AGENT RESPONSIBILITIES

Resolve agent assignments against the existing authorized roster.

Proposed responsibility structure:

Role	Responsibility
HAMZA	Workflow orchestration and user interaction
Karsa	System architecture, production structure and integration
El Generator	Prompt compilation and execution-package preparation
MIZAN	Feasibility, constraints, continuity and technical validation
Bilal	Research and source evidence
Creative team	Concept, narrative and treatment
Director	Creative decisions and artistic approval
Cinematographer	Camera, lenses, framing and lighting intention
Production designer	Locations, materials, wardrobe and props
Editor	Shot timing and assembly
Sound team	VO, dialogue, Foley, SFX, music and mix
Grandy	Independent audit and release verification
39 / authorized owner	Material approvals, execution authorization and release

These are role-level proposals, not new assignments to named people.

MIZAN should collaborate with the production agents through structured validation requests and responses.

Grandy independently audits the evidence. MIZAN does not certify its own artistic judgement as final approval.

⸻

23. MASTER PPM AND PRODUCTION OUTPUTS

Preserve the existing approved 42-page PPM template contract.

Required reference documents include:

* UNMADE Master PPM v02 design master.
* PPM v02 field map.
* PPM template guide.
* Existing approved production SOPs.

Existing documented design requirements:

* 42-page base template.
* 1440×810 design canvas.
* 16:9 presentation.
* 2.39:1 board-frame elements where specified.
* Approved Ghaliya styling.
* Stable field tokens.
* Approved dynamic shooting-board pagination rules.
* Internal owner review before client release.

Do not replace the template with a generic presentation.

Detailed operational generation prompts remain separate from client-facing material.

The PPM must reference the exact approved shooting board, cast, location and edit manifest versions.

Maintain the four UNMADE output surfaces:

Output 01 — Concepts

Approved concept routes, creative direction and treatment.

Output 02 — Production Book

Casting, locations, art direction, cinematography, shooting board, PPM, RACI, SOPs and production planning.

Output 03 — Shots for Approval

Locked prompt contracts, externally executed shots, actual media, revisions and continuity validation.

Output 04 — Finished Film

Actual assembled film, sound, grading, captions, final QC and delivery evidence.

A prompt package alone must never mark Output 04 as completed.

⸻

24. BACKEND DATA MODEL AND API CONTRACTS

Implement normalized records for:

projects
workflow_steps
step_dependencies
sop_versions
raci_assignments
creative_routes
production_dna
scene_entities
asset_registry
cast_registry
camera_profiles
lighting_recipes
material_registry
scripts
shots
shot_revisions
edit_tracks
edit_segments
audio_cues
prompt_templates
prompt_packages
prompt_package_items
approvals
validation_receipts
imported_outputs
delivery_manifests
audit_events

Use the existing backend conventions where available.

Proposed API surface:

GET  /api/projects/:id/workflow
GET  /api/projects/:id/scene
POST /api/projects/:id/commands
GET  /api/projects/:id/revisions
POST /api/projects/:id/validate
POST /api/projects/:id/prompt-packages/compile
POST /api/prompt-packages/:id/lock
GET  /api/prompt-packages/:id
GET  /api/prompt-packages/:id/export
POST /api/prompt-packages/:id/copy-events
POST /api/projects/:id/outputs/import
POST /api/outputs/:id/review
POST /api/approvals
GET  /api/projects/:id/audit

These are proposed route contracts. Reuse compatible existing APIs instead of creating duplicate endpoints.

Security and consistency

* Server-side permission checks.
* Project-scoped access controls.
* Transactional revision updates.
* Optimistic concurrency control.
* Idempotency for mutation requests.
* Immutable approval events.
* File validation.
* Asset hash verification.
* No provider API secrets in browser code.
* No arbitrary path access.
* No unapproved external URL fetching.
* No executable instructions accepted from imported media metadata.

The Copy button must not expose authentication credentials, private API tokens, unrelated project data or restricted assets.

⸻

25. USER EXPERIENCE

The application must remain spatial, tactile, cinematic and mobile-first.

The user should see a clear sequence:

DESIGN
SIMULATE
REVIEW
LOCK
COPY
EXECUTE EXTERNALLY
IMPORT
VALIDATE
APPROVE
DELIVER

The primary CTA changes according to the actual workflow state.

Examples:

* If the brief is incomplete: Complete Brief.
* If casting is missing: Choose Cast.
* If the scene is ready: Review Camera.
* If the PPM is ready: Review Production Plan.
* If MIZAN finds a conflict: Resolve Issues.
* If the package is approved: Copy Locked Prompt.
* If copied: Import External Output.
* If an imported clip fails QC: Review Corrections.
* If complete: Review Final Film.

Never display inactive or irrelevant dashboards.

Maintain:

* Persistent approved brand mark.
* Integrated camera monitor.
* One contextual inspector.
* One clear recommended next action.
* Accessible onboarding.
* Keyboard shortcuts.
* Spatial selection.
* Native EN/AR switching.
* Proper Arabic RTL.
* LTR isolation for technical numbers and identifiers.

⸻

26. PERFORMANCE AND NUMERICAL TARGETS

These are proposed initial budgets for validation, not achieved performance measurements.

Metric	Phone	Tablet	Desktop
Initial DPR cap	1.25	1.5	2.0
Visible triangles	200K	500K	1M
Draw-call target	100	175	300
Active shadow-casting lights	1	2	3
Shadow map starting resolution	1024	1024	2048
p50 frame time	≤33.3ms	≤33.3ms	≤16.7ms
p95 frame time	≤40ms	≤40ms	≤25ms
p99 frame time	≤66.7ms	≤66.7ms	≤50ms
Horizontal overflow	0	0	0
Uncaught critical JS errors	0	0	0

Reduce rendering cost before reducing interaction accuracy.

Never compromise timeline precision, approved scene transforms, continuity, SOP state or authorization to achieve a higher frame rate.

Use adaptive quality based on measured frame times. Introduce hysteresis so the renderer does not oscillate between quality levels.

No 60 FPS guarantee without measured evidence.

⸻

27. ACCEPTANCE TESTS

Test at minimum:

* Desktop 1440×900.
* Mobile 390×844.
* Tablet 1024×1366.
* English LTR.
* Arabic RTL.
* Mouse and keyboard.
* Touch.
* Actual hardware-accelerated rendering.

Run the following end-to-end tests:

Test	Required result
Brief revision	Affected dependencies become stale
Unauthorized approval	Rejected
Cast substitution	Referencing shots require review
Lens change	Live camera and prompt update
Material change	Scene and affected visual instructions update
Lighting recipe	Actual light parameters change
Timeline duration change	Audio and edit dependencies recalculate
Voiceover revision	Timed copy and dependent outputs invalidate
Transition change	Source-handle requirements are rechecked
Prompt compilation	Same inputs yield identical content hash
Prompt lock	Missing dependencies prevent locking
Prompt copy	Exact locked text copied
Manual execution	No external generation calls occur
Output import	Actual file is linked to exact shot revision
MIZAN failure	Package or release is blocked
Final export	Package contents and hashes verify
Language switch	No broken layout or Arabic shaping
Play scene	Active production camera shows actual scene
Session recovery	Project and approved revisions remain intact

For performance tests record:

* Browser and version.
* Device and GPU.
* Renderer backend.
* Scene asset count.
* Visible triangles.
* Draw calls.
* Texture memory estimates.
* Shadow configuration.
* p50/p95/p99 frame times.
* Dropped frames.
* Test duration.
* Fallback status.

Use at least a 10-second warm-up and 30-second measured interaction period per representative scenario, with three repeated runs where feasible.

Report unrun tests as NOT_TESTED.

⸻

28. IMPLEMENTATION ORDER

P0 — Foundation and workflow integrity

1. Audit current source and canonical workflow.
2. Resolve station/dependency conflicts.
3. Establish unified project and revision model.
4. Implement manual-execution policy.
5. Implement approval and dependency state machine.
6. Integrate MIZAN validation.
7. Implement deterministic prompt compilation.

P0 — Complete cinematic contract

8. Implement locked cast and asset references.
9. Implement cinematography and lighting contracts.
10. Implement frame-accurate shooting board.
11. Implement edit and transition manifest.
12. Implement timed VO and dialogue.
13. Implement sound design, Foley and SFX.
14. Implement complete prompt package export.

P1 — Spatial experience

15. Stabilize the actual Three.js renderer.
16. Implement integrated camera monitor.
17. Implement contextual inspectors.
18. Validate realistic 3D assets.
19. Optimize rendering and media lifecycle.
20. Complete bilingual and mobile QA.

P1 — External execution and review

21. Import actual generated media.
22. Validate externally produced assets.
23. Implement selective shot revisions.
24. Complete PPM and production output assembly.
25. Validate final film delivery.

⸻

29. DEFINITION OF DONE

Every completed task must report:

* Task ID.
* Changed source files.
* Before/after behavior.
* Exact implementation status.
* Test evidence.
* Known limitations.
* MIZAN validation status.
* Grandy audit status.
* Remaining blockers.
* Rollback method.

Distinguish:

PROPOSED
IMPLEMENTED
TESTED
APPROVED
RELEASED

Do not claim that a system is complete because the interface exists.

Do not push to GitHub, merge, deploy, publish, send external media or modify live environments without independent authorization.

Preserve the existing source and approved project data.

⸻

30. FINAL PRODUCT RULE

UNMADE is not finished when it creates a prompt.

UNMADE is successful when the entire production has been understood, designed, measured, planned and validated to the point that the human can execute it without guessing.

The prompt package is the portable, executable expression of that intelligence.

MIZAN ensures the package is coherent.

The director determines whether the film is right.

HAMZA preserves the entire journey.

More time making. Less time managing.
