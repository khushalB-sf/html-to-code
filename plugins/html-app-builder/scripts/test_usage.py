"""Self-check for usage.py: python3 scripts/test_usage.py"""
import json, os, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import usage  # noqa: E402

root = tempfile.mkdtemp()


def log(path, *rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write("\n".join(json.dumps(r) for r in rows) + "\nnot json\n")


def at(minute, kind="assistant", **extra):
    return {"type": kind, "timestamp": f"2026-01-01T10:{minute:02d}:00Z", **extra}


def said(mid, n, **more):
    return {"id": mid, "usage": {"input_tokens": n, "output_tokens": n, **more}}


advisor = [{"type": "advisor_message", "input_tokens": 7, "output_tokens": 1}]
log(f"{root}/p/s1.jsonl",
    at(0, "user", origin={"kind": "human"}),
    at(1, message=said("a", 1)),
    at(2, message=said("a", 10, iterations=advisor)),       # same message, later wins
    at(8, "user", origin={"kind": "human"}),                # 6 min waiting for the user
    at(9, message={"id": "b", "content": [{"type": "tool_use", "id": "q",
                                           "name": "AskUserQuestion"}], "usage": {}}),
    at(14, "user", message={"content": [{"type": "tool_result", "tool_use_id": "q"}]}),
    at(15, message=said("c", 100)),
    at(40, message=said("d", 0)))                           # 25 min silence: sleep
log(f"{root}/p/s1/subagents/agent-x.jsonl", at(1, message=said("e", 1000)))

messages, times, missing = usage.read(["s1", "gone"], root)
rows = usage.totals(messages)
assert rows["Main conversation"]["input_tokens"] == 110
assert rows["Agents"]["input_tokens"] == 1000
assert rows["Advisor"]["input_tokens"] == 7
assert usage.durations(times) == (40 * 60, 4 * 60), usage.durations(times)
assert missing == ["gone"] and "MISSING" in usage.report(["s1", "gone"], root)
assert "Not available" in usage.report(["nope"], root)
print("OK")
