import sys, json
msg = json.loads(sys.stdin.read())
if msg.get("op") == "probe":
    print(json.dumps({"ok": True, "ortools": "fake", "highs": None, "python": "x"})); sys.exit(0)
print(json.dumps({"ok": True, "problem_hash": "f" * 64, "native_status": "OPTIMAL", "termination": "PROVED_OPTIMAL", "allocations": [], "metrics": None, "conflicts": [], "elapsed_ms": 1, "notes": []}))
