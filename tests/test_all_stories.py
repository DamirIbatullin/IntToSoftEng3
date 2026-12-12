import json
import unittest
import urllib.error
import urllib.parse
import urllib.request

BASE_URL = "http://localhost:5156/api"


def api_call(method, endpoint, data=None, token=None, headers=None):
    url = f"{BASE_URL}{endpoint}"
    req_headers = {"Content-Type": "application/json"}
    if token:
        req_headers["Authorization"] = f"Bearer {token}"
    if headers:
        req_headers.update(headers)
    payload = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=payload, headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read().decode("utf-8")
            try:
                return resp.status, json.loads(raw) if raw else None
            except json.JSONDecodeError:
                return resp.status, raw
    except urllib.error.HTTPError as exc:
        try:
            raw = exc.read().decode("utf-8")
        finally:
            exc.close()
        try:
            return exc.code, json.loads(raw) if raw else None
        except json.JSONDecodeError:
            return exc.code, raw


def calculate_story9_workload(base_progress, severities, status, planned_hours=28.0):
    """Reference unit-test implementation matching AutomationsService.RecalculateActivityWorkloadAsync."""
    weights = {"critical": 20.0, "major": 10.0, "minor": 5.0}
    setback = sum(weights.get(s.lower(), 7.5) for s in severities)
    if status.lower() == "revision requested" and setback < 15.0:
        setback = 15.0
    if status.lower() in ("approved", "completed") and not severities:
        setback = 0.0
    final_setback = min(base_progress, setback)
    effective = max(0.0, round(base_progress - final_setback, 2))
    remaining_pct = max(0.0, min(100.0, round(100.0 - effective, 2)))
    remaining_hours = round(planned_hours * (remaining_pct / 100.0) * 2.0) / 2.0
    return final_setback, effective, remaining_pct, remaining_hours


class EasyLangAllStoriesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tokens = {}
        for initials, pwd in [("DI", "Damir2006"), ("MZ", "Madi2007"), ("DD", "Dulat2007")]:
            status, body = api_call("POST", "/auth/login", {"initials": initials, "password": pwd})
            assert status == 200 and "token" in body, f"Login failed for {initials}"
            cls.tokens[initials] = body["token"]

        _, cls.projects = api_call("GET", "/projects", token=cls.tokens["DI"])
        _, cls.my_activities = api_call("GET", "/projects/my-activities", token=cls.tokens["MZ"])

    def test_01_story1_projects_list_and_complexity_defaults(self):
        self.assertIsInstance(self.projects, list)
        self.assertGreater(len(self.projects), 0)
        sample = self.projects[0]
        self.assertIn("projectId", sample)
        self.assertIn("plannedHours", sample)
        self.assertIn("complexity", sample)

    def test_02_story2_chief_editor_review_budget_and_rbac(self):
        dd_project = next((p for p in self.projects if p.get("chiefEditor") == "DD"), None)
        self.assertIsNotNone(dd_project)
        orig_hours = dd_project.get("reviewHours") or 7.0
        status, body = api_call(
            "PUT",
            f"/projects/{dd_project['projectId']}/review",
            {"reviewHours": orig_hours},
            token=self.tokens["DD"],
        )
        self.assertEqual(status, 200)
        self.assertIn("reviewHours", body)

        other_project = next((p for p in self.projects if p.get("chiefEditor") not in ("DD", None) and p.get("secondaryChiefEditor") != "DD"), None)
        if other_project:
            forbidden_status, _ = api_call(
                "PUT",
                f"/projects/{other_project['projectId']}/review",
                {"reviewHours": 5.0},
                token=self.tokens["DD"],
            )
            self.assertEqual(forbidden_status, 403)

    def test_03_story3_authentication_and_me_claims(self):
        status, me = api_call("GET", "/auth/me", token=self.tokens["MZ"])
        self.assertEqual(status, 200)
        self.assertEqual(me["initials"], "MZ")
        self.assertEqual(me["role"], "Translator")

        bad_status, _ = api_call("POST", "/auth/login", {"initials": "DI", "password": "wrong"})
        self.assertEqual(bad_status, 401)

    def test_04_story4_translator_live_fuzzy_search(self):
        self.assertGreater(len(self.my_activities), 0)
        target_name = self.my_activities[0]["projectName"][:4]
        status, results = api_call(
            "GET",
            f"/projects/my-activities?search={urllib.parse.quote(target_name)}",
            token=self.tokens["MZ"],
        )
        self.assertEqual(status, 200)
        self.assertGreater(len(results), 0)

    def test_05_story5_daily_log_precision_and_boundaries(self):
        target = next((a for a in self.my_activities if float(a.get("cumulativeProgress", 0)) < 98.0), self.my_activities[0])
        act_id = target["activityId"]
        status, body = api_call(
            "POST",
            f"/activities/{act_id}/daily-logs",
            {"progressPercentage": 0.25, "hoursSpent": 0.5, "notes": "Unit test log"},
            token=self.tokens["MZ"],
        )
        self.assertEqual(status, 200)
        log_id = body["log"]["id"]

        bad_over, _ = api_call(
            "POST",
            f"/activities/{act_id}/daily-logs",
            {"progressPercentage": 100.01, "notes": "Overflow"},
            token=self.tokens["MZ"],
        )
        self.assertEqual(bad_over, 400)

        bad_neg, _ = api_call(
            "POST",
            f"/activities/{act_id}/daily-logs",
            {"progressPercentage": -1.0, "notes": "Negative"},
            token=self.tokens["MZ"],
        )
        self.assertEqual(bad_neg, 400)

        del_status, _ = api_call("DELETE", f"/activities/{act_id}/daily-logs/{log_id}", token=self.tokens["MZ"])
        self.assertEqual(del_status, 200)

    def test_06_story6_weekly_estimations_history_and_validation(self):
        act_id = self.my_activities[0]["activityId"]
        status, body = api_call("GET", f"/activities/{act_id}/weekly-estimations", token=self.tokens["MZ"])
        self.assertEqual(status, 200)
        self.assertIn("estimations", body)
        self.assertIsInstance(body["estimations"], list)

        bad_status, _ = api_call(
            "POST",
            f"/activities/{act_id}/weekly-estimations",
            {"remainingHours": -2.0, "submitForReview": False},
            token=self.tokens["MZ"],
        )
        self.assertEqual(bad_status, 400)

    def test_07_story7_defects_retrieval_and_role_guard(self):
        act_id = self.my_activities[0]["activityId"]
        status, body = api_call("GET", f"/activities/{act_id}/defects", token=self.tokens["MZ"])
        self.assertEqual(status, 200)
        self.assertIn("defects", body)
        self.assertIsInstance(body["defects"], list)

        forbid_status, _ = api_call(
            "POST",
            f"/activities/{act_id}/defects",
            {"errorCategory": "Terminology", "severity": "Minor", "revisionComment": "Unauthorized check"},
            token=self.tokens["MZ"],
        )
        self.assertEqual(forbid_status, 403)

    def test_08_story8_chief_editors_and_review_details(self):
        status, editors = api_call("GET", "/employees/chief-editors", token=self.tokens["DI"])
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(editors), 4)

        dd_proj = next((p for p in self.projects if p.get("chiefEditor") == "DD"), self.projects[0])
        det_status, details = api_call("GET", f"/projects/{dd_proj['projectId']}/review-details", token=self.tokens["DI"])
        self.assertEqual(det_status, 200)
        self.assertIn("projectId", details)

    def test_09_story9_dynamic_workload_recalculation(self):
        setback, eff, rem_pct, rem_hrs = calculate_story9_workload(80.0, ["Critical", "Minor"], "Revision Requested", 28.0)
        self.assertEqual(setback, 25.0)
        self.assertEqual(eff, 55.0)
        self.assertEqual(rem_pct, 45.0)
        self.assertEqual(rem_hrs, 12.5)

        act_id = self.my_activities[0]["activityId"]
        status, payload = api_call("GET", f"/activities/{act_id}/workload", token=self.tokens["MZ"])
        self.assertEqual(status, 200)
        self.assertIn("effectiveProgressPercentage", payload)
        self.assertIn("correctionSetbackPercentage", payload)

    def test_10_story10_automations_alerts_and_unread_count(self):
        status, body = api_call("GET", "/automations/alerts", token=self.tokens["MZ"])
        self.assertEqual(status, 200)
        self.assertIn("alerts", body)
        self.assertIsInstance(body["alerts"], list)

        cnt_status, cnt_body = api_call("GET", "/automations/alerts/unread-count", token=self.tokens["MZ"])
        self.assertEqual(cnt_status, 200)
        self.assertIn("unreadCount", cnt_body)

    def test_11_story11_project_health_velocity_fields(self):
        sample = self.projects[0]
        self.assertIn(sample["healthStatus"], ("On Track", "At Risk", "Delayed", "Completed"))
        self.assertIn("calculatedVelocity", sample)
        self.assertIn("requiredVelocity", sample)

    def test_12_story12_translator_availability_matrix(self):
        status, data = api_call("GET", "/management/translator-availability?days=14", token=self.tokens["DI"])
        self.assertEqual(status, 200)
        self.assertIn("translators", data)
        self.assertGreater(len(data["translators"]), 0)

    def test_13_story13_translator_mistakes_overview(self):
        status, data = api_call("GET", "/management/translator-mistakes", token=self.tokens["DI"])
        self.assertEqual(status, 200)
        self.assertIn("translators", data)

    def test_14_story14_executive_watchlist_and_pin_toggle(self):
        target = self.projects[0]
        orig_pin = bool(target.get("pinned"))
        p_status, p_body = api_call("PATCH", f"/projects/{target['projectId']}/pin", {"pinned": not orig_pin}, token=self.tokens["DI"])
        self.assertEqual(p_status, 200)
        self.assertEqual(p_body["pinned"], not orig_pin)

        # Restore original pin state
        restore_status, _ = api_call("PATCH", f"/projects/{target['projectId']}/pin", {"pinned": orig_pin}, token=self.tokens["DI"])
        self.assertEqual(restore_status, 200)

        w_status, watchlist = api_call("GET", "/projects/executive-watchlist", token=self.tokens["DI"])
        self.assertEqual(w_status, 200)
        self.assertIn("summary", watchlist)
        self.assertIn("projects", watchlist)
        self.assertIsInstance(watchlist["projects"], list)

    def test_15_story15_predictive_delay_detection(self):
        status, data = api_call("GET", "/automations/delay-detection?flaggedOnly=true", token=self.tokens["DI"])
        self.assertEqual(status, 200)
        self.assertIn("flaggedCount", data)
        self.assertIn("activities", data)

    def test_16_story16_task_transfer_validation_and_audit_logs(self):
        status, logs = api_call("GET", "/management/transfer-logs", token=self.tokens["DI"])
        self.assertEqual(status, 200)
        self.assertIsInstance(logs, list)

        bad_status, _ = api_call(
            "POST",
            "/management/transfer-tasks",
            {"fromTranslatorId": 2, "toTranslatorId": 2, "reason": "Same translator validation"},
            token=self.tokens["DI"],
        )
        self.assertEqual(bad_status, 400)

    def test_17_story17_billing_export_and_external_api_key(self):
        status, data = api_call("GET", "/billing/export?format=json", token=self.tokens["DI"])
        self.assertEqual(status, 200)
        self.assertIn("summary", data)
        self.assertIn("projects", data)

        ext_status, ext_data = api_call(
            "GET",
            "/billing/external-invoice-feed?format=json",
            headers={"X-Billing-Api-Key": "easylang-invoice-sync-2026"},
        )
        self.assertEqual(ext_status, 200)
        self.assertIn("projects", ext_data)

        unauth_status, _ = api_call("GET", "/billing/external-invoice-feed?format=json")
        self.assertEqual(unauth_status, 401)


if __name__ == "__main__":
    unittest.main(verbosity=2)
