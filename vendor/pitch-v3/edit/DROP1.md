# Pitch Studio · Live Edit & Publish engine · Drop 1: record clean

Built 30 Nov to 1 Dec 2026. Lives in `vendor/pitch-studio-v3-next.html` and this folder. The live `vendor/pitch-studio-v3.html` is untouched.

## Files

| File | Job |
|---|---|
| `rec-mixer.js` | Web Audio graph: mic, presentation video, agent voice, music, effects. Per-source gain and mute, a meter each, ducking under the mic, compressor, limiter, one `MediaStreamAudioDestinationNode`. Loads first: it observes `HTMLMediaElement.play` and `AudioNode.connect`, so the page's own audio code needed no edits. |
| `rec-store.js` | Writes a take to disk as it is recorded: one file per chunk in OPFS (committed on each write, so a reload keeps it), IndexedDB when OPFS cannot write. Lists, recovers, assembles a lazy Blob, inserts the missing Duration into WebM headers. |
| `rec-engine.js` | Compositor (fixed-size offscreen canvas), recorder, state machine IDLE, PREPARING, RECORDING, FINALIZING, READY, ERROR. |
| `rec-ui.js` | Status chip (state, duration, mic, storage) that opens into the panel: format, narration, hand effects, mixer, takes list with Play, Download, Recover, Remove. |
| `tests/` | `t1` record and play back both formats, `t3` mic refusal, `t4` reload recovery, `t5` existing gesture tests live vs next, `t6` two-minute take, `perf*`/`enc*`/`drift` experiments, `h.mjs`/`lib.mjs` harness, `mp4stats.mjs` frame counter. Outputs go to `tests/out/`. |

Edits in `pitch-studio-v3-next.html` (all marked `drop 1`): four script tags; `RECHIDE` flag so the bare hand reticles are hidden during a take; `HOOK.mid` between the stage render and the glove pass; `core.hideCur`; the music context tagged for the mixer; the old Record button handler replaced (legacy functions renamed `recStartLegacy` and `recStopLegacy`, unused).

## What the picture contains

The stage canvas (it already holds the presenter camera, the on-stage videos and the Core) is copied into the take canvas inside the render loop, cover-fit and centred, never stretched. Captions and the brand mark are drawn on top. Nothing from the DOM can be in it: controls, prompter, debug, editing UI. Hand effects (fingertip rings, strokes, tethers, gloves) are drawn by the stage after its main render; the copy is taken just before that pass, so they are out of the file by default. The panel has a switch to put them in.

9:16 from a landscape window is a centre crop of the stage (about a third of its width), because the camera is part of the stage picture. Recording 9:16 with the iPad upright gives the whole frame.

## Findings that shaped the code

- Chrome's MP4 recorder closes a fragment only at a keyframe, and its default keyframe interval is about 100 frames: at 8 to 15 fps the first data arrived after 7 to 12 s and a reload lost the whole take. `videoKeyFrameIntervalDuration: 1000` fixes it (data every second).
- Automatic `captureStream(30)` kept about half of the drawn frames under stage load. Asking for each frame with `requestFrame()` right after the draw keeps 90 to 94 percent.
- Reading pixels back from the recording canvas can move it off the GPU, so the taint check runs on an 8x8 scratch canvas.
- A plain WebM from the recorder has no Duration; it is inserted into the header (bytes only, the rest of the file is a lazy slice).
- `video/webm;codecs=h264` is reported as Matroska by Chrome, so it is not offered.

## Switches for testing (query string)

`?recmime=mp4|webm` force a format, `?recstore=idb` force IndexedDB, `?recreq=0` automatic capture only, `?recreq=1` manual frames only, `?recsmooth=low|medium|high`, `?recnoov=1` no overlay.

## Not in this drop

Live Edit, trim and cut (drop 3), Mediabunny remux and export (drop 4), 4K, 60 fps, any Safari or iPad claim.
