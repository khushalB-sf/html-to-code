---
name: add-backend
description: This skill should be used when an existing app has only screens or sample data and the user asks to "add a database", "add a backend", "connect this to PostgreSQL or MongoDB", "make the data real", or "why is there no database". It asks for the database, hosting and sign-in method, then builds and tests the server feature by feature. For a new app use build-app; for one new feature use add-feature.
---

# Add a server and database to an existing app

Keep the screens and their behavior. Replace sample data with a real, secure server and database.

Shared references are in `${CLAUDE_PLUGIN_ROOT}/references/`; if that path does not resolve, use `../../references/` relative to this file. Read `feature-method.md`, `decisions.md`, `database.md`, `team.md`, `architecture.md`, `build-loop.md`, `qa.md`, `production-ready.md` and `usage-tracking.md`.

1. **Understand the project.** If it is missing, ask for it and stop. Run `preflight.py`, the existing checks (baseline) and list every data interface the screens use, with its sample data and rules. A backend is always "large": use two or three `code-explorer` agents.
2. **Ask the four decisions** in `decisions.md`. Stop until they are answered. The scope is now full: record it with `config scope full "their words"`, which replaces an earlier screens-only answer.
3. **Find the flaws.** List what is unsafe or false without a server: access checks in the browser, passwords or private data in browser files, limits that can be avoided, actions that are not recorded, and texts that promise something that does not happen. Each one becomes a task or a question.
4. **Plan** (agent: `tech-lead`). Compare designs for the shared foundation with `code-architect` and let the user choose. Write `docs/database.md`, the API contract, and backend features in this order:
   1. Database, migrations, accounts, sessions, permissions, audit writing, error log, health check
   2. One feature for each group of screens, sensitive data last unless others depend on it
   3. Removal of sample data and demonstration passwords from the production build
   Keep the interfaces the screens already use where they are sound. Update `docs/assumptions.md` and `docs/permissions.md`.
5. **GATE.** Show the four decisions, the tables, the features, the flaws found, guessed rules and what the user must supply (accounts, keys, an email service). Ask whether to start building. If the user already told you to start after choosing, that is the approval; still show the plan.
6. **Build** with the loop, marking features `#api` or `#ui,api`. Existing browser tests must pass against the real server and database, not only against sample data.
7. **Security and accessibility review** of the whole app by `qa-engineer`, following section 5 of `database.md`. Every finding goes through the loop.
8. **Finish** with the production gate. Deliver the project, setup steps, environment variables, how to create the first account, backup and restore steps, and what is still open.
