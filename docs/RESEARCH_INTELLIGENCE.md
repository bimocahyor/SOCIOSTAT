# SOCIOSTAT — Research & Analysis Intelligence

## Purpose

Research & Analysis Intelligence is a rule-based, explainable advisor for choosing a statistical procedure that SOCIOSTAT actually supports. It does not replace a research-methods decision by the researcher and does not claim that a technically available test is automatically appropriate for every substantive question.

The advisor separates four layers:

1. **Research objective** — describe a variable, examine a relationship, compare groups or measurements, model/predict an outcome, assess reliability, explore latent dimensions, cluster cases, or analyze time-to-event data.
2. **Study design** — independent groups, paired measurements, repeated measurements, one-sample comparison, or an observational/predictive model.
3. **Measurement level** — numeric/scale, ordinal, nominal/categorical, or binary.
4. **Data readiness** — registered variable definitions, missingness, numeric parseability, observed categories, and complete cases among selected variables.

A phrase such as "effect", "impact", or "influence" is only a clue for the initial objective. It does not establish that the design is causal or that regression is the correct method.

## Available procedure routes

| Research question / design | Main route | Possible alternative or note |
|---|---|---|
| Describe a numeric variable | Descriptive Statistics | Mean, median, spread, and distribution summary |
| Describe categorical or ordinal values | Frequencies | Counts and percentages; ordinal order remains meaningful |
| Relationship between two numeric scale variables | Pearson | Spearman or Kendall when a rank-based association is more suitable |
| Relationship between a nominal binary variable and a numeric scale variable | Point-Biserial Correlation | The user chooses which observed category is coded 1; the other is coded 0 internally without changing the dataset. The sign depends on that coding. |
| Relationship between an ordinal numeric variable and a numeric variable | Spearman | Kendall can be considered; inspect the shape and ties |
| Association between two categorical variables, including binary variables | Crosstabs + Chi-Square | Expected cell frequencies and independent observations must be checked |
| Numeric scale outcome across two nominal categories | Independent-Samples T-Test | Mann–Whitney for ordinal outcomes or when a rank-based comparison is more suitable |
| Numeric scale outcome across three or more nominal categories | One-Way ANOVA | Kruskal–Wallis for ordinal outcomes or when a rank-based comparison is more suitable |
| Numeric outcome across two independent groups | Independent-Samples T-Test | Mann–Whitney for ordinal or strongly skewed outcomes |
| Numeric outcome across three or more independent groups | One-Way ANOVA | Kruskal–Wallis for ordinal or strongly skewed outcomes |
| Ordinal outcome across independent groups | Mann–Whitney / Kruskal–Wallis | A mean-comparison test is not offered as the default |
| Two paired numeric measurements | Paired-Samples T-Test | Wilcoxon when paired differences are ordinal or strongly skewed |
| Two paired ordinal measurements | Wilcoxon Signed-Rank | The current advisor does not offer paired t-test as an alternative for ordinal measures |
| Three or more repeated measurements | Friedman | Repeated-measures ANOVA is not currently implemented |
| One numeric sample against a fixed reference value | One-Sample T-Test | The test addresses a sample mean |
| Numeric Y with numeric or numeric 0/1 X predictors | Linear Regression | Interpret as conditional association/prediction unless a causal design is justified |
| Numeric binary Y coded 0/1 with numeric predictors | Binary Logistic Regression | Categorical predictors require deliberate dummy coding; the advisor does not create dummies |
| Numeric Y compared across one categorical predictor | T-Test / ANOVA | Mann–Whitney / Kruskal–Wallis depending on outcome level and distribution; this is an unadjusted group comparison |
| Categorical Y and categorical X | Crosstabs + Chi-Square | This route is unadjusted; multinomial and ordinal regression are not implemented |
| Internal consistency of numeric-coded scale items | Reliability (Cronbach's Alpha) | Ordinal/Likert items are treated as numeric scores by the existing procedure |
| Explore latent dimensions from numeric-coded indicators | Exploratory Factor Analysis | Existing engine uses numeric correlations; ordinal/polychoric factor analysis is not implemented |
| Group cases using numeric features | K-Means | Standardize features when units/spreads differ; select k deliberately |
| Time-to-event data with event = 1 and censored = 0 | Kaplan–Meier | Cox regression and adjusted survival models are not currently implemented |

When a recommendation is made, the corresponding existing analysis dialog is opened with the selected variables and supported settings prefilled. The user can review and change the selections before running the procedure.

## Explicit limits and blockers

The current procedure engine does not implement multinomial or ordinal logistic regression, McNemar's test for paired categorical outcomes, repeated-measures ANOVA, Cox regression, ordinal reliability coefficients, polychoric factor analysis, or several other methods. When a research design needs one of these methods, the advisor must state that the method is unavailable rather than quietly substitute a different procedure.

Point-biserial correlation is implemented for one nominal binary variable and one numeric scale variable. The two observed binary categories may be stored as text or numbers; the analysis maps the selected category to 1 and the other to 0 internally. It is mathematically the Pearson correlation with a dichotomous variable and is closely related to a two-independent-group mean comparison, but the correlation coefficient makes the direction and strength of association explicit. The analysis requires two observed categories in the filtered usable data and a numeric scale outcome. Ordinal outcomes are routed to rank-based group comparisons instead.

The current binary logistic route is conservative:
- The outcome must be numeric and contain exactly two observed values coded **0 and 1**.
- A 1/2 or other two-value code is not silently treated as 0/1; the user is asked to recode or confirm a valid event scheme.
- Predictors must be numeric-coded. Categorical predictors should be deliberately dummy-coded and checked before analysis.
- Binary numeric predictors coded 0/1 are allowed.

Categorical predictors in the "effect" objective are handled as a one-factor comparison (t-test/ANOVA or rank-based alternative), not as an adjusted multivariable regression model. The advisor displays this limitation. If the research question requires adjustment for confounders, the current supported engine may not yet contain the required categorical-predictor model.

## Statistical guardrails

- **Correlation is not causation.** Pearson, Spearman, and Kendall quantify association; none establishes temporal order or eliminates confounding.
- **Regression does not automatically prove an effect.** Observational regression estimates conditional associations/predictions. A causal interpretation requires a defensible design, temporal ordering, confounder strategy, measurement quality, and substantive assumptions.
- **Measurement level matters.** A numeric code for categories is not automatically a scale measurement. Ordinal values remain ordinal unless the researcher justifies another treatment.
- **Pearson** targets linear association. A scatterplot and influential observations should be reviewed. Spearman targets monotonic rank association, not every possible relationship.
- **Paired t-test** assumptions concern the distribution of within-pair differences, not the two raw measurements separately.
- **Mann–Whitney and Kruskal–Wallis** compare rank/distribution patterns. They are not automatically tests of medians unless group distribution shapes are sufficiently similar.
- **ANOVA** gives an omnibus comparison; it does not identify which groups differ. Suitable post-hoc comparisons are a separate step.
- **Chi-Square** needs a contingency table with independent observations and acceptable expected frequencies. Paired categorical designs such as before/after binary outcomes need a different test.
- **Cronbach's Alpha** does not establish validity, unidimensionality, or test–retest reliability. Reverse-code negatively keyed items first.
- **Likert items in the current reliability/factor procedures** are treated as numeric scores. The advisor explicitly warns that ordinal reliability and polychoric factor methods are unavailable.
- **Factor analysis** needs theoretical interpretation and checks such as KMO, Bartlett, communalities, factor retention, and loading patterns. A simple minimum-sample warning is not a complete sample-size rule.
- **K-Means** is sensitive to scale and k; clusters need stability and substantive assessment.
- **Kaplan–Meier** requires correctly coded event and censoring information; it does not replace adjusted survival models.

## Readiness statuses

- **Ready** — the selected variables and basic compatibility checks support opening the procedure.
- **Review** — a plausible procedure is available, but assumptions, alternatives, or data warnings still need attention.
- **Blocked** — missing/invalid selections or an unsupported design prevent a safe recommendation.
- **Needs input** — information is insufficient, or no dataset is active so compatibility cannot be verified against observations.

A numeric confidence score is intentionally not shown. The rule engine has no validated calibration data that would justify such a score.

## Data handling

The advisor reads variable metadata and stored values to build an in-memory profile. It does not edit, recode, delete, impute, or automatically repair the dataset. Selected-variable complete-case counts are displayed separately from the total number of stored rows.

The profile scans stored rows rather than applying the active analysis filter. Active filter, case-weight, and split-file settings are surfaced as caveats because they can change which cases or weighting are used by the actual procedure.

Without an active dataset, manual measurement/design inputs can still explain the method path. Such a recommendation is not checked against observations, has **Needs input** readiness, and cannot launch an analysis until a dataset is loaded.
