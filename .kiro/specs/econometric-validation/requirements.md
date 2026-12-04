# Requirements Document

## Introduction

This document specifies the correctness, integrity, and verification requirements for DELTASCOPE's statistical computation layer. The system already implements Pooled OLS regression, Country Fixed Effects (Within-Estimator) regression, three econometric diagnostics (Variance Inflation Factor, Durbin-Watson, Jarque-Bera), and a multi-format data ingestion pipeline. These requirements formalize the academic standards that each engine must satisfy and define the properties used to verify computation integrity end-to-end.

The scope covers four subsystems: (1) the Pooled OLS estimator with HC1-robust standard errors, (2) the Country Fixed Effects within-estimator with entity demeaning, (3) the diagnostic triad (VIF, DW, JB), and (4) the CSV/Excel upload and normalization pipeline. Requirements are written against the existing implementation so that they can be verified immediately by the existing test suite and by property-based tests added for formal validation.

## Glossary

- **StatsCalculator**: The Python class in `backend/app/stats_engine/calculator.py` responsible for all regression and correlation computations.
- **DataService**: The Python class in `backend/app/data_engine/data_service.py` responsible for file ingestion, DuckDB-based OLAP loading, and CSV normalization.
- **Pooled_OLS**: The Ordinary Least Squares estimator applied across all panel observations without entity or time fixed effects, using HC1 heteroskedasticity-robust covariance.
- **FE_Estimator**: The Country Fixed Effects within-estimator that removes entity-specific means (entity demeaning) before OLS estimation.
- **HC1**: The heteroskedasticity-consistent covariance estimator (MacKinnon-White HC1) applied to both regression specifications.
- **VIF**: Variance Inflation Factor — a scalar per predictor that quantifies multicollinearity relative to the remaining predictors.
- **DW**: Durbin-Watson statistic — a scalar in [0, 4] measuring first-order serial correlation in OLS residuals.
- **JB**: Jarque-Bera test statistic and p-value — a chi-squared test measuring deviation of residual skewness and kurtosis from normality.
- **RegressionResult**: The Pydantic v2 response model defined in `backend/app/schemas/models.py` that serializes all regression outputs.
- **EconometricDiagnostics**: The Pydantic v2 nested model within `RegressionResult` that serializes DW, JB stat, JB p-value, VIF dict, and model specification string.
- **DiscoveryCard**: The Pydantic v2 response model for a structured evidence card emitted by the Discovery Engine.
- **Panel_Dataset**: A dataset organized as country-year observations with a `country_code` string column and a numeric `year` column.
- **Within_Transformation**: The entity-demeaning step that subtracts each country's column mean from every observation of that country, absorbing time-invariant country effects.
- **Upload_Pipeline**: The sequence of steps in `DataService` and the `/api/datasets/upload` route that accept a file, normalize it to UTF-8 CSV, persist it, and return metadata.

---

## Requirements

### Requirement 1: Pooled OLS Regression with HC1-Robust Standard Errors

**User Story:** As a researcher, I want to run a pooled OLS regression on a panel dataset, so that I can obtain coefficient estimates with heteroskedasticity-robust standard errors that meet academic reporting standards.

#### Acceptance Criteria

1. WHEN a regression request specifies `model_type = "pooled_ols"` and at least one feature variable, THE StatsCalculator SHALL fit an OLS model using Statsmodels `sm.OLS` with HC1 robust covariance estimation (`cov_type="HC1"`).
2. WHEN the OLS model is fitted, THE StatsCalculator SHALL add a constant term to the design matrix via `sm.add_constant(X, has_constant='add')` before estimation.
3. WHEN the OLS model is fitted, THE StatsCalculator SHALL return a `RegressionResult` containing `r_squared`, `adj_r_squared`, `f_stat`, `f_pvalue`, and `n_observations` as finite non-NaN float values.
4. WHEN the fitted model contains a constant term, THE StatsCalculator SHALL include an `Intercept (const)` entry in the `coefficients` list as the first element.
5. FOR ALL feature variables in the request, THE StatsCalculator SHALL include a `RegressionCoefficient` entry containing `coefficient`, `std_err`, `t_stat`, `p_value`, `conf_lower`, and `conf_upper`, all rounded to 4 decimal places.
6. WHEN the design matrix contains a feature with zero variance across all observations, THEN THE StatsCalculator SHALL raise a `ValueError` with a descriptive message identifying the zero-variance feature by name.
7. WHEN the number of complete observations after `dropna()` is fewer than the number of features plus 2, THEN THE StatsCalculator SHALL raise a `ValueError` indicating insufficient observations.
8. IF `np.nan` values are produced for `f_stat` or `f_pvalue`, THEN THE StatsCalculator SHALL substitute `0.0` as the serialized value.
9. THE StatsCalculator SHALL round all coefficient and R² values to exactly 4 decimal places and all diagnostic scalars to exactly 3 decimal places before serialization.

---

### Requirement 2: Country Fixed Effects (Within-Estimator) with HC1-Robust Standard Errors

**User Story:** As a researcher studying panel data, I want to run a country fixed effects regression, so that I can remove time-invariant country heterogeneity and obtain within-country coefficient estimates.

#### Acceptance Criteria

1. WHEN a regression request specifies `model_type = "fixed_effects"` and the dataset contains a `country_code` column, THE StatsCalculator SHALL apply the Within_Transformation by subtracting each country's column mean from all observations of that country for the target and all feature columns.
2. WHEN the Within_Transformation is applied, THE StatsCalculator SHALL fit `sm.OLS` on the demeaned variables using HC1 robust covariance, without adding a constant term.
3. WHEN the fixed effects model is fitted, THE StatsCalculator SHALL include a placeholder `RegressionCoefficient` entry labelled `"Country Fixed Effects (Within Absorbed)"` with all numeric fields set to `0.0` as the first element of the `coefficients` list.
4. WHEN the fixed effects model is fitted, THE StatsCalculator SHALL set the `model_specification` field of `EconometricDiagnostics` to the string `"Country Fixed Effects (Within-Estimator, HC1)"`.
5. WHEN a fixed effects request is submitted but the dataset does not contain a `country_code` column, THE StatsCalculator SHALL fall back to Pooled_OLS estimation and set `model_type` to `"pooled_ols"` in the returned `RegressionResult`.
6. FOR ALL feature variables in a fixed effects request, THE StatsCalculator SHALL return `RegressionCoefficient` entries with the same field structure as Pooled_OLS results, all rounded to 4 decimal places.
7. THE StatsCalculator SHALL return a `RegressionResult` with an `EconometricDiagnostics` object present (not `None`) for every successful fixed effects regression.

---

### Requirement 3: Econometric Diagnostic Triad (VIF, Durbin-Watson, Jarque-Bera)

**User Story:** As a researcher, I want automated econometric diagnostics alongside every regression, so that I can assess multicollinearity, serial correlation, and residual normality without running separate tests.

#### Acceptance Criteria

1. THE StatsCalculator SHALL compute the Durbin-Watson statistic using `statsmodels.stats.stattools.durbin_watson` on the OLS residual vector after every regression and include the result as `EconometricDiagnostics.durbin_watson`, rounded to 3 decimal places.
2. THE DW value returned by StatsCalculator SHALL lie in the closed interval [0.0, 4.0] for all valid inputs.
3. THE StatsCalculator SHALL compute the Jarque-Bera test using `statsmodels.stats.stattools.jarque_bera` on the OLS residual vector and include `jarque_bera_stat` (rounded to 2 decimal places) and `jarque_bera_pvalue` as fields in `EconometricDiagnostics`.
4. IF the Jarque-Bera computation raises an exception for any input, THEN THE StatsCalculator SHALL substitute `0.0` for `jarque_bera_stat` and `1.0` for `jarque_bera_pvalue` to indicate no detected non-normality.
5. WHEN the regression includes more than one feature variable, THE StatsCalculator SHALL compute the VIF for each feature using `statsmodels.stats.outliers_influence.variance_inflation_factor` and populate the `EconometricDiagnostics.vif` dictionary with feature names as keys and rounded VIF values as values.
6. WHEN the regression includes exactly one feature variable, THE StatsCalculator SHALL set the VIF for that feature to `1.0` in the `EconometricDiagnostics.vif` dictionary, since single-predictor multicollinearity is undefined.
7. IF `variance_inflation_factor` raises an exception or returns `np.nan` for any feature, THEN THE StatsCalculator SHALL substitute `1.0` as the VIF value for that feature.
8. THE StatsCalculator SHALL include the `EconometricDiagnostics` object in every `RegressionResult` regardless of model type (Pooled_OLS or FE_Estimator).

---

### Requirement 4: CSV and Multi-Format Upload Pipeline

**User Story:** As a researcher, I want to upload data files in common formats and have them normalized to a queryable dataset, so that I can immediately run statistical analyses without manual conversion.

#### Acceptance Criteria

1. WHEN a file with extension `.csv`, `.tsv`, `.txt`, `.json`, `.xlsx`, or `.xls` is submitted to the Upload_Pipeline, THE DataService SHALL parse the file, normalize it to a UTF-8 CSV, persist it under `backend/data/uploads/`, and return a success response containing `dataset_id`, `row_count`, `column_count`, and `columns`.
2. WHEN a file with an extension outside the supported set is submitted, THEN THE Upload_Pipeline SHALL return an HTTP 400 response with the detail `"Supported document formats: CSV, TSV, TXT, JSON, or Excel."`.
3. WHEN an uploaded file is successfully persisted, THE DataService SHALL invalidate any cached DataFrame for the same `dataset_id` so that subsequent loads reflect the uploaded content.
4. WHEN a dataset is loaded via `DataService.load_dataframe`, THE DataService SHALL use DuckDB `read_csv_auto` for CSV files, ensuring the returned DataFrame contains the same columns as the uploaded file.
5. WHEN a `.xlsx` or `.xls` file is submitted, THE DataService SHALL parse it using `pandas.read_excel` before normalizing to CSV.
6. WHEN a temporary file is created during upload processing, THE Upload_Pipeline SHALL delete the temporary file in a `finally` block regardless of whether parsing succeeds or fails.
7. WHEN a dataset name contains spaces, hyphens, or non-alphanumeric characters, THE Upload_Pipeline SHALL sanitize the name to a lowercase alphanumeric string with underscores as the only separator before constructing the file path.
8. FOR ALL uploaded datasets, THE DataService SHALL return a `row_count` in the success response that equals the number of data rows (excluding the header) in the persisted CSV.

---

### Requirement 5: Computation Integrity and Scientific Boundary Enforcement

**User Story:** As a data integrity engineer, I want to verify that all statistical numbers flow deterministically from SciPy/Statsmodels to the API response without modification, so that the system maintains its foundational scientific integrity guarantee.

#### Acceptance Criteria

1. THE StatsCalculator SHALL derive all coefficient values, standard errors, t-statistics, p-values, and confidence intervals exclusively from the fitted Statsmodels `OLSResults` object; no values shall be hardcoded or supplemented outside the computation path.
2. WHEN the same dataset, target variable, and feature list are submitted in two identical requests, THE StatsCalculator SHALL return identical `r_squared`, `adj_r_squared`, coefficient values, and diagnostic values in both responses (deterministic computation).
3. THE StatsCalculator SHALL NOT interpolate, estimate, or approximate any statistical result for a variable that is absent from the loaded DataFrame.
4. WHEN `EconometricDiagnostics.is_statistically_significant` is derived for a `DiscoveryCard`, THE DiscoveryEngine SHALL evaluate it as `evidence.p_value < 0.05`; it SHALL NOT be asserted as a constant.
5. FOR ALL `DiscoveryCard` objects returned by the Discovery Engine, THE DiscoveryEngine SHALL populate `evidence.sample_size` with the actual row count after `dropna()` on the variables used in that card's computation.
6. THE StatsCalculator SHALL sanitize `np.nan` to safe numeric defaults (`0.0` for statistics, `1.0` for p-values indicating no effect) before serializing any `RegressionResult` or `EconometricDiagnostics` field.
7. WHERE the OLS model's `rsquared_adj` attribute is unavailable, THE StatsCalculator SHALL fall back to `rsquared` for the `adj_r_squared` field rather than raising an exception.
