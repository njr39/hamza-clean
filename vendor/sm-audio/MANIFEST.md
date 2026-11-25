# Samna spatial sound pack v0.1: file manifest

Owner: Samna (SM). Custody: Mansy (MN). Made 21 Nov 2026. Rights: **owned**. Every file is synthesized by `SM_generate_pack.py`; no samples, recordings, or third-party material. Generated, labelled generated.

Format: WAV, 48 kHz, 16-bit. Runtime files are **mono**: the stage's HRTF `PannerNode` places them around the listener. Files in `positional/_preview/` are stereo binaural renders for headphone checks only and are not for runtime.

Arabic colour comes from maqam tuning with real quarter tones (Rast, Hijaz, Bayati, Saba), oud-style plucks, ney breath and darbuka doum/tek.

| File | Trigger | Maqam | Sec | Loop | Peak dBFS | Active RMS | Phone loss | Notes |
|---|---|---|---|---|---|---|---|---|
| `beds/SM_bed_core-sphere_rast_loop.wav` | Stage idle, home view: sphere presence | rast | 24.0 | yes | -18.0 | -25.4 | -11.6 dB | Rast on C. Warm, settled. Under the core. |
| `beds/SM_bed_env-workshop_hijaz_loop.wav` | Inside a build/production environment (UNMADE, Elgenerator) | hijaz | 24.0 | yes | -18.0 | -25.4 | -9.7 dB | Hijaz on D with a distant doum every 3 s: work in motion. |
| `beds/SM_bed_env-stage_bayati_loop.wav` | Showcase environments (EEA Awards, Elbatron talent) | bayati | 24.0 | yes | -18.0 | -25.4 | -9.8 dB | Bayati on D with sparse glass shimmers. |
| `positional/SM_pos_orbit-sweep_ney_mono.wav` | Camera orbit / 360 sweep source (panner moves it around the listener) | hijaz | 6.0 |  | -6.0 | -13.7 | -0.4 dB | Ney breath, 6 s. |
| `positional/_preview/SM_pos_orbit-sweep-360_binaural.wav` | Headphone check: one full orbit front->right->behind->left->front | hijaz | 6.0 |  | -6.0 | -17.3 | -0.4 dB | Approx binaural (ITD+ILD), not a measured HRTF. |
| `positional/SM_pos_node-approach_oud_mono.wav` | Camera/hand approaching an agent node (gain rises with proximity) | rast | 1.12 |  | -5.8 | -20.2 | -0.6 dB | Rising Rast tetrachord, 4 plucks. |
| `positional/SM_pos_node-focus_oud_mono.wav` | Node focused / selected | rast | 1.4 |  | -5.5 | -23.3 | -0.2 dB | Octave + fifth on oud: arrival. |
| `positional/SM_pos_proximity-tick_tek_mono.wav` | Close-proximity directional tick (repeat rate rises as distance falls) | — | 0.17 |  | -5.0 | -23.4 | -0.0 dB | Darbuka tek. Short, highly localisable. |
| `positional/_preview/SM_pos_proximity-left-to-right_binaural.wav` | Headphone check: ticks pass from left to right, closing in | — | 2.0 |  | -5.2 | -27.1 | -0.0 dB | Approx binaural. |
| `ui/SM_ui_hover_glass.wav` | Hover over pill/card/node | rast | 0.18 |  | -14.0 | -23.7 | -0.0 dB | Very soft. Must be quieter than tap. |
| `ui/SM_ui_tap_tek.wav` | Tap / click | — | 0.09 |  | -4.9 | -22.0 | -0.0 dB | Pairs with haptic 'tap'. |
| `ui/SM_ui_pinch-lock_doum.wav` | Pinch lock / grab | — | 0.25 |  | -6.0 | -18.7 | -5.8 dB | Doum body with 2nd harmonic so phones hear it. |
| `ui/SM_ui_card-open_oud.wav` | Card / panel opens | rast | 0.57 |  | -6.0 | -21.0 | -0.3 dB | Rising fifth. |
| `ui/SM_ui_card-close_oud.wav` | Card / panel closes | rast | 0.46 |  | -9.2 | -23.9 | -0.5 dB | Falling fifth, softer than open. |
| `ui/SM_ui_agent-dispatch_hijaz.wav` | Agent dispatched / job sent | hijaz | 0.825 |  | -6.0 | -20.5 | -3.1 dB | Hijaz run D-Eb-F#-A + doum: the signature 'sent' sound. |
| `ui/SM_ui_mute_saba.wav` | Mic muted | saba | 0.4 |  | -6.0 | -20.4 | -0.2 dB | Saba falling: closing. |
| `ui/SM_ui_unmute_rast.wav` | Mic unmuted | rast | 0.4 |  | -6.0 | -19.9 | -0.0 dB | Rast rising: open. |
| `ui/SM_ui_error_saba.wav` | Refused / needs your decision | saba | 0.52 |  | -6.7 | -17.1 | -1.6 dB | Two low repeats on Saba's 4th. No buzz. |
| `ui/SM_ui_scene-switch_ney.wav` | Environment / scene switch | bayati | 0.9 |  | -6.0 | -17.0 | -0.2 dB | Short ney breath. |

## Device compatibility

- **Headphones:** full binaural effect through the stage's HRTF panner. Check with the two `_preview` files: the orbit should travel front, right, behind, left; the ticks should pass left to right.
- **Desktop / laptop speakers:** no meaningful loss (≤1.5 dB with a 120 Hz roll-off model). Spatial cues reduce to left-right panning; front and back are not reliable on speakers.
- **Phone speakers:** UI and positional sounds lose ≤0.6 dB, except pinch (-5.8 dB) and dispatch (-3.1 dB), whose doum body sits low; its 2nd harmonic keeps them audible. Beds lose about 10 dB (300 Hz roll-off model), so the bed is near-silent on a phone unless BN applies a phone bed gain (see the integration spec). Phone speakers are mono or near-mono: no spatial effect.
- **Distortion:** no clipped samples; soft-knee limiting, true peak ≤ -4.9 dBFS for one-shots and -18 dBFS for beds, so stacking several sounds does not clip the stage's master compressor.
- **Loops:** beds are mastered across a tiled copy, so the loop point has no click (seam step 0.0006–0.0014, below the file's own 99.9th-percentile sample step).

## Level hierarchy (loudest to quietest)

error ≈ scene switch > orbit > pinch ≈ unmute ≈ mute ≈ dispatch ≈ card open > tap > hover ≈ card close > beds.

## Measured, not measured

Measured here: loudness (EBU R128), true peak, clipping, energy under 150 Hz, simulated phone/laptop roll-off, loop seams. **Not measured:** listening on real devices, real HRTF localisation, haptic feel. Those are Grandy's device check.
