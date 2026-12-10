"""EEG Screening Lab, SHAP inference, clinician queue, and reporting routes."""

from __future__ import annotations

from datetime import datetime, timezone
import io
import uuid

from flask import Blueprint, g, jsonify, request

import db
from auth import auth_required
from ml.train_models import MODEL_SPECS

screening_bp = Blueprint("screenings", __name__, url_prefix="/api/screenings")


def _risk_from_prob(prob: float, task: str = "bipolar_vs_healthy") -> tuple[str, str]:
    """Return (risk_band, confidence_tier) with task-aware labels."""
    if task == "bipolar_vs_depression":
        if prob >= 0.70:
            return "Elevated Bipolar Profile", "High"
        if prob >= 0.45:
            return "Moderate / Borderline", "Moderate"
        return "Elevated Depressive Profile", "Standard"
    if task == "bipolar_vs_all":
        if prob >= 0.70:
            return "Elevated Bipolar Profile", "High"
        if prob >= 0.45:
            return "Moderate / Borderline", "Moderate"
        return "Within Other Differential", "Standard"
    # Default: bipolar_vs_healthy
    if prob >= 0.70:
        return "Elevated Risk Profile", "High"
    if prob >= 0.45:
        return "Moderate / Borderline", "Moderate"
    return "Low Risk Profile", "Standard"


@screening_bp.get("/samples")
@auth_required()
def list_cohort_samples():
    """Return representative BRMH EEG recordings across cohorts for interactive screening."""
    import pandas as pd
    from ml.dataset_engineering import load_raw_dataframe

    df = load_raw_dataframe()
    specific = df["specific.disorder"].astype(str).str.strip()

    samples = []
    for disorder_name, limit in [
        ("Bipolar disorder", 14),
        ("Healthy control", 14),
        ("Depressive disorder", 8),
    ]:
        sub = df[specific == disorder_name].head(limit)
        for _, row in sub.iterrows():
            no_val = int(row["no."]) if pd.notna(row["no."]) else 0
            ab_alpha = [
                float(row[c]) for c in df.columns
                if c.startswith("AB.C.alpha.") and pd.notna(row[c])
            ]
            ab_theta = [
                float(row[c]) for c in df.columns
                if c.startswith("AB.B.theta.") and pd.notna(row[c])
            ]
            age_val = pd.to_numeric(row["age"], errors="coerce")
            edu_val = pd.to_numeric(row["education"], errors="coerce")
            iq_val = pd.to_numeric(row["IQ"], errors="coerce")
            samples.append({
                "sample_id": f"BRMH-{no_val}",
                "no": no_val,
                "ground_truth": disorder_name,
                "sex": str(row["sex"]).strip() if pd.notna(row["sex"]) else "U",
                "age": round(float(age_val), 1) if pd.notna(age_val) else None,
                "education": round(float(edu_val), 1) if pd.notna(edu_val) else None,
                "iq": round(float(iq_val), 1) if pd.notna(iq_val) else None,
                "mean_alpha": round(sum(ab_alpha) / max(len(ab_alpha), 1), 2),
                "mean_theta": round(sum(ab_theta) / max(len(ab_theta), 1), 2),
            })
    return jsonify({"samples": samples})


@screening_bp.post("/run")
@auth_required()
def run_screening():
    """Run ML screening + all-model consensus + local SHAP explanation + persist to DB."""
    import pandas as pd
    from ml.dataset_engineering import clean_feature_matrix, load_raw_dataframe, load_task_dataset
    from ml.eeg_analysis import compute_row_band_summary
    from ml.explainability import explain_single_prediction
    from ml.train_models import load_trained_pipeline

    data = request.get_json(silent=True) or {}
    task = str(data.get("task", "bipolar_vs_healthy")).strip()
    if task not in ("bipolar_vs_healthy", "bipolar_vs_depression", "bipolar_vs_all"):
        return jsonify({"error": f"Unsupported task: {task}"}), 400

    eeg_only = bool(data.get("eeg_only", False))
    model_key = str(data.get("model_key", "stacking_ensemble")).strip()
    if model_key not in dict(MODEL_SPECS):
        return jsonify({"error": f"Unsupported model_key: {model_key}"}), 400

    sample_id = str(data.get("sample_id", "")).strip()
    patient_id = data.get("patient_id")
    csv_text = data.get("csv_text")
    overrides = data.get("overrides") or {}
    if not isinstance(overrides, dict):
        return jsonify({"error": "overrides must be a JSON object."}), 400

    try:
        patient_id_int = int(patient_id) if patient_id is not None and patient_id != "" else None
    except (TypeError, ValueError):
        return jsonify({"error": "patient_id must be an integer."}), 400

    if patient_id_int is not None and not db.check_exists("patients", "id", patient_id_int):
        return jsonify({"error": f"Patient {patient_id_int} not found."}), 404

    ds = load_task_dataset(task=task, eeg_only=eeg_only)
    raw_df = load_raw_dataframe()

    # Build 1-row feature DataFrame from uploaded CSV text or BRMH sample ID
    row_raw = None
    source_label = sample_id or "Custom Input"
    if csv_text:
        try:
            uploaded_df = pd.read_csv(io.StringIO(str(csv_text)))
            if uploaded_df.empty:
                return jsonify({"error": "Uploaded CSV contains no rows."}), 400
            # Validate that at least 50% of expected feature columns are present
            required_cols = set(ds.feature_names)
            present_cols = set(uploaded_df.columns)
            overlap = required_cols & present_cols
            if len(overlap) < len(required_cols) * 0.5:
                missing_sample = sorted(required_cols - present_cols)[:10]
                return jsonify({
                    "error": (
                        f"CSV is missing too many required feature columns "
                        f"({len(required_cols) - len(overlap)}/{len(required_cols)} missing). "
                        f"First missing: {missing_sample}"
                    )
                }), 400
            cleaned_up = clean_feature_matrix(uploaded_df.iloc[[0]], eeg_only=eeg_only)
            row_df = cleaned_up.reindex(columns=ds.feature_names)
            row_raw = uploaded_df.iloc[0]
            source_label = "Uploaded CSV Sample"
        except Exception as exc:
            return jsonify({"error": f"Unable to parse CSV input: {exc}"}), 400
    else:
        if not sample_id or not sample_id.startswith("BRMH-"):
            sample_id = ds.sample_ids[0]
            source_label = sample_id
        try:
            no_val = int(sample_id.split("-", 1)[1])
            matches = raw_df[raw_df["no."] == no_val]
            if matches.empty:
                return jsonify({"error": f"Sample {sample_id} not found in BRMH dataset."}), 404
            row_raw = matches.iloc[0]
            row_df = clean_feature_matrix(matches.iloc[[0]], eeg_only=eeg_only).reindex(columns=ds.feature_names)
        except ValueError:
            return jsonify({"error": "Invalid sample_id format."}), 400

    # Apply optional interactive parameter adjustments (e.g., age, IQ, band multipliers)
    for col_name, new_val in overrides.items():
        if col_name in row_df.columns and new_val is not None:
            try:
                row_df.loc[row_df.index[0], col_name] = float(new_val)
            except (TypeError, ValueError):
                return jsonify({"error": f"Override for '{col_name}' must be numeric."}), 400

    band_multipliers = data.get("band_multipliers") or {}
    if not isinstance(band_multipliers, dict):
        return jsonify({"error": "band_multipliers must be a JSON object."}), 400

    affected_features: list[str] = []
    non_unit_requested = False
    for band_key, mult in band_multipliers.items():
        try:
            factor = float(mult)
        except (TypeError, ValueError):
            continue
        if abs(factor - 1.0) > 1e-4:
            non_unit_requested = True
            prefix = f"AB.{band_key}."
            for col in row_df.columns:
                if col.startswith(prefix):
                    cur_val = row_df.loc[row_df.index[0], col]
                    if pd.notna(cur_val):
                        row_df.loc[row_df.index[0], col] = cur_val * factor
                        affected_features.append(col)

    # Warn only if a non-1.0 multiplier was requested and matched no features
    band_multiplier_warning = None
    if non_unit_requested and not affected_features:
        band_multiplier_warning = (
            "Band multiplier keys did not match any features in the selected feature subset. "
            "Perturbation had no effect on this model's input."
        )

    # Load primary selected model + run consensus across all 6 models
    primary_pipe, bundle = load_trained_pipeline(model_key, task=task, eeg_only=eeg_only)
    primary_prob = float(primary_pipe.predict_proba(row_df)[0, 1])
    pred_idx = 1 if primary_prob >= 0.5 else 0
    predicted_label = ds.class_names[pred_idx]
    risk_band, confidence_tier = _risk_from_prob(primary_prob, task=task)

    consensus = []
    for m_key, m_name in MODEL_SPECS:
        m_pipe, _ = load_trained_pipeline(m_key, task=task, eeg_only=eeg_only)
        p = float(m_pipe.predict_proba(row_df)[0, 1])
        consensus.append({
            "model_key": m_key,
            "model_name": m_name,
            "bipolar_probability": round(p, 4),
            "predicted_label": ds.class_names[1 if p >= 0.5 else 0],
        })

    # Local SHAP explanation (use XGBoost for fast exact TreeSHAP if Stacking selected, or selected model directly)
    shap_pipe = primary_pipe
    shap_note = f"Local SHAP attributions for {dict(MODEL_SPECS).get(model_key, model_key)}"
    if model_key in ("stacking_ensemble", "svm"):
        shap_pipe, _ = load_trained_pipeline("xgboost", task=task, eeg_only=eeg_only)
        shap_note = (
            "Local TreeSHAP attributions computed via XGBoost base learner "
            "(Stacking/SVM substitution — prediction probability shown is from the primary model). "
            "6-model ensemble consensus also provided."
        )

    local_shap = explain_single_prediction(shap_pipe, row_df, ds.X, top_n=12)
    band_summary = compute_row_band_summary(row_df.iloc[0])

    screening_code = f"SCR-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    ground_truth = (
        str(row_raw["specific.disorder"]).strip()
        if row_raw is not None and "specific.disorder" in row_raw and pd.notna(row_raw["specific.disorder"])
        else None
    )

    snapshot = {
        "ground_truth": ground_truth,
        "consensus": consensus,
        "shap_note": shap_note,
        "eeg_only": eeg_only,
    }

    screening_id = db.next_id("eeg_screenings")
    screening_doc = {
        "id": screening_id,
        "screening_code": screening_code,
        "patient_id": patient_id_int,
        "performed_by_user_id": g.current_user["uid"],
        "source_sample_id": source_label,
        "task_name": task,
        "model_used": model_key,
        "predicted_label": predicted_label,
        "bipolar_probability": round(primary_prob, 4),
        "confidence_tier": confidence_tier,
        "risk_band": risk_band,
        "shap_summary": local_shap,
        "band_summary": band_summary,
        "snapshot": snapshot,
        "clinician_status": "pending_review",
        "clinician_notes": None,
        "reviewed_by_user_id": None,
        "reviewed_at": None,
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
    }
    db.get_collection("eeg_screenings").insert_one(screening_doc)

    response_body = {
        "screening_id": screening_id,
        "screening_code": screening_code,
        "source_sample_id": source_label,
        "ground_truth": ground_truth,
        "task": task,
        "model_used": model_key,
        "model_display": dict(MODEL_SPECS).get(model_key, model_key),
        "predicted_label": predicted_label,
        "bipolar_probability": round(primary_prob, 4),
        "risk_band": risk_band,
        "confidence_tier": confidence_tier,
        "consensus": consensus,
        "local_shap": local_shap,
        "shap_note": shap_note,
        "band_summary": band_summary,
        "model_benchmark": next((m for m in bundle["comparison"] if m["model_key"] == model_key), None),
        "affected_features": affected_features,
    }
    if band_multiplier_warning:
        response_body["band_multiplier_warning"] = band_multiplier_warning

    return jsonify(response_body), 201


@screening_bp.get("")
@auth_required()
def list_screenings():
    role = g.current_user.get("role", "patient")
    uid = g.current_user["uid"]
    query = {"performed_by_user_id": uid} if role == "patient" else {}
    rows = list(db.get_collection("eeg_screenings").find(query, {"_id": 0}).sort("id", -1))

    patient_ids = list({r["patient_id"] for r in rows if r.get("patient_id") is not None})
    user_ids = list({r["performed_by_user_id"] for r in rows if r.get("performed_by_user_id") is not None})

    patient_map = (
        {
            p["id"]: p
            for p in db.get_collection("patients").find(
                {"id": {"$in": patient_ids}},
                {"_id": 0, "id": 1, "full_name": 1, "patient_code": 1, "age": 1, "sex": 1},
            )
        }
        if patient_ids
        else {}
    )
    user_map = (
        {
            u["id"]: u["full_name"]
            for u in db.get_collection("users").find(
                {"id": {"$in": user_ids}},
                {"_id": 0, "id": 1, "full_name": 1},
            )
        }
        if user_ids
        else {}
    )

    for r in rows:
        p = patient_map.get(r.get("patient_id"))
        r["patient_name"] = p["full_name"] if p else None
        r["patient_code"] = p["patient_code"] if p else None
        r["patient_age"] = p["age"] if p else None
        r["patient_sex"] = p["sex"] if p else None
        r["performed_by_name"] = user_map.get(r.get("performed_by_user_id"))

    return jsonify({"screenings": rows})


@screening_bp.get("/<int:screening_id>")
@auth_required()
def get_screening_detail(screening_id: int):
    row = db.get_collection("eeg_screenings").find_one({"id": screening_id}, {"_id": 0})
    if not row:
        return jsonify({"error": "Screening record not found."}), 404

    # Patients can only access their own screenings
    if g.current_user.get("role") == "patient" and row.get("performed_by_user_id") != g.current_user["uid"]:
        return jsonify({"error": "Access denied."}), 403

    patient = (
        db.get_collection("patients").find_one({"id": row["patient_id"]}, {"_id": 0})
        if row.get("patient_id") is not None
        else None
    )
    row["patient_name"] = patient["full_name"] if patient else None
    row["patient_code"] = patient["patient_code"] if patient else None
    row["patient_age"] = patient["age"] if patient else None
    row["patient_sex"] = patient["sex"] if patient else None
    row["education_years"] = patient.get("education_years") if patient else None
    row["iq_score"] = patient.get("iq_score") if patient else None
    row["cohort_group"] = patient.get("cohort_group") if patient else None

    users_col = db.get_collection("users")
    perf_user = (
        users_col.find_one({"id": row["performed_by_user_id"]}, {"_id": 0, "full_name": 1})
        if row.get("performed_by_user_id") is not None
        else None
    )
    rev_user = (
        users_col.find_one({"id": row["reviewed_by_user_id"]}, {"_id": 0, "full_name": 1})
        if row.get("reviewed_by_user_id") is not None
        else None
    )
    row["performed_by_name"] = perf_user["full_name"] if perf_user else None
    row["reviewed_by_name"] = rev_user["full_name"] if rev_user else None

    latest_mdq = None
    if row.get("patient_id") is not None:
        latest_mdq = db.get_collection("mdq_assessments").find_one(
            {"patient_id": row["patient_id"]},
            {"_id": 0},
            sort=[("id", -1)],
        )
    return jsonify({"screening": row, "latest_mdq": latest_mdq})


@screening_bp.patch("/<int:screening_id>/review")
@auth_required(roles=("clinician", "researcher"))
def review_screening(screening_id: int):
    screenings_col = db.get_collection("eeg_screenings")
    if not screenings_col.find_one({"id": screening_id}, {"_id": 1}):
        return jsonify({"error": f"Screening record {screening_id} not found."}), 404

    data = request.get_json(silent=True) or {}
    status = str(data.get("clinician_status", "reviewed")).strip()
    notes = str(data.get("clinician_notes", "")).strip()
    if status not in ("pending_review", "reviewed", "follow_up_recommended"):
        return jsonify({"error": "Invalid clinician_status value."}), 400

    screenings_col.update_one(
        {"id": screening_id},
        {
            "$set": {
                "clinician_status": status,
                "clinician_notes": notes,
                "reviewed_by_user_id": g.current_user["uid"],
                "reviewed_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
            }
        },
    )
    return jsonify({"ok": True, "clinician_status": status, "clinician_notes": notes})
