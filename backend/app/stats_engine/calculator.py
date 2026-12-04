import numpy as np
import pandas as pd
from scipy import stats
import statsmodels.api as sm
from statsmodels.stats.stattools import durbin_watson, jarque_bera
from statsmodels.stats.outliers_influence import variance_inflation_factor
from typing import List, Dict, Any, Optional
from app.schemas.models import RegressionResult, RegressionCoefficient, CorrelationResult, EconometricDiagnostics

class StatsCalculator:
    @staticmethod
    def _safe_float(val: Any, default: float = 0.0, decimals: Optional[int] = None) -> float:
        """Convert numeric output to a finite Python float with optional rounding."""
        try:
            f = float(val)
        except Exception:
            f = default
        if not np.isfinite(f):
            f = default
        return round(f, decimals) if decimals is not None else f

    @staticmethod
    def calculate_correlation(df: pd.DataFrame, variables: Optional[List[str]] = None, method: str = "pearson") -> CorrelationResult:
        if not variables:
            # Select all numeric variables
            numeric_df = df.select_dtypes(include=[np.number])
            variables = list(numeric_df.columns)
        else:
            numeric_df = df[variables].select_dtypes(include=[np.number])
            variables = list(numeric_df.columns)
            
        clean_df = numeric_df.dropna()
        n_vars = len(variables)
        
        matrix = np.zeros((n_vars, n_vars))
        p_values = np.zeros((n_vars, n_vars))
        
        for i in range(n_vars):
            for j in range(n_vars):
                if i == j:
                    matrix[i][j] = 1.0
                    p_values[i][j] = 0.0
                else:
                    x = clean_df[variables[i]]
                    y = clean_df[variables[j]]
                    if method == "spearman":
                        res = stats.spearmanr(x, y)
                    else:
                        res = stats.pearsonr(x, y)
                        
                    coeff = float(res.statistic) if hasattr(res, "statistic") else float(res[0])
                    pval = float(res.pvalue) if hasattr(res, "pvalue") else float(res[1])
                    
                    coeff = 0.0 if np.isnan(coeff) else coeff
                    pval = 1.0 if np.isnan(pval) else pval
                    
                    matrix[i][j] = round(coeff, 4)
                    p_values[i][j] = round(pval, 6)
                    
        return CorrelationResult(
            variables=variables,
            matrix=matrix.tolist(),
            p_values=p_values.tolist()
        )

    @staticmethod
    def calculate_regression(df: pd.DataFrame, target: str, features: List[str], model_type: str = "pooled_ols") -> RegressionResult:
        all_cols = [target] + features
        if "country_code" in df.columns:
            all_cols.append("country_code")
        sub_df = df[list(set(all_cols))].dropna()
        if len(sub_df) < len(features) + 2:
            raise ValueError(f"Insufficient observations ({len(sub_df)}) for {len(features)} features.")
            
        if sub_df[target].nunique() <= 1:
            raise ValueError(f"Target variable '{target}' has zero variance (constant values). Cannot estimate OLS.")
            
        for f in features:
            if sub_df[f].nunique() <= 1:
                raise ValueError(f"Feature '{f}' has zero variance (constant values). Cannot estimate OLS.")
            
        coef_list: List[RegressionCoefficient] = []

        if model_type == "fixed_effects" and "country_code" in sub_df.columns:
            # Within-Estimator (Country Fixed Effects)
            demean_cols = [target] + features
            demeaned = sub_df.groupby("country_code")[demean_cols].transform(lambda col: col - col.mean())
            y = demeaned[target]
            X = demeaned[features]
            model = sm.OLS(y, X).fit(cov_type="HC1")
            conf = model.conf_int(alpha=0.05)
            spec_name = "Country Fixed Effects (Within-Estimator, HC1)"
            
            # Within estimator absorbs time-invariant intercept
            coef_list.append(RegressionCoefficient(
                variable="Country Fixed Effects (Within Absorbed)",
                coefficient=0.0,
                std_err=0.0,
                t_stat=0.0,
                p_value=0.0,
                conf_lower=0.0,
                conf_upper=0.0
            ))
        else:
            # Pooled OLS with HC1 Robust Standard Errors
            model_type = "pooled_ols"
            y = sub_df[target]
            X = sub_df[features]
            X_const = sm.add_constant(X, has_constant='add')
            model = sm.OLS(y, X_const).fit(cov_type="HC1")
            conf = model.conf_int(alpha=0.05)
            spec_name = "Pooled OLS (HC1 Robust SE)"

            # Intercept
            coef_list.append(RegressionCoefficient(
                variable="Intercept (const)",
                coefficient=StatsCalculator._safe_float(model.params["const"], 0.0, 4),
                std_err=StatsCalculator._safe_float(model.bse["const"], 0.0, 4),
                t_stat=StatsCalculator._safe_float(model.tvalues["const"], 0.0, 4),
                p_value=StatsCalculator._safe_float(model.pvalues["const"], 1.0),
                conf_lower=StatsCalculator._safe_float(conf.loc["const", 0], 0.0, 4),
                conf_upper=StatsCalculator._safe_float(conf.loc["const", 1], 0.0, 4)
            ))
        
        # Independent features
        for f in features:
            coef_list.append(RegressionCoefficient(
                variable=f,
                coefficient=StatsCalculator._safe_float(model.params[f], 0.0, 4),
                std_err=StatsCalculator._safe_float(model.bse[f], 0.0, 4),
                t_stat=StatsCalculator._safe_float(model.tvalues[f], 0.0, 4),
                p_value=StatsCalculator._safe_float(model.pvalues[f], 1.0),
                conf_lower=StatsCalculator._safe_float(conf.loc[f, 0], 0.0, 4),
                conf_upper=StatsCalculator._safe_float(conf.loc[f, 1], 0.0, 4)
            ))
            
        resid = model.resid
        res_summary = {
            "mean": StatsCalculator._safe_float(np.mean(resid), 0.0, 4),
            "std": StatsCalculator._safe_float(np.std(resid), 0.0, 4),
            "min": StatsCalculator._safe_float(np.min(resid), 0.0, 4),
            "max": StatsCalculator._safe_float(np.max(resid), 0.0, 4)
        }

        # Econometric Diagnostics (bounded & finite even on zero-residual exact fits)
        if len(resid) > 2 and not np.allclose(resid, 0.0):
            dw_raw = float(durbin_watson(resid))
            dw_val = StatsCalculator._safe_float(dw_raw, 2.0, 3)
            dw_val = max(0.0, min(4.0, dw_val))
        else:
            dw_val = 2.0

        try:
            jb_stat_raw, jb_pval_raw, _, _ = jarque_bera(resid)
            jb_stat = StatsCalculator._safe_float(jb_stat_raw, 0.0, 2)
            jb_pval = StatsCalculator._safe_float(jb_pval_raw, 1.0)
        except Exception:
            jb_stat, jb_pval = 0.0, 1.0

        vifs = {}
        if len(features) > 1:
            for i, f in enumerate(features):
                try:
                    v_val = float(variance_inflation_factor(sub_df[features].values, i))
                    if np.isnan(v_val):
                        vifs[f] = 1.0
                    elif np.isinf(v_val):
                        vifs[f] = 999999.0
                    else:
                        vifs[f] = max(1.0, round(v_val, 3))
                except Exception:
                    vifs[f] = 1.0
        else:
            vifs[features[0]] = 1.0

        diag = EconometricDiagnostics(
            durbin_watson=dw_val,
            jarque_bera_stat=jb_stat,
            jarque_bera_pvalue=jb_pval,
            vif=vifs,
            model_specification=spec_name
        )
        
        r2 = StatsCalculator._safe_float(model.rsquared, 0.0, 4)
        adj_r2_raw = model.rsquared_adj if hasattr(model, 'rsquared_adj') else model.rsquared
        adj_r2 = StatsCalculator._safe_float(adj_r2_raw, r2, 4)

        return RegressionResult(
            target_variable=target,
            features=features,
            model_type=model_type,
            r_squared=r2,
            adj_r_squared=adj_r2,
            f_stat=StatsCalculator._safe_float(model.fvalue, 0.0, 3),
            f_pvalue=StatsCalculator._safe_float(model.f_pvalue, 0.0),
            n_observations=int(model.nobs),
            coefficients=coef_list,
            residuals_summary=res_summary,
            diagnostics=diag
        )

stats_calculator = StatsCalculator()
