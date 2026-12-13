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

Use the smallest skill set that fits the change. These local guides are written for Better Hours, not copied installation bundles.

- `.agents/skills/deslop-review/SKILL.md` after a code change to remove dead logic, duplicate state and unnecessary complexity.
- `.agents/skills/architecture-review/SKILL.md` before structural refactors or when code ownership is unclear.
- `.agents/skills/grill-me/SKILL.md` for an opt-in, one-question-at-a-time review of a non-trivial plan.
- `.agents/skills/interface-audit/SKILL.md` for screen, flow, hierarchy, copy and accessibility reviews.
- `.agents/skills/motion-review/SKILL.md` when adding or changing animation.
- `.agents/skills/break-ui/SKILL.md` to stress-test realistic edge cases.
- `.agents/skills/verify-betterhours/SKILL.md` for the launch, user-path and evidence checklist.
- The existing `.agents/skills/no-slop-design/`, `.agents/skills/ux-writing/` and `.agents/skills/design-slop/` guides remain useful for mechanical copy and visual review.

Read [DEVELOPER_WORKFLOW_RESEARCH.md](DEVELOPER_WORKFLOW_RESEARCH.md) for why each practice was selected and what was deliberately not installed. The no-slop scanner is a review aid, not an AI-authorship detector. Treat its findings as prompts to inspect, not automatic instructions. Product rules in [QUALITY.md](QUALITY.md) take priority.

## Implementation and accessibility

- The current app is Flask, server-rendered HTML, vanilla JavaScript and CSS.
- Do not add React-only packages or runtime dependencies just to imitate a design reference.
- Every visible button and link must perform its stated action.
- Keep focus indicators visible. Use semantic elements and accessible names.
- Check keyboard interaction and reduced motion.
- Check 360px and 390px mobile, 768px tablet and 1280px desktop.
- Check empty, loading, error, success, disabled and long-content states.
- Inspect the templates, CSS, routes and existing data behavior before replacing anything.
- Run the checks that match the change, and run the full CI set before shipping:

```sh
node --check static/app.js
node --check static/refresh.js
node --check static/landing.js
node --check static/motion.js
npx --yes oxlint@1.97.0 --config .oxlintrc.json static/app.js static/refresh.js static/landing.js static/motion.js
python -m unittest discover -s tests -v
python scripts/verify/smoke.py http://127.0.0.1:5000
```

The CI source scanner is non-blocking; review its findings in context.

## Privacy and focus monitor

- New accounts start with the focus monitor off.
- Require an explicit action before enabling it.
- Track only page blur/visibility and return events during an active focus session.
- Store aggregate counts and away-time seconds only.
- Never read or infer another app's name, browser tab title, URL, window title, screen contents or keystrokes.
- Never publish monitoring data to squads or count it toward squad scores.
- Keep controls to turn it off and clear totals.
