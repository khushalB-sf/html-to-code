# html-to-code: CLAUDE.md and folder structure

Write `CLAUDE.md` at the project root before any conversion. If one exists, keep its content and add only what is missing. Keep it short; agents read it on every task. If the project has an `AGENTS.md`, import it with `@AGENTS.md`.

## Sections

Stack, folder structure, naming, code rules, commands (only ones that exist). Say what is sample data.

## Folder structure

A new project uses this. An existing project keeps its own.

```
src/
  app/                    Next.js: routes and layouts only, with route groups such as (dashboard)/
                          React (Vite): routing, providers, global setup
  features/<feature>/     components/  hooks/  types.ts  constants.ts
  components/ui/          shared building blocks
  components/layout/      app shell, such as sidebar and navigation
  data/mocks/             all sample data, one file per domain, none inside pages
  lib/                    shared helpers
```

- `/design-system` shows the tokens and every shared component; see `design-system.md`.
- Pages compose features and shared components, with no business logic.
- A feature does not import another feature; compose them in the page.
- `components/` and `lib/` never import from `features/`. Code moves there when two or more features use it.
- State is scoped per feature. Create a folder only when it has a file to hold.

## Code rules to include

- **Both:** TypeScript strict, no `any`; validate external data at the boundary; function components with typed props, stable keys, under about 200 lines; no derived state; tokens instead of hard-coded values; phone first from 360 px (if the user declined mobile responsiveness, write instead: keep the original's breakpoints, add none); light and dark themes, or no added dark theme, as the user chose; semantic HTML, keyboard use and visible focus; loading, empty and error states for loaded data.
- **Next.js:** Server Components by default, `"use client"` on the smallest leaf; `next/link`, `next/image`, `next/font`, the Metadata API.
- **React (Vite):** lazy-load route pages; data access in a feature's `api/` folder, not inside components; an error boundary around routes.

If the `react-next-toolkit:react-best-practices` or `team-standards` skills are listed, take their rules too. React component files stay PascalCase.
