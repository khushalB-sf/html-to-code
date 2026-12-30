# UX review and enhancement

Improve the look, feel and experience of the template without losing what it is for.

## Keep

Brand identity (logo, main brand color, name), the content's meaning, and every existing function. Do not invent testimonials, statistics, prices, customers or claims. Mark placeholder content clearly.

## Review

Rate each area with evidence from the template, then list problems by impact (High, Medium, Low):

- **Purpose:** is the main action on each screen obvious within a few seconds?
- **Hierarchy:** size, weight, contrast and spacing guide the eye in the right order
- **Navigation and flow:** fewest reasonable steps, clear location, no dead ends
- **Forms:** labels, input types, inline validation, helpful errors, sensible defaults
- **Feedback:** hover, focus, loading, success, error and empty states
- **Consistency:** the same thing looks and behaves the same everywhere
- **Accessibility:** WCAG 2.2 AA contrast, focus, target size, keyboard order
- **Mobile:** thumb reach, stacking order, readable text, no sideways scrolling
- **Writing:** plain, specific labels ("Save changes", not "Submit")

## Enhance

- Fix High problems first, then visual polish.
- Choose one clear visual direction that suits the product and audience, and state it in one sentence.
- Use a small type scale, one spacing scale and a restrained palette with one main accent.
- Use motion only to explain a change, and respect reduced-motion settings.
- Avoid generic template looks: decorative gradients, excess shadows, identical card grids and icons without meaning.
- Avoid manipulative patterns such as hidden costs, false urgency or hard-to-find cancel options.

## Record

Write `docs/ux-review.md`:

| # | Problem | Evidence | Change | Expected benefit | Impact |
|---|---|---|---|---|---|

Call benefits expected, not proven, unless user research supports them.

## Use evidence

Start with what the scan measured: contrast, accessibility errors, overflow, small controls, number of different colors, sizes and spacings, and clicks needed for each main task. Give before and after numbers, for example "contrast 2.3 to 6.1" or "4 clicks to 2". Keep these apart from judgement, such as "looks calmer".

## Test with real people

Write `docs/design/usability-test.md`, ready for the user to run with `enhanced.html` and about five people like their real users:
- Five realistic tasks from the main flows, written without using the button names
- What counts as success for each, and what to watch for
- A short table to record: finished alone, time, mistakes, comments
- When to change the design: two or more people struggle at the same place

Until the user does this, call the improvements expected, not proven. If they share results, update the design and `changes.json`.

## Ask about the rules behind the screens

Write `docs/design/questions.md`: only rules that change the design, such as who sees each screen, what each status means, what cannot be undone, and required fields. For each, give your assumption and what it affects. Ask the most important ones, at most eight, at the design confirmation. Put unanswered ones in `docs/assumptions.md` later.
