"""Module 4: Feature selection, PCA dimensionality reduction, and variance analysis."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.decomposition import PCA
from sklearn.feature_selection import SelectKBest, f_classif, mutual_info_classif
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler

from ml.dataset_engineering import load_task_dataset


def compute_feature_and_pca_analysis(
    task: str = "bipolar_vs_healthy",
    eeg_only: bool = False,
    top_k: int = 30,
) -> dict[str, Any]:
    """Run imputation, scaling, ANOVA/MI feature selection, and PCA projection."""
    ds = load_task_dataset(task=task, eeg_only=eeg_only)
    imputer = SimpleImputer(strategy="median")
    scaler = StandardScaler()

    X_imp = imputer.fit_transform(ds.X)
    X_scaled = scaler.fit_transform(X_imp)

    # ANOVA F-score + Mutual Information ranking
    f_scores, p_vals = f_classif(X_scaled, ds.y)
    mi_scores = mutual_info_classif(X_scaled, ds.y, random_state=42)

    f_scores = np.nan_to_num(f_scores, nan=0.0)
    p_vals = np.nan_to_num(p_vals, nan=1.0)

    ranked_features = []
    for idx, fname in enumerate(ds.feature_names):
        ftype = "Demographic" if fname in ("sex", "age", "education", "IQ") else (
            "AB Band Power" if fname.startswith("AB.") else "COH Connectivity"
        )
        ranked_features.append({
            "feature": fname,
            "type": ftype,
            "f_score": round(float(f_scores[idx]), 3),
            "p_value": round(float(p_vals[idx]), 6),
            "mi_score": round(float(mi_scores[idx]), 4),
        })
    ranked_features.sort(key=lambda r: r["f_score"], reverse=True)

    # PCA on top-K selected features (and full feature matrix for scree comparison)
    selector = SelectKBest(score_func=f_classif, k=min(top_k, X_scaled.shape[1]))
    X_sel = selector.fit_transform(X_scaled, ds.y)
    sel_names = [ds.feature_names[i] for i in selector.get_support(indices=True)]

    n_comp = min(12, X_sel.shape[0], X_sel.shape[1])
    pca = PCA(n_components=n_comp, random_state=42)
    coords = pca.fit_transform(X_sel)

    cum_var = np.cumsum(pca.explained_variance_ratio_)
    scree_data = [
        {
            "component": f"PC{i + 1}",
            "variance_pct": round(float(pca.explained_variance_ratio_[i] * 100), 2),
            "cumulative_pct": round(float(cum_var[i] * 100), 2),
        }
        for i in range(n_comp)
    ]

    scatter_points = []
    for i in range(len(ds.y)):
        scatter_points.append({
            "sample_id": ds.sample_ids[i],
            "pc1": round(float(coords[i, 0]), 4),
            "pc2": round(float(coords[i, 1]), 4) if n_comp >= 2 else 0.0,
            "pc3": round(float(coords[i, 2]), 4) if n_comp >= 3 else 0.0,
            "label": ds.class_names[int(ds.y.iloc[i])],
            "target": int(ds.y.iloc[i]),
        })

    # Top loadings for PC1 and PC2
    pc1_loadings = sorted(
        [{"feature": sel_names[j], "loading": round(float(pca.components_[0, j]), 4)} for j in range(len(sel_names))],
        key=lambda x: abs(x["loading"]),
        reverse=True,
    )[:10]

    pc2_loadings = (
        sorted(
            [{"feature": sel_names[j], "loading": round(float(pca.components_[1, j]), 4)} for j in range(len(sel_names))],
            key=lambda x: abs(x["loading"]),
            reverse=True,
        )[:10]
        if n_comp >= 2
        else []
    )

    # Count selected feature types
    ab_sel = sum(1 for n in sel_names if n.startswith("AB."))
    coh_sel = sum(1 for n in sel_names if n.startswith("COH."))
    demo_sel = len(sel_names) - ab_sel - coh_sel

    return {
        "task": task,
        "class_names": list(ds.class_names),
        "total_samples": int(len(ds.y)),
        "total_input_features": int(len(ds.feature_names)),
        "selected_k": len(sel_names),
        "selected_breakdown": {"AB": ab_sel, "COH": coh_sel, "Demographic": demo_sel},
        "scree": scree_data,
        "pca_scatter": scatter_points,
        "pc1_loadings": pc1_loadings,
        "pc2_loadings": pc2_loadings,
        "top_features": ranked_features[:30],
    }
