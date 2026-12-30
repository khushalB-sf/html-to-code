# Feature-based architecture and coding standards

## Structure (required)

Organize code by feature, not by file type. Create only the folders a feature needs.

**React (Vite).** With a backend, `client/` and `server/` as below; without one, `src/` at the root.

```
client/src/
  app/                 routing, providers, global setup
  features/
    auth/
      components/  hooks/  api/  types/  tests/
      index.ts         public exports only
  shared/              design system atoms, utilities
server/src/
  features/
    auth/
      auth.routes.ts  auth.controller.ts  auth.service.ts
      auth.model.ts   auth.validation.ts  auth.test.ts
      index.ts
  shared/              middleware, database, config, errors
```

**Next.js**

```
src/
  app/                 thin routes that import from features
  features/
    auth/
      components/  hooks/  server/  schemas/  types/  tests/
      index.ts         client-safe public exports
      server.ts        server-only public exports
  shared/              design system atoms, database, utilities
```

## Rules

- A feature owns its UI, logic, data access, validation, types and tests.
- Other code imports a feature only through its public entry files, never its internal files.
- No circular dependencies between features. `shared/` never imports from `features/`.
- Move code to `shared/` only when two or more features use it. Design system atoms start there.
- Keep route and page files thin: they compose features and hold no business logic.
- Enforce import boundaries with a lint rule where possible.

## Responsive rules

Apply to the design and the built app, from 360 px up.

- Every page has `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- Write the phone layout first, then add `min-width` breakpoints (768, 1024) or the project's equivalents.
- Use `%`, `fr`, `flex-wrap`, `minmax()` and `max-width`; no fixed pixel widths on layout containers.
- Columns stack on phones. Flex and grid children that hold long content get `min-width: 0`.
- Sidebars and top navigation collapse into a menu that opens by touch and keyboard.
- Wide tables become cards, or scroll inside their own `overflow-x: auto` wrapper. The page never scrolls sideways.
- Images and video use `max-width: 100%`. Dialogs fit the screen and scroll inside.
- Touch targets are at least 24 px (aim for 44). Nothing works by hover alone.
- Never hide overflow to silence a layout problem, and never drop a function on small screens.

## Coding standards

- **Both:** TypeScript strict (or the existing project's language), small single-purpose functions, clear names, no dead code or duplicated logic, no secrets in code, `.env.example` maintained, a README with run steps
- **FE:** semantic HTML, reusable components, tokens instead of hard-coded values, loading/empty/error states, no unnecessary client-side state
- **BE:** separate routes, business logic and data access; validate all input at the boundary; consistent error format and status codes; indexes for common queries; pagination on lists; structured logs without personal data
