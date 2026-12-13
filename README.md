# Better Hours V3

**Make a little more room for real life, together.**

Better Hours is a friend-powered focus space. Choose a task, start a shared room, invite your people, and work on something together. Personal progress and manual screen-time check-ins stay in the background.

V3 uses a monochrome black-and-white dot system, a clean-slate first run, an automatic guided tour, and a private aggregate analytics dashboard.

## Run on Windows

1. Install Python 3.11 or newer (64-bit recommended): https://www.python.org/downloads/
2. Extract this folder somewhere writable, such as `C:\Projects\BetterHoursV3`.
3. Double-click **`start.bat`**.
4. The launcher creates `.venv`, installs requirements, and opens `http://127.0.0.1:5000`.

The older `start_windows.bat` name is retained as an alias. To start manually:

```powershell
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe app.py
```

## What is included

- Responsive monochrome landing page and workspace with a black-and-white dotted visual system.
- Guest mode with browser-local persistence and an automatic first-entry tutorial.
- Get Started choice page for login, account creation or guest access.
- Private developer analytics: anonymous unique visitors, engaged sessions, average visible time, returning visitors and D1/D7 retention. No names, emails or IP addresses are stored.
- Email/password registration and sign-in; passwords are stored as hashes.
- Task-first Today page that points to the next thing to work on.
- Private squads with invite codes and friendly, plan-relative standings.
- Shared focus rooms with invite codes, visible participants and 15, 25, 45 or 60-minute sessions.
- Optional personal daily screen-time goal and manual category check-ins.
- Weekly overview, progress summaries and recent check-ins.
- Optional focus-page attention monitor, off by default.
- Accessible focus states, keyboard-friendly controls and reduced-motion support.

## Focus-page monitor: what it does

The monitor is **off by default** and must be enabled by the user from the Focus room page. When enabled, it only runs while a focus session is active and the Better Hours page is open. It records aggregate counts and elapsed time when the page loses focus or becomes hidden, and when the person returns.

It does not read the destination app or tab, tab titles, URLs, screen contents, messages, keystrokes or other browsing content. It does not block apps. The live indicator appears while the monitor is active, and the user can turn it off or clear their saved totals.

A normal website cannot reliably identify which application, window or browser tab someone switched to. The monitor therefore measures **departures from and returns to the Better Hours page**, not device-wide app usage. Short focus/blur events under two seconds are ignored. It can only observe events while the page is running; time while the browser or computer is closed is not measured.

Manual screen-time check-ins are still manual. Better Hours does not claim to read device-wide Screen Time / Digital Wellbeing data.

More detail: see [`PRIVACY.md`](PRIVACY.md).

## Deploy to Render

The repository includes `render.yaml` and `Procfile` for a Python web service. The Blueprint is configured for a **free preview deployment**:

1. Push this folder to a GitHub repository (steps below).
2. In Render, choose **New → Blueprint** and connect the repository.
3. Review the `better-hours-v3` web service and deploy it.
4. Render generates `SECRET_KEY`; `COOKIE_SECURE=1` enables secure session cookies over HTTPS.
5. In **Render → your service → Environment**, set `DEV_PASSWORD` to `12345678` (or a stronger private password you choose), then save and redeploy. To open the private dashboard, use the normal login form with username `Dev` and that password. Do not commit the password to GitHub.

### Important data-persistence limitation

The free Render web service has an ephemeral filesystem. SQLite accounts and activity stored in its local file can be lost when the service restarts, spins down or redeploys. Free web services also spin down after inactivity. Treat this free setup as a demo, not as a dependable multi-user production database.

For durable account data, use a managed PostgreSQL database and add PostgreSQL support to the app, or use a paid Render web service with a persistent disk. A persistent disk is not available to Render Free web services. If you choose a paid disk, set `DATABASE_PATH=/var/data/betterhours.sqlite3` and mount the disk at `/var/data` in Render. Do not store important user data on the free local filesystem.

Render documentation:
- Free services: https://render.com/docs/free
- Persistent disks: https://render.com/docs/disks
- Blueprint specification: https://render.com/docs/blueprint-spec

## Create and push the GitHub repository

Create an **empty** repository named `better-hours-v3` in your GitHub account (do not add a README or `.gitignore` there). Then open Command Prompt or PowerShell inside this extracted folder and run:

```powershell
git init
git add .
git commit -m "Build Better Hours V3"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/better-hours-v3.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username. Then connect that repository to Render as described above. If Git asks you to authenticate, complete the GitHub browser sign-in prompt.

## Tests and checks

```bash
python -m unittest discover -s tests -v
python -m py_compile app.py
node --check static/app.js
node --check static/landing.js
node --check static/motion.js
```

## Project structure

- `app.py` — Flask routes, authentication, SQLite persistence and focus-monitor API.
- `templates/` — landing, app workspace and authentication pages.
- `static/` — app interactions, motion and visual system.
- `tests/` — Flask integration tests.
- `AGENTS.md` — design and engineering guidance for future AI coding sessions.
- `PRIVACY.md` — plain-language tracking and data boundaries.

## License

Original Better Hours project code. External repositories listed as design/engineering references remain under their own licenses; their source code and proprietary assets are not bundled here.


## Product research

The product direction and competitor review notes are in [PRODUCT_RESEARCH.md](PRODUCT_RESEARCH.md).

## Developer workflow

### Latest code-quality pass

- Oxlint checks browser JavaScript for correctness and unused code.
- A local HTTP smoke test checks health, landing, start, guest entry, and the workspace JS/CSS.
- The old screen-time adherence XP calculation and unreachable leaderboard renderer were removed; squad progress now uses check-ins and peer cheers.


Research notes and the project-specific engineering skills are in [DEVELOPER_WORKFLOW_RESEARCH.md](DEVELOPER_WORKFLOW_RESEARCH.md).

## Design and copy quality

Project-specific direction: [QUALITY.md](QUALITY.md).

Three repo-local review skills live in `.agents/skills/`:
- `no-slop-design`: copy and visual review.
- `ux-writing`: interface microcopy.
- `design-slop`: hierarchy, mobile behavior, accessibility and UI states.

Run the mechanical scan locally:

```bash
python scripts/quality/no-slop-audit.py templates/home.html templates/start.html templates/app.html static/app.js static/refresh.js static/refresh.css static/landing.js
```

The scan reports patterns to review. It is not an AI-authorship detector. Source and license details are in [THIRD_PARTY.md](THIRD_PARTY.md).
