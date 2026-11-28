# Better Hours — AI design and engineering guide

This file is the project's local design brief for future AI coding agents. Treat it as a quality bar, not a request to install every library listed below.

## Product principles

- The product is about making room for life, not shaming people about screen time.
- Personal goals belong to the user. No guilt-based streaks, public humiliation or punitive language.
- Squad features are encouragement, not surveillance. Do not expose another person's private logs or focus-page monitor data.
- Be honest about measurement boundaries: manual logs are manual; browser page-presence is not device-wide tracking.
- Keep the interface calm, quick, responsive and understandable on mobile.

## Visual direction

- Use a deliberate art direction before coding: define the page's one main message, one visual anchor, typography roles, spacing rhythm, surfaces and interaction states.
- The current workspace is monochrome: near-black, white and neutral greys only. Use a restrained black/white dot texture as the signature motif. Do not reintroduce green, lime, purple, peach or other colour accents.
- Use the existing font roles: Manrope / DM Sans for interface and Instrument Serif sparingly for editorial emphasis. Avoid adding fonts without a clear typographic role.
- Prefer strong hierarchy, generous whitespace, clear alignment and restrained borders over piles of cards, gradients or glass effects. Use dots sparingly on light and dark surfaces.
- Motion should clarify state or create a single memorable accent. Avoid constant movement and respect `prefers-reduced-motion`.
- Build responsive layouts from the smallest viewport upward. Check 360px mobile, 768px tablet and a desktop width around 1440px.
- Use semantic HTML, visible focus states, useful labels, keyboard operation and sufficient contrast.

## Design references and what to borrow

These repositories informed the V3 workflow. They are references for principles and implementation patterns, not permission to copy logos, media, prompts, brand identity or proprietary assets.

- MotionSites skill: https://github.com/Motionsites-AI/claude-skill — start from a single coherent reference and give the page one signature visual moment.
- Taste Skill: https://github.com/leonxlnx/taste-skill — establish art direction and avoid generic AI-generated layouts.
- UI UX Pro Max: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill — make deliberate design-system choices for style, colour and typography.
- Impeccable: https://github.com/pbakaus/impeccable — critique hierarchy, rhythm, copy and polish instead of stopping at first render.
- Anthropic frontend-design skill: https://github.com/anthropics/skills — design with a point of view and avoid template-like output.
- Vercel Agent Skills: https://github.com/vercel-labs/agent-skills — keep implementation performant and accessible.
- Magic UI: https://github.com/magicuidesign/magicui — reference for purposeful motion and hero-section treatments.
- Motion Primitives: https://github.com/ibelick/motion-primitives — reference for restrained interaction details.
- shadcn/ui: https://github.com/shadcn-ui/ui — reference for composable, accessible component APIs.
- Motion for React: https://github.com/motiondivision/motion — reference for purposeful animation principles.

The current app is Flask + server-rendered HTML + vanilla JavaScript/CSS. Do not add React-only component packages just to imitate these references. Translate the principles into the existing stack unless a deliberate architecture proposal is approved.

## Build and review workflow

1. Read `PRODUCT.md`, `DESIGN.md`, `WRITING_GUIDE.md` and `PRIVACY.md` before changing product behaviour.
2. Inspect the current templates, styles, routes and browser state before replacing anything.
3. Decide on an explicit visual direction and page hierarchy before adding markup.
4. Reuse existing API and UI patterns where possible; keep changes small and coherent.
5. Test desktop and mobile. Inspect screenshots at actual viewport sizes when browser tooling is available; do not claim visual QA if it was not performed.
6. Check all interactive states: loading, empty, error, success, active, disabled and keyboard focus.
7. Run the Python tests and JavaScript syntax checks. Fix errors before declaring completion.
8. Add a reduced-motion path for every non-essential animation.
9. Never add analytics, tracking or data sharing without clear disclosure and explicit consent.

## Focus-monitor guardrails

- Default to disabled. Require an explicit user action.
- Track only page blur/visibility and return events during an active focus session.
- Save only aggregate count and away-time seconds; do not store individual timestamps or destination details.
- Never read or attempt to infer another app's name, browser tab title, URL, window title, screen contents or keystrokes.
- Keep the live status indicator visible during operation and provide off / clear controls.
- Do not count monitor events toward squad score or publish them to other users.
