'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const jsDir = path.join(__dirname, '..', 'js');
const context = { console, Intl, Date, setTimeout, clearTimeout };
vm.createContext(context);

vm.runInContext(fs.readFileSync(path.join(jsDir,'data-type-converter.js'),'utf8')+
  '\nglobalThis.__DataTypeConverter = DataTypeConverter;',context);
vm.runInContext(fs.readFileSync(path.join(jsDir,'data-quality.js'),'utf8')+
  '\nglobalThis.__DataQuality = DataQuality;',context);
context.DataTypeConverter=context.__DataTypeConverter;
context.DataQuality=context.__DataQuality;
vm.runInContext(fs.readFileSync(path.join(jsDir,'analysis-eligibility.js'),'utf8')+
  '\nglobalThis.__AnalysisEligibility = AnalysisEligibility;',context);
context.AnalysisEligibility=context.__AnalysisEligibility;
vm.runInContext(fs.readFileSync(path.join(jsDir,'research-intelligence.js'),'utf8')+
  '\nglobalThis.__ResearchIntelligence = ResearchIntelligence;',context);
vm.runInContext(fs.readFileSync(path.join(jsDir,'research-guide.js'),'utf8')+
  '\nglobalThis.__ResearchGuide = ResearchGuide;',context);

const intelligence=context.__ResearchIntelligence;
const guide=context.__ResearchGuide;

function makeDataset(){
  const variables=[
    {name:'age',type:'numeric',measurementLevel:'scale'},
    {name:'income',type:'numeric',measurementLevel:'scale'},
    {name:'attitude',type:'numeric',measurementLevel:'ordinal'},
    {name:'attitude2',type:'numeric',measurementLevel:'ordinal'},
    {name:'likert1',type:'numeric',measurementLevel:'ordinal'},
    {name:'likert2',type:'numeric',measurementLevel:'ordinal'},
    {name:'likert3',type:'numeric',measurementLevel:'ordinal'},
    {name:'pre',type:'numeric',measurementLevel:'scale'},
    {name:'post',type:'numeric',measurementLevel:'scale'},
    {name:'follow',type:'numeric',measurementLevel:'scale'},
    {name:'gender',type:'string',measurementLevel:'nominal'},
    {name:'membership',type:'string',measurementLevel:'nominal'},
    {name:'group',type:'string',measurementLevel:'nominal'},
    {name:'group3',type:'string',measurementLevel:'nominal'},
    {name:'y',type:'numeric',measurementLevel:'scale'},
    {name:'ybin',type:'numeric',measurementLevel:'nominal'},
    {name:'ybin12',type:'numeric',measurementLevel:'nominal'},
    {name:'nominal_code',type:'numeric',measurementLevel:'nominal'},
    {name:'region',type:'string',measurementLevel:'nominal'},
    {name:'time',type:'numeric',measurementLevel:'scale'},
    {name:'event',type:'numeric',measurementLevel:'nominal'},
    {name:'item1',type:'numeric',measurementLevel:'scale'},
    {name:'item2',type:'numeric',measurementLevel:'scale'},
    {name:'item3',type:'numeric',measurementLevel:'scale'},
    {name:'x',type:'numeric',measurementLevel:'scale'},
    {name:'x2',type:'numeric',measurementLevel:'scale'},
    {name:'y3cat',type:'string',measurementLevel:'nominal'}
  ];
  const cases=Array.from({length:12},(_,index)=>{
    const group=index%2===0?'Group A':'Group B';
    const group3=['North','South','East'][index%3];
    const age=20+index;
    return {
      age,
      income:index===11?'not-a-number':28000+index*1250,
      attitude:(index%5)+1,
      attitude2:((index+1)%5)+1,
      likert1:(index%5)+1,
      likert2:((index+1)%5)+1,
      likert3:((index+2)%5)+1,
      pre:10+index,
      post:12+index+(index%2),
      follow:13+index,
      gender:index%2===0?'Female':'Male',
      membership:index%2===0?'Ikut':'Tidak ikut',
      group,
      group3,
      y:5+(2.1*age)+(index%3),
      ybin:index%2,
      ybin12:index%2?2:1,
      nominal_code:index%2,
      region:index%2===0?'Urban':'Rural',
      time:2+index,
      event:index%3===0?0:1,
      item1:2+(index%4),
      item2:3+(index%4),
      item3:4+(index%4),
      x:index+1,
      x2:(index*index)%9,
      y3cat:['Low','Medium','High'][index%3]
    };
  });
  cases[10].income=null;
  return {name:'Research Intelligence Test',variables,cases};
}

const dataset=makeDataset();
const sourceBefore=JSON.stringify(dataset);
const profile=intelligence.profileDataset(dataset);
assert.equal(profile.available,true);
assert.equal(profile.variables.find(v=>v.name==='ybin').kind,'binary',
  'numeric nominal variable with exactly two values should be profiled as binary');
assert.equal(profile.variables.find(v=>v.name==='membership').kind,'binary',
  'string nominal variable with exactly two values should be profiled as binary');
assert.equal(profile.variables.find(v=>v.name==='attitude').kind,'ordinal',
  'ordinal numeric variable must remain ordinal');
assert.equal(profile.variables.find(v=>v.name==='income').invalidNumeric,1,
  'invalid non-missing numeric text should be detected');
assert.equal(profile.variables.find(v=>v.name==='income').missing,1,
  'system missing should be counted independently of invalid numeric text');
assert.equal(profile.variables.find(v=>v.name==='group').levels[0].value,'Group A',
  'observed category values should be retained for pre-filling grouping inputs');

function assess(input){return intelligence.assess(input,dataset);}
function expectPrimary(name,result,id){
  assert.equal(result.primary&&result.primary.id,id,name+' should recommend '+id+'. Issues: '+result.issues.map(x=>x.en).join('; '));
  assert.equal(result.status==='blocked',false,name+' should not be blocked.');
}

expectPrimary('numeric description',assess({goal:'describe',variables:{target:'age'}}),'descriptives');
expectPrimary('categorical description',assess({goal:'describe',variables:{target:'gender'}}),'frequencies');

const pearson=assess({goal:'relationship',relationshipPattern:'linear',variables:{x:'age',y:'income'}});
expectPrimary('linear numeric relationship',pearson,'pearson');
assert.equal(pearson.primary.parameters.method,'pearson');
assert.ok(pearson.alternatives.some(x=>x.id==='spearman'));

const spearman=assess({goal:'relationship',relationshipPattern:'monotonic',variables:{x:'age',y:'attitude'}});
expectPrimary('ordinal relationship',spearman,'spearman');
assert.ok(spearman.alternatives.some(x=>x.id==='kendall'));
assert.ok(!spearman.alternatives.some(x=>x.id==='pearson'),
  'Pearson must not be presented as an automatic alternative when an ordinal variable is selected');

const categorical=assess({goal:'relationship',variables:{x:'gender',y:'region'}});
expectPrimary('categorical association',categorical,'crosstabs');

const mixedRelationship=assess({goal:'relationship',relationshipPattern:'unsure',variables:{x:'membership',y:'y'}});
expectPrimary('binary text category and numeric-scale outcome',mixedRelationship,'point_biserial');
assert.equal(mixedRelationship.primary.parameters.binary_variable,'membership');
assert.equal(mixedRelationship.primary.parameters.numeric_variable,'y');
const reversedPointBiserial=assess({goal:'relationship',variables:{x:'y',y:'membership'}});
expectPrimary('numeric-scale and binary text category in reversed order',reversedPointBiserial,'point_biserial');
const numericBinaryPointBiserial=assess({goal:'relationship',variables:{x:'nominal_code',y:'y'}});
expectPrimary('numeric-coded nominal binary and scale outcome',numericBinaryPointBiserial,'point_biserial');
const binaryOrdinal=assess({goal:'relationship',variables:{x:'membership',y:'attitude'}});
expectPrimary('binary categories and numeric ordinal outcome',binaryOrdinal,'mannwhitney');
const threeGroupAssociation=assess({goal:'relationship',variables:{x:'group3',y:'y'}});
expectPrimary('three-category predictor and numeric outcome',threeGroupAssociation,'anova_oneway');
assert.ok(threeGroupAssociation.alternatives.some(item=>item.id==='kruskalwallis'));
const threeGroupOrdinal=assess({goal:'relationship',variables:{x:'group3',y:'attitude'}});
expectPrimary('three-category predictor and ordinal numeric outcome',threeGroupOrdinal,'kruskalwallis');
const stringBinaryPair=assess({goal:'relationship',variables:{x:'gender',y:'region'}});
expectPrimary('two binary categorical variables',stringBinaryPair,'crosstabs');
const manualPointBiserial=intelligence.assess({goal:'relationship',manual:{xKind:'binary',yKind:'numeric'}},null);
assert.equal(manualPointBiserial.primary&&manualPointBiserial.primary.id,'point_biserial');
assert.equal(manualPointBiserial.status,'needs-input');

const independentT=assess({goal:'compare',comparisonDesign:'independent',variables:{outcome:'y',group:'group'}});
expectPrimary('two independent groups',independentT,'independent_t');
assert.equal(independentT.primary.parameters.group1,'Group A',
  'the actual first observed group value should be passed to the t-test');
assert.equal(independentT.primary.parameters.group2,'Group B',
  'the actual second observed group value should be passed to the t-test');

const rankGroups=assess({goal:'compare',comparisonDesign:'independent',groupCount:'threeplus',
  distribution:'ordinal_or_skewed',variables:{outcome:'y',group:'group3'}});
expectPrimary('three independent skewed groups',rankGroups,'kruskalwallis');
assert.ok(rankGroups.alternatives.some(x=>x.id==='anova_oneway'));

const ordinalGroups=assess({goal:'compare',comparisonDesign:'independent',variables:{outcome:'attitude',group:'group'}});
expectPrimary('ordinal outcome across two groups',ordinalGroups,'mannwhitney');
assert.equal(ordinalGroups.alternatives.length,0,'ordinal outcome must not offer a mean-comparison t-test as an alternative');

const paired=assess({goal:'compare',comparisonDesign:'paired',variables:{measurements:['pre','post']}});
expectPrimary('paired numeric measurements',paired,'paired_t');
const pairedRank=assess({goal:'compare',comparisonDesign:'paired',variables:{measurements:['attitude','attitude2']}});
expectPrimary('paired rank measurements',pairedRank,'wilcoxon');

const repeated=assess({goal:'compare',comparisonDesign:'repeated',variables:{measurements:['pre','post','follow']}});
expectPrimary('three repeated measurements',repeated,'friedman');

const binaryGroups=assess({goal:'compare',comparisonDesign:'independent',variables:{outcome:'ybin',group:'gender'}});
expectPrimary('binary outcome versus binary string grouping variable',binaryGroups,'crosstabs');
const binaryGroupComparison=assess({goal:'compare',comparisonDesign:'independent',variables:{outcome:'y',group:'membership'}});
expectPrimary('numeric outcome versus binary string grouping variable',binaryGroupComparison,'independent_t');

const linear=assess({goal:'effect',effectAim:'association',variables:{outcome:'y',predictors:['age','x']}});
expectPrimary('numeric outcome model',linear,'linear_regression');

const logistic=assess({goal:'effect',effectAim:'association',variables:{outcome:'ybin',predictors:['age','x']}});
expectPrimary('binary logistic model',logistic,'logistic_regression');

const logisticWithBinaryPredictor=assess({goal:'effect',variables:{outcome:'ybin',predictors:['nominal_code']}});
expectPrimary('logistic model with numeric 0/1 predictor',logisticWithBinaryPredictor,'logistic_regression');

const invalidBinaryCoding=assess({goal:'effect',variables:{outcome:'ybin12',predictors:['age']}});
assert.equal(invalidBinaryCoding.primary,null,'binary outcome coded 1/2 must not be silently treated as 0/1');
assert.ok(invalidBinaryCoding.issues.some(item=>/0\/1/.test(item.en)));

const categoricalEffect=assess({goal:'effect',variables:{outcome:'y',predictors:['group3']}});
expectPrimary('numeric outcome with three-category predictor',categoricalEffect,'anova_oneway');
const categoricalEffectRank=assess({goal:'effect',distribution:'ordinal_or_skewed',variables:{outcome:'y',predictors:['group3']}});
expectPrimary('skewed numeric outcome with three-category predictor',categoricalEffectRank,'kruskalwallis');

const binaryStringEffect=assess({goal:'effect',variables:{outcome:'y',predictors:['membership']}});
expectPrimary('numeric outcome with binary string predictor',binaryStringEffect,'independent_t');
assert.ok(binaryStringEffect.cautions.some(item=>/does not adjust|tidak mengendalikan/i.test(item.en+' '+item.id)));
const binaryStringCrosstab=assess({goal:'effect',variables:{outcome:'ybin',predictors:['membership']}});
expectPrimary('binary outcome and binary text predictor',binaryStringCrosstab,'crosstabs');

const causal=assess({goal:'effect',effectAim:'causal',causalDesign:'observational',
  variables:{outcome:'y',predictors:['age','x']}});
expectPrimary('observational causal-language model',causal,'linear_regression');
assert.ok(causal.cautions.some(x=>/observational|kausal/i.test(x.en+' '+x.id)),
  'causal wording must trigger a limitation statement');

const unsupportedNominal=assess({goal:'effect',variables:{outcome:'y3cat',predictors:['age']}});
assert.equal(unsupportedNominal.primary,null,
  'multinomial outcome must not be silently sent to binary logistic regression');
assert.ok(unsupportedNominal.issues.length>0);

const reliability=assess({goal:'reliability',variables:{items:['item1','item2','item3']}});
expectPrimary('scale reliability',reliability,'reliability');
const ordinalReliability=assess({goal:'reliability',variables:{items:['likert1','likert2','likert3']}});
expectPrimary('ordinal Likert reliability',ordinalReliability,'reliability');
assert.ok(ordinalReliability.cautions.some(item=>/ordinal/i.test(item.en)),
  'ordinal scale items must carry an explicit numeric-alpha limitation');
const factor=assess({goal:'factor',variables:{items:['item1','item2','item3']}});
expectPrimary('exploratory factor analysis',factor,'factor_analysis');
assert.equal(factor.primary.parameters.extraction,'paf');
const ordinalFactor=assess({goal:'factor',variables:{items:['likert1','likert2','likert3']}});
expectPrimary('ordinal Likert factor analysis',ordinalFactor,'factor_analysis');
assert.ok(ordinalFactor.cautions.some(item=>/polychoric/i.test(item.en)),
  'ordinal factor indicators must disclose that polychoric factor analysis is unavailable');
const cluster=assess({goal:'cluster',variables:{items:['age','income']},manual:{clusterCount:2}});
expectPrimary('numeric clustering',cluster,'kmeans');
assert.equal(cluster.primary.parameters.k,2);
const survival=assess({goal:'survival',variables:{time:'time',event:'event'}});
expectPrimary('time-to-event data',survival,'kaplan_meier');

const oneSample=assess({goal:'compare',comparisonDesign:'one_sample',referenceValue:'25',
  variables:{outcome:'age'}});
expectPrimary('one-sample comparison',oneSample,'one_sample_t');
assert.equal(oneSample.primary.parameters.referenceValue,25);

const invalidDesign=assess({goal:'compare',comparisonDesign:'paired',variables:{measurements:['pre','pre']}});
assert.equal(invalidDesign.primary,null,'the same variable must not be accepted as a pair of measurements');
assert.ok(invalidDesign.issues.length>0);

const complete=intelligence.getCompleteCaseCount(dataset,['age','income'],['age','income']);
assert.equal(complete,10,'complete cases must exclude missing and invalid numeric values');

const manualDescription=intelligence.assess({goal:'describe',manual:{targetKind:'numeric'}},null);
assert.equal(manualDescription.primary&&manualDescription.primary.id,'descriptives');
assert.equal(manualDescription.status,'needs-input',
  'method logic without a dataset must not be presented as analysis-ready');

const manualLogistic=intelligence.assess({goal:'effect',effectAim:'association',
  manual:{outcomeKind:'binary',binaryCoding:'zero_one',predictorKind:'numeric',predictorCount:2}},null);
assert.equal(manualLogistic.primary&&manualLogistic.primary.id,'logistic_regression');

const manualCategoricalPredictor=intelligence.assess({goal:'effect',effectAim:'association',manual:{outcomeKind:'numeric',predictorKind:'categorical',predictorCount:1,groupCount:'threeplus'}},null);
assert.equal(manualCategoricalPredictor.primary&&manualCategoricalPredictor.primary.id,'anova_oneway',
  'manual design mode should distinguish numeric outcomes with categorical multi-group predictors');
const manualReliability=intelligence.assess({goal:'reliability',manual:{itemCount:4}},null);
assert.equal(manualReliability.primary&&manualReliability.primary.id,'reliability');

const textClue=guide.detectGoal('Pengaruh pendapatan terhadap keputusan pembelian');
assert.equal(textClue,'effect','keywords may suggest a goal but the structured questions decide the method');
assert.equal(guide.detectOutcome('Pengaruh pendapatan terhadap keputusan pembelian'),null,
  'the advisor must not invent an outcome measurement level from ambiguous text');

assert.equal(JSON.stringify(dataset),sourceBefore,'profiling and assessment must not mutate the source dataset');

console.log('SOCIOSTAT research intelligence tests: PASS');
