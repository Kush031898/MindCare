"""EEG analytics, EDA, connectivity, PCA, and ML benchmark routes."""

from __future__ import annotations

import threading
from functools import lru_cache

from flask import Blueprint, g, jsonify, request

import db
from auth import auth_required
from ml.train_models import load_or_train_suite

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api")

VALID_TASKS = ("bipolar_vs_healthy", "bipolar_vs_depression", "bipolar_vs_all")

# Background retrain state
_retrain_lock = threading.Lock()
_retrain_status: dict = {"status": "idle", "task": None, "eeg_only": False, "error": None}


def _parse_bool(val, default: bool = False) -> bool:
    if isinstance(val, bool):
        return val
    if val is None:
        return default
    return str(val).strip().lower() in ("true", "1", "yes")


@lru_cache(maxsize=4)
def _cached_eda():
    from ml.dataset_engineering import compute_eda_summary

    return compute_eda_summary()


@lru_cache(maxsize=12)
def _cached_band_power(sample_id: str):
    from ml.eeg_analysis import compute_band_power_analysis

    return compute_band_power_analysis(sample_id=sample_id or None)


@lru_cache(maxsize=18)
def _cached_coherence(band_key: str, sample_id: str):
    from ml.connectivity_analysis import compute_coherence_analysis

    return compute_coherence_analysis(band_key=band_key, sample_id=sample_id or None)


@lru_cache(maxsize=12)
def _cached_pca(task: str, eeg_only: bool, top_k: int):
    from ml.feature_engineering import compute_feature_and_pca_analysis

    return compute_feature_and_pca_analysis(task=task, eeg_only=eeg_only, top_k=top_k)


@analytics_bp.get("/overview")
@auth_required()
def overview():
    eda = _cached_eda()
    suite = load_or_train_suite(task="bipolar_vs_healthy", eeg_only=False)
    role = g.current_user.get("role", "patient")
    uid = g.current_user["uid"]

    users_col = db.get_collection("users")
    patients_col = db.get_collection("patients")
    screenings_col = db.get_collection("eeg_screenings")
    mdq_col = db.get_collection("mdq_assessments")
    mood_col = db.get_collection("mood_logs")

    if role == "patient":
        screenings_cnt = screenings_col.count_documents({"performed_by_user_id": uid})
        pending_cnt = screenings_col.count_documents({"performed_by_user_id": uid, "clinician_status": "pending_review"})
        user_doc = users_col.find_one({"id": uid}, {"_id": 0, "full_name": 1})
        patients_cnt = patients_col.count_documents({"full_name": user_doc["full_name"]}) if user_doc else 0
        mdq_cnt = mdq_col.count_documents({"user_id": uid})
        mood_cnt = mood_col.count_documents({"user_id": uid})
        recent_cursor = screenings_col.find(
            {"performed_by_user_id": uid},
            {
                "_id": 0,
                "id": 1,
                "screening_code": 1,
                "patient_id": 1,
                "model_used": 1,
                "predicted_label": 1,
                "bipolar_probability": 1,
                "risk_band": 1,
                "clinician_status": 1,
                "created_at": 1,
            },
        ).sort("id", -1).limit(5)
    else:
        screenings_cnt = screenings_col.count_documents({})
        pending_cnt = screenings_col.count_documents({"clinician_status": "pending_review"})
        patients_cnt = patients_col.count_documents({})
        mdq_cnt = mdq_col.count_documents({})
        mood_cnt = mood_col.count_documents({})
        recent_cursor = screenings_col.find(
            {},
            {
                "_id": 0,
                "id": 1,
                "screening_code": 1,
                "patient_id": 1,
                "model_used": 1,
                "predicted_label": 1,
                "bipolar_probability": 1,
                "risk_band": 1,
                "clinician_status": 1,
                "created_at": 1,
            },
        ).sort("id", -1).limit(5)

    recent_screenings = list(recent_cursor)
    patient_ids = [s["patient_id"] for s in recent_screenings if s.get("patient_id") is not None]
    patient_map = (
        {
            p["id"]: p
            for p in patients_col.find({"id": {"$in": patient_ids}}, {"_id": 0, "id": 1, "full_name": 1, "patient_code": 1})
        }
        if patient_ids
        else {}
    )
    for s in recent_screenings:
        p = patient_map.get(s.get("patient_id"))
        s["patient_name"] = p["full_name"] if p else None
        s["patient_code"] = p["patient_code"] if p else None

    return jsonify({
        "db_backend": db.ACTIVE_BACKEND,
        "dataset": {
            "name": eda["dataset_name"],
            "total_records": eda["total_records"],
            "usable_features": eda["usable_features"],
            "bipolar_count": eda["bipolar_count"],
            "healthy_count": eda["healthy_count"],
            "depression_count": eda["depression_count"],
        },
        "best_model": suite["comparison"][0],
        "stacking_model": next((m for m in suite["comparison"] if m["model_key"] == "stacking_ensemble"), suite["comparison"][0]),
        "counts": {
            "patients": patients_cnt,
            "screenings": screenings_cnt,
            "pending_reviews": pending_cnt,
            "mdq_assessments": mdq_cnt,
            "mood_logs": mood_cnt,
        },
        "recent_screenings": recent_screenings,
    })


@analytics_bp.get("/eda")
@auth_required()
def get_eda():
    return jsonify(_cached_eda())


@analytics_bp.get("/eeg/band-power")
@auth_required()
def get_band_power():
    sample_id = request.args.get("sample_id", "").strip()
    return jsonify(_cached_band_power(sample_id))


@analytics_bp.get("/eeg/coherence")
@auth_required()
def get_coherence():
    band = request.args.get("band", "C.alpha").strip()
    sample_id = request.args.get("sample_id", "").strip()
    return jsonify(_cached_coherence(band, sample_id))


@analytics_bp.get("/features/pca")
@auth_required()
def get_pca():
    task = request.args.get("task", "bipolar_vs_healthy").strip()
    if task not in VALID_TASKS:
        return jsonify({"error": f"Unsupported task: {task}"}), 400
    eeg_only = _parse_bool(request.args.get("eeg_only", "false"))
    try:
        top_k = max(10, min(100, int(request.args.get("top_k", "30"))))
    except (TypeError, ValueError):
        top_k = 30
    return jsonify(_cached_pca(task, eeg_only, top_k))


@analytics_bp.get("/models/comparison")
@auth_required()
def get_model_comparison():
    task = request.args.get("task", "bipolar_vs_healthy").strip()
    if task not in VALID_TASKS:
        return jsonify({"error": f"Unsupported task: {task}"}), 400
    eeg_only = _parse_bool(request.args.get("eeg_only", "false"))
    return jsonify(load_or_train_suite(task=task, eeg_only=eeg_only))


def _retrain_worker(task: str, eeg_only: bool, k_features: int) -> None:
    """Background thread target for model retraining."""
    global _retrain_status
    try:
        from ml.train_models import train_and_evaluate_suite

        train_and_evaluate_suite(task=task, eeg_only=eeg_only, k_features=k_features)
        with _retrain_lock:
            _retrain_status = {"status": "completed", "task": task, "eeg_only": eeg_only, "error": None}
    except Exception as exc:
        with _retrain_lock:
            _retrain_status = {"status": "failed", "task": task, "eeg_only": eeg_only, "error": str(exc)}


@analytics_bp.post("/models/retrain")
@auth_required(roles=("clinician", "researcher"))
def retrain_models():
    global _retrain_status
    data = request.get_json(silent=True) or {}
    task = str(data.get("task", "bipolar_vs_healthy")).strip()
    if task not in VALID_TASKS:
        return jsonify({"error": f"Unsupported task: {task}"}), 400
    eeg_only = _parse_bool(data.get("eeg_only", False))
    try:
        k_features = max(15, min(100, int(data.get("k_features", 45))))
    except (TypeError, ValueError):
        k_features = 45

    with _retrain_lock:
        if _retrain_status.get("status") == "running":
            return jsonify({"status": "training_already_running", "task": _retrain_status.get("task")}), 409
        _retrain_status = {"status": "running", "task": task, "eeg_only": eeg_only, "error": None}

    t = threading.Thread(target=_retrain_worker, args=(task, eeg_only, k_features), daemon=True)
    t.start()
    return jsonify({"status": "training_started", "task": task, "eeg_only": eeg_only, "k_features": k_features}), 202


@analytics_bp.get("/models/retrain/status")
@auth_required(roles=("clinician", "researcher"))
def retrain_status():
    with _retrain_lock:
        return jsonify(dict(_retrain_status))
