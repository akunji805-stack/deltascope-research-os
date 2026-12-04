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
    AIResearchQuery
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
