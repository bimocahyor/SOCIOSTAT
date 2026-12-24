'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'js');
const context = {
  console,
  I18N: { getLang: () => 'id' },
  AppState: { get: () => null },
  DataQuality: null,
  DataTypeConverter: {
    parseSemanticNumber(raw) {
      if (raw == null || String(raw).trim() === '') return null;
      const value = Number(String(raw).trim());
      return Number.isFinite(value) ? { value, format:'plain' } : null;
    }
  },
  setTimeout: fn => { Promise.resolve().then(fn); return 1; },
  Intl
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'statistics-core.js'), 'utf8') +
  '\nglobalThis.__Stats = Stats;', context);
vm.runInContext(fs.readFileSync(path.join(root, 'data-quality.js'), 'utf8') +
  '\nglobalThis.__DataQuality = DataQuality;', context);
context.DataQuality = context.__DataQuality;
vm.runInContext(fs.readFileSync(path.join(root, 'data-diagnostics.js'), 'utf8') +
  '\nglobalThis.__Diagnostics = DataDiagnostics;', context);
const diagnostics = context.__Diagnostics;

(async () => {
  const dataset = {
    name:'Quality test',
    variables:[
      { name:'age', type:'numeric', measurementLevel:'scale', missingValues:[999] },
      { name:'income', type:'numeric', measurementLevel:'scale' },
      { name:'region', type:'string', measurementLevel:'nominal' },
      { name:'constant', type:'numeric', measurementLevel:'scale' }
    ],
    cases:[
      { age:20, income:10, region:'A', constant:1 },
      { age:22, income:11, region:'A', constant:1 },
      { age:24, income:12, region:'B', constant:1 },
      { age:26, income:13, region:'B', constant:1 },
      { age:28, income:14, region:'B', constant:1 },
      { age:30, income:15, region:'A', constant:1 },
      { age:999, income:'16', region:'A', constant:1 },
      { age:null, income:'not-a-number', region:'C', constant:1 },
      { age:100, income:100, region:'C', constant:1 },
      { age:null, income:null, region:null, constant:null },
      { age:20, income:10, region:'A', constant:1 }
    ]
  };
  const before = JSON.stringify(dataset);
  const report = await diagnostics.analyzeDataset(dataset);
  assert.equal(report.summary.rows, 11);
  assert.equal(report.summary.observations, 10, 'placeholder rows are not counted as observations');
  assert.equal(report.summary.emptyRows, 1);
  assert.equal(report.variables.length, 4);
  const age = report.variables.find(v => v.name === 'age');
  assert.equal(age.userMissing, 1, 'user-defined missing code must be separated from system missing');
  assert.equal(age.missing, 2);
  assert.ok(age.outliers.length >= 1, 'IQR outlier screening should detect a clear extreme value');
  const income = report.variables.find(v => v.name === 'income');
  assert.equal(income.invalidNumeric, 1, 'non-numeric text in numeric column should be flagged');
  assert.equal(income.numericStoredAsText, 1, 'numeric strings should be profiled but not converted in the source dataset');
  assert.ok(report.findings.some(v => v.code === 'duplicate-cases'), 'exact duplicate rows should be detected');
  assert.equal(report.summary.duplicateRows, 1, 'duplicate count should count all repeated rows');
  assert.equal(age.outlierCount, age.outliers.length, 'small outlier sets should expose their full example list');
  assert.ok(report.findings.some(v => v.code === 'constant-variable'), 'constant column should be identified');
  assert.equal(JSON.stringify(dataset), before, 'the scan must not mutate the source dataset');

  const exported = diagnostics.exportPayload(report);
  assert.equal(exported.format, 'sociostat-data-quality-report');
  assert.equal(exported.variables.length, 4);
  assert.ok(!JSON.stringify(exported).includes('"cases":'), 'quality export must not contain raw dataset rows');
  const csv = diagnostics.exportProfilesCsv(report);
  assert.ok(csv.startsWith('\uFEFF"variable","label","type"'));
  assert.ok(csv.includes('"age"'));

  const manyDuplicates = await diagnostics.analyzeDataset({
    name:'Many duplicates', variables:[{name:'x',type:'numeric'}],
    cases:[{x:1}, ...Array.from({length:65}, () => ({x:1}))]
  });
  assert.equal(manyDuplicates.summary.duplicateRows, 65, 'duplicate totals must remain exact after example display is capped');
  assert.equal(manyDuplicates.structure.duplicateRows.length, 50, 'only a bounded set of duplicate examples should be retained');

  const broken = await diagnostics.analyzeDataset({ name:'Broken', variables:[], cases:[] });
  assert.ok(broken.findings.some(v => v.code === 'no-observations'));
  const malformed = await diagnostics.analyzeDataset({ name:'Malformed', variables:[{name:'x',type:'numeric'}], cases:[null, 42, {x:2}] });
  assert.equal(malformed.summary.malformedRows, 2);
  assert.ok(malformed.findings.some(v => v.code === 'malformed-rows'));

  const duplicateNames = await diagnostics.analyzeDataset({
    name:'Duplicate names', variables:[{name:'x',type:'numeric'},{name:'x',type:'numeric'}], cases:[{x:1}]
  });
  assert.ok(duplicateNames.findings.some(v => v.code === 'duplicate-variable-name'));

  console.log('SOCIOSTAT data diagnostics tests: PASS');
})().catch(error => { console.error(error); process.exitCode = 1; });
