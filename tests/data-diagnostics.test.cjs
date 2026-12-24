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

  const modelNoise = [1,-1,2,-2,3,-3,4,-4,5,-5,8,-8,6,-6,9,-9,4,-4];
  const modelJitter = [0,1,-1,0,1,-1,0,1,-1,0,1,-1,0,1,-1,0,1,-1];
  const modelDataset = {
    name:'Regression diagnostics benchmark',
    variables:[
      {name:'x1',type:'numeric',measurementLevel:'scale'},
      {name:'x2',type:'numeric',measurementLevel:'scale'},
      {name:'y',type:'numeric',measurementLevel:'scale'}
    ],
    cases:modelNoise.map((error,index)=>{
      const x1=index+1,x2=2*x1+modelJitter[index];
      return {x1,x2,y:5+1.5*x1-.7*x2+error};
    }).concat([{x1:null,x2:12,y:40}])
  };
  const modelBefore=JSON.stringify(modelDataset);
  const model=diagnostics.runRegressionDiagnostics(modelDataset,'y',['x1','x2']);
  assert.equal(model.n,18,'model diagnostics should use complete cases only');
  assert.equal(model.excluded,1,'incomplete model rows should be counted separately');
  assert.ok(model.vif.every(item=>item.value>5),'correlated predictors should trigger elevated VIF screening');
  assert.ok(Number.isFinite(model.breuschPagan.statistic),'Breusch-Pagan LM statistic should be finite');
  assert.ok(Number.isFinite(model.breuschPagan.pValue),'Breusch-Pagan reference p-value should be finite');
  assert.equal(model.residuals.length,model.n);
  assert.equal(model.fitted.length,model.n);
  assert.ok(model.residualDistribution.histogram.length>0);
  assert.equal(JSON.stringify(modelDataset),modelBefore,'model diagnostics must not mutate the source data');

  const singlePredictor=diagnostics.runRegressionDiagnostics(modelDataset,'y',['x1']);
  assert.equal(singlePredictor.vif[0].value,1,'a single-predictor model has VIF 1');

  const singularDataset={
    name:'Perfect collinearity',
    variables:[{name:'x1',type:'numeric'},{name:'x2',type:'numeric'},{name:'y',type:'numeric'}],
    cases:Array.from({length:10},(_,index)=>({x1:index+1,x2:(index+1)*2,y:index*index+3}))
  };
  assert.throws(()=>diagnostics.runRegressionDiagnostics(singularDataset,'y',['x1','x2']),/singular/i,
    'perfectly collinear predictors must be rejected');

  console.log('SOCIOSTAT data diagnostics tests: PASS');
})().catch(error => { console.error(error); process.exitCode = 1; });
