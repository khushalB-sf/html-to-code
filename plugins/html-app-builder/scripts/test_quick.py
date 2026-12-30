"""Self-check for screens-only production gate and exact design mode: python3 scripts/test_quick.py"""
import json, os, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import loop  # noqa: E402
from test_e2e import put, project, run  # noqa: E402


def gate(scope):
    """Finished one-module project; server items are left out of the report."""
    project()
    run("config", "e2e", "off", "no e2e")
    run("approve", "plan", "yes go")
    run("init", "1:App#ui")
    run("config", "check", "unit", "test -d docs && echo 1 passed")
    s = json.load(open("docs/loop-state.json"))
    s["scope"] = scope
    s["features"][0].update(status="DONE", stage="finished", stage_at=0)
    put("docs/loop-state.json", json.dumps(s))
    put("docs/proof.md", "x")
    put("report.json", json.dumps(
        {k: {"result": "pass", "evidence": ["docs/proof.md"]}
         for k in loop.PRODUCTION if k not in loop.SERVER_ONLY}))


gate("ui")
assert "PASS (screens only" in run("production", "report.json")
assert "screens only, not a production backend" in run("summary")
gate("full")  # a full app still needs every item
assert "access_control" in run("production", "report.json", ok=False)

# exact mode keeps only problems the original already has
low = {"fg": "#999", "bg": "#fff", "ratio": 2.8, "need": 4.5, "example": "a"}
new = dict(low, fg="#aaa")


def check(mode, contrast):
    os.chdir(tempfile.mkdtemp())
    for name, found in (("original", [low]), ("enhanced", contrast), ("components", [])):
        put(f"{name}/scan.json", json.dumps({
            "problems": {"contrast": found, "accessibility": [], "overflow": [],
                         "small_targets": [], "script_errors": []},
            "explored_fully": True, "not_clickable": [], "could_not_check": {},
            "controls": [], "states": [], "tokens": {}, "measured": {}}))
    put("changes.json", json.dumps({"mode": mode}))
    p = subprocess.run(["node", os.path.join(HERE, "design-check.cjs"), "."],
                       capture_output=True, text=True)
    return json.load(open("check.json")), p.stdout


r, _ = check("exact", [low])
assert not any("contrast" in f or "improvements" in f for f in r["fail"]), r
assert any("kept from the original" in x for x in r["look_at"]), r
r, _ = check("exact", [low, new])
assert any("#aaa" in f for f in r["fail"]) and not any("#999" in f for f in r["fail"]), r
r, _ = check("improve", [low])
assert any("low contrast" in f for f in r["fail"]), r
print("OK")
