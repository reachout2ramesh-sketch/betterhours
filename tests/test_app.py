import os
import tempfile
import unittest
from unittest.mock import patch

from app import app, init_db


class BetterHoursTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        app.config.update(TESTING=True, SECRET_KEY="test-secret")
        import app as app_module
        app_module.DB_PATH = os.path.join(self.temp.name, "test.sqlite3")
        init_db()
        self.client = app.test_client()

    def tearDown(self):
        self.temp.cleanup()

    def csrf(self):
        with self.client.session_transaction() as sess:
            sess["csrf_token"] = "test-token"

    def signup(self):
        response = self.client.post("/register", data={
            "username": "Taylor", "email": "taylor@example.com", "password": "safe-test-pass-123"
        }, follow_redirects=True)
        self.assertEqual(response.status_code, 200)
        self.csrf()

    def test_landing_page_loads(self):
        self.assertEqual(self.client.get("/").status_code, 200)


    def test_landing_copy_is_short_and_product_specific(self):
        response = self.client.get('/')
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'Pick one thing.', response.data)
        self.assertIn(b'Focus together.', response.data)
        self.assertIn(b'Check in with your squad', response.data)
        self.assertIn(b'Work side by side', response.data)
        self.assertNotIn(b'Keep your people close', response.data)
        self.assertIn(b'Example focus room', response.data)
        self.assertNotIn('—'.encode(), response.data)
        self.assertNotIn(b'Unlock your potential', response.data)

    def test_get_started_choice_page_loads(self):
        response = self.client.get('/start')
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'Try as guest', response.data)
        self.assertIn(b'Create account', response.data)

    def test_guest_tutorial_can_be_completed(self):
        self.client.get('/demo', follow_redirects=True)
        self.csrf()
        response = self.client.post('/api/tutorial/complete', json={}, headers={'X-CSRF-Token':'test-token'})
        self.assertEqual(response.status_code, 200)
        data = self.client.get('/api/overview').get_json()
        self.assertTrue(data['user']['tutorial_completed'])

    def test_dev_login_opens_protected_analytics_dashboard(self):
        with patch.dict(os.environ, {'DEV_PASSWORD':'12345678'}):
            response = self.client.post('/login', data={'email':'Dev','password':'12345678'}, follow_redirects=True)
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'PRODUCT ANALYTICS', response.data)
        self.assertEqual(self.client.get('/dev').status_code, 200)

    def test_dev_dashboard_requires_dev_session(self):
        response = self.client.get('/dev')
        self.assertEqual(response.status_code, 302)

    def test_anonymous_analytics_counts_visitors_and_engagement(self):
        self.client.get('/')
        self.client.get('/start')
        response = self.client.post('/api/analytics/ping', data={'seconds':'45'})
        self.assertEqual(response.status_code, 200)
        import app as app_module
        with app_module.connect_db() as db:
            visitors = db.execute('SELECT COUNT(*) FROM analytics_visitors').fetchone()[0]
            sessions = db.execute('SELECT COUNT(*) FROM analytics_sessions').fetchone()[0]
            row = db.execute('SELECT engaged_seconds,page_views FROM analytics_sessions').fetchone()
        self.assertEqual(visitors, 1)
        self.assertEqual(sessions, 1)
        self.assertEqual(row['engaged_seconds'], 30)
        self.assertEqual(row['page_views'], 2)
    def test_demo_route_opens_workspace(self):
        response = self.client.get("/demo", follow_redirects=True)
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'Guest mode', response.data)

    def test_new_account_starts_as_a_true_clean_slate(self):
        self.signup()
        data = self.client.get("/api/overview").get_json()
        self.assertEqual(data["user"]["daily_budget"], 0)
        self.assertFalse(data["user"]["tutorial_completed"])
        self.assertEqual(data["today"]["used"], 0)
        self.assertIsNone(data["today"]["remaining"])
        self.assertEqual(data["week"], [0, 0, 0, 0, 0, 0, 0])
        self.assertEqual(data["categories"], [])
        self.assertEqual(data["logs"], [])
        self.assertEqual(data["tasks"], [])
        self.assertEqual(data["squads"], [])
        self.assertIn("squad_pulse", data)
        self.assertNotIn("leaderboard", data)
        self.assertIsNone(data["active_room"])
        self.assertEqual(data["weekly_focus"], 0)
        self.assertFalse(data["attention"]["enabled"])
        self.assertEqual(data["attention"]["switches_today"], 0)
        self.assertEqual(data["attention"]["away_seconds_today"], 0)

    def test_first_login_tour_can_be_marked_complete(self):
        self.signup()
        before = self.client.get("/api/overview").get_json()
        self.assertFalse(before["user"]["tutorial_completed"])
        response = self.client.post("/api/tutorial/complete", json={}, headers={"X-CSRF-Token": "test-token"})
        self.assertEqual(response.status_code, 200)
        after = self.client.get("/api/overview").get_json()
        self.assertTrue(after["user"]["tutorial_completed"])

    def test_workspace_contains_tasks_and_settings_views(self):
        self.signup()
        response = self.client.get("/app")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'id="view-tasks"', response.data)
        self.assertIn(b'id="view-settings"', response.data)
    def test_signup_and_manual_log(self):
        self.signup()
        response = self.client.post("/api/log", json={"category":"Gaming", "minutes":25, "note":"After-school"}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(response.status_code, 200)
        data = self.client.get("/api/overview").get_json()
        self.assertEqual(data["today"]["used"], 25)
        self.assertEqual(data["logs"][0]["category"], "Gaming")

    def test_rejects_invalid_budget(self):
        self.signup()
        response = self.client.post("/api/budget", json={"budget":1441}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(response.status_code, 400)

    def test_create_squad(self):
        self.signup()
        response = self.client.post("/api/squads/create", json={"name":"The Side Quest"}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.get_json()["code"]), 6)


    def test_focus_monitor_is_off_by_default(self):
        self.signup()
        response = self.client.get("/api/overview")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.get_json()["attention"]["enabled"])
        self.assertEqual(response.get_json()["attention"]["switches_today"], 0)

    def test_focus_monitor_requires_opt_in_and_active_session(self):
        self.signup()
        headers = {"X-CSRF-Token": "test-token"}
        disabled = self.client.post("/api/attention/summary", json={"switches": 1, "away_seconds": 12}, headers=headers)
        self.assertEqual(disabled.status_code, 403)

        enabled = self.client.post("/api/attention/settings", json={"enabled": True}, headers=headers)
        self.assertEqual(enabled.status_code, 200)
        no_session = self.client.post("/api/attention/summary", json={"switches": 1, "away_seconds": 12}, headers=headers)
        self.assertEqual(no_session.status_code, 409)

        started = self.client.post("/api/focus/start", json={"duration": 15}, headers=headers)
        self.assertEqual(started.status_code, 200)
        saved = self.client.post("/api/attention/summary", json={"switches": 2, "away_seconds": 37}, headers=headers)
        self.assertEqual(saved.status_code, 200)
        attention = self.client.get("/api/overview").get_json()["attention"]
        self.assertTrue(attention["enabled"])
        self.assertEqual(attention["switches_today"], 2)
        self.assertEqual(attention["away_seconds_today"], 37)

    def test_focus_monitor_rejects_unbounded_totals_and_can_clear_history(self):
        self.signup()
        headers = {"X-CSRF-Token": "test-token"}
        self.client.post("/api/attention/settings", json={"enabled": True}, headers=headers)
        self.client.post("/api/focus/start", json={"duration": 15}, headers=headers)
        invalid = self.client.post("/api/attention/summary", json={"switches": 251, "away_seconds": 37}, headers=headers)
        self.assertEqual(invalid.status_code, 400)
        self.client.post("/api/attention/summary", json={"switches": 1, "away_seconds": 12}, headers=headers)
        cleared = self.client.post("/api/attention/clear", json={}, headers=headers)
        self.assertEqual(cleared.status_code, 200)
        attention = self.client.get("/api/overview").get_json()["attention"]
        self.assertEqual(attention["switches_today"], 0)
        self.assertEqual(attention["away_seconds_today"], 0)

    def test_focus_room_exposes_invite_code_and_member_presence(self):
        self.signup()
        started = self.client.post("/api/focus/start", json={"duration": 25, "title": "Science notes"}, headers={"X-CSRF-Token": "test-token"})
        self.assertEqual(started.status_code, 200)
        code = started.get_json()["code"]
        status = self.client.get(f"/api/focus/{code}")
        self.assertEqual(status.status_code, 200)
        payload = status.get_json()
        self.assertEqual(payload["code"], code)
        self.assertEqual(payload["title"], "Science notes")
        self.assertEqual(payload["status"], "active")
        self.assertEqual(payload["members"][0]["name"], "Taylor")
        self.assertFalse(payload["members"][0]["completed"])

    def test_squad_checkin_feed_cheers_and_completion(self):
        self.signup()
        created = self.client.post("/api/squads/create", json={"name":"Study Crew"}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(created.status_code, 200)
        code = created.get_json()["code"]

        second = app.test_client()
        second.post("/register", data={
            "username":"Jordan", "email":"jordan@example.com", "password":"safe-test-pass-456"
        })
        with second.session_transaction() as sess:
            sess["csrf_token"] = "second-token"

        joined = second.post("/api/squads/join", json={"code":code}, headers={"X-CSRF-Token":"second-token"})
        self.assertEqual(joined.status_code, 200)

        posted = self.client.post("/api/squads/checkin", json={"intention":"Finish science notes"}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(posted.status_code, 200)
        checkin_id = posted.get_json()["id"]

        updated = self.client.post("/api/squads/checkin", json={"intention":"Finish science notes and revise"}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.get_json()["id"], checkin_id)

        second_view = second.get("/api/overview").get_json()["squad_pulse"]
        self.assertEqual(len(second_view["members"]), 2)
        self.assertEqual(len(second_view["feed"]), 1)
        self.assertEqual(second_view["feed"][0]["intention"], "Finish science notes and revise")
        self.assertFalse(second_view["feed"][0]["completed"])

        cheered = second.post("/api/squads/checkin/cheer", json={"id":checkin_id}, headers={"X-CSRF-Token":"second-token"})
        self.assertEqual(cheered.status_code, 200)
        self.assertTrue(cheered.get_json()["cheered"])
        second_view = second.get("/api/overview").get_json()["squad_pulse"]
        self.assertTrue(second_view["feed"][0]["cheered"])
        self.assertEqual(second_view["feed"][0]["cheers"], 1)

        completed = self.client.post("/api/squads/checkin/complete", json={"id":checkin_id}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(completed.status_code, 200)
        self.assertTrue(completed.get_json()["completed"])
        second_view = second.get("/api/overview").get_json()["squad_pulse"]
        self.assertTrue(second_view["feed"][0]["completed"])

        cannot_complete_someone_elses = second.post(
            "/api/squads/checkin/complete", json={"id":checkin_id}, headers={"X-CSRF-Token":"second-token"}
        )
        self.assertEqual(cannot_complete_someone_elses.status_code, 404)

    def test_squad_checkin_requires_membership_and_valid_plan(self):
        self.signup()
        headers = {"X-CSRF-Token":"test-token"}
        no_squad = self.client.post("/api/squads/checkin", json={"intention":"Study"}, headers=headers)
        self.assertEqual(no_squad.status_code, 409)

        self.client.post("/api/squads/create", json={"name":"Quiet Club"}, headers=headers)
        too_short = self.client.post("/api/squads/checkin", json={"intention":"x"}, headers=headers)
        self.assertEqual(too_short.status_code, 400)

        too_long = self.client.post("/api/squads/checkin", json={"intention":"x" * 141}, headers=headers)
        self.assertEqual(too_long.status_code, 400)

    def test_focus_room_duration_validation(self):
        self.signup()
        response = self.client.post("/api/focus/start", json={"duration":0}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
