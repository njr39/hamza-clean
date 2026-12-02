# HAMZA generation prompt system (39's standard, 2 Dec 2026)

Owner: El Generator (EG). Applies to every image and video made through Maadi, in every environment.
Source: 39's review of the Young & Human "Music x Fashion" 15-second spec, 2 Dec 2026. The thinking happens once, before any credits are spent.

## 1. The shot spec is the source of truth, and it is split in two

**Fixed skeleton (the same every run):** number of shots, timing per shot (must add up to the film length), cut rules (alternation, which side closes the film), prompt structure, aspect ratio, brand beat, end frame and sound note.

**Swappable slots (change per run):** territory and location, style pack (grade, light, texture language), cast (characters), wardrobe, props, cultural references.

One approved spec becomes hundreds of variants by swapping slots, never by rewriting the skeleton.

## 2. Order of work (never skip a step)

1. **Casting:** each character is made as a locked identity sheet (generated faces only, labelled "generated").
2. **Wardrobe:** each look is put on that same identity, never on a new face.
3. **Hero stills:** one locked still per workspace or location, with the exact props in frame (for example the same MIDI controller, headphones, garment and swatch pair).
4. **Shots:** every shot is generated image-to-video from the hero stills and identity sheets as references. Text alone cannot keep a prop or a face the same across shots.
5. **Edit:** each clip is generated at the model's minimum length and trimmed to the spec's timing in the edit.

## 3. How a shot becomes a prompt

- **Prose, never JSON.** Video and image models flatten structure and read sentences.
- **Numbers become camera language inside the sentence:** lens in mm, distance in cm or m, camera height and angle, movement in cm ("slow 12cm lateral slider move, right to left").
- **Light as sources:** key, fill and practicals with Kelvin values written into the sentence.
- **Texture priority as one sentence** (what the eye should feel first).
- **Movement:** one line, one move only.
- **Negative:** at most 6 items per shot, chosen for that shot's real risks. Long lists are ignored, and some models take no negative at all.
- **Faces:** never write "no face" on a hands-only or detail shot, because it invites a face. Hide faces through blocking instead: profile, headphone cup, dress form, fabric on a rail, the edge of a mirror.

## 4. Pre-flight check (EG runs it on every shot before any credit is spent)

| Known failure | What to do instead |
|---|---|
| Readable screens, software UI, labels, legends | Keep screens oblique and soft; write "never readable"; add "no invented interface text" to the negative |
| Mirrors and reflections | Use only when needed; keep at most 2 actions; negative: duplicated body, impossible reflection, face in reflection |
| Mechanical detail (needle through fabric, scissor blades, keys) | Short clip, locked frame, negative: impossible mechanism or geometry |
| More than 2 actions in under 2.5 s | Cut to 2 actions |
| Cultural patterns named in words (Al-Qatt Al-Asiri, Sadu, etc.) | Models render generic Moroccan or Islamic pattern; always attach a real swatch image as reference |
| Faces turning to camera | Solve in blocking per shot (see 3) |
| Handwriting in Arabic or English | Negative: no gibberish or invented lettering; keep it partly out of focus |
| Same frame type twice with the same grade | Change lens, angle or light between them |
| No brand beat, sound note or end frame | Every spec must have them before generation |

## 5. Scaling: the test matrix

1. Build the style-pack library and the cast library (identity sheets plus wardrobe looks).
2. Make the matrix, for example 10 style packs x 5 casts.
3. Per combination, generate only 1 or 2 hero stills first (cheap).
4. Gate: Zebda records each combination's result (pass, fail and why, no verdict); 39 likes or rejects.
5. Only passing combinations go on to full video.
6. Every run stays inside the automatic credit gate: 10% of the current credits per account per run (Lovart 20,000, Higgsfield 1,500 as of 2 Dec). No separate pricing step is needed for this; 39 does not want the run priced.

## 6. Valid Higgsfield settings (docs.higgsfield.ai, read 2 Dec 2026)

- **Soul v2** (`higgsfield-ai/soul/v2/standard`): resolution `720p` or `1080p`; aspect ratio `9:16`, `16:9`, `4:3`, `3:4`, `1:1`, `2:3` or `3:2`; batch size `1` or `4`.
- **Z-Image Turbo** (`z-image/turbo`): resolution `1k` or `2k`; prompt 1 to 800 characters; no other fields.
- Never write a resolution as pixels ("1920x1080"). It is refused.

## 7. Who does what

| Step | Who |
|---|---|
| Shot spec (skeleton and slots) | Director (DI) with the Director's Producer (DP) |
| Identity sheets | Casting (CA) |
| Looks on the locked identities | Wardrobe (WD) |
| Hero stills and sets | Production Design (PD) with El Generator (EG) |
| Prompt conversion, pre-flight check, generation | El Generator (EG) |
| Combination results (no verdict) | Zebda (ZB) |
| Likes, rejects, approves video | 39 |
| Records each of 39's choices in his decision record (what he passed, rejected and why) | Mizan (MZ) |
