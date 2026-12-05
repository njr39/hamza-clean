# HMZ-UNM-MANUAL-EXEC-001 — Source Audit (5 Dec 2026)

**Directive:** [`docs/HMZ-UNM-MANUAL-EXEC-001.md`](./HMZ-UNM-MANUAL-EXEC-001.md)  
**Status of this audit:** IMPLEMENTED (documentation only)  
**Directive status:** PROPOSED — no live deploy, no MANUAL_COPY runtime yet  
**Branch tip at audit:** `cursor/4dec-golive-1cb6` @ `83a6b61`  
**Auditor note:** Automatic media generation remains the current UNMADE v2 path until an authorized MANUAL_COPY cutover.

---

## A) Source versions and SHA-256 (first 16 hex)

| File | Bytes | SHA-256[:16] | Present |
|---|---:|---|---|
| `world.json` | 7066 | `f8a0b3ab96269986` | yes |
| `vendor/env/unmade.js` | 123964 | `4ae4bf72be342ec3` | yes |
| `vendor/env/unmade.workflow.json` | 14385 | `8ac411cc2b44dc53` | yes |
| `vendor/env/unmade.settings.json` | 10288 | `62b648ac7905c09d` | yes |
| `brain.mjs` | 228889 | `8ff16f24066b688b` | yes |
| `higgsfield.mjs` | 20248 | `bdddcece3ef92384` | yes |
| `assemble.mjs` | 5209 | `7ef565097bee93f8` | yes |
| `contracts/20-Mizan.txt` | 39647 | `12713e02ecd3411d` | yes |
| `contracts/unmade/UNMADE-Operating-Pack-v1.0.md` | 52317 | `b996129b380d5a6b` | yes |
| PPM pack `contracts/unmade/ppm/` | — | present (`ppm-model.json`, desktop/mobile HTML, fill sheets) | yes |

**UNMADE Simulation RC3:** no dedicated `RC3` source tree found under this repo tip. Pitch Studio v3 HTML exists under `vendor/pitch-studio-v3*.html` (adjacent product surface, not the UNMADE env scene).

**Live Mac note (same day):** Tailscale was serving `HAMZA_BUILD_ID=7f95ad552643` while this branch’s local `dist/build-id.js` is `aa8bf1d27161`. Mac cutover is separate from this audit.

---

## B) Preserved structure checklist (directive §03)

| Required preserve | Current state |
|---|---|
| 4 spatial zones | **Present:** Win / Think / Decide / Ship |
| 12 stations | **Present:** 01 Deal … 12 Premiere |
| 25 workflow steps | **Present:** 25 steps in `unmade.workflow.json` |
| Stable station IDs 01–12 | **Present** |
| Approved stop gates | **Present:** G0@01, G1@02, G2@07, SCRIPT@08, G4@12 (no G3 Spend Gate in v2) |
| Brand / cinematic standards | Partially in scene + Receipt System refs in contracts; house palette gates still active for DOM |

---

## C) Current workflow vs proposed W01–W25 mapping

Canonical source: `vendor/env/unmade.workflow.json` (version `UNMADE pipeline v2 (build 4 Dec 2026)`).  
Proposed W-IDs are **coverage labels only** — not replacements for existing step indices.

| Proposed | Station intent | Maps to current step(s) | Gap vs MANUAL_COPY directive |
|---|---|---|---|
| W01–W02 | Deal / scope | S01 `01 The Deal` | Commercial/pricing intentionally stripped this run (`pricing_note`); no `ProductionDNA` record |
| W03–W04 | Brief lock | S02 `02 The Brief` + G1 | Intake exists; no structured field-contract object as specified |
| W05–W06 | Market | S03 `03 The Market` | Research dossier is agent text, not versioned registry |
| W07 | Insight | S04 | Evidence-backed insight file contract incomplete |
| W08–W09 | Strategy / routes | S05–S06 | Routes deck exists; no comparable-route schema |
| W10 | Verdict + MIZAN | S07–S09 (+ G2) | Mizan feasibility step exists; not full hard-gate receipt model |
| W11–W12 | Script / timed VO | S10–S12 @ **08 The Script** | Script approval gate exists; no frame-accurate VoiceoverManifest |
| W13–W20 | Plan / PPM | S13–S19 @ **09 The Plan** | Casting/wardrobe/locations/DOP/AD/post/PPM exist as steps; no CameraRegistry / MaterialRegistry / EditManifest / PromptCompiler |
| W21 | Compile manual package | **Missing as MANUAL** — current S20 is **auto generation** | Critical gap |
| W22 | Import external shots | **Missing** | Critical gap |
| W23–W24 | Final cut + QC | S22–S24 (+ assembleFilm) | ffmpeg assembly exists; not import+QC against locked package |
| W25 | Premiere / delivery | S25 + G4 | Delivery record exists; no delivery-manifest hash package |

### Station 08 / 09 script-versus-plan (migration note)

**Current canonical v2 order (preserve):**

1. **08 The Script** — treatment + EN/AR script; client/39 SCRIPT gate at step 12 (`HF_APPROVAL_STEP = 12`).
2. **09 The Plan** — casting through Master PPM / render-plan (steps 13–19, `HF_PLAN_STEP = 19`).
3. **10 The Shoot** — generation (step 20, `HF_GEN_STEP = 20`), then visual QA.

**Directive proposed coverage** places narrative (W11–W12) then plan (W13–W20) then compile (W21). That **aligns with** current 08→09→10 order functionally.

**Documented inconsistency to preserve until owner confirms:** older Operating Pack U1–U11 / engine-map wording and some contract text still describe pre-v2 stage names and a spend gate (G3). `unmade.workflow.json` `source_note` states v2 replaces those packs for station names/gates; department sub-step placement under stations remains ASSUMPTION (owner 39).

**Migration rule (proposed, not applied):** keep v2 IDs as live; map W11–W12 → station 08 steps; W13–W20 → station 09 steps; W21–W22 → station 10 (redefined from generate → compile+import); retain both source texts until 39 confirms canonical order.

---

## D) Automatic generation path (current) vs MANUAL_COPY (required)

| Policy item | Current code | Gap |
|---|---|---|
| `executionMode = MANUAL_COPY` | **Absent** (`executionMode` / `MANUAL_COPY` count = 0 in `brain.mjs`) | Must add first-class mode |
| Auto image/video calls = 0 | **Opposite:** after SCRIPT approve + plan lock, brain runs `higgsfield_generate` for remaining shots; `assembleFilm` builds film | Gate/disable behind auth policy; keep integrations |
| Replace Generate with Prepare/Copy/Import | UI still generation / film_card oriented; `gen_go` already **refused** (“no Go step… generation opens by itself after 08”) | Replace auto path + CTAs |
| Prompt package export tree | Not present as `UNMADE_PROJECT/` package | Need ProductionPromptCompiler + export |
| Import generated output | Not a first-class WS/API command | Need import + revision link |
| ProductionDNA | Absent | Need project-level record |

Relevant live constants (`higgsfield.mjs`):

- `HF_APPROVAL_STEP = 12` (08 script)
- `HF_PLAN_STEP = 19` (09 plan lock)
- `HF_GEN_STEP = 20` (10 The Shoot generation)

---

## E) Spatial / cinematography / casting (directive §07–§11)

| Capability | Current | Gap |
|---|---|---|
| Three.js UNMADE scene | `vendor/env/unmade.js` film-set hall, 12 stations, zones, Big Screen, Ad Theatre, walk camera | Strong base |
| Integrated production viewfinder | Camera film / walk / click-to-station exist; not a permanent production optical monitor with HFOV math | Gap |
| Camera registry (mm, shutter, anamorphic…) | DOP step writes prose/plan text; no structured CameraProfile records | Gap |
| MaterialRegistry | Materials library / Rasma references path exists for env builds; UNMADE shot materials not a production registry | Partial |
| Locked casting library | Plan step: “Generated faces only” | Conflicts with MANUAL_COPY + locked CAST_IDs |
| Lighting recipe library | Cinematic lights in scene; no structured recipe→photometric parameter system as specified | Gap |
| Higgsfield Relight 16 configs | Needs separate RC3 inventory; not verified in this audit pass | NOT_TESTED |

---

## F) Editorial / audio / prompt compiler (§12–§18)

| Artifact | Current | Gap |
|---|---|---|
| Shot IDs `SC01-SH01` | Shot list step exists; ID pattern not enforced as schema | Gap |
| EditManifest (integer frames) | Post plan step + ffmpeg assemble | No authoritative frame timeline object |
| VoiceoverManifest | script.md / copy.md style outputs | No frame-timed VO cues |
| Sound design manifest | Not first-class | Gap |
| Deterministic ProductionPromptCompiler | Absent | Critical gap |
| Five contracts A–E | Absent | Critical gap |

---

## G) State machine, approvals, MIZAN, APIs (§05, §19–§24)

| Item | Current | Gap |
|---|---|---|
| Rich states (`PROMPT_PREPARED`, `AWAITING_EXTERNAL_OUTPUT`, …) | Chain/hold/approve/sent_back style events | Need expanded deterministic states |
| MIZAN throughout | Contract + feasibility step; solver optional | Not wired as hard-gate on prompt lock / import / delivery |
| Proposed `/api/prompt-packages/*` | Absent | Reuse `/api/reg/*` where possible; add compile/lock/export/copy-events/import |
| PPM 42-page template | `contracts/unmade/ppm/` present | Must keep; wire to exact board/edit versions |
| RACI | `unmade-raci.csv` + crew plan present | Map to directive role table without inventing people |

---

## H) Implementation status vs directive §28 order

| # | Work item | Status |
|---:|---|---|
| 1 | Audit current source and canonical workflow | **TESTED** (this doc) |
| 2 | Resolve station/dependency conflicts | **PROPOSED** mapping only; awaiting 39 confirm on 08/09 |
| 3 | Unified project + revision model | PROPOSED |
| 4 | Manual-execution policy | PROPOSED |
| 5 | Approval / dependency state machine | PROPOSED |
| 6 | MIZAN validation integration | PROPOSED |
| 7 | Deterministic prompt compilation | PROPOSED |
| 8–25 | Remaining P0/P1 items | PROPOSED / NOT_STARTED |

---

## I) Safe next actions (authorized build sequence)

1. **Owner confirm:** keep live station order 08 Script → 09 Plan → 10 Shoot (recommended) and redefine 10 from auto-generate to **compile + import**.
2. **P0 code (no provider calls):** add `executionMode: MANUAL_COPY` to project/DNA; short-circuit `HF_GEN_STEP` auto loop when MANUAL_COPY; keep Higgsfield code paths behind explicit authorization.
3. **Replace Shoot CTAs** with Prepare / Copy / Import / Review (2D + 3D).
4. **Prompt package export** skeleton matching directive §20 folder tree (pending assets marked pending).
5. **Do not** enable auto image/video/voice/music generation in the user journey while MANUAL_COPY is active.

**Rollback:** remove MANUAL_COPY flag / restore previous `brain.mjs` generation after-plan behavior from git; workflow JSON untouched until mapping confirmed.

---

## J) Definition-of-done for this audit task

| Field | Value |
|---|---|
| Task ID | HMZ-UNM-MANUAL-EXEC-001 / AUDIT |
| Changed files | `docs/HMZ-UNM-MANUAL-EXEC-001.md`, `docs/HMZ-UNM-MANUAL-EXEC-001-AUDIT-2026-12-05.md` |
| Before | Directive only in chat |
| After | Directive + source audit + W-mapping + 08/09 migration note in repo |
| Tests | File hash inventory; workflow parse (12 stations / 25 steps / 4 zones) |
| MIZAN | NOT_TESTED (no solver run this pass) |
| Grandy | NOT_TESTED |
| Blockers | Owner confirm on 08/09 canonical order; Mac live build still on older `7f95ad552643` |
| Rollback | Delete the two docs files |
