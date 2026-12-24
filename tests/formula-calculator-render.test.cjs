'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
class MockNode {
  constructor(tag,text=''){this.tagName=String(tag).toUpperCase();this.children=[];this.attributes={};this.dataset={};this.style={};this.listeners={};this.parentNode=null;this.value='';this._text=String(text);this._html='';this.className='';this.classList={add:(...ns)=>{const s=new Set(this.className.split(/\s+/).filter(Boolean));ns.forEach(n=>s.add(n));this.className=[...s].join(' ');},remove:(...ns)=>{const s=new Set(this.className.split(/\s+/).filter(Boolean));ns.forEach(n=>s.delete(n));this.className=[...s].join(' ');},contains:n=>this.className.split(/\s+/).includes(n),toggle:(n,f)=>{const next=f===undefined?!this.classList.contains(n):!!f;if(next)this.classList.add(n);else this.classList.remove(n);return next;}};}
  set innerHTML(v){this._html=String(v);if(v==='')this.children=[];} get innerHTML(){return this._html;}
  set textContent(v){this._text=String(v);this.children=[];} get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
  setAttribute(k,v){this.attributes[k]=String(v);if(k==='class')this.className=String(v);if(k==='value')this.value=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(v);}
  appendChild(n){this.children.push(n);n.parentNode=this;return n;} append(...ns){ns.forEach(n=>{if(n!=null)this.appendChild(n);});}
  addEventListener(k,fn){(this.listeners[k] ||= []).push(fn);}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
  querySelectorAll(s){const out=[],match=n=>s[0]==='.'?n.className.split(/\s+/).includes(s.slice(1)):n.tagName.toLowerCase()===s.toLowerCase();const walk=n=>n.children.forEach(c=>{if(match(c))out.push(c);walk(c);});walk(this);return out;}
  focus(){} scrollIntoView(){}
}
const document={createElement:t=>new MockNode(t),createElementNS:(ns,t)=>new MockNode(t),createTextNode:t=>new MockNode('#text',t)};
function el(tag,attrs={},...children){const n=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>{if(k==='class')n.className=v;else if(k==='value')n.value=String(v);else if(k.startsWith('on')&&typeof v==='function')n.addEventListener(k.slice(2).toLowerCase(),v);else n.setAttribute(k,v);});children.forEach(c=>{if(c==null)return;if(typeof c==='string'||typeof c==='number')n.appendChild(document.createTextNode(c));else if(c instanceof MockNode)n.appendChild(c);else if(Array.isArray(c))c.forEach(x=>{if(x instanceof MockNode)n.appendChild(x);});});return n;}
const ctx={document,Node:MockNode,el,I18N:{getLang:()=> 'id'},console};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','formula-calculator.js'),'utf8')+';globalThis.__FORMULAS__=FormulaCalculator;',ctx);
const f=ctx.__FORMULAS__,root=new MockNode('div');f.render(root);
assert.equal(root.querySelectorAll('.formula-card').length,14,'all formula cards must render');
assert.ok(root.querySelector('.formula-equation-math'),'selected equation must render');
assert.ok(root.querySelector('.formula-variable-chip'),'list-data input chip must render');
assert.ok(root.querySelector('.formula-result-top'),'numeric result must render');
assert.ok(root.querySelector('.formula-explanation'),'calculation steps must render');
const ti={mean:'72',mu:'68',sd:'10',n:'25'},tr=f.calculate('one-sample-t',ti);assert.equal(f.chartModelFor('one-sample-t',ti,tr).distribution,'t');
const zi={x:'85',mean:'70',sd:'10'},zr=f.calculate('z-score',zi);assert.equal(f.chartModelFor('z-score',zi,zr).distribution,'normal');
const ci={table:'10,20\n20,10'},cr=f.calculate('chi-square',ci);assert.equal(f.chartModelFor('chi-square',ci,cr).distribution,'chi2');
const ri={x:'1,2,3,4',y:'3,5,6,8'},rr=f.calculate('linear-regression',ri);assert.equal(f.chartModelFor('linear-regression',ri,rr).kind,'scatter');
const pi={part:'1',total:'2'},pr=f.calculate('percentage',pi);assert.equal(f.chartModelFor('percentage',pi,pr),null);
console.log('SOCIOSTAT formula calculator render and chart tests: PASS');
