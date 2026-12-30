# HTML App Builder

An AI product team that takes an HTML template from design to deployment, and adds features later.

## Skills

| Skill | Use it for | Example |
|---|---|---|
| `build-app` | The whole process | "Build an app from this HTML file" |
| `html-to-code` | HTML to React or Next.js code, with its design system and components at `/design-system` | "Convert this HTML to code" |
| `design-figma` | Design only | "Create a Figma design from this HTML" |
| `run-loop` | Building, testing and fixing all approved features automatically, or resuming | "Continue the agentic loop" |
| `add-backend` | Giving a screens-only app a real server and database | "Add a database to this app" |
| `add-feature` | Extending an existing app | "Add a wishlist to this project" |
| `deploy-app` | Going live or rolling back | "Deploy my app to staging" |

## Start of a build

You can give one HTML file or a folder of HTML pages. You are asked for framework, scope, design (match exactly or improve), Figma, end-to-end tests and whether to pause after each module, together. Screens-only work uses quick mode: one module, one review and QA round.

## Team

Figma designer, tech lead, backend developer, frontend developer, QA engineer and DevOps engineer.

## The loop

Each feature goes through design, backend, frontend, test cases and QA. Bugs go back to the developers and then to QA again until every criterion is met. Then the next feature starts. A bug that fails QA 5 times is set aside for you while unrelated features continue.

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
