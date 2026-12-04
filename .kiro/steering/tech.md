# DELTASCOPE — Technical Stack Steering

## Repository Layout

```
c:\Devpost Kairo project\
├── backend/
│   ├── app/
│   │   ├── main.py                      # FastAPI entry point, CORS, startup hook
│   │   ├── api/routes.py                # All REST endpoints under /api prefix
│   │   ├── schemas/models.py            # Pydantic v2 request/response contracts
│   │   ├── data_engine/                 # DuckDB + Pandas OLAP, file ingestion, WB connector
│   │   ├── stats_engine/calculator.py   # StatsCalculator — SciPy + Statsmodels only
│   │   ├── discovery_engine/            # DiscoveryEngine — pattern/trend/gap cards
│   │   ├── scenario_engine/             # ScenarioSimulator — elasticity & what-if
│   │   └── ai_engine/research_assistant.py  # AIResearchAssistant — demo & live modes
│   ├── data/curated/                    # Verified World Bank/UNESCO panel CSVs
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── app/                         # Next.js App Router pages and layout
    │   ├── components/                  # Shared React components
    │   └── lib/api.ts                   # Typed fetch wrappers for all backend endpoints
    ├── package.json
    ├── next.config.ts
    └── tsconfig.json
```

---

## Backend

### Runtime & Framework
- **Language:** Python 3.10+ (tested on Python 3.14)
- **API Framework:** FastAPI ≥ 0.115 with Uvicorn ≥ 0.30
- **Data Contracts:** Pydantic v2 ≥ 2.8 — all request bodies and response models are strictly typed. Use `.dict()` / `.model_dump()` as appropriate for the installed version.
- **Entry point:** `backend/app/main.py`. Run with `python backend/app/main.py`. Port reads from `$PORT` env var, defaults to 8000. `ENV=production` disables Uvicorn `reload`.

### Statistical Computation Layer
- **SciPy ≥ 1.13** — `scipy.stats.pearsonr`, `scipy.stats.spearmanr` for bivariate correlation.
- **Statsmodels ≥ 0.14** — `sm.OLS`, `durbin_watson`, `jarque_bera`, `variance_inflation_factor`.
- Both regressions use HC1 heteroskedasticity-robust covariance (`cov_type="HC1"`).
- Fixed-effects specification uses entity demeaning (`groupby("country_code").transform(lambda col: col - col.mean())`), not dummy variables.
- All computed floats are rounded to 4 decimal places for coefficients / R² and 3 for diagnostics before serialization. `np.nan` values are sanitized to safe defaults (`0.0` or `1.0`) before returning.
- **NumPy ≥ 1.26** underpins all array operations.

### Data / OLAP Layer
- **DuckDB ≥ 1.0** is the in-memory OLAP engine for filtering, aggregating, and querying panel data. Use DuckDB for any operation that benefits from SQL semantics (window functions, group-by, range scans).
- **Pandas ≥ 2.2** handles DataFrame manipulation, missing-value auditing, and CSV normalization post-ingestion.
- Uploaded files are stored under `backend/data/uploads/`. Supported ingest formats: CSV, TSV, TXT, JSON, XLSX, XLS. All are normalized to UTF-8 CSV before DuckDB registration.
- Curated datasets are generated at startup via `generate_curated_datasets()` and cached in `data_service.cached_dfs`.
- **openpyxl ≥ 3.1** handles Excel parsing.

### HTTP Client
- **httpx ≥ 0.27** (async) is used exclusively for outbound calls: World Bank API and live LLM providers. Timeout is 10 seconds for LLM calls.

### Deployment
- `backend/Dockerfile` and `render.yaml` target Render/Railway.
- `ENV=production` env var switches to production mode (no hot reload).
- CORS is wide-open (`allow_origins=["*"]`) — tighten to the frontend origin in production deployments.

---

## Frontend

### Runtime & Framework
- **Next.js 16.4.6** with the App Router (`src/app/`).
- **React 19.3.0** and **React DOM 19.3.0**.
- **TypeScript ≥ 5** — strict mode. All API response shapes mirror the Pydantic models via interfaces in `src/lib/api.ts`.

### Styling
- **Tailwind CSS 4.3.3** via PostCSS (`@tailwindcss/postcss`).
- **Design language: Light Lavender.** The UI palette is built on lavender and soft violet tones as the primary surface and accent colors, with high-contrast text for scientific readability. Do not introduce dark-mode overrides or competing color systems without explicit approval.
- Component library is hand-rolled — no third-party UI kit. Keep components in `src/components/`.

### API Integration
- All backend calls go through typed wrappers in `src/lib/api.ts`. Add new endpoints there, not inline in page components.
- Base URL resolves from `NEXT_PUBLIC_API_URL` env var; falls back to `http://localhost:8000/api`.
- Errors surface via thrown `Error` objects with the backend's `detail` field as the message.

### Build & Dev
- `npm run dev` — Next.js dev server on port 3000.
- `npm run build` / `npm start` — production build.
- `eslint-config-next 16.4.6` governs linting rules.

---

## Cross-Cutting Conventions

- **No number invention anywhere in the stack.** Statistical output flows in one direction: SciPy/Statsmodels → Pydantic schema → JSON → TypeScript interface → UI render. Nothing mutates or supplements these values in transit.
- **Environment variables for secrets.** API keys (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`) live in `.env` only. Never commit key values. `.env.example` documents the shape.
- **Pydantic field naming.** Use `snake_case` throughout. The frontend `api.ts` mirrors this directly — no camelCase adapters.
- **File naming.** Python modules: `snake_case.py`. TypeScript/React: `PascalCase.tsx` for components, `camelCase.ts` for utilities.
- **Test baseline:** `backend/test_backend.py` runs a 10-step automated pipeline covering all five engines. It must pass 10/10 before any backend change is merged. Run with `$env:PYTHONPATH="backend"; python backend/test_backend.py`.
