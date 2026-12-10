"""Automated integration tests for MindCare AI Flask API and ML/SHAP pipeline."""

from __future__ import annotations

import os
from pathlib import Path
import sys
import unittest
import uuid

PROJECT_ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = PROJECT_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

_TEST_DB_NAME = f"mindcare_ai_test_{uuid.uuid4().hex[:8]}"
os.environ["MONGO_DB_NAME"] = _TEST_DB_NAME

from app import create_app


class MindCareIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(pretrain_on_start=True)
        cls.client = cls.app.test_client()
        login_res = cls.client.post(
            "/api/auth/login",
            json={"email": "clinician@mindcare.org", "password": "Clinician#2026"},
        )
        assert login_res.status_code == 200, login_res.get_json()
        cls.headers = {"Authorization": f"Bearer {login_res.get_json()['token']}"}

        patient_login = cls.client.post(
            "/api/auth/login",
            json={"email": "patient@mindcare.org", "password": "Patient#2026"},
        )
        assert patient_login.status_code == 200, patient_login.get_json()
        cls.patient_headers = {"Authorization": f"Bearer {patient_login.get_json()['token']}"}

    @classmethod
    def tearDownClass(cls):
        import db
        db.get_client().drop_database(_TEST_DB_NAME)
        db.close_client()

    def test_health_and_overview(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        ov = self.client.get("/api/overview", headers=self.headers)
        self.assertEqual(ov.status_code, 200)
        data = ov.get_json()
        self.assertEqual(data["dataset"]["bipolar_count"], 67)
        self.assertEqual(data["dataset"]["healthy_count"], 95)

    def test_eda_band_power_coherence_and_pca(self):
        eda = self.client.get("/api/eda", headers=self.headers)
        self.assertEqual(eda.status_code, 200)
        self.assertEqual(eda.get_json()["ab_feature_count"], 114)

        bp = self.client.get("/api/eeg/band-power", headers=self.headers)
        self.assertEqual(bp.status_code, 200)
        self.assertEqual(len(bp.get_json()["electrodes"]), 19)

        coh = self.client.get("/api/eeg/coherence?band=C.alpha", headers=self.headers)
        self.assertEqual(coh.status_code, 200)
        self.assertEqual(len(coh.get_json()["bipolar_matrix"]), 19)

        pca = self.client.get("/api/features/pca?top_k=30", headers=self.headers)
        self.assertEqual(pca.status_code, 200)
        self.assertEqual(pca.get_json()["selected_k"], 30)

    def test_models_comparison_contains_all_six(self):
        res = self.client.get("/api/models/comparison", headers=self.headers)
        self.assertEqual(res.status_code, 200)
        names = {m["model_key"] for m in res.get_json()["comparison"]}
        self.assertEqual(
            names,
            {"decision_tree", "logistic_regression", "svm", "random_forest", "xgboost", "stacking_ensemble"},
        )

    def test_run_screening_and_clinician_review(self):
        samples_res = self.client.get("/api/screenings/samples", headers=self.headers)
        sample_id = samples_res.get_json()["samples"][0]["sample_id"]
        run_res = self.client.post(
            "/api/screenings/run",
            headers=self.headers,
            json={"sample_id": sample_id, "patient_id": 1, "model_key": "stacking_ensemble"},
        )
        self.assertEqual(run_res.status_code, 201)
        payload = run_res.get_json()
        self.assertEqual(len(payload["consensus"]), 6)
        self.assertGreater(len(payload["local_shap"]["top_contributions"]), 0)

        rev = self.client.patch(
            f"/api/screenings/{payload['screening_id']}/review",
            headers=self.headers,
            json={"clinician_status": "reviewed", "clinician_notes": "Verified in automated test."},
        )
        self.assertEqual(rev.status_code, 200)

    def test_mdq_and_mood_logs(self):
        mdq_res = self.client.post(
            "/api/mdq",
            headers=self.headers,
            json={
                "patient_id": 1,
                "q1_items": [True] * 8 + [False] * 5,
                "q2_same_period": True,
                "q3_impairment_level": "moderate",
                "notes": "Test MDQ entry",
            },
        )
        self.assertEqual(mdq_res.status_code, 201)
        self.assertEqual(mdq_res.get_json()["assessment"]["screen_positive"], 1)

        mood_res = self.client.post(
            "/api/mood",
            headers=self.headers,
            json={"patient_id": 1, "mood_score": 6, "energy_level": 6, "sleep_hours": 7.5},
        )
        self.assertEqual(mood_res.status_code, 201)

    def test_validation_and_role_guards(self):
        # Invalid task / model / patient_id should return 400 or 404, not 500
        bad_task = self.client.get("/api/models/comparison?task=invalid_task", headers=self.headers)
        self.assertEqual(bad_task.status_code, 400)

        bad_model = self.client.post(
            "/api/screenings/run",
            headers=self.headers,
            json={"model_key": "nonexistent_model"},
        )
        self.assertEqual(bad_model.status_code, 400)

        missing_patient = self.client.post(
            "/api/screenings/run",
            headers=self.headers,
            json={"patient_id": 99999, "model_key": "xgboost"},
        )
        self.assertEqual(missing_patient.status_code, 404)

        bad_date = self.client.post(
            "/api/mood",
            headers=self.headers,
            json={"log_date": "not-a-date", "mood_score": 5},
        )
        self.assertEqual(bad_date.status_code, 400)

        # Patient cannot trigger model retrain or check retrain status
        retrain_denied = self.client.get("/api/models/retrain/status", headers=self.patient_headers)
        self.assertEqual(retrain_denied.status_code, 403)

        retrain_status = self.client.get("/api/models/retrain/status", headers=self.headers)
        self.assertEqual(retrain_status.status_code, 200)
        self.assertIn("status", retrain_status.get_json())

        # Registration supports clinician, researcher, and patient roles (with fallback to patient for unknown roles)
        reg = self.client.post(
            "/api/auth/register",
            json={
                "full_name": "Test Clinician",
                "email": "test.clinician2026@gmail.com",
                "password": "Password123",
                "role": "clinician",
            },
        )
        self.assertEqual(reg.status_code, 201)
        self.assertEqual(reg.get_json()["user"]["role"], "clinician")

        reg_fallback = self.client.post(
            "/api/auth/register",
            json={
                "full_name": "Test Fallback",
                "email": "test.fallback2026@gmail.com",
                "password": "Password123",
                "role": "admin",
                "department": "Neuropsychiatry Unit",
            },
        )
        self.assertEqual(reg_fallback.status_code, 201)
        self.assertEqual(reg_fallback.get_json()["user"]["role"], "patient")
        self.assertIsNone(reg_fallback.get_json()["user"]["department"])

        # Strict email / Gmail & DNS MX validation guards (blocks false/fake/typo/disposable emails)
        for bad_email in (
            "notanemail",
            "a..b@gmail.com",
            "sampleuser@gmial.com",
            "abc@gmail.com",
            "aaaaaa@gmail.com",
            "bad_user@gmail.com",
            "tester@mailinator.com",
            "fakeuser@example.com",
            "someone@nonexistent-fake-domain-xyz987.com",
        ):
            bad_reg = self.client.post(
                "/api/auth/register",
                json={
                    "full_name": "Invalid Email",
                    "email": bad_email,
                    "password": "Password123",
                    "role": "patient",
                },
            )
            self.assertEqual(bad_reg.status_code, 400, f"Expected 400 for {bad_email}")


if __name__ == "__main__":
    unittest.main()
