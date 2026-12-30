#!/usr/bin/env python3
"""Actual tokens and time, read from Claude Code session logs.

  usage.py [SESSION_ID ...]   defaults to $CLAUDE_CODE_SESSION_ID

Pass every session a build ran in. Reads only counts and times, never prints
message text. The log format is internal to Claude Code, so anything it cannot
read is reported as Not available.
"""
import glob, json, os, sys
from datetime import datetime

FIELDS = [("input_tokens", "Input"), ("cache_creation_input_tokens", "Cache write"),
          ("output_tokens", "Output"), ("cache_read_input_tokens", "Cache read")]
IDLE = 600  # a longer silence in every log means sleep or a closed laptop


def entries(path):
    with open(path, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            try:
                e = json.loads(line)
            except ValueError:
                continue
            if isinstance(e, dict):
                yield e


def when(e):
    try:
        return datetime.fromisoformat(e["timestamp"].replace("Z", "+00:00")).timestamp()
    except (KeyError, ValueError, TypeError, AttributeError):
        return None


def read(sessions, root):
    """Return (messages {id: (who, usage)}, [(time, waited_for_user)], missing)."""
    messages, times, missing = {}, [], []
    for sid in sessions:
        mains = glob.glob(os.path.join(root, "*", f"{sid}.jsonl"))
        if not mains:
            missing.append(sid)
        agents = glob.glob(os.path.join(root, "*", sid, "subagents", "**", "*.jsonl"),
                           recursive=True)
        for path, who in [(p, "Main conversation") for p in mains] + \
                         [(p, "Agents") for p in agents]:
            questions = set()
            for e in entries(path):
                m = e.get("message") if isinstance(e.get("message"), dict) else {}
                blocks = m.get("content") if isinstance(m.get("content"), list) else []
                asked = False
                for b in blocks:
                    if not isinstance(b, dict):
                        continue
                    if b.get("type") == "tool_use" and b.get("name") == "AskUserQuestion":
                        questions.add(b.get("id"))
                    if b.get("type") == "tool_result" and b.get("tool_use_id") in questions:
                        asked = True
                human = who == "Main conversation" and e.get("type") == "user" \
                    and (e.get("origin") or {}).get("kind") == "human"
                t = when(e)
                if t:
                    times.append((t, human or asked))
                if isinstance(m.get("usage"), dict) and m.get("id"):
                    messages[m["id"]] = (who, m["usage"])  # streamed: last one wins
    return messages, sorted(times), missing


def totals(messages):
    rows = {}
    for who, u in messages.values():
        parts = [(who, u)] + [("Advisor", i) for i in u.get("iterations") or []
                              if isinstance(i, dict) and i.get("type") == "advisor_message"]
        for name, part in parts:
            row = rows.setdefault(name, dict.fromkeys((f for f, _ in FIELDS), 0))
            for f in row:
                row[f] += part.get(f) or 0
    return rows


def durations(times):
    """(elapsed, active) seconds. Active leaves out waiting for the user and sleep."""
    if len(times) < 2:
        return 0, 0
    active = sum(b[0] - a[0] for a, b in zip(times, times[1:])
                 if not b[1] and b[0] - a[0] <= IDLE)
    return times[-1][0] - times[0][0], active


def clock(seconds):
    m = int(seconds // 60)
    return f"{m // 60}h {m % 60:02d}m" if m >= 60 else f"{m}m {int(seconds % 60):02d}s"


def report(sessions, root):
    messages, times, missing = read(sessions, root)
    if not messages:
        return "Time and tokens: Not available (no readable session log found)."
    rows = totals(messages)
    rows["Total"] = {f: sum(r[f] for r in rows.values()) for f, _ in FIELDS}
    elapsed, active = durations(times)
    out = [f"Elapsed time: {clock(elapsed)}",
           f"Active time: {clock(active)} (without waiting for you, or silences over"
           f" {IDLE // 60} minutes)", "",
           "| Who | " + " | ".join(n for _, n in FIELDS) + " |",
           "|---" * (len(FIELDS) + 1) + "|"]
    for name, r in rows.items():
        out.append(f"| {name} | " + " | ".join(f"{r[f]:,}" for f, _ in FIELDS) + " |")
    out += ["", "Cache reads are context read again on each step and cost much less than"
            " new tokens. Counts are as logged so far, not a bill."]
    if missing:
        out.append("MISSING session logs, so totals are too low: " + ", ".join(missing))
    return "\n".join(out)


if __name__ == "__main__":
    ids = sys.argv[1:] or [os.environ.get("CLAUDE_CODE_SESSION_ID", "")]
    home = os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
    print(report([i for i in ids if i], os.path.join(home, "projects")))
