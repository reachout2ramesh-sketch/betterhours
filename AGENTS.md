# Better Hours: project instructions

This file is the working guide for future coding agents. The current design and copy source of truth is [QUALITY.md](QUALITY.md). Do not revive earlier visual directions that conflict with it.

## Product

Better Hours lets people:
- Log screen time manually.
- Set an optional daily limit.
- Start a personal focus timer or join a friend's room.
- Create or join private squads.

The main audience is everyday people, including students and friend groups. Keep the app understandable without a long explanation.

## Current design direction

- Palette: black, white and neutral greys.
- Typography: native system sans-serif. Do not download Google Fonts or reintroduce Manrope, DM Sans, Outfit or Instrument Serif.
- Signature detail: a restrained dot motif. Use it in a few deliberate places only. Avoid dot grids behind every panel, repeated status dots and fake browser chrome.
- Build hierarchy with alignment, space, type weight and contrast. Use cards only where they represent a separate action or piece of information.
- Keep the landing page short and show the product itself.
- Keep Focus room and Squads easy to find.
- Motion should clarify a state or help orientation. Avoid constant floating, pulsing, autoplay carousels and endless animation loops. Respect `prefers-reduced-motion`.
- Do not swap one generic design recipe for another. Do not add gradients, glows, glass effects or stock template sections without a product reason.

## Copy

- Read [QUALITY.md](QUALITY.md) before changing user-facing copy.
- Prefer short, specific labels: "Log time", "Add task", "Create squad", "Start focus".
- Use sentence case.
- Remove subtitles that repeat headings, and paragraphs that explain visible controls.
- Avoid generic motivational slogans, corporate buzzwords, fake urgency and filler.
- Do not add exclamation marks or emoji to ordinary interface copy.
- Do not use em dashes as the default sentence connector. Prefer a period or comma when it reads naturally.
- Never invent proof, testimonials, customer logos, user counts or performance claims.
- Error messages must say what failed and what the user can do next. Do not invent a cause.
- Keep empty states short and useful.

## Review skills in this repository

Before making interface changes, use the relevant project-local guidance:

- `.agents/skills/no-slop-design/SKILL.md` for copy and visual pattern review. Read the relevant references and run `scripts/quality/no-slop-audit.py`.
- `.agents/skills/ux-writing/SKILL.md` for buttons, fields, empty states, errors, confirmations and toast messages.
- `.agents/skills/design-slop/SKILL.md` for page hierarchy, mobile behavior, interaction states, accessibility and maintainability.

These are review aids, not AI-authorship detectors. Treat scanner findings as evidence to inspect, not as automatic instructions. Product rules in [QUALITY.md](QUALITY.md) take priority over general heuristics.

## Implementation and accessibility

- The current app is Flask, server-rendered HTML, vanilla JavaScript and CSS.
- Do not add React-only packages or runtime dependencies just to imitate a design reference.
- Every visible button and link must perform its stated action.
- Keep focus indicators visible. Use semantic elements and accessible names.
- Check keyboard interaction and reduced motion.
- Check 360px and 390px mobile, 768px tablet and 1280px desktop.
- Check empty, loading, error, success, disabled and long-content states.
- Inspect the templates, CSS, routes and existing data behavior before replacing anything.
- Run the JavaScript syntax checks and Python tests after changes. The source scanner runs in CI as a non-blocking review.

## Privacy and focus monitor

- New accounts start with the focus monitor off.
- Require an explicit action before enabling it.
- Track only page blur/visibility and return events during an active focus session.
- Store aggregate counts and away-time seconds only.
- Never read or infer another app's name, browser tab title, URL, window title, screen contents or keystrokes.
- Never publish monitoring data to squads or count it toward squad scores.
- Keep controls to turn it off and clear totals.
