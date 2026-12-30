# The team and how to coordinate it

The main conversation is the project manager. It talks to the user, runs every approval gate, tracks time and tokens, and hands work to these agents:

| Agent | Owns | Delivers |
|---|---|---|
| `figma-designer` | UX audit, improved UI, Figma file | Figma file, `docs/design-system.md`, `docs/ux-review.md`, `docs/figma.md`, `docs/design/` |
| `tech-lead` | Requirements, architecture, tasks, code review | `docs/requirements.md`, `docs/tasks.md` |
| `backend-developer` | Data, API, server logic, BE tests | Working BE tasks |
| `frontend-developer` | UI, state, API integration, FE tests | Working FE tasks |
| `code-explorer` | How existing code works, before planning | Findings and key files |
| `code-architect` | Design options for a feature | A blueprint for each option |
| `code-reviewer` | Reading the changed code before QA | Issues it is at least 80 percent sure of |
| `qa-engineer` | Independent testing | `docs/qa/` reports and screenshots |
| `devops-engineer` | Build, configuration, release, rollback | Deployment files, `docs/deployment.md` |

## Handing off work

1. Give each agent a complete brief, since it does not see the conversation: goal, project path, exact files to read, the user's decisions, task IDs, limits, expected output, and the resolved path of this `references/` folder.
2. Run agents one after another when one needs another's output. FE and BE may run in parallel only when the API contract is already written and they edit different files.
3. Check the result on disk before accepting it. An agent saying it is finished is not proof.
4. Agents cannot approve anything for the user. If an agent returns a question, the main conversation asks it.
5. QA does not fix application code. It reports bugs; the developer who owns the code fixes them; QA retests. This repeats automatically until the loop tracker marks the feature `DONE`.

## If an agent cannot do the work

If agents are unavailable, or an agent lacks a needed tool (for example the Figma connection), do that role's work in the main conversation by following its file in `../agents/`. Do not skip the role.
