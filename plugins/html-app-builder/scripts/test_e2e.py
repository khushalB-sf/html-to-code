"""Self-check for the end-to-end choice: python3 scripts/test_e2e.py"""
import json, os, subprocess, sys, tempfile

LOOP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "loop.py")


def run(*a, ok=True):
    p = subprocess.run([sys.executable, LOOP, *a], capture_output=True, text=True)
    assert (p.returncode == 0) == ok, (a, p.stdout, p.stderr)
    return p.stdout + p.stderr


def put(path, text):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    open(path, "w").write(text)


def project():
    os.chdir(tempfile.mkdtemp())
    put("docs/inventory.json", '{"source": "none"}')
    put("docs/coverage.json", "{}")
    for name in ("tasks", "assumptions", "permissions"):
        put(f"docs/{name}.md", "x")
    run("config", "scope", "ui", "screens only")
    for key in ("database", "hosting", "signin"):
        run("config", key, "none", "none please")
    for kind in ("lint", "build", "unit", "layout"):
        run("config", "check", kind, "test -d docs")


def main():
    # not asked yet: the plan cannot be approved
    project()
    assert "end-to-end" in run("approve", "plan", "yes go", ok=False)

    # wanted: an e2e command is required
    run("config", "e2e", "on", "yes please")
    run("approve", "plan", "yes go")
    assert "e2e" in run("init", "1:Home#ui", ok=False)

    # declined: no e2e command needed, a configured one never runs
    project()
    run("config", "check", "e2e", "false")
    run("config", "e2e", "off", "no e2e")
    run("approve", "plan", "yes go")
    run("init", "1:Home#ui")
    assert "SKIPPED by your choice" in run("summary")
    state = json.load(open("docs/loop-state.json"))
    assert "e2e" not in state["unavailable"]

    sys.path.insert(0, os.path.dirname(LOOP))
    import loop  # noqa: E402

    assert loop.ui_checks(state) == ["layout"]
    assert loop.ui_checks({}) == ["e2e", "layout"]  # old loops keep e2e
    assert "e2e" not in loop.run_checks(state, "t", only=["e2e", "layout"])
    print("OK")


if __name__ == "__main__":
    main()
