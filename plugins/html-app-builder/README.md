# HTML App Builder

An AI product team that takes an HTML template from design to deployment, and adds features later.

## Commands

Type a command as `/html-app-builder:NAME`, or just ask in your own words.

| Command | Use it for | Example |
|---|---|---|
| `build-app` | The whole process | "Build an app from this HTML file" |
| `html-to-code` | HTML to React or Next.js code, with its design system at `/design-system` | "Convert this HTML to code" |
| `design-figma` | Design only | "Create a Figma design from this HTML" |
| `add-feature` | Extending an existing app | "Add a wishlist to this project" |
| `add-backend` | Giving a screens-only app a real server and database | "Add a database to this app" |
| `run-loop` | Building, testing and fixing all approved features, or resuming | "Continue the agentic loop" |
| `deploy-app` | Going live or rolling back | "Deploy my app to staging" |

## Agents

The main conversation is the project manager: it talks to you, asks for approvals, tracks time and tokens, and hands work to these agents. Agents cannot approve anything for you.

| Agent | Purpose | Delivers | Used by |
|---|---|---|---|
| `figma-designer` | Reviews the UX, designs the screens and design system, and builds Figma if asked | `docs/design/`, `docs/design-system.md`, `docs/ux-review.md`, `docs/figma.md` | `build-app`, `design-figma`, `html-to-code` (enhance), `add-feature`, `run-loop` |
| `html-to-react-converter` | Converts HTML, or an approved design, into React or Next.js with its component library. No backend or redesign | App code, `/design-system`, `docs/design-system.md` | `html-to-code` |
| `tech-lead` | Requirements, architecture, tasks, API contract and code review | `docs/requirements.md`, `docs/tasks.md` | `build-app`, `add-feature`, `add-backend`, `run-loop` |
| `backend-developer` | Data models, validation, APIs, permissions and backend tests | Working backend tasks | The build loop |
| `frontend-developer` | UI, states, API integration and frontend tests | Working frontend tasks | The build loop |
| `code-explorer` | Traces how existing code works, before planning | Findings and key files | `add-feature`, `add-backend` |
| `code-architect` | Proposes designs for a feature or a shared foundation | A blueprint for each option | `add-feature`, `add-backend` |
| `code-reviewer` | Reads the changed code before QA | Issues it is at least 80% sure of | The build loop |
| `qa-engineer` | Tests independently: function, accessibility, layout, security and speed | `docs/qa/` reports and screenshots | The build loop, `add-backend`, `deploy-app` |
| `devops-engineer` | Configuration, release, smoke tests and rollback | Deployment files, `docs/deployment.md` | `build-app`, `add-feature`, `deploy-app` |

## Flows

Diamonds are points where the plugin stops and waits for you.

### `build-app`

```mermaid
flowchart TD
    A[HTML input] --> B[Questions: framework, scope, design, Figma, tests, pauses] --> C[Setup check]
    C --> D[Phase 1: design - figma-designer] --> E{Gate 1: approve design}
    E --> F[Phase 2: requirements, stack, tasks - tech-lead] --> G{Gate 2: approve plan}
    G --> H[Phase 3: build loop] --> I[Production gate]
    I --> J{Deploy?}
    J -- yes --> K[Phase 4: staging, then production - devops-engineer] --> L[Final report]
    J -- no --> L
```

### `html-to-code`

```mermaid
flowchart TD
    A[HTML input] --> B{Framework, design, destination, responsive?, dark theme?, QA?} --> C[Check the project, write CLAUDE.md]
    C --> D{Exact or enhance?}
    D -- enhance --> E[figma-designer: new design] --> F{Approve design}
    F -- changes --> E
    D -- exact --> G
    F -- approved --> G[html-to-react-converter: pages, components, /design-system]
    G --> H[Verify: lint, types, build, browser] --> P[Dev server: view the site] --> Q{QA wanted?}
    Q -- yes --> R[Test, report, fix, retest: up to 3 rounds] --> I
    Q -- no --> I[Report time and tokens in docs/usage.md]
```

Mobile responsiveness, a dark theme and QA are each asked for and only done on a yes. QA writes `docs/qa/report.html` with severities and screenshots. Exact keeps the light look as it is. Every design system section is built, and each item is labelled **from HTML** or **derived**.

### `design-figma`

```mermaid
flowchart TD
    A[HTML input] --> B[Choose the Figma route: connection or generated plugin] --> C[figma-designer] --> D[Design check and screenshots]
    D --> E{Your decision}
    E -- request changes --> C
    E -- approve --> F[Done]
    E -- approve and build --> G[build-app from Phase 2]
```

### `add-feature`

```mermaid
flowchart TD
    A[Project and feature description] --> B[Understand the code, take a baseline, ask questions - code-explorer]
    B --> C[Design - figma-designer] --> D[Plan and impact - tech-lead, code-architect] --> E{Gate: approve plan}
    E --> F[Build loop] --> G[Regression tests and delivery]
    G --> H{Deploy?}
    H -- yes --> I[devops-engineer]
```

### `add-backend`

```mermaid
flowchart TD
    A[Screens-only project] --> B[Baseline and data used by the screens - code-explorer]
    B --> C{Database, hosting, sign-in decisions} --> D[Find what is unsafe without a server]
    D --> E[Plan - tech-lead, code-architect] --> F{Gate: approve plan}
    F --> G[Build loop] --> H[Security and accessibility review - qa-engineer] --> I[Production gate and handover]
```

### `run-loop` (the build loop)

Each approved feature goes through these steps, one feature at a time, without asking between them.

```mermaid
flowchart LR
    A[Design] --> B[Backend] --> C[Frontend] --> D[Tests and code review] --> E[QA]
    E -- pass --> F[Next feature]
    E -- fail --> G[Fix] --> E
```

A bug that fails QA 3 times gets a new approach; 5 times, or 10 QA rounds, and the feature is set aside for you while unrelated features continue. Screens-only work uses quick mode: one module, one review and QA round. After the last feature come cross-feature QA and the production gate.

### `deploy-app`

```mermaid
flowchart TD
    A[Project] --> B[Readiness: recent QA result] --> C{Choose host} --> D{Approve staging}
    D --> E[devops-engineer deploys and verifies] --> F[Production gate] --> G{Approve production}
    G --> H[Deploy, smoke tests, rollback steps]
```

For a rollback it shows the current and target versions and any data impact, asks you, rolls back and tests again.

## Start of a build

You can give one HTML file or a folder of HTML pages. You are asked for framework, scope, design (match exactly or improve), Figma, end-to-end tests and whether to pause after each module, together. Screens-only work uses quick mode.

## Manual validation and pushing

Say "skip the automated tests" to check a feature yourself; it is marked `MANUAL`, not tested. Say "push it" to get a feature branch and a pull request that follow the project's conventions.

## Quality checks

A new app starts by asking React (Vite) or Next.js, then writes a `CLAUDE.md` that all agents follow. You are asked whether you want end-to-end tests, and the final report shows elapsed time, active time and actual tokens from the session logs.

The loop runs the build and tests itself. It refuses missing evidence, forgotten bugs, lowered severities and incomplete coverage of the HTML. An app is called production ready only after it passes a separate final gate.

These checks catch careless and false reports. They cannot prove that evidence is truthful, so try the main flows yourself and have security reviewed before using real customer data.

## You approve

The design, the scope (full app or screens only), the database, hosting, sign-in method, the tech stack, the feature list with its guessed rules and permissions, staging and production.

## Setup

- **Figma:** only if you ask for it. No connection is needed. You get a small plugin to run in the Figma desktop app (Mac or Windows, any plan). If a Figma connection that can write is available, it is used instead.
- **Design checks:** need Node.js and a Chromium browser.
- **Hosting:** sign in to your own hosting account. Enter secrets in the host's settings, never in chat.

## For later features

Keep the whole project, including `docs/`. It holds the design system, Figma link, tasks, reports and deployment notes.

## Shared rules

`references/` holds the design, architecture, testing, tracking and deployment rules used by every skill and agent.

## Limitations

Read `LIMITATIONS.md` before the first build. It lists what the plugin cannot do or guarantee, and what to do about it.

## Credits

Exploring, comparing designs and reviewing code follow Anthropic's feature-dev plugin (Apache-2.0). See `licenses/NOTICE.md`.
