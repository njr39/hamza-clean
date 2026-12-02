# Drop 1 test results (30 Nov to 1 Dec 2026)

Machine: this Mac, real Chrome 158, headed (real GPU), fake camera, speech-like fake microphone, synthetic hands moving the Core, one on-stage clip with a 440 Hz tone, teleprompter open. The Mac was shared with other work: load average between 3 and 38 during runs, so frame rates below are a floor, not the iPad.
Evidence (two 30 s takes, stills, logs, HUD screenshots): `tests/evidence/`.

| Test | Result |
|---|---|
| 1. 30 s 9:16 and 30 s 16:9, MP4 H.264+AAC | 1080x1920 and 1920x1080 exactly. File 30.40 s and 30.12 s, audio the same to 1 ms; the recorder's own clock said 30.46 s and 30.14 s. |
| 2. Played back from the downloaded file in a separate tab | Picture and sound in sync: the sync marker (white frame plus 1 kHz tone) shows audio 40 to 60 ms after picture, constant (no drift between markers). The file holds the mic, the video tone and the beeps. Stills show no controls, no teleprompter, no hand dots, brand mark present. |
| 3. Mic denied, missing, busy | Refuses with a plain message, the recorder object is never created, nothing is stored. Mic lost at 3.5 s into a take: stops, keeps 3.5 s, says so. Narration switched off on purpose: records, and the HUD says no voice. |
| 4. Reload during a take | Chunks on disk while recording; offered back after reload; plays. MP4 on disk: 9.2 s of an 11 s take; WebM: 10.6 s of audio; MP4 on IndexedDB: 11.5 s. At most about one second is lost. |
| 5. Gesture tests, same flags, live v3 against next | test:spatial smoke PASS on both; test:dismiss PASS on both; test:reveal FAIL on both with the identical problem list (it expects the Core hidden at start; the 28 Nov change shows it from the start); test:gesture-sm-page fails on both with the same harness error. |
| 6. Measurements | 2 min 16:9: file 121.2 s, 49.5 MB. A/V drift 0 ms (marker offset +40 ms at 5.3 s and +40 ms at 115.5 s). Stage drew 1598 frames, file holds 1422 (89 %), 4 dropped at playback. Browser RSS 980 to 1151 MB during the take, 1216 MB five seconds after; JS heap flat at 28 to 41 MB. Control, 60 s each: idle scene +38 to +78 MB, recording with chunks discarded +54 MB, recording with chunks stored +56 MB, so storing costs no memory. CPU (sum of browser processes): 144 % idle, 140 to 224 % recording. |
| 7. Live v3 | SHA-256 14eb174a...ec10 before and after; modified time unchanged (30 Nov 20:17). |
| Mixer | Meter, gain (0.5 reads -15.1 dB against -9 dB), mute (-120 dB), ducking (video bus falls to 0.37, music to 0.25 while the mic speaks), limiter plus soft clip (+15 dBFS input leaves a 0.98 peak), voice channel and video channel carry signal. A spy on every connect() shows the only link from the mixer to a speaker output is the video monitor gain, set to 0. |
| WebM | Header duration within 0.04 to 0.08 s of the audio after the fix. |

Not tested: Safari, iPad, any camera other than the fake one, a real person speaking, 4K, 60 fps, a session longer than 2 minutes, the agent voice (the Pitch Studio page has no agent voice source yet; the channel is wired and tested with an injected element).
