'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const source = read('js/research-report-builder.js');
const context = { console };
vm.createContext(context);
vm.runInContext(
  source + '\nglobalThis.__ReportBuilderCore = ReportBuilderCore;',
  context
);
const Core = context.__ReportBuilderCore;

const draft = Core.createDraft({ id:'report-1', lang:'id' });
assert.equal(draft.id, 'report-1');
assert.equal(draft.title, 'Draf Laporan Penelitian');
assert.equal(draft.schemaVersion, 1);
assert.deepEqual(Array.from(draft.selectedOutputIds), []);

const normalized = Core.normalizeDraft({
  id:'report-2',
  title:'A'.repeat(400),
  abstract:'<script>alert(1)</script>',
  selectedOutputIds:['out-1','out-1','',null,'out-2'],
  ignoredField:'should not be retained'
});
assert.equal(normalized.title.length, 300, 'title length should be bounded');
assert.deepEqual(Array.from(normalized.selectedOutputIds), ['out-1','out-2']);
assert.equal(Object.hasOwn(normalized, 'ignoredField'), false);

const normalizedDrafts = Core.normalizeDrafts([
  { id:'same', title:'First' },
  { id:'same', title:'Duplicate' },
  { id:'valid', title:'Second' },
  { title:'Missing ID' }
]);
assert.deepEqual(Array.from(normalizedDrafts, x => x.id), ['same','valid']);

const outputs = [
  { id:'ok-1', procedure:'descriptives', result:{status:'complete',result:{n:20}}, title:'Descriptives' },
  { id:'ok-2', procedure:'ttest_onesample', result:{status:'complete',result:{t:2.1}}, title:'One-Sample T-Test' },
  { id:'error', procedure:'regression', result:{status:'error',error:'failed'}, title:'Failed' },
  { id:'pending', procedure:'anova', result:{status:'running',result:null}, title:'Pending' },
  { id:'no-result', procedure:'unknown', result:{status:'complete',result:null}, title:'Empty' }
];
assert.deepEqual(
  Array.from(Core.getCompletedAnalyses(outputs), x => x.id),
  ['ok-1','ok-2'],
  'only completed entries with result payloads should be selectable'
);

const paragraphs = Core.textToParagraphs('First paragraph\ncontinued.\n\n<script>alert("x")</script>');
assert.match(paragraphs, /First paragraph<br>continued\./);
assert.doesNotMatch(paragraphs, /<script>/i);
assert.match(paragraphs, /&lt;script&gt;/);

const report = Core.normalizeDraft({
  id:'report-3',
  title:'Community Survey Results',
  author:'Researcher A',
  institution:'University',
  abstract:'A brief summary.',
  background:'Background text.',
  methodology:'Survey method.',
  discussion:'Discussion text.',
  conclusion:'Conclusion text.',
  references:'Author (2025). Title.',
  selectedOutputIds:['ok-1']
});
const contextData = {
  projectName:'Community Project',
  datasetName:'<img src=x onerror=alert(1)>',
  caseCount:120,
  variableCount:8,
  sourceFile:'survey.csv',
  filter:'age >= 18'
};
const analysisHtml = '<section class="report-analysis-block"><h3>Descriptives</h3><table><tr><td>N</td><td>20</td></tr></table></section>';
const markup = Core.buildReportMarkup(report, analysisHtml, contextData, 'en');
assert.match(markup, /Community Survey Results/);
assert.match(markup, /Research Methods/);
assert.match(markup, /Analysis Results/);
assert.match(markup, /Descriptives/);
assert.match(markup, /Community Project/);
assert.match(markup, /&lt;img src=x onerror=alert\(1\)&gt;/);
assert.doesNotMatch(markup, /<img src=x onerror=/i);

const html = Core.buildHtmlDocument(report, analysisHtml, contextData, 'en');
assert.match(html, /^<!DOCTYPE html>/);
assert.match(html, /@page\{size:A4/);
assert.match(html, /Community Survey Results/);
assert.match(html, /&lt;img src=x onerror=/);
assert.match(html, /<table>/);
assert.match(html, /lang="en"/);

const app = read('js/app-bootstrap.js');
const index = read('index.html');
const output = read('js/output-history.js');
const storage = read('js/storage-project.js');
const palette = read('js/ui-helpers.js');
assert.match(app, /id: 'report-builder'/);
assert.match(app, /case 'report-builder': ReportBuilderUI\.render\(workspace\)/);
assert.match(app, /navigate\('report-builder'\)/);
assert.match(app, /Research Report Builder/);
assert.match(index, /research-report-builder\.css/);
assert.match(index, /research-report-builder\.js/);
assert.ok(index.indexOf('output-history.js') < index.indexOf('research-report-builder.js'),
  'Output renderer must load before Report Builder');
assert.match(output, /renderEntry: renderOutputEntry/);
assert.match(storage, /reportDrafts: \[\]/);
assert.match(palette, /App\.navigate\('report-builder'\)/);

console.log('SOCIOSTAT Research Report Builder core and integration tests: PASS');
