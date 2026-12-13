#!/usr/bin/env python3
"""Black-box smoke checks for the locally running Better Hours web app."""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from urllib.error import HTTPError, URLError
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, Request, build_opener


@dataclass
class Check:
    name: str
    ok: bool
    detail: str


COOKIE_JAR = CookieJar()
OPENER = build_opener(HTTPCookieProcessor(COOKIE_JAR))


def fetch(base_url: str, path: str, retries: int = 0) -> tuple[int, str]:
    url = f"{base_url.rstrip('/')}{path}"
    request = Request(url, headers={"User-Agent": "BetterHours-local-verification/1.0"})
    last_error: Exception | None = None

    for attempt in range(retries + 1):
        try:
            with OPENER.open(request, timeout=8) as response:
                return response.status, response.read().decode("utf-8", errors="replace")
        except HTTPError as error:
            return error.code, error.read().decode("utf-8", errors="replace")
        except (URLError, TimeoutError, OSError) as error:
            last_error = error
            if attempt < retries:
                time.sleep(0.35)

    raise RuntimeError(f"Could not reach {url}: {last_error}")


def add_check(checks: list[Check], name: str, status: int, body: str, *needles: str) -> None:
    missing = [needle for needle in needles if needle not in body]
    ok = status == 200 and not missing
    detail = f"HTTP {status}"
    if missing:
        detail += "; missing " + ", ".join(repr(item) for item in missing)
    checks.append(Check(name, ok, detail))


def run(base_url: str) -> list[Check]:
    checks: list[Check] = []

    try:
        status, body = fetch(base_url, "/health", retries=12)
        try:
            health = json.loads(body)
        except json.JSONDecodeError:
            health = {}
        valid = status == 200 and health.get("ok") is True and health.get("service") == "better-hours-v3"
        checks.append(Check("Health", valid, f"HTTP {status}; service={health.get('service', 'unknown')}"))
    except RuntimeError as error:
        return [Check("Health", False, str(error))]

    routes = [
        ("/", "Landing page", ("Pick one thing.", "Focus together.", "Check in with your squad", "Work side by side")),
        ("/start", "Start page", ("Start here.", "Create account", "Try as guest")),
        ("/demo", "Guest workspace", ('id="view-overview"', 'id="view-squads"', "Focus room")),
        ("/static/app.js", "Workspace JavaScript", ("squad-checkin-form", "squad-cheer", "refreshSquadBoard")),
        ("/static/refresh.js", "Workspace interaction script", ("Make a daily plan with your squad.", "Focus monitor")),
        ("/static/refresh.css", "Workspace styles", (".bh-squad-layout", ".bh-today-crew")),
    ]

    for path, name, needles in routes:
        try:
            status, body = fetch(base_url, path)
            add_check(checks, name, status, body, *needles)
        except RuntimeError as error:
            checks.append(Check(name, False, str(error)))

    return checks


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "url",
        nargs="?",
        default=os.environ.get("BH_BASE_URL", "http://127.0.0.1:5000"),
        help="Base URL of a local Better Hours instance (default: BH_BASE_URL or localhost:5000)",
    )
    parser.add_argument("--report", type=Path, help="Optional path for a JSON verification report")
    args = parser.parse_args()

    checks = run(args.url)
    for check in checks:
        print(f"{'PASS' if check.ok else 'FAIL'}  {check.name}: {check.detail}")

    report = {
        "base_url": args.url.rstrip("/"),
        "passed": sum(check.ok for check in checks),
        "failed": sum(not check.ok for check in checks),
        "checks": [asdict(check) for check in checks],
    }
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        print(f"Report: {args.report}")

    print(f"Result: {report['passed']} passed, {report['failed']} failed.")
    return 0 if report["failed"] == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
