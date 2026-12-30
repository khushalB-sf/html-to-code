# Choosing and building the database

## 1. Recommend and ask. Never skip this.

Ask it as part of the four decisions in `decisions.md`.

For a full app, recommend one database with a reason taken from this project, name one alternative, and let the user choose. Look up current versions, prices and limits before quoting them.

| Choose | When |
|---|---|
| **PostgreSQL** (default) | Linked records, accounts and roles, reports and totals, audit history, rules that must never be broken |
| **MySQL / MariaDB** | Same kind of data, when the user's host or team already uses it |
| **MongoDB** | Documents with varied shapes, few links between them; a common choice with Express |
| **SQLite** | One small server or a local tool, few people writing at once |

Say which of them can really be tested in this workspace. If the user has not chosen, ask again; never choose for them.

## 2. Design

Write `docs/database.md`: every table with fields, types, required fields, unique rules, links and what happens on delete, indexes with the query each serves, personal or sensitive fields, how long data is kept, and a diagram.

- Put rules in the database as well as in code: not null, unique, foreign keys, check constraints. Compare emails without regard to case.
- Store money as whole cents or exact decimals, times in UTC, and dates without a time as dates.
- Archive people and records that others refer to; delete only what nothing refers to.
- Use a version number or updated time to detect two people editing the same record.
- Record important actions in an append-only audit table, in the same transaction as the action. The app's database user must not be able to change or delete audit rows.

## 3. Build

- One typed database library with migrations in version control. Never change a table by hand. Every migration runs on an empty and a filled database, and has a way back.
- Queries always use parameters; never join text from users into a query.
- Layers: route, then validation, then permission check, then business rules, then data access. Only data access talks to the database.
- Anything that changes several rows runs in one transaction. Rules such as "the last active admin stays" must hold when two requests arrive together: lock the rows or use a constraint.
- Lists are paged, filtered and sorted by the database, not in the browser. Avoid one query per row.
- Limit the connection pool; set timeouts; close cleanly.
- Two database users: one for migrations, one with only the rights the app needs. Secrets only in environment variables.
- Seed data is clearly fake, only for development, and refuses to run in production.

## 4. Test against the real database

Use the same database product and major version as production, started for the tests (an npm package with real binaries, or Docker). An in-memory substitute is not enough. Each test run starts clean. Cover every rule in the database, two requests at the same moment, rollback when a step fails, wrong role and another user's record, hostile input, and the slowest queries with realistic amounts of data (check the query plan).

## 5. Security review

QA checks, for every endpoint: signed out, wrong role, another user's record, extra and wrong-type fields, too large input, repeated requests, and what the response reveals. Passwords use a slow hash made for passwords. Sessions are random, stored hashed, in HttpOnly, Secure, SameSite cookies, and end on sign-out. Sign-in is rate limited on the server. Logs hold no passwords, tokens or private messages. A backup has actually been restored.
