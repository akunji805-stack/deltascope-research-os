import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import router
from app.data_engine.curated_data import generate_curated_datasets

app = FastAPI(
    title="DELTASCOPE API — AI Research & Data Intelligence",
    description="Unified API Engine for Data Universe, Statistical Research, Evidence Discovery, and Scenario Simulation",
    version="1.0.0"
)

# CORS Middleware for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

@app.on_event("startup")
def startup_event():
    curated_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../data/curated"))
    edu_file = os.path.join(curated_path, "global_education_digital_economy_2000_2023.csv")
    if os.path.exists(edu_file):
        return
    try:
        generate_curated_datasets(curated_path)
    except OSError:
        pass

@app.get("/")
def root():
    return {
        "platform": "DELTASCOPE",
        "tagline": "AI-Powered Research & Data Intelligence Workspace",
        "version": "1.0.0",
        "status": "operational",
        "engines": [
            "Data Universe (DuckDB + Connectors)",
            "Research & Statistical Lab (SciPy + Statsmodels)",
            "Discovery Engine (Evidence Cards)",
            "Scenario Lab (Dynamic Simulation)",
            "AI Research Assistant (Grounded Mode)"
        ]
    }

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    is_prod = os.environ.get("ENV", "").lower() == "production"
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=not is_prod)
