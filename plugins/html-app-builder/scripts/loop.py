#!/usr/bin/env python3
"""Feature loop tracker. Verifies work itself. Python 3.8+ and git only.

Set up
  config check KIND "COMMAND"      KIND: lint types build unit integration e2e
                                   layout (responsive-check.cjs, UI features)
  config unavailable ITEM "WHY"    this environment cannot run that check
  config e2e on|off "USER WORDS"   did the user want end-to-end tests?
  config token_limit N "USER WORDS"
  config pause on|off "USER WORDS"         stop after each finished feature
  config scope full|ui "USER WORDS"        full app, or screens only
  config database NAME|none "USER WORDS"   the database the user chose
  config hosting NAME|none "USER WORDS"    or undecided
  config signin NAME|none "USER WORDS"     how people sign in
  approve plan "USER WORDS"        allows one init or add
  init SPEC...  |  add SPEC...     SPEC is ID:Name@deps#ui,api  (or #none)
Run
  next | status | summary
  proceed "USER WORDS"             continue after a pause
  done STAGE                       design, backend, frontend, tests, fix
  done fix --no-code "WHY"         only if nothing needed changing
  qa REPORT.json                   runs the checks, then judges the report
  recheck                          reruns the checks after a test-only fix
  usage ID TOKENS|unavailable      total for that feature so far
Manual validation (the developer's choice, never the agent's)
  config testing manual|auto "USER WORDS"   default for features added later
  skip-tests ID "USER WORDS"       no automated tests or QA for this feature
  validate "USER WORDS"            developer checked it; runs lint, types, build
  production REPORT.json           final production gate
Exceptions (USER WORDS = what the user actually wrote)
  block ID "WHY" | unblock ID "USER WORDS" | accept ID "USER WORDS"
  downgrade ID BUG SEVERITY "USER WORDS" | reopen ID "WHY"
  close ID BUG EVIDENCE TEST       a Low bug fixed after its feature passed
Checkpoints (never touch the user's branch or staging area)
  checkpoints | restore N

Finished features are also committed to the local branch loop-review and shown
in ../<repository>-preview. Both are held while any feature is half-built.

State: docs/loop-state.json under the current folder.
"""
import datetime
import difflib
import json
import os
import re
import subprocess
import sys
import tempfile
import time

STATE = os.path.join("docs", "loop-state.json")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAGES = ["design", "backend", "frontend", "tests", "qa"]
AUTO = ["lint", "types", "build", "unit", "integration", "e2e", "layout"]
TESTS = ["unit", "integration", "e2e"]
UI_ONLY = ["accessibility", "readability", "responsive", "visual"]
MANUAL = ["tasks_done", "architecture", "functional", "security",
          "performance"] + UI_ONLY
API_ONLY = ["database", "api_security"]  # features with a server part
PRODUCTION = ["access_control", "sessions", "rate_limits", "input_validation",
              "migrations", "backup_restore", "error_logging", "health_check",
              "audit_history", "performance_targets", "dependency_audit",
              "secrets", "security_headers", "setup_instructions"]
PRODUCTION_NA = {"sessions", "migrations", "backup_restore", "audit_history"}
# Items that need a server. A screens-only app has none, so they are skipped.
SERVER_ONLY = {"access_control", "sessions", "rate_limits", "input_validation",
               "migrations", "backup_restore", "health_check", "audit_history",
               "security_headers"}
SEV = ["Low", "Medium", "High", "Critical"]
RETHINK_AT, BLOCK_AT, MAX_ROUNDS = 3, 5, 10
FINISHED = ("DONE", "UNVERIFIED", "ACCEPTED", "MANUAL")
TIMEOUT = int(os.environ.get("LOOP_CHECK_TIMEOUT", "900"))


def fail(msg):
    sys.exit("REFUSED: " + msg)


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime(
        "%Y-%m-%dT%H:%M:%SZ")


# ---------- state ----------
def load():
    try:
        with open(STATE, encoding="utf-8") as f:
            s = json.load(f)
    except FileNotFoundError:
        return {"version": 2, "checks": {}, "unavailable": {},
                "token_limit": None, "plan_ok": False, "approvals": [],
                "features": [], "checkpoints": [], "production": None}
    if s.get("version") != 2:
        fail("this loop was made by an older plugin version. Move "
             "docs/loop-state.json away and set up the loop again.")
    return s


def save(s):
    os.makedirs("docs", exist_ok=True)
    with open(STATE + ".tmp", "w", encoding="utf-8") as f:
        json.dump(s, f, indent=2)
    os.replace(STATE + ".tmp", STATE)


def read_json(path, what):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError) as e:
        fail(f"cannot read {what}: {e}")


def words(text):
    if len(text.strip()) < 2:
        fail("quote what the user actually wrote")
    return text.strip()


def approve(s, what, text):
    s["approvals"].append({"what": what, "user_words": words(text),
                           "at": now()})


def find(s, fid):
    for f in s["features"]:
        if f["id"] == fid:
            return f
    fail(f"unknown feature {fid}")


def active(s):
    for f in s["features"]:
        if f["status"] == "ACTIVE":
            return f
    fail("no active feature. Run next first.")


# ---------- git checkpoints on private refs ----------
def git(*a, env=None, ok=True):
    try:
        p = subprocess.run(["git", *a], capture_output=True,
                           env={**os.environ, **(env or {})})
    except FileNotFoundError:
        fail("git is required")
    if ok and p.returncode:
        fail("git: " + p.stderr.decode(errors="replace").strip())
    return p.stdout


def commit_now(label, parent=None):
    """Commit this folder's files without touching the user's index. With a
    parent, files outside this folder are kept as the parent has them."""
    ident = {k: v for w in ("AUTHOR", "COMMITTER") for k, v in (
        (f"GIT_{w}_NAME", "feature-loop"),
        (f"GIT_{w}_EMAIL", "loop@localhost"))}
    with tempfile.TemporaryDirectory() as d:
        env = {"GIT_INDEX_FILE": os.path.join(d, "index"), **ident}
        if parent:
            git("read-tree", parent, env=env)
        git("add", "-A", "--", ".",
            ":(exclude,glob)**/node_modules/**", ":(exclude,glob)**/.env",
            ":(exclude,glob)**/.env.local", ":(exclude,glob)**/.env.*.local",
            ":(exclude,glob)**/.env.production",
            ":(exclude,glob)**/.env.development",
            ":(exclude,glob)**/.env.staging", env=env)
        tree = git("write-tree", env=env).decode().strip()
        up = ["-p", parent] if parent else []
        return git("commit-tree", tree, *up, "-m", label,
                   env=env).decode().strip()


def checkpoint(s, label):
    c = commit_now(label)
    n = len(s["checkpoints"]) + 1
    git("update-ref", f"refs/feature-loop/{n}", c)
    s["checkpoints"].append({"n": n, "label": label, "commit": c, "at": now()})


def changed(a, b):
    out = git("diff", "--relative", "--no-renames", "--name-status", "-z", a, b)
    p = out.decode(errors="surrogateescape").split("\0")[:-1]
    return list(zip(p[1::2], p[0::2]))


def code_changes(s, base=None):
    pairs = changed((base or s["checkpoints"][-1])["commit"],
                    commit_now("compare"))
    return [p for p, st in pairs if st != "D"
            and not p.startswith("docs/") and not p.endswith((".md", ".log"))]


def restore(s, n):
    hit = [c for c in s["checkpoints"] if str(c["n"]) == n]
    if not hit:
        fail(f"no checkpoint {n}")
    checkpoint(s, f"before restoring {n}")
    cur = s["checkpoints"][-1]["commit"]
    back = []
    for path, st in changed(cur, hit[0]["commit"]):
        if path.startswith("docs/"):
            continue
        if st == "D":
            os.remove(path)
        else:
            back.append(":(literal)" + path)
    if back:
        with tempfile.TemporaryDirectory() as d:
            env = {"GIT_INDEX_FILE": os.path.join(d, "index")}
            for i in range(0, len(back), 200):
                git("checkout", hit[0]["commit"], "--", *back[i:i + 200],
                    env=env)
    print(f"Restored code to checkpoint {n} ({hit[0]['label']}). docs/ was"
          f" kept. Undo with: restore {len(s['checkpoints'])}")


# ---------- review branch and preview folder ----------
REVIEW = "refs/heads/loop-review"


def finished(s):
    return [f["id"] for f in s["features"] if f["status"] in FINISHED]


def rev(name):
    return git("rev-parse", "-q", "--verify", name, ok=False).decode().strip()


def publish(s, label=None):
    """Put finished work on loop-review. A problem here never fails the loop."""
    r = s.setdefault("review", {"commit": "", "features": [], "preview": ""})
    new = [i for i in finished(s) if i not in r["features"]]
    if not (new or label):
        return
    half = [f["id"] for f in s["features"]
            if f["status"] not in FINISHED and f["stage"] != "design"]
    if half:
        print("REVIEW BRANCH HELD: half-built feature(s) " + ", ".join(half)
              + ". It catches up once they are finished or accepted.")
        return
    try:
        tip = rev(REVIEW)
        if tip and tip != r["commit"]:
            print("REVIEW BRANCH SKIPPED: loop-review has commits this loop did"
                  " not make. Rename or delete it.")
            return
        if f"branch {REVIEW}\n" in git("worktree", "list",
                                       "--porcelain").decode():
            print("REVIEW BRANCH SKIPPED: loop-review is checked out. Switch"
                  " to another branch.")
            return
        parent = tip or r["commit"] or rev("HEAD")
        c = commit_now(label or "finished feature " + ", ".join(new), parent)
        if new or rev(c + "^{tree}") != rev(parent + "^{tree}"):
            git("update-ref", REVIEW, c, tip)
            r["commit"] = c
        r["features"] = finished(s)
        preview(r)
    except SystemExit as e:
        print(f"REVIEW BRANCH NOT UPDATED: {e}")


def preview(r):
    top = git("rev-parse", "--show-toplevel").decode().strip()
    path = top + "-preview"
    if not os.path.exists(path):
        git("worktree", "add", "-f", "--detach", path, r["commit"])
        r["preview"] = path
    elif r["preview"] != path:
        print(f"PREVIEW NOT REFRESHED: {path} was not made by this loop."
              " loop-review is up to date.")
        return
    else:  # git keeps local edits, and refuses to overwrite changed files
        try:
            git("-C", path, "checkout", "-q", "--detach", r["commit"])
        except SystemExit as e:
            print(f"PREVIEW NOT REFRESHED: {e}\nloop-review is up to date.")
            return
    here = git("rev-parse", "--show-prefix").decode().strip()
    print(f"PREVIEW: {os.path.join(path, here)} (branch loop-review)")


# ---------- plan ----------
def nonempty(path):
    return os.path.isfile(path) and os.path.getsize(path) > 0


def coverage(features=None):
    """Every inventory item must belong to a feature or be skipped."""
    inv = read_json("docs/inventory.json", "docs/inventory.json")
    if inv.get("source") == "none":
        return {}
    cov = read_json("docs/coverage.json", "docs/coverage.json")
    ids = [i["id"] for i in inv.get("items", [])]
    if not ids:
        fail("docs/inventory.json lists no items")
    bad = []
    for i in ids:
        c = cov.get(i)
        if not isinstance(c, dict) or not (
                str(c.get("skip", "")).strip()
                or (c.get("feature") and c.get("task"))):
            bad.append(i)
        elif features is not None and not c.get("skip"):
            f = features.get(str(c["feature"]))
            if f is None:
                bad.append(f"{i} (unknown feature {c['feature']})")
            elif not f["ui"]:
                bad.append(f"{i} (feature {f['id']} is not marked #ui)")
    if bad:
        fail(f"{len(bad)} of {len(ids)} HTML items are not covered: "
             + ", ".join(bad[:15]))
    skipped = [i for i in ids if cov[i].get("skip")]
    print(f"Coverage: {len(ids) - len(skipped)} of {len(ids)} items planned,"
          f" {len(skipped)} skipped" + (f" ({', '.join(skipped[:15])})"
                                        if skipped else ""))
    return cov


def approve_plan(s, text):
    for p in ("docs/tasks.md", "docs/assumptions.md", "docs/permissions.md"):
        if not nonempty(p):
            fail(f"{p} is missing or empty. The user must see it before"
                 " approving.")
    if not s.get("scope"):
        fail("ask the user: full app with server and database, or screens"
             " only? Then: config scope full|ui \"...\"")
    if not s.get("database"):
        fail("ask the user which database to use, with a recommendation."
             " Then: config database NAME \"...\"")
    for k, q in (("hosting", "where the app will be hosted"),
                 ("signin", "how people will sign in")):
        if not s.get(k):
            fail(f"ask the user {q}. Then: config {k} NAME \"...\"")
    if s["scope"] == "full" and s["database"] == "none":
        fail("a full app needs a database, or ask the user to change scope")
    if s["scope"] == "full" and not nonempty("docs/database.md"):
        fail("docs/database.md (tables, rules, indexes) is missing")
    if read_json("docs/inventory.json", "docs/inventory.json").get(
            "source") != "none":
        c = "docs/design/check.json"
        if not nonempty(c) or read_json(c, c).get("pass") is not True:
            fail("the design check has not passed: run design-check.cjs")
        e = "docs/design/enhanced.html"
        if os.path.exists(e) and os.path.getmtime(e) > os.path.getmtime(c):
            fail("the design changed after the design check. Run it again.")
    if s.get("testing") != "manual" and not s.get("e2e"):
        fail("ask the user whether they want end-to-end tests."
             " Then: config e2e on|off \"...\"")
    coverage()
    approve(s, "plan", text)
    s["plan_ok"] = True


def parse(s, specs):
    known = {f["id"] for f in s["features"]}
    out = []
    for spec in specs:
        m = re.fullmatch(r"([^:@#\s]+):([^@#]+)(?:@([^#]*))?#([a-z,]+)", spec)
        if not m:
            fail(f"bad feature '{spec}'. Use ID:Name@deps#ui,api or #none")
        fid, name, deps, flags = m.groups()
        flags = set(flags.split(","))
        if not flags <= {"ui", "api", "none"} or \
                ("none" in flags and len(flags) > 1):
            fail(f"bad flags in '{spec}'")
        if fid in known:
            fail(f"feature {fid} is listed twice")
        needs = [d.strip() for d in (deps or "").split(",") if d.strip()]
        for d in needs:
            if d not in known:
                fail(f"feature {fid} needs {d}, which must come before it")
        known.add(fid)
        out.append({"id": fid, "name": name.strip(), "needs": needs,
                    "ui": "ui" in flags, "api": "api" in flags,
                    "status": "TODO", "stage": "design", "stage_at": 0,
                    "round": 0, "max_rounds": MAX_ROUNDS,
                    "max_fails": BLOCK_AT, "bugs": {}, "criteria_fails": {},
                    "open": [], "unverified": {}, "tokens": None,
                    "measure": False, "note": "",
                    "manual": s.get("testing") == "manual"})
    return out


def start(s, specs, first):
    if first and s["features"]:
        fail("a loop already exists. Use next to resume or add to extend.")
    if not first and not s["features"]:
        fail("no loop here. Use init.")
    if not specs:
        fail("list at least one feature")
    if not s["plan_ok"]:
        fail("the user has not approved this plan: approve plan \"...\"")
    new = parse(s, specs)
    if s["scope"] == "ui" and any(f["api"] for f in new):
        fail("the scope is screens only, so no feature can be #api")
    if s["scope"] == "full" and not any(
            f["api"] for f in s["features"] + new):
        fail("the user wants a full app, but no feature is marked #api")
    every = s["features"] + new
    tested = [f for f in every
              if not f.get("manual") and f["status"] not in FINISHED]
    for k in ["lint", "build"] + (["unit"] if tested else []) \
            + (["integration"] if any(f["api"] for f in tested) else []) \
            + (ui_checks(s) if any(f["ui"] for f in tested) else []):
        if k not in s["checks"] and k not in s["unavailable"]:
            fail(f"no command for '{k}': config check {k} \"...\"")
    coverage({f["id"]: f for f in every})
    s["features"] = every
    s["plan_ok"] = False
    s["production"] = None
    if git("rev-parse", "--is-inside-work-tree", ok=False).strip() != b"true":
        git("init", "-q")
    checkpoint(s, "loop started" if first else "features added")


# ---------- running ----------
def show_next(s):
    limit = s["token_limit"]
    for f in s["features"]:
        if limit and f["measure"]:
            print(f"MEASURE: record feature {f['id']} tokens first:"
                  f" usage {f['id']} TOKENS")
            return
        if limit and isinstance(f["tokens"], int) and f["tokens"] > limit \
                and f["status"] == "ACTIVE":
            print(f"ASK USER: feature {f['id']} used {f['tokens']:,} tokens;"
                  f" the limit is {limit:,}. Raise the limit or stop?")
            return
    cur = next((f for f in s["features"] if f["status"] == "ACTIVE"), None)
    if not cur and s.get("paused"):
        print(f"ASK USER: paused after feature {', '.join(s['paused'])}. Let the"
              " user try it, then: proceed \"...\" (to report a problem:"
              " reopen ID \"what is wrong\")")
        return
    if not cur:
        ok = {f["id"] for f in s["features"] if f["status"] in FINISHED}
        cur = next((f for f in s["features"] if f["status"] == "TODO"
                    and set(f["needs"]) <= ok), None)
        if cur:
            cur["status"] = "ACTIVE"
            cur["stage_at"] = cur["stage_at"] or time.time()
    if cur:
        print(f"NEXT: feature {cur['id']} ({cur['name']}) ->"
              f" {cur['stage'].upper()} | QA rounds so far: {cur['round']}")
        if cur["stage"] == "validate":
            print("ASK USER: developer to try the feature, then report"
                  " problems or confirm: validate \"...\"")
        if cur["stage"] == "fix":
            for i in cur["open"]:
                hint = "  RETHINK: tech-lead must find a new approach" \
                    if i["fails"] >= RETHINK_AT else ""
                print(f"  - {i['id']} [{i['level']}] owner {i['owner']},"
                      f" failed QA {i['fails']}x: {i['why']}{hint}")
        return
    left = [f for f in s["features"] if f["status"] not in FINISHED]
    if left:
        print("ASK USER: nothing else can continue.")
        for f in left:
            print(f"  - {f['id']} {f['name']}: {f['status']} ("
                  + (f["note"] if f["status"] == "BLOCKED"
                     else "waiting for " + ", ".join(f["needs"])) + ")")
    elif s["features"]:
        if (s["production"] or {}).get("ready"):
            print("PRODUCTION GATE PASSED. Deliver the project.")
        else:
            print("ALL FEATURES FINISHED: run the production gate.")
    else:
        print("No features yet.")


def done(s, a):
    f, stage = active(s), a[0]
    if stage == "qa":
        fail("QA is recorded with a report: qa REPORT.json")
    if stage == "validate":
        fail("only the developer's confirmation finishes this: validate"
             " \"USER WORDS\"")
    if stage != f["stage"]:
        fail(f"feature {f['id']} is at {f['stage']}, not {stage}")
    if s["token_limit"] and f["measure"]:
        fail(f"record tokens first: usage {f['id']} TOKENS")
    files = []
    if stage == "design":
        if f["ui"] and not nonempty(f"docs/features/{f['id']}.md"):
            fail(f"docs/features/{f['id']}.md (screens and states) is missing")
    else:
        needs = {"backend": f["api"], "frontend": f["ui"]}.get(stage, True)
        base = None
        if stage == "tests":  # tests may be written together with the code
            base = next((c for c in reversed(s["checkpoints"]) if c["label"]
                         == f"feature {f['id']}: design"), None)
        files = code_changes(s, base)
        if len(a) == 3 and a[1] == "--no-code" and stage == "fix":
            f["note"] = "Fix without code change: " + words(a[2])
        elif len(a) != 1:
            fail("wrong arguments")
        elif needs and not files:
            fail(f"no code changed since the last step, so {stage} cannot"
                 " be done")
        if stage == "tests" and not any(
                re.search(r"(test|spec|e2e)", p, re.I) for p in files):
            fail("no test file was added or changed")
        if stage == "tests":
            rev = f"docs/reviews/{f['id']}.md"
            if not nonempty(rev):
                fail(f"{rev} (code review before QA) is missing")
    checkpoint(s, f"feature {f['id']}: {stage}")
    f["stage"] = "qa" if stage == "fix" else STAGES[STAGES.index(stage) + 1]
    if f.get("manual") and f["stage"] == "tests":
        f["stage"] = "validate"
    f["stage_at"] = time.time()
    if f["stage"] == "qa" and files:
        # QA evidence must be newer than the code it proves.
        f["stage_at"] = max(os.path.getmtime(p) for p in files)


def evidence(v, since, what):
    files = v.get("evidence")
    if not isinstance(files, list) or not files:
        fail(f"{what}: 'evidence' must list at least one file")
    root = os.path.realpath(".")
    for p in files:
        r = os.path.realpath(str(p))
        if not r.startswith(root + os.sep) or not nonempty(r):
            fail(f"{what}: evidence file is missing, empty or outside the"
                 f" project: {p}")
        if os.path.getmtime(r) < since - 1:
            fail(f"{what}: evidence is older than the code it should prove:"
                 f" {p}")


def ui_checks(s):
    """The user may skip end-to-end tests; the layout check always runs."""
    return ["layout"] if s.get("e2e") == "off" else ["e2e", "layout"]


def run_checks(s, tag, only=AUTO):
    """Run every configured command. Returns {kind: (ok, reason)}."""
    out, best = {}, s.setdefault("test_counts", {})
    os.makedirs("docs/qa/logs", exist_ok=True)
    for kind, cmd in s["checks"].items():
        if kind not in only or (kind == "e2e" and s.get("e2e") == "off"):
            continue
        log = f"docs/qa/logs/{tag}-{kind}.log"
        with open(log, "wb") as fh:
            try:
                code = subprocess.run(cmd, shell=True, stdout=fh,
                                      stderr=subprocess.STDOUT,
                                      stdin=subprocess.DEVNULL,
                                      timeout=TIMEOUT,
                                      env={**os.environ, "CI": "1",
                                           "CLAUDE_PLUGIN_ROOT": ROOT}).returncode
            except subprocess.TimeoutExpired:
                code = "timeout"
        ok, why = code == 0, f"exit {code}, see {log}"
        if ok and kind in TESTS:
            with open(log, encoding="utf-8", errors="replace") as fh:
                t = re.sub(r"\x1b\[[0-9;]*m", "", fh.read())
            passed = [int(x) for x in re.findall(
                r"\b(\d+) (?:passed|passing)\b", t)] + [
                int(x) for x in re.findall(r"\bpass (\d+)\b", t)]
            skipped = [int(x) for x in re.findall(
                r"\b(\d+) (?:skipped|pending|todo)\b", t)] + [0]
            n, sk = max(passed or [0]), max(skipped)
            old = best.get(kind, {"passed": 0, "skipped": 0})
            if n == 0:
                ok, why = False, f"no passing tests found, see {log}"
            elif n < old["passed"]:
                ok, why = False, f"passing tests fell from {old['passed']}" \
                                 f" to {n}"
            elif sk > old["skipped"]:
                ok, why = False, f"skipped tests rose to {sk}"
            else:
                best[kind] = {"passed": n, "skipped": sk}
                why = f"{n} passed, see {log}"
        out[kind] = (ok, why)
        print(f"  check {kind}: {'pass' if ok else 'FAIL'} ({why})")
    return out


def check_bugs(f, bugs):
    """Merge the report into the permanent bug list."""
    led, seen = f["bugs"], {}
    for b in bugs:
        if not isinstance(b, dict) or not str(b.get("id", "")).strip():
            fail(f"bad bug entry: {b}")
        i = str(b["id"])
        if i in seen:
            fail(f"bug {i} is listed twice")
        for k in ("title", "location", "steps", "owner"):
            if not str(b.get(k, "")).strip():
                fail(f"bug {i} needs '{k}'")
        if b.get("severity") not in SEV or b.get("status") not in (
                "open", "fixed"):
            fail(f"bug {i} needs a valid severity and status")
        if i in led:
            if SEV.index(b["severity"]) < SEV.index(led[i]["severity"]):
                fail(f"bug {i} was {led[i]['severity']}; lowering it to"
                     f" {b['severity']} needs the user: downgrade")
        else:
            if b["status"] == "fixed":
                fail(f"bug {i} is new, so it must be reported open first")
            for j, o in led.items():
                same = difflib.SequenceMatcher(
                    None, b["title"].lower(), o["title"].lower()).ratio()
                if b["location"] == o["location"] and same > 0.6 \
                        and not str(b.get("different_from_" + j, "")).strip():
                    fail(f"bug {i} looks like {j}. Use that ID, or explain in"
                         f" 'different_from_{j}'")
        if b["status"] == "fixed":
            evidence(b, f["stage_at"], f"bug {i} retest")
            if not nonempty(str(b.get("regression_test", ""))):
                fail(f"bug {i} needs an existing 'regression_test' file")
        seen[i] = b
    missing = [i for i in led if i not in seen]
    if missing:
        fail("the report leaves out earlier bugs: " + ", ".join(missing))
    for i, b in seen.items():
        n = led.get(i, {}).get("fails", 0) + (b["status"] == "open")
        led[i] = {k: b[k] for k in ("title", "location", "severity",
                                    "status", "owner")}
        led[i].update(fails=n, reason=str(b.get("reason", "")).strip())


def untested(f):
    """HTML items of this feature that no test covers yet."""
    inv = read_json("docs/inventory.json", "docs/inventory.json")
    if inv.get("source") == "none":
        return ""
    cov = read_json("docs/coverage.json", "docs/coverage.json")
    lost = [i["id"] for i in inv["items"]
            if not cov.get(i["id"], {}).get("skip")
            and str(cov.get(i["id"], {}).get("feature")) in (f["id"], "None")
            and not nonempty(str(cov.get(i["id"], {}).get("test", "")))]
    return f"{len(lost)} HTML items have no test: " + ", ".join(lost[:10]) \
        if lost else ""


def qa(s, path):
    f = active(s)
    if f["stage"] != "qa":
        fail(f"feature {f['id']} is at {f['stage']}, not qa")
    r = read_json(path, "the QA report")
    if not isinstance(r, dict) or str(r.get("feature")) != f["id"] \
            or r.get("round") != f["round"] + 1:
        fail(f"the report must be for feature {f['id']},"
             f" round {f['round'] + 1}")
    crit, bugs = r.get("criteria"), r.get("bugs")
    if not isinstance(crit, dict) or not isinstance(bugs, list):
        fail("the report needs 'criteria' (object) and 'bugs' (list)")
    unmet, unver = {}, {}
    for c in MANUAL + (API_ONLY if f["api"] else []):
        v = crit.get(c)
        res = v.get("result") if isinstance(v, dict) else None
        if res == "pass":
            evidence(v, f["stage_at"], c)
        elif res == "fail":
            unmet[c] = (str(v.get("reason", "failed")), v.get("owner", "FE/BE"))
        elif res == "na":
            if f["ui"] or (c not in UI_ONLY and not (
                    c == "performance" and not f["api"])):
                fail(f"'{c}' cannot be na for this feature")
            if not str(v.get("reason", "")).strip():
                fail(f"'{c}' is na without a reason")
        elif res == "cannot_run":
            if c not in s["unavailable"]:
                fail(f"'{c}' is not recorded as unavailable here")
            unver[c] = s["unavailable"][c]
        else:
            fail(f"'{c}' needs result pass, fail, na or cannot_run")
    check_bugs(f, bugs)

    results = run_checks(s, f"{f['id']}-r{f['round'] + 1}")
    need = ["lint", "build", "unit"] + (["integration"] if f["api"] else []) \
        + (ui_checks(s) if f["ui"] else [])
    for k in AUTO:
        if k in results:
            if not results[k][0]:
                unmet[k] = (results[k][1], "FE/BE")
        elif k in s["unavailable"] and (k in need or k == "types"):
            unver[k] = s["unavailable"][k]
        elif k in need:
            unmet[k] = ("no command configured", "FE/BE")
    why = untested(f)
    if why:
        unmet["coverage"] = (why, "FE")

    f["round"] += 1
    f["unverified"] = unver
    f["open"] = []
    for c, (why, owner) in unmet.items():
        n = f["criteria_fails"][c] = f["criteria_fails"].get(c, 0) + 1
        f["open"].append({"id": "check:" + c, "level": "fail", "owner": owner,
                          "fails": n, "why": why})
    low = []
    for i, b in f["bugs"].items():
        if b["status"] == "open":
            if b["severity"] == "Low" and b["reason"]:
                low.append(i)
            else:
                f["open"].append({"id": i, "level": b["severity"],
                                  "owner": b["owner"], "fails": b["fails"],
                                  "why": b["title"]})
    f["stage_at"] = time.time()
    f["measure"] = not f["open"] or f["round"] % 3 == 0
    checkpoint(s, f"feature {f['id']}: QA round {f['round']}")
    if not f["open"]:
        f["status"] = "UNVERIFIED" if unver else "DONE"
        f["stage"] = "finished"
        f["note"] = "; ".join(
            (["could not check: " + ", ".join(unver)] if unver else [])
            + (["Low bugs kept: " + ", ".join(low)] if low else []))
        print(f"PASS: feature {f['id']} is {f['status']} after {f['round']}"
              f" QA round(s). {f['note']}")
        return
    f["stage"] = "fix"
    worst = [i["id"] for i in f["open"] if i["fails"] >= f["max_fails"]]
    if worst or f["round"] >= f["max_rounds"]:
        f["status"] = "BLOCKED"
        f["note"] = "still failing: " + ", ".join(worst) if worst \
            else f"not passing after {f['round']} QA rounds"
        print(f"BLOCKED: feature {f['id']} ({f['note']}).")
    else:
        print(f"FAIL: {len(f['open'])} item(s) go back to the developers.")


def recheck(s):
    """Only automatic checks failed and only tests changed: QA still stands."""
    f = active(s)
    if f["stage"] != "fix" or not f["open"] or any(
            i["id"].replace("check:", "") not in AUTO + ["coverage"]
            for i in f["open"]):
        fail("recheck is only for a fix where nothing but automatic checks"
             " failed")
    base = next(c for c in reversed(s["checkpoints"])
                if c["label"].startswith(f"feature {f['id']}: QA round"))
    pairs = changed(base["commit"], commit_now("compare"))
    app = [p for p, _ in pairs if not p.startswith("docs/")
           and not re.search(r"(^|/)(e2e|tests?|__tests__)/|\.(test|spec)\.", p)]
    if app:
        fail("app code changed, so QA must test again: " + ", ".join(app[:5]))
    f["round"] += 1
    results = run_checks(s, f"{f['id']}-r{f['round']}")
    bad = {k: v for k, v in results.items() if not v[0]}
    if untested(f):
        bad["coverage"] = (False, untested(f))
    f["open"] = []
    for k, (_, why) in bad.items():
        n = f["criteria_fails"][k] = f["criteria_fails"].get(k, 0) + 1
        f["open"].append({"id": "check:" + k, "level": "fail",
                          "owner": "FE/BE", "fails": n, "why": why})
    checkpoint(s, f"feature {f['id']}: QA round {f['round']} (recheck)")
    if bad:
        if f["round"] >= f["max_rounds"] or any(
                i["fails"] >= f["max_fails"] for i in f["open"]):
            f["status"] = "BLOCKED"
            f["note"] = "still failing: " + ", ".join(bad)
        print("FAIL: " + ", ".join(bad))
        return
    f["status"] = "UNVERIFIED" if f["unverified"] else "DONE"
    f["stage"], f["stage_at"] = "finished", time.time()
    f["measure"] = True
    low = [i for i, b in f["bugs"].items() if b["status"] == "open"]
    f["note"] = "Low bugs kept: " + ", ".join(low) if low else ""
    print(f"PASS: feature {f['id']} is {f['status']} after {f['round']}"
          " round(s), the last one a recheck.")


def skip_tests(s, fid, text):
    f = find(s, fid)
    if f["status"] in FINISHED:
        fail(f"feature {fid} is already {f['status']}")
    approve(s, f"skip automated tests for feature {fid}", text)
    f["manual"] = True
    if f["stage"] in ("tests", "qa", "fix"):
        f["stage"] = "validate"


def validate(s, text):
    f = active(s)
    if f["stage"] != "validate":
        fail(f"feature {f['id']} is at {f['stage']}, not validate")
    words(text)
    rev = f"docs/reviews/{f['id']}.md"
    if not nonempty(rev):
        fail(f"{rev} (code review) is missing")
    bad = [k for k, v in run_checks(s, f"{f['id']}-manual",
                                    ("lint", "types", "build", "layout")).items()
           if not v[0]]
    if bad:
        print("FAIL: fix " + ", ".join(bad) + ", then validate again.")
        return
    approve(s, f"manually validated feature {f['id']}", text)
    checkpoint(s, f"feature {f['id']}: manually validated")
    left = [i for i, b in f["bugs"].items() if b["status"] == "open"]
    f.update(status="MANUAL", stage="finished", stage_at=time.time(),
             measure=True, open=[],
             note="manually validated, no automated tests or QA"
             + (", open bugs: " + ", ".join(left) if left else ""))
    print(f"PASS: feature {f['id']} is MANUAL.")


def production(s, path):
    left = [f["id"] for f in s["features"] if f["status"] not in FINISHED]
    if left or not s["features"]:
        fail("features are not finished: " + ", ".join(left))
    r = read_json(path, "the production report")
    since = max(f["stage_at"] for f in s["features"])
    problems = []
    ui = s.get("scope") == "ui"
    note = " (screens only, not a production backend)" if ui else ""
    if ui:
        print("  skipped, no server: " + ", ".join(sorted(SERVER_ONLY)))
    for c in PRODUCTION:
        if ui and c in SERVER_ONLY:
            continue
        v = r.get(c) if isinstance(r, dict) else None
        res = v.get("result") if isinstance(v, dict) else None
        if res == "pass":
            evidence(v, since, c)
        elif res == "na" and c in PRODUCTION_NA \
                and str(v.get("reason", "")).strip():
            print(f"  not applicable: {c} ({v['reason']})")
        elif res in ("fail", "cannot_run"):
            problems.append(f"{c}: {res} ({v.get('reason', 'no reason')})")
        else:
            fail(f"'{c}' needs a valid result")
    for k, (ok, why) in run_checks(s, "production").items():
        if not ok:
            problems.append(f"{k}: {why}")
    for f in s["features"]:
        if f["status"] == "UNVERIFIED":
            problems.append(f"feature {f['id']} {f['note']}")
        elif f["status"] == "MANUAL":
            problems.append(f"feature {f['id']} {f['note']}")
        elif f["status"] == "ACCEPTED":
            problems.append(f"feature {f['id']} accepted with open issues")
    s["production"] = {"ready": not problems, "problems": problems,
                       "at": now()}
    if not problems:
        publish(s, "production ready")
    print("PRODUCTION GATE: PASS" + note if not problems else
          "PRODUCTION GATE: NOT READY\n  - " + "\n  - ".join(problems))


def summary(s):
    print("| Feature | Result | QA rounds | Bugs found | Still open | Tokens |"
          "\n|---|---|---|---|---|---|")
    for f in s["features"]:
        b = f["bugs"].values()
        print(f"| {f['id']} {f['name']} | {f['status']} | {f['round']} |"
              f" {len(b)} | {sum(x['status'] == 'open' for x in b)} |"
              f" {f['tokens'] if f['tokens'] is not None else 'not measured'}"
              " |")
    for f in s["features"]:
        if f["note"]:
            print(f"- Feature {f['id']}: {f['note']}")
        for i, b in f["bugs"].items():
            if b["status"] == "open":
                print(f"- OPEN {i} [{b['severity']}] {b['title']}."
                      f" {b['reason']}")
    for c, why in s["unavailable"].items():
        print(f"- NOT CHECKED here: {c} ({why})")
    if s.get("e2e") == "off":
        print("- End-to-end tests SKIPPED by your choice")
    for a in s["approvals"]:
        print(f"- User decision, {a['at']}: {a['what']}: \"{a['user_words']}\"")
    p = s["production"]
    ui = " (screens only, not a production backend)" if s.get("scope") == "ui" else ""
    print("- Production gate: " + ("not run" if not p else "PASS" + ui if p["ready"]
                                   else "NOT READY: " + "; ".join(p["problems"])))


def config(s, a):
    if len(a) == 3 and a[0] == "check" and a[1] in AUTO:
        if re.match(r"\s*(true|:|echo|printf|exit)\b|\s*:|\s*$", a[2]):
            fail("that command checks nothing")
        old = s["checks"].get(a[1])
        s["checks"][a[1]] = a[2]
        s["unavailable"].pop(a[1], None)
        if old and old != a[2]:
            print(f"NOTE: {a[1]} command changed from '{old}'. Tell the user.")
    elif len(a) == 3 and a[0] == "unavailable" and a[1] in AUTO + MANUAL + API_ONLY:
        if a[1] in ("lint", "build", "unit", "tasks_done", "functional",
                    "database", "api_security"):
            fail(f"'{a[1]}' is essential and cannot be unavailable")
        s["unavailable"][a[1]] = words(a[2])
        s["checks"].pop(a[1], None)
    elif len(a) == 3 and a[0] == "token_limit" and a[1].isdigit():
        s["token_limit"] = int(a[1]) or None
        approve(s, f"token limit {a[1]}", a[2])
    elif len(a) == 3 and a[0] == "pause" and a[1] in ("on", "off"):
        s["pause"] = a[1] == "on"
        if not s["pause"]:
            s["paused"] = []
        approve(s, "pause after each feature: " + a[1], a[2])
    elif len(a) == 3 and a[0] == "e2e" and a[1] in ("on", "off"):
        s["e2e"] = a[1]
        approve(s, "end-to-end tests: " + a[1], a[2])
    elif len(a) == 3 and a[0] == "testing" and a[1] in ("manual", "auto"):
        s["testing"] = a[1]
        approve(s, "testing: " + a[1], a[2])
    elif len(a) == 3 and a[0] == "scope" and a[1] in ("full", "ui"):
        s["scope"] = a[1]
        approve(s, "scope: " + a[1], a[2])
    elif len(a) == 3 and a[0] in ("database", "hosting", "signin") \
            and re.fullmatch(r"[a-z0-9-]+", a[1]):
        s[a[0]] = a[1]
        approve(s, f"{a[0]}: {a[1]}", a[2])
    else:
        fail("see --help for config")


def main(a):
    if not a or a[0] in ("-h", "--help"):
        print(__doc__)
        return
    cmd, a = a[0], a[1:]
    count = {"recheck": 0, "next": 0, "status": 0, "summary": 0, "checkpoints": 0, "qa": 1,
             "restore": 1, "production": 1, "usage": 2, "block": 2,
             "unblock": 2, "accept": 2, "reopen": 2, "approve": 2,
             "downgrade": 4, "close": 4, "skip-tests": 2, "validate": 1,
             "proceed": 1}
    if cmd in count and len(a) != count[cmd]:
        fail(f"{cmd} takes {count[cmd]} argument(s). See --help")
    s = load()
    if cmd == "status":
        for f in s["features"]:
            print(f"{f['id']:>4} {f['status']:<11}{f['stage']:<10}QA rounds"
                  f" {f['round']:<3}{f['name']}"
                  + (f"  ({f['note']})" if f["note"] else ""))
        return
    if cmd == "summary":
        return summary(s)
    if cmd == "checkpoints":
        for c in s["checkpoints"]:
            print(f"{c['n']:>4} {c['at']} {c['label']}")
        return
    if cmd == "config":
        config(s, a)
        return save(s)
    if cmd == "approve":
        if a[0] != "plan":
            fail("only a plan can be approved here")
        approve_plan(s, a[1])
        return save(s)
    before = finished(s)
    if cmd in ("init", "add"):
        start(s, a, cmd == "init")
    elif cmd == "done":
        if not a:
            fail("done needs a stage")
        done(s, a)
    elif cmd == "qa":
        qa(s, a[0])
    elif cmd == "proceed":
        if not s.get("paused"):
            fail("the loop is not paused")
        approve(s, "continue after feature " + ", ".join(s["paused"]), a[0])
        s["paused"] = []
    elif cmd == "skip-tests":
        skip_tests(s, a[0], a[1])
    elif cmd == "validate":
        validate(s, a[0])
    elif cmd == "recheck":
        recheck(s)
    elif cmd == "production":
        production(s, a[0])
    elif cmd == "restore":
        restore(s, a[0])
    elif cmd == "usage":
        f = find(s, a[0])
        if a[1] != "unavailable" and not a[1].isdigit():
            fail("tokens must be a number or 'unavailable'")
        f["tokens"] = int(a[1]) if a[1].isdigit() else a[1]
        f["measure"] = False
    elif cmd == "block":
        f = find(s, a[0])
        if f["status"] not in ("TODO", "ACTIVE"):
            fail(f"feature {f['id']} is {f['status']}")
        f["status"], f["note"] = "BLOCKED", words(a[1])
    elif cmd in ("unblock", "accept"):
        f = find(s, a[0])
        if f["status"] != "BLOCKED":
            fail(f"feature {f['id']} is not blocked")
        approve(s, f"{cmd} feature {f['id']}", a[1])
        if cmd == "accept":
            f["status"] = "ACCEPTED"
            f["note"] = "accepted by the user with open issues: " + (
                ", ".join(i["id"] for i in f["open"]) or f["note"])
        else:
            worst = max([i["fails"] for i in f["open"]] + [0])
            f.update(status="TODO", note="", max_fails=max(BLOCK_AT, worst + 3),
                     max_rounds=max(MAX_ROUNDS, f["round"] + 5))
    elif cmd == "downgrade":
        f = find(s, a[0])
        if a[1] not in f["bugs"] or a[2] not in SEV:
            fail("unknown bug or severity")
        approve(s, f"bug {a[1]}: {f['bugs'][a[1]]['severity']} to {a[2]}", a[3])
        f["bugs"][a[1]]["severity"] = a[2]
    elif cmd == "close":
        f = find(s, a[0])
        b = f["bugs"].get(a[1])
        if f["status"] not in FINISHED or not b or b["status"] != "open":
            fail("only an open bug of a finished feature can be closed")
        evidence({"evidence": [a[2]]}, f["stage_at"], f"bug {a[1]}")
        if not nonempty(a[3]):
            fail("the regression test file does not exist")
        b["status"] = "fixed"
        low = [i for i, x in f["bugs"].items() if x["status"] == "open"]
        f["note"] = "Low bugs kept: " + ", ".join(low) if low else ""
    elif cmd == "reopen":
        f = find(s, a[0])
        if f["status"] not in FINISHED:
            fail(f"feature {f['id']} is not finished")
        for x in s["features"]:
            if x["status"] == "ACTIVE":
                x["status"] = "TODO"
        f.update(status="ACTIVE", stage="validate" if f.get("manual") else "qa",
                 stage_at=time.time(),
                 note="reopened: " + words(a[1]),
                 max_rounds=max(MAX_ROUNDS, f["round"] + 5))
        s["production"] = None
        if f["id"] in s.get("review", {}).get("features", []):
            s["review"]["features"].remove(f["id"])  # publish again on pass
    elif cmd != "next":
        fail(f"unknown command {cmd}")
    new = [i for i in finished(s) if i not in before]
    if new and s.get("pause"):
        s["paused"] = new
    show_next(s)
    if cmd != "next" and finished(s) != before:
        publish(s)
    save(s)


if __name__ == "__main__":
    main(sys.argv[1:])
