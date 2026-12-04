import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), ".")))

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_full_pipeline():
    print("=== Testing DELTASCOPE Backend Pipeline ===")
    
    # 1. Root Health Check
    r = client.get("/")
    assert r.status_code == 200, f"Root failed: {r.text}"
    print("[PASS] 1. Root Status:", r.json()["platform"])
    
    # 2. Datasets list
    r = client.get("/api/datasets")
    assert r.status_code == 200
    datasets = r.json()
    assert len(datasets) >= 1
    ds_id = next((d["id"] for d in datasets if "education" in d["id"]), datasets[0]["id"])
    print(f"[PASS] 2. Dataset Catalog: Found {len(datasets)} datasets. Target: {ds_id}")
    
    # 3. Preview & Column Summaries
    r_prev = client.get(f"/api/datasets/{ds_id}/preview?limit=5")
    assert r_prev.status_code == 200
    assert len(r_prev.json()["records"]) == 5
    print(f"[PASS] 3. Data Preview: Retrieved 5 sample rows with {len(r_prev.json()['columns'])} columns.")
    
    r_sum = client.get(f"/api/datasets/{ds_id}/summary")
    assert r_sum.status_code == 200
    print(f"[PASS] 4. Column Summaries: Computed stats for {len(r_sum.json())} variables.")
    
    # 4. Statistical Lab: Correlation
    r_corr = client.post("/api/stats/correlation", json={
        "dataset_id": ds_id,
        "variables": ["edu_expenditure_gdp_pct", "internet_users_pct", "gdp_per_capita_usd"]
    })
    assert r_corr.status_code == 200
    corr_data = r_corr.json()
    print("[PASS] 5. Correlation Matrix computed:", corr_data["variables"])
    
    # 5. Statistical Lab: Regression (OLS)
    r_reg = client.post("/api/stats/regression", json={
        "dataset_id": ds_id,
        "target_variable": "gdp_per_capita_usd",
        "feature_variables": ["edu_expenditure_gdp_pct", "internet_users_pct"]
    })
    assert r_reg.status_code == 200
    reg_data = r_reg.json()
    print(f"[PASS] 6. OLS Regression: R^2 = {reg_data['r_squared']}, Adj R^2 = {reg_data['adj_r_squared']}, N = {reg_data['n_observations']}")
    
    # 6. Discovery Engine: Structured Evidence Cards
    r_disc = client.get(f"/api/discovery/{ds_id}")
    assert r_disc.status_code == 200
    cards = r_disc.json()
    assert len(cards) >= 1
    print(f"[PASS] 7. Discovery Engine: Identified {len(cards)} Evidence Cards. Sample: '{cards[0]['title']}'")
    
    # 7. Scenario Lab: What-If Simulation
    r_scen = client.post("/api/scenario/simulate", json={
        "dataset_id": ds_id,
        "target_variable": "gdp_per_capita_usd",
        "policy_variable": "edu_expenditure_gdp_pct",
        "policy_delta_pct": 10.0,
        "time_horizon_years": 5,
        "baseline_year": 2023,
        "lag_years": 2
    })
    assert r_scen.status_code == 200
    scen_data = r_scen.json()
    print(f"[PASS] 8. Scenario Lab: Simulated 5-year projection ({scen_data['time_horizon']}). Elasticity = {scen_data['elasticity_coefficient']}")
    
    # 8. AI Research Assistant: Grounded Interpretation
    r_ai = client.post("/api/ai/query", json={
        "dataset_id": ds_id,
        "query_type": "suggest_questions",
        "mode": "demo"
    })
    assert r_ai.status_code == 200
    ai_data = r_ai.json()
    print(f"[PASS] 9. AI Assistant ({ai_data['mode']}): Title = '{ai_data['title']}'")
    
    # 9. Live World Bank Connector Fallback
    r_wb = client.get("/api/connectors/worldbank?country=BGD&indicator=NY.GDP.PCAP.CD")
    assert r_wb.status_code == 200
    print(f"[PASS] 10. World Bank Connector: Status '{r_wb.json()['status']}', Source: '{r_wb.json()['source']}'")
    
    # 10. Country Fixed Effects Estimator & Diagnostics
    r_fe = client.post("/api/stats/regression", json={
        "dataset_id": ds_id,
        "target_variable": "gdp_per_capita_usd",
        "feature_variables": ["edu_expenditure_gdp_pct", "internet_users_pct"],
        "model_type": "fixed_effects"
    })
    assert r_fe.status_code == 200, f"Fixed Effects failed: {r_fe.text}"
    fe_data = r_fe.json()
    assert fe_data.get("diagnostics") is not None
    print(f"[PASS] 11. Fixed Effects & Diagnostics: Within R^2 = {fe_data['r_squared']}, VIF = {fe_data['diagnostics']['vif']}, DW = {fe_data['diagnostics']['durbin_watson']}")

    # 11. CSV Upload Test (and cleanup)
    import io
    from app.data_engine.data_service import UPLOADS_DIR
    csv_bytes = io.BytesIO(b"x,y\n1,2\n2,4\n3,6\n4,8\n5,10\n")
    r_up = client.post("/api/datasets/upload", files={"file": ("pytest_temp_upload.csv", csv_bytes, "text/csv")})
    assert r_up.status_code == 200, f"Upload failed: {r_up.text}"
    assert r_up.json()["row_count"] == 5
    temp_uploaded_csv = os.path.join(UPLOADS_DIR, "pytest_temp_upload.csv")
    if os.path.exists(temp_uploaded_csv):
        os.remove(temp_uploaded_csv)
    print("[PASS] 12. Document Upload Pipeline: Uploaded 5 rows cleanly and verified schema.")

    # 12. Standard Dataset Export (CSV, Excel .xlsx, JSON)
    for fmt, ctype in [("csv", "text/csv"), ("xlsx", "spreadsheetml"), ("json", "application/json")]:
        r_exp = client.get(f"/api/datasets/{ds_id}/export?format={fmt}")
        assert r_exp.status_code == 200, f"Export {fmt} failed: {r_exp.text}"
        assert ctype in r_exp.headers.get("content-type", ""), f"Unexpected content-type for {fmt}"
        assert len(r_exp.content) > 100
    print("[PASS] 13. Standard Dataset Export: Verified CSV, Excel (.xlsx), and JSON downloads.")

    print("\n>>> ALL 13 DELTASCOPE BACKEND PIPELINE TESTS PASSED! <<<")

if __name__ == "__main__":
    test_full_pipeline()
