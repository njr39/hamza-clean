# Conflicts between HAMZA-AGENTS-FIX-PACK Part 4 and what is already in the repo

Step B, 29 Nov 2026. Rule applied: where existing text and Part 4 disagree, the existing text is kept and the difference is listed here for 39 to decide. Nothing below has been changed in the existing text.

How Step B changed things: `contracts/_preamble.txt` is new (Part 2, verbatim). Guides got only the fields that were missing. Twelve guides are new. `roster.json` got title, guide, writeScope and defaultHandsTo for all 21 agents, plus an HM entry under `master`. Backup of the old guides and roster: `_backup-stepC-20261129/`.

## A. Differences in a field both sides have (mine kept)

| # | Agent | Field | Mine (kept) | Part 4 |
|---|---|---|---|---|
| 1 | BN | Write scope | `vendor/env/*`, `src/js/*` (only the files the card names), `world.json`, `assets/3d/*` (contract 09-Banna.txt line 163) | `world.json`, `server/*`, `brain.mjs` (only the functions the card names), `mizan/*`, build config |
| 2 | BN | Hands to | Wasla, then Rasma, then Grandy | WS or RS |
| 3 | RS | Write scope | `styles/*`, `src/css/*`, design token files | `styles/*`, design tokens (no `src/css/*`) |
| 4 | HR | Write scope | `motion/*` and UI animation constants named by the card | same meaning; wording differs only |
| 5 | GD | Role | `contracts/guides/GD.txt` describes a project-coordination role (registration, dependency planning, version control, handoff reconciliation, approval queue; "COO title"). `contracts/02-Grandy.txt` describes an auditor. | Independent auditor: PASS, FAIL or UNRESOLVED |
| 6 | GD | Hands to | Contract 02 section 3: Grandy reports to Karsa and 39 | HM |
| 7 | KR | Role in the chain | Master contract Rule 5 in the contracts: Karsa routes every build, tweak and agent task. `dispatch.mjs` has Karsa start chains. | Karsa is not a mandatory step and does not route work HM did not delegate |

Item 5 is the one that matters most: the guide that loads into Grandy's prompt today does not describe an auditor. The Part 4 fields are appended to it, but its body still says coordinator. Decide whether to replace the GD guide body.

## B. Structure and naming

| # | Item | Mine | Part 4 / preamble |
|---|---|---|---|
| 8 | Guide file type | `.txt`. `guideFor` in `brain.mjs` reads `contracts/guides/<CODE>.txt`. | `.md`. The preamble text also says `contracts/guides/<CODE>.md`. |
| 9 | Numbering | Contract files: 07 Mansy, 08 Driver, 09 Banna, 10 Wasla, 17 Account-Manager | Pack: 09 Mansy, 15 Driver, 16 Banna, 17 Wasla, 13 Sardy |
| 10 | Names | File `17-Account-Manager.txt`, roster name Sardy; file `03-Bilal.txt`, roster name Bolbol; `05-Fakir.txt` and `06-Katib.txt`, roster names Fikra and Maktob | Pack uses Sardy, Bolbol, Fikra, Maktob. This is the open naming question the pack's build order schedules for a role-edit run. |
| 11 | HM in the roster | `roster.json` `agents` has 20 entries and no HM. The Hamza contract is `21-Hamza.txt`. | 21 agents. Step B put HM under a separate top-level `master` key, not in `agents`: adding it to `agents` made 7 more tests fail (stage hologram kinds, roll call and brief-chain tests iterate that list and have no HM). Step C must read `roster.master` for HM runs, or the stage and tests must learn about HM. |

## C. Paths named in Part 4 that do not exist in this repo

None of these folders exist today: `styles/`, `public/`, `server/`, `i18n/`, `motion/`, `audio/`, `finance/`, `investment/`, `records/`, `generations/`, `runs/`, `assets/refs/`. Also missing: `knowledge/_INDEX.md` and `contracts/profiles/ksa.md`, both of which the preamble tells every agent to read first.

The real stage source is `stage.html`, `src/css`, `src/js` and `vendor/env`.

- **Wasla (WS):** Part 4 scope is `stage-2d.html`, `public/*`, `styles/*`, front-end JS. In `roster.json` it is `stage-2d.html`, `public/*`, `styles/*`. It has no `src/` path, so Wasla could not edit `src/js`. Step D lists `src/js`, `vendor/env`, `stage.html` and `stage-2d.html`. Needs your decision before Step C enforces scopes.
- `writeScope` entries for KT, SM, DW, HS, BI, ZB, DR, EG, MU and HM point at folders that do not exist yet. A write allowlist would let them create those folders.
- Preamble rule 4 saves outputs to `runs/<runId>/...`, a folder that does not exist yet. Step C has to create it.

## D. Things Step C must decide

- **Write tools today (brain.mjs:785, :824):** only RS, HR, MU, EG have write tools, confined to `workspace/`. BN and WS have Bash with no limits (`tools.mjs:23`), which bypasses any path allowlist.
- **Part 5 Step C item 4** gives write tools to WS, BN, RS, HR, KT, MU, EG, SM, DR, ZB, HM. Step C must also decide what to do with Bash for BN and WS.
- **`defaultHandsTo`:** null for HM (first agent in the chain), DR (the requester) and ZB (none). The text is in each guide.
- **Existing guides:** the nine existing guides (BL, EG, FK, GD, KR, KT, MU, RS, ZB) keep their own In, Out and Done text. I did not compare it line by line with Part 4's In, Out and Done lines, so any differences there are not listed above.
- **Part 1 claim not confirmed:** Part 1 says Grandy is not appended in the fixed-workflow path. Step A did not confirm that, so it is still to check in Step C.


## Mizan v2.0 text update (2 Dec 2026, 15:00 Cairo, 39: "update Mizan based on attached and align everyone")
Source: mizan-role-update-v2.md (EL Hamza pack, company standard) and MZ-contract-v2.md. Rule used: keep the older text, add v2, log every contradiction here. **Where they disagree, v2 governs on paper.** All v2 module switches are OFF (no Mizan code changed), so nothing changes in a live run until Part B (run 4) and 39's own words.

| id | Older line (kept) | v2 line | Effect today | 39 decides |
|---|---|---|---|---|
| C-MZ2-01 | 20-Mizan.txt, 2 Dec upgrade: "Do not price generation runs: 39 does not want a pricing step" | MZ-BUDGET checks cost vs cap at G3 and the draft re-check before Go | None: MZ_BUDGET is off until M1 (run 4) | Keep a pricing check at G3 (v2), or keep "no pricing step" (morning rule). RUN-CAP / MONTH-CAP still unset |
| C-MZ2-02 | 20-Mizan.txt 12:05 D "NO BREAK IN THE AUTOMATION: Mizan never adds a stop"; v0.1 §9 "does not insert hard gates" | UNRESOLVED / NOT VERIFIED always HOLD G2 and G3 | None until MZ_FEAS / MZ_BUDGET enforce (Part B) | Confirm gates may hold on Mizan results |
| C-MZ2-03 | 20-Mizan.txt 2 Dec "DEFAULT DEADLINE 30 minutes; never INPUT_INCOMPLETE for a missing deadline" | Never invents an input; HM: missing deadline at G1 = back to requester | Both apply: the 30-minute default is 39's own rule, so a solve may use it **labelled as an assumption, owner 39**; client G1 briefs still need a real deadline | Confirm this reading |
| C-MZ2-04 | 12:05 B "Creative chain, one house style: Mizan generates the variations and writes them the way 39 prompts" | Never #4: does not judge taste. MZ-VARIANTS counts, filters by hard rules, ranks by soft rules; FK chooses; EG writes prompts | Mizan proposes the variation batch and pre-flights prompts against the house-style rules; prompts are EG's, the choice is FK's, taste is GD's and 39's | Confirm |
| C-MZ2-05 | Session note this morning: "rule QA Mizan, taste QA Zebda and 39" | Mizan measures, Grandy audits, Zebda records (pack decision Z1) | Grandy holds every verdict | Say if you want Zebda as auditor instead |
| C-MZ2-06 | 12:05 A "Blueprint checker ... refuses broken ones" | Never approves or refuses; System Factory X2: feasibility receipt, measurable rules COMPLIANT / NON-COMPLIANT, GD gives the verdict | The SOP/RACI/business-model checks stay, reported as COMPLIANT / NON-COMPLIANT evidence | None |
| C-MZ2-07 | 12:05 C and Variation Engine 3/4: 39's decisions as a ranking input, "predicted verdict" | MZ-PREF: off until 20 logged verdicts (PREF-MIN), versioned, never a verdict, never overrides a rule | Ranking may cite the decisions digest as context; no "predicted verdict" column until MZ-PREF is on | None |
| C-MZ2-08 | v0.1 status words INPUT_INCOMPLETE, UNAVAILABLE, CANCELLED | v2 families: FEASIBLE/OPTIMAL/INFEASIBLE/UNRESOLVED, COMPLIANT/NON-COMPLIANT/NOT VERIFIED/REQUIRES REVIEW, EXACT/ESTIMATED/NOT COMPUTED, PROPOSED, RECORDED/INSUFFICIENT DATA | Old words map to UNRESOLVED (feasibility) or NOT VERIFIED (rules) | None |
| C-MZ2-09 | v0.1 and UNMADE v1.0: write scope none; hands to ZB | v2: writes only runs/<id>/mizan/, receipts/MZ-*, knowledge/mizan/preferences-v*; hands to GD, FK, EG, HS, HR/PO, DW, BI, HM | Code still gives Mizan no write tool (Part B) | None |
| C-MZ2-10 | v2 pack §12 Part A: "run on HAMZA-CLEAN, do not touch the live ELCEREBRO; wait for APPROVED mizan-v2-text; commit on a git branch" | 39's direct order today: update Mizan and align everyone | Applied to the live brain (text only, backups .bak-mzv2-20261202) and mirrored to HAMZA-CLEAN where the file was unchanged there. No git commit made (the VM cannot run git safely there) | Commit HAMZA-CLEAN yourself when ready |
| C-MZ2-11 | world.json UNMADE has 11 stations (U1–U11) | v2 stations table: 24 stations (S01–S24) grouped into 9–12 zones | No change to world.json or the scene in this text update | Whether to re-map the UNMADE zones to S01–S24 |
| C-MZ2-12 | 02-Grandy.txt, 30 Nov: "Main stage: no Grandy audit on any task" | v2: Grandy reads every Mizan receipt and gives the G2 / G4a verdict | v2's Grandy lines apply to UNMADE and partner runs that already have a Grandy audit; the main stage stays 39's alone | Confirm |
| C-MZ2-13 | contracts/unmade/UNMADE-Crew-Plan.md lines 49 and 68: "Mizan's originality check" | Never #4: Mizan does not judge originality (Fikra and Grandy do) | Not changed (step 10 lists, does not edit). Read it as "Mizan's measurable checks"; originality stays with FK / GD | Whether to edit the crew plan line |
