export interface DatasetMeta {
  id: string;
  name: string;
  description: string;
  source: string;
  license: string;
  row_count: number;
  column_count: number;
  columns: string[];
  is_curated: boolean;
}

export interface ColumnSummary {
  name: string;
  dtype: string;
  non_null_count: number;
  null_count: number;
  null_percentage: number;
  unique_count: number;
  mean?: number;
  std?: number;
  min?: number;
  q25?: number;
  median?: number;
  q75?: number;
  max?: number;
}

export interface RegressionCoefficient {
  variable: string;
  coefficient: number;
  std_err: number;
  t_stat: number;
  p_value: number;
  conf_lower: number;
  conf_upper: number;
}

export interface EconometricDiagnostics {
  durbin_watson: number;
  jarque_bera_stat: number;
  jarque_bera_pvalue: number;
  vif: Record<string, number>;
  model_specification: string;
}

export interface RegressionResult {
  target_variable: string;
  features: string[];
  model_type?: string;
  r_squared: number;
  adj_r_squared: number;
  f_stat: number;
  f_pvalue: number;
  n_observations: number;
  coefficients: RegressionCoefficient[];
  residuals_summary: {
    mean: number;
    std: number;
    min: number;
    max: number;
  };
  diagnostics?: EconometricDiagnostics;
}

export interface CorrelationResult {
  variables: string[];
  matrix: number[][];
  p_values: number[][];
}

export interface DiscoveryEvidence {
  dataset: string;
  variables: string[];
  method: string;
  calculated_value: number;
  p_value?: number;
  sample_size: number;
  is_statistically_significant: boolean;
  analysis_ref?: string;
  assumptions?: string;
  missing_data_treatment?: string;
}

export interface DiscoveryCard {
  id: string;
  title: string;
  category: string;
  observation: string;
  evidence: DiscoveryEvidence;
  interpretation: string;
  alternative_explanations: string[];
  limitations: string;
  suggested_research_questions: string[];
}

export interface SimulationSeries {
  years: number[];
  baseline_values: number[];
  scenario_values: number[];
  uncertainty_lower: number[];
  uncertainty_upper: number[];
}

export interface ScenarioSimulationResult {
  target_variable: string;
  policy_variable: string;
  policy_delta_pct: number;
  time_horizon: string;
  model_type: string;
  elasticity_coefficient: number;
  series: SimulationSeries;
  underlying_assumptions: string[];
  scientific_disclaimer: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export async function uploadDatasetFile(file: File, datasetName?: string): Promise<any> {
  const formData = new FormData();
  formData.append("file", file);
  if (datasetName) formData.append("dataset_name", datasetName);
  
  const res = await fetch(`${API_BASE}/datasets/upload`, {
    method: "POST",
    body: formData
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || "Failed to upload document");
  }
  return res.json();
}

export async function fetchDatasetCsvText(dataset_id: string): Promise<string> {
  const res = await fetch(`${API_BASE}/datasets/${dataset_id}/export?format=csv`);
  if (!res.ok) throw new Error("Failed to serialize dataset for saving");
  return res.text();
}

export async function downloadDatasetFile(dataset_id: string, format: "csv" | "xlsx" | "json"): Promise<void> {
  const res = await fetch(`${API_BASE}/datasets/${dataset_id}/export?format=${format}`);
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to export dataset as ${format.toUpperCase()}`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${dataset_id}_processed.${format}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function fetchDatasets(): Promise<DatasetMeta[]> {
  const res = await fetch(`${API_BASE}/datasets`);
  if (!res.ok) throw new Error("Failed to fetch datasets");
  return res.json();
}

export async function fetchDatasetPreview(id: string, limit = 50) {
  const res = await fetch(`${API_BASE}/datasets/${id}/preview?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch preview");
  return res.json();
}

export async function fetchDatasetSummary(id: string): Promise<ColumnSummary[]> {
  const res = await fetch(`${API_BASE}/datasets/${id}/summary`);
  if (!res.ok) throw new Error("Failed to fetch column summary");
  return res.json();
}

export async function cleanDataset(dataset_id: string, action: string, columns?: string[]) {
  const res = await fetch(`${API_BASE}/datasets/clean`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataset_id, action, columns })
  });
  if (!res.ok) throw new Error("Failed to clean dataset");
  return res.json();
}

export async function runCorrelation(dataset_id: string, variables?: string[]): Promise<CorrelationResult> {
  const res = await fetch(`${API_BASE}/stats/correlation`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataset_id, variables })
  });
  if (!res.ok) throw new Error("Failed to run correlation");
  return res.json();
}

export async function runRegression(dataset_id: string, target_variable: string, feature_variables: string[], model_type = "pooled_ols"): Promise<RegressionResult> {
  const res = await fetch(`${API_BASE}/stats/regression`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataset_id, target_variable, feature_variables, model_type })
  });
  if (!res.ok) throw new Error("Failed to run regression");
  return res.json();
}

export async function fetchDiscoveries(dataset_id: string): Promise<DiscoveryCard[]> {
  const res = await fetch(`${API_BASE}/discovery/${dataset_id}`);
  if (!res.ok) throw new Error("Failed to fetch discoveries");
  return res.json();
}

export async function runScenarioSimulation(
  dataset_id: string,
  target_variable: string,
  policy_variable: string,
  policy_delta_pct: number,
  time_horizon_years = 5
): Promise<ScenarioSimulationResult> {
  const res = await fetch(`${API_BASE}/scenario/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      dataset_id,
      target_variable,
      policy_variable,
      policy_delta_pct,
      time_horizon_years
    })
  });
  if (!res.ok) throw new Error("Failed to simulate scenario");
  return res.json();
}

export async function queryAI(
  dataset_id: string,
  query_type: string,
  mode: "demo" | "live" = "demo",
  user_prompt?: string,
  context_data?: any
) {
  const res = await fetch(`${API_BASE}/ai/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      dataset_id,
      query_type,
      mode,
      user_prompt,
      context_data
    })
  });
  if (!res.ok) throw new Error("Failed to query AI assistant");
  return res.json();
}

export async function fetchWorldBankLive(country = "BGD", indicator = "NY.GDP.PCAP.CD") {
  const res = await fetch(`${API_BASE}/connectors/worldbank?country=${country}&indicator=${indicator}`);
  if (!res.ok) throw new Error("Failed to connect to World Bank");
  return res.json();
}

export async function downloadExcelReport(payload: {
  dataset_id: string;
  model_type?: "pooled_ols" | "fixed_effects";
  regression?: RegressionResult | null;
  scenario?: ScenarioSimulationResult | null;
  correlation?: CorrelationResult | null;
}, filenamePrefix = "DELTASCOPE_Report") {
  const res = await fetch(`${API_BASE}/reports/excel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to export Excel report");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenamePrefix}_${payload.dataset_id}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
