import os
import tempfile
import unittest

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

    def test_demo_route_opens_workspace(self):
        response = self.client.get("/demo", follow_redirects=True)
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"YOU'RE IN THE DEMO", response.data)

    def test_signup_and_manual_log(self):
        self.signup()
        response = self.client.post("/api/log", json={"category":"Gaming", "minutes":25, "note":"After-school"}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(response.status_code, 200)
        data = self.client.get("/api/overview").get_json()
        self.assertEqual(data["today"]["used"], 25)
        self.assertEqual(data["logs"][0]["category"], "Gaming")

    def test_rejects_invalid_budget(self):
        self.signup()
        response = self.client.post("/api/budget", json={"budget":10}, headers={"X-CSRF-Token":"test-token"})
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

    def test_focus_room_duration_validation(self):
        self.signup()
        response = self.client.post("/api/focus/start", json={"duration":20}, headers={"X-CSRF-Token":"test-token"})
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
