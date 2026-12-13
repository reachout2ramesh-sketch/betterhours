---
name: deslop-review
description: Review recent Better Hours changes for unnecessary code and simplify them without changing intended behavior.
---

# Better Hours change cleanup

Use this after implementing a feature or fixing a bug. Review the change against its base before calling it finished.

## Review targets

- Dead functions, variables, branches, payload fields, styles and stale tests.
- Duplicate sources of truth or state that is calculated but never rendered.
- Defensive branches that hide a broken invariant instead of explaining it.
- Catch blocks that swallow an error or merely rethrow it without adding context.
- Comments that narrate obvious code or preserve obsolete decisions.
- Deep nesting, long condition chains and feature-specific logic inserted into unrelated flows.
- New dependencies or wrappers that do not earn the complexity they add.

## Rules

1. Preserve behavior unless a concrete defect is being fixed.
2. Inspect call sites and template references before deleting anything.
3. Prefer deleting unused work over adding another abstraction.
4. Do not make broad stylistic rewrites during a focused fix.
5. Keep privacy and focus-monitor constraints from QUALITY.md intact.
6. Explain any intentional exception rather than suppressing a useful warning.

## Finish

Run the JavaScript syntax checks, Oxlint, the Python suite and the local HTTP smoke test. Report the checks actually run. A passing syntax check is not proof that a user flow works.
