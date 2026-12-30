# Feature method

Based on Anthropic's feature-dev plugin. Used for every feature, before and during the loop.

## Size first

| Size | Examples | Explore | Designs | Reviewers |
|---|---|---|---|---|
| Small | One screen or rule, no data change | Read it yourself | None | 1 |
| Medium | New screens or endpoints in known patterns | 1 `code-explorer` | 1 | 1 |
| Large or risky | New data, sign-in, permissions, private data, many files | 2 or 3 in parallel | 2 or 3 to compare | 3 in parallel |

## Before the plan is approved

1. **Discover.** State the problem, the users, the result wanted and the limits.
2. **Explore.** Give each `code-explorer` a different subject: similar features, the architecture and data flow, tests and extension points. Ask for 5 to 10 key files, then read those files yourself.
3. **Ask.** List everything unclear: edge cases, errors, permissions, existing data, compatibility, scope. Ask the user in one go and wait. If they say "whatever you think is best", give your recommendation and get a clear yes.
4. **Design.** Give each `code-architect` a different aim: smallest change, cleanest structure, or balanced. Compare them briefly, recommend one with the reason, and let the user choose. For features planned together, compare designs only for the shared foundation.

Save the result in `docs/features/ID.md`: what was found, questions with the user's answers, the design chosen and why, files to create or change, and the build order.

## In the loop

5. **Build** the chosen design. If it proves wrong, stop and say so; do not change it silently.
6. **Review** at the end of TESTS, before QA. Give each `code-reviewer` the changed files and one aim: simplicity and duplication; bugs and security; project conventions. They report only issues they are at least 80 percent sure of. The developer fixes all of them without asking the user, because the user approved an automatic loop; a finding that would change the agreed behavior goes to the user. Record findings and fixes in `docs/reviews/ID.md`; the tracker requires this file.
7. **QA** follows, then a short summary: what was built, key decisions, files changed, next steps.

Review reads the code; QA uses the app. Neither replaces the other. Reviewers have no write tools, so the main conversation saves their reports.
