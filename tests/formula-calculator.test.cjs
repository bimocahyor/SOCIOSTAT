'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'formula-calculator.js'), 'utf8');
const context = {};
vm.createContext(context);
vm.runInContext(source + '\n;globalThis.__FORMULAS__ = FormulaCalculator;', context);
const formulas = context.__FORMULAS__;

assert.equal(formulas.catalog().length, 14, 'all formula calculators should be registered');

function closeTo(actual, expected, tolerance, label) {
  assert.ok(Number.isFinite(actual), label + ': result must be finite');
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ': expected ' + expected + ', received ' + actual);
}
function metric(result, label) {
  const item = result.metrics.find(entry => entry.label === label);
  assert.ok(item, 'metric "' + label + '" should exist');
  return item.value;
}

const descriptive = formulas.calculate('descriptive', { values: '1, 2, 3, 4, 5' });
closeTo(metric(descriptive, 'Mean'), 3, 1e-12, 'mean');
closeTo(metric(descriptive, 'Varians sampel (s²)'), 2.5, 1e-12, 'sample variance');

const percentage = formulas.calculate('percentage', { part: '35', total: '100' });
assert.equal(metric(percentage, 'Persentase'), '35%');

const slovin = formulas.calculate('slovin', { population: '1000', error: '0.05' });
assert.equal(slovin.headline, '286 responden');

const cochran = formulas.calculate('cochran', { population: '1000', z: '1.96', p: '0.5', error: '0.05' });
assert.equal(cochran.headline, '278 responden');

const krejcie = formulas.calculate('krejcie-morgan', { population: '1000', chi: '3.841', p: '0.5', precision: '0.05' });
assert.equal(krejcie.headline, '278 responden');

const pearson = formulas.calculate('pearson', { x: '1,2,3', y: '2,4,6' });
closeTo(metric(pearson, 'Koefisien korelasi Pearson (r)'), 1, 1e-12, 'Pearson correlation');

const spearman = formulas.calculate('spearman', { x: '1,2,3', y: '2,4,6' });
closeTo(metric(spearman, 'Koefisien Spearman (ρ)'), 1, 1e-12, 'Spearman correlation');

const chi = formulas.calculate('chi-square', { table: '10,20\n20,10' });
closeTo(metric(chi, 'Chi-Square (χ²)'), 6.666666666666667, 1e-10, 'chi-square');
closeTo(metric(chi, 'Cramer’s V'), 1 / 3, 1e-10, 'Cramer V');

const t = formulas.calculate('one-sample-t', { mean: '10', mu: '8', sd: '2', n: '25' });
closeTo(metric(t, 'Statistik t'), 5, 1e-12, 'one-sample t');

const regression = formulas.calculate('linear-regression', { x: '1,2,3', y: '3,5,7' });
closeTo(metric(regression, 'Intersep (a)'), 1, 1e-12, 'regression intercept');
closeTo(metric(regression, 'Koefisien X (b)'), 2, 1e-12, 'regression slope');
closeTo(metric(regression, 'R²'), 1, 1e-12, 'regression R squared');

const alpha = formulas.calculate('cronbach-alpha', {
  matrix: '4,4,5\n3,4,4\n5,5,5\n2,3,3\n4,5,4'
});
closeTo(metric(alpha, 'Cronbach’s Alpha (α)'), 0.9214285714285715, 1e-12, 'Cronbach alpha');

assert.throws(() => formulas.calculate('percentage', { part: '110', total: '100' }), /Jumlah bagian/);
assert.throws(() => formulas.calculate('pearson', { x: '1,2,3', y: '1,2' }), /Jumlah data X dan Y/);
assert.throws(() => formulas.calculate('chi-square', { table: '10,20\n5' }), /jumlah kolom/);
assert.throws(() => formulas.calculate('cronbach-alpha', { matrix: '1,2\n3' }), /jumlah jawaban item/);

console.log('SOCIOSTAT formula calculator tests: PASS');
