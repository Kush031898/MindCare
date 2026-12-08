"""Application configuration for MindCare AI backend."""

from __future__ import annotations

import logging
import os
from pathlib import Path

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
RAW_DATA_PATH = DATA_DIR / "raw" / "EEG.machinelearing_data_BRMH.csv"
MODELS_DIR = BASE_DIR / "models"

_DEFAULT_SECRET = "mindcare-clinical-research-dev-key-2026"
SECRET_KEY = os.environ.get("MINDCARE_SECRET_KEY", _DEFAULT_SECRET)
if SECRET_KEY == _DEFAULT_SECRET:
    logger.warning(
        "SECURITY WARNING: MINDCARE_SECRET_KEY is using the default insecure value. "
        "Set the MINDCARE_SECRET_KEY environment variable before deploying to production."
    )

TOKEN_TTL_SECONDS = int(os.environ.get("MINDCARE_TOKEN_TTL", "86400"))

# CORS origins (comma-separated list); restricts which frontends may call the API
CORS_ORIGINS = os.environ.get(
    "MINDCARE_CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)

# MongoDB configuration
DB_BACKEND = "mongodb"
MONGO_URI = os.environ.get("MONGO_URI", "mongodb://127.0.0.1:27017/")
MONGO_DB_NAME = os.environ.get("MONGO_DB_NAME", "mindcare_ai")
