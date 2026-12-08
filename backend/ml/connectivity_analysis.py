"""Module 3: Functional Connectivity (COH) 19x19 matrix analysis and edge ranking."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from scipy import stats

from ml.dataset_engineering import BAND_ORDER, ELECTRODE_REGIONS, load_raw_dataframe

ELECTRODES = list(ELECTRODE_REGIONS.keys())
ELEC_INDEX = {e: i for i, e in enumerate(ELECTRODES)}


def _parse_coh_columns(columns: list[str], band_key: str) -> list[tuple[str, str, str]]:
    """Return list of (col_name, elec_a, elec_b) for the specified frequency band."""
    prefix = f"COH.{band_key}."
    parsed = []
    for col in columns:
        if not col.startswith(prefix):
            continue
        parts = col.split(".")
        # Format: COH.A.delta.a.FP1.b.FP2 -> parts[4]=FP1, parts[6]=FP2
        if len(parts) >= 7:
            e1, e2 = parts[4], parts[6]
            if e1 in ELEC_INDEX and e2 in ELEC_INDEX:
                parsed.append((col, e1, e2))
    return parsed


def compute_coherence_analysis(band_key: str = "C.alpha", sample_id: str | None = None) -> dict[str, Any]:
    """Compute 19x19 COH matrices for Bipolar, Healthy, Difference, and top edge shifts."""
    valid_keys = {b[0] for b in BAND_ORDER}
    if band_key not in valid_keys:
        band_key = "C.alpha"

    df = load_raw_dataframe()
    coh_pairs = _parse_coh_columns(list(df.columns), band_key)

    specific = df["specific.disorder"].astype(str).str.strip()
    bip_df = df[specific == "Bipolar disorder"]
    hc_df = df[specific == "Healthy control"]

    n = len(ELECTRODES)
    mat_bip = np.eye(n) * 100.0
    mat_hc = np.eye(n) * 100.0
    mat_diff = np.zeros((n, n))

    top_edges = []
    for col, e1, e2 in coh_pairs:
        i, j = ELEC_INDEX[e1], ELEC_INDEX[e2]
        b_vals = pd.to_numeric(bip_df[col], errors="coerce").dropna().to_numpy()
        h_vals = pd.to_numeric(hc_df[col], errors="coerce").dropna().to_numpy()
        b_mean = float(np.mean(b_vals)) if len(b_vals) else 0.0
        h_mean = float(np.mean(h_vals)) if len(h_vals) else 0.0
        diff = b_mean - h_mean

        mat_bip[i, j] = mat_bip[j, i] = round(b_mean, 2)
        mat_hc[i, j] = mat_hc[j, i] = round(h_mean, 2)
        mat_diff[i, j] = mat_diff[j, i] = round(diff, 2)

        b_std = float(np.std(b_vals, ddof=1)) if len(b_vals) > 1 else 0.0
        h_std = float(np.std(h_vals, ddof=1)) if len(h_vals) > 1 else 0.0
        pooled = np.sqrt(((max(len(b_vals) - 1, 0)) * b_std**2 + (max(len(h_vals) - 1, 0)) * h_std**2) / max(len(b_vals) + len(h_vals) - 2, 1))
        cohen_d = float(diff / pooled) if pooled > 1e-9 else 0.0
        if len(b_vals) > 1 and len(h_vals) > 1:
            _, p_val = stats.ttest_ind(b_vals, h_vals, equal_var=False)
            p_val = 1.0 if np.isnan(p_val) else float(p_val)
        else:
            p_val = 1.0

        top_edges.append({
            "pair": f"{e1} ↔ {e2}",
            "e1": e1,
            "e2": e2,
            "regions": f"{ELECTRODE_REGIONS[e1]}–{ELECTRODE_REGIONS[e2]}",
            "bipolar_mean": round(b_mean, 2),
            "healthy_mean": round(h_mean, 2),
            "diff": round(diff, 2),
            "cohen_d": round(cohen_d, 3),
            "p_value": round(p_val, 5),
            "direction": "Hyper-connected" if diff > 0 else "Hypo-connected",
        })

    top_edges.sort(key=lambda r: abs(r["cohen_d"]), reverse=True)

    sample_matrix = None
    if sample_id and sample_id.startswith("BRMH-"):
        try:
            no_val = int(sample_id.split("-", 1)[1])
            matches = df[df["no."] == no_val]
            if not matches.empty:
                row = matches.iloc[0]
                mat_s = np.eye(n) * 100.0
                for col, e1, e2 in coh_pairs:
                    i, j = ELEC_INDEX[e1], ELEC_INDEX[e2]
                    val = pd.to_numeric(row[col], errors="coerce")
                    v = round(float(val), 2) if pd.notna(val) else 0.0
                    mat_s[i, j] = mat_s[j, i] = v
                sample_matrix = mat_s.tolist()
        except ValueError:
            pass

    band_meta = next(b for b in BAND_ORDER if b[0] == band_key)
    return {
        "band_key": band_key,
        "band_label": band_meta[1],
        "freq_range": band_meta[2],
        "electrodes": ELECTRODES,
        "bipolar_matrix": mat_bip.tolist(),
        "healthy_matrix": mat_hc.tolist(),
        "difference_matrix": mat_diff.tolist(),
        "sample_matrix": sample_matrix,
        "top_edges": top_edges[:20],
        "total_edges": len(coh_pairs),
    }
