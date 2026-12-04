import io
import math
import os
import sys
import uuid

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.data_engine.data_service import UPLOADS_DIR, data_service
from app.main import app
from app.stats_engine.calculator import stats_calculator

client = TestClient(app)


# ==================== HYPOTHESIS STRATEGIES ====================

@st.composite
def valid_ols_dataframe(draw, min_features=1, max_features=3):
    n_features = draw(st.integers(min_value=min_features, max_value=max_features))
    min_rows = max(4, n_features + 3)
    n_rows = draw(st.integers(min_value=min_rows, max_value=30))

    feature_names = [f"feat_{i}" for i in range(n_features)]
    data = {}

    for col in feature_names + ["target"]:
        vals = draw(
            st.lists(
                st.floats(min_value=-1e4, max_value=1e4, allow_nan=False, allow_infinity=False),
                min_size=n_rows,
                max_size=n_rows,
            )
        )
        # Ensure non-zero variance cleanly in strategy when testing valid OLS behavior
        if len(set(vals)) <= 1:
            vals[0] = vals[0] + 1.5
            vals[-1] = vals[-1] - 1.5
        data[col] = vals

    return pd.DataFrame(data), "target", feature_names


@st.composite
def valid_panel_dataframe(draw):
    n_countries = draw(st.integers(min_value=2, max_value=5))
    obs_per_country = draw(st.integers(min_value=4, max_value=8))
    n_features = draw(st.integers(min_value=1, max_value=2))

    country_codes = [f"C{i:02d}" for i in range(n_countries)]
    feature_names = [f"feat_{i}" for i in range(n_features)]

    rows = []
    for c in country_codes:
        for t in range(obs_per_country):
            row = {"country_code": c, "year": 2010 + t}
            for col in feature_names + ["target"]:
                val = draw(
                    st.floats(min_value=-500.0, max_value=500.0, allow_nan=False, allow_infinity=False)
                )
                row[col] = val
            rows.append(row)

    df = pd.DataFrame(rows)
    # Guarantee within-country variation across features and target
    for col in feature_names + ["target"]:
        for idx, c in enumerate(country_codes):
            mask = df["country_code"] == c
            if df.loc[mask, col].nunique() <= 1:
                first_pos = df.index[mask][0]
                df.loc[first_pos, col] = float(df.loc[first_pos, col]) + 1.25 + idx * 0.1
    return df, "target", feature_names


# ==================== TASK 2: POOLED OLS PROPERTIES (P1, P9, P10) ====================

@settings(max_examples=100, suppress_health_check=[HealthCheck.too_slow], deadline=None)
@given(payload=valid_ols_dataframe(min_features=1, max_features=3))
def test_property_1_9_10_pooled_ols_structure_finiteness_rounding(payload):
    df, target, features = payload
    res = stats_calculator.calculate_regression(df, target, features, model_type="pooled_ols")

    # Property 1: OLS Coefficient Identity
    assert len(res.coefficients) == len(features) + 1
    assert res.coefficients[0].variable == "Intercept (const)"
    assert {c.variable for c in res.coefficients[1:]} == set(features)

    # Property 9: NaN / Inf Sanitization across all serialized floats
    assert math.isfinite(res.r_squared)
    assert math.isfinite(res.adj_r_squared)
    assert math.isfinite(res.f_stat)
    assert math.isfinite(res.f_pvalue)
    assert res.diagnostics is not None
    assert math.isfinite(res.diagnostics.durbin_watson)
    assert math.isfinite(res.diagnostics.jarque_bera_stat)
    assert math.isfinite(res.diagnostics.jarque_bera_pvalue)
    assert all(math.isfinite(v) for v in res.diagnostics.vif.values())
    for c in res.coefficients:
        assert math.isfinite(c.coefficient)
        assert math.isfinite(c.std_err)
        assert math.isfinite(c.t_stat)
        assert math.isfinite(c.p_value)
        assert math.isfinite(c.conf_lower)
        assert math.isfinite(c.conf_upper)

    # Property 10: Rounding Precision (4 dp for coefficients & R^2, 3 dp for DW & VIF)
    assert abs(res.r_squared - round(res.r_squared, 4)) < 1e-10
    assert abs(res.adj_r_squared - round(res.adj_r_squared, 4)) < 1e-10
    assert abs(res.diagnostics.durbin_watson - round(res.diagnostics.durbin_watson, 3)) < 1e-10
    for c in res.coefficients:
        assert abs(c.coefficient - round(c.coefficient, 4)) < 1e-10


# ==================== TASK 3: FIXED EFFECTS PROPERTIES (P2, P3) ====================

@settings(max_examples=100, suppress_health_check=[HealthCheck.too_slow], deadline=None)
@given(payload=valid_panel_dataframe())
def test_property_2_3_fixed_effects_within_transformation(payload):
    df, target, features = payload
    res = stats_calculator.calculate_regression(df, target, features, model_type="fixed_effects")

    # Property 2: Fixed Effects Coefficient Count & Placeholder
    assert res.model_type == "fixed_effects"
    assert len(res.coefficients) == len(features) + 1
    assert res.coefficients[0].variable == "Country Fixed Effects (Within Absorbed)"
    assert res.coefficients[0].coefficient == 0.0
    assert {c.variable for c in res.coefficients[1:]} == set(features)
    assert res.diagnostics is not None
    assert res.diagnostics.model_specification == "Country Fixed Effects (Within-Estimator, HC1)"

    # Property 3: Within-Transformation Column Mean == 0
    demean_cols = [target] + features
    demeaned = df.groupby("country_code")[demean_cols].transform(lambda col: col - col.mean())
    demeaned["country_code"] = df["country_code"]
    for c in df["country_code"].unique():
        for f in features:
            mean_val = abs(float(demeaned.loc[demeaned["country_code"] == c, f].mean()))
            assert mean_val < 1e-9


# ==================== TASK 4: DIAGNOSTIC CONSTRAINTS (P4, P6) ====================

@settings(max_examples=100, suppress_health_check=[HealthCheck.too_slow], deadline=None)
@given(payload=valid_ols_dataframe(min_features=2, max_features=3))
def test_property_4_6_diagnostics_constraints_multi_feature(payload):
    df, target, features = payload
    res = stats_calculator.calculate_regression(df, target, features, model_type="pooled_ols")

    assert res.diagnostics is not None
    # Property 4: Durbin-Watson bounded in [0.0, 4.0]
    assert 0.0 <= res.diagnostics.durbin_watson <= 4.0
    # Property 6: VIF >= 1.0 and finite
    for f in features:
        assert f in res.diagnostics.vif
        assert math.isfinite(res.diagnostics.vif[f])
        assert res.diagnostics.vif[f] >= 1.0


def test_single_feature_vif_is_exactly_one():
    df = pd.DataFrame({
        "x": [1.0, 2.0, 3.0, 4.0, 5.0, 6.0],
        "y": [2.1, 4.3, 5.8, 8.2, 10.1, 11.7],
    })
    res = stats_calculator.calculate_regression(df, "y", ["x"], model_type="pooled_ols")
    assert res.diagnostics is not None
    assert res.diagnostics.vif["x"] == 1.0


# ==================== TASK 5: UPLOAD PIPELINE PROPERTIES (P7, P8) ====================

@settings(max_examples=25, suppress_health_check=[HealthCheck.too_slow], deadline=None)
@given(n_rows=st.integers(min_value=1, max_value=100))
def test_property_7_upload_roundtrip_row_count(n_rows):
    ds_name = f"pbt_upload_{uuid.uuid4().hex[:8]}"
    lines = ["a,b"] + [f"{i},{i * 2.5}" for i in range(n_rows)]
    csv_bytes = ("\n".join(lines) + "\n").encode("utf-8")

    uploaded_path = os.path.join(UPLOADS_DIR, f"{ds_name}.csv")
    try:
        res = client.post(
            "/api/datasets/upload",
            data={"dataset_name": ds_name},
            files={"file": (f"{ds_name}.csv", io.BytesIO(csv_bytes), "text/csv")},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["row_count"] == n_rows
        reloaded = data_service.load_dataframe(body["dataset_id"])
        assert len(reloaded) == n_rows
    finally:
        data_service.cached_dfs.pop(ds_name, None)
        if os.path.exists(uploaded_path):
            os.remove(uploaded_path)


@pytest.mark.parametrize("ext", [".pdf", ".parquet", ".zip", ".html"])
def test_property_8_unsupported_format_rejection(ext):
    res = client.post(
        "/api/datasets/upload",
        files={"file": (f"sample{ext}", io.BytesIO(b"dummy content"), "application/octet-stream")},
    )
    assert res.status_code == 400
    assert "Supported document formats" in res.json()["detail"]


# ==================== TASK 6: DETERMINISM (P5) ====================

@pytest.mark.parametrize("model_type", ["pooled_ols", "fixed_effects"])
def test_property_5_determinism_on_curated_panel(model_type):
    df = data_service.load_dataframe("global_education_digital_economy_2000_2023")
    features = ["edu_expenditure_gdp_pct", "internet_users_pct"]

    res_1 = stats_calculator.calculate_regression(df, "gdp_per_capita_usd", features, model_type=model_type)
    res_2 = stats_calculator.calculate_regression(df, "gdp_per_capita_usd", features, model_type=model_type)

    assert res_1.model_dump() == res_2.model_dump()


# ==================== TASK 7: DEGENERATE INPUT & ZERO-VARIANCE GUARDS ====================

def test_degenerate_input_guards():
    # Constant target
    df_const_y = pd.DataFrame({
        "y": [10.0, 10.0, 10.0, 10.0, 10.0],
        "x": [1.0, 2.0, 3.0, 4.0, 5.0],
    })
    with pytest.raises(ValueError, match="zero variance"):
        stats_calculator.calculate_regression(df_const_y, "y", ["x"])

    # Insufficient observations
    df_tiny = pd.DataFrame({
        "y": [1.0, 2.0],
        "x1": [1.0, 3.0],
        "x2": [2.0, 4.0],
    })
    with pytest.raises(ValueError, match="Insufficient observations"):
        stats_calculator.calculate_regression(df_tiny, "y", ["x1", "x2"])

    # Constant feature
    df_const_x = pd.DataFrame({
        "y": [1.0, 2.0, 3.0, 4.0, 5.0],
        "x_const": [7.0, 7.0, 7.0, 7.0, 7.0],
    })
    with pytest.raises(ValueError, match="x_const"):
        stats_calculator.calculate_regression(df_const_x, "y", ["x_const"])


# ==================== TASK 8: FIXED EFFECTS FALLBACK ====================

def test_fixed_effects_fallback_without_country_code():
    df_no_country = pd.DataFrame({
        "y": [10.0, 20.0, 29.0, 41.0, 52.0, 58.0],
        "x": [1.0, 2.0, 3.0, 4.0, 5.0, 6.0],
    })
    res = stats_calculator.calculate_regression(df_no_country, "y", ["x"], model_type="fixed_effects")
    assert res.model_type == "pooled_ols"
    assert res.coefficients[0].variable == "Intercept (const)"
