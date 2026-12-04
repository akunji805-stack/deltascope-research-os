# DELTASCOPE — Product Steering

## What DELTASCOPE Is

DELTASCOPE is a unified research and data intelligence workspace. It collapses the typical researcher workflow — download, clean, regress, interpret, simulate, write up — into a single cohesive application built on a strict chain of deterministic computation followed by grounded AI narration.

**Tagline:** *From Data to Discovery. From Discovery to Possibility.*

---

## The Four-Engine Pipeline

The product is organized as a linear pipeline. Each engine hands structured, typed output to the next. Nothing skips a stage.

```
[ Data Universe ]  ──>  [ Statistical Lab ]  ──>  [ Discovery Engine ]  ──>  [ Scenario Lab ]
   Explore & Clean         Deterministic Math         Evidence Cards           Dynamic What-If
```

### Engine 01 — Data Universe
- Displays a curated catalog of longitudinal panel datasets (default: World Bank & UNESCO, 2000–2023, 480 rows × 20 countries × 24 years).
- Accepts user uploads in CSV, TSV, TXT, JSON, XLSX, XLS. All formats normalize to a canonical in-memory CSV.
- Runs automated column audits: non-null counts, null percentages, variance, quartile breakdowns.
- Offers one-click data cleaning: mean imputation, median imputation, listwise deletion, range filtering.
- Includes a live World Bank API connector (`/api/connectors/worldbank`) with a calibrated benchmark fallback for zero-failure demos.
- Community dataset publishing requires only a dataset name and a source/license link; metadata is auto-detected.

### Engine 02 — Statistical Lab
- All numerical output comes exclusively from Python SciPy and Statsmodels. No AI model ever produces a coefficient, R², p-value, F-statistic, or confidence interval.
- Supports Pearson and Spearman correlation matrices with two-tailed significance testing.
- Supports two regression specifications:
  - **Pooled OLS** with HC1 heteroskedasticity-robust standard errors and an estimated intercept.
  - **Country Fixed Effects (Within-Estimator)** via entity demeaning with HC1 robust SEs; absorbs time-invariant intercepts.
- Reports full coefficient tables: coefficient, standard error, t-statistic, p-value, 95% CI lower and upper bounds.
- Reports econometric diagnostics: Durbin-Watson (serial correlation), Jarque-Bera (normality), VIF (multicollinearity).
- Returns results as typed Pydantic v2 `RegressionResult` and `CorrelationResult` objects.

### Engine 03 — Discovery Engine
- Automatically synthesizes structured `DiscoveryCard` objects from computed statistics.
- Each card contains five mandatory sections: Observation, Evidence Pill (method + stat + p-value + N + significance flag), Interpretation, Alternative Explanations (confounders), Limitations (explicit correlation ≠ causation), and Suggested Research Questions.
- Three built-in discovery types: pattern association (strongest significant correlation), trend acceleration (CAGR divergence), data gap (highest-missingness variable).
- Discovery cards are grounded — every claim references a computed value. No synthetic narratives.

### Engine 04 — Scenario Lab
- Two simulation modes:
  - **Data-Based:** Normalized empirical sample elasticity (β · X̄ / Ȳ) derived from the fitted regression.
  - **Assumption-Based What-If:** Interactive policy slider (e.g., +12% education expenditure) over a user-defined 5-year horizon.
- Incorporates structural implementation gestation lags (`lag_years`, default 2) before policy returns manifest.
- Produces expanding uncertainty intervals (±1.96σ√t) across the forecast horizon.
- Every simulation result carries a mandatory `scientific_disclaimer` and `underlying_assumptions` list that the UI must display.

---

## AI Research Assistant

The assistant operates in two modes, both subject to the zero-hallucination boundary rules in `scientific-integrity.md`.

- **Demo AI Mode:** Fully deterministic, hand-written response templates keyed on `query_type` (`explain_dataset`, `suggest_questions`, `methodology_advice`, `interpret_results`, `negative_check`). Zero network dependency. Used by default for demos and competitions.
- **Live AI Mode:** Routes to Groq Llama-3.3-70B (preferred) or OpenAI GPT-4o-mini. A structured system prompt is prepended that forbids fabricating numbers and requires strict adherence to the passed `stats_context` JSON. Temperature is fixed at 0.2. Live AI falls back to Demo AI on any provider error, with transparent `fallback_reason` disclosure to the UI.

---

## Target Users

- Academic researchers and graduate students running panel econometrics.
- Policy analysts and development economists who need reproducible scenario modeling.
- Data competition judges who require a live anti-hallucination audit trail.
- Anyone who currently splits this workflow across Excel, R/SPSS, a generic chatbot, and a whiteboard.

---

## Key Product Constraints

- Every numerical claim presented to users must trace back to a SciPy or Statsmodels computation.
- The UI must render the `scientific_disclaimer` and boundary tags (`[SUPPORTED BY DATA]`, `[INTERPRETATION]`, `[NOT AVAILABLE IN DATA]`) without truncation.
- Export artifacts (`.md` dossier, `.py`/`.json` model export) must include full reproducibility metadata: dataset ID, model specification, N, all coefficients, all diagnostics.
- Do not add unrequested features. Scope changes require explicit user approval.
