import io
import os
import shutil
import pandas as pd
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import StreamingResponse, Response
from typing import List, Dict, Any, Optional

from app.schemas.models import (
    DatasetMeta, ColumnSummary, DataCleaningRequest,
    RegressionRequest, RegressionResult,
    CorrelationRequest, CorrelationResult,
    DiscoveryCard,
    ScenarioSimulationRequest, ScenarioSimulationResult,
    AIResearchQuery, ExcelReportRequest
)
from app.data_engine.data_service import data_service, UPLOADS_DIR
from app.stats_engine.calculator import stats_calculator
from app.discovery_engine.pattern_detector import discovery_engine
from app.scenario_engine.simulator import scenario_simulator
from app.ai_engine.research_assistant import ai_research_assistant

router = APIRouter(prefix="/api")

@router.get("/datasets", response_model=List[DatasetMeta])
def get_datasets():
    return data_service.list_datasets()

@router.get("/datasets/{dataset_id}/preview")
def get_dataset_preview(dataset_id: str, limit: int = 50):
    try:
        return data_service.get_preview(dataset_id, limit=limit)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/datasets/{dataset_id}/summary", response_model=List[ColumnSummary])
def get_dataset_summary(dataset_id: str):
    try:
        return data_service.get_column_summaries(dataset_id)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/datasets/clean")
def clean_dataset(req: DataCleaningRequest):
    try:
        return data_service.clean_dataset(
            dataset_id=req.dataset_id,
            action=req.action,
            columns=req.columns,
            params=req.params
        )
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/datasets/upload")
async def upload_dataset(
    file: UploadFile = File(...),
    dataset_name: Optional[str] = Form(None),
    source_link: Optional[str] = Form(None)
):
    orig_filename = os.path.basename(file.filename or "dataset.csv")
    ext = os.path.splitext(orig_filename)[1].lower()
    if ext not in [".csv", ".tsv", ".txt", ".json", ".xlsx", ".xls"]:
        raise HTTPException(status_code=400, detail="Supported document formats: CSV, TSV, TXT, JSON, or Excel.")
        
    safe_name = (dataset_name or os.path.splitext(orig_filename)[0]).lower().replace(" ", "_").replace("-", "_")
    # Clean characters
    safe_name = "".join(c for c in safe_name if c.isalnum() or c == "_")
    if not safe_name:
        safe_name = "uploaded_dataset"
        
    dest_path = os.path.join(UPLOADS_DIR, f"{safe_name}.csv")
    temp_path = os.path.join(UPLOADS_DIR, f"temp_{orig_filename}")
    
    with open(temp_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    try:
        if ext in [".xlsx", ".xls"]:
            df = pd.read_excel(temp_path)
        elif ext == ".json":
            df = pd.read_json(temp_path)
        elif ext == ".tsv":
            df = pd.read_csv(temp_path, sep="\t")
        else:
            try:
                df = pd.read_csv(temp_path)
            except Exception:
                df = pd.read_csv(temp_path, sep=None, engine="python")
                
        # Save as standard CSV
        df.to_csv(dest_path, index=False)
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        
    # Invalidate cache if reloaded
    if safe_name in data_service.cached_dfs:
        del data_service.cached_dfs[safe_name]
        
    df_loaded = data_service.load_dataframe(safe_name)
    return {
        "status": "success",
        "dataset_id": safe_name,
        "name": dataset_name or safe_name.replace("_", " ").title(),
        "source_link": source_link or "User Uploaded Document",
        "row_count": len(df_loaded),
        "column_count": len(df_loaded.columns),
        "columns": list(df_loaded.columns)
    }

@router.get("/datasets/{dataset_id}/export")
def export_dataset(
    dataset_id: str,
    format: str = Query("csv", description="Export format: csv, xlsx, or json")
):
    try:
        df = data_service.load_dataframe(dataset_id)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    fmt = format.lower().strip()
    if fmt == "csv":
        csv_bytes = df.to_csv(index=False).encode("utf-8")
        return StreamingResponse(
            io.BytesIO(csv_bytes),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{dataset_id}_processed.csv"'}
        )
    elif fmt == "xlsx":
        buf = io.BytesIO()
        with pd.ExcelWriter(buf, engine="openpyxl") as writer:
            df.to_excel(writer, index=False, sheet_name="DELTASCOPE_Data")
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{dataset_id}_processed.xlsx"'}
        )
    elif fmt == "json":
        json_str = df.to_json(orient="records", indent=2)
        return Response(
            content=json_str,
            media_type="application/json; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{dataset_id}_processed.json"'}
        )
    else:
        raise HTTPException(status_code=400, detail="Unsupported export format. Use csv, xlsx, or json.")

@router.post("/stats/correlation", response_model=CorrelationResult)
def calculate_correlation(req: CorrelationRequest):
    try:
        df = data_service.load_dataframe(req.dataset_id)
        return stats_calculator.calculate_correlation(df, variables=req.variables, method=req.method)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/stats/regression", response_model=RegressionResult)
def calculate_regression(req: RegressionRequest):
    try:
        df = data_service.load_dataframe(req.dataset_id)
        return stats_calculator.calculate_regression(df, target=req.target_variable, features=req.feature_variables, model_type=req.model_type)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset not found")
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/discovery/{dataset_id}", response_model=List[DiscoveryCard])
def get_discoveries(dataset_id: str):
    try:
        df = data_service.load_dataframe(dataset_id)
        meta = next((d for d in data_service.list_datasets() if d.id == dataset_id), None)
        ds_name = meta.name if meta else dataset_id
        return discovery_engine.detect_discoveries(df, dataset_name=ds_name)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/scenario/simulate", response_model=ScenarioSimulationResult)
def simulate_scenario(req: ScenarioSimulationRequest):
    try:
        df = data_service.load_dataframe(req.dataset_id)
        return scenario_simulator.simulate(df, req)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/ai/query")
async def ai_query(req: AIResearchQuery):
    try:
        df = data_service.load_dataframe(req.dataset_id)
        meta = next((d for d in data_service.list_datasets() if d.id == req.dataset_id), None)
        meta_dict = meta.dict() if meta else {
            "id": req.dataset_id, "name": req.dataset_id, "columns": list(df.columns), "row_count": len(df)
        }
        return await ai_research_assistant.process_query(req, dataset_meta=meta_dict, stats_context=req.context_data)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/connectors/worldbank")
async def worldbank_live_connector(
    country: str = Query("BGD", description="ISO3 country code"),
    indicator: str = Query("NY.GDP.PCAP.CD", description="World Bank indicator code"),
    start_year: int = Query(2000),
    end_year: int = Query(2023)
):
    return await data_service.fetch_worldbank_live(country, indicator, start_year, end_year)


@router.post("/reports/excel")
def export_excel_report(req: ExcelReportRequest):
    """Export a formal multi-sheet Excel (.xlsx) workbook with econometric model, 3/5/10/20y forecast, and correlations."""
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment

    wb = openpyxl.Workbook()
    header_fill = PatternFill(start_color="4C1D95", end_color="4C1D95", fill_type="solid")
    sub_fill = PatternFill(start_color="EDE9FE", end_color="EDE9FE", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=11)
    bold_font = Font(bold=True, size=11)

    has_sheet = False

    def style_sheet_widths(ws):
        for col in ws.columns:
            max_len = max((len(str(cell.value or "")) for cell in col), default=10)
            ws.column_dimensions[col[0].column_letter].width = min(42, max(12, max_len + 4))

    if req.regression:
        ws = wb.active
        ws.title = "Econometric Model"
        has_sheet = True
        reg = req.regression
        diag = reg.get("diagnostics") or {}
        framework = "Country Fixed Effects (Within-Estimator)" if req.model_type == "fixed_effects" else "Pooled OLS (HC1)"

        ws.append(["DELTASCOPE Econometric Research Report"])
        ws["A1"].font = Font(bold=True, size=14, color="4C1D95")
        ws.append(["Dataset ID", req.dataset_id])
        ws.append(["Estimator", framework])
        ws.append(["Dependent Variable (Y)", reg.get("target_variable", "")])
        ws.append(["Observations (N)", reg.get("n_observations", "")])
        ws.append(["R-Squared", reg.get("r_squared", "")])
        ws.append(["Adjusted R-Squared", reg.get("adj_r_squared", "")])
        ws.append(["F-Statistic", reg.get("f_stat", ""), "F p-value", reg.get("f_pvalue", "")])
        ws.append(["Durbin-Watson", diag.get("durbin_watson", "N/A"), "Jarque-Bera", diag.get("jarque_bera_stat", "N/A")])
        ws.append([])

        headers = ["Variable", "Coefficient (Beta)", "Robust SE (HC1)", "t-stat", "p-value", "95% CI Lower", "95% CI Upper", "VIF", "Significance"]
        ws.append(headers)
        hdr_row = ws.max_row
        for idx in range(1, len(headers) + 1):
            cell = ws.cell(row=hdr_row, column=idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center")

        vif_map = diag.get("vif") or {}
        for c in reg.get("coefficients", []):
            p = float(c.get("p_value", 1.0))
            sig = "***" if p < 0.001 else ("**" if p < 0.01 else ("*" if p < 0.05 else "NS"))
            ws.append([
                c.get("variable"),
                c.get("coefficient"),
                c.get("std_err"),
                c.get("t_stat"),
                p,
                c.get("conf_lower"),
                c.get("conf_upper"),
                vif_map.get(c.get("variable"), "-"),
                sig
            ])
        style_sheet_widths(ws)

    if req.scenario and req.scenario.get("series"):
        ws = wb.create_sheet("Scenario Forecast") if has_sheet else wb.active
        ws.title = "Scenario Forecast"
        has_sheet = True
        scen = req.scenario
        series = scen.get("series") or {}
        ws.append(["DELTASCOPE Multi-Horizon Policy Projection"])
        ws["A1"].font = Font(bold=True, size=14, color="047857")
        ws.append(["Dataset ID", req.dataset_id])
        ws.append(["Target Variable (Y)", scen.get("target_variable", "")])
        ws.append(["Policy Lever (X)", scen.get("policy_variable", "")])
        ws.append(["Policy Shift (%)", scen.get("policy_delta_pct", "")])
        ws.append(["Projection Horizon", scen.get("time_horizon", "")])
        ws.append(["Empirical Elasticity", scen.get("elasticity_coefficient", "")])
        ws.append([])

        headers = ["Year", "Baseline Organic", "Policy Scenario", "Net Effect (Scenario - Base)", "95% Band Lower", "95% Band Upper"]
        ws.append(headers)
        hdr_row = ws.max_row
        for idx in range(1, len(headers) + 1):
            cell = ws.cell(row=hdr_row, column=idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center")

        years = series.get("years", [])
        bases = series.get("baseline_values", [])
        scens = series.get("scenario_values", [])
        lowers = series.get("uncertainty_lower", [])
        uppers = series.get("uncertainty_upper", [])
        for i, yr in enumerate(years):
            b = bases[i] if i < len(bases) else 0
            s = scens[i] if i < len(scens) else 0
            l = lowers[i] if i < len(lowers) else 0
            u = uppers[i] if i < len(uppers) else 0
            ws.append([yr, b, s, round(s - b, 2), l, u])
        style_sheet_widths(ws)

    if req.correlation and req.correlation.get("variables"):
        ws = wb.create_sheet("Correlation Matrix") if has_sheet else wb.active
        ws.title = "Correlation Matrix"
        has_sheet = True
        vars_list = req.correlation.get("variables", [])
        matrix = req.correlation.get("matrix", [])
        ws.append(["DELTASCOPE Pearson Correlation Matrix"])
        ws["A1"].font = bold_font
        ws.append(["Variable"] + vars_list)
        for idx in range(1, len(vars_list) + 2):
            ws.cell(row=2, column=idx).fill = sub_fill
            ws.cell(row=2, column=idx).font = bold_font
        for i, var_name in enumerate(vars_list):
            row_vals = matrix[i] if i < len(matrix) else []
            ws.append([var_name] + row_vals)
        style_sheet_widths(ws)

    if not has_sheet:
        ws = wb.active
        ws.title = "Summary"
        ws.append(["DELTASCOPE Research Export", req.dataset_id])

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="DELTASCOPE_Report_{req.dataset_id}.xlsx"'}
    )
