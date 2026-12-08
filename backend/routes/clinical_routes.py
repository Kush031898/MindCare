"""Clinical modules: Patient roster, MDQ screening assessment, and Daily Mood Tracker (MongoDB)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import math
import uuid

from flask import Blueprint, g, jsonify, request

import db
from auth import auth_required

clinical_bp = Blueprint("clinical", __name__, url_prefix="/api")

# Paraphrased clinical domains reflecting the Mood Disorder Questionnaire (MDQ) structure
MDQ_DOMAINS = [
    {"id": 1, "domain": "Hyperthymic / Elevated Mood", "prompt": "Experienced periods of feeling unusually elated, hyper-energetic, or noticeably out of character to others"},
    {"id": 2, "domain": "Marked Irritability", "prompt": "Felt unusually irritable, short-tempered, or quick to confront others without typical triggers"},
    {"id": 3, "domain": "Inflated Self-Confidence", "prompt": "Felt markedly more self-assured, capable, or grandly optimistic than your usual baseline"},
    {"id": 4, "domain": "Reduced Sleep Need", "prompt": "Slept noticeably fewer hours than normal while still feeling rested and energized"},
    {"id": 5, "domain": "Pressured Speech", "prompt": "Spoke much faster, louder, or more continuously than usual, making it difficult for others to interrupt"},
    {"id": 6, "domain": "Racing Thoughts", "prompt": "Experienced thoughts moving rapidly or jumping quickly between ideas so your mind felt hard to slow down"},
    {"id": 7, "domain": "Heightened Distractibility", "prompt": "Became easily pulled off-task by minor external stimuli, making sustained focus difficult"},
    {"id": 8, "domain": "Increased Energy", "prompt": "Had bursts of physical or mental energy that far exceeded your typical daily baseline"},
    {"id": 9, "domain": "Increased Goal-Directed Activity", "prompt": "Took on significantly more projects, tasks, or social commitments simultaneously than usual"},
    {"id": 10, "domain": "Increased Sociability", "prompt": "Became unusually outgoing, talkative, or assertive in reaching out to friends, colleagues, or strangers"},
    {"id": 11, "domain": "Heightened Drive / Interest", "prompt": "Noticed an unusual surge in drive, sensory interest, or romantic/social pursuit compared to baseline"},
    {"id": 12, "domain": "Unusual or Risky Decisions", "prompt": "Engaged in uncharacteristically impulsive, risky, or out-of-character activities"},
    {"id": 13, "domain": "Impulsive Spending", "prompt": "Spent money impulsively or made financial commitments that later caused strain or regret"},
]


def _patient_lookup_map(patient_ids: list[int]) -> dict[int, dict]:
    if not patient_ids:
        return {}
    docs = db.get_collection("patients").find(
        {"id": {"$in": list(set(patient_ids))}},
        {"_id": 0, "id": 1, "full_name": 1, "patient_code": 1},
    )
    return {d["id"]: d for d in docs}


@clinical_bp.get("/patients")
@auth_required()
def list_patients():
    role = g.current_user.get("role", "patient")
    uid = g.current_user["uid"]
    patients_col = db.get_collection("patients")
    screenings_col = db.get_collection("eeg_screenings")

    query: dict = {}
    if role == "patient":
        user_doc = db.get_collection("users").find_one({"id": uid}, {"_id": 0, "full_name": 1})
        if not user_doc:
            return jsonify({"patients": []})
        query = {"full_name": user_doc["full_name"]}

    patients = list(patients_col.find(query, {"_id": 0}).sort("id", 1))
    pids = [p["id"] for p in patients]
    stats_map: dict[int, dict] = {}
    if pids:
        agg = screenings_col.aggregate([
            {"$match": {"patient_id": {"$in": pids}}},
            {"$group": {
                "_id": "$patient_id",
                "screening_count": {"$sum": 1},
                "last_screening_at": {"$max": "$created_at"},
            }},
        ])
        stats_map = {row["_id"]: row for row in agg}

    for p in patients:
        st = stats_map.get(p["id"], {})
        p["screening_count"] = st.get("screening_count", 0)
        p["last_screening_at"] = st.get("last_screening_at")

    return jsonify({"patients": patients})


@clinical_bp.post("/patients")
@auth_required(roles=("clinician", "researcher"))
def create_patient():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    if not full_name:
        return jsonify({"error": "Patient full_name is required."}), 400

    try:
        age = int(data.get("age", 30))
    except (TypeError, ValueError):
        return jsonify({"error": "age must be an integer."}), 400
    if age < 1 or age > 120:
        return jsonify({"error": "age must be between 1 and 120."}), 400

    sex = str(data.get("sex", "F")).strip().upper()
    if sex not in ("M", "F"):
        sex = "F"

    try:
        education_years = float(data["education_years"]) if data.get("education_years") is not None else 14.0
    except (TypeError, ValueError):
        return jsonify({"error": "education_years must be a number."}), 400

    try:
        iq_score = float(data["iq_score"]) if data.get("iq_score") is not None else 105.0
    except (TypeError, ValueError):
        return jsonify({"error": "iq_score must be a number."}), 400

    pid = db.next_id("patients")
    patient_doc = {
        "id": pid,
        "patient_code": f"MC-{uuid.uuid4().hex[:4].upper()}",
        "full_name": full_name,
        "age": age,
        "sex": sex,
        "education_years": education_years,
        "iq_score": iq_score,
        "cohort_group": str(data.get("cohort_group", "Screening Queue")).strip(),
        "assigned_clinician_id": g.current_user["uid"],
        "notes": str(data.get("notes", "")).strip(),
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
    }
    db.get_collection("patients").insert_one(patient_doc)
    patient_doc.pop("_id", None)
    return jsonify({"patient": patient_doc}), 201


@clinical_bp.get("/mdq")
@auth_required()
def get_mdq():
    role = g.current_user.get("role", "patient")
    uid = g.current_user["uid"]
    query = {"user_id": uid} if role == "patient" else {}

    rows = list(db.get_collection("mdq_assessments").find(query, {"_id": 0}).sort("id", -1))
    p_map = _patient_lookup_map([r["patient_id"] for r in rows if r.get("patient_id") is not None])
    for r in rows:
        p = p_map.get(r.get("patient_id"))
        r["patient_name"] = p["full_name"] if p else None
        r["patient_code"] = p["patient_code"] if p else None
        if "q1_items" not in r:
            r["q1_items"] = []

    return jsonify({"domains": MDQ_DOMAINS, "assessments": rows})


@clinical_bp.post("/mdq")
@auth_required()
def submit_mdq():
    data = request.get_json(silent=True) or {}
    items = data.get("q1_items", [])
    if not isinstance(items, list) or len(items) != 13:
        return jsonify({"error": "q1_items must be a list of 13 boolean responses."}), 400

    bool_items = [bool(x) for x in items]
    symptom_count = sum(1 for x in bool_items if x)
    same_period = bool(data.get("q2_same_period", False))
    impairment = str(data.get("q3_impairment_level", "no_problem")).strip()
    if impairment not in ("no_problem", "minor", "moderate", "serious"):
        impairment = "no_problem"

    # Standard MDQ positive screen logic: >= 7 symptoms AND clustered in same period AND moderate/serious impairment
    screen_positive = symptom_count >= 7 and same_period and impairment in ("moderate", "serious")
    if screen_positive:
        interpretation = "Positive MDQ Screen (>=7 clustered symptoms with moderate/serious functional impact)"
    elif symptom_count >= 7:
        interpretation = "Subthreshold MDQ Screen (>=7 items endorsed without full clustering/impairment criteria)"
    else:
        interpretation = "Negative MDQ Screen (below 7-item symptom threshold)"

    patient_id = data.get("patient_id")
    try:
        patient_id_int = int(patient_id) if patient_id is not None and patient_id != "" else None
    except (TypeError, ValueError):
        return jsonify({"error": "patient_id must be an integer."}), 400

    if patient_id_int is not None and not db.check_exists("patients", "id", patient_id_int):
        return jsonify({"error": f"Patient {patient_id_int} not found."}), 404

    aid = db.next_id("mdq_assessments")
    doc = {
        "id": aid,
        "patient_id": patient_id_int,
        "user_id": g.current_user["uid"],
        "q1_items": bool_items,
        "symptom_count": symptom_count,
        "q2_same_period": 1 if same_period else 0,
        "q3_impairment_level": impairment,
        "screen_positive": 1 if screen_positive else 0,
        "interpretation": interpretation,
        "notes": str(data.get("notes", "")).strip(),
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
    }
    db.get_collection("mdq_assessments").insert_one(doc)
    doc.pop("_id", None)
    return jsonify({"assessment": doc}), 201


@clinical_bp.get("/mood")
@auth_required()
def get_mood_logs():
    role = g.current_user.get("role", "patient")
    uid = g.current_user["uid"]
    patient_id = request.args.get("patient_id")

    if role == "patient":
        query: dict = {"user_id": uid}
    elif patient_id:
        try:
            patient_id_int = int(patient_id)
        except (TypeError, ValueError):
            return jsonify({"error": "patient_id must be an integer."}), 400
        query = {"patient_id": patient_id_int}
    else:
        query = {}

    logs = list(
        db.get_collection("mood_logs")
        .find(query, {"_id": 0})
        .sort([("log_date", 1), ("id", 1)])
    )
    p_map = _patient_lookup_map([r["patient_id"] for r in logs if r.get("patient_id") is not None])
    for r in logs:
        p = p_map.get(r.get("patient_id"))
        r["patient_name"] = p["full_name"] if p else None
        r["patient_code"] = p["patient_code"] if p else None

    analytics = _compute_mood_analytics(logs)
    return jsonify({"logs": logs, "analytics": analytics})


@clinical_bp.post("/mood")
@auth_required()
def add_mood_log():
    data = request.get_json(silent=True) or {}
    log_date = str(data.get("log_date") or date.today().isoformat()).strip()
    try:
        date.fromisoformat(log_date)
    except ValueError:
        return jsonify({"error": "log_date must be a valid YYYY-MM-DD date."}), 400

    try:
        mood_score = max(1, min(10, int(data.get("mood_score", 5))))
        energy_level = max(1, min(10, int(data.get("energy_level", 5))))
        irritability = max(1, min(10, int(data.get("irritability", 2))))
        anxiety_level = max(1, min(10, int(data.get("anxiety_level", 2))))
    except (TypeError, ValueError) as exc:
        return jsonify({"error": f"Integer field parse error: {exc}"}), 400

    try:
        sleep_hours = max(0.0, min(16.0, float(data.get("sleep_hours", 7.0))))
    except (TypeError, ValueError) as exc:
        return jsonify({"error": f"sleep_hours must be a number: {exc}"}), 400

    med_adherence = 1 if bool(data.get("medication_adherence", True)) else 0
    patient_id = data.get("patient_id")
    try:
        patient_id_int = int(patient_id) if patient_id is not None and patient_id != "" else None
    except (TypeError, ValueError):
        return jsonify({"error": "patient_id must be an integer."}), 400

    if patient_id_int is not None and not db.check_exists("patients", "id", patient_id_int):
        return jsonify({"error": f"Patient {patient_id_int} not found."}), 404

    mid = db.next_id("mood_logs")
    doc = {
        "id": mid,
        "patient_id": patient_id_int,
        "user_id": g.current_user["uid"],
        "log_date": log_date,
        "mood_score": mood_score,
        "energy_level": energy_level,
        "sleep_hours": sleep_hours,
        "irritability": irritability,
        "anxiety_level": anxiety_level,
        "medication_adherence": med_adherence,
        "notes": str(data.get("notes", "")).strip(),
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
    }
    db.get_collection("mood_logs").insert_one(doc)
    doc.pop("_id", None)
    return jsonify({"log": doc}), 201


def _compute_mood_analytics(logs: list[dict]) -> dict:
    if not logs:
        return {
            "total_entries": 0,
            "avg_mood": 0.0,
            "avg_energy": 0.0,
            "avg_sleep": 0.0,
            "mood_volatility": 0.0,
            "sleep_mood_correlation": 0.0,
            "alerts": [],
        }

    moods = [float(r["mood_score"]) for r in logs]
    energies = [float(r["energy_level"]) for r in logs]
    sleeps = [float(r["sleep_hours"]) for r in logs]
    n = len(logs)

    mean_m = sum(moods) / n
    mean_e = sum(energies) / n
    mean_s = sum(sleeps) / n
    volatility = math.sqrt(sum((x - mean_m) ** 2 for x in moods) / max(n - 1, 1)) if n > 1 else 0.0

    # Pearson correlation between sleep hours and same-day mood
    corr = 0.0
    if n >= 3:
        num = sum((s - mean_s) * (m - mean_m) for s, m in zip(sleeps, moods))
        den = math.sqrt(sum((s - mean_s) ** 2 for s in sleeps) * sum((m - mean_m) ** 2 for m in moods))
        if den > 1e-9:
            corr = num / den

    # Use calendar-based 7-day window (not just last 7 rows)
    cutoff = (date.today() - timedelta(days=7)).isoformat()
    recent = [r for r in logs if str(r.get("log_date", "")) >= cutoff]

    alerts = []
    short_sleep_high_energy = sum(1 for r in recent if r["sleep_hours"] < 5.5 and r["energy_level"] >= 7)
    if short_sleep_high_energy >= 2:
        alerts.append("Pattern alert: Reduced sleep (<5.5h) paired with elevated energy (>=7/10) observed on multiple recent days.")
    if volatility >= 1.4:
        alerts.append(f"Elevated mood amplitude variability (SD = {volatility:.2f} points across logged days).")
    low_mood_days = sum(1 for r in recent if r["mood_score"] <= 4)
    if low_mood_days >= 2:
        alerts.append("Recent depressive dip noted (mood <= 4/10 on 2+ days in recent 7-day window).")

    return {
        "total_entries": n,
        "avg_mood": round(mean_m, 2),
        "avg_energy": round(mean_e, 2),
        "avg_sleep": round(mean_s, 2),
        "mood_volatility": round(volatility, 2),
        "sleep_mood_correlation": round(corr, 3),
        "alerts": alerts,
    }
