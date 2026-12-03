from __future__ import annotations

import os
import secrets
import sqlite3
import hashlib
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from flask import Flask, flash, g, jsonify, redirect, render_template, request, session, url_for
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = Path(__file__).resolve().parent
INSTANCE_DIR = BASE_DIR / "instance"
INSTANCE_DIR.mkdir(exist_ok=True)
DB_PATH = Path(os.environ.get("DATABASE_PATH", INSTANCE_DIR / "betterhours.sqlite3")).expanduser()
DB_PATH.parent.mkdir(parents=True, exist_ok=True)
CATEGORIES = {"Social", "Video", "Gaming", "Browsing", "Other"}

app = Flask(__name__)
app.config.update(
    SECRET_KEY=os.environ.get("SECRET_KEY", "dev-only-change-this-before-deploying"),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("COOKIE_SECURE", "0") == "1",
    MAX_CONTENT_LENGTH=2 * 1024 * 1024,
)


def connect_db() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def init_db() -> None:
    with connect_db() as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                daily_budget INTEGER NOT NULL DEFAULT 0,
                tutorial_completed INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS usage_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                category TEXT NOT NULL,
                minutes INTEGER NOT NULL CHECK(minutes BETWEEN 1 AND 600),
                note TEXT NOT NULL DEFAULT '',
                log_date TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_usage_user_date ON usage_logs(user_id, log_date);
            CREATE TABLE IF NOT EXISTS squads (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                invite_code TEXT NOT NULL UNIQUE,
                owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS squad_members (
                squad_id INTEGER NOT NULL REFERENCES squads(id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                joined_at INTEGER NOT NULL,
                PRIMARY KEY (squad_id, user_id)
            );
            CREATE TABLE IF NOT EXISTS squad_checkins (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                squad_id INTEGER NOT NULL REFERENCES squads(id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                log_date TEXT NOT NULL,
                intention TEXT NOT NULL CHECK(length(intention) BETWEEN 1 AND 140),
                completed INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                UNIQUE(squad_id, user_id, log_date)
            );
            CREATE INDEX IF NOT EXISTS idx_squad_checkins_squad_date
                ON squad_checkins(squad_id, log_date, created_at);
            CREATE TABLE IF NOT EXISTS squad_cheers (
                checkin_id INTEGER NOT NULL REFERENCES squad_checkins(id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                created_at INTEGER NOT NULL,
                PRIMARY KEY (checkin_id, user_id)
            );
            CREATE TABLE IF NOT EXISTS focus_rooms (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                code TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                duration_minutes INTEGER NOT NULL,
                owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                started_at INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'active'
            );
            CREATE TABLE IF NOT EXISTS focus_participants (
                room_id INTEGER NOT NULL REFERENCES focus_rooms(id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                joined_at INTEGER NOT NULL,
                completed_at INTEGER,
                left_early INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (room_id, user_id)
            );
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                done INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL,
                completed_at INTEGER
            );
            CREATE INDEX IF NOT EXISTS idx_tasks_user_created ON tasks(user_id, created_at);
            CREATE TABLE IF NOT EXISTS attention_preferences (
                user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                enabled INTEGER NOT NULL DEFAULT 0,
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS analytics_visitors (
                visitor_key TEXT PRIMARY KEY,
                first_seen INTEGER NOT NULL,
                last_seen INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS analytics_sessions (
                session_key TEXT PRIMARY KEY,
                visitor_key TEXT NOT NULL REFERENCES analytics_visitors(visitor_key) ON DELETE CASCADE,
                started_at INTEGER NOT NULL,
                last_seen INTEGER NOT NULL,
                engaged_seconds INTEGER NOT NULL DEFAULT 0,
                page_views INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_analytics_sessions_started ON analytics_sessions(started_at);
            CREATE INDEX IF NOT EXISTS idx_analytics_sessions_visitor ON analytics_sessions(visitor_key, started_at);
            CREATE TABLE IF NOT EXISTS analytics_pageviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_key TEXT NOT NULL REFERENCES analytics_sessions(session_key) ON DELETE CASCADE,
                path TEXT NOT NULL,
                viewed_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS attention_daily (
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                log_date TEXT NOT NULL,
                switches INTEGER NOT NULL DEFAULT 0 CHECK(switches >= 0),
                away_seconds INTEGER NOT NULL DEFAULT 0 CHECK(away_seconds >= 0),
                PRIMARY KEY (user_id, log_date)
            );
            """
        )
        columns = {row["name"] for row in db.execute("PRAGMA table_info(users)").fetchall()}
        if "tutorial_completed" not in columns:
            db.execute("ALTER TABLE users ADD COLUMN tutorial_completed INTEGER NOT NULL DEFAULT 0")


init_db()


def now_ts() -> int:
    return int(time.time())


def today_key() -> str:
    return datetime.now().astimezone().date().isoformat()


def get_user() -> sqlite3.Row | None:
    user_id = session.get("user_id")
    if not user_id:
        return None
    with connect_db() as db:
        return db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()


def require_user() -> tuple[sqlite3.Row | None, Any | None]:
    user = get_user()
    if user is None:
        return None, (jsonify({"error": "Sign in to save this to your account."}), 401)
    return user, None


def get_csrf_token() -> str:
    if "csrf_token" not in session:
        session["csrf_token"] = secrets.token_urlsafe(24)
    return str(session["csrf_token"])


ANALYTICS_PATHS = {"/", "/start", "/login", "/register", "/app", "/demo"}

def _analytics_hash(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


@app.before_request
def capture_anonymous_visit():
    if request.method != "GET" or request.path not in ANALYTICS_PATHS:
        return
    visitor_cookie = request.cookies.get("bh_visitor")
    session_cookie = request.cookies.get("bh_analytics_session")
    if not visitor_cookie:
        visitor_cookie = secrets.token_urlsafe(24)
    if not session_cookie:
        session_cookie = secrets.token_urlsafe(24)
    visitor_key = _analytics_hash(visitor_cookie)
    session_key = _analytics_hash(session_cookie)
    now = now_ts()
    with connect_db() as db:
        current = db.execute("SELECT visitor_key,last_seen FROM analytics_sessions WHERE session_key=?", (session_key,)).fetchone()
        if current and (current["visitor_key"] != visitor_key or now - int(current["last_seen"]) > 1800):
            session_cookie = secrets.token_urlsafe(24)
            session_key = _analytics_hash(session_cookie)
            current = None
        db.execute(
            "INSERT INTO analytics_visitors(visitor_key,first_seen,last_seen) VALUES(?,?,?) "
            "ON CONFLICT(visitor_key) DO UPDATE SET last_seen=excluded.last_seen",
            (visitor_key, now, now),
        )
        if not current:
            db.execute(
                "INSERT INTO analytics_sessions(session_key,visitor_key,started_at,last_seen,page_views) VALUES(?,?,?,?,1)",
                (session_key, visitor_key, now, now),
            )
        else:
            db.execute("UPDATE analytics_sessions SET last_seen=?,page_views=page_views+1 WHERE session_key=?", (now, session_key))
        db.execute("INSERT INTO analytics_pageviews(session_key,path,viewed_at) VALUES(?,?,?)", (session_key, request.path, now))
    g.analytics_cookies = (visitor_cookie, session_cookie)


@app.after_request
def set_analytics_cookies(response):
    values = getattr(g, "analytics_cookies", None)
    if values:
        visitor_cookie, session_cookie = values
        response.set_cookie("bh_visitor", visitor_cookie, max_age=31536000, httponly=True, secure=app.config["SESSION_COOKIE_SECURE"], samesite="Lax")
        response.set_cookie("bh_analytics_session", session_cookie, httponly=True, secure=app.config["SESSION_COOKIE_SECURE"], samesite="Lax")
    return response


@app.before_request
def protect_json_mutations():
    if request.path.startswith("/api/") and request.path != "/api/analytics/ping" and request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        expected = session.get("csrf_token")
        supplied = request.headers.get("X-CSRF-Token")
        # Demo requests also get a CSRF token from the app shell before making mutations.
        if expected and not secrets.compare_digest(str(expected), str(supplied or "")):
            return jsonify({"error": "This page expired. Refresh and try again."}), 403


@app.get("/")
def home():
    if get_user():
        return redirect(url_for("workspace"))
    return render_template("home.html")


@app.get("/start")
def start():
    return render_template("start.html")


@app.get("/demo")
def demo():
    session.clear()
    session["demo"] = True
    get_csrf_token()
    return redirect(url_for("workspace"))


@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        username = request.form.get("username", "").strip()[:24]
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        if len(username) < 2 or len(email) < 5 or "@" not in email:
            flash("Add a name and a valid email address.", "error")
        elif len(password) < 8:
            flash("Use a password with at least 8 characters.", "error")
        else:
            try:
                with connect_db() as db:
                    cursor = db.execute(
                        "INSERT INTO users(username, email, password_hash, daily_budget, tutorial_completed, created_at) VALUES(?,?,?,?,0,?)",
                        (username, email, generate_password_hash(password), 0, now_ts()),
                    )
                    user_id = cursor.lastrowid
                session.clear()
                session["user_id"] = user_id
                get_csrf_token()
                return redirect(url_for("workspace"))
            except sqlite3.IntegrityError:
                flash("That email already has an account. Try signing in instead.", "error")
    return render_template("auth.html", mode="register")


@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        if email == "dev":
            configured_password = os.environ.get("DEV_PASSWORD", "")
            if configured_password and secrets.compare_digest(password, configured_password):
                session.clear()
                session["is_dev"] = True
                get_csrf_token()
                return redirect(url_for("dev_dashboard"))
            flash("Developer access is not configured or the password is incorrect.", "error")
            return render_template("auth.html", mode="login")
        with connect_db() as db:
            user = db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if user and check_password_hash(user["password_hash"], password):
            session.clear()
            session["user_id"] = user["id"]
            get_csrf_token()
            return redirect(url_for("workspace"))
        flash("Those details didn't match an account.", "error")
    return render_template("auth.html", mode="login")


@app.get("/dev")
def dev_dashboard():
    if not session.get("is_dev"):
        return redirect(url_for("login"))
    now = now_ts()
    day_start = now - 7 * 86400
    with connect_db() as db:
        totals = db.execute("""
            SELECT COUNT(DISTINCT visitor_key) visitors,
                   COUNT(*) sessions,
                   COALESCE(SUM(page_views),0) page_views,
                   COALESCE(SUM(CASE WHEN engaged_seconds>=30 THEN 1 ELSE 0 END),0) engaged_sessions,
                   COALESCE(AVG(engaged_seconds),0) avg_seconds
            FROM analytics_sessions
        """).fetchone()
        returning = db.execute("""
            SELECT COUNT(*) FROM (
              SELECT visitor_key FROM analytics_sessions GROUP BY visitor_key HAVING COUNT(*)>1
            )
        """).fetchone()[0]
        engaged_visitors = db.execute("SELECT COUNT(DISTINCT visitor_key) FROM analytics_sessions WHERE engaged_seconds>=30").fetchone()[0]
        d1 = db.execute("""
            SELECT COUNT(*) eligible,
              SUM(CASE WHEN EXISTS(
                SELECT 1 FROM analytics_sessions later
                WHERE later.visitor_key=v.visitor_key
                  AND later.started_at>=v.first_seen+86400 AND later.started_at<v.first_seen+172800
              ) THEN 1 ELSE 0 END) retained
            FROM analytics_visitors v WHERE v.first_seen<=?
        """, (now-86400,)).fetchone()
        d7 = db.execute("""
            SELECT COUNT(*) eligible,
              SUM(CASE WHEN EXISTS(
                SELECT 1 FROM analytics_sessions later
                WHERE later.visitor_key=v.visitor_key
                  AND later.started_at>=v.first_seen+604800 AND later.started_at<v.first_seen+691200
              ) THEN 1 ELSE 0 END) retained
            FROM analytics_visitors v WHERE v.first_seen<=?
        """, (now-604800,)).fetchone()
        daily = db.execute("""
            SELECT date(started_at,'unixepoch','localtime') day,
                   COUNT(*) sessions,
                   COUNT(DISTINCT visitor_key) visitors,
                   SUM(CASE WHEN engaged_seconds>=30 THEN 1 ELSE 0 END) engaged
            FROM analytics_sessions WHERE started_at>=?
            GROUP BY day ORDER BY day
        """, (day_start,)).fetchall()
        pages = db.execute("""
            SELECT path,COUNT(*) views FROM analytics_pageviews
            WHERE viewed_at>=? GROUP BY path ORDER BY views DESC
        """, (day_start,)).fetchall()
    def rate(row):
        eligible = int(row["eligible"] or 0)
        return round(100 * int(row["retained"] or 0) / eligible, 1) if eligible else None
    return render_template("dev.html", metrics={
        "visitors": int(totals["visitors"] or 0),
        "sessions": int(totals["sessions"] or 0),
        "page_views": int(totals["page_views"] or 0),
        "engaged_sessions": int(totals["engaged_sessions"] or 0),
        "engaged_visitors": int(engaged_visitors or 0),
        "avg_seconds": round(float(totals["avg_seconds"] or 0)),
        "returning": int(returning or 0),
        "d1": rate(d1), "d7": rate(d7),
        "d1_eligible": int(d1["eligible"] or 0), "d7_eligible": int(d7["eligible"] or 0),
        "daily": [dict(row) for row in daily],
        "pages": [dict(row) for row in pages],
    })


@app.post("/api/analytics/ping")
def analytics_ping():
    visitor_cookie = request.cookies.get("bh_visitor", "")
    session_cookie = request.cookies.get("bh_analytics_session", "")
    if not visitor_cookie or not session_cookie:
        return jsonify({"ok": False}), 204
    data = request.get_json(silent=True) or request.form
    try:
        seconds = max(0, min(30, int(data.get("seconds", 0))))
    except (TypeError, ValueError):
        seconds = 0
    visitor_key = _analytics_hash(visitor_cookie)
    session_key = _analytics_hash(session_cookie)
    with connect_db() as db:
        db.execute("""
            UPDATE analytics_sessions
            SET engaged_seconds=MIN(engaged_seconds+?,86400), last_seen=?
            WHERE session_key=? AND visitor_key=?
        """, (seconds, now_ts(), session_key, visitor_key))
    return jsonify({"ok": True})


@app.get("/logout")
def logout():
    session.clear()
    return redirect(url_for("home"))


@app.get("/app")
def workspace():
    user = get_user()
    is_demo = bool(session.get("demo"))
    if not user and not is_demo:
        return redirect(url_for("home"))
    get_csrf_token()
    return render_template(
        "app.html",
        user=user,
        is_demo=is_demo,
        csrf_token=get_csrf_token(),
    )


@app.get("/api/overview")
def api_overview():
    user = get_user()
    if not user:
        if session.get("demo"):
            return jsonify({"demo": True, "user": {"username": "Guest", "daily_budget": 0, "tutorial_completed": bool(session.get("tutorial_completed", False))}, "today": {"used": 0, "remaining": None}, "week": [0, 0, 0, 0, 0, 0, 0], "categories": [], "logs": [], "tasks": [], "squads": [], "squad_pulse": None, "leaderboard": [], "active_room": None, "weekly_focus": 0, "attention": {"enabled": False, "switches_today": 0, "away_seconds_today": 0}})
        return jsonify({"error": "Sign in or open the demo."}), 401

    uid = user["id"]
    today = today_key()
    since = (date.fromisoformat(today) - timedelta(days=6)).isoformat()
    with connect_db() as db:
        used = db.execute("SELECT COALESCE(SUM(minutes),0) n FROM usage_logs WHERE user_id=? AND log_date=?", (uid, today)).fetchone()["n"]
        week_rows = db.execute("SELECT log_date, SUM(minutes) n FROM usage_logs WHERE user_id=? AND log_date>=? GROUP BY log_date", (uid, since)).fetchall()
        week_map = {r["log_date"]: r["n"] for r in week_rows}
        week = [(date.fromisoformat(since) + timedelta(days=i)).isoformat() for i in range(7)]
        week_values = [week_map.get(d, 0) for d in week]
        categories = db.execute("SELECT category, SUM(minutes) minutes FROM usage_logs WHERE user_id=? AND log_date=? GROUP BY category ORDER BY minutes DESC", (uid, today)).fetchall()
        logs = db.execute("SELECT category, minutes, note, created_at FROM usage_logs WHERE user_id=? AND log_date=? ORDER BY created_at DESC LIMIT 5", (uid, today)).fetchall()
        squads = db.execute("""SELECT s.id,s.name,s.invite_code,COUNT(sm2.user_id) members, (s.owner_id=?) is_owner
                              FROM squads s JOIN squad_members sm ON sm.squad_id=s.id
                              JOIN squad_members sm2 ON sm2.squad_id=s.id
                              WHERE sm.user_id=? GROUP BY s.id ORDER BY s.created_at DESC""", (uid, uid)).fetchall()
        leaderboard = []
        squad_pulse = None
        if squads:
            squad_id = int(squads[0]["id"])
            members = db.execute("""SELECT u.id,u.username,u.daily_budget,COALESCE(SUM(CASE WHEN l.log_date=? THEN l.minutes ELSE 0 END),0) minutes
                                    FROM squad_members sm JOIN users u ON u.id=sm.user_id
                                    LEFT JOIN usage_logs l ON l.user_id=u.id
                                    WHERE sm.squad_id=? GROUP BY u.id""", (today, squad_id)).fetchall()
            for member in members:
                mins = int(member["minutes"])
                budget = int(member["daily_budget"])
                adherence = max(0, min(100, round((1 - max(0, mins-budget) / max(budget, 1)) * 100)))
                leaderboard.append({"name": member["username"], "initials": member["username"][:1].upper(), "minutes": mins, "budget": budget, "points": adherence * 2, "you": member["id"] == uid})

            week_start = (date.fromisoformat(today) - timedelta(days=date.fromisoformat(today).weekday())).isoformat()
            squad_members = db.execute("""SELECT u.id,u.username,c.id checkin_id,c.intention,c.completed
                                          FROM squad_members sm
                                          JOIN users u ON u.id=sm.user_id
                                          LEFT JOIN squad_checkins c
                                            ON c.squad_id=sm.squad_id AND c.user_id=sm.user_id AND c.log_date=?
                                          WHERE sm.squad_id=?
                                          ORDER BY CASE WHEN sm.user_id=? THEN 0 ELSE 1 END, u.username COLLATE NOCASE""",
                                       (today, squad_id, uid)).fetchall()
            my_row = db.execute("""SELECT id,intention,completed,created_at
                                   FROM squad_checkins WHERE squad_id=? AND user_id=? AND log_date=?""",
                                (squad_id, uid, today)).fetchone()
            feed_rows = db.execute("""SELECT c.id,c.user_id,c.intention,c.completed,c.log_date,c.created_at,u.username,
                                              (SELECT COUNT(*) FROM squad_cheers sc WHERE sc.checkin_id=c.id) cheer_count,
                                              EXISTS(SELECT 1 FROM squad_cheers sc WHERE sc.checkin_id=c.id AND sc.user_id=?) cheered
                                       FROM squad_checkins c JOIN users u ON u.id=c.user_id
                                       WHERE c.squad_id=? AND c.log_date>=?
                                       ORDER BY c.created_at DESC,c.id DESC LIMIT 20""",
                                    (uid, squad_id, week_start)).fetchall()
            week_count = db.execute("SELECT COUNT(*) FROM squad_checkins WHERE squad_id=? AND log_date>=?",
                                    (squad_id, week_start)).fetchone()[0]
            squad_pulse = {
                "squad_id": squad_id,
                "week_count": int(week_count),
                "week_goal": max(3, len(squad_members) * 3),
                "mine": ({"id": int(my_row["id"]), "intention": my_row["intention"], "completed": bool(my_row["completed"])} if my_row else None),
                "members": [{
                    "name": row["username"],
                    "initials": row["username"][:1].upper(),
                    "is_you": int(row["id"]) == uid,
                    "checked_in": row["checkin_id"] is not None,
                    "completed": bool(row["completed"]) if row["checkin_id"] is not None else False,
                    "intention": row["intention"] or "",
                } for row in squad_members],
                "feed": [{
                    "id": int(row["id"]),
                    "name": row["username"],
                    "initials": row["username"][:1].upper(),
                    "intention": row["intention"],
                    "completed": bool(row["completed"]),
                    "is_you": int(row["user_id"]) == uid,
                    "cheers": int(row["cheer_count"]),
                    "cheered": bool(row["cheered"]),
                    "created": datetime.fromtimestamp(row["created_at"]).astimezone().strftime("%a · %I:%M %p").lstrip("0"),
                } for row in feed_rows],
            }
        focus = db.execute("""SELECT COALESCE(SUM(r.duration_minutes),0) n FROM focus_participants p
                              JOIN focus_rooms r ON r.id=p.room_id
                              WHERE p.user_id=? AND p.completed_at IS NOT NULL AND p.completed_at>=?""", (uid, int(time.time())-7*86400)).fetchone()["n"]
        active = db.execute("""SELECT r.code,r.title,r.duration_minutes,r.started_at FROM focus_rooms r
                              JOIN focus_participants p ON p.room_id=r.id
                              WHERE p.user_id=? AND r.status='active' ORDER BY r.started_at DESC LIMIT 1""", (uid,)).fetchone()
        attention_pref = db.execute("SELECT enabled FROM attention_preferences WHERE user_id=?", (uid,)).fetchone()
        attention_today = db.execute("SELECT switches,away_seconds FROM attention_daily WHERE user_id=? AND log_date=?", (uid, today)).fetchone()
        tasks = db.execute("SELECT id,title,done,created_at FROM tasks WHERE user_id=? ORDER BY done ASC, created_at DESC", (uid,)).fetchall()
    return jsonify({
        "demo": False,
        "user": {"username": user["username"], "daily_budget": int(user["daily_budget"] or 0), "tutorial_completed": bool(user["tutorial_completed"])},
        "today": {"used": int(used), "remaining": max(0, int(user["daily_budget"])-int(used)) if int(user["daily_budget"] or 0) else None},
        "week": week_values,
        "categories": [{"name": r["category"], "minutes": int(r["minutes"])} for r in categories],
        "logs": [{"category": r["category"], "minutes": r["minutes"], "note": r["note"], "created": datetime.fromtimestamp(r["created_at"]).astimezone().strftime("Today · %I:%M %p").lstrip("0")} for r in logs],
        "tasks": [{"id": int(r["id"]), "title": r["title"], "done": bool(r["done"])} for r in tasks],
        "squads": [{"id": int(r["id"]), "name": r["name"], "code": r["invite_code"], "members": r["members"], "is_owner": bool(r["is_owner"])} for r in squads],
        "squad_pulse": squad_pulse,
        "leaderboard": sorted(leaderboard, key=lambda x: (-x["points"], x["minutes"])),
        "active_room": dict(active) if active else None,
        "weekly_focus": int(focus),
        "attention": {
            "enabled": bool(attention_pref["enabled"]) if attention_pref else False,
            "switches_today": int(attention_today["switches"]) if attention_today else 0,
            "away_seconds_today": int(attention_today["away_seconds"]) if attention_today else 0,
        },
    })


@app.post("/api/log")
def api_log():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    category = str(data.get("category", "Other"))
    note = str(data.get("note", "")).strip()[:80]
    try:
        minutes = int(data.get("minutes", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Enter the minutes as a number."}), 400
    if category not in CATEGORIES or not 1 <= minutes <= 600:
        return jsonify({"error": "Choose a category and enter 1–600 minutes."}), 400
    with connect_db() as db:
        db.execute("INSERT INTO usage_logs(user_id,category,minutes,note,log_date,created_at) VALUES(?,?,?,?,?,?)", (user["id"], category, minutes, note, today_key(), now_ts()))
    return jsonify({"ok": True})


@app.post("/api/budget")
def api_budget():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    try:
        budget = int(data.get("budget", 0))
    except (TypeError, ValueError):
        budget = 0
    if not 0 <= budget <= 1440:
        return jsonify({"error": "Choose 0 for no goal, or a daily goal from 1 to 1,440 minutes."}), 400
    with connect_db() as db:
        db.execute("UPDATE users SET daily_budget=? WHERE id=?", (budget, user["id"]))
    return jsonify({"ok": True})


def make_invite_code(db: sqlite3.Connection) -> str:
    for _ in range(10):
        code = secrets.token_hex(3).upper()
        if not db.execute("SELECT 1 FROM squads WHERE invite_code=?", (code,)).fetchone():
            return code
    raise RuntimeError("Couldn't create an invite code. Try again.")


@app.post("/api/tutorial/complete")
def api_tutorial_complete():
    user = get_user()
    if not user and session.get("demo"):
        session["tutorial_completed"] = True
        return jsonify({"ok": True})
    if not user:
        return jsonify({"error": "Sign in or continue as guest."}), 401
    with connect_db() as db:
        db.execute("UPDATE users SET tutorial_completed=1 WHERE id=?", (user["id"],))
    return jsonify({"ok": True})


@app.post("/api/tasks/create")
def api_task_create():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()[:120]
    if len(title) < 1:
        return jsonify({"error": "Add a task name first."}), 400
    with connect_db() as db:
        cursor = db.execute("INSERT INTO tasks(user_id,title,done,created_at) VALUES(?,?,0,?)", (user["id"], title, now_ts()))
    return jsonify({"ok": True, "id": cursor.lastrowid})


@app.post("/api/tasks/toggle")
def api_task_toggle():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    try:
        task_id = int(data.get("id", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Choose a valid task."}), 400
    with connect_db() as db:
        task = db.execute("SELECT id,done FROM tasks WHERE id=? AND user_id=?", (task_id, user["id"])).fetchone()
        if not task:
            return jsonify({"error": "Task not found."}), 404
        done = 0 if task["done"] else 1
        db.execute("UPDATE tasks SET done=?,completed_at=? WHERE id=? AND user_id=?", (done, now_ts() if done else None, task_id, user["id"]))
    return jsonify({"ok": True, "done": bool(done)})


@app.post("/api/tasks/delete")
def api_task_delete():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    try:
        task_id = int(data.get("id", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Choose a valid task."}), 400
    with connect_db() as db:
        db.execute("DELETE FROM tasks WHERE id=? AND user_id=?", (task_id, user["id"]))
    return jsonify({"ok": True})


@app.post("/api/squads/create")
def api_squad_create():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()[:36]
    if len(name) < 2:
        return jsonify({"error": "Give your squad a name (at least 2 characters)."}), 400
    with connect_db() as db:
        code = make_invite_code(db)
        cursor = db.execute("INSERT INTO squads(name,invite_code,owner_id,created_at) VALUES(?,?,?,?)", (name, code, user["id"], now_ts()))
        db.execute("INSERT INTO squad_members(squad_id,user_id,joined_at) VALUES(?,?,?)", (cursor.lastrowid, user["id"], now_ts()))
    return jsonify({"ok": True, "code": code})


@app.post("/api/squads/join")
def api_squad_join():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    code = str(data.get("code", "")).strip().upper()
    with connect_db() as db:
        squad = db.execute("SELECT id,name FROM squads WHERE invite_code=?", (code,)).fetchone()
        if not squad:
            return jsonify({"error": "That invite code wasn't found."}), 404
        db.execute("INSERT OR IGNORE INTO squad_members(squad_id,user_id,joined_at) VALUES(?,?,?)", (squad["id"], user["id"], now_ts()))
    return jsonify({"ok": True, "name": squad["name"]})


def get_primary_squad_id(db: sqlite3.Connection, user_id: int) -> int | None:
    row = db.execute("""SELECT s.id FROM squads s
                        JOIN squad_members sm ON sm.squad_id=s.id
                        WHERE sm.user_id=? ORDER BY s.created_at DESC LIMIT 1""", (user_id,)).fetchone()
    return int(row["id"]) if row else None


@app.post("/api/squads/checkin")
def api_squad_checkin():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    intention = str(data.get("intention", "")).strip()
    if len(intention) < 2 or len(intention) > 140:
        return jsonify({"error": "Keep your plan between 2 and 140 characters."}), 400
    with connect_db() as db:
        squad_id = get_primary_squad_id(db, user["id"])
        if squad_id is None:
            return jsonify({"error": "Join a squad before posting a check-in."}), 409
        timestamp = now_ts()
        db.execute("""INSERT INTO squad_checkins(squad_id,user_id,log_date,intention,completed,created_at,updated_at)
                      VALUES(?,?,?,?,0,?,?)
                      ON CONFLICT(squad_id,user_id,log_date) DO UPDATE SET
                        intention=excluded.intention,completed=0,updated_at=excluded.updated_at""",
                   (squad_id, user["id"], today_key(), intention, timestamp, timestamp))
        row = db.execute("SELECT id FROM squad_checkins WHERE squad_id=? AND user_id=? AND log_date=?",
                         (squad_id, user["id"], today_key())).fetchone()
    return jsonify({"ok": True, "id": int(row["id"])})


@app.post("/api/squads/checkin/complete")
def api_squad_checkin_complete():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    try:
        checkin_id = int(data.get("id", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Choose a valid check-in."}), 400
    with connect_db() as db:
        cursor = db.execute("""UPDATE squad_checkins SET completed=1,updated_at=?
                               WHERE id=? AND user_id=? AND log_date=?""",
                            (now_ts(), checkin_id, user["id"], today_key()))
        if cursor.rowcount == 0:
            return jsonify({"error": "Today's check-in wasn't found."}), 404
    return jsonify({"ok": True, "completed": True})


@app.post("/api/squads/checkin/cheer")
def api_squad_checkin_cheer():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    try:
        checkin_id = int(data.get("id", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Choose a valid check-in."}), 400
    with connect_db() as db:
        checkin = db.execute("""SELECT c.id,c.user_id,c.squad_id FROM squad_checkins c
                                JOIN squad_members sm ON sm.squad_id=c.squad_id AND sm.user_id=?
                                WHERE c.id=?""", (user["id"], checkin_id)).fetchone()
        if not checkin:
            return jsonify({"error": "That check-in isn't available to your squad."}), 404
        if int(checkin["user_id"]) == int(user["id"]):
            return jsonify({"error": "You can't cheer your own check-in."}), 400
        existing = db.execute("SELECT 1 FROM squad_cheers WHERE checkin_id=? AND user_id=?",
                              (checkin_id, user["id"])).fetchone()
        if existing:
            db.execute("DELETE FROM squad_cheers WHERE checkin_id=? AND user_id=?", (checkin_id, user["id"]))
            cheered = False
        else:
            db.execute("INSERT INTO squad_cheers(checkin_id,user_id,created_at) VALUES(?,?,?)",
                       (checkin_id, user["id"], now_ts()))
            cheered = True
    return jsonify({"ok": True, "cheered": cheered})


def make_room_code(db: sqlite3.Connection) -> str:
    for _ in range(10):
        code = secrets.token_hex(3).upper()
        if not db.execute("SELECT 1 FROM focus_rooms WHERE code=?", (code,)).fetchone():
            return code
    raise RuntimeError("Couldn't create a focus code. Try again.")


@app.post("/api/focus/start")
def api_focus_start():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    try:
        duration = int(data.get("duration", 0))
    except (TypeError, ValueError):
        duration = 0
    title = str(data.get("title", "Quiet focus time")).strip()[:48] or "Quiet focus time"
    if not 1 <= duration <= 600:
        return jsonify({"error": "Choose a focus length from 1 to 600 minutes."}), 400
    with connect_db() as db:
        code = make_room_code(db)
        cursor = db.execute("INSERT INTO focus_rooms(code,title,duration_minutes,owner_id,started_at,status) VALUES(?,?,?,?,?,'active')", (code, title, duration, user["id"], now_ts()))
        db.execute("INSERT INTO focus_participants(room_id,user_id,joined_at) VALUES(?,?,?)", (cursor.lastrowid, user["id"], now_ts()))
    return jsonify({"ok": True, "code": code, "started_at": now_ts(), "duration": duration, "title": title})


@app.post("/api/focus/join")
def api_focus_join():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    code = str(data.get("code", "")).strip().upper()
    with connect_db() as db:
        room = db.execute("SELECT id,status FROM focus_rooms WHERE code=?", (code,)).fetchone()
        if not room or room["status"] != "active":
            return jsonify({"error": "That focus room isn't active."}), 404
        db.execute("INSERT OR IGNORE INTO focus_participants(room_id,user_id,joined_at) VALUES(?,?,?)", (room["id"], user["id"], now_ts()))
    return jsonify({"ok": True, "code": code})


@app.get("/api/focus/<code>")
def api_focus_status(code: str):
    user, error = require_user()
    if error:
        return error
    with connect_db() as db:
        room = db.execute("SELECT * FROM focus_rooms WHERE code=?", (code.upper(),)).fetchone()
        if not room:
            return jsonify({"error": "Focus room not found."}), 404
        participant = db.execute("SELECT 1 FROM focus_participants WHERE room_id=? AND user_id=?", (room["id"], user["id"])).fetchone()
        if not participant:
            return jsonify({"error": "Join this room first."}), 403
        members = db.execute("SELECT u.username,p.completed_at,p.left_early FROM focus_participants p JOIN users u ON u.id=p.user_id WHERE p.room_id=? ORDER BY p.joined_at", (room["id"],)).fetchall()
    return jsonify({"code": room["code"], "title": room["title"], "duration": room["duration_minutes"], "started_at": room["started_at"], "status": room["status"], "members": [{"name": r["username"], "completed": bool(r["completed_at"]), "left_early": bool(r["left_early"])} for r in members]})


@app.post("/api/focus/complete")
def api_focus_complete():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    code = str(data.get("code", "")).strip().upper()
    with connect_db() as db:
        room = db.execute("SELECT * FROM focus_rooms WHERE code=?", (code,)).fetchone()
        if not room:
            return jsonify({"error": "Focus room not found."}), 404
        if now_ts() < room["started_at"] + room["duration_minutes"] * 60:
            return jsonify({"error": "The timer hasn't finished yet. Keep going or end your session early."}), 400
        db.execute("UPDATE focus_participants SET completed_at=? WHERE room_id=? AND user_id=? AND completed_at IS NULL", (now_ts(), room["id"], user["id"]))
        remaining = db.execute("SELECT COUNT(*) n FROM focus_participants WHERE room_id=? AND completed_at IS NULL AND left_early=0", (room["id"],)).fetchone()["n"]
        if remaining == 0:
            db.execute("UPDATE focus_rooms SET status='completed' WHERE id=?", (room["id"],))
    return jsonify({"ok": True})


@app.post("/api/focus/leave")
def api_focus_leave():
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    code = str(data.get("code", "")).strip().upper()
    with connect_db() as db:
        room = db.execute("SELECT id FROM focus_rooms WHERE code=?", (code,)).fetchone()
        if not room:
            return jsonify({"error": "Focus room not found."}), 404
        db.execute("UPDATE focus_participants SET left_early=1 WHERE room_id=? AND user_id=? AND completed_at IS NULL", (room["id"], user["id"]))
        remaining = db.execute("SELECT COUNT(*) n FROM focus_participants WHERE room_id=? AND completed_at IS NULL AND left_early=0", (room["id"],)).fetchone()["n"]
        if remaining == 0:
            db.execute("UPDATE focus_rooms SET status='ended' WHERE id=?", (room["id"],))
    return jsonify({"ok": True})


@app.post("/api/attention/settings")
def api_attention_settings():
    """Store the user's explicit opt-in for focus-page attention summaries."""
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    enabled = data.get("enabled")
    if not isinstance(enabled, bool):
        return jsonify({"error": "Choose whether the focus monitor is on or off."}), 400
    with connect_db() as db:
        db.execute(
            "INSERT INTO attention_preferences(user_id,enabled,updated_at) VALUES(?,?,?) "
            "ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled, updated_at=excluded.updated_at",
            (user["id"], 1 if enabled else 0, now_ts()),
        )
    return jsonify({"ok": True, "enabled": enabled})


@app.post("/api/attention/summary")
def api_attention_summary():
    """Add aggregate focus-page departures; never stores destination or page details."""
    user, error = require_user()
    if error:
        return error
    data = request.get_json(silent=True) or {}
    try:
        switches = int(data.get("switches", 0))
        away_seconds = int(data.get("away_seconds", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Attention totals must be whole numbers."}), 400
    if not (0 <= switches <= 250 and 0 <= away_seconds <= 21600):
        return jsonify({"error": "Those attention totals are outside the allowed range."}), 400
    if switches == 0 and away_seconds == 0:
        return jsonify({"ok": True, "saved": False})

    with connect_db() as db:
        preference = db.execute("SELECT enabled FROM attention_preferences WHERE user_id=?", (user["id"],)).fetchone()
        if not preference or not preference["enabled"]:
            return jsonify({"error": "Turn on the focus monitor before saving attention totals."}), 403
        active_room = db.execute(
            "SELECT 1 FROM focus_rooms r JOIN focus_participants p ON p.room_id=r.id "
            "WHERE p.user_id=? AND r.status='active' AND p.completed_at IS NULL AND p.left_early=0 LIMIT 1",
            (user["id"],),
        ).fetchone()
        if not active_room:
            return jsonify({"error": "Attention totals can only be saved during an active focus session."}), 409
        db.execute(
            "INSERT INTO attention_daily(user_id,log_date,switches,away_seconds) VALUES(?,?,?,?) "
            "ON CONFLICT(user_id,log_date) DO UPDATE SET "
            "switches=attention_daily.switches+excluded.switches, "
            "away_seconds=attention_daily.away_seconds+excluded.away_seconds",
            (user["id"], today_key(), switches, away_seconds),
        )
    return jsonify({"ok": True, "saved": True})


@app.post("/api/attention/clear")
def api_attention_clear():
    """Clear saved focus-page attention summaries for the signed-in user."""
    user, error = require_user()
    if error:
        return error
    with connect_db() as db:
        db.execute("DELETE FROM attention_daily WHERE user_id=?", (user["id"],))
    return jsonify({"ok": True})


@app.get("/health")
def health():
    return jsonify({"ok": True, "service": "better-hours-v3"})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", "5000")), debug=os.environ.get("FLASK_DEBUG", "0") == "1")
