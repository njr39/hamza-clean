# Technical Directive: Spatial Clarity, Responsive Glass UI & Station Layout
(Saved 25 Nov 2026 from Tarek's brief. Paths corrected to the real tree: src/js/02-scene.js, src/js/32-ws-hud.js, src/css/zz-zz-ws98-profile.css.)

1. Rendering: pixel ratio capped by hzDpr() (max 2); composer now uses a 4-sample WebGL2 target (MSAA); DoF pass off; bloom strength <= 0.35, threshold 0.88; Banna's frame-time scaler in 53-bn95-render.js steps the ratio down under 45 fps.
2. Station spacing x1.6: NOT applied. Env contract keeps the world inside radius ~4.4; x1.6 would put stations at 5-6 units. Needs Tarek's ruling or a camera-framing change (Banna).
3. Glass agent profile + chat: GlassKit-style tokens, Chat / Tasks / Outputs tabs, bubbles (clamp 14-15px, 65ch), receipts in a collapsed "System Log", bottom sheet under 768px (max 65vh, 44px targets).
4. Handoff card ("Needs Tarek", #wsB): glass tokens, compact, 44px buttons on phone. Sender/receiver avatars and the 1-sentence summary are not built yet.
