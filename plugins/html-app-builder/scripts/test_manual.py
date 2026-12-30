"""Self-check for manual validation: python3 scripts/test_manual.py"""
import json, os, subprocess, sys, tempfile

LOOP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "loop.py")
os.chdir(tempfile.mkdtemp())


def run(*a, ok=True):
    p = subprocess.run([sys.executable, LOOP, *a], capture_output=True, text=True)
    assert (p.returncode == 0) == ok, (a, p.stdout, p.stderr)
    return p.stdout + p.stderr


def put(path, text):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    open(path, "w").write(text)


def state():
    return json.load(open("docs/loop-state.json"))


put("docs/inventory.json", '{"source": "none"}')
put("docs/coverage.json", "{}")
run("config", "testing", "manual", "skip tests")
run("config", "check", "lint", "test -f app.js")
run("config", "check", "build", "test -f app.js")
run("config", "check", "unit", "false")          # must never run
s = state(); s.update(plan_ok=True, scope="ui"); put("docs/loop-state.json", json.dumps(s))
run("init", "1:Login#ui")                        # no e2e command needed
put("docs/features/1.md", "screens")
run("done", "design")
run("validate", "works", ok=False)               # too early
put("app.js", "x")
run("done", "backend")
put("app.js", "y")
assert "ASK USER" in run("done", "frontend")
run("done", "validate", ok=False)                # needs the developer's words
run("validate", "no review yet", ok=False)
put("docs/reviews/1.md", "reviewed")
os.remove("app.js")
assert "FAIL" in run("validate", "works")        # lint and build still gate
put("app.js", "z")
run("validate", "checked it, works")
assert state()["features"][0]["status"] == "MANUAL"
run("reopen", "1", "broken")
assert state()["features"][0]["stage"] == "validate"
run("validate", "fixed now")
put("prod.json", "{}")
run("production", "prod.json", ok=False)         # invalid report refused
s = state()
s["features"][0].update(status="ACTIVE", stage="tests", manual=False)
put("docs/loop-state.json", json.dumps(s))
run("skip-tests", "1", "skip them")
assert state()["features"][0]["stage"] == "validate"

# review branch and preview, with the project in a subfolder of a repository
base = tempfile.mkdtemp()
repo, view = os.path.join(base, "repo"), os.path.join(base, "repo-preview")


def git(*a, cwd=repo):
    return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a],
                          cwd=cwd, capture_output=True, text=True, check=True).stdout


def files():
    return git("ls-tree", "-r", "--name-only", "loop-review").split()


os.makedirs(os.path.join(repo, "app"))
os.chdir(repo)
git("init", "-q")
put("outside.txt", "keep me")
git("add", "outside.txt")
git("commit", "-qm", "first")
head, branch = git("rev-parse", "HEAD"), git("branch", "--show-current")
os.chdir("app")
put("docs/inventory.json", '{"source": "none"}')
put("docs/coverage.json", "{}")
run("config", "testing", "manual", "skip tests")
run("config", "check", "lint", "test -d docs")
run("config", "check", "build", "test -d docs")
s = state(); s.update(plan_ok=True, scope="ui"); put("docs/loop-state.json", json.dumps(s))
run("init", "1:One#ui", "2:Two#ui")


def build(fid):
    put(f"docs/features/{fid}.md", "screens")
    run("done", "design")
    put(f"f{fid}.js", "a")
    run("done", "backend")
    put(f"f{fid}.js", "b")
    run("done", "frontend")
    put(f"docs/reviews/{fid}.md", "ok")


build(1)
assert not os.path.exists(view)                  # nothing finished yet
assert "PREVIEW:" in run("validate", "works")
assert "app/f1.js" in files() and "outside.txt" in files()
assert os.path.isfile(os.path.join(view, "app", "f1.js"))
first = git("rev-parse", "loop-review")
build(2)
assert git("rev-parse", "loop-review") == first  # half-built stays out
put(os.path.join(view, "app", "f1.js"), "local edit")  # f1 does not change
put(".env.staging", "SECRET=1")
assert "NOT REFRESHED" not in run("validate", "works")
assert open(os.path.join(view, "app", "f1.js")).read() == "local edit"
assert "app/.env.staging" not in files()
assert "app/f2.js" in files()
assert os.path.isfile(os.path.join(view, "app", "f2.js"))
assert git("log", "--format=%s", "loop-review").split("\n")[:3] == [
    "finished feature 2", "finished feature 1", "first"]
assert git("rev-parse", "HEAD") == head and git("branch", "--show-current") == branch
assert git("diff", "--cached", "--name-only") == ""
run("reopen", "1", "broken")
put("f1.js", "fixed")
assert "NOT REFRESHED" in run("validate", "fixed")  # would overwrite the edit
assert open(os.path.join(view, "app", "f1.js")).read() == "local edit"
assert git("show", "loop-review:app/f1.js") == "fixed"
git("checkout", "-q", "app/f1.js", cwd=view)
git("branch", "-f", "loop-review", "HEAD")       # someone else moved it
run("reopen", "1", "again")
assert "SKIPPED" in run("validate", "fixed")
print("OK")
