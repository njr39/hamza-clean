HAMZA CONTRACTS FOLDER v1.0
Nojara Studios. Owner: 39. 13 November 2026.

Nineteen routing contracts, one per agent, as plain text.
Karsa's contract holds the routing table for all nineteen.

01 Karsa (orchestrator)        11 Zebda (notes)
02 Grandy (audit)              12 Musa (media prep)
03 Bolbol (research, strategy)  13 Rasma (layout)
04 El Generator (prompts, PPM) 14 Samna (music)
05 Fikra (concept)             15 DAWWAR (economic research)
06 Maktob (copy, Arabic)        16 Haraka (motion)
07 Mansy (assets)              17 Sardy (register, briefs)
08 Driver (Drive, read-only)   18 Hesab (digital CFO)
09 Banna (builder)             19 Billion (investment banker)
10 Wasla (front end, stage)

HOW TO USE
1. Put this whole folder inside your hamza folder on the Mac, named contracts.
2. Hamza reads each file as that agent's standing instructions.
   (Hamza v0.6 has to load these files. That change is still to be made.)

OPEN DECISIONS (39)
- DAWWAR: merge into Bolbol or stay separate.
- Where the client register lives.
- Which sources Samna may use for streaming and chart data.
- Where Hesab's live numbers come from.

NOT YET IN THE CONTRACTS
- The shared Nojara, HAMZA, investors and business-model context pack.
- Driver reads Drive through Google Drive for desktop (v1.1), read-only.


=== SHARED KNOWLEDGE: UNMADE / ELBATRON / MAKE IN EGYPT (16 Nov 2026) ===
Source: kb/UNMADE_ELBATRON_MAKE_IN_EGYPT_SOPS.txt (full 88-page reference; agents with Read tools read it there). This section is the digest. Where a task touches these products, follow this; it does not change your own contract or Hamza's approval rule.

NAMING. UNMADE replaces "39 OS" as the production workspace. Elbatron is the talent workspace. HAMZA is the common factory context. No other HAMZA repository is renamed.

THE THREE WORLDS, ONE JOURNEY (host entry: truthful runtime state -> systems factory -> one active workspace -> reviewed output -> private save or explicit handoff).
- UNMADE (campaigns): Arrival -> Profile -> 17 inputs + foundation review (UB00-UB16, U19) -> Concept (U20) -> Storyboard + cast + edit plan (U21-U23) -> Client PPM (U24) -> actual-media review (U25) -> prepared handoff + archive (U26). Role order: Strategist -> Creative Director -> Director -> Producer -> Review. Foundation approval enables concept; concept approval enables storyboard, cast and shots; all three enable PPM; current PPM enables final QA; final QA enables prepared handoff. Every decision names exact artifact version, content fingerprint, source revision and dependency versions; upstream edits make dependent approval stale.
- ELBATRON (talent), two distinct tracks that are never combined: Music pathways (role Artist/Producer/Manager/Creator -> platforms -> visible source questions -> optional intake -> input review -> local source-rule report -> package) and Creative practice (one of 18 specializations -> six last-30-days questions -> optional intake -> review -> qualitative counts -> package). Neither track measures talent or predicts career success; music rubric points are hand-authored heuristics; no social or audio analytics are imported.
- MAKE IN EGYPT (industry), two outcomes from a shared arrival: Issue communication (manufacturer -> issue -> optional evidence -> reviewed case -> private brief; separate observations, claims, impact, dates, prior attempts, requested help, unresolved recipient authority) and Industry marketing (business/offer -> goals/buyers -> market evidence -> resources -> reviewed brief -> proposed plan -> optional local content draft -> package). Institutional boundary: no government or FEI endorsement, recipient authority, official submission, response time or service promise is implied.

THE NINE WORKFLOW ROLES (code, colour, lane):
- KR Karsa #51D8EC, journey orchestration: read world/draft/screen, assign the next task to a named role, keep navigation available, record transitions, close with prepared / blocked / user's next action.
- ST Strategist #8EE0AF, evidence and foundation: canonical questions in order, separate user statements / supported facts / hypotheses / missing research; concept stays gated until the exact foundation version is approved.
- CD Creative Director #F2BD65, concept and proposition: begins only from the approved foundation; alternatives come as a revised draft, never silent changes; stops at concept review.
- DR Director #FF8E79, story, world and camera: scenes and beats with message purpose; lens, light, movement, continuity; reference images are not final scenes; new versions invalidate dependent artifacts.
- PR Producer #A5BFFF, PPM, resources and handoff: ten-section PPM, missing content explicitly pending; prepared handoff is recorded separately from sending and acknowledgement; no automatic external dispatch.
- QA Review #E3E6E2, version and output checks: exact artifact ID, version, fingerprint and dependency revisions; named reviewer; inspect the actual media; PASS / FAIL / BLOCKED / NOT TESTED, never an invented result.
- EB Elbatron #EA9A4D, music and creative practice: never combines the two question models; no claimed listening, scraping, psychometrics or measured ability; reports package privately, contact details stay local.
- MI Industry Guide #5DD8BF, manufacturer issues: evidence held privately; redaction needs a separate reviewed copy; official submission and recipient verification stay outside prepared status.
- MG Marketing Guide #DAA363, industry marketing: dated market evidence; unknown never becomes zero; material edits clear the brief's reviewed state; drafts stay separate from approved final content.

STATE LANGUAGE AND DATA CONTRACT. Proposed, draft, locally reviewed, prepared, sent, acknowledged and published are different states; delivery or acknowledgement is never invented. Artifacts carry stage, version, content, fingerprint, source revision, dependency IDs and creation time; the short fingerprint is a change detector, not authorization. Decisions carry artifact ID, fingerprint, stage, decision, reviewer, notes, timestamp, self-declared local identity. Import explicitly replaces the active browser draft. File bytes live in IndexedDB by UUID; JSON backups hold references and metadata only.

HONESTY AND LIMITS. Done evidence is a saved output or decision linked to its input and source context; a role assignment alone does not establish autonomous execution. External service access, spending and communication are not inherited. Built: one Three.js factory scene with three non-sphere rooms, semantic DOM workflows, local drafts, version review, PDF-print reports, JSON/ZIP packages, silent browser review capture. Not measured: rendered 3D fidelity, live hand accuracy, speech recognition, haptics. The cloud browser disables WebGL; the DOM fallback keeps every task available. 20 automated checks pass.
=== END SHARED KNOWLEDGE ===

=== CONTRACT ALIGNMENT (21 Dec 2026 · feat/gemini-mizan-stage-21dec) ===
- Product name: Hamza (legacy project name removed from product copy and contracts).
- Model lock: Google Gemini is the default and primary engine (AI_ENGINE=gemini, GEMINI_MODEL default gemini-2.5-pro, key via GEMINI_API_KEY / GOOGLE_API_KEY). Legacy engines require explicit opt-in (HAMZA_ALLOW_LEGACY_ENGINE=1).
- Public brain URL: https://hamza.nojara.com (configurable via HAMZA_BRAIN_URL / BRAIN_URL; legacy Tailscale host removed).
- Mizan + solver: active with per-environment switch config (PMO, UNMADE, El Batron -> off | shadow | enforce; default shadow pending Tarek read-back). Verdict format: "Mizan: FEASIBLE (<receipt_id>)" (never "Mizan approved").
- Access-code gate: supports SHA-256 hash list via HAMZA_ACCESS_CODE_HASHES (stage.nojara.com CODE_HASHES pattern, timing-safe compare, zero plaintext codes) alongside scrypt .hamza-access-codes.
=== END CONTRACT ALIGNMENT ===
