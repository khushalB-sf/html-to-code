---
name: deploy-app
description: This skill should be used when the user asks to "deploy my app", "put this live", "set up staging", "release to production", or "roll back the deployment" for an existing project. It checks readiness, deploys to staging, and asks before production.
---

# Deploy an app

Shared references are in `${CLAUDE_PLUGIN_ROOT}/references/`; if that path does not resolve, use `../../references/` relative to this file. Read `team.md`, `deployment.md` and `usage-tracking.md`.

1. **Check the input.** Require the project; if missing, ask and stop. Read `docs/deployment.md` and the latest QA reports if they exist.
2. **Readiness.** If there is no recent QA result, run `qa-engineer` first. Stop on any blocking failure and report it.
3. **Hosting.** Ask the user to choose, unless the project already has a host.
4. **Staging.** Get approval, hand off to `devops-engineer`, then verify the live address.
5. **Production.** Run the production gate in `deployment.md`. Deploy only after a clear yes.
6. **Report.** Give the address, smoke test results, rollback steps, time and tokens. If nothing was deployed, say `NOT DEPLOYED` and list the steps left for the user.

**Rollback request:** show the current and target versions and any data impact, ask for confirmation, roll back, then repeat the smoke tests.
