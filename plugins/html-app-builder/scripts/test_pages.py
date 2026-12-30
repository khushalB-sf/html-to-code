"""Self-check for folders of HTML pages and the pause: python3 scripts/test_pages.py"""
import json, os

from test_e2e import put, project, run

HERE = os.path.dirname(os.path.abspath(__file__))

# one inventory for a folder; the same control on two pages is two items
project()
put("site/orders.html", "<button>Save</button>")
put("site/index.html", '<a href="orders.html">Orders</a><button>Save</button>')
put("site/node_modules/x.html", "<button>no</button>")
put("site/__MACOSX/y.html", "<button>no</button>")
put("site/._index.html", "junk")
os.system(f'python3 "{HERE}/inventory.py" site >/dev/null')
inv = json.load(open("docs/inventory.json"))
assert inv["pages"] == ["index.html", "orders.html"], inv["pages"]
assert [i["file"] for i in inv["items"] if i["label"] == "Save"] == inv["pages"]
assert len({i["id"] for i in inv["items"]}) == len(inv["items"])

# the loop stops after a feature when asked, and goes on only with proceed
project()
run("config", "e2e", "off", "no e2e")
run("config", "pause", "on", "pause each page")
run("approve", "plan", "yes go")
run("init", "1:One#ui", "2:Two#ui")
s = json.load(open("docs/loop-state.json"))
s["features"][0].update(status="ACTIVE", stage="validate", manual=True)
put("docs/loop-state.json", json.dumps(s))
put("docs/reviews/1.md", "x")
s["checks"] = {k: "test -d docs" for k in ("lint", "build")}
put("docs/loop-state.json", json.dumps(s))
assert "ASK USER: paused after feature 1" in run("validate", "looks good")
assert "paused" in run("next")
assert "feature 2" in run("proceed", "continue")
assert "not paused" in run("proceed", "again", ok=False)

# the last feature pauses too, then the loop finishes
s = json.load(open("docs/loop-state.json"))
s["features"][1].update(stage="validate", manual=True)
put("docs/loop-state.json", json.dumps(s))
put("docs/reviews/2.md", "x")
assert "paused after feature 2" in run("validate", "looks good")
assert "ALL FEATURES FINISHED" in run("proceed", "continue")
print("OK")
