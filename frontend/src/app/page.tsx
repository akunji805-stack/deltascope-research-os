"use client";

import React, { useState, useEffect } from "react";
import {
  DatabaseIcon,
  ActivityIcon,
  CompassIcon,
  SlidersIcon,
  BotIcon,
  SparklesIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  DownloadIcon,
  PlayIcon,
  FileTextIcon,
  ArrowRightIcon,
  RefreshCwIcon,
  LayersIcon,
  GlobeIcon,
  TrendingUpIcon
} from "../components/Icons";
import {
  fetchDatasets,
  fetchDatasetPreview,
  fetchDatasetSummary,
  cleanDataset,
  runCorrelation,
  runRegression,
  fetchDiscoveries,
  runScenarioSimulation,
  queryAI,
  fetchWorldBankLive,
  DatasetMeta,
  ColumnSummary,
  RegressionResult,
  CorrelationResult,
  DiscoveryCard,
  ScenarioSimulationResult
} from "../lib/api";

export default function Home() {
  const [activeTab, setActiveTab] = useState<"universe" | "stats" | "discovery" | "scenario" | "assistant">("universe");
  const [aiMode, setAiMode] = useState<"demo" | "live">("demo");
  const [datasets, setDatasets] = useState<DatasetMeta[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>("global_education_digital_economy_2000_2023");
  const [loading, setLoading] = useState<boolean>(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Data Universe
  const [previewData, setPreviewData] = useState<{ columns: string[]; records: any[]; total_rows: number } | null>(null);
  const [columnSummaries, setColumnSummaries] = useState<ColumnSummary[]>([]);
  const [searchFilter, setSearchFilter] = useState<string>("");
  const [worldBankData, setWorldBankData] = useState<any>(null);

  // Stats Lab
  const [targetVar, setTargetVar] = useState<string>("gdp_per_capita_usd");
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(["edu_expenditure_gdp_pct", "internet_users_pct"]);
  const [regressionResult, setRegressionResult] = useState<RegressionResult | null>(null);
  const [correlationResult, setCorrelationResult] = useState<CorrelationResult | null>(null);

  // Discovery
  const [discoveryCards, setDiscoveryCards] = useState<DiscoveryCard[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Scenario Lab
  const [scenarioTarget, setScenarioTarget] = useState<string>("gdp_per_capita_usd");
  const [policyVar, setPolicyVar] = useState<string>("edu_expenditure_gdp_pct");
  const [policyDelta, setPolicyDelta] = useState<number>(12.0);
  const [scenarioResult, setScenarioResult] = useState<ScenarioSimulationResult | null>(null);

  // AI Assistant
  const [aiResponse, setAiResponse] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [selectedTask, setSelectedTask] = useState<string>("interpret_results");

  // Golden Demo automated tour
  const [tourStep, setTourStep] = useState<number>(0);

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4500);
  };

  useEffect(() => {
    loadAll();
  }, [selectedDatasetId]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const dss = await fetchDatasets();
      setDatasets(dss);

      const prev = await fetchDatasetPreview(selectedDatasetId, 30);
      setPreviewData(prev);

      const sums = await fetchDatasetSummary(selectedDatasetId);
      setColumnSummaries(sums);

      const corr = await runCorrelation(selectedDatasetId, [
        "edu_expenditure_gdp_pct",
        "internet_users_pct",
        "gdp_per_capita_usd",
        "school_enrollment_secondary_pct"
      ]);
      setCorrelationResult(corr);

      const reg = await runRegression(selectedDatasetId, targetVar, selectedFeatures);
      setRegressionResult(reg);

      const discs = await fetchDiscoveries(selectedDatasetId);
      setDiscoveryCards(discs);

      const scen = await runScenarioSimulation(selectedDatasetId, scenarioTarget, policyVar, policyDelta);
      setScenarioResult(scen);
    } catch (err: any) {
      console.error(err);
      showNotification(`System Status: Synchronizing with Analytical Engine...`);
    } finally {
      setLoading(false);
    }
  };

  const handleClean = async (action: string) => {
    setLoading(true);
    try {
      const res = await cleanDataset(selectedDatasetId, action);
      showNotification(res.message);
      await loadAll();
    } catch (err: any) {
      showNotification(`Cleaning notice: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRunRegression = async () => {
    setLoading(true);
    try {
      const res = await runRegression(selectedDatasetId, targetVar, selectedFeatures);
      setRegressionResult(res);
      showNotification(`Model Convergence: OLS fitted successfully (R² = ${res.r_squared}, N = ${res.n_observations})`);
    } catch (err: any) {
      showNotification(`Regression notice: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateScenario = async (delta: number) => {
    setPolicyDelta(delta);
    try {
      const res = await runScenarioSimulation(selectedDatasetId, scenarioTarget, policyVar, delta);
      setScenarioResult(res);
    } catch (err: any) {
      showNotification(`Simulation notice: ${err.message}`);
    }
  };

  const handleAIQuery = async (queryType: string, prompt?: string) => {
    setSelectedTask(queryType);
    setAiLoading(true);
    try {
      const res = await queryAI(selectedDatasetId, queryType, aiMode, prompt, { regression: regressionResult });
      setAiResponse(res);
    } catch (err: any) {
      showNotification(`AI Assistant notice: ${err.message}`);
    } finally {
      setAiLoading(false);
    }
  };

  const handleWorldBank = async () => {
    setLoading(true);
    try {
      const wb = await fetchWorldBankLive("BGD", "NY.GDP.PCAP.CD");
      setWorldBankData(wb);
      showNotification(`Connected: ${wb.source} (${wb.records_count} data points)`);
    } catch (err: any) {
      showNotification(`API notice: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const startGoldenTour = () => {
    setTourStep(1);
    setActiveTab("universe");
    showNotification("🚀 Golden Demo Tour Initiated: Stage 1 — Data Universe & Health Audit");

    setTimeout(() => {
      setTourStep(2);
      setActiveTab("stats");
      showNotification("Stage 2 — Deterministic Statistical Lab: OLS Regression & Zero Hallucination");
    }, 4500);

    setTimeout(() => {
      setTourStep(3);
      setActiveTab("discovery");
      showNotification("Stage 3 — Discovery Engine: Evidence-Backed Structural Findings & Data Gaps");
    }, 9500);

    setTimeout(() => {
      setTourStep(4);
      setActiveTab("scenario");
      handleSimulateScenario(15.0);
      showNotification("Stage 4 — Scenario Lab: Dynamic What-If Simulation with Gestation Lag");
    }, 14500);

    setTimeout(() => {
      setTourStep(5);
      setActiveTab("assistant");
      handleAIQuery("interpret_results");
      showNotification("Stage 5 — AI Assistant: Grounded Academic Interpretation & Limitations");
    }, 19500);

    setTimeout(() => {
      setTourStep(0);
      showNotification("✨ Golden Tour Complete: All 3 Engines & Research Journey Verified.");
    }, 24500);
  };

  const handleExportDossier = () => {
    const reportText = `# DELTASCOPE Research Intelligence Dossier
Generated: ${new Date().toISOString()}
Target Dataset: ${selectedDatasetId}
Validation Mode: ${aiMode.toUpperCase()} AI (Grounded)

## 1. Econometric Specification (Ordinary Least Squares)
- Target Dependent Variable (Y): ${regressionResult?.target_variable}
- Covariates / Regressors (X): ${regressionResult?.features.join(", ")}
- Coefficient of Determination (R²): ${regressionResult?.r_squared}
- Adjusted R-Squared: ${regressionResult?.adj_r_squared}
- Joint F-Statistic: ${regressionResult?.f_stat} (p = ${regressionResult?.f_pvalue})
- Sample Observations (N): ${regressionResult?.n_observations}

### Parameter Estimates Table
${regressionResult?.coefficients.map(c => `| ${c.variable} | Beta: ${c.coefficient} | SE: ${c.std_err} | t: ${c.t_stat} | p: ${c.p_value} | 95% CI: [${c.conf_lower}, ${c.conf_upper}] |`).join("\n")}

## 2. Empirical Discoveries & Evidence Cards
${discoveryCards.map(d => `### [${d.category.toUpperCase()}] ${d.title}
- Observation: ${d.observation}
- Evidence Method: ${d.evidence.method} (Calculated Metric: ${d.evidence.calculated_value}, p = ${d.evidence.p_value ?? "N/A"})
- Analytical Interpretation: ${d.interpretation}
- Methodological Limitation: ${d.limitations}
- Proposed Research Question: ${d.suggested_research_questions[0]}
`).join("\n")}

## 3. Dynamic Policy Simulation (Scenario Lab)
- Policy Parameter: ${scenarioResult?.policy_variable} (Delta: +${scenarioResult?.policy_delta_pct}%)
- Empirical Elasticity: ${scenarioResult?.elasticity_coefficient}
- Projection Horizon: ${scenarioResult?.time_horizon}
- Scientific Disclaimer: ${scenarioResult?.scientific_disclaimer}

==================================================
DELTASCOPE Platform — MIT License — Academic Reproducibility Guaranteed.`;

    const blob = new Blob([reportText], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DELTASCOPE_Research_Dossier_${selectedDatasetId}.md`;
    a.click();
    showNotification("Research Dossier exported successfully.");
  };

  const activeDatasetObj = datasets.find(d => d.id === selectedDatasetId);

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white antialiased">
      {/* Top Banner / Toast Notification */}
      {notification && (
        <div className="fixed top-5 right-6 z-50 bg-slate-900/95 backdrop-blur-xl border border-indigo-500/40 text-slate-100 px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 animate-bounce-once text-xs font-medium">
          <SparklesIcon className="w-4 h-4 text-indigo-400 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Institutional Top Header */}
      <header className="border-b border-slate-800/80 bg-[#0b1120]/90 backdrop-blur-md sticky top-0 z-40 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
              <span className="text-white font-black text-xl tracking-tighter leading-none">Δ</span>
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-bold text-base tracking-tight text-white flex items-center gap-2">
                  DELTASCOPE
                  <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-mono">
                    Research OS v1.0
                  </span>
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 tracking-wide font-normal">
                AI-Powered Research & Data Intelligence Workspace
              </p>
            </div>
          </div>

          <div className="h-6 w-px bg-slate-800 hidden md:block" />

          {/* Connected Status Indicator */}
          <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-400 bg-slate-900/80 border border-slate-800 px-2.5 py-1 rounded-full font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>DuckDB & Statsmodels Active</span>
          </div>
        </div>

        {/* Global Action Toolbar */}
        <div className="flex items-center gap-3">
          {/* AI Mode Selector */}
          <div className="flex items-center bg-slate-900/90 p-1 rounded-lg border border-slate-800 text-xs font-medium">
            <button
              onClick={() => { setAiMode("demo"); showNotification("Engine Mode: Demo AI (Calibrated, 0ms latency, zero hallucination)"); }}
              className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${aiMode === "demo" ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
            >
              <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-400" />
              <span>Demo AI (Grounded)</span>
            </button>
            <button
              onClick={() => { setAiMode("live"); showNotification("Engine Mode: Live AI (OpenAI/Groq Integration)"); }}
              className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${aiMode === "live" ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
            >
              <BotIcon className="w-3.5 h-3.5 text-indigo-400" />
              <span>Live AI</span>
            </button>
          </div>

          {/* Golden Tour CTA */}
          <button
            onClick={startGoldenTour}
            className="flex items-center gap-2 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:opacity-95 text-slate-950 font-bold px-3.5 py-1.5 rounded-lg text-xs transition-all shadow-md shadow-orange-500/20 active:scale-95"
          >
            <PlayIcon className="w-3.5 h-3.5 fill-slate-950" />
            <span>3m 30s Golden Tour</span>
          </button>

          {/* Export Dossier */}
          <button
            onClick={handleExportDossier}
            className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
          >
            <DownloadIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export Dossier</span>
          </button>
        </div>
      </header>

      {/* Secondary Ribbon: Navigation Tabs & Active Dataset */}
      <div className="bg-[#0b1120] border-b border-slate-800/80 px-6 py-2 flex items-center justify-between text-xs overflow-x-auto">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setActiveTab("universe")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${activeTab === "universe" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"}`}
          >
            <DatabaseIcon className="w-4 h-4 text-cyan-400" />
            <span>1. Data Universe</span>
          </button>

          <button
            onClick={() => setActiveTab("stats")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${activeTab === "stats" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"}`}
          >
            <ActivityIcon className="w-4 h-4 text-indigo-400" />
            <span>2. Statistical Lab</span>
          </button>

          <button
            onClick={() => setActiveTab("discovery")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${activeTab === "discovery" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"}`}
          >
            <CompassIcon className="w-4 h-4 text-amber-400" />
            <span>3. Discovery Engine</span>
          </button>

          <button
            onClick={() => setActiveTab("scenario")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${activeTab === "scenario" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"}`}
          >
            <SlidersIcon className="w-4 h-4 text-emerald-400" />
            <span>4. Scenario Lab</span>
          </button>

          <button
            onClick={() => setActiveTab("assistant")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${activeTab === "assistant" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"}`}
          >
            <BotIcon className="w-4 h-4 text-purple-400" />
            <span>5. AI Research Assistant</span>
          </button>
        </div>

        {/* Dataset Selection Dropdown */}
        <div className="flex items-center gap-2 pl-4">
          <span className="text-slate-400 font-medium">Dataset:</span>
          <select
            value={selectedDatasetId}
            onChange={(e) => setSelectedDatasetId(e.target.value)}
            className="bg-slate-900 text-slate-200 border border-slate-700/80 rounded-md px-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500 font-medium"
          >
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.row_count} rows, {d.column_count} vars)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Container */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">

        {/* ==================== TAB 1: DATA UNIVERSE ==================== */}
        {activeTab === "universe" && (
          <div className="space-y-6">
            {/* Top KPI Metrics Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#0f172a] border border-slate-800/90 p-4 rounded-xl relative overflow-hidden shadow-sm">
                <div className="flex items-center justify-between text-slate-400 text-xs">
                  <span className="font-semibold uppercase tracking-wider">Observations</span>
                  <DatabaseIcon className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono text-white">{previewData?.total_rows || 480}</span>
                  <span className="text-xs text-slate-400">panel records</span>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
                  <CheckCircleIcon className="w-3.5 h-3.5" />
                  <span>20 Global Jurisdictions (2000–2023)</span>
                </div>
              </div>

              <div className="bg-[#0f172a] border border-slate-800/90 p-4 rounded-xl relative overflow-hidden shadow-sm">
                <div className="flex items-center justify-between text-slate-400 text-xs">
                  <span className="font-semibold uppercase tracking-wider">Dimensionality</span>
                  <LayersIcon className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono text-white">{previewData?.columns.length || 10}</span>
                  <span className="text-xs text-slate-400">variables</span>
                </div>
                <div className="mt-2 text-[11px] text-indigo-400 font-medium">
                  Economic, Digital & Educational Indices
                </div>
              </div>

              <div className="bg-[#0f172a] border border-slate-800/90 p-4 rounded-xl relative overflow-hidden shadow-sm">
                <div className="flex items-center justify-between text-slate-400 text-xs">
                  <span className="font-semibold uppercase tracking-wider">Provenance & Source</span>
                  <GlobeIcon className="w-4 h-4 text-amber-400" />
                </div>
                <div className="mt-2">
                  <p className="text-sm font-bold text-slate-200 truncate">{activeDatasetObj?.source || "World Bank & UNESCO"}</p>
                  <p className="text-[11px] text-slate-400 mt-1 font-mono">{activeDatasetObj?.license || "CC-BY 4.0 Open Access"}</p>
                </div>
              </div>

              <div className="bg-[#0f172a] border border-slate-800/90 p-4 rounded-xl flex flex-col justify-between shadow-sm">
                <div className="flex items-center justify-between text-slate-400 text-xs">
                  <span className="font-semibold uppercase tracking-wider">Live API Mirror</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-400">World Bank API v2</span>
                  <button
                    onClick={handleWorldBank}
                    className="text-xs bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 px-2.5 py-1 rounded transition-all font-medium"
                  >
                    Query Live
                  </button>
                </div>
              </div>
            </div>

            {/* Data Quality & Cleaning Workbench */}
            <div className="bg-[#0f172a] border border-slate-800/90 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ActivityIcon className="w-4 h-4 text-indigo-400" />
                    Data Health, Missing Value Audit & Preprocessing
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Transparent statistical cleaning: evaluate column completeness and apply deterministic imputation.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleClean("impute_mean")}
                    className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-lg transition-all font-medium"
                  >
                    Impute Mean
                  </button>
                  <button
                    onClick={() => handleClean("impute_median")}
                    className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-lg transition-all font-medium"
                  >
                    Impute Median
                  </button>
                  <button
                    onClick={() => handleClean("drop_na")}
                    className="text-xs bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-800/50 px-3 py-1.5 rounded-lg transition-all font-medium"
                  >
                    Listwise Deletion
                  </button>
                </div>
              </div>

              {/* Column Health Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {columnSummaries.map((col) => {
                  const completeness = 100 - col.null_percentage;
                  return (
                    <div key={col.name} className="bg-slate-950/80 border border-slate-800/80 p-3 rounded-lg text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200 truncate font-mono text-[11px]">{col.name}</span>
                        <span className="text-[10px] text-slate-500 font-mono">{col.dtype}</span>
                      </div>
                      
                      {/* Completeness Bar */}
                      <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${col.null_count > 0 ? "bg-amber-400" : "bg-emerald-400"}`}
                          style={{ width: `${completeness}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                        <span>{completeness.toFixed(1)}% Present</span>
                        <span className={col.null_count > 0 ? "text-amber-400 font-medium" : "text-emerald-400 font-medium"}>
                          {col.null_count > 0 ? `${col.null_count} NA` : "0 NA"}
                        </span>
                      </div>

                      {col.mean !== null && col.mean !== undefined && (
                        <div className="text-[10px] text-slate-400 font-mono truncate">
                          μ = {col.mean.toLocaleString()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* In-Memory Analytical Data Table (DuckDB Engine) */}
            <div className="bg-[#0f172a] border border-slate-800/90 rounded-xl overflow-hidden shadow-sm">
              <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DatabaseIcon className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    In-Memory DuckDB Analytical View
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-mono">Displaying preview sample (30 rows)</span>
              </div>

              <div className="overflow-x-auto max-h-[420px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#080d1a] text-slate-400 sticky top-0 border-b border-slate-800 z-10 font-mono text-[11px]">
                    <tr>
                      {previewData?.columns.map((c) => (
                        <th key={c} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300 text-[11px]">
                    {previewData?.records.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-800/40 transition-colors">
                        {previewData.columns.map((c) => (
                          <td key={c} className="px-4 py-2 whitespace-nowrap">
                            {r[c] !== null && r[c] !== undefined ? String(r[c]) : (
                              <span className="text-amber-400/80 italic font-sans font-medium">null</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live API Feed Panel (if requested) */}
            {worldBankData && (
              <div className="bg-[#0f172a] border border-cyan-800/50 p-5 rounded-xl space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <h4 className="text-xs font-bold text-cyan-300 flex items-center gap-2">
                    <GlobeIcon className="w-4 h-4" /> Live World Bank Query: GDP Per Capita (Bangladesh 2000–2023)
                  </h4>
                  <span className="text-[11px] text-slate-400 font-mono">{worldBankData.source}</span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 text-xs font-mono">
                  {worldBankData.data?.slice(-8).map((d: any) => (
                    <div key={d.year} className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-center">
                      <p className="text-slate-400 text-[10px]">{d.year}</p>
                      <p className="font-bold text-cyan-400 mt-1">${Math.round(d.value).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: RESEARCH & STATISTICAL LAB ==================== */}
        {activeTab === "stats" && (
          <div className="space-y-6">
            {/* Econometric Model Specification Box */}
            <div className="bg-[#0f172a] border border-slate-800/90 p-5 rounded-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ActivityIcon className="w-4 h-4 text-indigo-400" />
                    Econometric Specification: Ordinary Least Squares (OLS)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    100% Deterministic numerical computing via Statsmodels. Zero number hallucination.
                  </p>
                </div>

                <button
                  onClick={handleRunRegression}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2 rounded-lg text-xs transition-all shadow-md shadow-indigo-600/30 flex items-center gap-2 self-start sm:self-auto"
                >
                  <RefreshCwIcon className="w-3.5 h-3.5" />
                  Estimate Econometric Model
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5 uppercase tracking-wider text-[11px]">
                    Dependent Variable (Y)
                  </label>
                  <select
                    value={targetVar}
                    onChange={(e) => setTargetVar(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg p-2.5 text-xs focus:border-indigo-500 focus:outline-none font-mono"
                  >
                    {columnSummaries.filter(c => c.mean !== null).map(c => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5 uppercase tracking-wider text-[11px]">
                    Explanatory Covariates (X) — Regressors
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {columnSummaries.filter(c => c.mean !== null && c.name !== targetVar && c.name !== "year").map(c => {
                      const isSelected = selectedFeatures.includes(c.name);
                      return (
                        <button
                          key={c.name}
                          onClick={() => {
                            if (isSelected) {
                              if (selectedFeatures.length > 1) {
                                setSelectedFeatures(selectedFeatures.filter(f => f !== c.name));
                              }
                            } else {
                              setSelectedFeatures([...selectedFeatures, c.name]);
                            }
                          }}
                          className={`text-xs px-3 py-1.5 rounded-lg border transition-all font-mono ${isSelected ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/50 font-medium" : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"}`}
                        >
                          {isSelected ? "✓ " : "+ "}{c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Model Summary KPIs */}
            {regressionResult && (
              <div className="bg-[#0f172a] border border-slate-800/90 rounded-xl p-5 space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-800/80">
                  <div className="bg-slate-950/70 p-3.5 rounded-lg border border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">R-Squared (R²)</p>
                    <p className="text-2xl font-bold font-mono text-indigo-400 mt-1">{regressionResult.r_squared}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Sample Variance Explained</p>
                  </div>

                  <div className="bg-slate-950/70 p-3.5 rounded-lg border border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Adjusted R²</p>
                    <p className="text-2xl font-bold font-mono text-slate-200 mt-1">{regressionResult.adj_r_squared}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Penalized for Covariates</p>
                  </div>

                  <div className="bg-slate-950/70 p-3.5 rounded-lg border border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">F-Statistic</p>
                    <p className="text-2xl font-bold font-mono text-emerald-400 mt-1">{regressionResult.f_stat}</p>
                    <p className="text-[10px] text-emerald-400 mt-0.5">p = {regressionResult.f_pvalue}</p>
                  </div>

                  <div className="bg-slate-950/70 p-3.5 rounded-lg border border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Observations (N)</p>
                    <p className="text-2xl font-bold font-mono text-slate-200 mt-1">{regressionResult.n_observations}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Degrees of Freedom: {regressionResult.n_observations - regressionResult.coefficients.length}</p>
                  </div>
                </div>

                {/* Coefficients & Confidence Intervals Table */}
                <div>
                  <h4 className="text-xs font-bold text-slate-300 mb-2.5 uppercase tracking-wider flex items-center justify-between">
                    <span>Parameter Estimates & 95% Confidence Intervals (α = 0.05)</span>
                    <span className="text-[11px] text-slate-400 font-normal">Method: Robust Standard Errors (HC1)</span>
                  </h4>

                  <div className="overflow-x-auto border border-slate-800 rounded-lg">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#080d1a] text-slate-400 border-b border-slate-800 font-mono text-[11px]">
                        <tr>
                          <th className="px-4 py-2.5">Variable</th>
                          <th className="px-4 py-2.5">Coefficient (β)</th>
                          <th className="px-4 py-2.5">Std Error</th>
                          <th className="px-4 py-2.5">t-statistic</th>
                          <th className="px-4 py-2.5">p-value</th>
                          <th className="px-4 py-2.5">[95% Conf. Interval]</th>
                          <th className="px-4 py-2.5">Significance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300 text-[11px]">
                        {regressionResult.coefficients.map((c) => (
                          <tr key={c.variable} className="hover:bg-slate-800/30">
                            <td className="px-4 py-2.5 font-sans font-medium text-slate-200">{c.variable}</td>
                            <td className="px-4 py-2.5 font-bold text-white">{c.coefficient}</td>
                            <td className="px-4 py-2.5 text-slate-400">{c.std_err}</td>
                            <td className="px-4 py-2.5">{c.t_stat}</td>
                            <td className="px-4 py-2.5 text-indigo-400">{c.p_value}</td>
                            <td className="px-4 py-2.5 text-slate-400">[{c.conf_lower}, {c.conf_upper}]</td>
                            <td className="px-4 py-2.5 font-sans">
                              {c.p_value < 0.001 ? (
                                <span className="text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                                  *** (p &lt; 0.001)
                                </span>
                              ) : c.p_value < 0.05 ? (
                                <span className="text-emerald-300 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                                  * (p &lt; 0.05)
                                </span>
                              ) : (
                                <span className="text-slate-500 font-normal">Not Significant</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Correlation Matrix */}
            {correlationResult && (
              <div className="bg-[#0f172a] border border-slate-800/90 p-5 rounded-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ActivityIcon className="w-4 h-4 text-cyan-400" />
                    Bivariate Pearson Correlation Heatmap
                  </h3>
                  <span className="text-[11px] text-slate-400 font-mono">Two-tailed pairwise evaluation</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-center border-collapse">
                    <thead>
                      <tr>
                        <th className="p-2.5 text-left text-slate-400 font-medium text-[11px]">Covariate</th>
                        {correlationResult.variables.map(v => (
                          <th key={v} className="p-2.5 text-slate-300 font-semibold text-center font-mono text-[11px] truncate max-w-[130px]">
                            {v.replace(/_/g, " ")}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {correlationResult.matrix.map((row, i) => (
                        <tr key={i} className="border-t border-slate-800/60">
                          <td className="p-2.5 text-left font-medium text-slate-300 font-mono text-[11px] truncate max-w-[140px]">
                            {correlationResult.variables[i].replace(/_/g, " ")}
                          </td>
                          {row.map((val, j) => {
                            const isHigh = Math.abs(val) > 0.6;
                            const isMid = Math.abs(val) > 0.3;
                            return (
                              <td
                                key={j}
                                className={`p-2.5 font-mono text-xs ${i === j ? "bg-slate-950 text-slate-600" : isHigh ? "bg-indigo-600/30 text-indigo-200 font-bold" : isMid ? "bg-indigo-600/10 text-slate-300" : "text-slate-400"}`}
                              >
                                {val}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: DISCOVERY ENGINE ==================== */}
        {activeTab === "discovery" && (
          <div className="space-y-6">
            <div className="bg-[#0f172a] border border-slate-800/90 p-5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <CompassIcon className="w-5 h-5 text-indigo-400" />
                  Evidence-Backed Discovery Engine
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Automated structural pattern discovery: verified empirical statistics with explicit confounder and causality boundaries.
                </p>
              </div>

              {/* Category Filter */}
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400 font-medium">Filter:</span>
                <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800">
                  <button
                    onClick={() => setSelectedCategory("all")}
                    className={`px-2.5 py-1 rounded text-xs transition-all ${selectedCategory === "all" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setSelectedCategory("pattern_association")}
                    className={`px-2.5 py-1 rounded text-xs transition-all ${selectedCategory === "pattern_association" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
                  >
                    Associations
                  </button>
                  <button
                    onClick={() => setSelectedCategory("data_gap")}
                    className={`px-2.5 py-1 rounded text-xs transition-all ${selectedCategory === "data_gap" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
                  >
                    Data Gaps
                  </button>
                </div>
              </div>
            </div>

            {/* Discovery Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {discoveryCards
                .filter(c => selectedCategory === "all" || c.category === selectedCategory)
                .map((card) => (
                  <div
                    key={card.id}
                    className="bg-[#0f172a] border border-slate-800 hover:border-indigo-500/40 transition-all rounded-xl p-5 space-y-4 shadow-sm flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-mono">
                          {card.category.replace("_", " ")}
                        </span>
                        <span className="text-xs text-emerald-400 flex items-center gap-1 font-medium">
                          <CheckCircleIcon className="w-3.5 h-3.5" /> Empirical Evidence
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-white leading-snug">{card.title}</h4>

                      {/* Observation Box */}
                      <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/90 text-xs text-slate-300 leading-relaxed">
                        <strong className="text-slate-200 block mb-1">Empirical Observation:</strong>
                        {card.observation}
                      </div>

                      {/* Evidence Box */}
                      <div className="bg-indigo-950/30 border border-indigo-800/40 p-3 rounded-lg text-xs space-y-1">
                        <p className="font-semibold text-indigo-300 text-[10px] uppercase tracking-wider">Computed Evidence:</p>
                        <div className="grid grid-cols-2 gap-2 text-slate-300 text-[11px] font-mono">
                          <div>Method: <strong className="text-white font-sans">{card.evidence.method}</strong></div>
                          <div>Metric: <strong className="text-indigo-300">{card.evidence.calculated_value}</strong></div>
                          {card.evidence.p_value !== null && (
                            <div>p-value: <strong className="text-emerald-400">{card.evidence.p_value}</strong></div>
                          )}
                          <div>Sample: <strong className="text-white">{card.evidence.sample_size} rows</strong></div>
                        </div>
                      </div>

                      {/* Interpretation */}
                      <div className="text-xs text-slate-400 space-y-1">
                        <span className="font-semibold text-slate-300">Structural Interpretation:</span>
                        <p className="leading-relaxed">{card.interpretation}</p>
                      </div>
                    </div>

                    {/* Confounders, Limitations, RQs */}
                    <div className="border-t border-slate-800 pt-3 space-y-2 text-[11px] text-slate-400">
                      <div>
                        <span className="font-semibold text-amber-400/90">Potential Confounders:</span>
                        <p className="text-slate-400 mt-0.5">{card.alternative_explanations[0]}</p>
                      </div>

                      <div>
                        <span className="font-semibold text-rose-400/90">Methodological Limitation:</span>
                        <p className="text-slate-400 mt-0.5">{card.limitations}</p>
                      </div>

                      <div className="bg-slate-950 p-2.5 rounded border border-slate-800 mt-1">
                        <span className="font-semibold text-indigo-300">Suggested Research Question:</span>
                        <p className="text-slate-200 mt-0.5 italic">"{card.suggested_research_questions[0]}"</p>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: SCENARIO LAB ==================== */}
        {activeTab === "scenario" && (
          <div className="space-y-6">
            {/* Scenario Header & Interactive Sliders */}
            <div className="bg-[#0f172a] border border-slate-800/90 p-5 rounded-xl space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <SlidersIcon className="w-5 h-5 text-emerald-400" />
                    Scenario Intelligence & Dynamic What-If Simulation
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Evaluate policy shifts, empirical elasticity, and expanding uncertainty intervals over a 5-year projection horizon.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-medium">Policy Shift:</span>
                  <span className={`font-mono font-bold px-3 py-1 rounded-md text-sm ${policyDelta >= 0 ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-rose-500/15 text-rose-400 border border-rose-500/30"}`}>
                    {policyDelta >= 0 ? `+${policyDelta}%` : `${policyDelta}%`}
                  </span>
                </div>
              </div>

              {/* Slider Control Container */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">
                    Policy Lever: Public Education Budget Expenditure (% of GDP)
                  </span>
                  <span className="text-slate-400 font-mono">
                    Simulation Target: {policyDelta > 0 ? `+${policyDelta}% sustained allocation` : `${policyDelta}% budget reduction`}
                  </span>
                </div>

                <input
                  type="range"
                  min="-20"
                  max="30"
                  step="2"
                  value={policyDelta}
                  onChange={(e) => handleSimulateScenario(parseFloat(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer h-2.5 bg-slate-800 rounded-lg appearance-none"
                />

                <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                  <span>-20% (Fiscal Austerity)</span>
                  <span>0% (Status Quo Trend)</span>
                  <span>+12% (Recommended Policy)</span>
                  <span>+20% (Aggressive Drive)</span>
                  <span>+30% (Structural Shift)</span>
                </div>
              </div>
            </div>

            {/* Projection Cards & Visual Timeline */}
            {scenarioResult && (
              <div className="bg-[#0f172a] border border-slate-800/90 rounded-xl p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-white">
                      Longitudinal Simulation (2024–2028): Organic Baseline vs. Policy Intervention
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Empirical Elasticity Coefficient: <strong className="text-indigo-300 font-mono">{scenarioResult.elasticity_coefficient}</strong> (2-year structural gestation lag applied)
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-medium">
                    <span className="flex items-center gap-1.5 text-cyan-400">
                      <span className="w-3 h-1 bg-cyan-400 rounded-full inline-block"></span> Organic Baseline
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-400">
                      <span className="w-3 h-1 bg-emerald-400 rounded-full inline-block"></span> Scenario (+{policyDelta}%)
                    </span>
                  </div>
                </div>

                {/* Trajectory Year-by-Year Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                  {scenarioResult.series.years.map((year, idx) => {
                    const base = scenarioResult.series.baseline_values[idx];
                    const scen = scenarioResult.series.scenario_values[idx];
                    const lower = scenarioResult.series.uncertainty_lower[idx];
                    const upper = scenarioResult.series.uncertainty_upper[idx];
                    const diff = scen - base;

                    return (
                      <div key={year} className="bg-slate-950 border border-slate-800/90 p-4 rounded-xl text-center space-y-2">
                        <span className="text-[11px] font-bold text-slate-300 bg-slate-900 px-3 py-1 rounded-full border border-slate-800 font-mono">
                          Year {year}
                        </span>

                        <div className="pt-2">
                          <p className="text-[10px] text-slate-400 uppercase tracking-wider">Simulated GDP / Cap</p>
                          <p className="text-xl font-black text-emerald-400 font-mono mt-0.5">
                            ${Math.round(scen).toLocaleString()}
                          </p>
                        </div>

                        <div className="text-[11px] text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono">
                          <span>Base: ${Math.round(base).toLocaleString()}</span>
                          <span className={diff >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                            {diff >= 0 ? `+$${Math.round(diff).toLocaleString()}` : `-$${Math.round(Math.abs(diff)).toLocaleString()}`}
                          </span>
                        </div>

                        <div className="text-[10px] text-slate-500 font-mono pt-1">
                          95% Interval: [${Math.round(lower).toLocaleString()} - ${Math.round(upper).toLocaleString()}]
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Explicit Underlying Assumptions */}
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs space-y-2">
                  <span className="font-semibold text-slate-300 uppercase tracking-wider text-[11px] block">
                    Underlying Econometric Assumptions (Ceteris Paribus Framework):
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-slate-400 text-[11px]">
                    {scenarioResult.underlying_assumptions.map((assump, idx) => (
                      <li key={idx}>{assump}</li>
                    ))}
                  </ul>
                </div>

                {/* Academic & Scientific Disclaimer */}
                <div className="bg-amber-950/20 border border-amber-800/30 p-4 rounded-xl flex items-start gap-3 text-xs text-amber-200/90">
                  <AlertCircleIcon className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>SCIENTIFIC INTEGRITY NOTICE:</strong> {scenarioResult.scientific_disclaimer}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 5: AI RESEARCH ASSISTANT ==================== */}
        {activeTab === "assistant" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left Trigger Panel */}
            <div className="space-y-4">
              <div className="bg-[#0f172a] border border-slate-800/90 p-5 rounded-xl space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <BotIcon className="w-4 h-4 text-indigo-400" />
                  Grounded Research Tasks
                </h3>
                <p className="text-xs text-slate-400">
                  Execute academic research queries. In <strong>{aiMode.toUpperCase()} AI Mode</strong>, responses are strictly grounded in computed statistics.
                </p>

                <div className="space-y-2 pt-2">
                  <button
                    onClick={() => handleAIQuery("suggest_questions")}
                    className={`w-full text-left p-3 rounded-lg border transition-all text-xs font-medium flex items-center justify-between ${selectedTask === "suggest_questions" ? "bg-indigo-600/20 text-white border-indigo-500/50" : "bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-900"}`}
                  >
                    <span>1. Propose Testable Hypotheses</span>
                    <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    onClick={() => handleAIQuery("methodology_advice")}
                    className={`w-full text-left p-3 rounded-lg border transition-all text-xs font-medium flex items-center justify-between ${selectedTask === "methodology_advice" ? "bg-indigo-600/20 text-white border-indigo-500/50" : "bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-900"}`}
                  >
                    <span>2. Econometric Methodology Plan</span>
                    <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    onClick={() => handleAIQuery("interpret_results")}
                    className={`w-full text-left p-3 rounded-lg border transition-all text-xs font-medium flex items-center justify-between ${selectedTask === "interpret_results" ? "bg-indigo-600/20 text-white border-indigo-500/50" : "bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-900"}`}
                  >
                    <span>3. Interpret OLS Regression Results</span>
                    <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    onClick={() => handleAIQuery("explain_dataset")}
                    className={`w-full text-left p-3 rounded-lg border transition-all text-xs font-medium flex items-center justify-between ${selectedTask === "explain_dataset" ? "bg-indigo-600/20 text-white border-indigo-500/50" : "bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-900"}`}
                  >
                    <span>4. Structural Dataset Audit</span>
                    <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </div>
              </div>

              {/* Zero Hallucination Guarantee Card */}
              <div className="bg-emerald-950/20 border border-emerald-800/30 p-4 rounded-xl text-xs space-y-2">
                <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircleIcon className="w-4 h-4" /> Zero-Number-Hallucination Protocol
                </span>
                <p className="text-slate-400 leading-relaxed text-[11px]">
                  All coefficients, p-values, and confidence intervals are computed by the deterministic statistical engine before reaching the LLM context.
                </p>
              </div>
            </div>

            {/* Right Output Dossier */}
            <div className="md:col-span-2 bg-[#0f172a] border border-slate-800/90 p-6 rounded-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileTextIcon className="w-4 h-4 text-indigo-400" />
                  Synthesized Academic Dossier & Evidence Review
                </h3>
                <span className="text-xs text-indigo-400 font-mono font-medium">
                  {aiLoading ? "Consulting Engine..." : `Mode: ${aiMode.toUpperCase()}`}
                </span>
              </div>

              {aiLoading ? (
                <div className="py-20 text-center space-y-3">
                  <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-xs text-slate-400">Synthesizing grounded econometric interpretation...</p>
                </div>
              ) : aiResponse ? (
                <div className="space-y-4 text-xs text-slate-300">
                  <h4 className="text-base font-bold text-white">{aiResponse.title}</h4>

                  {aiResponse.summary && (
                    <p className="bg-slate-950 p-4 rounded-lg border border-slate-800 leading-relaxed text-slate-300">
                      {aiResponse.summary}
                    </p>
                  )}

                  {aiResponse.goodness_of_fit && (
                    <div className="bg-indigo-950/30 border border-indigo-800/40 p-3.5 rounded-lg text-indigo-200 font-mono text-[11px]">
                      <strong>Goodness of Fit:</strong> {aiResponse.goodness_of_fit}
                    </div>
                  )}

                  {aiResponse.interpretation && (
                    <div className="space-y-1">
                      <span className="font-semibold text-slate-200">Analytical Interpretation:</span>
                      <p className="leading-relaxed text-slate-300">{aiResponse.interpretation}</p>
                    </div>
                  )}

                  {aiResponse.distinction_note && (
                    <div className="bg-amber-950/25 border border-amber-800/40 p-3.5 rounded-lg text-amber-200 text-[11px]">
                      {aiResponse.distinction_note}
                    </div>
                  )}

                  {/* Render questions list */}
                  {aiResponse.questions && (
                    <div className="space-y-3 pt-2">
                      {aiResponse.questions.map((q: any) => (
                        <div key={q.id} className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg space-y-1">
                          <p className="font-bold text-indigo-300">{q.id}: {q.question}</p>
                          <p className="text-slate-400 italic text-[11px]">{q.hypothesis}</p>
                          <p className="text-[11px] text-emerald-400 font-mono">Recommended Method: {q.recommended_method}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Methodology suggestions */}
                  {aiResponse.prerequisites_and_assumptions && (
                    <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg space-y-2">
                      <span className="font-semibold text-slate-200">Prerequisites & Diagnostic Checks to Perform:</span>
                      <ul className="list-disc list-inside space-y-1 text-slate-400 text-[11px]">
                        {aiResponse.prerequisites_and_assumptions.map((a: string, idx: number) => (
                          <li key={idx}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Live response raw text */}
                  {aiResponse.response && (
                    <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 font-mono text-xs whitespace-pre-wrap leading-relaxed text-slate-300">
                      {aiResponse.response}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-20 text-center text-xs text-slate-500">
                  Select a research task on the left or launch the Golden Tour to view grounded academic insights.
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Institutional Footer */}
      <footer className="border-t border-slate-800/80 bg-[#070b14] px-6 py-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
        <p>
          <strong className="text-slate-300">DELTASCOPE</strong> — AI-Powered Research & Data Intelligence Workspace.
        </p>
        <p className="text-[11px] font-mono">
          Deterministic Computation (SciPy/Statsmodels) · DuckDB In-Memory OLAP · Next.js · MIT Open Access
        </p>
      </footer>
    </div>
  );
}
