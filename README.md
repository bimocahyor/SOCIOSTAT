# SOCIOSTAT

**Statistical Analysis Workbench for Social Sciences**

SOCIOSTAT is a browser-based statistical workbench designed to support students, researchers, and practitioners working with quantitative data, especially in the social sciences.

- **Live application:** https://bimocahyor.github.io/SOCIOSTAT/
- **Source repository:** https://github.com/bimocahyor/SOCIOSTAT

## What is currently published?

The GitHub Pages application is the static, modular browser application:

- `index.html` — application entry point
- `css/` — visual design, layout, dialogs, data editor, and responsive styles
- `js/` — application state, local storage, data editing/import, statistical procedures, charts, output, syntax, and AI assistant

The root application uses classic scripts loaded in an explicit order so that `index.html` can also be opened directly in a modern browser. A local development server or build step is not required for this static workflow.

## Main capabilities

- Data View and Variable View
- CSV and Excel import/export
- Data type conversion and data-quality checks
- Data transformation
- Descriptive and inferential statistical procedures
- A-priori sample-size planning and fixed-sample sensitivity/power estimation for common t tests, Pearson correlation, proportions, one-way ANOVA, and overall multiple-regression models
- Probability tools, including Normal and Student's t
- Graph builder and chart export
- Output history
- Research Report Builder with project-level drafts, selected analysis outputs, live preview, HTML export, and browser print-to-PDF
- Data Library & Research Examples with curated synthetic datasets, variable dictionaries, research questions, preview, and CSV download
- SOCIOSTAT syntax subset
- Rule-based AI assistant, with optional user-configured external AI providers
- English and Indonesian interface strings

The Data Library contains deterministic synthetic examples for teaching and feature testing. It does not contain real respondent records and must not be cited as empirical research data.

The Research Report Builder composes user-written report sections with selected completed analysis outputs. It does not automatically invent research narratives or interpretations; exported reports should be reviewed and completed by the researcher.

Feature availability and statistical coverage vary by procedure. SOCIOSTAT is under active development; outputs should be independently checked before being used as the sole basis for academic or professional decisions.

## Runtime and data privacy

The published static application performs its main work in the browser. Projects are stored in the current browser origin using IndexedDB; they are not automatically synchronized between devices.

Optional libraries (including statistical, spreadsheet, chart, and PDF libraries) are loaded from third-party CDNs. Some tools therefore require an internet connection or a successful library load. The core workspace should remain accessible when an optional library is unavailable.

The AI assistant uses rule-based responses by default. If a user configures an external AI provider, relevant prompts and messages are sent directly from the browser to that provider. Do not embed private API keys in this public repository.

## Repository layout

| Path | Purpose |
|---|---|
| `index.html`, `css/`, `js/` | Current GitHub Pages runtime |
| `docs/` | Project and engineering documentation |
| `backend/` | Experimental FastAPI/backend development scaffold; not used by the current root GitHub Pages runtime |
| `frontend/` | Separate frontend scaffold; not loaded by the root GitHub Pages entry point |
| `script.js`, `style.css`, `student_t_test.html` | Legacy or standalone files retained for reference; not loaded by root `index.html` |

Changing files in the experimental backend or frontend scaffold does not automatically change the website published from the root entry point.

## Run locally

1. Download or clone the repository.
2. Keep the relative folder structure intact.
3. Open the root `index.html` in a modern browser.

GitHub Pages publishes the same root static application.

## Development checks

A small dependency-free numerical fallback test can be run with Node.js:

```bash
node tests/statistics-core-fallback.test.cjs
```

Node.js is used only for this optional developer test; it is not required to run SOCIOSTAT in a browser.

## Important limitations

- SOCIOSTAT is not a complete replacement for SPSS, SmartPLS, R, Stata, or other validated statistical packages.
- Not every advanced procedure is implemented or independently validated.
- Local IndexedDB storage is browser- and device-specific.
- The experimental backend/frontend scaffolds are not part of the current GitHub Pages runtime.

## Status

**Public Beta / Active Development**

Bug reports and reproducible examples are welcome through GitHub Issues.
