# Time and token tracking

## Stages

| Stage | build-app | add-feature |
|---|---|---|
| Designing | Phase 1 | Steps 1 and 2 |
| Development planning | Phase 2 | Steps 3 and 4 |
| Building (per feature) | Loop stages DESIGN to TESTS | Same |
| Testing and fixing (per feature) | Every QA and FIX round | Same, plus Step 6 |
| Deployment | Phase 4 | Step 7 |

## Time

Run `date -u +%FT%TZ` when a stage starts and ends, and save both in `docs/usage.md`. Also save the time whenever work stops to wait for the user and when it resumes. Report active time with waiting time removed. Never estimate time from memory.

## Tokens

Take a reading before the first stage, after design, after planning, and then **once per feature**, when the feature finishes. Also take one after every third QA round. The tracker prints `MEASURE` when a limit is set and a reading is due.

Use the `explain-usage` skill if it is listed; it returns the session's running totals. **The reading may arrive as a new message that asks for a chart. During the loop, record only its `tokens` totals, do not make the chart, then run `next` and carry on.**

A stage's or feature's usage is its reading minus the previous one, for input, cache write, cache read and output. Record the feature's total so far with `usage ID TOKENS`, or `usage ID unavailable`. In a new session, take a new baseline and add to the saved total.

- **Limit:** at plan approval, offer a token limit per feature. If the user sets one, use `config token_limit N "their words"`. When it is passed, the loop stops and asks. The limit is checked only when a reading is taken, so a feature can go somewhat over it. If readings are unavailable, tell the user the limit cannot work.
- Never guess tokens. If no reading is available, write `Not available` and the reason.
- If a reading covers more than one stage, show one combined figure and say so.
- Show cache reads separately: they are context re-read on each step and cost much less than new tokens.
- If it is unclear whether agents' tokens are included, say agent usage may be missing.

## Output

Show this after each stage, before any gate question, and append it to `docs/usage.md`. The figures only illustrate the format.

```
Stage complete: Designing
Active time: 6m 12s
Tokens: 48,300 new (input + cache write) | 9,100 output | 610,000 cache read
Total so far: 6m 12s | 667,400 tokens
```
