'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'js', 'app-bootstrap.js'),
  'utf8'
);
const styles = fs.readFileSync(
  path.join(__dirname, '..', 'css', 'navigation-home-upgrade.css'),
  'utf8'
);

assert.match(source, /home-learning-grid/);
assert.match(source, /el\('h2', \{\}, isId \? 'Rumus & Kalkulator Statistik' : 'Statistics Formula & Calculator'\)/);
assert.match(source, /onclick:\(\)=>navigate\('formulas'\)/);
assert.match(source, /el\('h2', \{\}, 'Sample Size & Power'\)/);
assert.match(source, /onclick:\(\)=>navigate\('sample-size'\)/);
assert.match(source, /'Buka perencanaan →' : 'Open sample planner →'/);
assert.match(styles, /\.home-learning-grid\s*\{[\s\S]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
assert.match(styles, /@media\s*\(max-width:\s*760px\)[\s\S]*\.home-learning-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/);

console.log('SOCIOSTAT homepage statistical tool cards: PASS');
