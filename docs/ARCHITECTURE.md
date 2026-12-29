# SOCIOSTAT — Current Architecture

This document describes the code actually served by the current GitHub Pages deployment. It distinguishes the published runtime from separate development scaffolds in this repository.

## 1. Published runtime

GitHub Pages serves the repository root:

```text
index.html
├── css/
│   ├── tokens.css
│   ├── layout.css
│   ├── components.css
│   ├── data-editor.css
│   ├── dialogs.css
│   ├── responsive.css
│   └── research-report-builder.css
└── js/
    ├── core-utils.js
    ├── app-state.js
    ├── storage-project.js
    ├── statistics-core.js
    ├── statistical-procedures.js
    ├── statistics-distributions.js
    ├── dataset-model.js
    ├── data-type-converter.js
    ├── data-quality.js
    ├── analysis-eligibility.js
    ├── data-import-export.js
    ├── data-view.js
    ├── variable-view.js
    ├── student-t-ui.js
    ├── analysis-dialogs.js
    ├── probability-ui.js
    ├── output-history.js
    ├── research-report-builder.js
    ├── data-library.js
    ├── chart-engine-export.js
    ├── syntax-engine.js
    ├── ai-assistant.js
    ├── transform.js
    ├── graph-builder.js
    ├── i18n-settings.js
    ├── ui-helpers.js
    └── app-bootstrap.js
```

The root `index.html` loads classic JavaScript files with `defer` in an explicit dependency order. This preserves direct-file compatibility and avoids requiring a bundler just to run the published static client.

## 2. Runtime flow

```text
index.html
   │
   ├── CSS: design tokens → layout → components → feature styles
   │
   └── JavaScript: utilities → state/storage → statistics
                    → dataset/data tools → analysis UI
                    → charts/output/syntax/AI → Data Library
                    → bootstrap
                                      │
                                      ▼
                              Browser application
                                      │
                     ┌────────────────┴────────────────┐
                     ▼                                 ▼
              IndexedDB storage                 Optional CDN libraries
              (local browser origin)             jStat, PapaParse, XLSX,
                                                  ECharts, jsPDF
```

The current published application is primarily client-side. Project and dataset persistence uses IndexedDB in the current browser origin. It does not provide cross-device cloud synchronization by itself.

## 3. Statistical execution

The published JavaScript statistical path is:

```text
Analysis Dialog or Syntax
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
Structured result + warnings
        │
        ▼
Output Viewer / History / Chart tools
```

The current published calculations live in `js/statistics-core.js` and `js/statistical-procedures.js`. Optional jStat functions are used when the CDN library is available. Dependency-free numerical fallbacks are provided for the t, Chi-square, and F distribution functions.

## 4. Data lifecycle

- Data View and Variable View operate on the active dataset in application state.
- CSV/XLSX import creates dataset variables and case objects.
- Type conversion and data-quality helpers inspect stored values and metadata.
- Analysis procedures resolve values according to variable metadata, missing-value rules, and active filters.
- IndexedDB persists projects and datasets for the current browser origin.
- Research report drafts are stored inside the project record; drafts created without an open project use browser local storage.

Local browser storage is not a shared cloud database. Clearing browser data or changing device/origin can make locally stored projects unavailable unless they were exported.

## 5. Optional dependencies

The bootstrap module loads optional third-party libraries asynchronously:

- jStat — distribution functions and statistical helpers
- PapaParse — CSV parsing
- SheetJS/XLSX — spreadsheet import/export
- ECharts — chart rendering
- jsPDF and AutoTable — PDF export

The core interface should open even if an optional library fails. A feature requiring an unavailable dependency must report that limitation rather than return fabricated statistical values.

## 6. AI assistant

The browser AI assistant has a rule-based mode. Optional OpenAI/Anthropic calls are initiated directly from the browser when a user supplies a provider and API key. This is not a server-side protected-key architecture. Never commit API keys to this repository.

## 7. Separate development scaffolds

The repository also contains:

- `backend/` — Python/FastAPI source and backend statistical procedure tests.
- `frontend/` — a separate frontend scaffold.

These folders are not referenced by the root `index.html` and are not part of the current GitHub Pages runtime. Their code and tests must not be treated as proof that the published JavaScript application has equivalent behavior.

## 8. Legacy files

The root `script.js` and `style.css` are retained as legacy/reference files. The current root `index.html` does not load them. `student_t_test.html` is a separate standalone page.

For changes to the published website, modify the files referenced by the root `index.html`.

## 9. Engineering principles

1. Preserve the published entry point and relative paths.
2. Keep dataset storage and statistical execution behavior explicit.
3. Validate calculations against independent reference values.
4. Never substitute fixed numbers for unavailable statistical functions.
5. Distinguish current runtime code from experimental scaffolds.
6. Make narrow changes with regression tests and clear failure messages.
