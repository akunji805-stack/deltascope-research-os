# Implementation Plan

## Overview

These tasks verify and document DELTASCOPE's existing econometric computation layer. The existing test suite already covers integration-level verification; the tasks below add property-based tests that formally verify the correctness properties specified in the design document, then confirm the full pipeline passes end-to-end.

---

## Task Dependency Graph

```json
{
  "waves": [
    {"id": 0, "tasks": ["1", "10"]},
    {"id": 1, "tasks": ["2", "3", "4", "5", "6", "7", "8"]},
    {"id": 2, "tasks": ["9"]}
  ]
}
```

Tasks 1 and 10 must complete first: Task 1 confirms the existing suite passes as a baseline; Task 10 ensures `hypothesis` is available. Tasks 2–8 are independent of each other and implement the property tests in parallel. Task 9 runs the full suite and confirms no regressions.

---

## Tasks

- [x] 1. Verify existing backend test suite passes 12/12
  - Run `$env:PYTHONPATH="backend"; python backend/test_backend.py` from workspace root
  - Confirm all 12 steps print `[PASS]` and the final line reads `ALL 12 DELTASCOPE BACKEND PIPELINE TESTS PASSED!`
  - **Requirement coverage:** Req 1 AC1–9, Req 2 AC1–7, Req 3 AC1–8, Req 4 AC1–8, Req 5 AC1–7
  - **File:** `backend/test_backend.py`

- [x] 2. Write property tests for Pooled OLS coefficient structure
  - Create `backend/tests/test_econometric_properties.py`
  - Install `hypothesis` if not already present in `backend/requirements.txt`
  - Implement a `hypothesis` strategy that generates random numeric DataFrames with ≥ 3 rows and 1–3 feature columns, no zero-variance columns, all finite values
  - Write a property test verifying Property 1: `len(result.coefficients) == len(features) + 1`, `result.coefficients[0].variable == "Intercept (const)"`, and all feature names present in subsequent entries
  - Write a property test verifying Property 9: all coefficient, std_err, r_squared, and diagnostic fields are `math.isfinite`
  - Write a property test verifying Property 10: coefficient values satisfy `abs(v - round(v, 4)) < 1e-10` and DW satisfies `abs(v - round(v, 3)) < 1e-10`
  - **Requirement coverage:** Req 1 AC1–9, Req 5 AC6
  - **File:** `backend/tests/test_econometric_properties.py`

- [x] 3. Write property tests for Fixed Effects within-transformation and coefficient structure
  - Add to `backend/tests/test_econometric_properties.py`
  - Implement a `hypothesis` strategy that generates panel DataFrames with a `country_code` column containing ≥ 2 distinct country codes, ≥ 4 observations per country, and 1–2 numeric feature columns
  - Write a property test verifying Property 2: `result.coefficients[0].variable == "Country Fixed Effects (Within Absorbed)"` and `result.coefficients[0].coefficient == 0.0`
  - Write a property test verifying Property 3: for each country in the input, the absolute per-country mean of each feature in the demeaned DataFrame is less than `1e-9`
  - **Requirement coverage:** Req 2 AC1–7
  - **File:** `backend/tests/test_econometric_properties.py`

- [x] 4. Write property tests for econometric diagnostic constraints
  - Add to `backend/tests/test_econometric_properties.py`
  - Write a property test verifying Property 4: `0.0 <= result.diagnostics.durbin_watson <= 4.0` across all valid regression inputs
  - Write a property test verifying Property 6: `result.diagnostics.vif[f] >= 1.0` for all features in multi-feature regressions
  - Write a property test verifying that `result.diagnostics` is not `None` for both `pooled_ols` and `fixed_effects` model types (Req 3 AC8, Req 2 AC7)
  - Write a targeted test verifying single-feature regression sets `vif[feature] == 1.0` exactly (Req 3 AC6)
  - **Requirement coverage:** Req 3 AC1–8
  - **File:** `backend/tests/test_econometric_properties.py`

- [x] 5. Write property tests for upload pipeline round-trip and format rejection
  - Add to `backend/tests/test_econometric_properties.py`
  - Write a property test verifying Property 7: generate random in-memory CSV bytes with N rows (1–100), upload via `TestClient`, and assert `response.json()["row_count"] == N`
  - Write a parameterized test verifying Property 8: submit files with extensions `.pdf`, `.parquet`, `.zip`, `.html` and assert HTTP 400 with `"Supported document formats"` in `detail`
  - Clean up any uploaded test files in `teardown` or using `pytest` fixtures
  - **Requirement coverage:** Req 4 AC1–8
  - **File:** `backend/tests/test_econometric_properties.py`

- [x] 6. Write a determinism test for OLS and Fixed Effects
  - Add to `backend/tests/test_econometric_properties.py`
  - Write a test that calls `StatsCalculator.calculate_regression()` twice with identical inputs on the curated education panel dataset, then asserts that all numerical fields in both `RegressionResult` objects are equal (Property 5)
  - Run for both `pooled_ols` and `fixed_effects` model types
  - **Requirement coverage:** Req 5 AC2
  - **File:** `backend/tests/test_econometric_properties.py`

- [x] 7. Write a zero-variance guard and degenerate input test
  - Add to `backend/tests/test_econometric_properties.py`
  - Write a test that constructs a DataFrame with a constant target column (all values identical) and asserts that `StatsCalculator.calculate_regression()` raises `ValueError` containing `"zero variance"` (Req 1 AC6)
  - Write a test that constructs a DataFrame with fewer rows than features + 2 and asserts `ValueError` containing `"Insufficient observations"` (Req 1 AC7)
  - Write a test that constructs a DataFrame with a constant feature column and asserts `ValueError` identifying the zero-variance feature (Req 1 AC6)
  - **Requirement coverage:** Req 1 AC6–7
  - **File:** `backend/tests/test_econometric_properties.py`

- [x] 8. Write a fixed-effects fallback test for non-panel datasets
  - Add to `backend/tests/test_econometric_properties.py`
  - Write a test that submits `model_type = "fixed_effects"` with a dataset that has no `country_code` column, and asserts that the returned `result.model_type == "pooled_ols"` (Req 2 AC5)
  - **Requirement coverage:** Req 2 AC5
  - **File:** `backend/tests/test_econometric_properties.py`

- [x] 9. Run the full property test suite and confirm all tests pass
  - Run `$env:PYTHONPATH="backend"; python -m pytest backend/tests/test_econometric_properties.py -v` from workspace root
  - All tests in the file must pass with no failures or errors
  - Re-run the existing integration suite to confirm no regressions: `$env:PYTHONPATH="backend"; python backend/test_backend.py`
  - **File:** `backend/tests/test_econometric_properties.py`

- [x] 10. Add `hypothesis` to backend/requirements.txt if not already present
  - Check whether `hypothesis` appears in `backend/requirements.txt`
  - If absent, add `hypothesis>=6.100.0` on a new line
  - Run `pip install hypothesis` in the backend environment to confirm installation
  - **File:** `backend/requirements.txt`

---

## Notes

- All property tests in `backend/tests/test_econometric_properties.py` import `StatsCalculator` and `DataService` directly; they do not go through the HTTP layer except for the upload round-trip test (Task 5), which uses `FastAPI.TestClient` to exercise the full upload route.
- The existing `backend/test_backend.py` pipeline is an integration-level suite; the new property tests in Task 2–8 are unit/property-level and complement it rather than replace it.
- When running pytest, set `PYTHONPATH=backend` so that `from app.stats_engine.calculator import stats_calculator` resolves correctly.
- Uploaded test files must be cleaned up after each test to prevent dataset ID collisions across test runs. Use `pytest` fixtures with `yield` and `os.remove` for cleanup.
- The curated dataset ID for the education panel is `global_education_digital_economy_2000_2023`. Task 6 uses this fixture for the determinism test because it is a stable, pre-loaded dataset with known properties.
- `hypothesis` settings for the property tests should use `max_examples=100` and `suppress_health_check=[HealthCheck.too_slow]` to balance coverage with execution time in CI.
