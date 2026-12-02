## 5. UNMADE stations: from marketing to the final edited video

The live UNMADE world has 9 stations (Brief, Research, Strategy, Creative routes, Script and treatment, Production planning, Review, Outputs, Delivery). The operating pack has 11 stages (U1–U11). Your request goes further: from **marketing** (before there is a client) to the **final edited video**. That is **24 stations**, grouped so the stage can still light 9–12 zones.

**Legend.** Mizan role: **R** does the work · **C** consulted · **I** informed · **–** not involved. "Holds" = what Mizan's result can stop.

| # | Station | Stage zone (live 9) | Owner (A) | Mizan role | Module | Mizan input → output | Holds | Mizan must NOT |
|---|---|---|---|---|---|---|---|---|
| S01 | **Demand / lead** (inbound DM, referral, outbound) | — (pre-run) | HM (AM replies) | – | — | — | — | Reply to a lead or quote a price |
| S02 | **Qualify and scope** | — | HM | **C** | MZ-COMMERCIAL (quick) | requested deadline + deliverables + current calendar → `capacity-check.md` (FEASIBLE / INFEASIBLE / UNRESOLVED) | Nothing; HM tells 39 if INFEASIBLE | Say yes or no to the client |
| S03 | **Quote** (cost, price, proposal) | — | HS (cost) · DW (price) · HM (proposal) | **R** for the feasibility receipt | MZ-COMMERCIAL | HS cost, DW price, crew capacity, payment terms → `MZ-COMMERCIAL-*.json`: margin vs floor, capacity, cash timing, three options | Proposal send (39 sees the receipt before saying yes) | Set the price (DW) or approve it (39) |
| S04 | **Sign and deposit** | — | 39 | I | — | — | — | — |
| S05 | **Brief intake + G1 Brief Lock** | Brief | HM | **C** | (field check) | brief.json → "Mizan-ready" check: deadline, deliverables with durations, cap_usd, resources present? Missing fields listed for HM | G1 only through HM | Assume a cap or deadline |
| S06 | **Client dossier and market** | Research | BL | – | — | — | — | Read research |
| S07 | **Research and insight** | Research | BL | – | — | — | — | Judge an insight |
| S08 | **Creative strategy** | Strategy | FK | I | — | — | — | — |
| S09 | **Creative concept: three routes** | Creative routes | FK | **R** (tags) · C | MZ-FEAS quick, MZ-VARIANTS (on request) | each route's shots, talent, locations, effects → envelope tag **fits / tight / does not fit** with the reason; on request `variants.json` with counted options | Nothing (advice to FK). FK may keep a "does not fit" route but must say so | Rank routes by quality, pick a route, rewrite an idea |
| S10 | **Validation Gate G2** (BL → MZ → GD) | Creative routes → gate | GD | **R** (part 2) | MZ-FEAS | chosen route(s), deliverables, deadline, budget ceiling, resources → `mizan-receipt.md` + `MZ-FEAS-*.json` | **G2:** INFEASIBLE → GD FAIL → FK; UNRESOLVED → GD UNRESOLVED → one question to 39 | Issue the verdict |
| S11 | **Script and treatment** | Script and treatment | KT (script) · RS (layout) | **R** (duration check) | MZ-VERIFY (text) | `script.md` scenes, VO EN/AR, durations → words-per-second and scene-sum check, COMPLIANT / NON-COMPLIANT per line | Nothing; KT fixes NON-COMPLIANT lines before client approval | Edit the script |
| S12 | **Production planning** (package, shot list, render plan, budget, schedule) | Production planning | EG (plan) · HS (budget) · KR (schedule) | **R** (budget, pre-flight) · C (schedule) | MZ-BUDGET, MZ-VARIANTS pre-flight, MZ-FEAS | `render-plan.json` (model id, quantity, seconds per shot), rates with date, cap → `MZ-BUDGET-*.json`; each prompt vs house + provider rules → pre-flight list | Prompts NON-COMPLIANT go back to EG | Change a shot, raise a cap |
| S13 | **Spend Gate G3** | Production planning → gate | 39 | C | MZ-BUDGET | the receipt is page 1 of the G3 pack | **G3:** NON-COMPLIANT or NOT VERIFIED = no spend | Approve spend |
| S14 | **Stills generation** | Production | EG | I | — | — | — | Call a provider |
| S15 | **Draft clip → 39 looks → Go** | Production | 39 | **C** | MZ-BUDGET re-check | draft's real cost from `cost-log.json` vs estimate | **Go:** over tolerance → re-price first | Type Go |
| S16 | **Image-to-video per shot** | Production | EG | **R** (verify) | MZ-VERIFY | each clip → duration, resolution, fps, aspect vs render plan | Clip NON-COMPLIANT → EG regenerates within the retry reserve | Regenerate itself |
| S17 | **Cut plan** | Production → Review | HR / PO (cut-list) | **R** (recommendation) | MZ-CUTPLAN | shot ids + lengths + target durations per ratio + music BPM/beats + VO timings → `cutplan.md` + `cue-sheet.md` (PROPOSED) | Nothing; HR/PO writes `cut-list.json` with ids exactly as `render-plan.json` | Write `cut-list.json` |
| S18 | **Sound: music, VO, sound design** | Production | SM | C | MZ-VERIFY (audio) | VO and music files → length vs picture, loudness | — | Choose or clear music |
| S19 | **Edit assembly and finishing** (assemble.mjs / ffmpeg) | Review | HR / PO | – | — | — | — | Edit |
| S20 | **Masters and cut-downs** 16:9 · 9:16 · 1:1 | Outputs | HR / PO | **R** (verify) | MZ-VERIFY | each master → specs, audio length, loudness, cut positions within 1 frame of `cut-list.json` → `verify-report.md` | NON-COMPLIANT → HR fixes before G4a. REQUIRES REVIEW → listed for GD | Pass the master |
| S21 | **Internal review** (continuity, brand) | Review | RS · MN | I | — | RS/MN get `verify-report.md` | — | Judge the look |
| S22 | **Final audit G4a** | Review → gate | GD | C | MZ-VERIFY (evidence) | — | GD may not PASS a master that MZ-VERIFY marked NON-COMPLIANT unless GD writes why the rule does not apply | Issue PASS |
| S23 | **Delivery G4b, send, invoice, close** | Delivery | 39 (yes) · HM (close) | **R** (variance) | MZ-COMMERCIAL | `cost-log.json`, HS actuals, quote, plan → `variance.md`: hours, spend, margin vs quote | Nothing; feeds DW pricing and HM's report | Invoice or send |
| S24 | **Learn** | — (after close) | MZ (records) | **R** | MZ-PREF | ZB log rows with 39's verdicts → `preferences-v<N>.json` | Nothing; ranking context only | Override a rule or a lock |

**Station map to the live stage (for Banna/Wasla, after run 4):** Brief = S05 · Research = S06–S07 · Strategy = S08 · Creative routes = S09–S10 (G2 badge shows the Mizan receipt id) · Script and treatment = S11 · Production planning = S12–S13 (G3 badge shows MZ-BUDGET total vs cap) · Production = S14–S18 · Review = S19, S21–S22 · Outputs = S20 · Delivery = S23. S01–S04 and S24 sit off-stage in Sardy's and Zebda's panels. Light each station from the run's `env` id, not the project name (creative-technology audit F5.5).

### 5.1 Worked example: the Shark Tank film (11 shots), what Mizan says at each gate
_Illustrative; rates are Higgsfield's published API rates checked 2 Dec 2026; confirm on console.higgsfield.ai before the run._

- **S12 MZ-BUDGET.** Stills 11 × US$0.0032 = US$0.04. Video Kling 2.6: 11 × 5 s × US$0.07 = US$3.85. Retry reserve 20%: (3.85 + 0.04) × 1.2 = US$4.67. Draft clip first: + US$0.35. **Total US$5.02.**
  - With today's cap of **US$1** → **NON-COMPLIANT** (over by US$4.02). G3 holds. This is the honest version of today's silent lock failure.
  - With the recommended **US$10** cap → **COMPLIANT**, headroom US$4.98.
  - With no cap set → cap = 0 → **NON-COMPLIANT**, and HM asks you for a cap at the gate.
- **S10 MZ-FEAS.** Deliverables: 1 film, 3 ratios. If the deadline is 3 days and VO is not yet recorded → the solver returns a plan only if VO lands by day 2; sensitivity line says so. If the deadline is earlier than the shortest plan → INFEASIBLE, with the fastest alternative (e.g. drop the 1:1 cut-down).
- **S20 MZ-VERIFY.** A 9:16 master rendered at 1920×1080 → NON-COMPLIANT (aspect 16:9). A master with VO 2.3 s longer than picture → NON-COMPLIANT. Colour grade looks off → REQUIRES REVIEW (a machine can't judge it; GD and RS look).

---

