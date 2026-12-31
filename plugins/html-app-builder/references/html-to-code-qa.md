# html-to-code: QA and auto-fix

Runs once, after the whole conversion. No `loop.py` tracker, and no test files or test framework added to the project. The user keeps using their dev server throughout.

## Scope

- **Converted pages:** function, visual match with the input (or the approved design), accessibility, responsiveness, performance and basic frontend security, using the severity scale in `qa.md`. With responsive no, test at 1440 px only. With dark yes, check both themes and the toggle.
- **`/design-system`:** only that it renders, and the theme toggle if dark was chosen.

## Where QA runs

Copy the project to a temporary folder (leave out `.git`, `.next`, `dist`; copy `node_modules`) and start it there on another port. Next.js refuses a second dev server in one folder, and a QA build must not disturb the user's. Refresh the copy after each fix round.

## Loop

1. **Test.** Hand off to `qa-engineer` with the scope, the answers about responsive and dark theme, the copy's path, `qa.md`'s folder and the scripts folder. Tell it that this brief replaces `qa.md`'s tracker JSON, Markdown report, test files and regression tests: it writes only `docs/qa/report.json` and `docs/qa/screenshots/` in the real project.
2. **Report.** `node "${CLAUDE_PLUGIN_ROOT}/scripts/qa-report.cjs" docs/qa/report.json` (if that path does not resolve, use `../scripts/qa-report.cjs` relative to this file) writes `docs/qa/report.html`. Give the user its path and the counts by severity, then carry on.
3. **Fix.** Hand off to `html-to-react-converter` with every open bug, all severities. It fixes root causes in the real project, so changes appear live, and runs lint, types and build.
4. **Retest.** Refresh the copy. `qa-engineer` repeats the steps of each bug, checks what the fix could affect, sets `status` and `after`, and adds new bugs with new IDs. Rebuild the report.
5. Repeat 3 and 4 until no bug is `open`, at most 3 fix-and-retest cycles. Then give the user the report path and list what is still open.

In exact mode, contrast and control sizes copied from the input get status `kept`: reported, not fixed.

If Playwright or Chromium cannot run, mark those checks `not_run` with the reason, without screenshots. Never count them as passed.

## report.json

Screenshot paths are relative to the JSON file. `result` is `pass`, `fail` or `not_run`; `status` is `open`, `fixed` or `kept`. Keep every bug ever found, with the same ID and severity.

```json
{
  "rounds": 1,
  "checks": [{"name": "accessibility", "result": "fail", "note": "axe: 2 errors"}],
  "bugs": [{"id": "BUG-1", "title": "Menu does not open", "severity": "High", "status": "open",
            "page": "/", "steps": "Click the menu button", "cause": "No click handler",
            "before": "screenshots/bug-1-before.png", "after": ""}]
}
```
