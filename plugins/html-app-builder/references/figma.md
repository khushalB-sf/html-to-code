# Design files: from HTML to Figma

The improved design is built once, as HTML, measured in a real browser, and turned into Figma from those measurements. The commands are in `${CLAUDE_PLUGIN_ROOT}/scripts/` (or `../scripts/` relative to this file). Run them from the project folder; a large template can take many minutes, so run long scans in the background.

## 1. Scan the original

```
npm i --prefix .design-tools playwright-core axe-core
node design-scan.cjs TEMPLATE.html docs/design/original
python3 inventory.py TEMPLATE.html
python3 inventory.py --merge docs/design/original/scan.json
```

**Several HTML files:** put them, with their CSS, scripts and images, in one folder and give the folder in place of `TEMPLATE.html` to both commands. Each file is one page. `enhanced.html` still holds every page, one `data-screen` each. If two files are not pages of the same app (an old copy, an email template), leave them out of the folder.

The scan clicks through the page, opens screens, tabs and pop-ups, tries forms empty and filled in, and records exact colors, type, spacing, icons, controls and problems at 1440, 768 and 360 px.

Then deal with what it could not do:
- **STOPPED at the limit:** run again with a higher `--max-states`.
- **`never_seen_in_browser`, `not_clickable`, `page_wide_click_handlers`:** read the code and use the page by hand. Add missing controls to the inventory with IDs starting `X-H`.
- **`network`:** fonts or files that did not load make the measurements wrong. Ask the user for them, or name the replacement used.
- **Hover menus, dragging, right-click, keyboard shortcuts and timed changes** are not triggered. Look for them in the code.

Look at the screenshots in `shots/`. Do not rely on the numbers alone.

## 2. Build the design

The user chose one of two modes. Put it in `changes.json` as `"mode": "exact"` or `"mode": "improve"`.

- **Match exactly (default):** keep the original's look, layout, wording and controls. Fix only what cannot be seen (semantics, labels, keyboard use) and what is needed to fit smaller screens. Write UX ideas as suggestions in `docs/ux-review.md` and do not apply them. The check keeps low contrast and small controls that the original already has, and lists them to suggest a fix. The layout check in QA still needs controls of at least 24 px at 768 px and below, so enlarge the touch area at those widths only and leave the desktop look alone. In the rules below, "improved design" means this faithful copy.
- **Improve:** follow `ux-enhancement.md`.

Create in `docs/design/`:

**`enhanced.html`:** one file with every screen and state, using the original's real content and working navigation.
- All colors, spacing and radii are CSS variables on `:root`, such as `--color-text-muted`, `--space-4`, `--radius-md`. Dark values go under `[data-theme="dark"]`.
- It is responsive, following the responsive rules in `architecture.md`, even if the template is desktop-only. Record that as an improvement.
- Mark each reusable element: `data-component="Button" data-props="Type=Primary, State=Default"`. Mark each screen with `data-screen="Orders"`.

**`components.html`:** the library. Every component with every variant and state, marked the same way. Use classes to show hover and focus. Buttons, fields and other controls need Default, Hover, Focus and Disabled at least. Give a component the same inner structure in both files so Figma can link them.

**`changes.json`:**
```json
{
  "improvements": [{"problem": "...", "change": "...", "benefit": "..."}],
  "controls": {"Submit": {"now": "Save order", "why": "says what happens"}},
  "states_note": "only if there are fewer screens than before, and why"
}
```
A removed control is `{"removed": true, "why": "..."}` and must be shown to the user.

## 3. Check it

```
node design-scan.cjs docs/design/enhanced.html docs/design/enhanced
node design-scan.cjs docs/design/enhanced.html docs/design/enhanced-dark --theme dark
node design-scan.cjs docs/design/components.html docs/design/components --no-explore
node design-check.cjs docs/design
```

The check refuses low contrast, accessibility errors, sideways scrolling, tiny controls, colors that are not tokens, missing component states and lost functions. Fix and repeat until it prints `PASS`. Never edit `check.json` or scan results. Go through every "Look at by hand" item, and view the screenshots at all three widths.

## 4. Create the Figma file (only if the user asked for Figma)

If they did not, skip this section and `docs/figma.md`, and say Figma can be added later with `design-figma`. When they did, choose the first route that works:

**A. Figma connection that can write** (tools such as `use_figma`). Load its Figma writing skill first if there is one. Create a new file, and build variables, styles, icons, components and screens from `docs/design/*/layers.json`. Check with screenshots.

**B. The generated Figma plugin** (no connection or paid plan needed):
```
node figma-build.cjs docs/design "Project name"
```
Give the user the `docs/design/figma-plugin` folder as a zip, with the steps in `HOW TO USE.txt`. They need the Figma desktop app on Mac or Windows. It creates variables, text and shadow styles, icons, components with variants, enhanced and original screens, a change log and a build report.

**With B, the Figma file does not exist until the user runs the plugin.** Say "ready to build in Figma", never "created in Figma". Ask them for the build report or a screenshot, and fix any problem it shows.

When Figma was asked for, produce route B's folder even when A works, as a backup.

## Figma differences to tell the user about

- A font missing from Figma is replaced, and the build report names it. If a brand font matters, the user installs it before running the plugin.
- On plans with one variable mode, dark colors go into a separate collection. On plans with three pages, later pages are placed side by side.
- Images become grey boxes, gradients become one color, and CSS decorations are left out. The scan's `layer_notes` counts them.

Write `docs/figma.md` with the route used, status, file link if there is one, token and component names, and anything incomplete.
