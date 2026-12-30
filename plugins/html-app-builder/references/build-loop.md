# The agentic loop

Runs every approved feature automatically, one after another. The main conversation drives it; agents do the work.

```
for each feature, in dependency order:
  DESIGN -> BACKEND -> FRONTEND -> TESTS -> QA
                                            |-- all criteria met --> DONE -> next feature
                                            |-- anything unmet ----> FIX (FE/BE) -> back to QA
```

## Quick mode (default for screens only)

Used when the work has no backend, unless the user asked to pause after each module. The user can choose the full loop instead at plan approval. Record the choice at the top of `docs/tasks.md` as `Mode: quick` or `Mode: full`.

- One module holds all the work, with tasks grouped by screen: `init "1:App#ui"`. On an existing loop, use `add` with the next free ID instead.
- Keep planning documents short. Do not compare designs.
- One build pass, then one code review and one QA round. Fix and retest until no Critical, High or Medium bug is open. Low bugs are listed with a reason.
- Unit tests, the layout check and accessibility checks still run. There is no separate cross-feature QA.

## Pause after each module

For a user who wants to test one page or module at a time: `config pause on "their words"`.

- Plan **one module per page**, plus the foundation, even for screens only. This replaces quick mode's single module; do not use `init "1:App#ui"`.
- Every module still gets its tests, code review and QA.
- When a module finishes, the tracker prints `ASK USER: paused`. Tell the user which page to open (the preview folder below) and what to try, then wait.
- When they say to continue, run `proceed "their words"`. If they report a problem, run `reopen ID "what is wrong"`.
- `config pause off "their words"` lets the loop run to the end.

## Rules for running it

- **Do not stop between steps or features to ask "shall I continue?"** The user approved the feature list already. Post a short progress line and carry on. The one exception is a pause the user asked for (above).
- Stop only when the tracker prints `ASK USER` or `ALL FEATURES FINISHED`, when the user interrupts, or when a step needs an approval the user has not given (production, spending, accounts, secrets, deleting data).
- **The tracker decides, not opinion.** Never edit `docs/loop-state.json` by hand and never call a feature finished unless the tracker says so.
- One feature is active at a time.

## The tracker

Run from the project folder: `python3 "${CLAUDE_PLUGIN_ROOT}/scripts/loop.py" COMMAND`. If that path does not resolve, use `../scripts/loop.py` relative to this file. `--help` lists every command.

**The tracker checks work itself.** It runs the project's commands, reads the test counts, and refuses missing or old evidence, forgotten bugs, lowered severities and steps with no code. A refusal means the work is not finished. Do the work; never look for a way around it, and never write to its state file.

1. **Set the checks,** using commands that test the whole project:
   `config check lint "npm run lint"`, and the same for `types`, `build`, `unit`, `integration`, `e2e`.
   Features with screens also need `layout`, which opens the running app at 360, 768, 1024 and 1440 px. List one full URL per page in `docs/pages.txt`, run `npm i --prefix .design-tools playwright-core`, then set it in single quotes so the variable is kept:
   `config check layout 'node "$CLAUDE_PLUGIN_ROOT/scripts/responsive-check.cjs" docs/pages.txt --start "npm run dev"'`
   Add each new page to `docs/pages.txt` in the FRONTEND stage. For pages behind sign-in, add `--storage FILE` (a Playwright storage state made with a test account).
   Record anything this environment truly cannot run: `config unavailable e2e "no browser"`.
   If the answer is not recorded yet, ask whether the user wants end-to-end tests and record it: `config e2e on|off "their words"`. With `off`, set no `e2e` command, and tell developer and QA agents not to write or require end-to-end tests. The layout check still runs.
2. **After the user approves the plan:** `approve plan "their exact words"`.
3. **Start:** `init "1:Foundation#ui" "2:Login@1#ui,api" "3:Reports@1,2#ui,api"` (ID, name, dependencies, then what it contains; use `#none` for neither). Use `add` for an existing loop, after a new approval.
4. **Repeat:** `next` gives the feature and stage. Do it, record it, follow the next instruction printed.
5. **Record:** `done design|backend|frontend|tests|fix`, or `qa REPORT.json`. QA runs every check, which can take several minutes; allow for that.

**User decisions.** `unblock`, `accept`, `downgrade` and `token_limit` need the user's exact words. Use them only after the user has answered that specific question in this conversation. Never invent, paraphrase or reuse an answer. All of them appear in the final report.

**Checkpoints.** The tracker saves the code after every stage without touching the user's branch. If a fix makes things worse, run `checkpoints` and `restore N`, then try another approach. Tell the user when code is restored.

## Review branch and preview

When a feature finishes, the tracker commits the work to the local branch `loop-review` and shows it in `../<repository>-preview`, both while later features are being built. Nothing is pushed, and your branch and staging area are not touched.

- Tell the user the preview path when the tracker prints `PREVIEW`. In that folder they copy `.env`, run `npm install` once (again when packages change) and start the app on a different port from the loop's, ideally with a separate database. The tracker installs and starts nothing.
- `REVIEW BRANCH HELD` means a feature is half-built or blocked. The branch stays on the last clean state and catches up later.
- A `--storage` sign-in file holds session cookies: list it in `.gitignore`, or it will be committed to `loop-review`.
- Pass on any `SKIPPED`, `NOT UPDATED` or `NOT REFRESHED` line. Never edit files in the preview or commit to `loop-review`.
- `ACCEPTED` features keep their open bugs there, and `UNVERIFIED` ones have checks that could not run.

## Stages

1. **DESIGN (`figma-designer`):** Write `docs/features/ID.md` with this feature's screens and states, within the approved design system. No new approval is needed unless it changes the approved look or adds scope.
2. **BACKEND (`backend-developer`):** `tech-lead` confirms the API contract first. Then build data, validation, permissions and API.
3. **FRONTEND (`frontend-developer`):** Build the UI against that contract and design.
4. **TESTS (both developers):** Write unit, integration and, unless the user declined them, end-to-end test cases for every "Done when" and edge case. Enter the test file for each HTML item in `docs/coverage.json`. Run lint, types, build and tests. Then have the code reviewed by `code-reviewer`, as `feature-method.md` describes, fix what is found and write `docs/reviews/ID.md`.
5. **QA (`qa-engineer`):** Test independently using `qa.md`. Write the bug report and the JSON result. Record it with `qa`.
6. **FIX (the developer who owns each item):** Read the bug report, fix the root cause, add a regression test, and run all tests. Then record `done fix`, which sends it back to QA. If the bug report was wrong, use `done fix --no-code "why"`.

If a feature has no work in a stage, state why in `docs/tasks.md` and record the stage as done. Never skip QA on your own; only the developer can, as below.

## Manual validation

The developer may skip automated tests and QA, for one feature (`skip-tests ID "their words"`) or for features added later (`config testing manual "their words"`, before `init` or `add`). Use these only when the developer asks; never suggest it to get past a failing check.

The feature then goes DESIGN -> BACKEND -> FRONTEND -> VALIDATE. Tell the developer agents not to write tests. At VALIDATE, first have `code-reviewer` review the code and write `docs/reviews/ID.md`, as for TESTS; then say how to run it and what to try. Fix what the developer reports. When they confirm, run `validate "their words"`; lint, types and build must still pass. The result is `MANUAL`: finished, but never call it tested, QA passed or production ready.

## QA after a fix

Retest every reported bug, rerun the whole checklist for anything the fix could affect, and run the regression tests of finished features. Use the same bug ID if a bug is still there, so repeated failures are counted. Give new bugs new IDs.

## When a bug will not go away

- **Failed QA 3 times:** the tracker prints `RETHINK`. `tech-lead` finds the real cause and writes a different approach before the developer tries again.
- **Failed QA 5 times, or 10 QA rounds in total:** (failures are never reset, even if the bug was fixed in between) the feature becomes `BLOCKED`. The loop continues with features that do not depend on it, then asks the user at the end.
- **Needs something only the user has** (a key, a decision, an account): use `block ID "reason"` and continue the same way.

When asking the user, show what was tried, the likely cause and the options. Then use `unblock ID "their words"`, or `accept ID "their words"` only if the user clearly accepted the open issues.

## When a later feature breaks a finished one

Use `reopen ID "what broke"`. The current feature is paused, QA records the bug on the reopened feature, and the current feature continues afterwards.

## Results

- `DONE`: every check passed.
- `UNVERIFIED`: everything that could run passed, but some checks cannot run here. Later features continue, but this is not a full pass. Tell the user what to test elsewhere.
- `ACCEPTED`: the user chose to keep open issues.
- `MANUAL`: the developer validated it by hand; no automated tests or QA. The cross-feature QA after the last feature leaves these out.

Never delete, skip or weaken a test, change a check command to make it easier, or mark a check as passed to leave the loop.

## Progress messages

After each QA round:

```
Feature 2/6 Login | QA round 2: FAIL | 1 High, 2 Medium | back to FE, BE
```

After each feature: what works, QA rounds, bugs found and fixed, time and tokens, and the next feature. Update `docs/tasks.md` and `docs/usage.md`.

## Resuming

If the work was interrupted, run `next` and continue from the stage it prints. Check what is on disk first, because a stage may be partly finished.

## Small fixes to tests only

If nothing but the automatic checks failed and only tests or `docs/coverage.json` changed, use `recheck` instead of a new QA round. It is refused when app code changed.

## Do not overlap

Start QA only after the developer agent has reported that it is finished, and let QA build in its own copy of the project.
