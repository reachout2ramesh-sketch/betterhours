# Design brief — Better Hours

## Direction
A deliberately monochrome workspace with a strong black-and-white dot motif. The product should feel like a calm editorial tool with a little graphic personality: crisp typography, generous whitespace, sharp contrast and small moments of motion. No colourful gradients, pastel accents or generic productivity-dashboard styling.

## Visual system
- Palette: near-black, white and a narrow range of neutral greys only.
- Signature texture: small black dots on light surfaces and white dots on dark surfaces. Use the pattern sparingly so content remains easy to read.
- Black is reserved for navigation, primary actions and a few strong visual anchors; white is the main workspace surface.
- Use Manrope for confident display headings and DM Sans for readable interface copy. Keep Instrument Serif only where a restrained editorial contrast helps.
- Prefer clean alignment, whitespace, crisp 1px borders and modest corner radii. Avoid gradients, coloured cards, excessive shadows and decorative icon tiles.

## Motion
- Short, purposeful transitions for view changes, focus states and the first-login guide.
- The first-login guide uses a moving pointer and a highlighted real interface element. Its card is non-blocking; the user can still interact with the app.
- Respect `prefers-reduced-motion`.

## Interaction rules
- New accounts start with a true clean slate: no goal, logs, tasks, sessions, squad memberships, leaderboard entries or progress values.
- All features remain visible and ready to use. Empty states explain how to begin without asking users to activate the feature first.
- A first-login tour starts automatically, can be skipped, and can be replayed from Settings. The tour never writes sample data.
- A visible label distinguishes manual entry from automatic device tracking.
- Every modal closes with Esc, backdrop click or close button. Forms validate before saving and show a human-readable error.
- Mobile navigation stays available and touch targets remain comfortable.
- Use plain-language empty states that tell users how to get started.

## Product feel
Friendly accountability, never surveillance. A missed target is information, not failure. Do not reward the lowest possible time at the expense of sleep, study, work, relationships or necessary communication.

## Reference adaptation
The repository's existing MotionSites-inspired landing structure remains, but sample activity has been replaced with an abstract clean-slate visual. Reference repositories inform layout and interaction principles only; do not copy their assets or branding.
