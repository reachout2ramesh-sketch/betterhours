---
name: grill-me
description: Stress-test a Better Hours product or architecture plan before implementation.
disable-model-invocation: true
---

# Better Hours plan interview

Use when the user asks to brainstorm, evaluate or plan a non-trivial feature. Do not use it to delay a straightforward bug fix or an implementation request with clear scope.

## How to run it

- Read the relevant routes, templates, data model, quality rules and existing tests first. Answer from the repository instead of asking the user to repeat known facts.
- Identify the decisions that could change the implementation: target user, trigger to return, privacy, permissions, failure states, cost, data retention and what success looks like.
- Challenge features that add complexity without a clear user benefit. Ask what can be removed.
- Check the empty, offline, failed, guest and mobile paths, not only the happy path.
- Stop once the product decision and acceptance criteria are clear. Do not keep interviewing for its own sake.
- Ask one focused question at a time, only when the answer cannot be inferred from the code or request.

## Product guardrails

Better Hours is for small-group accountability and shared focus, not surveillance or competitive screen-time scoring. Prefer cooperative motivation, private-by-default information and a quiet interface. Missed days must not become punishment.
