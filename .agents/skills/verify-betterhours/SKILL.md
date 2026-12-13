---
name: verify-betterhours
description: Launch, inspect and smoke-test the real Better Hours Flask website and its main user-facing routes.
---

# Verify Better Hours

Use this before shipping a change that affects the website, routes, templates, browser scripts or core user journeys.

## Surface and setup

The primary surface is the Flask-rendered website. Its server uses SQLite and static browser assets. Python dependencies are in requirements.txt; browser JavaScript is plain JS and is checked with Node and Oxlint.

From the repository root, start a local instance in a separate terminal.

**PowerShell:**
    
    $env:DATABASE_PATH = "$PWD\instance\verify-betterhours.sqlite3"
    $env:SECRET_KEY = "local-verification-only"
    python -m flask --app app run --host 127.0.0.1 --port 5000

**macOS/Linux:**
    
    DATABASE_PATH="$PWD/instance/verify-betterhours.sqlite3" SECRET_KEY="local-verification-only" python -m flask --app app run --host 127.0.0.1 --port 5000

The instance is ready when the Flask server is listening and /health returns the Better Hours service identity.

## Doctor and smoke test

In another terminal:

    python scripts/verify/smoke.py http://127.0.0.1:5000 --report /tmp/betterhours-smoke.json

On Windows, use a report path under %TEMP%. The script checks health, landing, start, guest workspace and the required JS/CSS assets. It does not create an account or modify a user's saved tasks.

## Browser drive

Open the local base URL in a real browser and exercise the surface from the user's point of view:
1. Landing page: confirm the product promise and start action.
2. Start page: open the guest workspace.
3. Today: add a task, switch between Today and Tasks, and mark the task done.
4. Squads: with two isolated test accounts, create a squad, join by invite code, post a daily plan, cheer the other member and mark the plan complete.
5. Focus room: start a session, copy the invite code, join from the second account and check the participant state.
6. Progress and Settings: verify completed focus sessions and optional monitor settings.

Do not use production accounts or real private task details as test fixtures. Use a disposable local database and synthetic accounts. Do not infer that two-person behavior works from a one-person screenshot.

## Evidence standard

Capture the action and the resulting state, not only the final page. Keep a note of browser, viewport and route. Store screenshots and the smoke JSON outside the repository unless the user asks to commit them. Source-level tests and the smoke script do not prove visual quality.

## Cleanup

Stop only the Flask process started for this run. Remove the disposable verification database only after preserving the report and screenshots. Never kill processes by name or delete the user's normal instance database.

## Feature map

Read features/README.md before choosing a journey. Keep it current whenever a route or user-visible feature changes.
