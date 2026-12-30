# Feature-based architecture and coding standards

## Structure (required)

Organize code by feature, not by file type. Create only the folders a feature needs.

**MERN**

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

## Coding standards

- **Both:** TypeScript strict (or the existing project's language), small single-purpose functions, clear names, no dead code or duplicated logic, no secrets in code, `.env.example` maintained, a README with run steps
- **FE:** semantic HTML, reusable components, tokens instead of hard-coded values, loading/empty/error states, no unnecessary client-side state
- **BE:** separate routes, business logic and data access; validate all input at the boundary; consistent error format and status codes; indexes for common queries; pagination on lists; structured logs without personal data
