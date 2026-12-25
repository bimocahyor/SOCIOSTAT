# Phase 5 — Research Report Builder

## Purpose

Provide a browser-first workspace for assembling a quantitative research report from researcher-authored narrative sections and selected completed SOCIOSTAT analysis outputs.

The feature is a report drafting and composition tool. It does not generate unsupported findings, invent interpretations, or replace methodological review.

## User workflow

1. Open **Report Builder** from the workspace ribbon, the mobile **More** menu, or the command palette.
2. Create a new report draft or select an existing draft.
3. Complete the report identity fields: title, author, institution, program/department, course/activity, and report date.
4. Write the abstract, introduction/background, research questions, objectives, methodology, discussion, conclusion, limitations, and references.
5. Select one or more completed analyses from the current project's output history.
6. Review the live preview, including the stored result tables and warnings.
7. Save the draft, download a standalone HTML report, or open the browser print dialog and choose **Save as PDF**.

## Data and persistence

- Report drafts are stored as `reportDrafts` inside the current project record in IndexedDB.
- Project JSON export/import carries the draft with the rest of the project because the report is a project property.
- When no project is open, drafts use browser local storage for the current origin.
- The report stores selected output IDs rather than copying or recalculating statistical values. Preview/export reads the currently available completed output records.
- A compact dataset context (project name, active dataset, case count, variable count, source file, and active filter) is shown when the information is available.

## Output composition

The report builder reuses the existing Output renderer through `Output.renderEntry`. This keeps supported analysis tables consistent with the Output workspace and avoids a second statistical calculation path.

Static reports omit interactive controls, syntax panels, and chart containers that do not carry an embedded image. Tables and warning notices are retained. User-authored narrative is escaped before being inserted into the preview/export document.

## Export

- **HTML:** Downloads a self-contained HTML document with report styling and A4 print rules.
- **Print / Save PDF:** Opens a print-friendly document in a new browser tab and invokes the browser print dialog. The user can select a PDF printer/destination.

DOCX export is not included in this phase. PDF generation depends on the browser print system rather than a new server or a second PDF rendering engine.

## Limitations and safeguards

- Only completed output entries with a result payload are eligible for selection.
- If a selected output is deleted from the current output history, it can no longer be embedded in the report preview.
- A report draft does not freeze the full output payload or raw dataset. Save/export a project file when a portable, reproducible project archive is required.
- The dataset context describes the active dataset at the time of preview/export; it is not a complete audit trail of historical filters or analysis settings.
- Output renderers may produce different details by procedure. The report includes supported tables and warnings but removes buttons, syntax blocks, and non-static charts.
- Narrative sections and interpretations remain the researcher's responsibility. Verify variable definitions, assumptions, effect sizes, confidence intervals, p-values, and substantive conclusions before submission or publication.
- Browser local-storage drafts created without an open project are local to the current browser and origin. They do not synchronize across devices.

## Regression coverage

`tests/research-report-builder.test.cjs` verifies draft normalization, output eligibility, HTML escaping, report markup, print document styling, and application integration/navigation references.
