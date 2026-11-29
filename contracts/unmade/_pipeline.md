UNMADE Operating Pack v1.0, section 3, as given by 39. Full pack: contracts/unmade/UNMADE-Operating-Pack-v1.0.md

## 3. The UNMADE pipeline: 11 stages, 4 gates, one finish line

This matches the 11-step UNMADE workflow already proposed for `world.json` (limit 12 steps), so it can be built without changing the engine's model.

| Stage | Name | Owner (R) | Contributors | Output file | Exit condition |
|---|---|---|---|---|---|
| U1 | Brief intake | HM | AM (client facts), HS (budget envelope), DR (past files) | `card.json`, `brief.md` | Brief template complete; **G1 Brief Lock** |
| U2 | Client dossier and market | BL | AM, MN (brand assets) | `dossier.md` | ≥5 dated sources, unknowns list, market set (EG / KSA / UAE / none) |
| U3 | Research and insight | BL | SM (music/talent), MU (reference scan) | `research.md`, `claim-ledger.md` | Every question answered or "not found" |
| U4 | Creative strategy | FK | KT (proposition line), AM (audience), HS (envelope) | `strategy.md` | One-page strategy: problem, audience, insight, proposition, mandatories |
| U5 | Creative routes | FK | KT (lines), MU (refs), SM (sound idea) | `routes.md` (3 routes) | Three routes, each with refs and a one-line idea |
| U6 | **Validation Gate** | BL → MZ → GD | — | `claim-ledger.md`, `mizan-receipt.md`, `receipts/VALIDATION-<run>.json` | **G2:** GD PASS, then route chosen by 39 / client → FK writes `vision-lock.md` |
| U7 | Script and treatment | KT (script) + FK (treatment) | RS (treatment layout), MN (brand check), SM (music direction) | `script.md`, `treatment.pdf` | EN/AR complete; brand check pass; client approval if a client run |
| U8 | Production planning | EG | MU (frames), HR (timing), HS (budget), MZ (schedule if constrained), KR (vendors, delegated) | `package.md`, `render-plan.json`, `budget.xlsx`, `schedule.md` | **G3 Spend Gate:** 39's yes on model, quantity, price, total vs cap |
| U9 | Production and internal review | EG (generate), HR (motion/edit), SM (audio) | RS (continuity and visual QA), MN (brand) | masters, `motion-spec.md`, `audio-spec.md`, `visual-qa.md`, `brand-check.md` | All deliverables exist at spec; RS and MN pass |
| U10 | Final audit | GD | — | `audit.md` | **G4a:** PASS (FAIL returns to the failing stage, max 3, then 39) |
| U11 | Delivery and close | HM | AM (send/publish), DR (filing), HS (invoice), ZB (log), KR (closing receipt) | `report.md`, `publish-queue.md`, `filed.md` | **G4b:** 39's yes logged; run state Delivered → Published / Paid |

### 3.1 The four gates
| Gate | Who decides | Passes when | If not |
|---|---|---|---|
| G1 Brief Lock | HM (39 if a new client, a price, or spend over the envelope) | Objective is measurable; audience, final use, formats, language, references and what each controls, locked vs flexible, deadline, budget envelope and owner are all filled; assumptions have owners | Back to the requester with exact missing fields |
| G2 Validation | GD verdict, then 39 / client picks the route | No contradicted claim; no unsupported claim in a route; insight not contradicted; MZ not INFEASIBLE; no market-compliance blocker (KSA profile when active) | FAIL → FK with reasons; UNRESOLVED → one question to 39 |
| G3 Spend | **39 only** | Plan shows per-item and total cost, model, quantity and cap; first paid run is one cheap draft | No render, no booking, no purchase |
| G4 Delivery | GD PASS (G4a), then **39** (G4b) | Every acceptance line met with evidence; client approval logged where needed | FAIL → failing stage; never shown as approved or pending |

### 3.2 Standard chains by job type (GD always last)
| Job | Chain |
|---|---|
| J1 Film / AI ad | HM → BL → FK → KT → [G2: BL·MZ·GD] → FK·KT → MU → EG → HS → [G3] → EG → HR → SM → RS → MN → GD → HM |
| J2 Key visual | HM → BL → FK → KT → [G2: BL·GD] → MU → EG → HS → [G3] → EG → RS → MN → GD → HM |
| J3 Motion | HM → BL → FK → KT → [G2: BL·GD] → MU → HR → (EG if generated) → RS → MN → GD → HM |
| J4 Music-led | HM → BL → SM → FK → KT → [G2: BL·MZ·GD] → MU → EG → HS → [G3] → HR → SM → RS → MN → GD → HM |
| J5 Brand package | HM → BL → MN → FK → RS → KT → GD → HM |
| J6 Treatment / deck | HM → BL → FK → KT → RS → MN → GD → HM |
| J7 Social batch | HM → BL → FK → KT → RS (→ EG if generated, with G3) → MN → AM → GD → HM |
| J8 Spatial creative | HM → BL → FK → [G2: BL·MZ·GD] → MU → SM → RS → (BN → WS build run, separate card) → GD → HM |

HM may drop an agent only with a written reason in `card.json` (e.g. "no music on this job: SM dropped"). HM may not drop BL, GD or ZB.

### 3.3 Run states (no other path exists)
`Proposed → Approved → Assigned → Implemented → Tested → Delivered → Published | Paid`; side exits are `Blocked` and `Cancelled`.
- A stage advances only on a receipt with `status: DONE`.
- `Delivered` needs a GD **PASS**. A FAIL returns the run to the failing stage (max 3 rounds), then escalates to 39.
- A watchdog marks any run with no receipt for 24 h as `Blocked (stale)` and alerts HM.
- The record shows who decided each step: HAMZA / KARSA / 39. History is never rewritten.

### 3.4 Revision policy (proposed default, 39 can change it)
- Internal: max 3 GD FAIL rounds per run, then 39.
- Client: 2 revision rounds included at G2 (route) and at U7 (script/treatment). A change after G3 is a change order: HS prices it, 39 approves it, and the run re-enters U8.
