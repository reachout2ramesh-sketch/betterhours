---
name: interface-audit
description: Review a Better Hours screen or flow for accessibility, layout, writing, typography, color, visual hierarchy and interaction quality.
---

# Better Hours interface audit

Use for a full screen, user journey or focused interface improvement. The project rules in QUALITY.md take priority over generic taste.

## Scope

Name the exact surface being reviewed and what is excluded. Follow a real user path through the page, including its empty, error, success, disabled and narrow-width states where they exist. Inspect the direct consumers of a shared template or style change.

## Review domains

1. Accessibility: semantic buttons and links, accessible names, keyboard completion, visible focus, dialog behavior, contrast, zoom and reduced motion.
2. Layout: hierarchy, reading order, grouping, scroll behavior, 360px/390px mobile, 768px tablet and 1280px desktop.
3. Writing: labels identify actions; errors explain recovery; empty states say what is missing without a speech.
4. Typography: system font stack, readable line length, wrapping and no clipped long names or numbers.
5. Color and surfaces: monochrome system, restrained dot motif, enough contrast, no card nesting or decoration without a function.
6. Motion: purposeful, interruptible, short transitions; no constant movement; honor prefers-reduced-motion.
7. Trust: no invented user counts, testimonials, progress, availability or monitoring capabilities.

## Evidence

Distinguish source inspection from a rendered browser check. Never approve a layout you did not render. Report a concrete user consequence for every finding and rank by user impact. Separate a real accessibility failure from an aesthetic preference.

## Fix loop

Make the smallest coherent correction, then re-run the relevant interaction and test the same viewport/state that exposed it. Do not adopt another framework or visual template to fix a CSS problem.
