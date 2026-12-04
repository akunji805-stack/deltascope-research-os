# DELTASCOPE — AI Research & Data Intelligence Workspace

> **From Data to Discovery. From Discovery to Possibility.**  
> *A unified, transparent platform to explore data, conduct rigorous statistical analysis, uncover evidence-backed discoveries, and simulate what-if future scenarios.*

---

## 🌟 What is DELTASCOPE?

Modern empirical research is fragmented. Researchers, economists, students, and policy analysts typically switch between dozens of disconnected tools: downloading CSVs from World Bank portals, cleaning missing values in Excel, executing econometric regressions in SPSS or R, brainstorming hypotheses with generic AI chatbots, and manually sketching what-if policy scenarios.

**DELTASCOPE** unites this entire research lifecycle into a single, cohesive, scientific workspace built on **deterministic computational integrity** and **grounded artificial intelligence**.

```
[ Data Universe ]  ──>  [ Statistical Lab ]  ──>  [ Discovery Engine ]  ──>  [ Scenario Lab ]
   Explore & Clean         Deterministic Math         Evidence Cards           Dynamic What-If
```

---

## 🎃 Kiroween 2026 — Category: Frankenstein

DELTASCOPE is engineered in the spirit of **Frankenstein**: stitching together seemingly incompatible scientific and analytical engines into one unified, reproducible **Research & Data Intelligence OS**:
* **DuckDB (C++ In-Memory OLAP)** + **Pandas** for instant panel querying, auditing, and CSV/Excel/JSON ingestion
* **Python SciPy & Statsmodels** for deterministic Econometrics (**Pooled OLS**, **Country Fixed Effects**, **VIF**, **Durbin-Watson**, **Jarque-Bera**)
* **World Bank Live API Connector** with calibrated benchmark fallback
* **Scenario Lab** for lag-adjusted policy simulation with uncertainty bands
* **Grounded AI Assistant** enforcing strict `[SUPPORTED BY DATA]` / `[INTERPRETATION]` / `[NOT AVAILABLE IN DATA]` boundaries

---

## 🔬 The Core Computational Engines

### 1. 🌌 ENGINE 01 — DATA UNIVERSE
* **Global Curated Catalog:** Pre-loaded with longitudinal panel datasets (e.g., *World Bank & UNESCO: Global Education, Digital Connectivity & Economic Output, 2000–2023*).
* **High-Performance In-Memory Querying:** Powered by **DuckDB** and **Pandas** for lightning-fast OLAP filtering, variable extraction, and aggregation.
* **Data Health & Cleaning:** Instant automated audits of non-null counts, null percentages, variance, and quartiles. One-click imputation (mean, median) and listwise deletion.
* **Live API Connectors:** Integrated World Bank Live API connector with an automated, authenticated fallback mirror for zero-failure demonstration.
* **Community Dataset Library:** Minimal friction publishing (`Dataset Name` + `Source/License Link` + auto-detected metadata schema).

### 2. 📊 ENGINE 02 — RESEARCH & STATISTICAL LAB
* **100% Deterministic Computation (Zero Number Hallucination):** Numerical calculations are strictly executed by **SciPy** and **Statsmodels** in Python. The AI *never* invents coefficients, $R^2$, or $p$-values.
* **Correlation Analysis:** Pearson & Spearman correlation matrices with two-tailed significance testing ($p < 0.05, p < 0.01$).
* **OLS Multiple Linear Regression:**
  * Dependent Target ($Y$) vs. Independent Regressors ($X_1, X_2, \dots$)
  * Ordinary Least Squares with Constant Intercept
  * Exact $R^2$, Adjusted $R^2$, $F$-statistic, $F$ $p$-value, and residual diagnostics
  * Full coefficient breakdowns: Standard Error, $t$-statistic, $p$-value, and 95% Confidence Intervals $[ \text{Lower}, \text{Upper} ]$.

### 3. 🔮 ENGINE 03 — DISCOVERY & SCENARIO LAB
* **Evidence-Backed Discovery Cards:** Instead of generic summaries, DELTASCOPE synthesizes structured discovery cards containing:
  1. *Observation:* Empirical trend or association identified in the data.
  2. *Evidence Pill:* Specific method, test statistic, $p$-value, sample size $N$, and statistical significance flag.
  3. *Interpretation:* Meaning of the structural relationship.
  4. *Alternative Explanations:* Confounding factors and institutional variables.
  5. *Limitations:* Explicit demarcation of correlation vs. causation.
  6. *Suggested Research Questions (RQs):* Testable hypotheses for subsequent research.
* **Scenario Intelligence & Dynamic Simulation:**
  * **Mode 1 (Data-Based Scenario):** Normalized empirical sample elasticity $(\beta \cdot \frac{\bar{X}}{\bar{Y}})$.
  * **Mode 2 (Assumption-Based What-If Simulation):** Interactive sliders allowing researchers to simulate policy shifts (e.g., $+10\%$ in Education Expenditure) over a 5-year horizon.
  * **Lag-Adjusted Dynamics:** Incorporates structural implementation gestation lags before policy returns manifest.
  * **Uncertainty Intervals:** Expanding error bounds ($\pm 1.96 \sigma \sqrt{t}$) illustrating future uncertainty.
  * **Scientific Disclaimer:** Explicitly communicates model assumptions and disclaims deterministic prophecy.

---

## 🤖 Grounded AI Research Assistant (Demo AI vs. Live AI)

DELTASCOPE strictly adheres to academic and engineering transparency:
* **Demo AI Mode:** Instant, peer-review calibrated qualitative interpretations grounded in the computed statistical objects. Zero network dependency, zero latency, 100% reliable for competitions.
* **Live AI Mode:** Connects dynamically to frontier LLM APIs (OpenAI GPT-4o, Groq Llama-3.3-70B) with structured system prompts enforcing strict adherence to provided statistical summaries and mathematical constraints.

---

## 🏛️ Technical Architecture (Modular Monolith)

```
c:\Devpost Kairo project\
├── backend/
│   ├── app/
│   │   ├── main.py                     # FastAPI entry point & CORS configuration
│   │   ├── api/routes.py               # REST API endpoints
│   │   ├── schemas/models.py           # Pydantic v2 type contracts
│   │   ├── data_engine/                # DuckDB & Pandas OLAP querying & cleaning
│   │   ├── stats_engine/calculator.py  # SciPy & Statsmodels deterministic computation
│   │   ├── discovery_engine/           # Statistical pattern & anomaly discovery
│   │   ├── scenario_engine/            # Elasticity & dynamic scenario simulation
│   │   └── ai_engine/                  # Grounded AI prompts & Provider abstraction
│   ├── data/curated/                   # Verified World Bank datasets (480 panel rows)
│   └── test_backend.py                 # Full 10-step automated pipeline verification
└── frontend/                           # Next.js 14/15 App Router, Tailwind CSS, TypeScript
```

---

## 🚀 Quickstart Guide

### 1. Prerequisites
* Python 3.10+ (Tested on Python 3.14)
* Node.js 18+ (Tested on Node.js v24)

### 2. Backend Setup
```bash
# In project root
python -m pip install -r backend/requirements.txt
# Or: pip install fastapi uvicorn pydantic pandas statsmodels scipy duckdb httpx

# Run automated backend pipeline verification (10/10 tests)
$env:PYTHONPATH="backend"
python backend/test_backend.py

# Start FastAPI Server (Runs on http://localhost:8000)
python backend/app/main.py
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
# Opens on http://localhost:3000
```

---

## ⏱️ The 2-Minute-45-Second Guided Demo Script (< 3 Minutes for Judges)

| Timestamp | Phase | What to Demonstrate on Screen |
|---|---|---|
| **00:00 – 00:20** | **The Problem** | Show modern research fragmentation. Introduce DELTASCOPE: *Data → Econometrics → Evidence → Scenario → Grounded AI*. |
| **00:20 – 00:45** | **Data Universe & Upload** | Show balanced panel (480 rows), completeness audit, 1-click imputation, and custom CSV/Excel Document Upload. |
| **00:45 – 01:25** | **Statistical & Econometric Lab** | Run Pooled OLS ($Y =$ GDP, $X =$ Education + Internet), toggle **Country Fixed Effects**, inspect VIF/DW/JB diagnostics, and click **Export Model (.py / .json)**. |
| **01:25 – 01:55** | **Discovery Engine** | Open Evidence Cards showing calculated statistics, confounders, limitations, and suggested research questions. |
| **01:55 – 02:25** | **Scenario Lab & Grounded AI** | Adjust the policy slider ($+12\%$ Education Spend), show 5-year projections, then trigger **Negative Anti-Hallucination Audit** proving zero fabricated parameters. |
| **02:25 – 02:45** | **Export Dossier & Wrap-up** | Click **Export Dossier (.md)** to download the full reproducible academic report. |

---

## 🚀 Cloud Deployment Ready

* **Backend (Render / Railway / Docker):** Includes [`render.yaml`](render.yaml) and [`backend/Dockerfile`](backend/Dockerfile). Uses `$PORT` and `ENV=production` automatically.
* **Frontend (Vercel / Netlify):** Reads `NEXT_PUBLIC_API_URL` (see [`frontend/.env.example`](frontend/.env.example)).
* **Local Folder Launcher:** Open [`index.html`](index.html) or double-click [`start_deltascope.bat`](start_deltascope.bat) on Windows.

---

## 📜 Academic Integrity & License
* **License:** [MIT License](LICENSE)
* **Attribution:** Synthetic benchmark dataset calibrated from World Bank WDI & UNESCO Institute for Statistics definitions (CC-BY 4.0).
