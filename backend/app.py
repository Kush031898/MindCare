"""MindCare AI Flask application entry point."""

from __future__ import annotations

from pathlib import Path
import sys

# Ensure backend directory is importable when invoked from any working directory
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

import db
from ml.train_models import load_or_train_suite
from routes.analytics_routes import analytics_bp
from routes.auth_routes import auth_bp
from routes.clinical_routes import clinical_bp
from routes.screening_routes import screening_bp


def create_app(pretrain_on_start: bool = True) -> Flask:
    dist_dir = BACKEND_DIR.parent / "frontend" / "dist"
    app = Flask(
        __name__,
        static_folder=str(dist_dir) if dist_dir.exists() else None,
        static_url_path="/",
    )
    from config import CORS_ORIGINS
    cors_origins = [o.strip() for o in CORS_ORIGINS.split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": cors_origins}})

    db.init_db()
    if pretrain_on_start:
        load_or_train_suite(task="bipolar_vs_healthy", eeg_only=False)

    app.register_blueprint(auth_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(screening_bp)
    app.register_blueprint(clinical_bp)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "service": "mindcare-ai-api", "db_backend": db.ACTIVE_BACKEND})

    if dist_dir.exists():
        @app.get("/")
        def serve_index():
            return send_from_directory(dist_dir, "index.html")

        @app.errorhandler(404)
        def fallback_spa(err):
            from flask import request
            if request.path.startswith("/api/"):
                return jsonify({"error": "API endpoint not found."}), 404
            return send_from_directory(dist_dir, "index.html")

    return app


def _warmup_ml_in_background() -> None:
    """Preload heavy ML/SHAP libraries in background after Flask starts serving."""
    try:
        import pandas  # noqa: F401
        import sklearn  # noqa: F401
        import xgboost  # noqa: F401
        import shap  # noqa: F401
    except Exception:
        pass


if __name__ == "__main__":
    import threading

    application = create_app(pretrain_on_start=True)
    threading.Thread(target=_warmup_ml_in_background, daemon=True).start()
    application.run(host="127.0.0.1", port=5000, debug=False)
