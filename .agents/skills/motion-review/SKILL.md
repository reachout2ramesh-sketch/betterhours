---
name: motion-review
description: Review Better Hours animations for purpose, responsiveness, accessibility, performance and mobile behavior.
---

# Better Hours motion review

Use when adding, changing or auditing transitions and animations.

## Standards

- Every animation needs a purpose: state feedback, spatial continuity, orientation or a meaningful first-use explanation.
- Frequent actions should feel immediate. Avoid animating routine navigation and repeated controls.
- Keep ordinary UI transitions short, generally below 250ms. Longer entrances need a clear product reason.
- Prefer transform and opacity. Do not animate layout properties when a composited property can achieve the same result.
- Use CSS transitions for interactive states that can be reversed mid-flight. Avoid transition: all.
- Gate hover-only motion with hover and pointer capability where appropriate.
- Respect prefers-reduced-motion; keep the state understandable without movement.
- Test at touch widths and consider the real phone browser, not only desktop device emulation.

## Review

For every animated element, record its trigger, frequency, purpose, properties, duration, easing, interruption behavior and reduced-motion fallback. Remove motion that has no clear benefit. Do not add will-change before identifying the actual performance cause.
