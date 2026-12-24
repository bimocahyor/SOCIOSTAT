'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'js', 'app-bootstrap.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'navigation-home-upgrade.css'), 'utf8');

assert.match(app, /function _buildAuthorCredit\(isId\)/, 'creator credit builder should exist');
assert.match(app, /Dibuat oleh Bimo Cahyo Ramadhan/, 'Indonesian creator line should be exact');
assert.match(app, /Created by Bimo Cahyo Ramadhan/, 'English creator line should be available');
assert.match(app, /inner\.append\(learningSection, projectSection, _buildAuthorCredit\(isId\)\)/,
  'credit should be placed at the bottom of the landing page');

for (const value of [
  'https://www.linkedin.com/in/bicara',
  'https://www.instagram.com/bimocahyor/',
  'mailto:bimocahyor01@gmail.com'
]) assert.ok(app.includes(value), 'contact link should exist: ' + value);

assert.match(app, /target: '_blank',\s*rel: 'noopener noreferrer'/,
  'external profile links should use safe new-tab attributes');
assert.match(css, /\.home-author-credit\s*\{[^}]*font-size:\s*10px/s,
  'credit should remain visually subtle');
assert.match(css, /@media \(max-width:680px\)[\s\S]*\.home-author-credit/,
  'credit should stack neatly on narrow screens');

console.log('SOCIOSTAT creator-credit tests: PASS');
