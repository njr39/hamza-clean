# Drive vs Repo: Focused Diff Checklist (4 Dec 2026)

Scope is exactly these two items:
1. Backstage -> frontstage live routing
2. New environment creation rules

Sources checked:
- Drive: `Unmade_Hamza-Clean` folder (`1A3bgWevozVSIghl1mFuyf5l4jvSwpk8I`)
- Drive: extra folder (`1cMKyV2aPHT4HMXdALfKQoFpD3w5e3qPR`)
- Repo: current branch `cursor/4dec-golive-1cb6`

---

## 1) Backstage -> frontstage live routing

### DIFF-ROUTE-01 - 2D brief payload lacks target environment
- Target behavior (from request): 2D brief can specify target environment and open one chain with env-aware checkpoints.
- Current code:
  - [`/workspace/stage-2d.html`](../stage-2d.html): sends `send({type:"brief", task:t.value})` only.
- Gap:
  - No `project`, `env`, `station`, or routing hints in 2D brief payload.
- Change needed:
  - Extend payload to include `project` or `env` selector in 2D UI.

### DIFF-ROUTE-02 - Checkpoint event does not carry env/station/zone
- Target behavior: each step emits `checkpoint {chainId, env, station, step, zone}`.
- Current code:
  - [`/workspace/brain.mjs`](../brain.mjs): `send({ type: "checkpoint", chainId, project, gate, done, total })`.
- Gap:
  - `env`, `station`, `zone` are missing.
- Change needed:
  - Add these fields when computing checkpoints in chain execution.

### DIFF-ROUTE-03 - 3D environment updates are project-name fuzzy match, not explicit env checkpoint
- Target behavior: frontstage lights station and moves to active env from explicit env checkpoint, no refresh.
- Current code:
  - [`/workspace/src/js/29-env-scenes.js`](../src/js/29-env-scenes.js): `envOnCheckpoint(e)` matches by `e.project` string against environment name, then fetches checkpoint.
- Gap:
  - No explicit env identity, station, zone.
  - No camera/zone movement directly bound to checkpoint metadata.
- Change needed:
  - Consume `e.env/e.station/e.zone`.
  - Add deterministic stage-light + camera/zone focus logic from those fields.

### DIFF-ROUTE-04 - Replay on reconnect is partial
- Target behavior: second screen gets live chain state via connect replay.
- Current code:
  - [`/workspace/brain.mjs`](../brain.mjs): on connect sends `hello`, world/stats, Hamza history, and running `start/working` replay.
- Gap:
  - No direct replay of `chain_start/hold/checkpoint` snapshot for active chain state.
- Change needed:
  - Add chain-state replay payload on connect (latest chain status + checkpoint snapshot).

### DIFF-ROUTE-05 - UNMADE lock behavior is implemented but not surfaced with env/station checkpoint contract
- Target behavior: generation waits at 08/step 12 and hold visible in both views.
- Current code:
  - [`/workspace/brain.mjs`](../brain.mjs): UNMADE gate logic and script approval lock are implemented.
- Gap:
  - Hold exists, but does not currently use explicit env/station/zone checkpoint fields requested above.
- Change needed:
  - Keep existing lock logic, enrich emitted checkpoint contract and both clients' handling.

---

## 2) New environment creation rules

### DIFF-ENV-01 - Rules exist in contract text but not fully enforced in runtime
- Target behavior: if id taken, force new id; never overwrite existing unless 39 names exact one.
- Current code:
  - Contract guidance in [`/workspace/contracts/01-Karsa.txt`](../contracts/01-Karsa.txt) and `BUILDING AN ENVIRONMENT` block in [`/workspace/brain.mjs`](../brain.mjs).
- Gap:
  - No hard runtime guard that rejects overwrite/mutation on id collision during env creation flow.
- Change needed:
  - Add id-collision enforcement at creation entrypoint.

### DIFF-ENV-02 - Registry exists and mostly matches metadata
- Target behavior: new env appears in `/api/env-registry`.
- Current code:
  - [`/workspace/brain.mjs`](../brain.mjs): `/api/env-registry` built from `world.json` + `vendor/env/*.js`.
- Gap:
  - Registry does not enforce "lead agent required on creation".
- Change needed:
  - Validate creation payload requires lead/orchestrator and store it in world metadata.

### DIFF-ENV-03 - World metadata shape includes tabs/palette/purpose/chroma/stage_slot
- Target behavior: world entry has id/name/palette/purpose/created/chroma/tabs/stage_slot optional.
- Current code:
  - [`/workspace/world.json`](../world.json): present for live environments.
- Gap:
  - Not all entries show explicit lead field.
- Change needed:
  - Standardize lead/orchestrator as mandatory for newly created environments.

### DIFF-ENV-04 - Elastic tether default behavior is present
- Target behavior: each environment has own radial slot and tether to core.
- Current code:
  - [`/workspace/src/js/16-world.js`](../src/js/16-world.js): `Elastic.addEnvironment("env:"+id, {home, tetherTo:[{id:"KR",k:40}]})`.
- Gap:
  - Slot/tether assignment is runtime behavior, but creation pipeline does not validate slot conflicts before writing metadata.
- Change needed:
  - Add slot allocation/validation policy in creation path.

### DIFF-ENV-05 - stage_slot:false behavior is present
- Target behavior: removed from ring/Pitch Studio but code remains.
- Current code:
  - [`/workspace/world.json`](../world.json): `stage_slot:false` for `elbatron-talent`.
- Gap:
  - No automated lifecycle state machine around hidden/live/draft transitions.
- Change needed:
  - Add explicit status/state field and transition rules.

---

## Implementation-ready acceptance checks

1. 2D brief sends env/project, and 3D shows `chain_start` in under one second.
2. `checkpoint` payload includes `env`, `station`, `step`, `zone`.
3. 3D highlights exact station and zone from payload; no project-name guessing.
4. Reconnected client receives active chain checkpoint snapshot and renders current state immediately.
5. New env creation rejects id collision unless explicitly forced by 39 override path.
6. New env cannot be created without lead/orchestrator metadata.
7. New env appears in `/api/env-registry`, occupies dedicated ring slot, and runs full station walkthrough test.
