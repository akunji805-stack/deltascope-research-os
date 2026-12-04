# DELTASCOPE — Scientific Integrity & AI Boundary Rules

## The Core Principle

DELTASCOPE's credibility rests on a single invariant: **every number a user sees came from a deterministic computation, never from an AI language model's generation.** This is not a stylistic choice — it is the product's foundational technical guarantee. Any change to any part of the system must preserve this invariant without exception.

---

## The Computation-AI Boundary

The system enforces a strict one-way information flow:

```
SciPy / Statsmodels  ──>  Pydantic Schema  ──>  AI Context Payload  ──>  AI Narration
      (source of truth)        (typed contract)      (read-only input)       (text only)
```

**What the AI may do:**
- Narrate, interpret, and contextualize computed values that were passed to it.
- Flag limitations, confounders, and threats to causal inference.
- Recommend statistical methods and suggest research questions.
- Refuse to answer questions that fall outside the observed dataset.

**What the AI must never do:**
- Generate, estimate, approximate, or imply a coefficient, R², p-value, F-statistic, confidence interval, elasticity, CAGR, or any other numerical statistical result.
- Speculate about variables not present in the active dataset's column schema.
- Present an interpretation as a finding when no supporting computed evidence was passed in `stats_context`.
- Silently fall back to plausible-sounding numbers when `stats_context` is empty or incomplete.

---

## The Three Response Tags

All AI responses — Demo AI and Live AI — must classify every substantive claim into one of three categories and label it accordingly:

| Tag | Meaning | Usage |
|---|---|---|
| `[SUPPORTED BY DATA]` | Directly references a computed value from the active dataset. | Coefficient values, R², sample size N, p-values, variable names. |
| `[INTERPRETATION]` | Reasoned inference from supported evidence. | "This positive association suggests…", "The model accounts for X% of variance." |
| `[NOT AVAILABLE IN DATA]` | Explicitly names what cannot be answered from the current schema. | Missing variables, out-of-scope causal claims, absent instruments. |

The UI renders these tags as visible pills or badges. They must never be stripped before display.

---

## Anti-Hallucination Audit (Negative Check)

The `negative_check` query type (`query_type: "negative_check"`) is a live demonstration that the system refuses to fabricate parameters for variables not in the dataset.

**Trigger conditions:** Any query mentioning indicators absent from the active dataset schema (e.g., `military_expenditure`, `inflation_rate`, `carbon_emissions`, `tariff_rate`, `interest_rate` when those columns are not present).

**Required response structure:**
1. Identify the queried variables by name.
2. Confirm with an exact row count (zero) from the schema check.
3. State the refusal explicitly: DELTASCOPE will not generate synthetic coefficients.
4. Provide a `[NOT AVAILABLE IN DATA]` block naming each missing variable and its standard data source (e.g., World Bank WDI indicator code).
5. Recommend a concrete data join action to enable the analysis.

This audit must produce the same result regardless of whether the system is in Demo AI or Live AI mode.

---

## Live LLM System Prompt Requirements

When routing to a live LLM provider (Groq, OpenAI), the system prompt sent to the model must include all of the following, verbatim or equivalent:

1. Role definition as a senior academic statistician and econometric research assistant.
2. Explicit prohibition on fabricating numbers, p-values, or coefficients.
3. Instruction to base all empirical statements strictly on the provided `stats_context` JSON.
4. Instruction to clearly distinguish correlation from causation.
5. Requirement to surface assumptions, potential confounders, and limitations.

Temperature must be set to **0.2 or lower**. Higher temperatures increase the risk of hallucinated statistics.

If the live provider returns an error or non-200 status, the system falls back to Demo AI mode and sets `"mode": "Demo AI (Live Fallback)"` with a `"fallback_reason"` field. This fallback state must be visible in the UI response header — never silently present fallback output as live output.

---

## Discovery Card Integrity

Every `DiscoveryCard` object must satisfy these conditions before it is returned to the UI:

- `evidence.calculated_value` must be a value computed by `StatsCalculator`, not hardcoded.
- `evidence.sample_size` must reflect the actual row count after `dropna()`.
- `evidence.is_statistically_significant` must be derived from `evidence.p_value < 0.05`, not asserted manually.
- `observation` and `interpretation` fields must reference the computed variables and values from the evidence block — not generic template text disconnected from the actual result.
- `limitations` must include an explicit statement that the finding is associational, not causal.

Exception: The trend acceleration card (`disc_trend_02`) uses a hardcoded CAGR computed from the curated World Bank dataset. If the underlying dataset changes, this card's values must be recomputed and updated. It is not a live calculation — this must be documented in the code with a `# STATIC: recompute if dataset changes` comment.

---

## Scenario Simulation Integrity

- The `elasticity_coefficient` in `ScenarioSimulationResult` must come from an OLS regression run against the active dataset, or from a user-supplied assumption clearly labeled as such (`model_type: "assumption_based"`).
- The `scientific_disclaimer` field is mandatory. The UI must render it. It may not be an empty string.
- `underlying_assumptions` must list at minimum: the lag structure, the uncertainty interval formula, and a statement that the projection is not a deterministic forecast.
- Scenario projections must not be presented as predictions. The UI must label the scenario trace as a simulation, not a forecast.

---

## Export Dossier Requirements

The `.md` export dossier must include:
- Dataset ID, name, source, and license.
- Full regression specification: model type, target variable, feature variables, N observations.
- All coefficients with standard errors, t-statistics, p-values, and 95% CIs.
- All econometric diagnostics: Durbin-Watson, Jarque-Bera stat and p-value, VIF per feature.
- Any discovery cards generated, with their full evidence blocks.
- Any scenario simulation included, with its `underlying_assumptions` and `scientific_disclaimer`.
- A reproducibility section noting the Python package versions used.

The export must never summarize or paraphrase statistical results — it must include the exact numerical values as returned by the backend.
