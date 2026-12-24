'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class MockNode {
  constructor(tag,text=''){
    this.tagName=String(tag).toUpperCase();
    this.children=[];
    this.attributes={};
    this.style={};
    this.listeners={};
    this.parentNode=null;
    this.className='';
    this.value='';
    this.disabled=false;
    this._text=String(text);
    this._html='';
    this.classList={
      add:(...names)=>{const set=new Set(this.className.split(/\s+/).filter(Boolean));names.forEach(name=>set.add(name));this.className=[...set].join(' ');},
      remove:(...names)=>{const set=new Set(this.className.split(/\s+/).filter(Boolean));names.forEach(name=>set.delete(name));this.className=[...set].join(' ');},
      contains:name=>this.className.split(/\s+/).includes(name),
      toggle:(name,force)=>{const on=force===undefined?!this.classList.contains(name):!!force;if(on)this.classList.add(name);else this.classList.remove(name);return on;}
    };
  }
  set innerHTML(value){this._html=String(value);if(value==='')this.children=[];}
  get innerHTML(){return this._html;}
  set textContent(value){this._text=String(value);this.children=[];}
  get textContent(){return this._text+this.children.map(child=>child.textContent).join('');}
  setAttribute(key,value){this.attributes[key]=String(value);if(key==='class')this.className=String(value);if(key==='value')this.value=String(value);if(key==='disabled')this.disabled=true;}
  getAttribute(key){return this.attributes[key]??null;}
  appendChild(node){this.children.push(node);node.parentNode=this;return node;}
  append(...nodes){nodes.forEach(node=>{if(node!=null)this.appendChild(node);});}
  addEventListener(type,callback){(this.listeners[type] ||= []).push(callback);}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(child=>child!==this);this.parentNode=null;}}
  dispatch(type){(this.listeners[type]||[]).forEach(callback=>callback({target:this}));}
  click(){this.dispatch('click');}
  focus(){}
  scrollIntoView(){}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  querySelectorAll(selector){
    const results=[];
    const matches=node=>{
      if(selector.startsWith('.'))return node.className.split(/\s+/).includes(selector.slice(1));
      if(selector.startsWith('#'))return node.attributes.id===selector.slice(1);
      if(selector.startsWith('[')){
        const match=selector.match(/^\[([^=]+)="([^"]+)"\]$/);
        return match?node.attributes[match[1]]===match[2]:false;
      }
      return node.tagName.toLowerCase()===selector.toLowerCase();
    };
    const visit=node=>node.children.forEach(child=>{if(matches(child))results.push(child);visit(child);});
    visit(this);
    return results;
  }
}

const document={
  body:new MockNode('body'),
  createElement:tag=>new MockNode(tag),
  createTextNode:value=>new MockNode('#text',value),
  getElementById:id=>document.body.querySelectorAll('*').find(node=>node.attributes.id===id)||null
};

function el(tag,attrs={},...children){
  const node=document.createElement(tag);
  Object.entries(attrs).forEach(([key,value])=>{
    if(key==='class')node.className=value;
    else if(key==='style'&&typeof value==='object')Object.assign(node.style,value);
    else if(key.startsWith('on')&&typeof value==='function')node.addEventListener(key.slice(2).toLowerCase(),value);
    else node.setAttribute(key,value);
  });
  children.forEach(child=>{
    if(child==null)return;
    if(typeof child==='string'||typeof child==='number')node.appendChild(document.createTextNode(child));
    else if(child instanceof MockNode)node.appendChild(child);
    else if(Array.isArray(child))child.forEach(item=>{if(item instanceof MockNode)node.appendChild(item);});
  });
  return node;
}

const jsDir=path.join(__dirname,'..','js');
const language={value:'id'};
const dataset={
  name:'Advisor UI dataset',
  variables:[
    {name:'age',type:'numeric',measurementLevel:'scale'},
    {name:'income',type:'numeric',measurementLevel:'scale'},
    {name:'gender',type:'string',measurementLevel:'nominal'}
  ],
  cases:[
    {age:20,income:30,gender:'A'},
    {age:22,income:35,gender:'B'},
    {age:24,income:39,gender:'A'},
    {age:26,income:43,gender:'B'},
    {age:28,income:47,gender:'A'},
    {age:30,income:51,gender:'B'},
    {age:32,income:54,gender:'A'},
    {age:34,income:59,gender:'B'},
    {age:36,income:61,gender:'A'},
    {age:38,income:65,gender:'B'},
    {age:40,income:69,gender:'A'},
    {age:42,income:73,gender:'B'}
  ]
};
const opened=[];
let activeDataset=dataset;
const context={
  document,el,console,Intl,Date,URL,Blob,
  I18N:{getLang:()=>language.value},
  AppState:{get:key=>key==='activeDataset'?activeDataset:null},
  App:{navigate(){}},
  AnalysisDialogs:{
    openCorrelation:(method,variables)=>opened.push({method,variables}),
    openPointBiserial:(binaryVariable,numericVariable,oneValue)=>opened.push({method:'point_biserial',binaryVariable,numericVariable,oneValue}),
    openDescriptives:variables=>opened.push({method:'descriptives',variables}),
    openFrequencies:variables=>opened.push({method:'frequencies',variables})
  },
  notify(){},
  setTimeout
};
vm.createContext(context);
for(const file of ['data-type-converter.js','data-quality.js','analysis-eligibility.js']){
  vm.runInContext(fs.readFileSync(path.join(jsDir,file),'utf8'),context);
}
vm.runInContext(fs.readFileSync(path.join(jsDir,'research-intelligence.js'),'utf8')+
  '\nglobalThis.__ResearchIntelligence = ResearchIntelligence;',context);
context.ResearchIntelligence=context.__ResearchIntelligence;
vm.runInContext(fs.readFileSync(path.join(jsDir,'research-guide.js'),'utf8')+
  '\nglobalThis.__ResearchGuide = ResearchGuide;',context);
context.ResearchGuide=context.__ResearchGuide;

(async()=>{
  context.ResearchGuide.open();
  let overlay=document.body.querySelector('.advisor-overlay');
  assert.ok(overlay,'advisor modal should open');
  assert.ok(overlay.textContent.includes('Kecerdasan Penelitian & Analisis'),
    'Indonesian advisor title should be visible');

  const statement=overlay.querySelector('.advisor-statement');
  statement.value='Apakah umur berhubungan dengan pendapatan?';
  const continueButton=overlay.querySelector('.advisor-open');
  continueButton.click();

  overlay=document.body.querySelector('.advisor-overlay');
  assert.ok(overlay.textContent.includes('Konfirmasi rancangan penelitian'),
    'advisor should move to structured design confirmation');

  const xSelect=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Variabel X');
  const ySelect=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Variabel Y');
  const shapeSelect=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Bentuk hubungan yang diperkirakan');
  assert.ok(xSelect&&ySelect&&shapeSelect,'relationship variable and shape selectors should render');
  xSelect.value='age';xSelect.dispatch('change');
  ySelect.value='income';ySelect.dispatch('change');
  shapeSelect.value='linear';shapeSelect.dispatch('change');

  const assessButton=overlay.querySelectorAll('.advisor-open').slice(-1)[0];
  assessButton.click();
  overlay=document.body.querySelector('.advisor-overlay');
  assert.ok(overlay.textContent.includes('Korelasi Pearson'),'Pearson should be recommended for the confirmed linear numeric example');
  assert.ok(overlay.textContent.includes('12 kasus lengkap'),'complete-case count should be visible');

  const methodCard=overlay.querySelector('.advisor-method-card');
  assert.ok(methodCard,'primary recommendation card should render');
  const useButton=methodCard.querySelector('.advisor-open');
  useButton.click();
  assert.equal(opened.length,1,'the recommended procedure dialog should be invoked');
  assert.equal(opened[0].method,'pearson');
  assert.deepEqual(Array.from(opened[0].variables),['age','income'],
    'the recommended variable selections should be passed into the procedure dialog');

  context.ResearchGuide.open();
  overlay=document.body.querySelector('.advisor-overlay');
  const binaryStatement=overlay.querySelector('.advisor-statement');
  binaryStatement.value='Apakah keikutsertaan organisasi kampus berhubungan dengan IPK?';
  overlay.querySelector('.advisor-open').click();
  overlay=document.body.querySelector('.advisor-overlay');
  const binaryX=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Variabel X');
  const numericY=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Variabel Y');
  assert.ok(binaryX&&numericY,'binary and numeric variables should be selectable for a relationship');
  binaryX.value='gender';binaryX.dispatch('change');
  numericY.value='income';numericY.dispatch('change');
  overlay.querySelectorAll('.advisor-open').slice(-1)[0].click();
  overlay=document.body.querySelector('.advisor-overlay');
  assert.ok(overlay.textContent.includes('Korelasi Point-Biserial'),
    'a text-coded binary variable and numeric scale variable should recommend point-biserial');
  overlay.querySelector('.advisor-method-card').querySelector('.advisor-open').click();
  assert.equal(opened.length,2,'point-biserial recommendation should open its dedicated analysis dialog');
  assert.equal(opened[1].method,'point_biserial');
  assert.equal(opened[1].binaryVariable,'gender');
  assert.equal(opened[1].numericVariable,'income');
  assert.equal(opened[1].oneValue,'B',
    'the selected category for code 1 should be carried to the dialog');

  // Manual mode: default numeric choices and the default "unsure" shape
  // must already exist in the form model even when the user leaves them untouched.
  activeDataset=null;
  context.ResearchGuide.open();
  overlay=document.body.querySelector('.advisor-overlay');
  overlay.querySelector('.advisor-statement').value='Hubungan antara umur dan pendapatan';
  overlay.querySelector('.advisor-open').click();
  overlay=document.body.querySelector('.advisor-overlay');
  const manualX=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Tingkat pengukuran X');
  const manualY=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Tingkat pengukuran Y');
  const manualShape=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Bentuk hubungan yang diperkirakan');
  assert.equal(manualX.value,'numeric');
  assert.equal(manualY.value,'numeric');
  assert.equal(manualShape.value,'unsure');
  overlay.querySelectorAll('.advisor-open').slice(-1)[0].click();
  overlay=document.body.querySelector('.advisor-overlay');
  assert.ok(overlay.textContent.includes('Korelasi Pearson'),
    'untouched default numeric X, numeric Y, and unsure relationship shape should be assessed');

  // Choosing a non-default X while leaving the default numeric Y untouched
  // must preserve the X selection and still read Y correctly.
  context.ResearchGuide.open();
  overlay=document.body.querySelector('.advisor-overlay');
  overlay.querySelector('.advisor-statement').value='Hubungan keikutsertaan organisasi dan IPK';
  overlay.querySelector('.advisor-open').click();
  overlay=document.body.querySelector('.advisor-overlay');
  const binaryXKind=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Tingkat pengukuran X');
  const untouchedNumericY=overlay.querySelectorAll('select').find(node=>node.getAttribute('aria-label')==='Tingkat pengukuran Y');
  binaryXKind.value='binary';binaryXKind.dispatch('change');
  assert.equal(untouchedNumericY.value,'numeric');
  overlay.querySelectorAll('.advisor-open').slice(-1)[0].click();
  overlay=document.body.querySelector('.advisor-overlay');
  assert.ok(overlay.textContent.includes('Korelasi Point-Biserial'),
    'manual binary X and untouched default numeric Y should recommend point-biserial');

  language.value='en';
  context.ResearchGuide.open();
  overlay=document.body.querySelector('.advisor-overlay');
  assert.ok(overlay.textContent.includes('Research & Analysis Intelligence'),
    'English advisor title should render');
  console.log('SOCIOSTAT research guide UI tests: PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
