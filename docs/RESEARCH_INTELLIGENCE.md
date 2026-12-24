# SOCIOSTAT — Research & Analysis Intelligence

## Purpose

Research & Analysis Intelligence is a rule-based, explainable advisor for choosing an available statistical procedure. It is not an automatic proof of methodological correctness and does not replace a research-methods decision by the researcher.

The advisor separates four layers:

1. Research objective — describe, examine a relationship, compare groups, model/predict an outcome, assess reliability, explore factors, cluster cases, or analyze time-to-event data.
2. Study design — independent groups, paired measurements, repeated measures, one-sample comparison, or observational/predictive model.
3. Measurement — numeric/scale, ordinal, nominal/categorical, or binary.
4. Data readiness — variable definitions, missingness, numeric parseability, number of distinct values, and complete cases among selected variables.

A phrase such as "effect", "impact", or "influence" is only a clue. It does not establish a causal design.

## Available procedure routes

| Research purpose | Supported route |
|---|---|
| Numeric description | Descriptive Statistics |
| Categorical/ordinal description | Frequencies |
| Numeric–numeric relationship | Pearson, Spearman, or Kendall correlation |
| Categorical–categorical relationship | Crosstabs + Chi-Square |
| Numeric outcome, two independent groups | Independent-Samples T-Test; Mann–Whitney as an alternative |
| Numeric outcome, 3+ independent groups | One-Way ANOVA; Kruskal–Wallis as an alternative |
| Two paired numeric/ordinal measurements | Paired-Samples T-Test; Wilcoxon as an alternative |
| 3+ repeated measurements | Friedman |
| One numeric sample vs a reference | One-Sample T-Test |
| Numeric Y with numeric X predictors | Linear Regression |
| Numeric binary Y with numeric predictors | Binary Logistic Regression |
| Scale consistency | Reliability (Cronbach's Alpha) |
| Latent dimensions | Exploratory Factor Analysis |
| Numeric case grouping | K-Means |
| Time-to-event with 0/1 event indicator | Kaplan–Meier |

The recommendation opens the existing analysis dialog with variable selections prefilled. The user can review and change the selections before running the procedure.

## Explicit limits

The current procedure engine does not implement multinomial or ordinal logistic regression, McNemar's test, repeated-measures ANOVA, Cox regression, or several other methods. The advisor must explain when these would be relevant and state that the corresponding model is not available; it must not quietly substitute an unrelated method.

The current logistic dialog is safest with a binary numeric outcome (commonly 0/1) and numeric predictors. Categorical predictors should be deliberately dummy-coded; the advisor does not generate dummy variables automatically.

## Statistical guardrails

- Correlation does not establish causation.
- Regression estimates conditional associations/predictions; an observational regression does not by itself identify a causal effect.
- Numeric nominal data with exactly two parseable categories may be recognized as binary, but the coding must still be checked by the researcher.
- Ordinal variables default to rank-based procedures unless the researcher explicitly justifies another treatment.
- The t-test assumptions concern the distribution of within-pair differences for paired designs, not the two raw measurements separately.
- Mann–Whitney and Kruskal–Wallis test rank/distribution differences; they are not automatically tests of medians unless distribution shapes are sufficiently similar.
- ANOVA's omnibus result does not identify which groups differ; post-hoc analysis is a separate step.
- Cronbach's Alpha does not establish validity or unidimensionality.
- Factor analysis requires theoretical interpretation and checks such as KMO, Bartlett, communalities, retention, and loading patterns. A crude minimum-sample warning is not a complete sample-size rule.
- K-Means is sensitive to scale and k; clusters need substantive and stability assessment.
- Kaplan–Meier requires correctly coded censoring and event information; it does not replace adjusted survival models.

## Readiness statuses

- **Ready** — the requested variables and basic compatibility checks support opening the procedure.
- **Review** — a plausible procedure is available, but important assumptions, alternatives, or data warnings need review.
- **Blocked** — missing/invalid selections or unsupported design prevent a safe recommendation.
- **Needs input** — the current information is insufficient to make a defensible recommendation.

A numeric confidence score is intentionally not shown. The rule engine does not have validated calibration data that would justify such a score.

## Data handling

The advisor reads variable metadata and values to build an in-memory profile. It does not edit, recode, delete, or impute the dataset. If an active filter, case weights, or split-file settings are present, those are surfaced as caveats because the advisor's profile is based on stored rows and can differ from the cases used by an actual analysis.

If no dataset is active, manual measurement/design inputs can still explain the method path. Such a recommendation is not checked against observations and the procedure cannot be launched until data are loaded.
