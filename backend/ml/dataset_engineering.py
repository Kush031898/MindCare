"""Module 1: EEG dataset cleaning, exploratory data analysis, and preprocessing."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from config import RAW_DATA_PATH

METADATA_COLS = ("no.", "eeg.date", "main.disorder", "specific.disorder")
DEMOGRAPHIC_COLS = ("sex", "age", "education", "IQ")

BAND_ORDER = [
    ("A.delta", "Delta", "0.5–4 Hz"),
    ("B.theta", "Theta", "4–8 Hz"),
    ("C.alpha", "Alpha", "8–12 Hz"),
    ("D.beta", "Beta", "12–25 Hz"),
    ("E.highbeta", "High Beta", "25–30 Hz"),
    ("F.gamma", "Gamma", "30–40 Hz"),
]

ELECTRODE_REGIONS = {
    "FP1": "Prefrontal", "FP2": "Prefrontal",
    "F7": "Frontal", "F3": "Frontal", "Fz": "Frontal", "F4": "Frontal", "F8": "Frontal",
    "T3": "Temporal", "T4": "Temporal", "T5": "Temporal", "T6": "Temporal",
    "C3": "Central", "Cz": "Central", "C4": "Central",
    "P3": "Parietal", "Pz": "Parietal", "P4": "Parietal",
    "O1": "Occipital", "O2": "Occipital",
}


@dataclass
class CleanedDataset:
    raw_df: pd.DataFrame
    X: pd.DataFrame
    y: pd.Series
    task: str
    class_names: tuple[str, str]
    feature_names: list[str]
    raw_targets: pd.Series
    sample_ids: list[str]


def load_raw_dataframe(csv_path: Path = RAW_DATA_PATH) -> pd.DataFrame:
    if not csv_path.exists():
        raise FileNotFoundError(f"BRMH EEG CSV not found at {csv_path}")
    return pd.read_csv(csv_path)


def clean_feature_matrix(df: pd.DataFrame, eeg_only: bool = False) -> pd.DataFrame:
    """Drop metadata/unnamed columns, encode sex, coerce numeric types, and sanitize infinities."""
    unnamed_cols = [c for c in df.columns if str(c).startswith("Unnamed")]
    drop_cols = list(METADATA_COLS) + unnamed_cols
    if eeg_only:
        drop_cols.extend(DEMOGRAPHIC_COLS)

    X = df.drop(columns=[c for c in drop_cols if c in df.columns]).copy()

    if "sex" in X.columns:
        sex_map = {
            "M": 1.0,
            "MALE": 1.0,
            "1": 1.0,
            "1.0": 1.0,
            "F": 0.0,
            "FEMALE": 0.0,
            "0": 0.0,
            "0.0": 0.0,
        }
        X["sex"] = X["sex"].astype(str).str.strip().str.upper().map(sex_map)

    for col in X.columns:
        X[col] = pd.to_numeric(X[col], errors="coerce")

    X = X.replace([np.inf, -np.inf], np.nan)
    return X


def load_task_dataset(
    task: str = "bipolar_vs_healthy",
    eeg_only: bool = False,
    csv_path: Path = RAW_DATA_PATH,
) -> CleanedDataset:
    """Filter dataset for the clinical comparison task and return clean features/targets."""
    df = load_raw_dataframe(csv_path)
    specific = df["specific.disorder"].astype(str).str.strip()

    if task == "bipolar_vs_healthy":
        mask = specific.isin(["Bipolar disorder", "Healthy control"])
        filtered = df.loc[mask].reset_index(drop=True)
        y = (filtered["specific.disorder"].str.strip() == "Bipolar disorder").astype(int)
        class_names = ("Healthy control", "Bipolar disorder")
    elif task == "bipolar_vs_depression":
        mask = specific.isin(["Bipolar disorder", "Depressive disorder"])
        filtered = df.loc[mask].reset_index(drop=True)
        y = (filtered["specific.disorder"].str.strip() == "Bipolar disorder").astype(int)
        class_names = ("Depressive disorder", "Bipolar disorder")
    elif task == "bipolar_vs_all":
        filtered = df.reset_index(drop=True)
        y = (filtered["specific.disorder"].str.strip() == "Bipolar disorder").astype(int)
        class_names = ("Other / Control", "Bipolar disorder")
    else:
        raise ValueError(f"Unsupported task: {task}")

    X = clean_feature_matrix(filtered, eeg_only=eeg_only)
    sample_ids = [f"BRMH-{int(r)}" if pd.notna(r) else f"ROW-{i}" for i, r in enumerate(filtered["no."])]
    return CleanedDataset(
        raw_df=filtered,
        X=X,
        y=y,
        task=task,
        class_names=class_names,
        feature_names=list(X.columns),
        raw_targets=filtered["specific.disorder"].astype(str).str.strip(),
        sample_ids=sample_ids,
    )


def compute_eda_summary(csv_path: Path = RAW_DATA_PATH) -> dict[str, Any]:
    """Produce comprehensive EDA statistics on the BRMH EEG dataset."""
    df = load_raw_dataframe(csv_path)
    unnamed_cols = [c for c in df.columns if str(c).startswith("Unnamed")]
    ab_cols = [c for c in df.columns if str(c).startswith("AB.")]
    coh_cols = [c for c in df.columns if str(c).startswith("COH.")]

    specific_counts = df["specific.disorder"].astype(str).str.strip().value_counts()
    disorder_distribution = [
        {"disorder": k, "count": int(v), "is_focus": k in ("Bipolar disorder", "Healthy control", "Depressive disorder")}
        for k, v in specific_counts.items()
    ]

    # Missingness breakdown
    missing_by_col = df.drop(columns=unnamed_cols, errors="ignore").isna().sum()
    missing_cols = [
        {"column": col, "missing_count": int(cnt), "missing_pct": round(float(cnt / len(df) * 100), 2)}
        for col, cnt in missing_by_col.items()
        if cnt > 0
    ]

    # Demographic stats for Bipolar vs Healthy Control vs Depressive
    focus_df = df[df["specific.disorder"].astype(str).str.strip().isin(["Bipolar disorder", "Healthy control", "Depressive disorder"])].copy()
    demo_groups = []
    for label in ["Bipolar disorder", "Healthy control", "Depressive disorder"]:
        sub = focus_df[focus_df["specific.disorder"].astype(str).str.strip() == label]
        sex_counts = sub["sex"].astype(str).str.strip().value_counts().to_dict()
        age_series = pd.to_numeric(sub["age"], errors="coerce")
        edu_series = pd.to_numeric(sub["education"], errors="coerce")
        iq_series = pd.to_numeric(sub["IQ"], errors="coerce")
        demo_groups.append({
            "group": label,
            "n": int(len(sub)),
            "male_count": int(sex_counts.get("M", 0)),
            "female_count": int(sex_counts.get("F", 0)),
            "age_mean": round(float(age_series.mean()), 2) if age_series.notna().any() else 0.0,
            "age_std": round(float(age_series.std()), 2) if age_series.notna().sum() > 1 else 0.0,
            "education_mean": round(float(edu_series.mean()), 2) if edu_series.notna().any() else 0.0,
            "iq_mean": round(float(iq_series.mean()), 2) if iq_series.notna().any() else 0.0,
        })

    # Age histogram bins for Bipolar vs Healthy
    bh_df = df[df["specific.disorder"].astype(str).str.strip().isin(["Bipolar disorder", "Healthy control"])].copy()
    bh_age = pd.to_numeric(bh_df["age"], errors="coerce")
    bins = [(15, 25), (25, 35), (35, 45), (45, 55), (55, 75)]
    age_histogram = []
    for lo, hi in bins:
        b_cnt = int(((bh_df["specific.disorder"].str.strip() == "Bipolar disorder") & (bh_age >= lo) & (bh_age < hi)).sum())
        h_cnt = int(((bh_df["specific.disorder"].str.strip() == "Healthy control") & (bh_age >= lo) & (bh_age < hi)).sum())
        age_histogram.append({"range": f"{lo}-{hi}", "Bipolar": b_cnt, "Healthy": h_cnt})

    return {
        "dataset_name": "BRMH Resting-State QEEG Psychiatric Disorders Dataset",
        "total_records": int(len(df)),
        "raw_columns": int(df.shape[1]),
        "usable_features": int(len(ab_cols) + len(coh_cols) + len(DEMOGRAPHIC_COLS)),
        "ab_feature_count": int(len(ab_cols)),
        "coh_feature_count": int(len(coh_cols)),
        "demographic_feature_count": len(DEMOGRAPHIC_COLS),
        "dropped_unnamed_columns": unnamed_cols,
        "bipolar_count": int(specific_counts.get("Bipolar disorder", 0)),
        "healthy_count": int(specific_counts.get("Healthy control", 0)),
        "depression_count": int(specific_counts.get("Depressive disorder", 0)),
        "disorder_distribution": disorder_distribution,
        "missing_columns": missing_cols,
        "demographic_summary": demo_groups,
        "age_histogram": age_histogram,
        "bands": [{"key": k, "label": lbl, "range": rng} for k, lbl, rng in BAND_ORDER],
        "electrodes": list(ELECTRODE_REGIONS.keys()),
    }
