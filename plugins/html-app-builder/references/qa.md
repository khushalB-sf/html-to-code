# QA checklist and report

Read `CLAUDE.md` first; code that disagrees with it fails `architecture`. If the user declined end-to-end tests, their absence is not a failure.

## Checklist

- **Functional:** every task, main flow, edge case and invalid input; unit, API integration and end-to-end tests
- **Accessibility (WCAG 2.2 AA):** automated axe scan plus keyboard-only use, focus order and visibility, labels, headings, contrast, reduced motion
- **Readability:** text size, line length, hierarchy, clear labels and error messages, 200% zoom
- **Responsiveness:** 360, 768, 1024 and 1440 px; no overflow, usable touch targets. The tracker's `layout` check finds overflow, cut-off content and tiny controls; look at its screenshots in `docs/qa/screenshots/layout/` for squashed columns, overlaps and unreachable menus, which it cannot find
- **Security:** authentication and per-record authorization, injection, XSS, CSRF, rate limits, security headers, cookie flags, data exposed in responses, dependency audit. Test only the local app.
- **Database and API** (features with a server): every item in section 5 of `database.md`, with real requests, not only through the screens
- **Performance:** slow queries, unnecessary re-renders, large images and bundles
- **Visual:** comparison with the design system and any supplied HTML
- **Browsers:** Chromium, plus Firefox and WebKit when available

Use Playwright for end-to-end tests and screenshots when it can be installed. If the project already has a test tool, keep using it.

## Exact design mode

If `docs/design/changes.json` has `"mode": "exact"`, contrast and control sizes copied from the original are the user's choice. A criterion whose only findings are of this kind is `pass`, with each finding listed as a Low bug whose `reason` is "kept from the original at the user's choice".

## Report

Write `docs/qa/module-N-name.md`, with screenshots in `docs/qa/screenshots/`. Start with a summary: checks passed, failed and not run; bugs by severity; final verdict. Then one entry per bug:

```
### BUG-2-01: Login form submits twice on double click
Severity: High          Status: Fixed
Area: Functional / FE   Environment: Chromium, 1440 px
Finding: Two POST requests are sent and two sessions are created.
Steps to reproduce:
  1. Open /login and enter valid details
  2. Double-click "Sign in"
Expected: One request
Actual: Two requests
Reason (root cause): The button stays enabled while the request is pending.
Fix: Disabled the button while pending; made session creation idempotent.
Regression test: login.spec.ts, "submits once on double click"
Screenshots: before.png, after.png
```

If no bugs were found, say so and list what was tested.

## JSON result

Also write `docs/qa/module-N-round-R.json`. The tracker reads it.

```json
{
  "feature": "2",
  "round": 2,
  "criteria": {
    "security": {"result": "pass", "evidence": ["docs/qa/2-r2-security.md"]},
    "accessibility": {"result": "fail", "reason": "2 contrast errors", "owner": "FE"}
  },
  "bugs": [
    {"id": "BUG-2-01", "title": "Login form submits twice", "location": "/login",
     "steps": "Enter valid details, double-click Sign in", "severity": "High",
     "owner": "FE", "status": "fixed", "evidence": ["docs/qa/screenshots/2-01-after.png"],
     "regression_test": "client/src/features/auth/tests/login.spec.ts"}
  ]
}
```

**Criteria to judge:** `tasks_done`, `architecture`, `functional`, `security`, `performance`, `accessibility`, `readability`, `responsive`, `visual`. The tracker runs lint, types, build and all tests itself, so leave those out.

- Features with a server also need `database` (rules, transactions, migrations, two requests at once, real database) and `api_security` (section 5 of `database.md`).
- `pass` needs evidence files made in this round: test output, scan results, screenshots or notes of what was done and seen.
- `fail` needs a reason and an owner.
- `na` needs a reason and is refused for features with screens.
- `cannot_run` works only for checks recorded as unavailable. It is never counted as a pass.

**Bugs:** list every bug this feature has ever had, open or fixed. Keep the same ID and severity. A fixed bug needs retest evidence and a regression test. A Low bug may stay open only with a `reason`.

## Severity

- **Critical:** data loss, security breach or app unusable
- **High:** main flow broken, no workaround
- **Medium:** feature impaired, or a WCAG AA failure
- **Low:** cosmetic or minor
