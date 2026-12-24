# SOCIOSTAT — Statistical Engine (Published Runtime)

## Scope

This document describes the statistical engine loaded by the current root GitHub Pages application. The published runtime uses JavaScript modules in `js/`; the separate Python engine under `backend/` is an experimental backend scaffold and is not called by the current root `index.html`.

## Published JavaScript execution path

```text
Analysis dialog or Syntax
        │
        ▼
ProcedureRegistry / StatProcs
        │
        ▼
Stats.resolveDataset()
        │
        ▼
Statistical procedure
        │
        ▼
Structured result, warnings, and assumptions
        │
        ▼
Output Viewer
```

Primary files:

- `js/statistics-core.js` — numerical utilities, distribution functions, data resolution, and shared calculations.
- `js/statistical-procedures.js` — statistical procedure implementations and registry.
- `js/analysis-dialogs.js` — analysis forms and variable selection.
- `js/output-history.js` — result rendering and history.

## Optional numerical dependency

The bootstrap module attempts to load jStat from a CDN. When it is available, distribution functions use jStat. When it is unavailable, the JavaScript engine uses dependency-free numerical fallbacks for Student's t, Chi-square, and F distributions.

A fixed constant or hard-coded p-value is never an acceptable fallback for a statistical distribution.

Run the fallback test with:

```bash
node tests/statistics-core-fallback.test.cjs
```

This test deliberately runs with jStat absent, so it exercises the no-CDN fallback path.

## Procedure validation

Every procedure should validate its minimum inputs before calculation:

- variable existence and type compatibility
- sufficient valid observations
- group counts for group comparisons
- non-constant inputs where required
- finite intermediate and final values
- correct missing-data handling

A procedure must return a structured error when requirements are not met. It must not display NaN or Infinity as valid findings.

## Statistical verification status

The presence of a function in source code does not by itself establish that the procedure is fully validated.

For academic or publication use, compare each procedure against trusted reference software or libraries using:
- fixed reference datasets
- known-value test cases
- missing-data and boundary cases
- numerical tolerances declared per statistic
- independent checks of assumptions and interpretation

The separate backend Python test suite validates code under `backend/`; it does not automatically validate the published JavaScript implementation.
