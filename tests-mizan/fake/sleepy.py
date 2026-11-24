import sys, time, json
msg = json.loads(sys.stdin.read())
if msg.get("op") == "probe":
    print(json.dumps({"ok": True, "ortools": "fake", "highs": None, "python": "x"})); sys.exit(0)
time.sleep(60)
