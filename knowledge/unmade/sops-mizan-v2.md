## 6. SOP updates

### 6.1 Changes to the UNMADE SOPs (only lines that change; everything else in the pack stays)
| SOP | Change |
|---|---|
| **New SOP-U00 Marketing to signed job** (S01–S04) | 1. AM logs the lead and replies without price or dates. 2. HM qualifies; MZ runs the quick capacity check (S02). 3. HS costs, DW prices, MZ files the MZ-COMMERCIAL receipt (margin vs floor, capacity, cash timing, three options). 4. HM shows 39 price + receipt; 39 says yes/no; ZB logs verbatim. 5. AM sends the proposal only after 39's yes. 6. On signature, HS invoices the deposit; the run opens at SOP-U01. |
| SOP-U01 Brief intake | Add step: before G1, HM checks the **Mizan-ready fields** (deadline in Cairo time, deliverables with durations and ratios, `cap_usd`, resources). Empty cap = 0. Missing fields go back to the requester; no run opens. |
| SOP-U05 Creative routes | Add step: MZ tags each route **fits / tight / does not fit** with a one-line reason, and on FK's request counts the combination space (MZ-VARIANTS, shadow). FK decides; MZ never ranks ideas. |
| SOP-U06 Validation Gate | Step 2 now reads: MZ builds the feasibility problem and files `mizan-receipt.md` + `MZ-FEAS-*.json`. **UNRESOLVED, SOLVER_UNAVAILABLE, MODEL_INVALID, UNKNOWN never count as passed.** GD reads the receipt; INFEASIBLE → FAIL; UNRESOLVED → UNRESOLVED with one question to 39. |
| SOP-U07 Script and treatment | Add step: MZ runs the duration check (words per second, scene sum vs duration). KT fixes NON-COMPLIANT lines before client approval. |
| SOP-U08 Production planning | Step 5 becomes: MZ files MZ-BUDGET (per item, total, retry reserve, draft-first, vs per-run and monthly cap), runs prompt pre-flight, and checks the schedule if constrained. HM puts the MZ-BUDGET receipt as **page 1 of the G3 pack**. `render-plan.json` must carry **seconds per shot and an image-to-video step** for every moving shot. |
| SOP-U09 Production | Split into **U09a** stills, **U09b** draft clip → MZ re-check of real cost → 39 Go, **U09c** image-to-video per shot with MZ-VERIFY per clip, **U09d** MZ-CUTPLAN recommendation → HR/PO writes `cut-list.json`, **U09e** sound (SM) with MZ audio check, **U09f** assembly and masters (HR/PO) with MZ-VERIFY per master. |
| SOP-U10 Final audit | GD reads `verify-report.md`. GD may not PASS a NON-COMPLIANT master without writing why the rule does not apply. REQUIRES REVIEW items are checked by eye and named in `audit.md`. |
| SOP-U11 Delivery and close | Add step: MZ writes `variance.md` (actual vs quote and plan). HM's report quotes it. KR's closing receipt links it. |
| SOP-U12 Change order | HS prices the change, **MZ re-runs FEAS and BUDGET**, 39 approves, run re-enters U8. |
| SOP-U13 Stale run | A Mizan step counts as stale like any other: no receipt in 24 h → Blocked (stale). A Mizan step may retry at most 2 times (self-healing rule 3); third = BLOCKED with the engine error. |
| **New SOP-U14 Learn** (S24) | After each delivery, ZB marks 39's verdict rows; when ≥ PREF-MIN verdicts exist, MZ writes a new `preferences-v<N>.json`. Old versions are never overwritten. Preferences only re-order options that already passed every hard rule. |

### 6.2 Mizan's own SOPs (new)
**SOP-MZ01 Every Mizan call.** 1. Read the call: runId, module, objective, input paths. 2. Hash every input. 3. Load `mizan-rules.json` (note version). 4. List inputs missing. If a hard input is missing → write the formulation, status UNRESOLVED / NOT VERIFIED, ask HM once. 5. Run the engine. 6. Paste the engine status verbatim. 7. Map to the module's result word (§2). 8. Write the JSON receipt + the 12-line plain explanation. 9. Write path + hash to the run card. 10. Hand to the next agent in the chain.

**SOP-MZ02 Engine unavailable.** If `.mizan-venv` or a binary (ffprobe, librosa) is missing: do not fall back to an estimate. Write the formulation, status UNRESOLVED / NOT VERIFIED, engine status SOLVER_UNAVAILABLE, and the exact missing component. HM gets one alert; the gate holds; the runbook entry "Mizan venv missing" applies.

**SOP-MZ03 Combination run (MZ-VARIANTS).** 1. Take locked elements and variables with allowed values from Vision Lock / the route. 2. Count the space exactly if ≤ COUNT-EXACT-MAX, else estimate and name the method. 3. Remove every option that breaks a hard rule (brand lock, cultural rule, Claims rule, provider limit, cap). 4. Rank the rest by soft rules (and MZ-PREF if on). 5. Pick a **varied** batch of the requested size (no two options sharing more than the allowed number of variables). 6. Pre-flight each prompt: length, negatives, resolution vs model. 7. Write `variants.json` with the counts at each step (total → after hard rules → batch).

**SOP-MZ04 Cut plan (MZ-CUTPLAN).** 1. Read shot ids and lengths from `render-plan.json` and the generated files. 2. Read target durations per ratio. 3. Detect BPM and beats from the music (librosa) and VO timings. 4. Fit shots to durations with cuts on beats where possible (CP-SAT). 5. Write `cutplan.md` (per ratio: order, in/out, duration, beat) and `cue-sheet.md` (music in/out, VO lines, SFX). 6. Hand to HR/PO, who writes `cut-list.json`.

**SOP-MZ05 Media verification (MZ-VERIFY).** 1. ffprobe each file: duration, width, height, fps, codec, audio streams. 2. Loudness analysis (ffmpeg ebur128). 3. Scene detect and compare cut positions with `cut-list.json` (±1 frame). 4. Compare with the spec from card + render plan. 5. Per check: COMPLIANT / NON-COMPLIANT / REQUIRES REVIEW (grade, look, likeness, legibility = always REQUIRES REVIEW). 6. Write `verify-report.md`.

**SOP-MZ06 Commercial check (MZ-COMMERCIAL).** Quote: capacity (crew hours and calendar vs the job), margin vs MARGIN-FLOOR, cash timing (deposit, milestones, payment terms vs costs falling due). Variance: actual vs quote and plan, line by line. Finance model: sums, cash never below floor, capacity vs revenue plan. Investor scenario: use of funds vs milestones and runway. All figures from HS/DW/BI files; none invented. **Claims rule applies:** historical figures are "founder-reported, unverified" in every receipt.

**SOP-MZ07 Preferences (MZ-PREF).** Only from ZB rows with 39's words verbatim. New version file each time. A preference never removes a hard rule, a lock or a cap. Report "INSUFFICIENT DATA" below PREF-MIN.

### 6.3 Mizan in every other SOP family
| Family / SOP | Mizan's role | Module | Notes |
|---|---|---|---|
| **Q0 Status question** | None | — | Answered from the register; no run, no Mizan |
| **R1 Research / evidence** | Only if the question is a feasibility question | MZ-FEAS | BL owns facts; Mizan never cites sources |
| **F1 Build / fix run (Claude Code)** | None, except changes to Mizan itself (C on the design, never self-edits) | — | Self-healing rule 7: no agent edits its own contract or code |
| **J2 Key visual, J3 Motion, J5 Brand, J6 Deck, J7 Social** | MZ-BUDGET whenever anything is generated with a paid tool; MZ-VERIFY on motion files (J3) and social formats (J7) | MZ-BUDGET, MZ-VERIFY | Not at G2 unless the run has a deadline or budget constraint |
| **J4 Music-led (El Batron content)** | G2 feasibility; release schedule; valid contracts only | MZ-FEAS | No El Batron revenue to HAMZA without verified terms |
| **J8 Spatial creative** | G2 feasibility; performance budget from measured data | MZ-FEAS, MZ-VERIFY (perf) | Never calls a flat render "3D" or a video a live integration |
| **J9 Live-action shoot (proposed)** | Shoot-day schedule, crew/location feasibility, budget vs cap | MZ-FEAS, MZ-BUDGET | Pending your yes on J9 |
| **S1 System Factory consultancy** | Operating-model feasibility before it is proposed; capacity and sequence of the client's new process | MZ-FEAS, MZ-COMMERCIAL | See §8 |
| **S2 Make in Egypt study** | Capacity / cost feasibility from sourced inputs | MZ-FEAS, MZ-COMMERCIAL | Modules are proposals only (v2 spec) |
| **Commercial / investor chain** (BL → DW → HS → MZ → BI → GD) | Model consistency, use-of-funds vs milestones, runway | MZ-COMMERCIAL | Never defends a valuation (BI/DW do); never writes investor copy |
| **Role create / edit, Environment create** | None (C only if an environment has a performance budget) | — | — |

---

