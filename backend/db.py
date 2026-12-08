"""MongoDB database layer using PyMongo with atomic integer IDs, indexes, and clinical seed data."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import threading
from typing import Any

from pymongo import ASCENDING, DESCENDING, MongoClient, ReturnDocument
from pymongo.collection import Collection
from pymongo.database import Database

from auth import hash_password
from config import MONGO_DB_NAME, MONGO_URI

ACTIVE_BACKEND = "mongodb"

_client_lock = threading.Lock()
_client: MongoClient | None = None
_initialized_dbs: set[str] = set()


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def get_client() -> MongoClient:
    """Return a singleton thread-safe PyMongo client."""
    global _client
    with _client_lock:
        if _client is None:
            _client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
        return _client


def get_db(db_name: str | None = None) -> Database:
    """Return the active MongoDB database instance."""
    target_name = db_name or MONGO_DB_NAME
    return get_client()[target_name]


def get_collection(name: str, db_name: str | None = None) -> Collection:
    """Return a MongoDB collection from the active database."""
    return get_db(db_name)[name]


def close_client() -> None:
    """Close the MongoDB client (used in test teardown or shutdown)."""
    global _client
    with _client_lock:
        if _client is not None:
            _client.close()
            _client = None
        _initialized_dbs.clear()


def next_id(collection_name: str) -> int:
    """Atomically increment and return the next integer ID for a collection."""
    doc = get_collection("counters").find_one_and_update(
        {"_id": collection_name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return int(doc["seq"])


def check_exists(collection_name: str, field: str, value: Any) -> bool:
    """Return True if at least one document matches field == value."""
    return get_collection(collection_name).find_one({field: value}, {"_id": 1}) is not None


def _ensure_indexes(database: Database) -> None:
    database["users"].create_index([("id", ASCENDING)], unique=True)
    database["users"].create_index([("email", ASCENDING)], unique=True)

    database["patients"].create_index([("id", ASCENDING)], unique=True)
    database["patients"].create_index([("patient_code", ASCENDING)], unique=True)

    database["eeg_screenings"].create_index([("id", ASCENDING)], unique=True)
    database["eeg_screenings"].create_index([("screening_code", ASCENDING)], unique=True)
    database["eeg_screenings"].create_index([("patient_id", ASCENDING)])
    database["eeg_screenings"].create_index([("performed_by_user_id", ASCENDING)])
    database["eeg_screenings"].create_index([("clinician_status", ASCENDING)])

    database["mdq_assessments"].create_index([("id", ASCENDING)], unique=True)
    database["mdq_assessments"].create_index([("patient_id", ASCENDING)])
    database["mdq_assessments"].create_index([("user_id", ASCENDING)])

    database["mood_logs"].create_index([("id", ASCENDING)], unique=True)
    database["mood_logs"].create_index([("patient_id", ASCENDING), ("log_date", ASCENDING)])
    database["mood_logs"].create_index([("user_id", ASCENDING), ("log_date", ASCENDING)])
    database["mood_logs"].create_index([("id", DESCENDING)])


def init_db() -> str:
    """Verify MongoDB connectivity, ensure indexes, and seed initial demo data once."""
    client = get_client()
    client.admin.command("ping")
    database = get_db()

    with _client_lock:
        if MONGO_DB_NAME not in _initialized_dbs:
            _ensure_indexes(database)
            _initialized_dbs.add(MONGO_DB_NAME)

    _seed_initial_records()
    return ACTIVE_BACKEND


def _seed_initial_records() -> None:
    users_col = get_collection("users")
    if users_col.count_documents({}, limit=1) > 0:
        return

    now_str = _utc_now_iso()

    clinician_id = next_id("users")
    users_col.insert_one({
        "id": clinician_id,
        "full_name": "Dr. Ananya Rao",
        "email": "clinician@mindcare.org",
        "password_hash": hash_password("Clinician#2026"),
        "role": "clinician",
        "department": "Neuropsychiatry & QEEG Unit",
        "created_at": now_str,
    })

    researcher_id = next_id("users")
    users_col.insert_one({
        "id": researcher_id,
        "full_name": "Rohan Kulkarni",
        "email": "researcher@mindcare.org",
        "password_hash": hash_password("Research#2026"),
        "role": "researcher",
        "department": "Computational Neuroscience Lab",
        "created_at": now_str,
    })

    patient_user_id = next_id("users")
    users_col.insert_one({
        "id": patient_user_id,
        "full_name": "Meera Deshmukh",
        "email": "patient@mindcare.org",
        "password_hash": hash_password("Patient#2026"),
        "role": "patient",
        "department": "Outpatient Monitoring",
        "created_at": now_str,
    })

    patients_col = get_collection("patients")
    patients_seed = [
        ("MC-1042", "Meera Deshmukh", 29, "F", 16.0, 112.0, "Outpatient Follow-up", clinician_id, "Referred for longitudinal mood tracking and resting-state EEG baseline."),
        ("MC-1043", "Arjun Nair", 34, "M", 15.0, 108.0, "Screening Queue", clinician_id, "Episodic sleep reduction and elevated energy reported over 3 weeks."),
        ("MC-1044", "Kavita Sharma", 41, "F", 14.0, 104.0, "Healthy Control Reference", clinician_id, "Normative control participant with no prior mood disorder history."),
        ("MC-1045", "Siddharth Verma", 26, "M", 16.0, 116.0, "Screening Queue", clinician_id, "Differential evaluation requested against unipolar depressive symptoms."),
    ]
    patient_ids: list[int] = []
    for code, name, age, sex, edu, iq, cohort, cid, notes in patients_seed:
        pid = next_id("patients")
        patients_col.insert_one({
            "id": pid,
            "patient_code": code,
            "full_name": name,
            "age": age,
            "sex": sex,
            "education_years": edu,
            "iq_score": iq,
            "cohort_group": cohort,
            "assigned_clinician_id": cid,
            "notes": notes,
            "created_at": now_str,
        })
        patient_ids.append(pid)

    mdq_col = get_collection("mdq_assessments")
    q1_pos = [True, True, False, True, True, True, True, False, True, True, True, False, False]
    mdq_col.insert_one({
        "id": next_id("mdq_assessments"),
        "patient_id": patient_ids[1],
        "user_id": clinician_id,
        "q1_items": q1_pos,
        "symptom_count": 9,
        "q2_same_period": 1,
        "q3_impairment_level": "moderate",
        "screen_positive": 1,
        "interpretation": "Positive MDQ Screen (>=7 clustered symptoms with moderate functional impact)",
        "notes": "Correlate with resting-state frontal theta/alpha EEG screening and clinical interview.",
        "created_at": now_str,
    })

    q1_neg = [False, True, False, False, True, False, False, False, False, True, False, False, False]
    mdq_col.insert_one({
        "id": next_id("mdq_assessments"),
        "patient_id": patient_ids[2],
        "user_id": clinician_id,
        "q1_items": q1_neg,
        "symptom_count": 3,
        "q2_same_period": 0,
        "q3_impairment_level": "no_problem",
        "screen_positive": 0,
        "interpretation": "Negative MDQ Screen (below threshold)",
        "notes": "Baseline normative screening assessment.",
        "created_at": now_str,
    })

    mood_col = get_collection("mood_logs")
    today = date.today()
    mood_series = [
        (13, 5, 5, 7.2, 2, 3, 1, "Steady sleep schedule, mild morning fatigue."),
        (12, 6, 6, 7.5, 2, 2, 1, "Productive workday; normal energy."),
        (11, 7, 7, 6.4, 3, 2, 1, "Late evening screen time, felt slightly wired."),
        (10, 8, 8, 5.2, 4, 3, 1, "Short sleep, fast thoughts during morning meetings."),
        (9, 8, 9, 4.8, 5, 3, 1, "High goal-directed activity, reduced need for sleep."),
        (8, 7, 7, 5.8, 4, 4, 1, "Practiced wind-down routine; slight irritability."),
        (7, 5, 5, 7.6, 3, 4, 1, "Energy dropped after busy week; caught up on sleep."),
        (6, 4, 4, 8.3, 2, 5, 1, "Low motivation and daytime sluggishness."),
        (5, 4, 4, 8.6, 2, 5, 1, "Heavy mood in the morning; short walk helped."),
        (4, 5, 5, 7.8, 2, 4, 1, "Gradual stabilization after regular sleep."),
        (3, 6, 6, 7.4, 2, 3, 1, "Balanced mood and focus."),
        (2, 6, 6, 7.5, 1, 2, 1, "Consistent routine, attended follow-up check-in."),
        (1, 7, 6, 7.1, 2, 2, 1, "Good energy without restlessness."),
        (0, 6, 6, 7.4, 2, 2, 1, "Baseline calm state prior to EEG session."),
    ]
    for days_ago, mood, energy, sleep_h, irr, anx, med, note in mood_series:
        d = (today - timedelta(days=days_ago)).isoformat()
        mood_col.insert_one({
            "id": next_id("mood_logs"),
            "patient_id": patient_ids[0],
            "user_id": patient_user_id,
            "log_date": d,
            "mood_score": mood,
            "energy_level": energy,
            "sleep_hours": sleep_h,
            "irritability": irr,
            "anxiety_level": anx,
            "medication_adherence": med,
            "notes": note,
            "created_at": now_str,
        })
