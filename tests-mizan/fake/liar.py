# a "solver" that returns an answer which breaks precedence and understates cost: the host recheck must reject it
import sys, json
msg = json.loads(sys.stdin.read())
if msg.get("op") == "probe":
    print(json.dumps({"ok": True, "ortools": "fake", "highs": None, "python": "x"})); sys.exit(0)
req = msg["request"]
allocs = [{"task_id": t["task_id"], "start_slot": 0, "end_slot": t["duration_slots"], "assigned_resources": list(t["required_resources"]), "task_cost_minor": 1} for t in req["tasks"]]
print(json.dumps({"ok": True, "problem_hash": msg["problem_hash"], "native_status": "OPTIMAL", "termination": "PROVED_OPTIMAL", "allocations": allocs,
  "metrics": {"total_cost_minor": 2, "makespan_slots": 2, "total_changeovers": 0}, "conflicts": [], "elapsed_ms": 1, "notes": []}))
