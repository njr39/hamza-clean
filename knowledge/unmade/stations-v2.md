## 5. UNMADE stations: pipeline v2, 12 stations in 4 zones (build 4 Dec 2026)

UNMADE produces video ads. This list replaces every earlier UNMADE pipeline: Operating Pack U1–U11, Mizan S01–S24, the 25-step world workflow and UNMADE-WORKFLOW-12-v1.
Source: HANDOFF_BUILD_RUN_4DEC2026 (from 39, routed by Hamza, 4 Dec 2026), plus 39's change on the call at 05:36 Cairo (no pricing inside UNMADE in this run).
The live stage reads the same list from `vendor/env/unmade.workflow.json` (`stages`, `zones`, `gates`).

**Legend.** Mizan role: **R** does the work · **C** consulted · **I** informed · **–** not involved. "Holds" = what Mizan's result can stop. Mizan reports FEASIBLE / INFEASIBLE / UNRESOLVED; he never approves.

### 5.0 The 4 zones
| Zone | Stations |
|---|---|
| **Win** | 01 The Deal · 02 The Brief · 03 The Market |
| **Think** | 04 The Insight · 05 The Strategy · 06 The Routes |
| **Decide** | 07 The Verdict · 08 The Script · 09 The Plan |
| **Ship** | 10 The Shoot · 11 The Final Cut · 12 The Premiere |

### 5.1 The 12 stations
| # | Station | Zone | Client output | Owner (A) | Gate | Work inside the station (old station) | Mizan role | Module | Holds | Mizan must NOT |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 | **The Deal** | Win | proposal + agreement | 39 (G0) · HM (proposal) | **G0 Deal (39)** | lead, qualify and scope, proposal and agreement (S01, S02, S04) | **C** | MZ-COMMERCIAL (quick capacity check only) | Nothing; HM tells 39 if INFEASIBLE | Reply to a lead, say yes or no to the client |
| 02 | **The Brief** | Win | locked brief, with the client's logo from its website on a transparent background | HM | **G1 Brief Lock (HAMZA)** | brief intake, Mizan-ready field check (S05) | **C** | (field check) | G1 only through HM | Assume a deadline |
| 03 | **The Market** | Win | market snapshot | BL | — | client dossier and market (S06) | – | — | — | Read research |
| 04 | **The Insight** | Think | insight slide | BL | — | research and insight, claim ledger, music intelligence (S07) | – | — | — | Judge an insight |
| 05 | **The Strategy** | Think | one-page strategy | FK | — | creative strategy (S08) | I | — | — | — |
| 06 | **The Routes** | Think | routes deck | FK | — | three creative routes (S09) | **R** (tags) · C | MZ-FEAS quick, MZ-VARIANTS (on request) | Nothing (advice to FK) | Rank routes by quality, pick a route, rewrite an idea |
| 07 | **The Verdict** | Decide | route confirmation | 39 or client (route) · ZB (decision sheet) | **G2 Route (39 or client)** | claim check, feasibility receipt, decision sheet, route choice, Vision Lock (S10) | **R** (part 2) | MZ-FEAS | **G2:** INFEASIBLE → back to FK; UNRESOLVED → one question to 39 | Issue the verdict |
| 08 | **The Script** | Decide | treatment + script, EN and AR | 39 (client approval) · KT (script) | **Client approval of the script** | director's treatment, treatment plan, script and copy EN/AR, duration check, layout (S11) | **R** (duration check) | MZ-VERIFY (text) | Nothing; KT fixes NON-COMPLIANT lines before client approval | Edit the script |
| 09 | **The Plan** | Decide | Master PPM | EG | — | casting, wardrobe, locations, camera and light, shot list, post plan, package, render plan, Master PPM, schedule (S12) | **R** (pre-flight) · C (schedule) | MZ-VARIANTS pre-flight, MZ-FEAS, MZ-BUDGET (information only) | Prompts NON-COMPLIANT go back to EG | Change a shot |
| 10 | **The Shoot** | Ship | review gallery | EG | — | stills, image-to-video per shot, clip verification, visual QA (S14, S16) | **R** (verify) | MZ-VERIFY | Clip NON-COMPLIANT → EG regenerates within the retry reserve | Regenerate itself |
| 11 | **The Final Cut** | Ship | film in every ordered size | HR / PO | — | cut plan, sound, edit and finishing, masters and cut-downs, clearances, brand check (S17–S21) | **R** (cut plan, verify) | MZ-CUTPLAN, MZ-VERIFY | NON-COMPLIANT master → HR fixes before G4 | Write `cut-list.json`, pass the master |
| 12 | **The Premiere** | Ship | delivery folder | 39 (G4) · ZB (record) · HM (close) | **G4 Delivery (Zebda's record, then 39)** | delivery record, send or publish, file, close, learn (S22–S24) | C (evidence) · **R** (preferences) | MZ-VERIFY (evidence), MZ-PREF | 39 may not be shown a master MZ-VERIFY marked NON-COMPLIANT without the reason | Issue a pass, send |

**Gates (5).** G0 Deal (39) · G1 Brief Lock (HAMZA; 39 if a new client) · G2 Route (39 or the client) · client approval of the script · G4 Delivery (Zebda's record, then 39). The production-planning stop and the draft-clip stop are removed: generation follows 09 The Plan directly.

**No pricing in UNMADE in this run (39, 4 Dec 2026, 05:36 Cairo).** No UNMADE client output carries a price, a quote, a cost line or an invoice; that includes 01 The Deal and 12 The Premiere. The AI production quotation is the next upgrade. Other environments still price, based on the request, its SOP and its intent.

### 5.2 ASSUMPTIONS (owner 39)
- ASSUMPTION (owner 39): what G0 Deal approves without a quote: scope, deliverables, sizes and deadline only.
- ASSUMPTION (owner 39): the agreement at 01 carries no commercial terms in this run.
- ASSUMPTION (owner 39): generation is still logged per shot (credits used) for internal records, and the run stops by itself only if it would pass a cap 39 has set. Mizan's budget receipt stays as information, not a gate.
- ASSUMPTION (owner 39): no invoice at 12 The Premiere in this run.
- ASSUMPTION (owner 39): the client gets a real output at all 12 stations, including 03 to 05.
- ASSUMPTION (owner 39): which old station's work sits inside which new station (the "Work inside the station" column) and the Owner (A) per station are Karsa's mapping, not 39's words.

### 5.3 Worked example: the Shark Tank film (11 shots), what Mizan says at each gate
_Illustrative._
- **07 MZ-FEAS.** Deliverables: 1 film, 3 ratios. If the deadline is 3 days and VO is not yet recorded → the solver returns a plan only if VO lands by day 2; the sensitivity line says so. If the deadline is earlier than the shortest plan → INFEASIBLE, with the fastest alternative (e.g. drop the 1:1 cut-down).
- **11 MZ-VERIFY.** A 9:16 master rendered at 1920×1080 → NON-COMPLIANT (aspect 16:9). A master with VO 2.3 s longer than picture → NON-COMPLIANT. Colour grade looks off → REQUIRES REVIEW (a machine can't judge it; RS looks).

---
