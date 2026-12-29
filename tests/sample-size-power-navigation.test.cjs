const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'js', 'app-bootstrap.js'),
  'utf8'
);

// The redesigned desktop UI hides the legacy sidebar, so this module needs
// an explicit entry in the visible workspace ribbon, with or without data.
assert.match(source, /const sampleSizeButton = el\('button',[\s\S]*?navigate\('sample-size'\)[\s\S]*?Sample Size & Power/);
assert.match(source, /ribbon\.append\(tools, formulaButton, sampleSizeButton, reportBuilderButton, dataLibraryButton\)/);
assert.match(source, /ribbon\.append\(formulaButton, sampleSizeButton, reportBuilderButton, dataLibraryButton\)/);
assert.match(source, /_currentModule === 'sample-size' \? 'page' : null/);
assert.match(source, /navigate\('data-library'\)/);
assert.match(source, /_currentModule === 'data-library' \? 'page' : null/);

console.log('Sample Size & Power desktop navigation tests passed.');
