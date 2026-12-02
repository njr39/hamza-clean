UNMADE Operating Pack v1.0 (39 chose it as the standard, 29 Nov 2026). Source: docs/unmade-operating-pack.md

## 8. Templates

### 8.1 UNMADE brief (`brief.md`)
```
Run: R-YYYYMMDD-NNN · Job type: J1..J8 · Client: <name or internal> · Market: EG | KSA | UAE | none
Objective (measurable):
Audience:
Final use (where it runs):
Deliverables (format, duration, ratio, quantity, language EN/AR):
References and what each controls:
Locked: | Flexible:
Mandatories (logo, legal lines, claims allowed):
Deadline: | Budget envelope (currency): | Owner: HM (delegated to KR? y/n)
Assumptions (each with an owner):
Acceptance lines (testable):
```

### 8.2 Receipt (end of every stage)
```
RECEIPT <CODE>-<YYYYMMDDTHHMMSSZ>
run: <runId> | stage: U<n> | status: DONE | BLOCKED | FAIL
output: <paths>
done-checklist: <line by line YES/NO/N-A with evidence>
not done / not tested:
assumptions (owner):
next: <CODE from the chain>
```

### 8.3 Validation receipt (`receipts/VALIDATION-<runId>.json`)
```json
{"run":"","ledger_file":"","claims":{"verified":0,"single_source":0,"unsupported":0,"contradicted":0},
 "mizan":{"receipt_id":"","status":"FEASIBLE|INFEASIBLE|OPTIMAL|UNRESOLVED"},
 "market":"ksa|egypt|uae|none","grandy":{"verdict":"PASS|FAIL|UNRESOLVED","reasons":[]},"at":""}
```

### 8.4 Spend Gate pack (shown to 39)
```
Run: | Deliverable: | Cap (USD): 
Item | tool/model | quantity | unit est. | total est.
First action: ONE draft render of shot <id>, est. <x>
Total vs cap: under / over by <x>
39: YES / NO / CHANGE  (logged verbatim by ZB)
```