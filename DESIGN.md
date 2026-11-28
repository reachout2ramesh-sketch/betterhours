# Design brief — Better Hours

## Direction
A hybrid of a modern gaming community and an editorial lifestyle brand: energetic and social, but not neon arcade or generic productivity SaaS.

## Visual system
- Deep forest background, soft chalk/cream canvas and a sharp lime accent.
- Warm supporting neutrals and muted olive for data visualization.
- Manrope for compact, confident display typography; DM Sans for readable UI; Instrument Serif for a little human warmth in large italic phrases.
- Strong typographic hierarchy, visible whitespace and restrained borders.
- Avoid purple-blue SaaS gradients, Inter-everywhere, card nesting, over-rounded UI, excessive shadows and decorative icon tiles.

## Motion
- Short, purposeful entrance motion for views and modals.
- Small button lift and focused progress transitions.
- No bounce or spring effects on core navigation.
- Respect `prefers-reduced-motion`.

## Interaction rules
- A user can understand the current screen-time plan and next action at a glance.
- A visible label distinguishes manual entry from automatic device tracking.
- Every modal closes with Esc, backdrop click or close button.
- Forms validate before saving and show a human-readable error.
- Mobile navigation stays available at the bottom and touch targets remain comfortable.
- Use plain-language empty states that tell users how to get started.

## Product feel
Friendly accountability, never surveillance. A missed target is information, not failure. Do not reward the lowest possible time at the expense of sleep, study, work, relationships or necessary communication.


## MotionSites reference applied
The landing page now uses the Reelmark reference's centered headline and arched social-card rail as its signature. The rail is made from original Better Hours activity cards and uses JS-driven curvature, gentle autoplay, drag inertia and keyboard controls. See `MOTIONSITES_NOTES.md` for the adaptation and QA status.


## V3 workspace refinement

The V3 workspace moves to a warm-paper canvas with a deep forest navigation rail, a restrained lime action colour and a high-contrast editorial hero. Data cards use quiet borders and readable labels rather than heavy glass effects. The focus-page monitor is visually secondary, explicitly optional and isolated from squad standings.
