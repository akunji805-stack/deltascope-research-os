from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

class DatasetMeta(BaseModel):
    id: str
    name: str
    description: str
    source: str
    license: str
    row_count: int
    column_count: int
    columns: List[str]
    is_curated: bool = False

class ColumnSummary(BaseModel):
    name: str
    dtype: str
    non_null_count: int
    null_count: int
    null_percentage: float
    unique_count: int
    mean: Optional[float] = None
    std: Optional[float] = None
    min: Optional[float] = None
    q25: Optional[float] = None
    median: Optional[float] = None
    q75: Optional[float] = None
    max: Optional[float] = None

class DataCleaningRequest(BaseModel):
    dataset_id: str
    action: str  # 'drop_na', 'impute_mean', 'impute_median', 'filter_range'
    columns: Optional[List[str]] = None
    params: Optional[Dict[str, Any]] = None

class RegressionRequest(BaseModel):
    dataset_id: str
    target_variable: str
    feature_variables: List[str]
    model_type: str = "pooled_ols"  # 'pooled_ols' or 'fixed_effects'

class RegressionCoefficient(BaseModel):
    variable: str
    coefficient: float
    std_err: float
    t_stat: float
    p_value: float
    conf_lower: float
    conf_upper: float

class EconometricDiagnostics(BaseModel):
    durbin_watson: float
    jarque_bera_stat: float
    jarque_bera_pvalue: float
    vif: Dict[str, float]
    model_specification: str = "Pooled OLS"

class RegressionResult(BaseModel):
    target_variable: str
    features: List[str]
    model_type: str = "pooled_ols"
    r_squared: float
    adj_r_squared: float
    f_stat: float
    f_pvalue: float
    n_observations: int
    coefficients: List[RegressionCoefficient]
    residuals_summary: Dict[str, float]
    diagnostics: Optional[EconometricDiagnostics] = None

class CorrelationRequest(BaseModel):
    dataset_id: str
    variables: Optional[List[str]] = None
    method: str = "pearson"  # 'pearson' or 'spearman'

class CorrelationResult(BaseModel):
    variables: List[str]
    matrix: List[List[float]]
    p_values: List[List[float]]

class DiscoveryEvidence(BaseModel):
    dataset: str
    variables: List[str]
    method: str
    calculated_value: float
    p_value: Optional[float] = None
    sample_size: int
    is_statistically_significant: bool
    analysis_ref: Optional[str] = None
    assumptions: Optional[str] = None
    missing_data_treatment: Optional[str] = None

class DiscoveryCard(BaseModel):
    id: str
    title: str
    category: str  # 'pattern_association', 'trend_acceleration', 'anomaly_outlier', 'data_gap'
    observation: str
    evidence: DiscoveryEvidence
    interpretation: str
    alternative_explanations: List[str]
    limitations: str
    suggested_research_questions: List[str]

class ScenarioSimulationRequest(BaseModel):
    dataset_id: str
    target_variable: str
    policy_variable: str
    policy_delta_pct: float  # e.g., +10.0 for 10% increase
    time_horizon_years: int = 5
    baseline_year: int = 2023
    lag_years: int = 2

class SimulationSeries(BaseModel):
    years: List[int]
    baseline_values: List[float]
    scenario_values: List[float]
    uncertainty_lower: List[float]
    uncertainty_upper: List[float]

class ScenarioSimulationResult(BaseModel):
    target_variable: str
    policy_variable: str
    policy_delta_pct: float
    time_horizon: str
    model_type: str
    elasticity_coefficient: float
    series: SimulationSeries
    underlying_assumptions: List[str]
    scientific_disclaimer: str

class AIResearchQuery(BaseModel):
    dataset_id: str
    query_type: str  # 'explain_dataset', 'suggest_questions', 'methodology_advice', 'interpret_results', 'general_query'
    user_prompt: Optional[str] = None
    context_data: Optional[Dict[str, Any]] = None
    mode: str = "demo"  # 'demo' or 'live'


class ExcelReportRequest(BaseModel):
    dataset_id: str
    model_type: Optional[str] = "pooled_ols"
    regression: Optional[Dict[str, Any]] = None
    scenario: Optional[Dict[str, Any]] = None
    correlation: Optional[Dict[str, Any]] = None
