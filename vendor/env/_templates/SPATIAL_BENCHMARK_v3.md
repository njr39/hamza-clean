SPATIAL & THREE.JS BENCHMARK SPECIFICATION v3.0 — bound 25 Nov 2026 (39), private preview
How this file is applied on the HAMZA stage (these notes win where the spec and the locked rulings disagree):
- Ruling 1 (locked palette) stands for the stage UI: scrims use the locked surface rgba(20,38,50,.88) and the ice line rgba(180,221,255,.22), not rgba(10,12,16,.78) with a white hairline. Contrast is still measured (WCAG AA 4.5:1 text, 3:1 large/UI). Inside worlds, the open-environment rule applies.
- Ruling 6 (r128 only, no second runtime, licence + version + global-collision check before any dependency) governs every repository below. References stay links until a specific need passes those checks. Lesson of 25 Nov: GSAP 3 overwrote the stage global "Elastic" and froze dragging.
- Tone mapping: ACES with exposure 1.0. sRGBEncoding changes built-in materials but not the stage's custom shaders (Banna, v1.37 note in 02-scene.js); switching it needs a per-world visual check first and is not applied blindly.
- Hand pipeline: hands.js already runs a One Euro filter on all 21 landmarks (minCutoff 1.0, dCutoff 1.0, beta 0.007 scaled to screen units). Rigged GLB hands are prototyped on an isolated page before replacing the gloves.
- Performance gate first: nothing heavy (HDRI, CubeCamera, extra render targets, force graph) is added to the interactive stage while it runs under 45 fps.

MANDATORY SPATIAL & THREE.JS BENCHMARK SPECIFICATION (v3.0 — EXHAUSTIVE EDITION)
This specification defines the complete, non-negotiable technical, architectural, visual, and hand-tracking standards for all spatial environments, 3D offices, data visualizations, and interactive interfaces. Every URL, package, shader pattern, material parameter, and execution gate listed below is mandatory for Claude and all autonomous build agents.
1. CORE ENGINE, RUNTIME & GLOBAL NAMESPACE LOCKS
 * Primary Runtime Version: Lock all 3D scene compilation exclusively to Three.js r128 (three.min.js / ES module equivalent locked to r128).
 * Zero Secondary Runtimes: Do not inject React Three Fiber (@react-three/fiber), Babylon.js, A-Frame, PlayCanvas, Spline runtimes, or mixed Three.js versions (e.g., r150+, r185) into the same execution context unless running an isolated shader/TSL pattern explicitly transpiled down to r128 ShaderMaterial / MeshStandardMaterial equivalents.
 * Namespace Isolation: Zero global window.THREE collisions. All helper modules (OrbitControls, GLTFLoader, RGBELoader, CSS3DRenderer, EffectComposer) must bind cleanly to the single locked r128 instance.
 * Memory & Draw-Call Budget:
   * Dispose all geometries (geometry.dispose()), materials (material.dispose()), textures (texture.dispose()), and off-screen WebGLRenderTarget instances on scene teardown or view switch.
   * Cap active real-time shadow-casting lights to \le 2 per scene; bake static ambient occlusion and bounce light into the HDRI or lightmaps.
   * Target locked 60 FPS on mid-tier discrete and Apple Silicon GPUs (renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))).
2. PHYSICALLY BASED RENDERING (PBR), LIGHTING & UI CONTRAST GATES
A. Material Calibration (MeshStandardMaterial / MeshPhysicalMaterial)
 * Default Architectural & Object Surfaces:
   * roughness: 0.35 (range 0.28 - 0.42 for satin metals, coated plastics, architectural concrete, and matte glass; never use raw 0.0 mirror roughness or 1.0 chalk roughness unless physically justified).
   * metalness: 0.10 (range 0.05 - 0.15 for dielectric architectural surfaces; 0.85 - 0.95 strictly reserved for true metallic trim and hardware).
   * envMapIntensity: 0.85 - 1.15 calibrated to prevent blown-out specular highlights.
 * Normal & Micro-Surface Detail: Apply tangent-space normal maps (normalScale: new THREE.Vector2(0.5, 0.5)) and subtle roughness maps so light reacts realistically across curved surfaces and beveled edges.
B. Lighting Rig Architecture
 * Single Master HDRI Environment: Load one equirectangular .hdr environment map via RGBELoader + PMREMGenerator assigned to scene.environment for physically accurate diffuse irradiance and specular reflections.
 * Subtle Rim Lighting: Pair the HDRI with one low-intensity directional or spot rim light (intensity: 0.4 - 0.8, cool or warm accent tint) positioned at a grazing angle (135^\circ - 160^\circ off-axis from the primary camera) to separate foreground geometry and rigged hands from dark backgrounds.
 * Tone Mapping & Color Space:
   * renderer.outputEncoding = THREE.sRGBEncoding (r128 standard).
   * renderer.toneMapping = THREE.ACESFilmicToneMapping.
   * renderer.toneMappingExposure = 1.0.
C. Spatial HUD & Typography Contrast Gates
 * WCAG AA Compliance: All floating 2D/CSS3D HUD cards, dark glass scrims, telemetry readouts, and navigation labels must enforce a minimum contrast ratio of 4.5:1 for body text and 3.0:1 for large headers/icons.
 * Scrim Calibration: Dark translucent panels must use rgba(10, 12, 16, 0.78) or darker with backdrop-filter: blur(12px) and a 1px solid rgba(255, 255, 255, 0.12) hairline border so text remains legible against bright 3D geometry behind it.
3. HAND-TRACKING, SKELETAL RIGGING & SMOOTHING PIPELINE
All embodied hand interactions and spatial manipulation systems must adhere to the following verified architecture and repositories:
A. Verified Hand-Rigging & Tracking Repositories
 * MediaPipe Skeletal Rigging Module (bandinopla/three-mediapipe-rig):
   * URL: [https://github.com/bandinopla/three-mediapipe-rig](https://github.com/bandinopla/three-mediapipe-rig)
   * Architecture: Maps MediaPipe Tasks Vision (@mediapipe/tasks-vision) landmarks directly onto a Three.js SkinnedMesh armature using a configurable BoneMap (handL, handR, index1L–index3L, middle1L–middle3L, ring1L–ring3L, pinky1L–pinky3L, thumb1L–thumb3L, and mirrored R chains).
   * Implementation Rule: Bind rigged GLB hand armatures via tracker.bind(rig) and update bone quaternions inside the main render loop using frame delta interpolation so fingers articulate smoothly without joint twisting or gimbal lock.
 * WebXR Hand Input Profiles & Mesh Rigging (three.js webxr_vr_handinput_profiles):
   * URL: [https://github.com/code4fukui/three.js_examples/blob/main/webxr_vr_handinput_profiles.html](https://github.com/code4fukui/three.js_examples/blob/main/webxr_vr_handinput_profiles.html)
   * Reference Wrapper: [https://github.com/Physicslibrary/Threejs-VR-Hand-Input](https://github.com/Physicslibrary/Threejs-VR-Hand-Input)
   * Architecture: Uses XRHandModelFactory (@webxr-input-profiles/assets) to load official anatomical rigged hand GLB meshes (handModelFactory.createHandModel(hand, 'mesh')) with 25 articulated WebXR joint spaces and pinch/grab event listeners (pinchstart, pinchend).
   * Implementation Rule: Use official WebXR rigged hand GLB topology as the canonical mesh standard—never substitute floating debug cubes or disconnected spheres in production scenes.
 * Real-Time MediaPipe Hand-to-Three.js Gesture & Mesh Controllers:
   * Browser-Native Gesture Pipeline: [https://github.com/collidingScopes/threejs-handtracking-101](https://github.com/collidingScopes/threejs-handtracking-101)
   * Rigged 3D Hand Model Landmark Bridge: [https://github.com/Shrinidhi857/RightHandController](https://github.com/Shrinidhi857/RightHandController)
   * Implementation Rule: Map the 21 MediaPipe hand landmarks (0: WRIST, 1-4: THUMB, 5-8: INDEX, 9-12: MIDDLE, 13-16: RING, 17-20: PINKY) into local bone-space rotations on a solid rigged GLB hand mesh, supporting simultaneous dual-hand (Left / Right) tracking, thumb-index pinch detection (distance < 0.035m), and raycast hover selection.
B. Signal Smoothing & Anti-Jitter (OneEuroFilter)
 * Mandatory Landmark Filtering: Raw 21-point MediaPipe coordinates contain high-frequency webcam sensor jitter. Every landmark vector (x, y, z) and derived bone quaternion must pass through a 1€ Filter (OneEuroFilter) before driving GLB bone transforms:
   * minCutoff: 1.0 (eliminates micro-tremor when the hand is held steady in mid-air).
   * beta: 0.007 (eliminates rotational/positional lag during rapid hand flicks and spatial grabs).
   * dCutoff: 1.0 (derivative cutoff frequency).
4. TECHNICAL MECHANICS & SHADER BENCHMARK SUITE
Agents must inspect and replicate the exact geometry, camera, and buffer patterns from these verified technical references:
A. Parametric WebGPU / TSL Ribbon & Scroll-Reactive Mesh Deformation
 * WebGPU Ribbon Carousel (by aengel / Mesh3D):
   * URL: [https://mesh3d.gallery/website/webgpu-ribbon-carousel](https://mesh3d.gallery/website/webgpu-ribbon-carousel)
   * Technical Breakdown: An endless media carousel mapped onto a single continuous parametric ribbon mesh against a dark minimal void. The ribbon bends simultaneously across three curvature axes (X, Y, Z torsion/arc), and its vertex curvature amplitude dynamically scales with scroll velocity (bowing deeper as scroll speed increases). Media frames sit on a calibrated PBR surface with velocity-driven motion/directional blur and support direct pointer drag-to-steer.
   * r128 Translation Rule: In Three.js r128, implement this via a high-segment PlaneGeometry or TubeGeometry driven by a custom onBeforeCompile vertex shader uniform (uScrollVelocity, uCurveX, uCurveY, uCurveZ) paired with an exponential inertia damping loop (velocity *= 0.92).
B. Dynamic BufferGeometry & Real-Time Particle Networks
 * Three.js WebGL BufferGeometry Drawrange:
   * URL: [https://threejs.org/examples/webgl_buffergeometry_drawrange.html](https://threejs.org/examples/webgl_buffergeometry_drawrange.html)
   * Technical Breakdown: Pre-allocates fixed-size Float32Array position and color buffers (setUsage(THREE.DynamicDrawUsage)) for N moving nodes and N^2 potential connecting segments, updating geometry.setDrawRange(0, vertexCount) every frame without garbage-collection spikes.
   * Use Case: Ambient spatial intelligence fields, neural connection backdrops, and proximity-based node linking inside 3D offices.
C. Spatial DOM & 3D Matrix Layout Transitions
 * Three.js CSS3D Periodic Table:
   * URL: [https://threejs.org/examples/css3d_periodictable.html](https://threejs.org/examples/css3d_periodictable.html)
   * Technical Breakdown: Projects crisp, hardware-accelerated HTML/DOM cards into 3D world coordinates via CSS3DRenderer and tweens their Object3D position/rotation matrices smoothly between Table (Grid), Sphere, Helix, and Depth-Stack formations.
   * Use Case: Interactive document walls, agent task boards, media libraries, and modular spatial workspaces where crisp text legibility is critical.
D. Camera Systems, Reflections & Off-Screen Render Targets
 * Three.js Visual Guide — Master Index:
   * URL: [https://neuralpixelgames.github.io/threejs-visual-guide/demos/](https://neuralpixelgames.github.io/threejs-visual-guide/demos/)
   * Scope: Canonical interactive reference for compute/particle behavior, UV mapping, tangent normal maps, cube-texture skyboxes, video textures, and parent-child Object3D transform hierarchies.
 * Three.js Visual Guide — Orthographic Camera:
   * URL: [https://neuralpixelgames.github.io/threejs-visual-guide/demos/cameras/orthographic.html](https://neuralpixelgames.github.io/threejs-visual-guide/demos/cameras/orthographic.html)
   * Technical Breakdown: Calibrated OrthographicCamera frustum (left, right, top, bottom locked to viewport aspect ratio) eliminating perspective foreshortening.
   * Use Case: Isometric 3D office floorplans, architectural cutaways, tactical spatial maps, and CAD-precision UI layouts.
 * Three.js Visual Guide — CubeCamera Real-Time Reflections:
   * URL: [https://neuralpixelgames.github.io/threejs-visual-guide/demos/cameras/cube.html](https://neuralpixelgames.github.io/threejs-visual-guide/demos/cameras/cube.html)
   * Technical Breakdown: Uses WebGLCubeRenderTarget + CubeCamera to capture dynamic 6-face environment maps of surrounding scene objects onto glossy PBR spheres, glass partitions, and metallic desk surfaces.
 * Three.js Visual Guide — Render Targets (Scene-in-a-TV / Portals):
   * URL: [https://neuralpixelgames.github.io/threejs-visual-guide/demos/renderer/render-targets.html](https://neuralpixelgames.github.io/threejs-visual-guide/demos/renderer/render-targets.html)
   * Technical Breakdown: Renders a secondary camera or sub-scene into an off-screen WebGLRenderTarget and binds renderTarget.texture onto the map / emissiveMap of an in-world screen mesh.
   * Use Case: Live in-office monitors, security camera feeds, spatial portals, and picture-in-picture agent previews.
E. High-Density 3D Force-Directed Graph Topologies
 * Vasturiano 3D Force-Directed Graph (Large Graph Benchmark):
   * URL: [https://vasturiano.github.io/3d-force-graph/example/large-graph/](https://vasturiano.github.io/3d-force-graph/example/large-graph/)
   * Technical Breakdown: WebGL-instanced node spheres and batched link lines driven by d3-force-3d physics simulation, supporting smooth camera fly-to-node focus, raycast hover tooltips, and thousands of simultaneous nodes at 60 FPS.
   * Use Case: Knowledge graphs, multi-agent dependency maps, and organizational memory constellations.
5. PRODUCTION VISUAL & SPATIAL ENVIRONMENT BENCHMARKS
When designing spatial rooms, offices, interactive galleries, and web experiences, agents must replicate the camera damping, lighting atmosphere, spatial pacing, and micro-interaction polish of these 17 production benchmarks curated from Mesh3D Gallery ([https://mesh3d.gallery/websites](https://mesh3d.gallery/websites)):
Group A: Spatial Architecture, 3D Offices & World-Building
 * A Day (Daiki Fujita): [https://aday.daikifujita.com/?utm_source=mesh3d.gallery&utm_medium=referral](https://aday.daikifujita.com/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Atmospheric environmental storytelling, natural daylight/shadow gradients, grounded architectural scale, and calm camera glide transitions.
 * Believin AI: [https://believin.ai/?utm_source=mesh3d.gallery&utm_medium=referral](https://believin.ai/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Futuristic spatial sanctuary layout, clean depth hierarchy, glowing focal anchors, and seamless UI-to-3D viewport integration.
 * Aphelion: [https://aphelion-seven.vercel.app/?utm_source=mesh3d.gallery&utm_medium=referral](https://aphelion-seven.vercel.app/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: High-precision spatial HUD telemetry, dark-mode sci-fi/architectural contrast, orbital camera constraints, and interactive spatial waypoints.
 * Arc Marumo: [https://www.arcmarumo.com/?utm_source=mesh3d.gallery&utm_medium=referral](https://www.arcmarumo.com/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Minimalist gallery architecture, tactile surface materiality, balanced negative space, and effortless scroll-linked spatial progression.
Group B: Interactive Galleries, Carousels & Spatial Media
 * Midnight Video (Cuchillo): [https://midnightvideo.cuchillo.rocks/?utm_source=mesh3d.gallery&utm_medium=referral](https://midnightvideo.cuchillo.rocks/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Dark-room cinematic lighting, spatial video plane arrangement, kinetic scroll inertia, and high-contrast overlay typography.
 * Aura Underground (Aura Vinyl): [https://underground.auravinyl.com/?utm_source=mesh3d.gallery&utm_medium=referral](https://underground.auravinyl.com/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Tactile 3D physical artifacts (vinyl/sleeves), realistic specular reflections, interactive inspection rotation, and moody club/studio lighting.
 * Mirages (nrly): [https://mirages.nrly.fun/?utm_source=mesh3d.gallery&utm_medium=referral](https://mirages.nrly.fun/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Custom GLSL post-processing, refraction/distortion shaders, atmospheric fog depth, and fluid cursor-reactive displacement.
 * 31 for 31: [https://www.31-for-31.com/?utm_source=mesh3d.gallery&utm_medium=referral](https://www.31-for-31.com/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Structured multi-item 3D showcase grid, snappy camera focus states, and consistent visual rhythm across 31 distinct spatial vignettes.
Group C: WebGL Studios, Tactile Systems & Spatial Micro-Interactions
 * Hypernuclear: [https://hypernuclear.com/?utm_source=mesh3d.gallery&utm_medium=referral](https://hypernuclear.com/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: High-energy shader precision, crisp geometric typography lockups, and responsive pointer-driven spatial parallax.
 * DSGN by HL: [https://dsgnbyhl.com/en/?utm_source=mesh3d.gallery&utm_medium=referral](https://dsgnbyhl.com/en/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Editorial spatial layout, refined ease-out motion curves, and seamless transitions between 2D DOM grids and 3D focal objects.
 * Think Big Studio: [https://thinkbigstudio.com.au/?utm_source=mesh3d.gallery&utm_medium=referral](https://thinkbigstudio.com.au/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Bold 3D staging, studio-grade rim lighting, interactive object hover states, and clear visual hierarchy.
 * Digital Panda: [https://www.digitalpanda.com/?utm_source=mesh3d.gallery&utm_medium=referral](https://www.digitalpanda.com/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Stylized PBR character/environment polish, smooth scroll-choreographed camera paths, and playful yet controlled physics feedback.
 * Vera Sfawaz: [https://www.verasfawaz.com/?utm_source=mesh3d.gallery&utm_medium=referral](https://www.verasfawaz.com/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Bespoke spatial portfolio pacing, delicate lighting balance, and unobtrusive navigation chrome.
 * Priyal Khatri: [https://priyal-khatri-theta.vercel.app/?utm_source=mesh3d.gallery&utm_medium=referral](https://priyal-khatri-theta.vercel.app/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Clean interactive WebGL canvas framing, responsive viewport scaling, and fast initial asset hydration.
 * Felix Rieseberg: [https://felixrieseberg.com/?utm_source=mesh3d.gallery&utm_medium=referral](https://felixrieseberg.com/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Tactile desktop/hardware-inspired 3D skeuomorphism, crisp interactive controls, and zero-latency input response.
 * Josh Puckett: [https://joshpuckett.me/?utm_source=mesh3d.gallery&utm_medium=referral](https://joshpuckett.me/?utm_source=mesh3d.gallery&utm_medium=referral)
   * Benchmark Focus: Spatial interface craft, spring-physics micro-interactions, and ultra-clean minimal chrome.
 * Master Gallery Index: [https://mesh3d.gallery/websites](https://mesh3d.gallery/websites)
   * Benchmark Focus: Primary discovery directory for verifying emerging WebGL/Three.js spatial patterns.
6. COPY-PASTE SYSTEM PROMPT FOR CLAUDE & BUILD AGENTS
## MANDATORY SPATIAL & THREE.JS BENCHMARK SPECIFICATION
You are building production 3D spatial environments, interactive offices, and WebGL interfaces. Adhere strictly to every rule below:

1. **ENGINE & RUNTIME LOCK:**
   - Use **Three.js r128** exclusively. Zero secondary 3D runtimes (no R3F, Babylon, A-Frame, or mixed Three.js versions) and zero global namespace collisions.
   - Enforce strict GPU memory disposal (`geometry`, `material`, `texture`, `WebGLRenderTarget`) and cap pixel ratio at `Math.min(window.devicePixelRatio, 2)`.

2. **PBR MATERIALS, LIGHTING & CONTRAST GATES:**
   - Default PBR calibration: `roughness: 0.35`, `metalness: 0.10` (`MeshStandardMaterial` / `MeshPhysicalMaterial`).
   - Lighting: Single equirectangular HDRI (`RGBELoader` + `PMREMGenerator`) + one subtle off-axis directional/spot rim light (`intensity: 0.4–0.8`). Use `ACESFilmicToneMapping` and `sRGBEncoding`.
   - UI Scrims: Enforce **WCAG AA contrast** ($\ge 4.5:1$ text, $\ge 3.0:1$ UI controls) over dark translucent panels (`rgba(10, 12, 16, 0.78)`, `backdrop-filter: blur(12px)`).

3. **HAND TRACKING & SKELETAL RIGGING PIPELINE:**
   - Map **MediaPipe 21 hand landmarks** onto solid rigged GLB hand armatures (`bandinopla/three-mediapipe-rig` bone-mapping convention & `@webxr-input-profiles/assets` `XRHandModelFactory` mesh topology; reference `collidingScopes/threejs-handtracking-101` & `Shrinidhi857/RightHandController`).
   - Filter all raw 3D joint positions and bone quaternions through a **1€ Filter (`OneEuroFilter`)** (`minCutoff: 1.0`, `beta: 0.007`, `dCutoff: 1.0`) to eliminate sensor jitter while preserving fast-motion responsiveness.

4. **TECHNICAL SHADER & GEOMETRY BENCHMARKS:**
   - **Parametric Ribbon Carousels:** Replicate `mesh3d.gallery/website/webgpu-ribbon-carousel` — endless single-ribbon geometry bending across 3 curvature axes with scroll-velocity-reactive bowing, PBR surface response, and drag-to-steer inertia.
   - **Particle Networks:** Replicate `threejs.org/examples/webgl_buffergeometry_drawrange.html` using pre-allocated `DynamicDrawUsage` `BufferGeometry` and `setDrawRange()`.
   - **3D Spatial DOM Panels:** Replicate `threejs.org/examples/css3d_periodictable.html` for smooth matrix transitions (Grid, Sphere, Helix) of crisp HTML/CSS3D cards.
   - **Cameras, Reflections & Portals:** Replicate `neuralpixelgames.github.io/threejs-visual-guide/demos/` (`cameras/orthographic.html`, `cameras/cube.html`, `renderer/render-targets.html`) for isometric office views, live `CubeCamera` reflections, and off-screen `WebGLRenderTarget` monitors.
   - **Large Node Graphs:** Replicate `vasturiano.github.io/3d-force-graph/example/large-graph/` for instanced 3D force-directed knowledge/agent networks.

5. **PRODUCTION SPATIAL & AESTHETIC BENCHMARKS:**
   - Match the spatial lighting, camera damping, tactile hover physics, and environmental storytelling of `mesh3d.gallery/websites` and the 16 locked reference builds (`aday.daikifujita.com`, `believin.ai`, `aphelion-seven.vercel.app`, `arcmarumo.com`, `midnightvideo.cuchillo.rocks`, `underground.auravinyl.com`, `mirages.nrly.fun`, `31-for-31.com`, `hypernuclear.com`, `dsgnbyhl.com/en/`, `thinkbigstudio.com.au`, `digitalpanda.com`, `verasfawaz.com`, `priyal-khatri-theta.vercel.app`, `felixrieseberg.com`, `joshpuckett.me`).

