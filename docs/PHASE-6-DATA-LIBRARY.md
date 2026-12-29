# Phase 6 — Data Library & Research Examples

## Purpose

Provide curated teaching datasets that help users learn the SOCIOSTAT workflow without needing to find or upload an external file first.

## Available example datasets

| Dataset | Topic | Cases | Variables | Example research question |
|---|---|---:|---:|---|
| Student Survey: Social Media and Social Attitudes | Social | 120 | 18 | Is exposure to educational social-media content associated with students’ attitudes toward a social issue? |
| Social Mapping: Community Participation | Social | 100 | 19 | How are social trust and community cooperation associated with participation in local activities? |
| Business Survey: Service Quality and Loyalty | Business | 120 | 19 | Is service quality associated with customer satisfaction and loyalty? |

All examples are synthetic and generated deterministically in the browser. They are designed for instruction and testing, not for estimating population parameters or reporting empirical findings.

## User workflow

1. Open **Data Library** from the homepage link, desktop workspace ribbon, mobile **More** menu, or command palette.
2. Search by topic, dataset, or supported analysis; filter by Social or Business.
3. Select **Preview** to inspect the research question, suggested analyses, variable dictionary, and first eight cases.
4. Download a CSV copy or choose **Use dataset** to add a fresh copy to the active project.
5. Continue with Data View, Variable View, diagnostics, Analyze, Graphs, and Report Builder.

## Available content

- **Student Survey:** student characteristics, social-media use, exposure scale items, a social-attitude scale, and GPA.
- **Community Participation:** respondent characteristics, meeting attendance, social trust items, cooperation items, participation score, and program satisfaction.
- **Customer Experience:** customer segment and visit frequency, service-quality items, satisfaction items, loyalty items, and monthly spend.

Each dataset includes variable IDs, names, labels, types, measurement levels, value labels where applicable, and explanatory descriptions. The library also suggests analysis procedures to try; these are learning suggestions, not a guarantee that every procedure is appropriate for every research design.

## Safe loading and persistence

- Loading an example generates a fresh dataset object and new IDs.
- If a dataset is already active, SOCIOSTAT asks before adding the example. The active dataset is preserved in the project before switching.
- The example is appended as a separate dataset to the current project; it does not replace an existing dataset with the same ID.
- When no project is open, the standard project loader creates a new local project around the example.
- Project save/export behavior continues to use the existing project storage system.
- CSV download is generated locally from the same dataset values shown in the preview; no external endpoint is called.

## Data generation and provenance

The example generator uses a fixed seed for each example and a documented generator version. Copies therefore reproduce the same teaching values while receiving new dataset IDs and timestamps.

Every generated dataset is marked in metadata as `synthetic-example`, with its example ID, generator version, seed, and import source. The UI identifies the examples as synthetic and explains that they were not collected from real respondents.

## Limitations

- The sample values are pedagogical simulations, not survey observations, official statistics, or representative samples.
- Relationships are included to give analysis workflows something to inspect; they should not be treated as causal evidence or validated measurement models.
- The example analyses listed in the catalog are starting points. Users must inspect measurement levels, assumptions, study design, and missing-data rules before interpreting results.
- The first release contains three curated datasets and does not yet support user-uploaded contributions to a shared library.

## Regression coverage

`tests/data-library.test.cjs` verifies catalog contents, dataset schema integrity, reproducible values, distinct dataset IDs, CSV export, unknown-example handling, and UI integration references.
