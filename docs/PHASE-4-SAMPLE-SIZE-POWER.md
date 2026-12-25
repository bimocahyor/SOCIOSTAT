# Phase 4 — Sample Size & Statistical Power

This browser-first module supports a-priori sample-size planning and post-hoc power estimation. It does not require a dataset and does not mutate project data.

## Supported designs

- One-sample mean: one-sample Student's t test, Cohen's d.
- Paired mean: paired Student's t test, Cohen's dz.
- Two independent means: equal allocation and pooled-variance t test, Cohen's d.
- Pearson correlation: Fisher z approximation.
- One proportion: one-sample z approximation.
- Two independent proportions: equal allocation and two-sample z approximation.
- One-way ANOVA: balanced independent groups, Cohen's f.
- Multiple linear regression: overall model F test against R-squared = 0, Cohen's f-squared.

## Calculation modes

A priori planning finds the smallest integer sample size whose estimated power meets the selected target. Mean tests use a noncentral-t CDF evaluated by numerical integration. ANOVA and the overall multiple-regression model use a noncentral-F Poisson mixture. Correlation and proportion tests use Fisher-z or normal approximations. The selected integer sample size is rechecked against the power function.

Fixed-sample mode estimates power from the supplied analysed sample size and effect assumption. Treat this as sensitivity analysis using an effect size justified independently of the current sample. Power calculated from the observed effect after a test is generally not an informative substitute for effect sizes, confidence intervals, or an a-priori sample-size plan.

Expected attrition inflates only the recruitment target using the ceiling of analysed n divided by one minus the attrition rate. It does not alter the analytical n required by the selected test.

## Assumptions and limits

- Two-group mean and proportion procedures assume equal allocation.
- One-way ANOVA assumes a fixed-effects one-factor model with balanced independent groups.
- Multiple regression calculates power for the overall model, not an individual coefficient or an incremental R-squared test.
- One-sided alternatives require the expected effect to match the prespecified direction before examining data.
- Proportion procedures use normal approximations without continuity correction.
- Pearson correlation uses the Fisher transformation; it is not a Spearman or Kendall power calculation.
- No finite-population correction, clustering/design-effect adjustment, unequal allocation, multiple-testing correction, covariate adjustment, or complex-survey design is applied.
- Effect-size assumptions should come from relevant prior research, a substantive minimum effect, or a pilot study. The calculator does not automatically assign conventional effect labels.
- Power is conditional on the input assumptions; it is not the probability that a research hypothesis is true, nor a guarantee of significance.

## Validation

The dedicated test checks quantiles, the central-t distribution, representative sample-size ranges, achieved power, one- and two-sided alternatives, direction validation, attrition inflation, regression model power, and invalid-input boundaries.
