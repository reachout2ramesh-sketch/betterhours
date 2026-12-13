# Developer workflow research for Better Hours

**Reviewed:** 13 December 2026  
**Scope:** The links supplied from The Coding Sloth's video, checked against this repository's Flask, SQLite, Jinja, vanilla-JavaScript and CSS stack.

No upstream skill text or source code has been copied into this repository. The .agents/skills additions are original Better Hours-specific workflows informed by the public projects below.

## Link-by-link decisions

| Link | What it is useful for | Decision for Better Hours |
|---|---|---|
| [deslop](https://skills.sh/cursor/plugins/deslop) | Review a change for dead code, unnecessary comments, redundant defensive logic and inconsistent patterns | Added a local change-cleanup skill; used it to remove the unused leaderboard calculation and guest-squad helper |
| [thermo-nuclear code quality review](https://skills.sh/cursor/plugins/thermo-nuclear-code-quality-review) | A strict review of file growth, branching complexity, poor abstractions and accidental architecture drift | Added an architecture review skill with a conservative rule: restructure only around a real ownership seam |
| [Cloudflare Oxlint config](https://github.com/cloudflare/oxlint-config) | Shared Oxlint rules with stronger JavaScript/TypeScript correctness and promise/type-safety checks | Adopted Oxlint core for our browser JavaScript. Did not install the full Cloudflare preset because this project has no TypeScript and does not need a type-aware backend |
| [improve-codebase-architecture](https://skills.sh/mattpocock/skills/improve-codebase-architecture) | Find places where one small interface could hide a coherent, testable implementation | Added an architecture review skill focused on Tasks, Squads, Focus, logs and monitoring ownership |
| [grill-me](https://skills.sh/mattpocock/skills/grill-me) | Systematically challenge unclear product and architecture plans before implementation | Added an opt-in planning interview. It is not used for straightforward fixes or to ask questions already answered by the repository |
| [create-verification-skill](https://skills.sh/cursor/plugins/create-verification-skill) | Turn a repo's actual launch, drive and evidence paths into a reusable local verification guide and feature map | Created verify-betterhours, a user-path feature map and a black-box local HTTP smoke script |
| [Impeccable](https://impeccable.style/) | A vocabulary for simplifying interfaces, clarifying copy, reducing visual noise and polishing an existing screen | Added those ideas to our interface audit. No plugin, runtime package or visual template was installed |
| [Jakub Krehel skills](https://github.com/jakubkrehel/skills) | Cross-discipline reviews for accessibility, layout, writing, typography, color, UI polish and motion | Added a Better Hours interface audit with explicit viewport, keyboard, state and evidence checks |
| [Emil Kowalski skills](https://github.com/emilkowalski/skills) | Animation review, mobile-browser details, layout-shift hunting and plausible worst-case UI data | Added local motion and UI stress-test workflows. Hardware-only checks remain marked as unverified until tested on a real phone |

## Codebase decisions

### Oxlint

CI runs a pinned Oxlint release over static/app.js, static/refresh.js, static/landing.js and static/motion.js. Correctness findings are errors; suspicious and performance findings are warnings. This is a JavaScript-only lint gate, not a replacement for Python tests or browser verification.

Local command:

    npx --yes oxlint@1.97.0 --config .oxlintrc.json static/app.js static/refresh.js static/landing.js static/motion.js

### Verification

scripts/verify/smoke.py checks the health endpoint, landing page, start page, guest workspace and the current JavaScript/CSS assets. CI launches an isolated Flask instance with a disposable SQLite file and runs the script against it. Use the verify-betterhours skill for the deeper two-account browser journey; a smoke test does not prove visual layout or live multi-user behavior.

### Removed obsolete work

The workspace no longer renders the old XP leaderboard. The server had still queried every squad member's screen-time minutes, calculated adherence points from their personal limit and returned that payload in /api/overview. The client still carried the dead renderer and a guest-squad helper even after guests were prevented from creating squads. Those unused branches have been removed. Squad progress is now represented by check-ins, completion and peer cheers, not screen-time rankings.

## What was intentionally not installed

- No React or TypeScript migration.
- No Vite/Vite+ migration.
- No Cloudflare type-aware lint preset or extra package ecosystem.
- No global feed, notification engine, tracking SDK or extra UI runtime.
- No automated mobile-device emulation claimed as a real-device test.

The aim is to make the current stack easier to change and verify, not to turn Better Hours into a tooling showcase.


## Oxlint-discovered fixes

The first strict lint pass exposed real issues that syntax checks had missed:
- The focus-room script called a toast function trapped inside the workspace script's IIFE. The workspace now exposes a narrow `window.BH_TOAST` bridge, and the focus script calls that bridge.
- Screen-time history referenced a removed `categoryIcons` map. The obsolete decorative icon was removed from the log row instead of rebuilding an unused icon library.
- An unused active-room fetch helper, render sequence variable and several ignored catch parameters were deleted.
- The unused XP leaderboard renderer and server-side screen-time adherence query were removed as well.

These changes keep the current framework and reduce behavior that was either unreachable or broken. Current validation is recorded in CI.
