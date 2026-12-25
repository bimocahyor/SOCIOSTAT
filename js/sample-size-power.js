/* SOCIOSTAT — Sample Size & Statistical Power Engine
 * Dependency: Stats (statistics-core.js)
 * Browser-first calculations with documented design assumptions.
 */
const SampleSizePower=(()=>{
  const TESTS=[
    {value:"one_sample_mean",labelEn:"One-sample mean (t test)",labelId:"Rata-rata satu sampel (uji t)"},
    {value:"paired_mean",labelEn:"Paired mean (paired t test)",labelId:"Rata-rata berpasangan (uji t berpasangan)"},
    {value:"independent_means",labelEn:"Two independent means (equal groups)",labelId:"Dua rata-rata independen (kelompok sama)"},
    {value:"correlation",labelEn:"Pearson correlation",labelId:"Korelasi Pearson"},
    {value:"one_proportion",labelEn:"One proportion (one-sample z test)",labelId:"Satu proporsi (uji z satu sampel)"},
    {value:"two_proportions",labelEn:"Two independent proportions (equal groups)",labelId:"Dua proporsi independen (kelompok sama)"},
    {value:"one_way_anova",labelEn:"One-way ANOVA (balanced groups)",labelId:"ANOVA satu arah (kelompok seimbang)"},
    {value:"multiple_regression",labelEn:"Multiple linear regression (overall model F test)",labelId:"Regresi linear berganda (uji F model keseluruhan)"}
  ];
  const MAX_N=1000000;
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

  function normalQuantile(p){
    if(!(p>0&&p<1))return NaN;
    const a=[-39.6968302866538,220.946098424521,-275.928510446969,138.357751867269,-30.6647980661472,2.50662827745924];
    const b=[-54.4760987982241,161.585836858041,-155.698979859887,66.8013118877197,-13.2806815528857];
    const c=[-0.00778489400243029,-0.322396458041136,-2.40075827716184,-2.54973253934373,4.37466414146497,2.93816398269878];
    const d=[0.00778469570904146,0.32246712907004,2.445134137143,3.75440866190742];
    const low=.02425,high=1-low;let q,r;
    if(p<low){q=Math.sqrt(-2*Math.log(p));return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);}
    if(p>high)return -normalQuantile(1-p);
    q=p-.5;r=q*q;
    return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
  }
  function logGamma(z){
    const c=[676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
    if(!(z>0)||!Number.isFinite(z))return NaN;
    if(z<.5)return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-logGamma(1-z);
    z-=1;let x=.99999999999980993;
    for(let i=0;i<c.length;i++)x+=c[i]/(z+i+1);
    const t=z+c.length-.5;
    return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(x);
  }
  const normalCdf=x=>x===Infinity?1:(x===-Infinity?0:Stats.normCdf(x));

  // R = sqrt(Chi-square(df)/df); integrate E[Phi(x*R-delta)] by Simpson's rule.
  function noncentralTCdf(x,df,delta){
    if(!(df>0)||!Number.isFinite(delta))return NaN;
    if(x===Infinity)return 1;if(x===-Infinity)return 0;
    if(delta===0)return Stats.tCdf(x,df);
    const shape=df/2,upper=Math.sqrt((df+14*Math.sqrt(2*df)+100)/df);
    let steps=Math.max(800,Math.ceil(upper*Math.sqrt(df)*60));
    steps=Math.min(8000,steps);if(steps%2)steps++;
    function density(r){
      if(r<=0)return df===1?Math.sqrt(2/Math.PI):0;
      const v=df*r*r;
      return Math.exp(Math.log(2*df*r)+(shape-1)*Math.log(v/2)-v/2-logGamma(shape)-Math.log(2));
    }
    let numerator=0,denominator=0;const h=upper/steps;
    for(let i=0;i<=steps;i++){
      const r=i*h,w=(i===0||i===steps)?1:(i%2?4:2),d=density(r);
      denominator+=w*d;numerator+=w*d*normalCdf(x*r-delta);
    }
    return denominator>0?clamp(numerator/denominator,0,1):NaN;
  }
  function noncentralFCdf(x,df1,df2,lambda){
    if(!(df1>0)||!(df2>0)||lambda<0||Number.isNaN(x))return NaN;
    if(x<=0)return 0;if(x===Infinity)return 1;
    if(lambda<1e-10)return Stats.fCdf(x,df1,df2);
    const mean=lambda/2,spread=Math.sqrt(mean+1);
    const lo=Math.max(0,Math.floor(mean-10*spread-20));
    const hi=Math.ceil(mean+10*spread+20);
    if(hi-lo>30000)throw new Error("This effect-size and sample-size combination exceeds the numerical range of the ANOVA/regression power routine.");
    let sum=0,total=0;const logMean=Math.log(mean);
    for(let j=lo;j<=hi;j++){
      const weight=Math.exp(-mean+j*logMean-logGamma(j+1));
      if(weight<1e-16)continue;
      sum+=weight*Stats.fCdf(x*df1/(df1+2*j),df1+2*j,df2);total+=weight;
    }
    return total>0?clamp(sum/total,0,1):NaN;
  }
  function fQuantile(p,df1,df2){
    let lo=0,hi=1;
    while(Stats.fCdf(hi,df1,df2)<p&&hi<1e12)hi*=2;
    for(let i=0;i<100;i++){
      const mid=(lo+hi)/2;
      if(Stats.fCdf(mid,df1,df2)<p)lo=mid;else hi=mid;
      if(hi-lo<1e-10*Math.max(1,mid))break;
    }
    return (lo+hi)/2;
  }
  function normalPower(shift,sd,alpha,alternative){
    const critical=normalQuantile(alternative==="two"?1-alpha/2:1-alpha);
    if(alternative==="two")return clamp(normalCdf((-critical-shift)/sd)+1-normalCdf((critical-shift)/sd),0,1);
    if(alternative==="greater")return clamp(1-normalCdf((critical-shift)/sd),0,1);
    return clamp(normalCdf((-critical-shift)/sd),0,1);
  }
  function powerFor(type,n,o){
    if(!(n>=2)||!Number.isInteger(n))return NaN;
    const alt=type==="one_way_anova"||type==="multiple_regression"?"greater":o.alternative;
    if(["one_sample_mean","paired_mean","independent_means"].includes(type)){
      const df=type==="independent_means"?2*n-2:n-1;
      const critical=Stats.tPpf(alt==="two"?1-o.alpha/2:1-o.alpha,df);
      const delta=type==="independent_means"?o.d*Math.sqrt(n/2):o.d*Math.sqrt(n);
      if(alt==="two")return clamp(noncentralTCdf(-critical,df,delta)+1-noncentralTCdf(critical,df,delta),0,1);
      if(alt==="greater")return clamp(1-noncentralTCdf(critical,df,delta),0,1);
      return clamp(noncentralTCdf(-critical,df,delta),0,1);
    }
    if(type==="correlation")return n<=3?0:normalPower(Math.atanh(o.rho)*Math.sqrt(n-3),1,o.alpha,alt);
    if(type==="one_proportion"){
      const nullVariance=o.p0*(1-o.p0);
      return normalPower((o.p1-o.p0)*Math.sqrt(n/nullVariance),
        Math.sqrt(o.p1*(1-o.p1)/nullVariance),o.alpha,alt);
    }
    if(type==="two_proportions"){
      const pooled=(o.p1+o.p2)/2,nullVariance=2*pooled*(1-pooled);
      return normalPower((o.p1-o.p2)*Math.sqrt(n/nullVariance),
        Math.sqrt((o.p1*(1-o.p1)+o.p2*(1-o.p2))/nullVariance),o.alpha,alt);
    }
    if(type==="one_way_anova"){
      const total=n*o.groups,df1=o.groups-1,df2=total-o.groups;
      if(df2<=0)return 0;
      return clamp(1-noncentralFCdf(fQuantile(1-o.alpha,df1,df2),df1,df2,total*o.f*o.f),0,1);
    }
    if(type==="multiple_regression"){
      const df1=o.predictors,df2=n-o.predictors-1;
      if(df2<=0)return 0;
      return clamp(1-noncentralFCdf(fQuantile(1-o.alpha,df1,df2),df1,df2,n*o.f2),0,1);
    }
    return NaN;
  }
  function allocationGroups(type,o){
    if(type==="independent_means"||type==="two_proportions")return 2;
    return type==="one_way_anova"?o.groups:1;
  }
  function minimumN(type,o,target){
    const lowerBound=type==="correlation"?4:(type==="multiple_regression"?o.predictors+2:(type==="one_way_anova"?2:2));
    const zAlpha=normalQuantile(o.alternative==="two"&&type!=="one_way_anova"&&type!=="multiple_regression"?1-o.alpha/2:1-o.alpha);
    const zPower=normalQuantile(target),zSum=zAlpha+zPower;
    let start=lowerBound;
    if(["one_sample_mean","paired_mean"].includes(type))start=Math.ceil(zSum*zSum/(o.d*o.d));
    else if(type==="independent_means")start=Math.ceil(2*zSum*zSum/(o.d*o.d));
    else if(type==="correlation")start=Math.ceil(3+(zSum/Math.abs(Math.atanh(o.rho)))**2);
    else if(type==="one_proportion"){
      const a=zAlpha*Math.sqrt(o.p0*(1-o.p0))+zPower*Math.sqrt(o.p1*(1-o.p1));
      start=Math.ceil(a*a/((o.p1-o.p0)**2));
    }else if(type==="two_proportions"){
      const p=(o.p1+o.p2)/2,a=zAlpha*Math.sqrt(2*p*(1-p))+zPower*Math.sqrt(o.p1*(1-o.p1)+o.p2*(1-o.p2));
      start=Math.ceil(a*a/((o.p1-o.p2)**2));
    }else if(type==="one_way_anova")start=Math.max(2,Math.ceil((zSum/o.f)**2/o.groups));
    else if(type==="multiple_regression")start=Math.ceil(zSum*zSum/o.f2+o.predictors+1);
    let high=Math.max(lowerBound,Math.min(MAX_N,start));
    while(high<MAX_N&&powerFor(type,high,o)<target)high=Math.min(MAX_N,Math.max(high+1,Math.ceil(high*1.5)));
    if(powerFor(type,high,o)+1e-9<target)throw new Error("The required sample size exceeds the calculator limit of "+MAX_N.toLocaleString("en-US")+".");
    let low=lowerBound-1;
    while(low+1<high){
      const mid=Math.floor((low+high)/2);
      if(powerFor(type,mid,o)>=target)high=mid;else low=mid;
    }
    return high;
  }
  function validate(input){
    const errors=[],type=input.testType||"one_sample_mean",mode=input.mode||"sample_size";
    if(!TESTS.some(x=>x.value===type))errors.push("Choose a supported test family.");
    if(!["sample_size","power"].includes(mode))errors.push("Choose sample-size or power mode.");
    const alpha=Number(input.alpha == null ? 0.05 : input.alpha);
    const target=Number(input.targetPower == null ? 0.8 : input.targetPower);
    const alternative=["two","greater","less"].includes(input.alternative)?input.alternative:"two";
    const attrition=Number(input.attritionRate==null?0:input.attritionRate);
    if(!(alpha>0&&alpha<.5))errors.push("Alpha must be greater than 0 and less than 0.50.");
    if(mode==="sample_size"&&!(target>.5&&target<1))errors.push("Target power must be greater than 0.50 and less than 1.00.");
    if(!(attrition>=0&&attrition<.95))errors.push("Expected attrition must be between 0% and less than 95%.");
    const o={...input,testType:type,mode,alpha,targetPower:target,alternative,attritionRate:attrition};
    function positive(key,label,max){
      const v=Number(input[key]);if(!(Number.isFinite(v)&&v>0&&v<=max))errors.push(label+" must be greater than 0 and no greater than "+max+".");o[key]=v;
    }
    function probability(key,label){
      const v=Number(input[key]);if(!(Number.isFinite(v)&&v>0&&v<1))errors.push(label+" must be between 0 and 1, exclusive.");o[key]=v;
    }
    if(["one_sample_mean","paired_mean","independent_means"].includes(type)){
      const d=Number(input.d);o.d=d;
      if(!(Number.isFinite(d)&&Math.abs(d)>0&&Math.abs(d)<=10))errors.push("Cohen's d must be non-zero and no greater than 10 in absolute value.");
      if(alternative!=="two"&&Number.isFinite(d)&&d!==0&&Math.sign(d)!==(alternative==="greater"?1:-1))errors.push("The expected effect direction conflicts with the prespecified one-sided alternative.");
    }else if(type==="correlation"){
      o.rho=Number(input.rho);
      if(!(Number.isFinite(o.rho)&&Math.abs(o.rho)>0&&Math.abs(o.rho)<.999))errors.push("Expected Pearson correlation must be between -0.999 and 0.999, excluding 0.");
      if(alternative!=="two"&&Number.isFinite(o.rho)&&o.rho!==0&&Math.sign(o.rho)!==(alternative==="greater"?1:-1))errors.push("The expected correlation direction conflicts with the one-sided alternative.");
    }else if(type==="one_proportion"){
      probability("p0","Null proportion");probability("p1","Expected proportion");
      if(Number.isFinite(o.p0)&&Number.isFinite(o.p1)){
        if(Math.abs(o.p1-o.p0)<1e-9)errors.push("Expected proportion must differ from the null proportion.");
        if(alternative!=="two"&&Math.sign(o.p1-o.p0)!==(alternative==="greater"?1:-1))errors.push("The expected proportion direction conflicts with the one-sided alternative.");
      }
    }else if(type==="two_proportions"){
      probability("p1","Group 1 proportion");probability("p2","Group 2 proportion");
      if(Number.isFinite(o.p1)&&Number.isFinite(o.p2)){
        if(Math.abs(o.p1-o.p2)<1e-9)errors.push("The expected group proportions must differ.");
        if(alternative!=="two"&&Math.sign(o.p1-o.p2)!==(alternative==="greater"?1:-1))errors.push("The expected group difference conflicts with the one-sided alternative (Group 1 compared with Group 2).");
      }
    }else if(type==="one_way_anova"){
      positive("f","Cohen's f",5);o.groups=Number(input.groups);
      if(!Number.isInteger(o.groups)||o.groups<2||o.groups>100)errors.push("Number of ANOVA groups must be an integer from 2 to 100.");
    }else if(type==="multiple_regression"){
      positive("f2","Cohen's f-squared",5);o.predictors=Number(input.predictors);
      if(!Number.isInteger(o.predictors)||o.predictors<1||o.predictors>200)errors.push("Number of predictors must be an integer from 1 to 200.");
    }
    if(mode==="power"){
      o.sampleSizePerGroup=Number(input.sampleSizePerGroup);
      const min=type==="correlation"?4:(type==="multiple_regression"?o.predictors+2:2);
      if(!Number.isInteger(o.sampleSizePerGroup)||o.sampleSizePerGroup<min)errors.push("Analysed sample size must be an integer of at least "+min+".");
      if(o.sampleSizePerGroup>MAX_N)errors.push("Analysed sample size exceeds the calculator limit.");
    }
    return {errors,options:o};
  }
  function notesFor(type,o){
    const notes=[
      "Power is conditional on the entered effect size, alpha, alternative, and design; it is not a guarantee of statistical significance.",
      "No finite-population correction, clustering/design-effect adjustment, unequal allocation, multiple-testing correction, covariate adjustment, or complex-survey design is applied."
    ];
    if(type==="one_sample_mean")notes.push("Cohen's d = (population mean - null reference mean) / planning standard deviation.");
    if(type==="paired_mean")notes.push("Paired design uses Cohen's dz = mean paired difference / SD of paired differences.");
    if(type==="independent_means")notes.push("Assumes two independent groups with equal sample sizes and a pooled-variance t test. Cohen's d = (Group 1 mean - Group 2 mean) / common planning SD.");
    if(type==="correlation")notes.push("Uses Fisher's z approximation for Pearson correlation; this does not calculate power for Spearman or Kendall correlation.");
    if(type==="one_proportion")notes.push("Uses a normal approximation for a one-sample proportion test without continuity correction.");
    if(type==="two_proportions")notes.push("Assumes two independent groups with equal sample sizes and a normal approximation without continuity correction.");
    if(type==="one_way_anova")notes.push("Assumes a fixed-effects one-way ANOVA with balanced independent groups. Cohen's f = SD of group means / within-group SD.");
    if(type==="multiple_regression")notes.push("Tests the overall multiple-regression model against R-squared = 0. Cohen's f-squared = R-squared / (1 - R-squared); this is not a power calculation for an individual coefficient or an incremental R-squared test.");
    if(o.alternative!=="two"&&type!=="one_way_anova"&&type!=="multiple_regression")notes.push("The one-sided alternative is defined before observing the data and is compared as Group 1 / expected value relative to Group 2 / reference.");
    return notes;
  }
  function methodFor(type){
    if(["one_sample_mean","paired_mean","independent_means"].includes(type))return "Noncentral Student's t distribution (numerical integration)";
    if(["one_way_anova","multiple_regression"].includes(type))return "Noncentral F distribution (Poisson mixture)";
    if(type==="correlation")return "Fisher z approximation";
    return "Normal approximation";
  }
  function calculate(input){
    const checked=validate(input||{});if(checked.errors.length)return {ok:false,errors:checked.errors};
    const o=checked.options,type=o.testType,groups=allocationGroups(type,o);
    try{
      const n=o.mode==="sample_size"?minimumN(type,o,o.targetPower):o.sampleSizePerGroup;
      const achieved=powerFor(type,n,o);
      if(!Number.isFinite(achieved))throw new Error("The calculation could not produce a finite power estimate.");
      const recruited=Math.ceil(n/(1-o.attritionRate));
      const result={ok:true,mode:o.mode,testType:type,alpha:o.alpha,alternative:o.alternative,
        targetPower:o.mode==="sample_size"?o.targetPower:null,achievedPower:achieved,
        sampleSizePerGroup:n,requiredTotal:n*groups,recruitedPerGroup:recruited,
        recruitedTotal:recruited*groups,groups,attritionRate:o.attritionRate,
        method:methodFor(type),notes:notesFor(type,o)};
      if(o.mode==="sample_size"){
        result.meetsTarget=achieved+1e-9>=o.targetPower;
        result.isMinimum=n===(type==="correlation"?4:(type==="multiple_regression"?o.predictors+2:2))||powerFor(type,n-1,o)<o.targetPower;
      }
      return result;
    }catch(error){return {ok:false,errors:[error&&error.message?error.message:String(error)]};}
  }
  return {tests:TESTS.map(x=>({...x})),calculate,estimatePower:(type,n,options)=>powerFor(type,n,options),normalQuantile,noncentralTCdf,noncentralFCdf};
})();