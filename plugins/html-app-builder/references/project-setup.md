# Project setup: questions, framework, CLAUDE.md, standards, packages

## 0. Ask at the start, together

Before any work, ask these in one go and wait. Skip any the request already answers.

| Question | Options (default first) | Record |
|---|---|---|
| Framework (new app only) | React (Vite) or Next.js (App Router) | `CLAUDE.md` |
| Scope (new app only) | Full app; screens only with sample data | `config scope full\|ui "their words"` |
| Design | Match the HTML exactly; improve the UX | `mode` in `docs/design/changes.json` (`exact` or `improve`), and `CLAUDE.md` |
| Figma | No; yes | `CLAUDE.md` |
| End-to-end tests | Yes; no | `config e2e on\|off "their words"` |
| Pause after each module | No; yes, so you can try each page before the next | `config pause on\|off "their words"` |

For screens only, also run `config database none`, `config hosting none` and `config signin none` with the same words. Do not ask about them. For a full app they are asked during planning, as `decisions.md` describes.

The user still approves the design and the plan.

## 1. Framework

For the framework question:

| | React (Vite) | Next.js (App Router) |
|---|---|---|
| Fits | Dashboards and apps behind a login, no SEO need | Public pages that need SEO or server rendering |
| With a backend | A separate Express API | Route handlers and server actions |

Recommend one with a reason from the template, and let the user choose. A backend and database are still the decisions in `decisions.md`. An existing project keeps its framework: never ask.

## 2. CLAUDE.md (before any code)

Create `CLAUDE.md` at the project root right after the framework is chosen. Keep it short; agents read it on every task. If one exists, keep its content and add only what is missing. Sections:

- **Stack:** framework, language, styling, state, test tools
- **Folder structure:** the tree from `architecture.md` for this framework, with where each new kind of file goes
- **Naming:** files, components, hooks, functions, constants
- **Patterns:** data access, error handling, logging, validation, state, how features are exported
- **Packages:** what draws which UI element (section 4)
- **Commands:** dev, lint, types, test, build

Every agent follows it. A change of pattern or package is made in `CLAUDE.md` first, then in the code. Code that disagrees with it is a review finding.

## 3. Coding standards

Use, in this order of precedence:

1. The project's existing `CLAUDE.md` and conventions
2. The structure and rules in `architecture.md`
3. A `team-standards` skill, if one is listed: its error handling, logging, type safety and naming rules. Its folder layout does not replace feature folders, and React components keep PascalCase file names.

Write the result into `CLAUDE.md` and enforce what a tool can check: ESLint and Prettier, with `prettier --check` inside the `lint` script so the tracker runs it, and a pre-commit hook (Husky with lint-staged) once the project is a git repository.

## 4. Packages for UI elements

Use a maintained package for a complex element; write simple ones (button, card, badge, input) in the project.

| Element | Usual choice |
|---|---|
| Charts, graphs, sparklines, gauges, bars that show data | Recharts |
| Date and range pickers | react-day-picker |
| Tables with sorting, filtering or paging | TanStack Table |
| Carousels | Embla |
| Maps | React Leaflet |
| Dialogs, menus, tabs, tooltips | Radix UI |

- List each complex element the template shows and the package for it in the plan. The user approves the list with the plan, then `CLAUDE.md` is updated. Check the current version and that it supports the chosen React version.
- If no package can draw something (Recharts has no heatmap), say so in the plan with the proposed alternative.
- No package for an element the template does not have.

## 5. Styling

CSS with design tokens. Use Tailwind or MUI only if the request names it or the project already does.

## 6. End-to-end tests

Asked once, in the questions at the start. Off skips only those tests: unit tests, code review, QA and the layout check still run, and the final report says they were skipped by the user's choice.
