---
name: run-loop
description: This skill should be used when the user asks to "run the agentic loop", "continue the loop", "resume building", "build all features automatically", "show loop status", or "test and fix until it passes" for a project that already has an approved plan. For a new app use build-app; for a new feature use add-feature.
---

# Run the agentic loop

Build, test and fix every approved feature, one after another, without stopping in between.

Shared references are in `${CLAUDE_PLUGIN_ROOT}/references/`; if that path does not resolve, use `../../references/` relative to this file. Read `build-loop.md`, `team.md`, `architecture.md`, `qa.md` and `usage-tracking.md`.

1. **Check the project.** If it is missing, ask for it and stop.
2. **Find the starting point:**
   - `docs/loop-state.json` exists: resume with `next`.
   - Only an approved `docs/tasks.md` exists: complete the setup in `build-loop.md`, then start with `init`. If finished features exist, include only unfinished ones and leave out dependencies on finished features.
   - No plan exists: use `build-app` or `add-feature` first.
   - Not clear that the user approved the plan: show the feature list and ask once.
3. **Status request only:** run `status`, explain it in plain words, and stop.
4. **Run the loop** as `build-loop.md` describes until the tracker prints `ASK USER` or `ALL FEATURES FINISHED`.
5. **Finish:** `qa-engineer` tests the flows that cross features (not in quick mode). If one is broken, use `reopen` and continue the loop. Then run the production gate in `production-ready.md`.
6. **Report:** the output of `summary` in plain words: a table of features with QA rounds, bugs found, bugs fixed and result; blocked or accepted features with reasons; checks not run; time and tokens. Offer to push and open a pull request, as `shipping.md` describes. Offer `deploy-app` only if the production gate passed.
