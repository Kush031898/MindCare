"""Module 5: Multi-model ML pipeline (DT, LR, SVM, RF, XGBoost, Stacking Ensemble)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import TYPE_CHECKING, Any

from config import MODELS_DIR

if TYPE_CHECKING:
    from sklearn.pipeline import Pipeline

MODEL_SPECS = [
    ("decision_tree", "Decision Tree"),
    ("logistic_regression", "Logistic Regression"),
    ("svm", "Support Vector Machine"),
    ("random_forest", "Random Forest"),
    ("xgboost", "XGBoost"),
    ("stacking_ensemble", "Stacking Ensemble"),
]


def _build_estimator(model_key: str, pos_weight: float) -> Any:
    from sklearn.calibration import CalibratedClassifierCV
    from sklearn.ensemble import RandomForestClassifier, StackingClassifier
    from sklearn.linear_model import LogisticRegression
    from sklearn.svm import SVC
    from sklearn.tree import DecisionTreeClassifier
    from xgboost import XGBClassifier
    if model_key == "decision_tree":
        return DecisionTreeClassifier(max_depth=5, min_samples_leaf=4, class_weight="balanced", random_state=42)
    if model_key == "logistic_regression":
        return LogisticRegression(C=0.4, max_iter=1500, class_weight="balanced", random_state=42)
    if model_key == "svm":
        return CalibratedClassifierCV(
            SVC(C=1.2, kernel="rbf", gamma="scale", class_weight="balanced", random_state=42),
            cv=3,
        )
    if model_key == "random_forest":
        return RandomForestClassifier(
            n_estimators=220, max_depth=8, min_samples_leaf=3, class_weight="balanced", random_state=42, n_jobs=1
        )
    if model_key == "xgboost":
        return XGBClassifier(
            n_estimators=160,
            max_depth=4,
            learning_rate=0.05,
            subsample=0.85,
            colsample_bytree=0.8,
            scale_pos_weight=pos_weight,
            eval_metric="logloss",
            random_state=42,
            n_jobs=1,
        )
    if model_key == "stacking_ensemble":
        base_estimators = [
            ("lr", LogisticRegression(C=0.4, max_iter=1500, class_weight="balanced", random_state=42)),
            ("svm", CalibratedClassifierCV(SVC(C=1.2, kernel="rbf", class_weight="balanced", random_state=42), cv=3)),
            ("rf", RandomForestClassifier(n_estimators=180, max_depth=8, min_samples_leaf=3, class_weight="balanced", random_state=42)),
            ("xgb", XGBClassifier(
                n_estimators=140, max_depth=4, learning_rate=0.05,
                subsample=0.85, colsample_bytree=0.8, scale_pos_weight=pos_weight,
                eval_metric="logloss", random_state=42, n_jobs=1,
            )),
        ]
        return StackingClassifier(
            estimators=base_estimators,
            final_estimator=LogisticRegression(C=1.0, max_iter=1000, class_weight="balanced", random_state=42),
            cv=5,
            stack_method="predict_proba",
            n_jobs=1,
        )
    raise ValueError(f"Unknown model key: {model_key}")


def _build_pipeline(model_key: str, k_features: int, pos_weight: float) -> "Pipeline":
    from sklearn.feature_selection import SelectKBest, f_classif
    from sklearn.impute import SimpleImputer
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler

    return Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("selector", SelectKBest(score_func=f_classif, k=k_features)),
        ("classifier", _build_estimator(model_key, pos_weight)),
    ])


def _artifact_dir(task: str, eeg_only: bool) -> Path:
    suffix = f"{task}_{'eeg_only' if eeg_only else 'eeg_plus_demo'}"
    return MODELS_DIR / suffix


def train_and_evaluate_suite(
    task: str = "bipolar_vs_healthy",
    eeg_only: bool = False,
    k_features: int = 45,
) -> dict[str, Any]:
    """Train all 6 models with 5-fold Stratified CV + 20% holdout test and persist artifacts."""
    import joblib
    from sklearn.calibration import calibration_curve
    from sklearn.metrics import (
        accuracy_score,
        average_precision_score,
        brier_score_loss,
        confusion_matrix,
        f1_score,
        precision_score,
        recall_score,
        roc_auc_score,
        roc_curve,
    )
    from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split

    from ml.dataset_engineering import load_task_dataset
    from ml.explainability import compute_global_shap_summary

    ds = load_task_dataset(task=task, eeg_only=eeg_only)
    X, y = ds.X, ds.y
    k = min(k_features, X.shape[1])

    neg_cnt = int((y == 0).sum())
    pos_cnt = max(int((y == 1).sum()), 1)
    pos_weight = neg_cnt / pos_cnt

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    out_dir = _artifact_dir(task, eeg_only)
    out_dir.mkdir(parents=True, exist_ok=True)

    comparison_rows = []
    roc_curves = {}
    calibration_curves = {}
    confusion_matrices = {}
    trained_pipelines: dict[str, Pipeline] = {}

    for model_key, display_name in MODEL_SPECS:
        pipe = _build_pipeline(model_key, k_features=k, pos_weight=pos_weight)

        # 5-fold out-of-fold CV predictions on full dataset for robust metric comparison
        oof_proba = cross_val_predict(pipe, X, y, cv=cv, method="predict_proba", n_jobs=1)[:, 1]
        oof_pred = (oof_proba >= 0.5).astype(int)

        # Holdout split evaluation
        holdout_pipe = _build_pipeline(model_key, k_features=k, pos_weight=pos_weight)
        holdout_pipe.fit(X_train, y_train)
        holdout_proba = holdout_pipe.predict_proba(X_test)[:, 1]
        holdout_pred = (holdout_proba >= 0.5).astype(int)

        # Fit final deployment pipeline on full task dataset
        pipe.fit(X, y)
        trained_pipelines[model_key] = pipe
        joblib.dump(pipe, out_dir / f"{model_key}.joblib")

        tn, fp, fn, tp = confusion_matrix(y, oof_pred).ravel()
        specificity = tn / max(tn + fp, 1)

        fpr, tpr, _ = roc_curve(y, oof_proba)
        # Downsample ROC curve cleanly for UI rendering
        step = max(1, len(fpr) // 35)
        roc_pts = [{"fpr": round(float(fpr[i]), 4), "tpr": round(float(tpr[i]), 4)} for i in range(0, len(fpr), step)]
        if roc_pts[-1]["fpr"] != 1.0:
            roc_pts.append({"fpr": 1.0, "tpr": 1.0})
        roc_curves[model_key] = roc_pts

        prob_true, prob_pred = calibration_curve(y, oof_proba, n_bins=7, strategy="quantile")
        calibration_curves[model_key] = [
            {"predicted": round(float(pp), 4), "observed": round(float(pt), 4)}
            for pp, pt in zip(prob_pred, prob_true)
        ]

        confusion_matrices[model_key] = {
            "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp),
            "labels": list(ds.class_names),
        }

        comparison_rows.append({
            "model_key": model_key,
            "model_name": display_name,
            "cv_roc_auc": round(float(roc_auc_score(y, oof_proba)), 4),
            "cv_pr_auc": round(float(average_precision_score(y, oof_proba)), 4),
            "cv_accuracy": round(float(accuracy_score(y, oof_pred)), 4),
            "cv_precision": round(float(precision_score(y, oof_pred, zero_division=0)), 4),
            "cv_recall": round(float(recall_score(y, oof_pred, zero_division=0)), 4),
            "cv_specificity": round(float(specificity), 4),
            "cv_f1": round(float(f1_score(y, oof_pred, zero_division=0)), 4),
            "brier_score": round(float(brier_score_loss(y, oof_proba)), 4),
            "holdout_roc_auc": round(float(roc_auc_score(y_test, holdout_proba)), 4),
            "holdout_accuracy": round(float(accuracy_score(y_test, holdout_pred)), 4),
            "holdout_f1": round(float(f1_score(y_test, holdout_pred, zero_division=0)), 4),
        })

    # Rank models by CV ROC-AUC
    comparison_rows.sort(key=lambda r: r["cv_roc_auc"], reverse=True)
    best_key = comparison_rows[0]["model_key"]

    # Global SHAP explanation for Stacking / XGBoost / Best model
    shap_summary = compute_global_shap_summary(
        trained_pipelines.get("xgboost", trained_pipelines[best_key]),
        trained_pipelines["stacking_ensemble"],
        X,
        ds.feature_names,
    )

    bundle = {
        "task": task,
        "eeg_only": eeg_only,
        "class_names": list(ds.class_names),
        "sample_count": int(len(y)),
        "positive_count": int(pos_cnt),
        "negative_count": int(neg_cnt),
        "k_features": k,
        "feature_names": ds.feature_names,
        "best_model_key": best_key,
        "comparison": comparison_rows,
        "roc_curves": roc_curves,
        "calibration_curves": calibration_curves,
        "confusion_matrices": confusion_matrices,
        "global_shap": shap_summary,
    }

    with open(out_dir / "evaluation_bundle.json", "w", encoding="utf-8") as f:
        json.dump(bundle, f, indent=2)

    return bundle


def load_or_train_suite(task: str = "bipolar_vs_healthy", eeg_only: bool = False) -> dict[str, Any]:
    """Load cached evaluation bundle if present, otherwise train and persist the suite."""
    bundle_path = _artifact_dir(task, eeg_only) / "evaluation_bundle.json"
    if bundle_path.exists():
        with open(bundle_path, "r", encoding="utf-8") as f:
            return json.load(f)
    return train_and_evaluate_suite(task=task, eeg_only=eeg_only)


def load_trained_pipeline(model_key: str, task: str = "bipolar_vs_healthy", eeg_only: bool = False) -> tuple["Pipeline", dict[str, Any]]:
    """Return a trained Pipeline and its evaluation bundle."""
    import joblib

    valid_keys = {k for k, _ in MODEL_SPECS}
    if model_key not in valid_keys:
        raise ValueError(f"Unknown model key: {model_key}")
    bundle = load_or_train_suite(task=task, eeg_only=eeg_only)
    model_path = _artifact_dir(task, eeg_only) / f"{model_key}.joblib"
    if not model_path.exists():
        bundle = train_and_evaluate_suite(task=task, eeg_only=eeg_only)
    pipeline = joblib.load(model_path)
    return pipeline, bundle
