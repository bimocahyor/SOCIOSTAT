'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const jsDir = path.join(__dirname, '..', 'js');
const context = { console, Math, Number, Set, Object, Array, String, Date };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(jsDir,'statistics-core.js'),'utf8')+
  '\nglobalThis.__Stats = Stats;',context);
context.Stats=context.__Stats;
vm.runInContext(fs.readFileSync(path.join(jsDir,'statistical-procedures.js'),'utf8')+
  '\nglobalThis.__StatProcs = StatProcs;',context);
const procedures=context.__StatProcs;

const dataset={
  name:'Point-biserial test',
  variables:[
    {name:'membership',type:'string',measurementLevel:'nominal'},
    {name:'gpa',type:'numeric',measurementLevel:'scale'},
    {name:'three_groups',type:'string',measurementLevel:'nominal'},
    {name:'rank_score',type:'numeric',measurementLevel:'ordinal'},
    {name:'binary_code',type:'numeric',measurementLevel:'nominal'}
  ],
  cases:[
    {membership:'Tidak ikut',gpa:2.1,three_groups:'A',rank_score:1,binary_code:0},
    {membership:'Tidak ikut',gpa:2.4,three_groups:'B',rank_score:2,binary_code:0},
    {membership:'Tidak ikut',gpa:2.7,three_groups:'C',rank_score:3,binary_code:0},
    {membership:'Ikut',gpa:3.2,three_groups:'A',rank_score:3,binary_code:1},
    {membership:'Ikut',gpa:3.5,three_groups:'B',rank_score:4,binary_code:1},
    {membership:'Ikut',gpa:3.8,three_groups:'C',rank_score:5,binary_code:1},
    {membership:'Ikut',gpa:null,three_groups:'A',rank_score:4,binary_code:1},
    {membership:null,gpa:3.0,three_groups:'B',rank_score:3,binary_code:null}
  ]
};
const original=JSON.stringify(dataset);

function run(binaryVariable,oneValue,numericVariable='gpa'){
  return procedures.runProcedure('correlation',dataset,{
    variables:[binaryVariable,numericVariable],
    method:'point_biserial',
    binary_variable:binaryVariable,
    numeric_variable:numericVariable,
    binary_one_value:oneValue
  });
}

const positive=run('membership','Ikut');
assert.equal(positive.status,'complete',positive.error?.message);
const p=positive.result.point_biserial;
assert.equal(p.binary_variable,'membership');
assert.equal(p.numeric_variable,'gpa');
assert.equal(p.code_0_value,'Tidak ikut');
assert.equal(p.code_1_value,'Ikut');
assert.equal(p.code_0_n,3);
assert.equal(p.code_1_n,3);
assert.ok(p.code_1_mean>p.code_0_mean);
assert.ok(p.coefficient>0,'coding the higher-GPA category as 1 should yield a positive coefficient');
assert.ok(p.p>=0&&p.p<=1);
assert.equal(positive.result.correlation_matrix.membership.gpa,p.coefficient);
assert.equal(positive.result.correlation_matrix.gpa.membership,p.coefficient);

const reverse=run('membership','Tidak ikut');
assert.equal(reverse.status,'complete',reverse.error?.message);
assert.ok(reverse.result.point_biserial.coefficient<0,
  'reversing the 0/1 category coding must reverse the coefficient sign');
assert.ok(Math.abs(reverse.result.point_biserial.coefficient+p.coefficient)<1e-10);

const numericNominal=run('binary_code',1);
assert.equal(numericNominal.status,'complete',numericNominal.error?.message);
assert.equal(numericNominal.result.point_biserial.code_1_value,1);

const invalidNumeric=run('membership','Ikut','rank_score');
assert.equal(invalidNumeric.status,'error');
assert.equal(invalidNumeric.error.error_code,'INVALID_OUTCOME',
  'point-biserial must reject ordinal outcome instead of treating it as scale');

const invalidBinary=procedures.runProcedure('correlation',dataset,{
  variables:['three_groups','gpa'],method:'point_biserial',
  binary_variable:'three_groups',numeric_variable:'gpa',binary_one_value:'A'
});
assert.equal(invalidBinary.status,'error');
assert.equal(invalidBinary.error.error_code,'INVALID_BINARY_LEVELS',
  'point-biserial must reject nominal variables with more than two observed categories');

const invalidSelection=procedures.runProcedure('correlation',dataset,{
  variables:['membership','gpa'],method:'point_biserial',
  binary_variable:'membership',numeric_variable:'gpa',binary_one_value:'Unknown'
});
assert.equal(invalidSelection.status,'error');
assert.equal(invalidSelection.error.error_code,'INVALID_BINARY_CODE');

assert.equal(JSON.stringify(dataset),original,
  'point-biserial internal dummy coding must never mutate the source dataset');

console.log('SOCIOSTAT point-biserial procedure tests: PASS');
