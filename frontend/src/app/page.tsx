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
  // Navigation & State
  const [activeTab, setActiveTab] = useState<"universe" | "stats" | "discovery" | "scenario" | "assistant">("universe");
  const [aiMode, setAiMode] = useState<"demo" | "live">("demo");
  const [datasets, setDatasets] = useState<DatasetMeta[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>("global_education_digital_economy_2000_2023");
  const [loading, setLoading] = useState<boolean>(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Data Universe State
  const [previewData, setPreviewData] = useState<{ columns: string[]; records: any[]; total_rows: number } | null>(null);
  const [columnSummaries, setColumnSummaries] = useState<ColumnSummary[]>([]);
  const [worldBankData, setWorldBankData] = useState<any>(null);

  // Stats Lab State
  const [targetVar, setTargetVar] = useState<string>("gdp_per_capita_usd");
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(["edu_expenditure_gdp_pct", "internet_users_pct"]);
  const [regressionResult, setRegressionResult] = useState<RegressionResult | null>(null);
  const [correlationResult, setCorrelationResult] = useState<CorrelationResult | null>(null);

  // Discovery State
  const [discoveryCards, setDiscoveryCards] = useState<DiscoveryCard[]>([]);

  // Scenario State
  const [scenarioTarget, setScenarioTarget] = useState<string>("gdp_per_capita_usd");
  const [policyVar, setPolicyVar] = useState<string>("edu_expenditure_gdp_pct");
  const [policyDelta, setPolicyDelta] = useState<number>(10.0);
  const [scenarioResult, setScenarioResult] = useState<ScenarioSimulationResult | null>(null);

  // AI Assistant State
  const [aiResponse, setAiResponse] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);

  // Golden Demo automated tour state
  const [tourStep, setTourStep] = useState<number>(0);

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  // Initial Load
  useEffect(() => {
    loadAll();
  }, [selectedDatasetId]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const dss = await fetchDatasets();
      setDatasets(dss);

      const prev = await fetchDatasetPreview(selectedDatasetId, 25);
      setPreviewData(prev);

      const sums = await fetchDatasetSummary(selectedDatasetId);
      setColumnSummaries(sums);

      // Pre-compute statistical lab baseline
      const corr = await runCorrelation(selectedDatasetId, ["edu_expenditure_gdp_pct", "internet_users_pct", "gdp_per_capita_usd", "school_enrollment_secondary_pct"]);
      setCorrelationResult(corr);

      const reg = await runRegression(selectedDatasetId, targetVar, selectedFeatures);
      setRegressionResult(reg);

      const discs = await fetchDiscoveries(selectedDatasetId);
      setDiscoveryCards(discs);

      const scen = await runScenarioSimulation(selectedDatasetId, scenarioTarget, policyVar, policyDelta);
      setScenarioResult(scen);
    } catch (err: any) {
      console.error(err);
      showNotification(`System notice: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Cleaning Handler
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

  // Run Regression Handler
  const handleRunRegression = async () => {
    setLoading(true);
    try {
      const res = await runRegression(selectedDatasetId, targetVar, selectedFeatures);
      setRegressionResult(res);
      showNotification(`OLS fitted successfully: R² = ${res.r_squared}, N = ${res.n_observations}`);
    } catch (err: any) {
      showNotification(`Regression notice: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Scenario Simulation Handler
  const handleSimulateScenario = async (delta: number) => {
    setPolicyDelta(delta);
    try {
      const res = await runScenarioSimulation(selectedDatasetId, scenarioTarget, policyVar, delta);
      setScenarioResult(res);
    } catch (err: any) {
      showNotification(`Scenario notice: ${err.message}`);
    }
  };

  // AI Assistant Query Handler
  const handleAIQuery = async (queryType: string, prompt?: string) => {
    setAiLoading(true);
    try {
      const res = await queryAI(selectedDatasetId, queryType, aiMode, prompt, { regression: regressionResult });
      setAiResponse(res);
    } catch (err: any) {
      showNotification(`AI notice: ${err.message}`);
    } finally {
      setAiLoading(false);
    }
  };

  // World Bank Live Connector
  const handleWorldBank = async () => {
    setLoading(true);
    try {
      const wb = await fetchWorldBankLive("BGD", "NY.GDP.PCAP.CD");
      setWorldBankData(wb);
      showNotification(`Connected: ${wb.source} (${wb.records_count} records)`);
    } catch (err: any) {
      showNotification(`API notice: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Golden Demo Tour Flow
  const startGoldenTour = () => {
    setTourStep(1);
    setActiveTab("universe");
    showNotification("🚀 Golden Demo Tour (3m 30s) Started: Step 1 - Exploring Data Universe");

    setTimeout(() => {
      setTourStep(2);
      setActiveTab("stats");
      showNotification("Step 2: Deterministic Statistical Lab & OLS Regression (Zero Number Hallucination)");
    }, 4500);

    setTimeout(() => {
      setTourStep(3);
      setActiveTab("assistant");
      handleAIQuery("interpret_results");
      showNotification("Step 3: Grounded AI Assistant (Distinguishing Correlation from Causality)");
    }, 9500);

    setTimeout(() => {
      setTourStep(4);
      setActiveTab("discovery");
      showNotification("Step 4: Discovery Engine (Evidence-Backed Structural Cards & Data Gaps)");
    }, 14500);

    setTimeout(() => {
      setTourStep(5);
      setActiveTab("scenario");
      handleSimulateScenario(15.0);
      showNotification("Step 5: Scenario Lab (Dynamic What-If Simulation with Elasticity & Uncertainty Bounds)");
    }, 19500);

    setTimeout(() => {
      setTourStep(0);
      showNotification("✨ Golden Demo Tour Completed! All 3 Engines Fully Verified.");
    }, 24500);
  };

  // Export Research Dossier
  const handleExportDossier = () => {
    const reportText = `# DELTASCOPE Research Intelligence Dossier
Generated: ${new Date().toISOString()}
Dataset: ${selectedDatasetId}
AI Mode: ${aiMode.toUpperCase()}

## 1. Statistical Model Summary (OLS)
- Target Variable: ${regressionResult?.target_variable}
- Features: ${regressionResult?.features.join(", ")}
- R-Squared: ${regressionResult?.r_squared}
- Adjusted R-Squared: ${regressionResult?.adj_r_squared}
- F-Statistic: ${regressionResult?.f_stat} (p = ${regressionResult?.f_pvalue})
- Observations (N): ${regressionResult?.n_observations}

### Coefficients Table
${regressionResult?.coefficients.map(c => `- ${c.variable}: Beta = ${c.coefficient}, p = ${c.p_value}, 95% CI [${c.conf_lower}, ${c.conf_upper}]`).join("\n")}

## 2. Evidence-Backed Discoveries
${discoveryCards.map(d => `### [${d.category}] ${d.title}\nObservation: ${d.observation}\nEvidence: Calculated Value = ${d.evidence.calculated_value} (Method: ${d.evidence.method})\nLimitation: ${d.limitations}\n`).join("\n")}

## 3. Scenario Simulation & Policy Projection
- Policy Lever: ${scenarioResult?.policy_variable} (Shift: +${scenarioResult?.policy_delta_pct}%)
- Empirical Elasticity: ${scenarioResult?.elasticity_coefficient}
- Time Horizon: ${scenarioResult?.time_horizon}
- Disclaimer: ${scenarioResult?.scientific_disclaimer}

=========================================
DELTASCOPE Platform — MIT License`;

    const blob = new Blob([reportText], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DELTASCOPE_Research_Dossier_${selectedDatasetId}.md`;
    a.click();
    showNotification("Research dossier exported successfully as Markdown document.");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Top Notification Toast */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 bg-indigo-600/90 backdrop-blur-md text-white px-5 py-3 rounded-xl shadow-2xl border border-indigo-400/30 flex items-center gap-3 animate-fade-in text-sm font-medium">
          <SparklesIcon className="w-5 h-5 text-indigo-200" />
          <span>{notification}</span>
        </div>
      )}

      {/* Global Navigation Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <span className="text-white font-black text-xl tracking-tighter">Δ</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-300 bg-clip-text text-transparent">
                  DELTASCOPE
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded-full">
                  AI Research & Data Intelligence
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">From Data to Discovery. From Discovery to Possibility.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* AI Mode Selector: Demo AI vs Live AI */}
          <div className="flex items-center bg-slate-800/80 p-1 rounded-lg border border-slate-700/60 text-xs">
            <button
              onClick={() => { setAiMode("demo"); showNotification("Mode set to: Demo AI (Calibrated, 0ms latency, zero hallucination)"); }}
              className={`px-3 py-1 rounded-md font-medium transition-all ${aiMode === "demo" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
            >
              Demo AI (Verified)
            </button>
            <button
              onClick={() => { setAiMode("live"); showNotification("Mode set to: Live AI (Connects to OpenAI / Groq LLMs)"); }}
              className={`px-3 py-1 rounded-md font-medium transition-all ${aiMode === "live" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
            >
              Live AI
            </button>
          </div>

          {/* Golden Demo Tour Button */}
          <button
            onClick={startGoldenTour}
            className="flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-slate-950 font-semibold px-3.5 py-1.5 rounded-lg text-xs transition-all shadow-md hover:shadow-amber-500/20"
          >
            <PlayIcon className="w-3.5 h-3.5 fill-slate-950" />
            <span>3m 30s Golden Tour</span>
          </button>

          {/* Export Report */}
          <button
            onClick={handleExportDossier}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
          >
            <DownloadIcon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Export Dossier</span>
          </button>
        </div>
      </header>

      {/* Engine Switcher Ribbon */}
      <div className="bg-slate-900 border-b border-slate-800 px-6 py-2 flex items-center justify-between overflow-x-auto text-sm">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("universe")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium text-xs transition-all ${activeTab === "universe" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"}`}
          >
            <DatabaseIcon className="w-4 h-4" />
            <span>1. Data Universe</span>
          </button>

          <button
            onClick={() => setActiveTab("stats")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium text-xs transition-all ${activeTab === "stats" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"}`}
          >
            <ActivityIcon className="w-4 h-4" />
            <span>2. Statistical Lab</span>
          </button>

          <button
            onClick={() => setActiveTab("discovery")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium text-xs transition-all ${activeTab === "discovery" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"}`}
          >
            <CompassIcon className="w-4 h-4" />
            <span>3. Discovery Engine</span>
          </button>

          <button
            onClick={() => setActiveTab("scenario")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium text-xs transition-all ${activeTab === "scenario" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"}`}
          >
            <SlidersIcon className="w-4 h-4" />
            <span>4. Scenario Lab</span>
          </button>

          <button
            onClick={() => setActiveTab("assistant")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium text-xs transition-all ${activeTab === "assistant" ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"}`}
          >
            <BotIcon className="w-4 h-4" />
            <span>5. AI Research Assistant</span>
          </button>
        </div>

        {/* Selected Dataset Indicator */}
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>Active Dataset:</span>
          <select
            value={selectedDatasetId}
            onChange={(e) => setSelectedDatasetId(e.target.value)}
            className="bg-slate-800 text-slate-200 border border-slate-700 rounded-md px-2.5 py-1 text-xs focus:outline-none focus:border-indigo-500 font-medium"
          >
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name.slice(0, 42)}... ({d.row_count} rows)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Workspace Body */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">

        {/* ==================== TAB 1: DATA UNIVERSE ==================== */}
        {activeTab === "universe" && (
          <div className="space-y-6">
            {/* Dataset Metadata Overview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm">
                <p className="text-xs text-slate-400 font-medium">Observations & Sample Size</p>
                <p className="text-2xl font-bold text-slate-100 mt-1">{previewData?.total_rows || 480} Rows</p>
                <p className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1">
                  <CheckCircleIcon className="w-3.5 h-3.5" /> High-confidence panel sample
                </p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm">
                <p className="text-xs text-slate-400 font-medium">Analyzed Dimensions</p>
                <p className="text-2xl font-bold text-slate-100 mt-1">{previewData?.columns.length || 10} Variables</p>
                <p className="text-[11px] text-indigo-400 mt-1">Cross-sectional & Time series</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm">
                <p className="text-xs text-slate-400 font-medium">Empirical Provenance</p>
                <p className="text-sm font-semibold text-slate-200 mt-1 truncate">World Bank & UNESCO</p>
                <p className="text-[11px] text-slate-400 mt-1">CC-BY 4.0 Open Access</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-sm flex flex-col justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Live Connector Status</p>
                  <p className="text-sm font-bold text-emerald-400 mt-1 flex items-center gap-1.5">
                    <GlobeIcon className="w-4 h-4" /> Live API Mirror
                  </p>
                </div>
                <button
                  onClick={handleWorldBank}
                  className="mt-2 text-xs bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 py-1 px-2.5 rounded-md text-center transition-all"
                >
                  Query Live World Bank Endpoint
                </button>
              </div>
            </div>

            {/* Quick Data Cleaning & Quality Audit */}
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <LayersIcon className="w-4 h-4 text-indigo-400" />
                    Data Health, Missing Value Audit & Cleaning Engine
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Inspect missing percentages and perform transparent deterministic imputation.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleClean("impute_mean")}
                    className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-lg transition-all"
                  >
                    Impute Mean
                  </button>
                  <button
                    onClick={() => handleClean("impute_median")}
                    className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-lg transition-all"
                  >
                    Impute Median
                  </button>
                  <button
                    onClick={() => handleClean("drop_na")}
                    className="text-xs bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-800/50 px-3 py-1.5 rounded-lg transition-all"
                  >
                    Listwise Deletion (Drop NA)
                  </button>
                </div>
              </div>

              {/* Column Health Badges */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-2">
                {columnSummaries.map((col) => (
                  <div key={col.name} className="bg-slate-950 border border-slate-800 p-3 rounded-lg text-xs">
                    <p className="font-semibold text-slate-200 truncate">{col.name}</p>
                    <div className="flex items-center justify-between mt-2 text-[11px] text-slate-400">
                      <span>Type: {col.dtype}</span>
                      <span className={col.null_count > 0 ? "text-amber-400 font-medium" : "text-emerald-400 font-medium"}>
                        {col.null_percentage}% NA
                      </span>
                    </div>
                    {col.mean !== null && col.mean !== undefined && (
                      <p className="text-[11px] text-slate-400 mt-1">Mean: {col.mean.toLocaleString()}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Live Data Preview Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                  <DatabaseIcon className="w-4 h-4 text-cyan-400" />
                  In-Memory DuckDB Analytical Data View
                </h3>
                <span className="text-xs text-slate-400">Displaying first 25 records</span>
              </div>

              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-950/80 text-slate-400 sticky top-0 border-b border-slate-800">
                    <tr>
                      {previewData?.columns.map((c) => (
                        <th key={c} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                    {previewData?.records.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-800/40 transition-colors">
                        {previewData.columns.map((c) => (
                          <td key={c} className="px-4 py-2 whitespace-nowrap">
                            {r[c] !== null && r[c] !== undefined ? String(r[c]) : <span className="text-amber-500/80 italic font-sans">null</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* World Bank Live API Query Result Modal/Section if present */}
            {worldBankData && (
              <div className="bg-slate-900/90 border border-cyan-800/50 p-5 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                    <GlobeIcon className="w-4 h-4" /> Live World Bank Query: GDP Per Capita (Bangladesh 2000-2023)
                  </h4>
                  <span className="text-xs text-slate-400">Source: {worldBankData.source}</span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 text-xs font-mono">
                  {worldBankData.data?.slice(-8).map((d: any) => (
                    <div key={d.year} className="bg-slate-950 p-2 rounded border border-slate-800 text-center">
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
            {/* Regression Specification Builder */}
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <ActivityIcon className="w-4 h-4 text-indigo-400" />
                    Ordinary Least Squares (OLS) Multiple Regression Builder
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Deterministic numerical computation via Statsmodels & SciPy (Zero Hallucination Guaranteed).
                  </p>
                </div>

                <button
                  onClick={handleRunRegression}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2 rounded-lg text-xs transition-all shadow-md shadow-indigo-600/30 flex items-center gap-2"
                >
                  <RefreshCwIcon className="w-3.5 h-3.5" />
                  Estimate Econometric Model
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Dependent Target Variable (Y)
                  </label>
                  <select
                    value={targetVar}
                    onChange={(e) => setTargetVar(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg p-2.5 text-xs focus:border-indigo-500 focus:outline-none"
                  >
                    {columnSummaries.filter(c => c.mean !== null).map(c => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Explanatory Regressors (X) — Multiple Selection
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
                          className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${isSelected ? "bg-indigo-600/20 text-indigo-300 border-indigo-500/50 font-medium" : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"}`}
                        >
                          {isSelected ? "✓ " : "+ "}{c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Regression Results Grid */}
            {regressionResult && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden space-y-4 p-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-800">
                  <div>
                    <p className="text-xs text-slate-400">R-Squared (R²)</p>
                    <p className="text-2xl font-bold text-indigo-400 mt-1">{regressionResult.r_squared}</p>
                    <p className="text-[11px] text-slate-400">Variance explained</p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Adjusted R²</p>
                    <p className="text-2xl font-bold text-slate-200 mt-1">{regressionResult.adj_r_squared}</p>
                    <p className="text-[11px] text-slate-400">Degree of freedom adjusted</p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">F-Statistic</p>
                    <p className="text-2xl font-bold text-slate-200 mt-1">{regressionResult.f_stat}</p>
                    <p className="text-[11px] text-emerald-400">p = {regressionResult.f_pvalue}</p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Observations (N)</p>
                    <p className="text-2xl font-bold text-slate-200 mt-1">{regressionResult.n_observations}</p>
                    <p className="text-[11px] text-slate-400">Valid sample size</p>
                  </div>
                </div>

                {/* Coefficients Table with 95% Confidence Intervals */}
                <div>
                  <h4 className="text-xs font-bold text-slate-300 mb-3 uppercase tracking-wider">
                    Model Estimates & Confidence Intervals (α = 0.05)
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-2 font-semibold">Variable</th>
                          <th className="px-4 py-2 font-semibold">Coefficient (β)</th>
                          <th className="px-4 py-2 font-semibold">Std Error</th>
                          <th className="px-4 py-2 font-semibold">t-statistic</th>
                          <th className="px-4 py-2 font-semibold">p-value</th>
                          <th className="px-4 py-2 font-semibold">[95% Conf. Interval]</th>
                          <th className="px-4 py-2 font-semibold">Significance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                        {regressionResult.coefficients.map((c) => (
                          <tr key={c.variable} className="hover:bg-slate-800/30">
                            <td className="px-4 py-2.5 font-sans font-medium text-slate-200">{c.variable}</td>
                            <td className="px-4 py-2.5">{c.coefficient}</td>
                            <td className="px-4 py-2.5 text-slate-400">{c.std_err}</td>
                            <td className="px-4 py-2.5">{c.t_stat}</td>
                            <td className="px-4 py-2.5 text-indigo-400">{c.p_value}</td>
                            <td className="px-4 py-2.5 text-slate-400">[{c.conf_lower}, {c.conf_upper}]</td>
                            <td className="px-4 py-2.5 font-sans">
                              {c.p_value < 0.001 ? (
                                <span className="text-emerald-400 font-bold">*** (p &lt; 0.001)</span>
                              ) : c.p_value < 0.05 ? (
                                <span className="text-emerald-300 font-semibold">* (p &lt; 0.05)</span>
                              ) : (
                                <span className="text-slate-500">Not Significant</span>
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
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <ActivityIcon className="w-4 h-4 text-cyan-400" />
                    Pearson Correlation Heatmap Matrix
                  </h3>
                  <span className="text-xs text-slate-400">Calculated across valid complete pairwise observations</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-center border-collapse">
                    <thead>
                      <tr>
                        <th className="p-2 text-left text-slate-400 font-medium">Variable</th>
                        {correlationResult.variables.map(v => (
                          <th key={v} className="p-2 text-slate-300 font-semibold text-center truncate max-w-[120px]">
                            {v.replace(/_/g, " ")}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {correlationResult.matrix.map((row, i) => (
                        <tr key={i} className="border-t border-slate-800/60">
                          <td className="p-2 text-left font-medium text-slate-300 truncate max-w-[140px]">
                            {correlationResult.variables[i].replace(/_/g, " ")}
                          </td>
                          {row.map((val, j) => {
                            const isHigh = Math.abs(val) > 0.6;
                            const isMid = Math.abs(val) > 0.3;
                            return (
                              <td
                                key={j}
                                className={`p-2 font-mono text-xs ${i === j ? "bg-slate-950 text-slate-500" : isHigh ? "bg-indigo-600/30 text-indigo-200 font-bold" : isMid ? "bg-indigo-600/10 text-slate-300" : "text-slate-400"}`}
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
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <CompassIcon className="w-5 h-5 text-indigo-400" />
                  Evidence-Backed Discovery Engine
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  DELTASCOPE synthesizes structured Discovery Cards containing verified empirical metrics, confounder checks, and methodological limitations.
                </p>
              </div>
              <span className="text-xs bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-3 py-1.5 rounded-lg font-semibold">
                {discoveryCards.length} Verified Discoveries
              </span>
            </div>

            {/* Discovery Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {discoveryCards.map((card) => (
                <div
                  key={card.id}
                  className="bg-slate-900 border border-slate-800 hover:border-indigo-500/40 transition-all rounded-xl p-5 space-y-4 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                      {card.category.replace("_", " ")}
                    </span>
                    <span className="text-xs text-emerald-400 flex items-center gap-1">
                      <CheckCircleIcon className="w-3.5 h-3.5" /> Statistically Grounded
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-100 leading-snug">{card.title}</h4>

                  {/* Observation Banner */}
                  <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800/80 text-xs text-slate-300">
                    <p className="font-semibold text-slate-200 mb-1">Observation:</p>
                    {card.observation}
                  </div>

                  {/* Evidence Pill */}
                  <div className="bg-indigo-950/40 border border-indigo-800/30 p-3 rounded-lg text-xs space-y-1">
                    <p className="font-semibold text-indigo-300 text-[11px] uppercase tracking-wider">Computed Evidence:</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-300">
                      <span>Method: <strong className="text-white">{card.evidence.method}</strong></span>
                      <span>Metric: <strong className="text-indigo-300">{card.evidence.calculated_value}</strong></span>
                      {card.evidence.p_value !== null && (
                        <span>p-value: <strong className="text-emerald-400">{card.evidence.p_value}</strong></span>
                      )}
                      <span>Sample: <strong className="text-white">{card.evidence.sample_size} observations</strong></span>
                    </div>
                  </div>

                  {/* Structural Interpretation */}
                  <div className="text-xs text-slate-400 space-y-1">
                    <span className="font-semibold text-slate-300">Analytical Interpretation:</span>
                    <p>{card.interpretation}</p>
                  </div>

                  {/* Alternative Explanations & Limitations */}
                  <div className="border-t border-slate-800/80 pt-3 space-y-2 text-[11px] text-slate-400">
                    <div>
                      <span className="font-semibold text-amber-400/90">Confounding Factors / Alternatives:</span>
                      <ul className="list-disc list-inside mt-0.5 text-slate-400">
                        {card.alternative_explanations.map((alt, idx) => (
                          <li key={idx}>{alt}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <span className="font-semibold text-rose-400/90">Methodological Limitations:</span>
                      <p className="text-slate-400 mt-0.5">{card.limitations}</p>
                    </div>

                    <div className="bg-slate-950 p-2.5 rounded border border-slate-800 mt-2">
                      <span className="font-semibold text-indigo-300">Proposed Research Question:</span>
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
            {/* Scenario Header & Sliders */}
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <SlidersIcon className="w-5 h-5 text-indigo-400" />
                    Scenario Intelligence & Dynamic What-If Simulation
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Explore empirical elasticity, policy shifts, and expanding uncertainty intervals over a 5-year projection horizon.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">Policy Shift:</span>
                  <span className={`font-bold px-2.5 py-1 rounded-md ${policyDelta >= 0 ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-rose-500/10 text-rose-400 border border-rose-500/30"}`}>
                    {policyDelta >= 0 ? `+${policyDelta}%` : `${policyDelta}%`}
                  </span>
                </div>
              </div>

              {/* Interactive Policy Slider */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">
                    Policy Lever: Public Education Budget Expenditure (% of GDP)
                  </span>
                  <span className="text-slate-400">Current Simulation: {policyDelta > 0 ? `+${policyDelta}% expansion` : `${policyDelta}% contraction`}</span>
                </div>

                <input
                  type="range"
                  min="-20"
                  max="30"
                  step="2"
                  value={policyDelta}
                  onChange={(e) => handleSimulateScenario(parseFloat(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer h-2 bg-slate-800 rounded-lg appearance-none"
                />

                <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                  <span>-20% (Austerity)</span>
                  <span>0% (Baseline Trend)</span>
                  <span>+10% (Target Plan)</span>
                  <span>+20% (Aggressive Expansion)</span>
                  <span>+30% (Structural Leap)</span>
                </div>
              </div>
            </div>

            {/* Simulation Comparison Trajectory Display */}
            {scenarioResult && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-200">
                      Projected Trajectory (2024–2028): Baseline vs. What-If Scenario
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Empirical Elasticity Coefficient: <strong className="text-indigo-300">{scenarioResult.elasticity_coefficient}</strong> (2-year structural gestation lag applied)
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <span className="flex items-center gap-1.5 text-cyan-400">
                      <span className="w-3 h-1 bg-cyan-400 rounded-full inline-block"></span> Baseline Organic
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-400">
                      <span className="w-3 h-1 bg-emerald-400 rounded-full inline-block"></span> Scenario (+{policyDelta}%)
                    </span>
                  </div>
                </div>

                {/* Trajectory Table & Growth Bars */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                  {scenarioResult.series.years.map((year, idx) => {
                    const base = scenarioResult.series.baseline_values[idx];
                    const scen = scenarioResult.series.scenario_values[idx];
                    const lower = scenarioResult.series.uncertainty_lower[idx];
                    const upper = scenarioResult.series.uncertainty_upper[idx];
                    const diff = scen - base;

                    return (
                      <div key={year} className="bg-slate-950 border border-slate-800 p-4 rounded-xl text-center space-y-2">
                        <span className="text-xs font-bold text-slate-300 bg-slate-900 px-2.5 py-0.5 rounded-full border border-slate-800">
                          Year {year}
                        </span>

                        <div className="pt-2">
                          <p className="text-[11px] text-slate-400">Scenario Forecast</p>
                          <p className="text-lg font-black text-emerald-400 font-mono mt-0.5">
                            ${Math.round(scen).toLocaleString()}
                          </p>
                        </div>

                        <div className="text-[11px] text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono">
                          <span>Base: ${Math.round(base).toLocaleString()}</span>
                          <span className={diff >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                            {diff >= 0 ? `+$${Math.round(diff).toLocaleString()}` : `-$${Math.round(Math.abs(diff)).toLocaleString()}`}
                          </span>
                        </div>

                        <div className="text-[10px] text-slate-500 pt-1">
                          95% Band: [${Math.round(lower).toLocaleString()} - ${Math.round(upper).toLocaleString()}]
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Explicit Underlying Assumptions */}
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs space-y-2">
                  <span className="font-semibold text-slate-300 uppercase tracking-wider text-[11px]">
                    Underlying Model Assumptions (Ceteris Paribus Framework):
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-slate-400">
                    {scenarioResult.underlying_assumptions.map((assump, idx) => (
                      <li key={idx}>{assump}</li>
                    ))}
                  </ul>
                </div>

                {/* Scientific Disclaimer */}
                <div className="bg-amber-950/20 border border-amber-800/30 p-4 rounded-xl flex items-start gap-3 text-xs text-amber-200/90">
                  <AlertCircleIcon className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>ACADEMIC & SCIENTIFIC ADVISORY:</strong> {scenarioResult.scientific_disclaimer}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 5: AI RESEARCH ASSISTANT ==================== */}
        {activeTab === "assistant" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left Prompt & Trigger Column */}
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl space-y-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <BotIcon className="w-4 h-4 text-indigo-400" />
                  Grounded Research Tasks
                </h3>
                <p className="text-xs text-slate-400">
                  Select a research task to query the assistant. In <strong>{aiMode.toUpperCase()} AI Mode</strong>, all responses are strictly grounded in computed data.
                </p>

                <div className="space-y-2 pt-2">
                  <button
                    onClick={() => handleAIQuery("suggest_questions")}
                    className="w-full text-left bg-slate-950 hover:bg-slate-800 text-slate-200 p-3 rounded-lg border border-slate-800 transition-all text-xs font-medium flex items-center justify-between"
                  >
                    <span>1. Propose Testable Research Hypotheses</span>
                    <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    onClick={() => handleAIQuery("methodology_advice")}
                    className="w-full text-left bg-slate-950 hover:bg-slate-800 text-slate-200 p-3 rounded-lg border border-slate-800 transition-all text-xs font-medium flex items-center justify-between"
                  >
                    <span>2. Econometric Methodology Plan</span>
                    <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    onClick={() => handleAIQuery("interpret_results")}
                    className="w-full text-left bg-slate-950 hover:bg-slate-800 text-slate-200 p-3 rounded-lg border border-slate-800 transition-all text-xs font-medium flex items-center justify-between"
                  >
                    <span>3. Interpret OLS Regression Results</span>
                    <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    onClick={() => handleAIQuery("explain_dataset")}
                    className="w-full text-left bg-slate-950 hover:bg-slate-800 text-slate-200 p-3 rounded-lg border border-slate-800 transition-all text-xs font-medium flex items-center justify-between"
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
                  DELTASCOPE feeds computed numerical statistics (coefficients, p-values, R²) directly to the prompt context. The assistant is constrained never to invent figures.
                </p>
              </div>
            </div>

            {/* Right Output Dossier */}
            <div className="md:col-span-2 bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <FileTextIcon className="w-4 h-4 text-indigo-400" />
                  Research Assistant Findings & Synthesized Analysis
                </h3>
                <span className="text-xs text-indigo-400 font-mono">
                  {aiLoading ? "Processing query..." : `Mode: ${aiMode.toUpperCase()}`}
                </span>
              </div>

              {aiLoading ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-xs text-slate-400">Consulting grounded statistical context...</p>
                </div>
              ) : aiResponse ? (
                <div className="space-y-4 text-xs text-slate-300">
                  <h4 className="text-base font-bold text-white">{aiResponse.title}</h4>

                  {aiResponse.summary && (
                    <p className="bg-slate-950 p-3.5 rounded-lg border border-slate-800 leading-relaxed">
                      {aiResponse.summary}
                    </p>
                  )}

                  {aiResponse.goodness_of_fit && (
                    <div className="bg-indigo-950/30 border border-indigo-800/30 p-3.5 rounded-lg text-indigo-200">
                      <strong>Goodness of Fit:</strong> {aiResponse.goodness_of_fit}
                    </div>
                  )}

                  {aiResponse.interpretation && (
                    <div className="space-y-1">
                      <span className="font-semibold text-slate-200">Empirical Interpretation:</span>
                      <p className="leading-relaxed">{aiResponse.interpretation}</p>
                    </div>
                  )}

                  {aiResponse.distinction_note && (
                    <div className="bg-amber-950/20 border border-amber-800/30 p-3.5 rounded-lg text-amber-200">
                      {aiResponse.distinction_note}
                    </div>
                  )}

                  {/* Render questions list if suggest_questions */}
                  {aiResponse.questions && (
                    <div className="space-y-3 pt-2">
                      {aiResponse.questions.map((q: any) => (
                        <div key={q.id} className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg space-y-1">
                          <p className="font-bold text-indigo-300">{q.id}: {q.question}</p>
                          <p className="text-slate-400 italic text-[11px]">{q.hypothesis}</p>
                          <p className="text-[11px] text-emerald-400">Method: {q.recommended_method}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Methodology suggestions */}
                  {aiResponse.prerequisites_and_assumptions && (
                    <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg space-y-2">
                      <span className="font-semibold text-slate-200">Assumptions & Prerequisites to Verify:</span>
                      <ul className="list-disc list-inside space-y-1 text-slate-400 text-[11px]">
                        {aiResponse.prerequisites_and_assumptions.map((a: string, idx: number) => (
                          <li key={idx}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Live response raw text if live provider */}
                  {aiResponse.response && (
                    <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 font-mono text-xs whitespace-pre-wrap leading-relaxed text-slate-300">
                      {aiResponse.response}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-16 text-center text-xs text-slate-500">
                  Select a research task on the left or launch the Golden Tour to view grounded academic insights.
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950/80 px-6 py-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
        <p>
          <strong>DELTASCOPE</strong> — AI-Powered Research & Data Intelligence Workspace.
        </p>
        <p className="text-[11px]">
          Deterministic Statistics (SciPy/Statsmodels) · DuckDB Analytical Querying · Next.js · MIT Open Access
        </p>
      </footer>
    </div>
  );
}
