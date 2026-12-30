# Limitations

What HTML App Builder cannot do, or cannot guarantee, and what to do about it.
Applies to version 0.14.0. Last updated: 30 December 2026.

## Not proven yet

| Limitation | What to do |
|---|---|
| It has completed one real project: a 14-feature Next.js admin interface with sample data. It has not yet built a backend or database. | Treat the first full-stack build as a trial. |
| That build took about 13.5 hours and more than 5 million agent tokens. | Approve two or three features first, and set a token limit. |
| A project without a server cannot pass the production gate. | Expect "not ready" for a user interface alone. |
| Deployment and token readings have not been tested. | Check these results yourself the first time. |

## Quality and testing

| Limitation | What to do |
|---|---|
| The tracker confirms that evidence exists and is recent, not that it is truthful. | Open some screenshots and reports, and try the main flows yourself. |
| It records your approvals as quoted text. It cannot prove that you wrote them. | Read the list of user decisions in the final summary. |
| The tracker's state is an ordinary file, so it could be edited. | If a result looks wrong, ask for the checks to be run again. |
| The QA agent uses the same kind of AI as the developers, so both can miss the same mistake. | Have a person test before launch. |
| Weak tests can still pass. The tracker counts tests; it does not judge how good they are. | Ask for a review of the tests on important features. |
| Security checks do not replace a professional review. | Have a person review security before using real customer data. |
| Automated accessibility tools find only some problems. | Test with a keyboard, a screen reader and, if possible, real users. |

## Manual validation

| Limitation | What to do |
|---|---|
| A `MANUAL` feature has no automated tests or QA, and the project cannot pass the production gate with it. | Add tests and QA before a production release. |

## Design phase

**Solved or reduced in 0.5.0**

| Earlier limitation | Now |
|---|---|
| Figma needed a connection and a paid plan | A generated plugin builds the design in the Figma desktop app, on any plan |
| Hidden screens and JavaScript controls could be missed | The template is used in a real browser, including pop-ups and forms |
| Accessibility and mobile layout were judged by eye | Measured at three widths; the design is refused until problems are fixed |
| Functions could be lost in the redesign | Every named control is compared with the original |
| UX improvements were only opinion | Before and after measurements, plus a ready-made test for real users |
| Business rules were guessed silently | Design questions are asked before you approve |

**Still true**

| Limitation | What to do |
|---|---|
| The Figma plugin was tested in a simulated Figma, not the real app. | Run it in an empty file and share the build report if something looks wrong. |
| You must run that plugin yourself, on a Mac or Windows computer. | Follow `HOW TO USE.txt`. |
| Your Figma plan's limits still apply: number of pages and light/dark modes. | The plugin adapts and tells you what it did. |
| Fonts missing from Figma are replaced. | Install brand fonts first. |
| Images, gradients and CSS decorations are simplified in Figma. | Use `enhanced.html` as the exact reference. |
| With a folder of HTML pages, each file counts as one page. Only links and screens are followed, not data passed between pages (query strings, browser storage). | Tell the agent what one page passes to another. |
| Hover menus, dragging, right-click menus and shortcuts are not found automatically. | Tell the agent about them. |
| Automated checks find only some accessibility problems. | Test with a keyboard and a screen reader. |
| Only real users can prove that the design is better. | Run the usability test with about five people. |
| Business rules are not in the HTML. | Answer the design questions. |
| It cannot open a file on your computer unless the computer is linked. | Attach the file. |

## HTML to code design system

| Limitation | What to do |
|---|---|
| It has been run end to end once, on one dashboard with Next.js. | Check `/design-system` after each conversion. |
| Token counts cover the whole session, including other work done in it. | Use a new session for each conversion. |
| Much of the library is derived when the HTML is small. | Read the labels, and correct the values you care about. |
| Logo, Navigation, Cards and Illustrations were not compared with the Figma template. | Send screenshots of those pages to tighten them. |

## Technology

| Limitation | What to do |
|---|---|
| New apps use React (Vite) or Next.js only. Existing projects keep their own stack. | Choose one of the two for a new app. |
| It is made for web apps, not native mobile apps. | Use another process for those. |
| Tests need the right tools. In the workspace checked on 22 December 2026, no MongoDB or PostgreSQL was installed, Docker was not running, and only Chromium was found. | Read the setup check at the start. Run anything marked "unverified" elsewhere. |

## Cost and time

| Limitation | What to do |
|---|---|
| Several agents and repeated testing use many tokens. | Start small and set a token limit. |
| A token limit is checked only when a reading is taken, so a feature can go over it. | Set the limit lower than your real maximum. |
| Token readings are not always available, and may leave out the agents' usage. | Treat the numbers as a guide. |
| Work can stop when a session ends. | Keep the whole project with its `docs/` folder, then resume. |

## Deployment

| Limitation | What to do |
|---|---|
| You must create hosting accounts, sign in and enter passwords and keys yourself. | Prepare these before asking to deploy. |
| Hosting costs depend on the provider and can change. | Check current prices before approving. |
| It does not watch the app or fix it after launch. | Set up monitoring, and use `add-feature` for later work. |

## When the loop stops

A feature is set aside when the same problem fails QA 5 times, or after 10 QA rounds. You then choose whether to try again or accept the open issues. Features with accepted issues or unverified checks do not pass the production gate.
