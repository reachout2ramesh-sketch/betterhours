---
name: break-ui
description: Stress-test Better Hours screens with realistic edge-case data and unusual states.
---

# Better Hours UI stress test

Use before shipping a change to tasks, squads, profiles, focus rooms or progress.

## Data cases

Use values at the actual validation limits found in the HTML form and server route. Include:
- The longest accepted task, squad name and daily intention.
- A one-character or shortest accepted display name.
- A multi-word name, punctuation, accented characters and non-Latin text.
- Empty tasks, no squad, one squad member, multiple members and a full feed.
- Zero values, values around 9/10/99/100 and the largest supported counts or durations.
- Missing optional notes, no avatar/profile data and validation failures.

Do not invent impossible data just to make a screenshot look broken. If you find no limit, record that as a validation question.

## Method

- Supply the data through the normal form, fixture or API boundary.
- Do not edit production markup to manufacture a failure.
- Check overflow, wrapping, alignment, click targets, focus order and screen-reader labels.
- Check both the empty and populated versions of the same screen.
- Keep any stress-data switch or fixture out of production paths.

## Report

For each issue: the realistic input, user-visible failure, affected viewport, source location and smallest safe fix. A screenshot is useful evidence, but it does not replace the behavior test.
