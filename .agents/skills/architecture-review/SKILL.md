---
name: architecture-review
description: Find maintainability and testability improvements in Better Hours without imposing a new framework or splitting files arbitrarily.
---

# Better Hours architecture review

Use this before a structural refactor or after a feature has made a hot file harder to change.

## Current shape

Better Hours is a Flask application with SQLite, server-rendered Jinja templates, browser JavaScript and CSS. The main server entry point and the main workspace script are intentionally framework-light. Do not introduce React, TypeScript, a frontend build system or a new database just to create the appearance of modularity.

## Review method

1. Start with the files that changed recently and the callers they affect.
2. Trace one complete user path from template to browser handler, Flask route, data query and rendered result.
3. Find where the same rule or state is calculated in multiple places.
4. Look for shallow wrappers and helpers whose interface is almost as complicated as their implementation.
5. Look for a feature whose rules are spread across unrelated routes or event handlers.
6. Apply the deletion test: would removing a proposed module make the remaining code easier to understand, or simply move the same complexity elsewhere?
7. Prefer a small, meaningful interface that hides a coherent behavior and can be tested through that interface.

## Better Hours-specific constraints

- Keep domain ownership clear: tasks, squads, focus rooms, screen-time logs and focus monitoring should not depend on each other's private implementation.
- Treat the /api/overview response as a client contract. Remove obsolete fields only after checking every consumer and test.
- Keep authorization and validation on the server. The browser is not an authority for user identity, membership or completion.
- Keep SQL and transactions close to the data operation they protect.
- Do not create a generic repository or service layer for a single SQLite query.
- Do not split app.py or static/app.js solely because they are large. Split when a feature has a clear interface and a second reason to reuse or test it.

## Deliverable

Write a short ranked report with the location, concrete friction, proposed seam, expected simplification, migration steps and verification. Do not refactor until the user has asked for implementation or the task clearly includes it.
