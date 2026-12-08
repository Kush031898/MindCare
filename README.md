# MindCare AI — Explainable EEG-Based Bipolar Disorder Screening System

MindCare AI is a full-stack machine learning and neuroinformatics screening prototype that analyzes resting-state Quantitative Electroencephalogram (QEEG) features—specifically **Absolute Band Power (AB)** and **Inter-Channel Coherence (COH)** across Delta, Theta, Alpha, Beta, High Beta, and Gamma frequency bands—alongside demographic attributes to support preliminary screening between Bipolar Disorder and Healthy Controls / Differential Cohorts.

> **Research & Clinical Disclaimer:** MindCare AI is an interpretable research-oriented screening prototype. It is **not** intended to replace formal clinical evaluation or diagnosis by qualified mental health professionals.

## System Modules

1. **Dataset Engineering & EDA (`backend/ml/dataset_engineering.py`)** — BRMH QEEG dataset ingestion, metadata cleanup, missingness audit, and demographic summaries.
2. **EEG Band Power Analysis (`backend/ml/eeg_analysis.py`)** — 19-channel 10-20 scalp distribution, cortical region comparisons, and Welch t-tests.
3. **Functional Connectivity Analysis (`backend/ml/connectivity_analysis.py`)** — 19×19 symmetric COH matrices per band and Cohen's d edge shift rankings.
4. **Feature Engineering & PCA (`backend/ml/feature_engineering.py`)** — Median imputation, standard scaling, ANOVA/Mutual Information selection, and 2D/3D PCA projections.
5. **Multi-Model ML Suite (`backend/ml/train_models.py`)** — 5-fold Stratified Cross-Validation and holdout evaluation for Decision Tree, Logistic Regression, SVM, Random Forest, XGBoost, and a Stacking Ensemble.
6. **Explainable AI (`backend/ml/explainability.py`)** — Global and per-screening local SHAP attributions plus probability calibration curves.
7. **Clinical Adjuncts (`backend/routes/clinical_routes.py`)** — Mood Disorder Questionnaire (MDQ) scoring module and Daily Mood & Sleep Journal with trend analytics.
8. **Database, Auth & Clinician Reports (`backend/db.py`, `database/mongodb_setup.js`)** — Token-authenticated REST API backed by MongoDB (`mindcare_ai`) with native document storage, automatic index setup, clinician review queue, and printable screening reports.

## Setup & Running Locally

### 1. Backend (Flask + ML/SHAP API + MongoDB)
```powershell
cd backend
..\.venv\Scripts\python.exe app.py
```
The API listens on `http://127.0.0.1:5000` and connects to MongoDB at `mongodb://127.0.0.1:27017/` (`mindcare_ai`) by default. To customize the MongoDB connection:
```powershell
$env:MONGO_URI = "mongodb://127.0.0.1:27017/"
$env:MONGO_DB_NAME = "mindcare_ai"
```

### 2. Frontend (React + Vite + Tailwind CSS)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser (or run `npm run build` and access the unified production bundle served directly from Flask at `http://127.0.0.1:5000`).

### 3. Automated Tests
```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```
