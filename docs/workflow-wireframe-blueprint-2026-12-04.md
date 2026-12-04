# Workflow Wireframe + Current Build Blueprint (4 Dec 2026)

This is an implementation guide for current code, owners, and execution-ready tasks.

## A) Wireframe: request -> routing -> execution -> approval -> replay

```mermaid
flowchart TD
  user2D[2DStageBriefBox] --> ws[SharedWebSocket]
  user3D[3DStageUI] --> ws
  ws --> brain[brain.mjsRouter]

  brain --> hamza[HM:Hamza]
  hamza --> karsa[KR:KarsaOrchestrator]
  karsa --> chain[runChain]

  chain --> agentSteps[AssignedAgents]
  agentSteps --> checkpoint[checkpointEvent]
  checkpoint --> ws
  ws --> user2D
  ws --> user3D

  chain --> gate08[Gate08ScriptApproval]
  gate08 --> decision39[DecisionBy39Only]
  decision39 --> chain

  chain --> done[ChainStoppedOrDelivered]
```

---

## B) Current build blueprint (as coded)

### 1. Entry surfaces
- 2D stage sends briefs over WS from:
  - [`/workspace/stage-2d.html`](../stage-2d.html)
- 3D stage consumes events from:
  - [`/workspace/src/js/19-brain.js`](../src/js/19-brain.js)
  - env/scene progression from [`/workspace/src/js/29-env-scenes.js`](../src/js/29-env-scenes.js)

### 2. Backend orchestration
- WebSocket message routing:
  - [`/workspace/brain.mjs`](../brain.mjs) (`msg.type === "brief" -> runBrief(msg)`)
- Brief-to-env matching:
  - `envFor(project, task)` in [`/workspace/brain.mjs`](../brain.mjs)
- Chain execution + checkpoints + holds:
  - [`/workspace/brain.mjs`](../brain.mjs) (`runChain`, `checkpoint`, `decide`)

### 3. Environment registry and world model
- Source of truth:
  - [`/workspace/world.json`](../world.json)
  - `vendor/env/<id>.js`
  - `vendor/env/<id>.workflow.json`
- API:
  - `/api/env-registry` in [`/workspace/brain.mjs`](../brain.mjs)

### 4. UNMADE v2 lock
- Gate assumptions and enforcement:
  - Script approval gate at 08/step 12 and post-plan generation behavior in [`/workspace/brain.mjs`](../brain.mjs)

---

## C) Responsibility matrix (agents and ownership)

| Area | Responsible | Accountable | Notes |
|---|---|---|---|
| Master framing, status, escalation | HM | 39 | HM does not approve/publish/spend |
| Routing and dispatch | KR | HM/39 | KR orchestrates chain |
| 3D environments, ring slots, tethers, runtime integration | BN | KR/HM | Implements env scene/workflow files |
| UI panels/widgets/glass chat/live state UI | WS | KR/HM | Owns UI/UX integration |
| Visual/design direction and output review | RS | HM/39 | Reviews and signs design direction |
| Decisions log / run records | ZB | HM/39 | Records decisions and stop points |
| Business/project audit (where enabled) | GD | HM/39 | Main-stage technical work excludes GD audit per rules |

---

## D) Execution-ready task set (now)

These tasks are directly actionable against current code.

### Task R1 - Explicit env-aware brief routing
**Owner:** WS + BN  
**Files:**
- [`/workspace/stage-2d.html`](../stage-2d.html)
- [`/workspace/brain.mjs`](../brain.mjs)
**Done when:**
- 2D brief payload includes target env/project.
- Backend routes deterministic env workflow without name-guess matching.

### Task R2 - Checkpoint contract upgrade
**Owner:** BN  
**Files:**
- [`/workspace/brain.mjs`](../brain.mjs)
**Done when:**
- `checkpoint` event carries `{chainId, env, station, step, zone}`.
- Existing fields (`project`, `gate`, `done`, `total`) remain backward-compatible.

### Task R3 - Frontstage station/zone live response
**Owner:** WS + BN  
**Files:**
- [`/workspace/src/js/19-brain.js`](../src/js/19-brain.js)
- [`/workspace/src/js/29-env-scenes.js`](../src/js/29-env-scenes.js)
**Done when:**
- 3D uses explicit checkpoint fields to light station and active zone.
- Camera/zone focus reacts live without refresh.

### Task R4 - Connect replay parity for active chain state
**Owner:** BN  
**Files:**
- [`/workspace/brain.mjs`](../brain.mjs)
- [`/workspace/src/js/19-brain.js`](../src/js/19-brain.js)
- [`/workspace/stage-2d.html`](../stage-2d.html)
**Done when:**
- Reconnected clients receive active chain/checkpoint snapshot and render current step/hold immediately.

### Task E1 - Environment creation enforcement
**Owner:** BN  
**Files:**
- [`/workspace/brain.mjs`](../brain.mjs)
- [`/workspace/world.json`](../world.json)
**Done when:**
- ID collision is blocked unless explicit override path is provided by 39.
- New environment requires lead/orchestrator metadata.
- Slot assignment validated before write.

### Task E2 - Unmade mapping policy for new environments
**Owner:** KR + BN  
**Files:**
- [`/workspace/contracts/01-Karsa.txt`](../contracts/01-Karsa.txt)
- [`/workspace/brain.mjs`](../brain.mjs)
**Done when:**
- New env workflow can map onto 12 stations / 4 zones where required.
- 39 gates are preserved at 01, 07, 08, 12.

---

## E) Live execution note

The public/live links are runtime surfaces hosted from the Mac funnel:
- https://apples-macbook-pro.tail930d9f.ts.net/
- https://hamza.nojara.com

Code can be pushed from this repo immediately, but visible live state changes still require:
1. merge to `main`,
2. pull on the Mac live tree,
3. rebuild/restart `npm run online` on the Mac.
