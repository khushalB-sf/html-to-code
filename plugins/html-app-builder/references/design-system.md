# Design system and component library

The structure below follows the Figma "Design System Template" (Community). **Take the structure from here and every value from the user's HTML.** The template's colors, font and radii are examples; never copy them into a project.

Every section and component below is produced for every HTML, including ones the page does not use. Label each item's source:
- **from HTML:** measured in the page or written in its CSS
- **derived:** not in the page, built from its tokens (missing shades, states, sizes, components)

Derived values only fill gaps. In exact mode they must not change how the converted pages look in the light theme. This covers behaviour too: derived transitions and dialog movement go on the showcase, and on converted pages only in enhance mode.

## Get the values

```
npm i --prefix .design-tools playwright-core axe-core
node design-scan.cjs INPUT docs/design/original
```

Reuse an existing scan only if it is of this same input and the input has not changed since; otherwise run it again. In enhance mode, read the approved `docs/design/enhanced.html` and `components.html` too; their values override the original scan. From `scan.json` use `measured` (colors, type, spacing, radius, shadow), `tokens`, `fonts` and `icons/`. Read breakpoints, grid, hover, focus, active, disabled and transitions from the CSS itself; the scan does not record them. If the browser cannot run, read everything from the CSS and say so.

## Foundations

| Section | Contents | Filling gaps |
|---|---|---|
| Colors | Primary, Neutral and Secondary ramps 100 to 900 (one secondary ramp per extra accent), Black, White, and a transparency scale: 100, 80, 64, 56, 40, 24, 16, 8, 4% | Put each HTML color on its nearest step unchanged; mix the empty steps with white or black |
| Typography | Typeface and weights, rem base, then Heading 1, Heading 2, Heading 3, Subtitle 1, Subtitle 2, Body 1 semibold and regular, Body 2 semibold and regular, for desktop, tablet and phone | Scale from the sizes the page has |
| Layout grid | Columns, column width, gutter and container width for desktop, tablet and phone | Page's container and breakpoints; otherwise 12 columns, then 6 on phones |
| Sizes and spacing | One scale in multiples of 4 or 8 | Keep odd HTML values and list them as exceptions |
| Effects | Shadows, and round corners with their use (cards, inputs, buttons) | |
| Iconography | Extra small 12, Small 16, Medium 24, Large 48, Extra large 56 px, with the page's own icons as SVG | Do not invent icons beyond the close, check, chevron, info, warning, search and eye the components need |
| Avatars | Large 48, Extra large 64 px | Initials when the page has no images |
| Logo | The page's logo | Show "Not found in the HTML"; never make one up |
| Illustrations | The page's illustrations | Same as Logo |

## Components

States: **Default, Hover, Press, Focus, Disabled** unless listed otherwise. Transitions take the page's timing, otherwise 400 ms ease-in-out, and respect reduced motion.

| Component | Variants and states |
|---|---|
| Button | Primary, Secondary (for dark backgrounds too), Tertiary (text only). Primary and Secondary in Small, Medium, Large; Tertiary in one size |
| IconButton | Circle, Small; adds Loading; needs an accessible name |
| Checkbox | Small, Medium; checked and unchecked |
| Radio | Medium; selected and not |
| Toggle | Medium; on and off |
| Slider | Single value and range, keyboard operable |
| Tag | Default, Hover, Focus (with remove button), Disabled |
| Input | Plain, leading icon, trailing action (show password); placeholder, focus, typing, error, disabled; pill shape |
| Select | Medium, same states as Input |
| Navigation | The page's header, sidebar, tabs and breadcrumbs, with current and hover |
| Card | The page's card types |
| Table | Header, row, and full table with alternate row color; empty state |
| Modal | Title, close, body, Cancel and confirm; enters and leaves with a 50 px vertical move in 300 ms; traps focus, closes on Escape |
| Popup | Icon, title, subtitle, close |
| Banner | Neutral, Success, Error; icon, message, close |

The template file's own Logo, Navigation, Cards and Illustrations pages were not read when this file was written; those rows are generic.

Use native elements (`button`, `input`, `select`, `dialog`) before writing behavior by hand. Error and success need an icon or text, not color alone.

## Dark theme

Produce one, for the pages and the showcase, unless the brief says the user declined it; then add no dark values or toggle, and keep only a theme the input already has. Use the page's own dark values if it has them; otherwise derive them and say so.
- Override the color variables under `[data-theme="dark"]` and set `color-scheme: dark`. Mix ramps with the surface color, not white.
- Add a toggle in the app's navigation and on `/design-system`. Light is the default unless the page follows the system setting; save the choice, and apply it before first paint.
- Check contrast on every route in dark as well (4.5:1 text, 3:1 large text and controls).

## What to produce

1. **Tokens** in the project's own system (Tailwind theme, MUI theme or CSS variables). No hard-coded values in components.
2. **Components** in `components/ui/` (Navigation in `components/layout/`), typed, one per file, with variants as props. Reuse what exists. The converted pages import these; there is no second copy.
3. **Showcase** at `/design-system`: one `<section data-ds="NAME">` for every row of both tables, in that order, with NAME as written there (`Layout grid`, `IconButton`). It imports the real components and shows every variant and state side by side, each labelled "from HTML" or "derived". Keep hover, press and focus visible with a preview prop or class.
4. **`docs/design-system.md`:** the measured values, the component list, and what is derived.
