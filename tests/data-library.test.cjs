'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'data-library.js'), 'utf8');
let id = 0;
const context = {
  I18N: { getLang:() => 'id' },
  uuid:() => 'example-id-' + (++id),
  console
};
vm.createContext(context);
vm.runInContext(source + '\nglobalThis.__DataLibraryCore = DataLibraryCore;', context);
const Library = context.__DataLibraryCore;

const catalog = Array.from(Library.getCatalog());
assert.equal(catalog.length, 3, 'three curated example datasets should be available');
assert.deepEqual(
  catalog.map(item => item.id),
  ['student-media-stigma','community-participation','customer-experience']
);
assert.ok(catalog.every(item => item.synthetic === true));
assert.ok(catalog.some(item => item.category === 'social'));
assert.ok(catalog.some(item => item.category === 'business'));

for (const entry of catalog) {
  const dataset = Library.createDataset(entry.id);
  const validation = Library.validateDataset(dataset);
  assert.equal(validation.valid, true, entry.id + ' should have a valid schema: ' + validation.errors.join('; '));
  assert.equal(dataset.cases.length, entry.cases);
  assert.equal(dataset.variables.length, entry.variables);
  assert.equal(dataset.metadata.synthetic, true);
  assert.equal(dataset.metadata.exampleId, entry.id);
  assert.equal(dataset.metadata.sourceType, 'synthetic-example');
  assert.ok(dataset.variables.every(variable => variable.name && variable.label && variable.description));
  assert.ok(dataset.variables.every(variable => ['nominal','ordinal','scale'].includes(variable.measurementLevel)));
  assert.ok(dataset.cases.every(row => dataset.variables.every(variable => Object.hasOwn(row, variable.name))));
  assert.ok(dataset.cases.every(row => dataset.variables
    .filter(variable => variable.type === 'numeric')
    .every(variable => Number.isFinite(Number(row[variable.name])))));
  assert.notEqual(dataset.id, '', 'each imported copy must receive an ID');
}

const first = Library.createDataset('student-media-stigma');
const second = Library.createDataset('student-media-stigma');
assert.notEqual(first.id, second.id, 'separate copies must receive distinct dataset IDs');
assert.deepEqual(
  first.cases.map(row => ({...row})),
  second.cases.map(row => ({...row})),
  'example values should be reproducible across sessions and copies'
);

const activeDataset = {
  id:'active-dataset',
  name:'Existing Survey',
  cases:[{ respondent:7, preserved_value:99 }],
  variables:[{ name:'respondent' },{ name:'preserved_value' }]
};
const targetName = Library.createDataset('student-media-stigma').name;
const project = {
  datasets:[
    { id:'active-dataset', name:'Old saved copy', cases:[{ preserved_value:1 }] },
    { id:'other-dataset', name:targetName }
  ]
};
const candidate = Library.createDataset('student-media-stigma');
Library.prepareDatasetForProject(project, activeDataset, candidate);
assert.notStrictEqual(project.datasets[0], activeDataset, 'active data should be copied into the project');
assert.equal(project.datasets[0].cases[0].preserved_value, 99, 'unsaved active values must be preserved before switching');
assert.equal(candidate.name, targetName + ' (2)', 'duplicate dataset names should receive a safe suffix');
assert.equal(project.datasets.length, 2, 'preparation must not insert the new dataset twice; the project loader does that');

const untouched = Library.createDataset('community-participation');
assert.strictEqual(Library.prepareDatasetForProject(null, null, untouched), untouched,
  'loading without an existing project should leave project creation to the standard project loader');

const csv = Library.toCSV(first);
assert.ok(csv.charCodeAt(0) === 0xFEFF, 'CSV should include a UTF-8 BOM');
assert.match(csv, /ID Responden/);
assert.match(csv, /Terpaan Konten 1/);
assert.ok(csv.split('\r\n').length > first.cases.length, 'CSV should include one header and all cases');
assert.throws(() => Library.createDataset('not-a-real-example'), /Unknown example dataset/);

const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app-bootstrap.js'), 'utf8');
const library = fs.readFileSync(path.join(__dirname, '..', 'js', 'data-library.js'), 'utf8');
const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const palette = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui-helpers.js'), 'utf8');
const storage = fs.readFileSync(path.join(__dirname, '..', 'js', 'storage-project.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'data-library.css'), 'utf8');

assert.match(app, /id: 'data-library'/);
assert.match(app, /case 'data-library': DataLibraryUI\.render\(workspace\)/);
assert.match(app, /navigate\('data-library'\)/);

assert.match(app, /Project\.loadDatasetIntoApp\(dataset\)/);
assert.match(library, /Dataset aktif Anda tidak akan dihapus/);
assert.match(library, /DataLibraryCore\.prepareDatasetForProject\(project, currentDataset, dataset\)/);
assert.match(library, /Project\.loadDatasetIntoApp\(dataset\)/);
assert.match(palette, /App\.navigate\('data-library'\)/);
assert.match(index, /data-library\.css/);
assert.match(index, /data-library\.js/);
assert.ok(index.indexOf('data-library.js') < index.indexOf('app-bootstrap.js'),
  'Data Library must load before the application bootstrap');
assert.match(storage, /reportDrafts: \[\]/);
assert.match(css, /\.data-library-layout/);
assert.match(css, /@media \(max-width:760px\)/);

console.log('SOCIOSTAT Data Library & Research Examples tests: PASS');
