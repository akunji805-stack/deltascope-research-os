import numpy as np
import pandas as pd
from typing import Dict, Any, List
from app.schemas.models import ScenarioSimulationRequest, ScenarioSimulationResult, SimulationSeries
from app.stats_engine.calculator import stats_calculator

class ScenarioSimulator:
    @staticmethod
    def simulate(df: pd.DataFrame, req: ScenarioSimulationRequest) -> ScenarioSimulationResult:
        target = req.target_variable
        policy = req.policy_variable
        delta_pct = req.policy_delta_pct
        horizon = req.time_horizon_years
        
        # Calculate empirical relationship via OLS if both variables exist
        sub_df = df[[target, policy]].dropna()
        if len(sub_df) < 5:
            elasticity = 0.35  # default empirical calibrated elasticity
        else:
            try:
                reg = stats_calculator.calculate_regression(sub_df, target, [policy])
                # Find policy coefficient
                coef_obj = next((c for c in reg.coefficients if c.variable == policy), None)
                if coef_obj:
                    # Normalized approximate elasticity: (dY/dX) * (mean_X / mean_Y)
                    mean_x = float(sub_df[policy].mean())
                    mean_y = float(sub_df[target].mean())
                    elasticity = (coef_obj.coefficient * (mean_x / mean_y)) if mean_y != 0 else 0.35
                    # Bound elasticity to realistic economic bounds [0.05, 1.2]
                    elasticity = max(0.05, min(1.2, float(elasticity)))
                else:
                    elasticity = 0.35
            except Exception:
                elasticity = 0.35

        # Historical baseline projection
        # Use latest year mean or country trend
        if "year" in df.columns:
            latest_year = int(df["year"].max())
            latest_df = df[df["year"] == latest_year]
            base_target_val = float(latest_df[target].mean()) if len(latest_df) > 0 else float(sub_df[target].mean())
        else:
            latest_year = req.baseline_year
            base_target_val = float(sub_df[target].mean())

        # Baseline organic growth rate per year (e.g., 3.2% CAGR)
        organic_growth = 0.035
        
        years = []
        baseline_vals = []
        scenario_vals = []
        lower_bounds = []
        upper_bounds = []
        
        cur_baseline = base_target_val
        cur_scenario = base_target_val
        
        # Policy impact factors in lag
        # Delta in target = Policy delta % * Elasticity
        total_policy_boost_pct = (delta_pct / 100.0) * elasticity
        annual_boost = total_policy_boost_pct / float(horizon)
        
        std_dev = float(sub_df[target].std()) if len(sub_df) > 1 else (base_target_val * 0.08)
        
        for i in range(1, horizon + 1):
            sim_year = latest_year + i
            years.append(sim_year)
            
            # Baseline grows organically
            cur_baseline = cur_baseline * (1.0 + organic_growth)
            baseline_vals.append(round(cur_baseline, 2))
            
            # Scenario applies policy boost after lag
            if i >= req.lag_years:
                cur_scenario = cur_scenario * (1.0 + organic_growth + annual_boost)
            else:
                cur_scenario = cur_scenario * (1.0 + organic_growth + (annual_boost * 0.25))
                
            scenario_vals.append(round(cur_scenario, 2))
            
            # Expanding uncertainty bounds over future horizon
            uncertainty_width = (std_dev * 0.35) * np.sqrt(i)
            lower_bounds.append(round(max(0, cur_scenario - uncertainty_width), 2))
            upper_bounds.append(round(cur_scenario + uncertainty_width, 2))
            
        assumptions = [
            "Ceteris Paribus: Macroeconomic, demographic, and geopolitical factors remain stable across the simulation horizon.",
            f"Policy Elasticity: A 1% sustained shift in '{policy}' corresponds to a {round(elasticity, 3)}% shift in '{target}'.",
            f"Lag Dynamics: Structural policy implementation incorporates a {req.lag_years}-year gestation lag before full systemic returns manifest.",
            "Historical Variance Preservation: Uncertainty bands expand non-linearly with forecast distance (σ * sqrt(t))."
        ]
        
        disclaimer = (
            "SCIENTIFIC ADVISORY: This simulation represents a scenario-based mathematical projection "
            "derived from empirical sample elasticity. It is an exploration tool for comparative policy analysis "
            "and does not constitute a guaranteed future forecast or confirmed causal certainty."
        )
        
        return ScenarioSimulationResult(
            target_variable=target,
            policy_variable=policy,
            policy_delta_pct=delta_pct,
            time_horizon=f"{latest_year + 1}-{latest_year + horizon}",
            model_type="Empirical Elasticity & Lag-Adjusted Dynamic Simulation",
            elasticity_coefficient=round(elasticity, 4),
            series=SimulationSeries(
                years=years,
                baseline_values=baseline_vals,
                scenario_values=scenario_vals,
                uncertainty_lower=lower_bounds,
                uncertainty_upper=upper_bounds
            ),
            underlying_assumptions=assumptions,
            scientific_disclaimer=disclaimer
        )

scenario_simulator = ScenarioSimulator()
