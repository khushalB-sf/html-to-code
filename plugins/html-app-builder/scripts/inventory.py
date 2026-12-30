#!/usr/bin/env python3
"""List every screen, control and table in an HTML template.

  inventory.py TEMPLATE.html     writes docs/inventory.json
  inventory.py FOLDER            the same, for every .html file in the folder;
                                 each file is one page
  inventory.py --merge SCAN.json adds controls that design-scan.cjs found by
                                 using the page (IDs starting with "X-")
  inventory.py --none            for work that has no HTML template

Also reads HTML written inside <script> code, because prototypes often build
their screens there. Controls created in other ways must be added by hand
after using the rendered page; give them new IDs starting with "X-".
"""
import json
import os
import re
import sys
from html.parser import HTMLParser

CONTROLS = {"a", "button", "input", "select", "textarea", "form", "table",
            "dialog", "details", "canvas", "video", "audio", "iframe"}
ROLES = {"button", "tab", "dialog", "menuitem", "switch", "checkbox", "link",
         "option", "combobox", "tabpanel"}
SCREEN = re.compile(
    r"(^|[\s_-])(page|screen|view|modal|drawer|panel|popup|sheet|tab-content)"
    r"([\s_-]|$)", re.I)
VOID = {"input", "br", "img", "hr", "meta", "link", "source", "area", "col"}


class Scan(HTMLParser):
    def __init__(self, source, line0=0):
        super().__init__(convert_charrefs=True)
        self.items, self.scripts, self.open = [], [], []
        self.source, self.line0, self.script = source, line0, None

    def handle_starttag(self, tag, attrs):
        a = {k: v or "" for k, v in attrs}
        if tag == "script":
            self.script = (self.getpos()[0], [])
            return
        kind = None
        if tag in CONTROLS:
            kind = tag
        elif a.get("role") in ROLES:
            kind = a["role"]
        elif any(k.startswith("on") for k in a) or "contenteditable" in a:
            kind = "clickable"
        elif tag in ("div", "section", "main", "article", "aside") and (
                SCREEN.search(a.get("class", ""))
                or SCREEN.search(a.get("id", ""))):
            kind = "screen"
        if not kind or (tag == "input" and a.get("type") == "hidden"):
            return
        item = {"kind": kind, "label": a.get("aria-label") or a.get("title")
                or a.get("placeholder") or a.get("name") or "",
                "html_id": a.get("id", ""), "class": a.get("class", "")[:80],
                "action": next((v[:120] for k, v in a.items()
                                if k.startswith("on")), a.get("href", "")[:120]),
                "line": self.getpos()[0] + self.line0, "source": self.source}
        self.items.append(item)
        if tag not in VOID and kind not in ("screen", "form", "table"):
            self.open.append((tag, item))

    def handle_data(self, d):
        if self.script:
            self.script[1].append(d)
        elif self.open and d.strip():
            i = self.open[-1][1]
            if len(i["label"]) < 60 and d.strip() not in i["label"]:
                i["label"] = (i["label"] + " " + d.strip()).strip()[:80]

    def handle_endtag(self, tag):
        if tag == "script" and self.script:
            self.scripts.append((self.script[0], "".join(self.script[1])))
            self.script = None
        for n in range(len(self.open) - 1, -1, -1):
            if self.open[n][0] == tag:
                del self.open[n:]
                break


def merge(out, scan):
    with open(out, encoding="utf-8") as f:
        inv = json.load(f)
    with open(scan, encoding="utf-8") as f:
        seen = json.load(f)["controls"]
    norm = lambda x: re.sub(r"\W+", " ", x or "").strip().lower()
    items = [i for i in inv["items"] if not i["id"].startswith("X-")]
    found, extra = set(), []
    for c in seen:
        hit = [i for i in items if i.get("file") == c.get("file") and (
               (c["html_id"] and i["html_id"] == c["html_id"])
               or (c["action"] and i["action"] == c["action"]
                   and i["kind"] == c["kind"])
               or (norm(c["label"]) and norm(i["label"]) == norm(c["label"])
                   and i["kind"] == c["kind"]))]
        if hit:
            found.update(i["id"] for i in hit)
        else:
            extra.append({"id": f"X-{len(extra) + 1:03}", "kind": c["kind"],
                          "label": c["label"], "html_id": c["html_id"],
                          "class": c["class"], "action": c["action"],
                          "line": None, "source": "browser " + c["state"]})
            if c.get("file"):
                extra[-1]["file"] = c["file"]
    lost = [i["id"] for i in items if i["id"] not in found
            and i["kind"] not in ("screen", "form", "table")]
    inv["items"] = items + extra
    inv["never_seen_in_browser"] = lost
    with open(out, "w", encoding="utf-8") as f:
        json.dump(inv, f, indent=1, ensure_ascii=False)
    print(f"{len(extra)} controls added from the browser. {len(lost)} in the"
          " code were never seen on screen: " + ", ".join(lost[:20]))


def pages(folder):
    """Every .html file in the folder, index.html first. design-scan.cjs uses
    the same rule."""
    found = []
    for root, dirs, names in os.walk(folder):
        dirs[:] = [d for d in dirs
                   if d not in ("node_modules", "__MACOSX")
                   and not d.startswith(".")]
        found += [os.path.relpath(os.path.join(root, n), folder)
                  .replace(os.sep, "/")
                  for n in names if n.lower().endswith((".html", ".htm"))
                  and not n.startswith("._")]
    return sorted(found, key=lambda n: (n != "index.html", n))


def read(text):
    p = Scan("html")
    p.feed(text)
    p.close()
    items, js = p.items, ""
    for line, code in p.scripts:
        js += code
        q = Scan("script", line - 1)
        # Only start parsing at things that look like real tags.
        q.feed(re.sub(r"<(?!/?[a-zA-Z][\w-]*[\s>/])", " ", code))
        items += q.items
    return items, js


def main(a):
    os.makedirs("docs", exist_ok=True)
    out = os.path.join("docs", "inventory.json")
    if a == ["--none"]:
        with open(out, "w", encoding="utf-8") as f:
            json.dump({"source": "none", "items": []}, f)
        print("No template: coverage will not be checked.")
        return
    if len(a) == 2 and a[0] == "--merge":
        return merge(out, a[1])
    if len(a) != 1:
        sys.exit(__doc__)
    if os.path.isdir(a[0]):
        files = pages(a[0])
        if not files:
            sys.exit("No .html files in " + a[0])
    else:
        files = [None]
    items, js = [], ""
    for name in files:
        path = a[0] if name is None else os.path.join(a[0], name)
        with open(path, encoding="utf-8", errors="replace") as f:
            found, code = read(f.read())
        js += code
        if name is not None:  # one screen per file, so no page can be dropped
            found.insert(0, {"kind": "screen", "label": name, "html_id": "",
                             "class": "", "action": "", "line": 1,
                             "source": "html"})
            for i in found:
                i["file"] = name
        items += found
    for n, i in enumerate(items, 1):
        i["id"] = f"UI-{n:03}"
    listeners = len(re.findall(r"addEventListener\s*\(", js))
    created = len(re.findall(r"createElement\s*\(", js))
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"source": os.path.basename(os.path.abspath(a[0])),
                   "pages": [n for n in files if n], "items": items,
                   "functions": sorted(set(re.findall(
                       r"\bfunction\s+([A-Za-z_$][\w$]*)", js))),
                   "check_by_hand": {"event_listeners": listeners,
                                     "elements_created_in_code": created}},
                  f, indent=1, ensure_ascii=False)
    kinds = {}
    for i in items:
        kinds[i["kind"]] = kinds.get(i["kind"], 0) + 1
    print(f"{len(items)} items: "
          + ", ".join(f"{v} {k}" for k, v in sorted(kinds.items())))
    print(f"Check by hand: {listeners} event listeners, {created} elements"
          " created in code")


if __name__ == "__main__":
    main(sys.argv[1:])
