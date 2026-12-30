# Decisions the user must make before planning

Settle all four, every time, before a new app is planned or an existing app gets its first server. Scope is already asked at the start (`project-setup.md` section 0); for screens only, the other three are not asked. Never assume an answer from the wording of the request. The tracker refuses to approve a plan while one is missing.

Ask them together with the multiple-choice question tool if available (otherwise a numbered list), after one short message with your recommendations and reasons. Put the recommended option first and mark it. Look up versions, prices and limits before quoting them. Say what can really be tested in this workspace.

| # | Question | Options to offer | Record with |
|---|---|---|---|
| 1 | Full app, or screens only with sample data? | Full app; Screens only | `config scope full\|ui "WORDS"` |
| 2 | Which database? | Two or three from `database.md`, one recommended | `config database NAME "WORDS"` |
| 3 | Where will it be hosted? | Managed platform with a managed database; own server or Docker; a large cloud provider; not decided yet | `config hosting NAME "WORDS"` |
| 4 | How will people sign in? | Email and password; Google or Microsoft account; both; no sign-in | `config signin NAME "WORDS"` |

For screens only, ask only question 1, then record `none` for the other three.

**What each answer changes**
- **Hosting:** file storage (local disk is lost on many managed platforms), background jobs, connection limits, how migrations run. "Not decided yet" means: keep to standard Node.js and a container, put file storage and email behind an interface, and use no feature of one provider.
- **Sign-in:** with email and password, plan hashing, reset links, lockout and invitations. With Google or Microsoft, the user must create the app registration and enter its keys; use a maintained library, allow only invited accounts or approved domains, and say that it can only be tested with a stand-in until the keys exist.

**If an answer does not choose an option:** follow what the user says. If they ask for something else first, do it, then ask the open questions again. Never pick for them, and never record words that do not contain the choice.

For a project that already has these, read the answers from the code and `docs/`, tell the user what you found, and ask only what is unknown.
