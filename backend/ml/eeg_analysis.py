"""Module 2: Absolute Band Power (AB) analysis across 6 frequency bands and 19 electrodes."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from scipy import stats

from ml.dataset_engineering import BAND_ORDER, ELECTRODE_REGIONS, load_raw_dataframe

ELECTRODE_ORDER = list(ELECTRODE_REGIONS.keys())


def _extract_ab_map(df: pd.DataFrame) -> dict[tuple[str, str], str]:
    """Map (band_key, electrode) -> exact column name in BRMH CSV."""
    mapping: dict[tuple[str, str], str] = {}
    for col in df.columns:
        if not col.startswith("AB."):
            continue
        parts = col.split(".")
        # Format: AB.A.delta.a.FP1 -> band_key='A.delta', electrode='FP1'
        if len(parts) >= 5:
            band_key = f"{parts[1]}.{parts[2]}"
            electrode = parts[4]
            mapping[(band_key, electrode)] = col
    return mapping


def compute_band_power_analysis(sample_id: str | None = None) -> dict[str, Any]:
    """Compute group-level AB band power (Bipolar vs Healthy) and optional patient topomap values."""
    df = load_raw_dataframe()
    ab_map = _extract_ab_map(df)

    specific = df["specific.disorder"].astype(str).str.strip()
    bip_df = df[specific == "Bipolar disorder"]
    hc_df = df[specific == "Healthy control"]

    band_summary = []
    channel_comparisons: dict[str, list[dict[str, Any]]] = {}

    for band_key, band_label, freq_range in BAND_ORDER:
        bip_band_vals = []
        hc_band_vals = []
        ch_rows = []
        for elec in ELECTRODE_ORDER:
            col = ab_map.get((band_key, elec))
            if not col:
                continue
            b_vals = pd.to_numeric(bip_df[col], errors="coerce").dropna().to_numpy()
            h_vals = pd.to_numeric(hc_df[col], errors="coerce").dropna().to_numpy()
            b_mean = float(np.mean(b_vals)) if len(b_vals) else 0.0
            b_std = float(np.std(b_vals, ddof=1)) if len(b_vals) > 1 else 0.0
            h_mean = float(np.mean(h_vals)) if len(h_vals) else 0.0
            h_std = float(np.std(h_vals, ddof=1)) if len(h_vals) > 1 else 0.0
            pooled = np.sqrt(((max(len(b_vals) - 1, 0)) * b_std**2 + (max(len(h_vals) - 1, 0)) * h_std**2) / max(len(b_vals) + len(h_vals) - 2, 1))
            cohen_d = float((b_mean - h_mean) / pooled) if pooled > 1e-9 else 0.0
            if len(b_vals) > 1 and len(h_vals) > 1:
                _, p_val = stats.ttest_ind(b_vals, h_vals, equal_var=False)
                p_val = 1.0 if np.isnan(p_val) else float(p_val)
            else:
                p_val = 1.0
            ch_rows.append({
                "electrode": elec,
                "region": ELECTRODE_REGIONS[elec],
                "bipolar_mean": round(b_mean, 3),
                "bipolar_std": round(b_std, 3),
                "healthy_mean": round(h_mean, 3),
                "healthy_std": round(h_std, 3),
                "diff": round(b_mean - h_mean, 3),
                "cohen_d": round(cohen_d, 3),
                "p_value": round(p_val, 5),
                "significant": bool(p_val < 0.05),
            })
            bip_band_vals.append(b_mean)
            hc_band_vals.append(h_mean)

        channel_comparisons[band_key] = ch_rows
        band_summary.append({
            "band_key": band_key,
            "band": band_label,
            "freq_range": freq_range,
            "bipolar_mean": round(float(np.mean(bip_band_vals)), 3),
            "healthy_mean": round(float(np.mean(hc_band_vals)), 3),
            "diff": round(float(np.mean(bip_band_vals) - np.mean(hc_band_vals)), 3),
        })

    # Regional power summary per band (Prefrontal, Frontal, Temporal, Central, Parietal, Occipital)
    regional_summary: dict[str, list[dict[str, Any]]] = {}
    regions = ["Prefrontal", "Frontal", "Central", "Temporal", "Parietal", "Occipital"]
    for band_key, _, _ in BAND_ORDER:
        rows = channel_comparisons[band_key]
        reg_list = []
        for reg in regions:
            sub = [r for r in rows if r["region"] == reg]
            reg_list.append({
                "region": reg,
                "bipolar_mean": round(float(np.mean([r["bipolar_mean"] for r in sub])), 3),
                "healthy_mean": round(float(np.mean([r["healthy_mean"] for r in sub])), 3),
            })
        regional_summary[band_key] = reg_list

    # Optional individual sample topomap profile
    sample_profile = None
    if sample_id:
        row_match = _find_sample_row(df, sample_id)
        if row_match is not None:
            per_band_elec: dict[str, dict[str, float]] = {}
            for band_key, _, _ in BAND_ORDER:
                elec_dict: dict[str, float] = {}
                for elec in ELECTRODE_ORDER:
                    col = ab_map.get((band_key, elec))
                    if col:
                        val = pd.to_numeric(row_match[col], errors="coerce")
                        elec_dict[elec] = round(float(val), 3) if pd.notna(val) else 0.0
                per_band_elec[band_key] = elec_dict
            sample_profile = {
                "sample_id": sample_id,
                "disorder": str(row_match["specific.disorder"]).strip(),
                "age": float(row_match["age"]) if pd.notna(row_match["age"]) else None,
                "sex": str(row_match["sex"]).strip(),
                "electrodes_by_band": per_band_elec,
            }

    return {
        "electrodes": ELECTRODE_ORDER,
        "bands": [{"key": k, "label": l, "range": r} for k, l, r in BAND_ORDER],
        "band_summary": band_summary,
        "channel_comparisons": channel_comparisons,
        "regional_summary": regional_summary,
        "sample_profile": sample_profile,
    }


def compute_row_band_summary(row_series: pd.Series) -> list[dict[str, Any]]:
    """Summarize a single patient/sample's mean AB power across the 6 EEG bands."""
    summary = []
    for band_key, band_label, freq_range in BAND_ORDER:
        prefix = f"AB.{band_key}."
        vals = [
            float(row_series[c])
            for c in row_series.index
            if str(c).startswith(prefix) and pd.notna(row_series[c])
        ]
        summary.append({
            "band_key": band_key,
            "band": band_label,
            "freq_range": freq_range,
            "mean_power": round(float(np.mean(vals)), 3) if vals else 0.0,
            "max_power": round(float(np.max(vals)), 3) if vals else 0.0,
        })
    return summary


def _find_sample_row(df: pd.DataFrame, sample_id: str) -> pd.Series | None:
    if sample_id.startswith("BRMH-"):
        try:
            no_val = int(sample_id.split("-", 1)[1])
            matches = df[df["no."] == no_val]
            if not matches.empty:
                return matches.iloc[0]
        except ValueError:
            pass
    return None
