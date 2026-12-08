"""Module 6: Explainable AI (SHAP) global & local attributions."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
import shap
from sklearn.pipeline import Pipeline


def _extract_selected_space(pipeline: Pipeline, X: pd.DataFrame) -> tuple[np.ndarray, list[str], Any]:
    """Transform raw DataFrame through imputer, scaler, and SelectKBest."""
    X_imp = pipeline.named_steps["imputer"].transform(X)
    X_scaled = pipeline.named_steps["scaler"].transform(X_imp)
    selector = pipeline.named_steps["selector"]
    X_sel = selector.transform(X_scaled)
    cols = list(X.columns)
    sel_names = [cols[i] for i in selector.get_support(indices=True)]
    clf = pipeline.named_steps["classifier"]
    return X_sel, sel_names, clf


def _compute_shap_array(clf: Any, X_sel: np.ndarray, background: np.ndarray) -> tuple[np.ndarray, float]:
    """Compute SHAP values for positive class (index 1) across tree, linear, or general models."""
    cls_name = type(clf).__name__
    if cls_name in ("XGBClassifier", "RandomForestClassifier", "DecisionTreeClassifier"):
        explainer = shap.TreeExplainer(clf)
        raw_shap = explainer.shap_values(X_sel)
        expected = explainer.expected_value
        if isinstance(raw_shap, list):
            vals = np.asarray(raw_shap[1])
            base = float(np.asarray(expected[1]).ravel()[0]) if isinstance(expected, (list, np.ndarray)) else float(expected)
        elif np.asarray(raw_shap).ndim == 3:
            vals = np.asarray(raw_shap)[:, :, 1]
            base = float(np.asarray(expected).ravel()[1]) if np.asarray(expected).size > 1 else float(np.asarray(expected).ravel()[0])
        else:
            vals = np.asarray(raw_shap)
            base = float(np.asarray(expected).ravel()[0])
        return vals, base

    if cls_name == "LogisticRegression":
        explainer = shap.LinearExplainer(clf, background)
        vals = np.asarray(explainer.shap_values(X_sel))
        base = float(np.asarray(explainer.expected_value).ravel()[0])
        return vals, base

    # Kernel / Permutation fallback for SVM & StackingClassifier using a compact k-means background
    bg = shap.kmeans(background, min(15, len(background))) if len(background) > 15 else background

    def predict_pos(arr: np.ndarray) -> np.ndarray:
        return clf.predict_proba(arr)[:, 1]

    explainer = shap.KernelExplainer(predict_pos, bg)
    vals = np.asarray(explainer.shap_values(X_sel, nsamples=80, silent=True))
    base = float(np.asarray(explainer.expected_value).ravel()[0])
    return vals, base


def compute_global_shap_summary(
    xgb_pipeline: Pipeline,
    stacking_pipeline: Pipeline,
    X: pd.DataFrame,
    feature_names: list[str],
    top_n: int = 16,
) -> dict[str, Any]:
    """Compute global SHAP importance ranking and directional summary."""
    _ = feature_names
    X_sel, sel_names, clf = _extract_selected_space(xgb_pipeline, X)
    shap_vals, base_val = _compute_shap_array(clf, X_sel, X_sel)

    mean_abs = np.mean(np.abs(shap_vals), axis=0)
    mean_signed = np.mean(shap_vals, axis=0)
    # Correlation between feature value and SHAP value to indicate directionality
    directions = []
    for j in range(len(sel_names)):
        col_std = np.std(X_sel[:, j])
        sh_std = np.std(shap_vals[:, j])
        if col_std > 1e-8 and sh_std > 1e-8:
            corr = float(np.corrcoef(X_sel[:, j], shap_vals[:, j])[0, 1])
        else:
            corr = 0.0
        directions.append(corr)

    items = []
    for j, fname in enumerate(sel_names):
        ftype = "Demographic" if fname in ("sex", "age", "education", "IQ") else (
            "AB Band Power" if fname.startswith("AB.") else "COH Connectivity"
        )
        items.append({
            "feature": fname,
            "feature_type": ftype,
            "mean_abs_shap": round(float(mean_abs[j]), 5),
            "mean_signed_shap": round(float(mean_signed[j]), 5),
            "direction_corr": round(directions[j], 3),
            "interpretation": (
                "Higher values elevate Bipolar risk" if directions[j] > 0.1
                else ("Higher values lower Bipolar risk" if directions[j] < -0.1 else "Non-linear / interaction effect")
            ),
        })

    items.sort(key=lambda r: r["mean_abs_shap"], reverse=True)

    # Also compute meta-learner weights from StackingClassifier
    stack_clf = stacking_pipeline.named_steps["classifier"]
    meta_weights = []
    if hasattr(stack_clf, "final_estimator_") and hasattr(stack_clf.final_estimator_, "coef_"):
        coefs = stack_clf.final_estimator_.coef_.ravel()
        for (est_name, _), w in zip(stack_clf.estimators, coefs):
            meta_weights.append({"base_model": est_name.upper(), "meta_weight": round(float(w), 4)})

    return {
        "explainer": "SHAP TreeExplainer (XGBoost) + Stacking Meta-Weights",
        "base_value": round(base_val, 4),
        "top_features": items[:top_n],
        "stacking_meta_weights": meta_weights,
    }


def explain_single_prediction(
    pipeline: Pipeline,
    row_df: pd.DataFrame,
    background_df: pd.DataFrame,
    top_n: int = 12,
) -> dict[str, Any]:
    """Compute local SHAP contributions for one screening sample."""
    X_sel_row, sel_names, clf = _extract_selected_space(pipeline, row_df)
    X_sel_bg, _, _ = _extract_selected_space(pipeline, background_df)
    shap_vals, base_val = _compute_shap_array(clf, X_sel_row, X_sel_bg)

    row_shap = shap_vals[0]
    raw_row = row_df.iloc[0]

    contributions = []
    for j, fname in enumerate(sel_names):
        val = raw_row[fname] if fname in raw_row.index else np.nan
        contributions.append({
            "feature": fname,
            "raw_value": round(float(val), 4) if pd.notna(val) else None,
            "z_score": round(float(X_sel_row[0, j]), 3),
            "shap_value": round(float(row_shap[j]), 5),
            "abs_shap": round(float(abs(row_shap[j])), 5),
            "direction": "Increases Bipolar Score" if row_shap[j] >= 0 else "Supports Healthy/Control",
        })

    contributions.sort(key=lambda r: r["abs_shap"], reverse=True)
    return {
        "base_value": round(base_val, 4),
        "total_shap_sum": round(float(np.sum(row_shap)), 4),
        "top_contributions": contributions[:top_n],
    }
