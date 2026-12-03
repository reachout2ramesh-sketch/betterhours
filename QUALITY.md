# Better Hours quality direction

This file is the project-specific source of truth for design and interface copy. The skills in `.agents/skills/` are review aids. Follow this file when their generic defaults conflict with Better Hours.

## What this product does

Better Hours helps people make one useful daily commitment with a small group, follow through, and encourage each other. Shared focus rooms make it easier to work alongside friends; manual screen-time check-ins and personal progress are supporting tools, not the main event. The product should be understandable without reading a long explanation.

## Audience and character

- Audience: everyday people, including students and friends using the app together.
- Character: straightforward, calm, and a little playful where the product earns it.
- Do not write like a corporate SaaS company or a motivational coach.
- Do not claim that the interface knows more than it does. Screen-time entries are manual unless the product explicitly adds a supported integration.

## Copy rules

- Prefer short, specific labels: "Log time", "Add task", "Create squad", "Start focus".
- Use sentence case for labels and headings.
- Avoid generic slogans, fake urgency, long introductions, repeated subtitles, and paragraphs that explain a visible control.
- Avoid stock phrases such as "unlock your potential", "make every moment count", "seamless", "elevate", "your journey", "one step at a time", and "more than just".
- Use a period or comma instead of an em dash as the default sentence connector. Do not mechanically ban every punctuation mark; use the line that reads naturally.
- Do not add exclamation marks or emoji to make ordinary UI copy feel friendly.
- Empty states should say what is missing and, only when useful, how to add it.
- Error messages should say what failed and what the user can do next. Never invent an error cause.
- Button labels should name the action. Avoid "Learn more", "Submit", "Continue" where a more specific verb is available.
- A heading should not be followed by a paragraph that simply repeats it.
- Do not force features into groups of three. Show only features that exist.

## Visual direction

- Base palette: black, white, and neutral greys.
- Signature detail: the dot motif. Use it sparingly in one or two places that help identify the product. Do not put dot grids behind every section or use pulsing dots as decoration.
- Use the system sans-serif stack for a familiar, fast, platform-native feel. Keep typefaces to two at most when there is a clear reason.
- Prefer whitespace and alignment over extra cards, borders, shadows, glows, and gradients.
- Keep navigation and the primary action obvious. The return loop is a small daily squad plan, visible progress, and a simple cheer from a friend. Shared Focus rooms support this loop; the timer is not the product.
- Prefer cooperative weekly goals over public rankings. Never punish missed days with broken streaks or imply that screen-time totals determine a person's worth.
- Do not replace one template aesthetic with another. Avoid applying a serif/cream/terracotta look just because it is trending.
- Motion should help orientation or feedback. Use short, specific transitions. No constant floating, pulsing, or auto-scrolling.
- Respect `prefers-reduced-motion`.

## Product truth and trust

- No fake testimonials, customer logos, user counts, progress values, or screenshots.
- Keep guest mode, data storage, manual logging, and optional monitoring descriptions accurate.
- Never make the focus monitor sound like it can inspect other tabs, apps, window titles, or screen contents.
- Do not hide meaningful limits or make a local-only guest session sound like cloud sync.

## Interaction and accessibility

- Every visible button and link must perform its stated action.
- Keep focus indicators visible. Use semantic buttons for actions and links for navigation.
- Test keyboard navigation and accessible names.
- Check mobile at 360px and 390px, tablet at 768px, and desktop at 1280px.
- Check long task names, empty states, validation errors, loading, success, and disabled controls.
- A design audit is not complete until the real browser layout is checked. A source scan alone is not proof that the site works.

## How to use the included skills

1. Use `no-slop-design` for mechanical copy and visual checks. Review each warning in context.
2. Use `ux-writing` for buttons, fields, empty states, confirmations, errors, and toast messages.
3. Use `design-slop` for full-screen hierarchy, mobile behavior, interaction states, accessibility, and maintainability.
4. Apply the smallest change that improves the product. Do not add a library or component just to make the code look more sophisticated.

The scanners report style patterns, not authorship. A finding is a prompt for review, not proof that a person or model wrote a line.
