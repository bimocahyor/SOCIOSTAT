# SOCIOSTAT — Quality Audit (2026-12-24)

## Scope reviewed

The audit inspected the root GitHub Pages entry point, its ordered CSS/JavaScript dependencies, the current published JavaScript statistical engine, data handling modules, charts/output, AI assistant, repository tree, and the documentation.

This is a source-code audit. It is not a full interactive browser/device QA run.

## Verified findings addressed in this quality pass

### 1. Distribution fallbacks could return invalid or fabricated-looking results

Before this patch, if the optional jStat library was unavailable:
- Student's t CDF referenced an undeclared `jStat` identifier in its fallback path and referenced a beta helper that did not exist in the module.
- Student's t inverse returned a fixed value of 1.96 regardless of degrees of freedom or probability.
- Chi-square CDF returned 0 for every input.
- F CDF returned 0 for every input.

The patch replaces those fallback paths with numerical implementations based on regularized incomplete beta and gamma functions, and uses bisection for the t quantile. The jStat path remains the preferred path when jStat is loaded.

### 2. Optional CDN libraries could delay normal startup

The root application loads optional CDN libraries asynchronously. The splash timeout previously showed a manual "Open SOCIOSTAT" button rather than launching automatically. The patch changes the deadline behavior so the core workspace opens at the deadline even when optional libraries remain unavailable. Individual features still have to handle their missing dependency.

### 3. Repository hygiene

The repository tracked Python bytecode under `__pycache__/`. The patch removes tracked `.pyc` artifacts and adds a root `.gitignore` for Python caches, local databases, environment files, and common generated folders.

### 4. Documentation accuracy

Earlier architecture/statistics documentation described a React + TypeScript frontend and a Python backend as though they were the currently published application. The root GitHub Pages `index.html` actually loads the modular vanilla JavaScript application in `js/` and `css/`. The patch updates the README and architecture/statistics documents to distinguish the deployed static application from the separate backend/frontend scaffolds.

## Risks requiring separate, focused review

These were observed in source and are not changed by this patch:

1. **Expression evaluation:** user-provided expressions and stored filter expressions use `new Function`. A separate design is needed to replace this with a restricted expression parser or carefully validate the expression grammar, especially for imported project files.
2. **HTML output rendering:** some chart/output paths construct HTML strings and output rendering inserts result HTML into the document. User-supplied titles/metadata and imported output objects should be sanitized or rendered through DOM APIs in a dedicated security patch.
3. **Browser-side AI credentials:** optional provider API calls are initiated directly from the browser. Users should not treat a public static application as a secure place to store a private organization-wide API key. A backend proxy is needed for protected shared credentials.
4. **Shapiro-Wilk labeling:** the current source describes an approximation and uses a KS-based branch for larger samples. It should not be represented as a fully validated exact Shapiro-Wilk implementation without independent validation.
5. **Procedure-level validation:** each statistical procedure still needs a broader reference suite covering edge cases, missing data, small samples, singularity, effect sizes, and assumptions.

## Not changed intentionally

- Statistical procedure formulas other than distribution fallback functions.
- Dataset schema and IndexedDB storage.
- Import/export and paste behavior.
- Data View and Variable View.
- Navigation and desktop/mobile styling.
- Analyze dialogs and Output rendering.
- Syntax and AI actions.
- Experimental backend/frontend scaffolds.

## Verification performed

- Source path and script order were inspected in root `index.html`.
- The no-jStat numerical fallback formulas were checked against known reference values for t, Chi-square, and F distributions in the development tool environment.
- Browser-level tests on physical devices and GitHub Pages have not been performed as part of this source patch. Review the pull request and run the published smoke tests before merging.
