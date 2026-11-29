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
                coefficient=round(float(model.params["const"]), 4),
                std_err=round(float(model.bse["const"]), 4),
                t_stat=round(float(model.tvalues["const"]), 4),
                p_value=float(model.pvalues["const"]),
                conf_lower=round(float(conf.loc["const", 0]), 4),
                conf_upper=round(float(conf.loc["const", 1]), 4)
            ))
        
        # Independent features
        for f in features:
            coef_list.append(RegressionCoefficient(
                variable=f,
                coefficient=round(float(model.params[f]), 4),
                std_err=round(float(model.bse[f]), 4),
                t_stat=round(float(model.tvalues[f]), 4),
                p_value=float(model.pvalues[f]),
                conf_lower=round(float(conf.loc[f, 0]), 4),
                conf_upper=round(float(conf.loc[f, 1]), 4)
            ))
            
        resid = model.resid
        res_summary = {
            "mean": round(float(np.mean(resid)), 4),
            "std": round(float(np.std(resid)), 4),
            "min": round(float(np.min(resid)), 4),
            "max": round(float(np.max(resid)), 4)
        }

        # Econometric Diagnostics
        dw_val = float(durbin_watson(resid)) if len(resid) > 2 else 2.0
        try:
            jb_stat, jb_pval, _, _ = jarque_bera(resid)
        except Exception:
            jb_stat, jb_pval = 0.0, 1.0

        vifs = {}
        if len(features) > 1:
            for i, f in enumerate(features):
                try:
                    v_val = float(variance_inflation_factor(sub_df[features].values, i))
                    vifs[f] = round(v_val, 3) if not np.isnan(v_val) else 1.0
                except Exception:
                    vifs[f] = 1.0
        else:
            vifs[features[0]] = 1.0

        diag = EconometricDiagnostics(
            durbin_watson=round(dw_val, 3),
            jarque_bera_stat=round(float(jb_stat), 2),
            jarque_bera_pvalue=float(jb_pval),
            vif=vifs,
            model_specification=spec_name
        )
        
        adj_r2 = round(float(model.rsquared_adj), 4) if hasattr(model, 'rsquared_adj') else round(float(model.rsquared), 4)

        return RegressionResult(
            target_variable=target,
            features=features,
            model_type=model_type,
            r_squared=round(float(model.rsquared), 4),
            adj_r_squared=adj_r2,
            f_stat=round(float(model.fvalue), 3) if not np.isnan(model.fvalue) else 0.0,
            f_pvalue=float(model.f_pvalue) if not np.isnan(model.f_pvalue) else 0.0,
            n_observations=int(model.nobs),
            coefficients=coef_list,
            residuals_summary=res_summary,
            diagnostics=diag
        )

stats_calculator = StatsCalculator()
