# Time and token tracking

## Stages

| Stage | build-app | add-feature |
|---|---|---|
| Designing | Phase 1 | Steps 1 and 2 |
| Development planning | Phase 2 | Steps 3 and 4 |
| Building (per feature) | Loop stages DESIGN to TESTS | Same |
| Testing and fixing (per feature) | Every QA and FIX round | Same, plus Step 6 |
| Deployment | Phase 4 | Step 7 |

`html-to-code` has two stages: Designing (enhance only) and Converting.

## Time

Run `date -u +%FT%TZ` when a stage starts and ends, and save both in `docs/usage.md`. Also save the time whenever work stops to wait for the user and when it resumes. Report active time with waiting time removed. Never estimate time from memory.

## Tokens

Actual counts come from Claude Code's session logs:

```
python3 "${CLAUDE_PLUGIN_ROOT}/scripts/usage.py" SESSION_ID [SESSION_ID ...]
```

It prints elapsed time, active time, and input, cache write, output and cache read tokens for the main conversation, agents and advisor. A build can run over several sessions: at the start of every stage, add `$CLAUDE_CODE_SESSION_ID` to a `Sessions:` line in `docs/usage.md` if it is not there, and pass them all.

Run it after design, after planning, when each feature finishes, and at the end; show its output in the final report as it is. A stage's or feature's usage is its reading minus the previous one. Record a feature's total with `usage ID TOKENS` (input + cache write + output), or `usage ID unavailable`. The counts cover the whole session, including anything else done in it; say so.

- **Limit:** at plan approval, offer a token limit per feature. If the user sets one, use `config token_limit N "their words"`. When it is passed, the loop stops and asks. The limit is checked only when a reading is taken, so a feature can go somewhat over it. If readings are unavailable, tell the user the limit cannot work.
- Never guess tokens. If the script prints `Not available`, report that. The log format is internal to Claude Code and can change.
- Show cache reads separately: they are context re-read on each step and cost much less than new tokens.
- The number an agent reports when it finishes is its context size, not what it used. Do not add those up.

## Output

Show this after each stage, before any gate question, and append it to `docs/usage.md`. The figures only illustrate the format.

```
Stage complete: Designing
Active time: 6m 12s
Tokens: 48,300 new (input + cache write) | 9,100 output | 610,000 cache read
Total so far: 6m 12s | 667,400 tokens
```
