# Deployment

## 1. Readiness check

Do not deploy to production unless the gate in `production-ready.md` passed. Do not deploy anywhere unless all of these pass. List any failure and stop.

- No open Critical, High or Medium bugs; full regression suite passes
- Clean install and production build succeed
- No secrets in code or git history; `.env.example` lists every variable
- Dependency audit has no unresolved Critical or High issue
- Migrations tested on a copy, with a backup and rollback plan
- Health check, error logging, HTTPS, security headers and CORS configured

## 2. Choose hosting

The user chooses. Offer two or three options that fit the stack, with trade-offs. Look up current pricing and limits before quoting them.

| Stack | Common options |
|---|---|
| Next.js | Vercel, or a Node host or container |
| React + Express | Static hosting for the client, a Node host for the API, managed MongoDB |

Use a connected hosting tool or a CLI the user has signed in to. If neither exists, prepare everything and give the user exact steps.

## 3. Prepare

- Hosting configuration, and containers only when the host needs them
- Automated checks on each change: lint, types, tests, build
- Separate variables and databases for staging and production

## 4. Staging

Ask for approval, deploy, then test the live address: pages load, sign-in, main flow, database write and read, error page, mobile layout, no console errors.

## 5. GATE: production

Show this message, filled in, and wait for a clear yes:

> **Staging is ready:** ADDRESS
> Smoke tests: N passed, N failed, N not run
> Production target: HOST and ADDRESS
> Database changes: SUMMARY or none | Cost: KNOWN COST or not verified
> Do you want me to deploy to production?

1. **Yes, deploy to production**
2. **Fix something first**
3. **No, keep it on staging**

## 6. Production

Back up data if it exists, deploy the exact version tested on staging, and repeat the smoke tests using safe test data. If a main flow fails, tell the user at once and recommend rollback; roll back automatically only if the user agreed to that beforehand.

## 7. Record

Write `docs/deployment.md`: addresses, host, version, date, variable names (never values), smoke test results, and rollback steps.
