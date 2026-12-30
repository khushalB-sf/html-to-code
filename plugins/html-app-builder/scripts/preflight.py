#!/usr/bin/env python3
"""Check the workspace before design or stack choice. Changes nothing."""
import glob
import os
import shutil
import subprocess
import sys


def run(*cmd, t=20):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=t)
        return p.returncode == 0, (p.stdout or p.stderr).strip().split("\n")[0]
    except (OSError, subprocess.TimeoutExpired) as e:
        return False, type(e).__name__


def row(name, ok, note):
    print(f"| {name} | {'yes' if ok else 'NO'} | {note[:90]} |")


print("| Item | Available | Detail |\n|---|---|---|")
for n in ("node", "npm", "git"):
    row(n, *run(n, "--version"))
row("npm packages", *run("npm", "ping", t=30))
row("Docker running", *run("docker", "info", "--format", "{{.ServerVersion}}"))
for n in ("mongod", "postgres"):
    p = shutil.which(n)
    row(n + " installed", bool(p), p or "needs an npm package, Docker or a"
                                        " hosted test database")
# Playwright keeps its browsers in a different folder on each system.
home = os.environ.get("PLAYWRIGHT_BROWSERS_PATH") or os.path.expanduser(
    {"darwin": "~/Library/Caches/ms-playwright",
     "win32": "~/AppData/Local/ms-playwright"}.get(sys.platform,
                                                  "~/.cache/ms-playwright"))
# Keep in step with the browsers that design-scan.cjs can launch.
chrome = [os.environ.get("CHROME_PATH"), "/opt/pw-browsers/chromium",
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          shutil.which("google-chrome"), shutil.which("chromium")]
for b in ("chromium", "firefox", "webkit"):
    hit = glob.glob(os.path.join(home, b + "*"))
    if b == "chromium":
        hit += [x for x in chrome if x and os.path.exists(x)]
    row("Browser: " + b, bool(hit), hit[0] if hit else "not found")
free = shutil.disk_usage(".").free / 1e9
row("Disk space", free > 3, f"{free:.0f} GB free")
print("\nAlso check by looking at the tools in this session: can Figma be"
      " written to, is a hosting tool connected, is token reading available?")
