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
