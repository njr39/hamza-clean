UNMADE Operating Pack v1.0 (39 chose it as the standard, 29 Nov 2026). Source: docs/unmade-operating-pack.md

## 6. SOPs (UNMADE)

Each SOP: trigger · steps · output · done when. SOP numbers map to stages.

**SOP-U01 Brief intake and Brief Lock (HM, with AM, HS, DR)**
Trigger: 39 or a client asks for creative work.
1. AM captures the client facts in `client-brief-intake.md` (client runs only). 2. DR pulls past files for this client. 3. HS sets the budget envelope (or "none set": 39 to confirm). 4. HM classifies the job (J1–J8), writes `card.json` and `brief.md` (template §8.1) with acceptance lines and the chain. 5. HM checks G1. Missing fields go back to the requester as a list. 6. ZB logs "run opened".
Done when: G1 passes and the run state is Approved → Assigned.

**SOP-U02 Client dossier and market (BL)**
1. Confirm the client exists (official site, registry if public). If not found, stop and ask. 2. Build `dossier.md` with all sections. 3. Detect the market from brief, client and dossier (KSA signals: Saudi, KSA, Riyadh, Jeddah, Dammam, NEOM, Vision 2030, السعودية, الرياض, جدة, .sa). 4. Load `contracts/profiles/<market>.md`. 5. Inject a summary of up to 1,500 characters plus the file path into every later stage.
Done when: ≥5 dated sources, unknowns list, market set.

**SOP-U03 Research and insight (BL, SM, MU)**
1. BL answers the card's questions and opens `claim-ledger.md`. 2. SM adds dated music/artist facts if relevant. 3. MU scans references (no licence assumed). 4. BL lists candidate insights with the evidence for each.
Done when: every question answered or "not found"; every fact has a ledger row.

**SOP-U04 Creative strategy (FK)**
One page: problem, audience, insight (with ledger ref), proposition (KT line), mandatories, what we will not do. Done when: HM confirms it answers the brief objective.

**SOP-U05 Creative routes (FK, KT, MU, SM)**
Three routes that differ in idea. Each route has a one-line idea, a paragraph, tone, 3 references and what each controls, a sound idea and risks. Done when: all three are complete and every factual line is tagged with a ledger row.

**SOP-U06 Validation Gate and Vision Lock (BL → MZ → ZB, then 39 / client, then FK)**
1. BL re-checks every claim in the routes (verified / single-source / unsupported / contradicted). 2. MZ builds the feasibility problem (deadline, deliverables, budget ceiling, resources) and files a receipt. 3. ZB writes the decision sheet, with no verdict, to `receipts/VALIDATION-<id>.json`. 4. On PASS: HM presents the routes and the verdict to 39. On a client run, AM sends them to the client after 39's yes. 5. The route choice is logged verbatim by ZB. 6. FK writes `vision-lock.md`.
Done when: Vision Lock exists and the chooser is logged. A FAIL goes back to SOP-U05 with reasons.

**SOP-U07 Script and treatment (KT, FK, RS, MN, SM)**
1. KT writes the EN/AR script against Vision Lock and the ledger. 2. FK writes the treatment narrative and RS lays it out in NJR_SYS_26. 3. SM proposes the music direction with clearance status. 4. MN runs the brand check. 5. Client runs: approval via AM after 39's yes (max 2 rounds included).
Done when: approved script and treatment, both languages, brand check pass.

**SOP-U08 Production planning and Spend Gate (EG, MU, HR, HS, MZ, KR)**
1. MU completes reference frames. 2. EG writes the 14-step package and `render-plan.json` in house prompt style. 3. HR sets the timing per shot. 4. HS prices every line (generation estimates, vendors, music) into `budget.xlsx`. 5. MZ checks the schedule if constrained, and KR books vendors as quotes only (delegated runs). 6. HM presents the G3 pack to 39: per-item cost, total, cap, first draft-only render. 7. ZB logs the price and 39's yes/no.
Done when: 39's yes is logged. With no yes there is no render, booking or purchase.

**SOP-U09 Production and internal review (EG, HR, SM, RS, MN)**
1. One cheap draft first. RS checks it and HM shows it to 39 before scaling. 2. EG generates the approved shots and logs prompt, estimate and billed cost. 3. HR assembles the motion and cut-downs. 4. SM delivers the audio to spec. 5. RS runs continuity and visual QA, and MN runs the brand check. Fails go back to the maker through HM.
Done when: every deliverable exists at spec, RS pass and MN pass.

**SOP-U10 Delivery record (ZB)**
ZB lists every acceptance line and SOP check with its evidence path, or marks it missing. No verdict. HM presents it to 39. A missing line goes back to the named stage (max 3), then 39 decides.
Done when: `audit.md` carries a one-word verdict.

**SOP-U11 Delivery and close (HM, AM, DR, HS, ZB, KR)**
1. HM sends 39 the report and the verdict. 2. 39 approves (G4b). 3. AM sends to the client or queues publishing. 4. DR files masters and sources. 5. HS raises the invoice and records invoiced vs collected. 6. KR (or HM) files the closing receipt. 7. ZB logs the close.
Done when: the run is Delivered → Published or Paid, and nothing is open.

**SOP-U12 Change order (HS, HM, 39)**
Any client change after G3: HS prices it, HM writes the impact (stages re-entered, time), 39 approves, and the run re-enters U8. Never absorbed silently.

**SOP-U13 Stale run and escalation (KR/HM, ZB)**
The watchdog flags runs with no receipt for 24 h. HM either unblocks the run (names the owner and the missing input) or marks it Blocked with a reason and tells 39 in the next report. Every escalation to 39 is one question with options.

MIZAN v2.0 (2 Dec 2026): SOP changes and Mizan's own SOPs SOP-MZ01..07 are in knowledge/unmade/sops-mizan-v2.md; stations S01-S24 in knowledge/unmade/stations-v2.md.
