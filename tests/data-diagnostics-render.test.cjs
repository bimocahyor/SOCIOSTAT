'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class MockNode {
  constructor(tag, text = '') {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.style = {};
    this.listeners = {};
    this.parentNode = null;
    this.className = '';
    this.value = '';
    this.disabled = false;
    this._text = String(text);
    this._html = '';
    this.classList = {
      add: (...names) => {
        const values = new Set(this.className.split(/\s+/).filter(Boolean));
        names.forEach(name => values.add(name));
        this.className = [...values].join(' ');
      },
      remove: (...names) => {
        const values = new Set(this.className.split(/\s+/).filter(Boolean));
        names.forEach(name => values.delete(name));
        this.className = [...values].join(' ');
      },
      contains: name => this.className.split(/\s+/).includes(name),
      toggle: (name, force) => {
        const next = force === undefined ? !this.classList.contains(name) : !!force;
        if (next) this.classList.add(name); else this.classList.remove(name);
        return next;
      }
    };
  }
  set innerHTML(value) {
    this._html = String(value);
    if (value === '') this.children = [];
  }
  get innerHTML() { return this._html; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  setAttribute(key, value) {
    this.attributes[key] = String(value);
    if (key === 'class') this.className = String(value);
    if (key === 'value') this.value = String(value);
    if (key === 'disabled') this.disabled = true;
    if (key.startsWith('data-')) this.dataset[key.slice(5)] = String(value);
  }
  appendChild(node) { this.children.push(node); node.parentNode = this; return node; }
  append(...nodes) { nodes.forEach(node => { if (node != null) this.appendChild(node); }); }
  addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
  remove() {
    if (!this.parentNode) return;
    this.parentNode.children = this.parentNode.children.filter(child => child !== this);
    this.parentNode = null;
  }
  click() { (this.listeners.click || []).forEach(callback => callback({ target:this })); }
  focus() {}
  scrollIntoView() {}
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  querySelectorAll(selector) {
    const results = [];
    const matches = node => {
      if (selector.startsWith('.')) return node.className.split(/\s+/).includes(selector.slice(1));
      if (selector.startsWith('#')) return node.attributes.id === selector.slice(1);
      return node.tagName.toLowerCase() === selector.toLowerCase();
    };
    const visit = node => node.children.forEach(child => {
      if (matches(child)) results.push(child);
      visit(child);
    });
    visit(this);
    return results;
  }
}

const document = {
  body: new MockNode('body'),
  createElement: tag => new MockNode(tag),
  createElementNS: (namespace, tag) => new MockNode(tag),
  createTextNode: value => new MockNode('#text', value),
  getElementById(id) {
    const all = this.body.querySelectorAll('*');
    return all.find(node => node.attributes.id === id) || null;
  }
};

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (key === 'class') node.className = value;
    else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'html') node.innerHTML = value;
    else node.setAttribute(key, value);
  });
  children.forEach(child => {
    if (child == null) return;
    if (typeof child === 'string' || typeof child === 'number') node.appendChild(document.createTextNode(child));
    else if (child instanceof MockNode) node.appendChild(child);
    else if (Array.isArray(child)) child.forEach(item => { if (item instanceof MockNode) node.appendChild(item); });
  });
  return node;
}

const rootPath = path.join(__dirname, '..', 'js');
const lang = { value:'id' };
const dataset = {
  name:'Render smoke test',
  variables:[
    { name:'score', type:'numeric', measurementLevel:'scale' },
    { name:'age', type:'numeric', measurementLevel:'scale' },
    { name:'group', type:'string', measurementLevel:'nominal' }
  ],
  cases:[
    { score:1, age:18, group:'A' }, { score:2, age:22, group:'A' }, { score:3, age:25, group:'B' },
    { score:4, age:29, group:'B' }, { score:5, age:31, group:'B' }, { score:100, age:42, group:'A' },
    { score:null, age:35, group:'A' }
  ]
};
const context = {
  document, el, console, Intl, Date,
  I18N:{ getLang:() => lang.value },
  AppState:{ get:key => key === 'activeDataset' ? dataset : null },
  App:{ navigate(){} },
  setTimeout,
  URL, Blob
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(rootPath, 'statistics-core.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(rootPath, 'data-type-converter.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(rootPath, 'data-quality.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(rootPath, 'data-diagnostics.js'), 'utf8') + '\nglobalThis.__Diagnostics = DataDiagnostics;', context);

(async () => {
  const root = new MockNode('div');
  context.__Diagnostics.render(root);
  await new Promise(resolve => setTimeout(resolve, 80));

  assert.ok(root.textContent.includes('Kualitas Data & Diagnostik'), 'Indonesian page title should render');
  assert.equal(root.querySelectorAll('.dq-summary-card').length, 4, 'summary cards should render');
  assert.ok(root.querySelector('.dq-findings-list'), 'findings area should render');
  assert.ok(root.querySelector('.dq-variable-table'), 'variable profile table should render');
  assert.ok(root.querySelector('.dq-detail-card'), 'selected variable detail should render');
  const histogramWrap = root.querySelector('.dq-chart-wrap');
  assert.ok(histogramWrap && histogramWrap.querySelector('svg'), 'numeric variable histogram should render');
  assert.ok(root.querySelector('.dq-model-controls'), 'regression diagnostic controls should render for numeric variables');
  assert.ok(root.querySelector('.dq-model-controls'), 'model diagnostic controls should render when numeric variables are available');
  assert.ok(root.querySelector('.dq-model-select'), 'dependent variable selector should render');

  lang.value = 'en';
  const englishRoot = new MockNode('div');
  context.__Diagnostics.render(englishRoot);
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.ok(englishRoot.textContent.includes('Data Quality & Diagnostics'), 'English page title should render');
  assert.ok(englishRoot.textContent.includes('Variable profiles'), 'English profile heading should render');
  assert.ok(englishRoot.textContent.includes('Regression model diagnostics'), 'English regression diagnostics heading should render');

  console.log('SOCIOSTAT data diagnostics UI render tests: PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
