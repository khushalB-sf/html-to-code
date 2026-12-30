# Production ready

An app is production ready only when `loop.py production REPORT.json` prints `PASS`. Until then, describe it as "built, not yet production ready" and list what is missing.

`qa-engineer` and `devops-engineer` write `docs/qa/production.json`: each item below with `result` (`pass`, `fail`, `cannot_run` or `na`), and `evidence` files or a `reason`.

| Item | What must be shown |
|---|---|
| `access_control` | Every endpoint tested for each role in `docs/permissions.md`, including another user's record |
| `sessions` | Safe cookies, expiry, sign-out, hashed passwords |
| `rate_limits` | Sign-in and costly endpoints limited |
| `input_validation` | Bad, missing, huge and hostile input rejected by the server |
| `migrations` | Run on an empty and a filled database, with a way back |
| `backup_restore` | A backup actually restored |
| `error_logging` | Errors recorded without passwords or personal data |
| `health_check` | Reports a failed database connection |
| `audit_history` | Who changed what and when, for important admin actions |
| `performance_targets` | Targets written down and measured with realistic data amounts |
| `dependency_audit` | No unresolved Critical or High issues |
| `secrets` | None in code or history; `.env.example` complete |
| `security_headers` | HTTPS, headers and CORS set |
| `setup_instructions` | A clean copy started by following the README exactly |

For a screens-only app (`scope ui`) the tracker skips the items that need a server: `access_control`, `sessions`, `rate_limits`, `input_validation`, `migrations`, `backup_restore`, `health_check`, `audit_history` and `security_headers`. A pass then reads "screens only, not a production backend". Say the same to the user.

`na` is allowed only for `sessions`, `migrations`, `backup_restore` and `audit_history`, with a reason.

Some things need people: a security review before real customer data is used, and a person trying the main flows. Say so in the final report.
