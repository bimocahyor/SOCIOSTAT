'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let clock = 1_800_000_000_000;
class FakeDate extends Date {
  static now() { return clock; }
}
const values = new Map();
const localStorage = {
  getItem:key => values.has(key)?values.get(key):null,
  setItem:(key,value)=>values.set(key,String(value))
};
const scheduled = new Map();
let timerId = 0;
const context = {
  Date:FakeDate,
  Math,
  JSON,
  Number,
  String,
  localStorage,
  setTimeout:(callback,delay)=>{
    const id=++timerId;
    scheduled.set(id,{callback,delay});
    return id;
  },
  clearTimeout:id=>scheduled.delete(id)
};
vm.createContext(context);
const source=fs.readFileSync(path.join(__dirname,'..','js','home-tagline.js'),'utf8');
vm.runInContext(source+'\nglobalThis.__HomeTagline = HomeTagline;',context);
const tagline=context.__HomeTagline;

const classes=new Set();
const heading={
  textContent:'',
  isConnected:true,
  classList:{
    add:name=>classes.add(name),
    remove:name=>classes.delete(name)
  }
};

tagline.mount(heading,true,false);
assert.equal(heading.textContent,'Data tertata. Analisis terarah. Temuan bermakna.',
  'first-time Indonesian visitors should see the main research-focused line');

tagline.markAnalysisCompleted();
tagline.mount(heading,true,false);
assert.equal(heading.textContent,'Siapkan data, pilih metode, pahami hasil.',
  'a completed analysis should advance the homepage line on the next home visit');

clock += 30 * 60 * 1000;
tagline.mount(heading,true,false);
assert.equal(heading.textContent,'Dari data mentah menuju temuan yang dapat dijelaskan.',
  'the line should rotate after 30 minutes');

tagline.mount(heading,false,false);
assert.equal(heading.textContent,'Turn raw data into findings you can explain.',
  'English visitors should receive the translated line at the same rotation position');

tagline.unmount(heading);
assert.equal(scheduled.size,0,'unmount should clear the active rotation timer');

console.log('SOCIOSTAT homepage tagline tests: PASS');
