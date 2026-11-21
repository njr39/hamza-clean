# SPATIAL VISUAL & SHADER REGISTRY (shared KB, BN + WS)
Created 19 Nov 2026 by Tarek's standing order. Source of truth for spatial topologies, cameras, lighting, materials and post-processing. Reference-only: rebuild the mechanics in our own code; never copy a brand name, logo or literal source. Locked Hamza palette holds: #F4F7FB, #5EE1FF, #89CFF0, #B4DDFF, #E6F6FF on Void Black / Deep Obsidian-Slate.
Status of entries: URLs supplied by Tarek. Mechanics below are taken from his brief and the titles of the pages; none of the 8 pages was opened or re-verified by Banna in this pass. Treat parameter ranges as his stated targets, not measured values.

## A. Spatial topologies and node networks
| # | Name | URL | Use for | Key mechanics |
|---|------|-----|---------|---------------|
| 1 | Force-Directed Neural Graph | https://vasturiano.github.io/3d-force-graph/example/large-graph/ | Live agent-network physics, gravity-balanced clusters, organic drift, rotate/zoom/pan | Force simulation with elastic link tethers; orbit controls |
| 2 | Dynamic BufferGeometry Neural Tethers | https://threejs.org/examples/webgl_buffergeometry_drawrange.html | Real-time distance-based lines between active agents/nodes | BufferGeometry + setDrawRange; per-frame distance test sets visible segments |
| 3 | Morphing Spatial Layouts | https://threejs.org/examples/css3d_periodictable.html | Animated transitions Sphere / Helical Tower / Stacked Z-Depth Grid / Table | Precomputed target positions per layout; tween each object to its target (gsap) |

## B. Cameras and multi-scene rendering
| # | Name | URL | Use for | Key mechanics |
|---|------|-----|---------|---------------|
| 4 | Render Targets | https://neuralpixelgames.github.io/threejs-visual-guide/demos/renderer/render-targets.html | Secondary 3D worlds / live agent previews on textures inside the main scene | WebGLRenderTarget 512x512 to 2048x2048; render secondary scene to RT, map texture to a panel |
| 5 | Cube Camera | https://neuralpixelgames.github.io/threejs-visual-guide/demos/cameras/cube.html | Real-time 6-face reflections on obsidian glass, metallic cores | CubeCamera + WebGLCubeRenderTarget to envMap; calibrate roughness / metalness |
| 6 | Perspective / Orthographic switching | https://neuralpixelgames.github.io/threejs-visual-guide/demos/cameras/orthographic.html | Cinematic perspective (custom FOV) vs architectural/isometric ortho | Swap or blend cameras; match frustum to the perspective view height at the focus distance to avoid a jump |

## C. Photoreal lighting, WebGPU and post-processing
| # | Name | URL | Use for |
|---|------|-----|---------|
| 7 | Lumen Decor Studio | https://mesh3d.gallery/experiment/lumen-decor-studio-interactive-interior-lighting-with-webgpu-three-js | Real-time directional light/shadow sweeps, interactive material switching, live post-FX at photoreal quality |
| 8 | Three.js Interactive Visual Guide (master) | https://neuralpixelgames.github.io/threejs-visual-guide/demos/ | Master spec, see below |

Master spec (entry 8):
- Renderer: ACES / AgX tone mapping, PCFSoft / VSM shadows, HDR environment maps, WebGPU and TSL compute shaders.
- EffectComposer passes: Selective Bloom (threshold, strength, radius), SSAO, Depth of Field (cinematic bokeh), Film Grain, Hover/Click Outlines, Color Grading, Motion Blur, God Rays, Chromatic Aberration.

## Engine constraint (our stack)
The stage environments run three.js r128 (ctx.THREE) with no import step. Libraries come through ctx.need (vendor/lib/three-r128). r128 has ACESFilmicToneMapping but no AgX, and no WebGPU/TSL: AgX and WebGPU are targets for a later engine upgrade, flagged, not assumed present. EffectComposer, UnrealBloomPass, SSAOPass, BokehPass, FilmPass, OutlinePass, ShaderPass live under three-r128/postprocessing and /shaders if vendored; check the path exists before relying on it.

## Verification pass (19 Nov 2026, Banna)
All 8 URLs were fetched. The pages are JavaScript-rendered, so only titles, captions and menus came back; no source code. Detail version with per-entry evidence: workspace/BN_spatial_registry/SPATIAL_VISUAL_SHADER_REGISTRY.md.
- 1 force-graph: page returned empty. Mechanics stay unverified.
- 2 drawRange: title only. setDrawRange(0, 2 * visibleSegments) on LineSegments, keep count even (three.js API, not page text).
- 3 periodic table: page shows four buttons TABLE, SPHERE, HELIX, GRID. It uses CSS3DRenderer and TWEEN in the original; we rebuild with gsap.
- 4 render targets: page says a second scene is drawn to a texture shown on in-scene screens. Size not stated; 512 to 2048 is Tarek's target.
- 5 cube camera: page shows a reflective sphere and the 6-face cubemap cross. No resolution or material values stated.
- 6 orthographic: page has a Perspective / Orthographic toggle only.
- 7 Lumen Decor Studio: page says WebGPU + Three.js, a sun-light control moves shadows, surfaces can be painted, one material option is bright green (off-palette, do not copy). Shadow type and post effects are not named on the page.
- 8 visual guide: menu confirmed: Cameras (Perspective, Orthographic, Cube, Stereo, Array), Renderer (Shadow Types, Environment Mapping, Tone Mapping, Anti-Aliasing, Render Targets, WebGL vs WebGPU, Compute Shaders, Render Pipeline), Post-Processing (Effect Composer, Bloom, SSAO, Depth of Field, Film Grain, Glitch, Outline, Color Grading, Motion Blur, God Rays, Chromatic Aberration, Pixel/Retro). The menu does not name AgX, VSM, TSL or "Selective Bloom"; those remain Tarek's spec targets.

## Index check
8 of 8 URLs listed: 1 force-graph, 2 drawrange, 3 css3d periodic table, 4 render targets, 5 cube camera, 6 orthographic, 7 Lumen Decor Studio, 8 visual guide master.

## Palette application (WS, 19 Nov 2026)
Surfaces: Void Black and Deep Obsidian-Slate only (stage #05090e / #04060b, surface #142632). Accents: #F4F7FB, #5EE1FF, #89CFF0, #B4DDFF, #E6F6FF. Stage-locked status colours stay: amber #ffb454 only for waiting, red #ff7d86 only for stopped.
| # | Material / lighting note in our palette |
|---|------|
| 1 force graph | Nodes: obsidian physical material, rim #B4DDFF; active node emissive #5EE1FF; tether lines #89CFF0 at low opacity |
| 2 drawRange | Tether LineSegments #5EE1FF, additive blending, only visible segments feed Selective Bloom |
| 3 morph layouts | Cards as glass slabs (transmission, rim #E6F6FF); layout change 0.8 to 1.2 s ease, reduced-motion snaps |
| 4 render targets | Portal frame obsidian, border #89CFF0; content scene uses the same palette; 512 default, 1024 hero, 2048 only if frame rate holds |
| 5 cube camera | Obsidian glass roughness 0.05 to 0.15, metalness 0.9 for cores; envMap tinted from #B4DDFF / #5EE1FF lights on black |
| 6 persp/ortho | Ortho for architectural views; background stays Void Black; no palette change between cameras |
| 7 Lumen Decor | Key light #F4F7FB, fill #B4DDFF, accent #5EE1FF; its bright green material option is banned |
| 8 master FX | ACES tone mapping (AgX later), Selective Bloom on #5EE1FF emissives, film grain subtle, DOF subtle; no glitch, chromatic aberration only if mild and Tarek asks |
