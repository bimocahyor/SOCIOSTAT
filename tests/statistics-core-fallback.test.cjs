'use strict';

// Dependency-free checks for the published JavaScript distribution fallbacks.
// This test deliberately evaluates statistics-core.js without jStat.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sourcePath = path.join(__dirname, '..', 'js', 'statistics-core.js');
const source = fs.readFileSync(sourcePath, 'utf8');
const context = { console };
vm.createContext(context);
vm.runInContext(source + '\n;globalThis.__SOCIOSTAT_STATS__ = Stats;', context);

const Stats = context.__SOCIOSTAT_STATS__;
assert.ok(Stats, 'Stats module should initialize');
assert.equal(typeof context.jStat, 'undefined', 'jStat must be absent for this test');

function closeTo(actual, expected, tolerance, label) {
  assert.ok(Number.isFinite(actual), `${label}: expected finite result, got ${actual}`);
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected}, received ${actual}, tolerance ${tolerance}`);
}

// Student's t distribution, df = 10.
closeTo(Stats.tCdf(0, 10), 0.5, 1e-12, 't CDF at zero');
closeTo(Stats.tCdf(2.228138851986274, 10), 0.975, 1e-10, 't upper-tail CDF');
closeTo(Stats.tCdf(-2.228138851986274, 10), 0.025, 1e-10, 't lower-tail CDF');
closeTo(Stats.tPpf(0.975, 10), 2.228138851986274, 1e-8, 't upper critical value');
closeTo(Stats.tPpf(0.025, 10), -2.228138851986274, 1e-8, 't lower critical value');

// Chi-square, df = 1; and F, df1 = 2, df2 = 27.
closeTo(Stats.chi2Cdf(3.841458820694124, 1), 0.95, 1e-10, 'Chi-square CDF');
closeTo(Stats.fCdf(3.3541308285291964, 2, 27), 0.95, 1e-10, 'F CDF');

// Invalid input must not produce plausible-looking results.
assert.ok(Number.isNaN(Stats.tCdf(1, 0)), 't CDF must reject df <= 0');
assert.ok(Number.isNaN(Stats.tPpf(1.2, 10)), 't inverse must reject p outside [0,1]');
assert.ok(Number.isNaN(Stats.chi2Cdf(1, 0)), 'Chi-square CDF must reject df <= 0');
assert.ok(Number.isNaN(Stats.fCdf(1, 2, 0)), 'F CDF must reject invalid denominator df');

console.log('SOCIOSTAT distribution fallback tests: PASS');
