# SOCIOSTAT — Data Quality & Diagnostics

The Data Quality workspace is a **read-only screening tool**. It profiles the active dataset in the browser and never edits, deletes, coerces, or recodes source values.

## What the scan reports

- Dataset structure: malformed case rows, blank or duplicate variable names, unregistered case keys, and inconsistent case keys.
- Observation counts: stored rows, usable observations, and blank/all-missing rows excluded from usable observations.
- Missing values: system missing values and user-defined missing codes are shown separately. User-defined point and numeric range codes use the dataset's existing \`DataQuality.isMissingValue\` rules.
- Numeric columns: safely parseable numeric values, invalid non-missing values, text-formatted numbers, descriptive statistics, distribution histogram, skewness, excess kurtosis, and potential outliers.
- Categorical columns: distinct values and the ten most frequent observed values.
- Exact duplicate rows: exact comparison across the registered variables. The total count is exact; only a limited number of examples are retained to keep the report compact.
- Active analysis settings: active filters are not applied to the quality scan; weight and split-variable references are checked against the variable list.

## Statistical definitions and caveats

1. Missing percentage uses usable observations as its denominator, not blank placeholder rows.
2. Numeric strings are parsed only for the profile using the existing semantic number parser. Source data is not converted.
3. Potential outliers use Tukey's 1.5 × IQR fences (Q1 − 1.5 × IQR and Q3 + 1.5 × IQR). An outlier flag is not evidence of an error and is never grounds for automatic deletion.
4. Skewness, excess kurtosis, and histograms are descriptive. They do not establish normality. Normality and other model assumptions must be assessed in the context of the selected analysis, often using model residuals rather than the raw variable alone.
5. A "constant variable" means only one distinct observed value under the variable's storage type. Its usefulness depends on the research design.
6. Exact duplicate rows may be legitimate repeated observations. The report asks the user to review them rather than removing them.
7. "Completeness" is the percentage of non-missing cells among usable observations × registered variables. It is a descriptive coverage indicator, not an overall quality score.

## Exports and privacy

The JSON report exports summary statistics, structural findings, and variable profiles; it does not export raw case rows. The CSV export contains one row per variable. Both files are generated locally by the browser.

## Performance

The scanner yields back to the browser between row and variable chunks. This helps keep the interface responsive on larger datasets, although very large datasets still depend on available browser memory and device performance.


## Model-level regression diagnostics

The workspace also provides a separate, read-only OLS diagnostic panel. Users select one numeric dependent variable and one or more numeric predictors. The tool uses complete cases across the selected variables and does not apply the active analysis filter.

- Model summary: R², adjusted R², residual standard error, and coefficient estimates.
- Multicollinearity: VIF and tolerance for each predictor. A single-predictor model has VIF = 1 by definition.
- Heteroskedasticity screening: Breusch–Pagan LM statistic with an asymptotic chi-square reference and degrees of freedom equal to the number of predictors.
- Residual diagnostics: residual-versus-fitted plot, residual histogram, skewness, and excess kurtosis.

The regression diagnostic is exploratory and separate from the main regression procedure. VIF cutoffs (5 and 10) are screening heuristics. A Breusch–Pagan p-value below 0.05 indicates evidence against constant residual variance under the test's assumptions; it does not identify the cause. A non-significant result does not prove homoscedasticity. Residual plots and research context remain necessary. Residual skewness, kurtosis, and the histogram are descriptive and do not establish normality.
