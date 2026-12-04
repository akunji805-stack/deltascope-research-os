# Design Document

## Overview

This document describes the technical design of DELTASCOPE's econometric computation layer as it currently exists, maps every acceptance criterion to its implementing code, and specifies the correctness properties used for formal verification. The design covers four subsystems: Pooled OLS, Country Fixed Effects (Within-Estimator), the diagnostic triad (VIF, Durbin-Watson, Jarque-Bera), and the multi-format upload pipeline.

---

## Architecture

```
HTTP Request
     │
     ▼
routes.py (/api/stats/regression, /api/datasets/upload)
     │
     ├─── DataService.load_dataframe()          ← DuckDB read_csv_auto → pandas DataFrame
     │         backend/app/data_engine/data_service.py
     │
     ├─── StatsCalculator.calculate_regression()
     │         backend/app/stats_engine/calculator.py
     │         ├── Pooled OLS path  → sm.add_constant → sm.OLS(cov_type="HC1")
     │         └── Fixed Effects path → entity_demean → sm.OLS(cov_type="HC1")
     │
     └─── Pydantic v2 Serialization
              RegressionResult → EconometricDiagnostics
              (all NaN values sanitized before serialization)
```

The computation-to-API information flow is strictly one-directional. No value is computed outside SciPy/Statsmodels; no value is modified after it leaves the OLSResults object (beyond rounding and NaN sanitization).

---

## Components and Interfaces

### StatsCalculator

**File:** `backend/app/stats_engine/calculator.py`

**Public interface:**
- `StatsCalculator.calculate_regression(df, target, features, model_type) -> RegressionResult`
  - `df`: pandas DataFrame containing the target, feature, and optionally `country_code` columns.
  - `target`: string column name for the dependent variable.
  - `features`: list of string column names for independent variables.
  - `model_type`: `"pooled_ols"` (default) or `"fixed_effects"`.
  - Returns a fully populated `RegressionResult` with an embedded `EconometricDiagnostics` object.
  - Raises `ValueError` on degenerate inputs (insufficient observations, zero-variance columns).

- `StatsCalculator.calculate_correlation(df, variables, method) -> CorrelationResult`
  - `method`: `"pearson"` or `"spearman"`.
  - Returns an N×N correlation matrix and matching p-value matrix.

**Dependencies:** SciPy ≥ 1.13, Statsmodels ≥ 0.14, NumPy ≥ 1.26, pandas ≥ 2.2.

### DataService

**File:** `backend/app/data_engine/data_service.py`

**Public interface:**
- `DataService.load_dataframe(dataset_id) -> pd.DataFrame` — DuckDB-backed CSV loader with in-memory cache.
- `DataService.list_datasets() -> List[DatasetMeta]` — enumerates curated and uploaded datasets.
- `DataService.get_preview(dataset_id, limit) -> Dict` — returns first N rows as JSON-serializable records.
- `DataService.get_column_summaries(dataset_id) -> List[ColumnSummary]` — computes per-column descriptive statistics.
- `DataService.clean_dataset(dataset_id, action, columns, params) -> Dict` — applies in-place cleaning operations.
- `DataService.fetch_worldbank_live(country, indicator, start_year, end_year) -> Dict` — async World Bank API connector with graceful fallback.

**Upload route interface** (`backend/app/api/routes.py`):
- `POST /api/datasets/upload` — accepts `multipart/form-data` with `file` (required), `dataset_name` (optional), `source_link` (optional).
- Validates extension, sanitizes name, normalizes to UTF-8 CSV, invalidates cache, returns `DatasetMeta`-compatible JSON.

### Pydantic Data Models

**File:** `backend/app/schemas/models.py`

| Model | Purpose |
|---|---|
| `RegressionRequest` | Input contract for `/api/stats/regression` |
| `RegressionResult` | Full regression output including diagnostics |
| `RegressionCoefficient` | Per-variable coefficient with inferential statistics |
| `EconometricDiagnostics` | DW, JB stat, JB p-value, VIF dict, model specification |
| `CorrelationRequest` / `CorrelationResult` | Bivariate correlation matrix I/O |
| `DatasetMeta` | Dataset catalog entry |
| `ColumnSummary` | Per-column descriptive statistics |
| `DiscoveryCard` / `DiscoveryEvidence` | Structured evidence card from the Discovery Engine |

### DiscoveryEngine

**File:** `backend/app/discovery_engine/pattern_detector.py`

Calls `StatsCalculator.calculate_correlation()` internally to compute evidence for `DiscoveryCard` objects. The `is_statistically_significant` field is computed as `evidence.p_value < 0.05`; it is never hardcoded.

---

## Component Implementation Detail

### Pooled OLS Estimator

**Implementation path (`model_type = "pooled_ols"`):**

1. Select `[target] + features + ["country_code"]` columns and call `dropna()`.
2. Guard: raise `ValueError` if `len(sub_df) < len(features) + 2` or if any column has zero variance.
3. Add a constant with `sm.add_constant(X, has_constant='add')`.
4. Fit `sm.OLS(y, X_const).fit(cov_type="HC1")`.
5. Extract intercept entry first, then one `RegressionCoefficient` per feature.
6. Compute residual vector diagnostics (DW, JB, VIF).
7. Sanitize NaN in `f_stat`, `f_pvalue`, VIF entries before constructing `RegressionResult`.

**Key implementation details:**
- `conf.loc[f, 0]` / `conf.loc[f, 1]` extracts 95% confidence bounds from `model.conf_int(alpha=0.05)`.
- `adj_r_squared` uses `model.rsquared_adj` with a fallback to `model.rsquared` via `hasattr` guard.
- All coefficient floats are `round(float(...), 4)`; all diagnostic scalars are `round(float(...), 3)`.

### Country Fixed Effects (Within-Estimator)

**Implementation path (`model_type = "fixed_effects"`):**

1. Check for `country_code` in `sub_df.columns`; fall back to Pooled OLS if absent.
2. Apply within-transformation:
   ```python
   demeaned = sub_df.groupby("country_code")[demean_cols].transform(
       lambda col: col - col.mean()
   )
   ```
3. Fit `sm.OLS(y_demeaned, X_demeaned).fit(cov_type="HC1")` without a constant.
4. Insert a placeholder `RegressionCoefficient("Country Fixed Effects (Within Absorbed)", 0.0, ...)` as the first element of the coefficient list.
5. Set `model_specification = "Country Fixed Effects (Within-Estimator, HC1)"` in `EconometricDiagnostics`.
6. Continue to the shared diagnostic block (DW, JB, VIF computed on demeaned residuals).

**Why no constant:** The within-transformation removes all entity-level variation, rendering a constant collinear with the demeaned data. Adding one would inflate standard errors incorrectly.

### Econometric Diagnostic Triad

| Diagnostic | Function | Output field | Fallback |
|---|---|---|---|
| Durbin-Watson | `statsmodels.stats.stattools.durbin_watson(resid)` | `EconometricDiagnostics.durbin_watson` (3 dp) | `2.0` if `len(resid) <= 2` |
| Jarque-Bera | `statsmodels.stats.stattools.jarque_bera(resid)` | `jarque_bera_stat` (2 dp), `jarque_bera_pvalue` | `0.0` / `1.0` on exception |
| VIF | `statsmodels.stats.outliers_influence.variance_inflation_factor(X, i)` | `EconometricDiagnostics.vif[feature]` (3 dp) | `1.0` for single feature or on exception |

The VIF block is conditional on `len(features) > 1`; for a single-feature model, `vif[features[0]] = 1.0` is set directly.

### Multi-Format Upload Pipeline

**Upload sequence:**

1. `routes.py`: Validate extension against `{".csv", ".tsv", ".txt", ".json", ".xlsx", ".xls"}`. Return HTTP 400 on mismatch.
2. Sanitize filename: `safe_name = "".join(c for c in raw if c.isalnum() or c == "_")`.
3. Write raw bytes to a temporary path under `UPLOADS_DIR`.
4. Parse with format-specific reader: `pd.read_excel` for `.xlsx`/`.xls`; `pd.read_json` for `.json`; `pd.read_csv(sep="\t")` for `.tsv`; `pd.read_csv` (with `sep=None, engine="python"` fallback) for `.csv`/`.txt`.
5. Save as UTF-8 CSV with `df.to_csv(dest_path, index=False)`.
6. `finally`: delete temp file unconditionally.
7. Invalidate `data_service.cached_dfs[safe_name]` if present.
8. Reload via `load_dataframe` (DuckDB `read_csv_auto`) to verify row count.
9. Return `{"status": "success", "dataset_id": ..., "row_count": ..., "column_count": ..., "columns": [...]}`.

---

## Data Models

```
RegressionResult
├── target_variable: str
├── features: List[str]
├── model_type: str               # "pooled_ols" | "fixed_effects"
├── r_squared: float              # rounded to 4 dp
├── adj_r_squared: float          # rounded to 4 dp
├── f_stat: float                 # rounded to 3 dp; 0.0 on NaN
├── f_pvalue: float               # 0.0 on NaN
├── n_observations: int
├── coefficients: List[RegressionCoefficient]
│   └── variable, coefficient, std_err, t_stat, p_value,
│       conf_lower, conf_upper   # all 4 dp
├── residuals_summary: Dict[str, float]   # mean, std, min, max (4 dp)
└── diagnostics: EconometricDiagnostics
    ├── durbin_watson: float      # 3 dp, range [0, 4]
    ├── jarque_bera_stat: float   # 2 dp
    ├── jarque_bera_pvalue: float
    ├── vif: Dict[str, float]     # 3 dp per feature
    └── model_specification: str
```

---

## Error Handling

### Degenerate Input Guards (StatsCalculator)

| Condition | Error type | Message |
|---|---|---|
| `len(complete_rows) < len(features) + 2` | `ValueError` | `"Insufficient observations (N) for K features."` |
| Target variable has zero variance | `ValueError` | `"Target variable 'X' has zero variance (constant values). Cannot estimate OLS."` |
| Any feature has zero variance | `ValueError` | `"Feature 'X' has zero variance (constant values). Cannot estimate OLS."` |

These are raised before any Statsmodels call and surfaced as HTTP 400 by the route handler.

### NaN / Exception Fallbacks

| Source | Condition | Fallback value |
|---|---|---|
| `model.fvalue` or `model.f_pvalue` | `np.isnan(value)` | `0.0` |
| `jarque_bera(resid)` | Any exception | `stat=0.0`, `pval=1.0` |
| `variance_inflation_factor(X, i)` | Any exception or NaN | `1.0` |
| `durbin_watson(resid)` | `len(resid) <= 2` | `2.0` |
| Fixed effects without `country_code` | Missing column | Fall back to Pooled OLS; `model_type` updated in result |

### Upload Pipeline Errors

| Condition | HTTP status | Detail message |
|---|---|---|
| Unsupported file extension | 400 | `"Supported document formats: CSV, TSV, TXT, JSON, or Excel."` |
| File not found after upload | 404 | `"Dataset not found"` |
| Parse failure (malformed file) | 500 | Exception message from pandas |

Temporary files are always removed in `finally` blocks regardless of parse outcome.

---

## Testing Strategy

### Existing Test Suite

`backend/test_backend.py` runs a 12-step pipeline using `FastAPI.TestClient`. It must pass 12/12 before any backend change is merged. Run with:

```
$env:PYTHONPATH="backend"; python backend/test_backend.py
```

| Test step | Subsystem tested |
|---|---|
| Steps 3–4 | DataService preview and column summaries |
| Step 5 | Pearson correlation matrix |
| Step 6 | Pooled OLS: R², Adj R², N |
| Step 7 | Discovery Engine evidence cards |
| Step 8 | Scenario simulation |
| Step 9 | AI Research Assistant |
| Step 10 | World Bank connector fallback |
| Step 11 | Fixed Effects + all three diagnostics (VIF, DW) |
| Step 12 | CSV upload pipeline |

### Property-Based Testing Candidates

The following correctness properties are strong candidates for property-based test implementation using `hypothesis` (Python):

| Property | Type | Generator |
|---|---|---|
| P1: OLS coefficient identity | Invariant | Random numeric DataFrames with ≥ 3 rows, ≥ 1 feature |
| P2: FE coefficient count | Invariant | Panel DataFrames with `country_code`, ≥ 2 countries |
| P3: Within-transformation mean | Invariant | Panel DataFrames, any numeric features |
| P4: Durbin-Watson range | Invariant | Any valid regression input |
| P5: Determinism | Idempotence | Any valid regression input, run twice |
| P6: VIF lower bound | Invariant | Multi-feature DataFrames |
| P7: Upload round-trip | Round-trip | Random CSV bytes with N rows |
| P8: Unsupported format rejection | Error condition | File extensions outside allowed set |
| P9: NaN sanitization | Invariant | Edge-case DataFrames (near-constant columns, tiny N) |
| P10: Rounding precision | Invariant | Any valid regression input |

### Integration Test Coverage

Steps 6, 11, and 12 of the existing test suite provide integration-level coverage for the core requirements. The panel education dataset (480 rows, 20 countries, 24 years) is the primary test fixture for OLS and Fixed Effects paths. The upload test uses a minimal 5-row synthetic CSV.

---

## Verification Test Map

| Test Step (test_backend.py) | Requirements Covered | Properties Verified |
|---|---|---|
| Step 6 — OLS Regression | Req 1 AC1–9 | P1, P4, P5, P9, P10 |
| Step 11 — Fixed Effects & Diagnostics | Req 2 AC1–7, Req 3 AC1–8 | P2, P3, P4, P6, P9, P10 |
| Step 12 — Document Upload | Req 4 AC1–8 | P7, P8 |
| Step 5 — Correlation Matrix | (supporting, verifies DataService path) | P5 |
| Step 4 — Column Summaries | (verifies DataService load) | P7 partial |

---

## Correctness Properties

### Property 1: OLS Coefficient Identity

**Validates: Requirements 1.4, 1.5**

For any Pooled OLS run on a valid dataset:

```
len(result.coefficients) == len(features) + 1
result.coefficients[0].variable == "Intercept (const)"
{c.variable for c in result.coefficients[1:]} == set(features)
```

Every requested feature has a matching output coefficient and the intercept is always present and first.

### Property 2: Fixed Effects Coefficient Count

**Validates: Requirements 2.3, 2.6**

For any Fixed Effects run on a valid panel dataset:

```
len(result.coefficients) == len(features) + 1
result.coefficients[0].variable == "Country Fixed Effects (Within Absorbed)"
result.coefficients[0].coefficient == 0.0
```

The placeholder is always the first element; every feature follows.

### Property 3: Within-Transformation Column Mean

**Validates: Requirements 2.1**

For the demeaned DataFrame produced by the within-transformation:

```
for each feature f and each country c:
    abs(demeaned.loc[demeaned.country_code == c, f].mean()) < 1e-10
```

The within-transformation leaves the per-country mean of every feature at zero (up to floating-point precision), which is the necessary condition for the within-estimator to correctly absorb fixed effects.

### Property 4: Durbin-Watson Range

**Validates: Requirements 3.1, 3.2**

For every regression result:

```
0.0 <= result.diagnostics.durbin_watson <= 4.0
```

DW is bounded by construction. Any value outside [0, 4] indicates a computation error.

### Property 5: Determinism

**Validates: Requirements 5.2**

For identical inputs `(dataset_id, target, features, model_type)`:

```
result_1 == result_2  for all numerical fields
```

OLS estimation is deterministic on a fixed dataset; two identical calls must produce identical floating-point output.

### Property 6: VIF Lower Bound

**Validates: Requirements 3.5, 3.6, 3.7**

For every feature in every regression result:

```
result.diagnostics.vif[f] >= 1.0  for all f in features
```

VIF = 1 / (1 - R²_j) where R²_j ≥ 0, so the minimum is 1.0. Any value below 1.0 indicates a computation error or NaN substitution failure.

### Property 7: Upload Round-Trip

**Validates: Requirements 4.1, 4.8**

For any file with N data rows uploaded through the pipeline:

```
response.row_count == N
load_dataframe(response.dataset_id).shape[0] == N
```

The persisted row count after serialization and DuckDB reload must equal the original row count.

### Property 8: Unsupported Format Rejection

**Validates: Requirements 4.2**

For any file extension not in `{".csv", ".tsv", ".txt", ".json", ".xlsx", ".xls"}`:

```
response.status_code == 400
"Supported document formats" in response.json()["detail"]
```

### Property 9: NaN Sanitization

**Validates: Requirements 1.8, 5.6**

For every serialized `RegressionResult`:

```
all(math.isfinite(c.coefficient) for c in result.coefficients)
all(math.isfinite(c.std_err) for c in result.coefficients)
math.isfinite(result.r_squared)
math.isfinite(result.diagnostics.durbin_watson)
math.isfinite(result.diagnostics.jarque_bera_stat)
all(math.isfinite(v) for v in result.diagnostics.vif.values())
```

No NaN or Inf should ever reach the JSON response.

### Property 10: Rounding Precision

**Validates: Requirements 1.9**

```
# Coefficients and R² → 4 decimal places
abs(c.coefficient - round(c.coefficient, 4)) < 1e-10  for all c

# Diagnostic scalars → 3 decimal places
abs(result.diagnostics.durbin_watson - round(result.diagnostics.durbin_watson, 3)) < 1e-10
```
