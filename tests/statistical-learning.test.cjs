'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'js');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const context = {
  I18N: { getLang: () => 'en', t: key => key },
  AppState: { get: () => null },
  AnalysisEligibility: { getActualCaseCount: () => 0 },
  AnalysisDialogs: {},
  App: { navigate: () => {} },
  notify: () => {},
  el: () => ({})
};
vm.createContext(context);

vm.runInContext(read('statistics-core.js') + '\nglobalThis.__Stats = Stats;', context);
vm.runInContext(read('statistics-distributions.js') +
  '\nglobalThis.__StudentTCalc = StudentTCalc; globalThis.__ProbabilityCalc = ProbabilityCalc;', context);
vm.runInContext(read('statistical-tables.js') +
  '\nglobalThis.__StatisticalTables = StatisticalTables;', context);
vm.runInContext(read('research-intelligence.js'), context);
vm.runInContext(read('research-guide.js') +
  '\nglobalThis.__ResearchGuide = ResearchGuide;', context);
vm.runInContext(read('formula-calculator.js') +
  '\nglobalThis.__FormulaCalculator = FormulaCalculator;', context);

const tables = context.__StatisticalTables;
const guide = context.__ResearchGuide;
const formulas = context.__FormulaCalculator;

function closeTo(actual, expected, tolerance, label) {
  assert.ok(Number.isFinite(actual), label + ': expected a finite value');
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ': expected ' + expected + ', received ' + actual);
}

assert.equal(formulas.catalog().length, 14, 'all formula calculators should be available');

// Standard critical-value benchmarks, rounded to conventional table precision.
closeTo(tables.lookup('t', { df: 10, alpha: 0.05, tail: 'two' }).value, 2.22813885, 1e-6, 't critical');
closeTo(tables.lookup('z', { alpha: 0.05, tail: 'two' }).value, 1.95996398, 2e-6, 'z critical');
closeTo(tables.lookup('chi2', { df: 1, alpha: 0.05 }).value, 3.84145882, 1e-6, 'chi-square critical');
closeTo(tables.lookup('f', { df1: 1, df2: 10, alpha: 0.05 }).value, 4.96460274, 1e-6, 'F critical');
closeTo(tables.lookup('r', { n: 30, alpha: 0.05, tail: 'two' }).value, 0.3610069, 1e-6, 'Pearson r critical');

// Invalid table inputs must not silently return plausible-looking values.
assert.throws(() => tables.lookup('t', { df: 0, alpha: 0.05 }), /Degrees of freedom/);
assert.throws(() => tables.lookup('f', { df1: 1, df2: 0, alpha: 0.05 }), /degrees of freedom/);
assert.throws(() => tables.lookup('r', { n: 2, alpha: 0.05 }), /Sample size/);

// Intent detection is deliberately conservative when variable measurement is unknown.
assert.equal(guide.detectGoal('Saya meneliti pengaruh X terhadap Y'), 'effect');
assert.equal(guide.detectGoal('Hubungan pendidikan dan partisipasi politik'), 'relationship');
assert.equal(guide.detectGoal('Perbedaan sikap sebelum dan sesudah program'), 'compare');
assert.equal(guide.detectGoal('Gambaran karakteristik responden'), 'describe');
assert.equal(guide.detectOutcome('Pengaruh pendapatan terhadap keputusan pembelian'), null,
  'do not infer Y type from a possible X variable');
assert.equal(guide.detectOutcome('Pengaruh X terhadap Y biner ya/tidak'), 'binary');
assert.equal(guide.detectOutcome('Pengaruh X terhadap Y berupa skor numerik'), 'numeric');
assert.equal(guide.detectScale('Kedua variabel sama-sama numerik'), 'numeric');
assert.equal(guide.detectScale('Pendidikan dan pendapatan'), null,
  'ask the user when both variables are not explicitly described as a measurement pair');

console.log('SOCIOSTAT statistical learning and reference-table tests: PASS');
