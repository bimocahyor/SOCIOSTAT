/* SOCIOSTAT Research Intelligence
 * Transparent, rule-based method selection. No model is allowed to infer a method
 * from keywords alone: the user confirms the design and measurement levels.
 */
const ResearchIntelligence = (() => {
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);
  const text = (en, id) => ({ en, id });
  const isEmpty = value => value === null || value === undefined ||
    (typeof value === 'string' && value.trim() === '');

  function normalizeGoal(value) {
    const allowed = new Set(['describe','relationship','compare','effect','one_sample',
      'reliability','factor','cluster','survival']);
    return allowed.has(value) ? value : null;
  }

  function detectGoal(statement) {
    const value = String(statement || '').toLowerCase();
    if (/cronbach|reliabil|konsistensi internal/.test(value)) return 'reliability';
    if (/analisis faktor|factor analysis|dimensi laten|faktor laten/.test(value)) return 'factor';
    if (/cluster|klaster|pengelompokan kasus|segmentasi/.test(value)) return 'cluster';
    if (/kaplan.?meier|survival|kelangsungan hidup|waktu sampai kejadian|time.to.event/.test(value)) return 'survival';
    if (/uji satu sampel|one.sample|dibandingkan dengan nilai|dibandingkan terhadap nilai patokan/.test(value)) return 'one_sample';
    if (/pengaruh|dampak|memengaruhi|mempengaruhi|effect of|impact of|prediksi|memprediksi|predict|forecast/.test(value)) return 'effect';
    if (/perbedaan|membandingkan|bandingkan|difference between|compare groups/.test(value)) return 'compare';
    if (/hubungan|korelasi|keterkaitan|berhubungan|asosiasi|relationship|correlation/.test(value)) return 'relationship';
    if (/deskripsi|gambaran|karakteristik|distribusi|profil|describe|distribution/.test(value)) return 'describe';
    return null;
  }

  function classifyVariable(variable) {
    if (!variable) return 'unknown';
    const level = String(variable.measurementLevel || variable.measurement_level || '').toLowerCase();
    const type = String(variable.type || '').toLowerCase();
    if (level === 'ordinal') return 'ordinal';
    if (level === 'nominal') return 'categorical';
    if (type === 'string' || type === 'boolean') return 'categorical';
    if (type === 'numeric' || type === 'number' || type === 'integer' || type === 'float') return 'numeric';
    if (type === 'date' || type === 'datetime') return 'date';
    return 'unknown';
  }

  function parseNumeric(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (typeof DataTypeConverter !== 'undefined' && DataTypeConverter.parseSemanticNumber) {
      const parsed = DataTypeConverter.parseSemanticNumber(value);
      return parsed && Number.isFinite(parsed.value) ? parsed.value : null;
    }
    if (typeof value === 'string' && value.trim() !== '') {
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    }
    return null;
  }

  function keyOf(value) {
    if (value instanceof Date) return 'date:' + value.toISOString();
    try { return typeof value + ':' + JSON.stringify(value); }
    catch (_) { return typeof value + ':' + String(value); }
  }

  function profileDataset(dataset) {
    if (!dataset || !Array.isArray(dataset.variables) || !Array.isArray(dataset.cases)) {
      return { available:false, name:null, rows:0, observations:0, variables:[] };
    }
    const definitions = dataset.variables.filter(variable => variable && variable.visibility !== false);
    const variables = definitions.map(variable => {
      let valid = 0, missing = 0, numericValid = 0, numericText = 0, invalidNumeric = 0;
      const distinct = new Set(), distinctNumeric = new Set(), distinctInvalidNumeric = new Set(), levels = new Map(), numericValues = [];
      dataset.cases.forEach(row => {
        const raw = row && own(row, variable.name) ? row[variable.name] : undefined;
        const missingByRules = typeof DataQuality !== 'undefined' && DataQuality.isMissingValue
          ? DataQuality.isMissingValue(raw, variable)
          : isEmpty(raw);
        if (missingByRules) { missing++; return; }
        valid++;
        distinct.add(keyOf(raw));
        const levelKey = keyOf(raw);
        const previousLevel=levels.get(levelKey);
        if(previousLevel)previousLevel.count++;
        else levels.set(levelKey,{count:1,value:raw});
        if (String(variable.type||'').toLowerCase()==='numeric') {
          const parsed = parseNumeric(raw);
          if (parsed === null) { invalidNumeric++; distinctInvalidNumeric.add(keyOf(raw)); }
          else {
            numericValid++;
            distinctNumeric.add(parsed);
            numericValues.push(parsed);
            if (typeof raw === 'string') numericText++;
          }
        }
      });
      const result = {
        name:String(variable.name || ''),
        label:String(variable.label || variable.name || ''),
        type:String(variable.type || 'unknown'),
        measurementLevel:String(variable.measurementLevel || variable.measurement_level || ''),
        kind:(String(variable.measurementLevel||variable.measurement_level||'').toLowerCase()==='nominal' && valid>0 &&
          (String(variable.type||'').toLowerCase()==='numeric'
            ?numericValid===valid && distinctNumeric.size===2
            :distinct.size===2))
          ?'binary':classifyVariable(variable),
        total:dataset.cases.length,
        valid, missing, distinctCount:String(variable.type||'').toLowerCase()==='numeric'
          ?distinctNumeric.size+distinctInvalidNumeric.size:distinct.size,
        numericValid, numericText, invalidNumeric,
        levels:[...levels.entries()].map(([key,item])=>({key,count:item.count,value:item.value})),
        numericDistinctValues:[...distinctNumeric].sort((a,b)=>a-b),
        numericMin:numericValues.length ? numericValues.reduce((min,value)=>Math.min(min,value),Infinity) : null,
        numericMax:numericValues.length ? numericValues.reduce((max,value)=>Math.max(max,value),-Infinity) : null,
        constant:valid>0 && (String(variable.type||'').toLowerCase()==='numeric'
          ?distinctNumeric.size+distinctInvalidNumeric.size:distinct.size)===1
      };
      return result;
    });
    const observations = typeof AnalysisEligibility !== 'undefined' &&
      AnalysisEligibility.getActualCaseCount
      ? AnalysisEligibility.getActualCaseCount(dataset)
      : dataset.cases.filter(row => definitions.some(variable => {
          const raw=row && own(row,variable.name)?row[variable.name]:undefined;
          return !(typeof DataQuality!=='undefined'&&DataQuality.isMissingValue
            ?DataQuality.isMissingValue(raw,variable):isEmpty(raw));
        })).length;
    return {
      available:true, name:dataset.name || 'Dataset', rows:dataset.cases.length,
      observations, variables, activeFilter:dataset.activeFilter || null,
      weightVariable:dataset.weightVariable || null,
      splitVariables:Array.isArray(dataset.splitVariables)?dataset.splitVariables.slice():[]
    };
  }

  function getVariable(profile, name) {
    return profile && profile.variables.find(variable => variable.name === name) || null;
  }

  function getCompleteCaseCount(dataset, names, numericNames) {
    if (!dataset || !Array.isArray(dataset.cases) || !names.length) return null;
    const definitions = new Map((dataset.variables || []).map(variable=>[String(variable.name),variable]));
    const numeric = new Set(numericNames || []);
    return dataset.cases.filter(row => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
      return names.every(name => {
        const definition=definitions.get(name);
        if (!definition) return false;
        const raw=own(row,name)?row[name]:undefined;
        const missing=typeof DataQuality!=='undefined'&&DataQuality.isMissingValue
          ?DataQuality.isMissingValue(raw,definition):isEmpty(raw);
        if (missing) return false;
        if (numeric.has(name)) return parseNumeric(raw)!==null;
        return true;
      });
    }).length;
  }

  function method(id, label, why, caution, dialog, parameters) {
    return {
      id, label, why, caution:caution || null,
      dialog:dialog || null, parameters:parameters || {}
    };
  }

  function assess(input, dataset) {
    const value = Object.assign({
      goal:null, distribution:'unsure', relationshipPattern:'unsure',
      comparisonDesign:'independent', groupCount:'unsure',
      outcomeKind:'unknown', predictorKind:'unknown',
      effectAim:'association', causalDesign:'observational',
      referenceValue:null, variables:{}, manual:{}
    }, input || {});
    value.goal=normalizeGoal(value.goal);
    value.variables=value.variables || {};
    value.manual=value.manual || {};
    const profile=profileDataset(dataset);
    const datasetAvailable=profile.available;
    const issues=[], cautions=[], assumptions=[];
    let primary=null, alternatives=[], selectedNames=[], numericNames=[];
    let completeCases=null, groupCount=null, status='needs-input';

    const addCaution=(en,id,level='warning')=>cautions.push({en,id,level});
    const addIssue=(en,id)=>issues.push({en,id});
    const make=(id,labelEn,labelId,whyEn,whyId,cautionEn,cautionId,dialog,parameters)=>
      method(id,text(labelEn,labelId),text(whyEn,whyId),
        cautionEn?text(cautionEn,cautionId):null,dialog,parameters);
    const choose=(main,alts=[])=>{primary=main;alternatives=alts;};
    const requireVar=(name,role,kind)=>{
      if (!datasetAvailable) {
        const manual=value.manual||{};
        const roleKinds={
          'descriptive variable':manual.targetKind,
          'X variable':manual.xKind,
          'Y variable':manual.yKind,
          'outcome variable':manual.outcomeKind,
          'predictors':manual.predictorKind||'numeric',
          'grouping variable':'categorical',
          'repeated-measure variables':manual.outcomeKind,
          'scale items':'numeric',
          'factor variables':'numeric',
          'clustering variables':'numeric',
          'time-to-event variable':manual.timeKind==='date'?'date':'numeric',
          'event indicator':manual.eventCoding==='zero_one'?'binary':'unknown',
          'optional grouping variable':'categorical'
        };
        const manualKind=roleKinds[role]||manual[role]||value[role]||kind||'unknown';
        if(kind && manualKind!==kind && !(kind==='numeric'&&manualKind==='ordinal'&&value.allowOrdinalNumeric)){
          addIssue('The manual '+role+' measurement level is '+manualKind+', but this procedure requires '+kind+'.',
            'Tingkat pengukuran '+role+' yang dipilih adalah '+manualKind+', sedangkan prosedur ini membutuhkan '+kind+'.');
          return null;
        }
        if (!name && manualKind==='unknown') {
          addIssue('Specify the '+role+' measurement level.','Tentukan tingkat pengukuran '+role+'.');
          return null;
        }
        const syntheticName=name||role;
        return {name:syntheticName,label:syntheticName,kind:manualKind,
          type:manualKind==='binary'?'numeric':manualKind,
          valid:null,missing:null,distinctCount:['grouping variable','predictors'].includes(role)
            ?((manual.groupCount||value.groupCount)==='two'?2:(manual.groupCount||value.groupCount)==='threeplus'?3:null):null,
          numericValid:null,numericText:0,invalidNumeric:0,constant:false,levels:[]};
      }
      const selected=getVariable(profile,name);
      if (!name) { addIssue('Select the '+role+' variable.','Pilih variabel '+role+'.'); return null; }
      if (!selected) { addIssue('The selected '+role+' variable is not available in this dataset.','Variabel '+role+' yang dipilih tidak tersedia dalam dataset.'); return null; }
      if (kind && selected.kind!==kind && !(kind==='numeric'&&selected.kind==='ordinal'&&value.allowOrdinalNumeric)) {
        addIssue(
          selected.label+' is classified as '+selected.kind+', but this procedure requires '+kind+' data.',
          selected.label+' diklasifikasikan sebagai '+selected.kind+', sedangkan prosedur ini membutuhkan data '+kind+'.'
        );
        return selected;
      }
      if (selected.missing>0) addCaution(
        selected.label+' has '+selected.missing+' missing value(s) in the stored rows.',
        selected.label+' memiliki '+selected.missing+' nilai hilang pada seluruh baris tersimpan.'
      );
      if (selected.invalidNumeric>0 && kind==='numeric') addCaution(
        selected.label+' contains '+selected.invalidNumeric+' non-missing value(s) that cannot be parsed as numeric.',
        selected.label+' memiliki '+selected.invalidNumeric+' nilai tidak hilang yang tidak dapat dibaca sebagai angka.'
      );
      if (selected.numericText>0 && kind==='numeric') addCaution(
        selected.label+' contains numeric-looking values stored as text. Review type conversion before analysis.',
        selected.label+' memiliki nilai berbentuk angka yang tersimpan sebagai teks. Tinjau konversi tipe sebelum analisis.'
      );
      if (selected.constant) addCaution(
        selected.label+' has no variation in the stored values.',
        selected.label+' tidak memiliki variasi pada nilai yang tersimpan.'
      );
      return selected;
    };
    const getKind=(profileVariable,manualKind)=>profileVariable?profileVariable.kind:manualKind||'unknown';
    const requireMultiple=(names,role,min,kind)=>{
      let unique=[...new Set((names||[]).filter(Boolean))];
      if(!datasetAvailable&&unique.length<min){
        const manual=value.manual||{};
        const countKey=role==='scale items'?'itemCount':
          role==='factor variables'||role==='clustering variables'?'variableCount':
          role==='predictors'?'predictorCount':
          role==='repeated-measure variables'?'measurementCount':null;
        const count=countKey?Number(manual[countKey]||0):0;
        if(Number.isInteger(count)&&count>=min&&count<=100){
          unique=Array.from({length:count},(_,index)=>role+' '+(index+1));
        }
      }
      if(unique.length<min){
        addIssue('Select or specify at least '+min+' '+role+'.','Pilih atau tentukan minimal '+min+' '+role+'.');
        return [];
      }
      const result=unique.map(name=>requireVar(name,role,kind)).filter(Boolean);
      if (datasetAvailable && unique.length!==result.length) addIssue('Some selected '+role+' are unavailable.','Sebagian '+role+' terpilih tidak tersedia.');
      return result;
    };
    const complete=(names,numeric)=>{
      selectedNames=[...new Set(names.filter(Boolean))];
      numericNames=[...new Set((numeric||[]).filter(Boolean))];
      if(datasetAvailable){
        completeCases=getCompleteCaseCount(dataset,selectedNames,numericNames);
        if(completeCases===0) addIssue('No complete usable cases remain for the selected variables.','Tidak ada kasus lengkap yang dapat digunakan untuk variabel terpilih.');
        else if(completeCases!=null && completeCases<10 &&
          ['relationship','compare','effect','reliability','survival'].includes(value.goal)) addCaution(
          'Only '+completeCases+' complete case(s) are available. This may be too little for stable inferential estimates; adequacy depends on the specific method, effect size, and design.',
          'Hanya tersedia '+completeCases+' kasus lengkap. Jumlah ini mungkin terlalu sedikit untuk estimasi inferensial yang stabil; kecukupan bergantung pada metode, besar efek, dan rancangan.'
        );
      }
    };

    if (!value.goal) addIssue('Choose the main research objective.','Pilih tujuan utama penelitian.');

    if (value.goal==='describe') {
      const targetName=value.variables.target;
      const target=requireVar(targetName,'descriptive variable');
      if(target){
        if(target.kind==='numeric'){
          primary=make('descriptives','Descriptive Statistics','Statistik Deskriptif',
            'Summarizes a numeric variable with measures such as mean, median, spread, and distribution.',
            'Merangkum variabel numerik dengan ukuran seperti mean, median, penyebaran, dan distribusi.',
            'Descriptive statistics describe the observed sample; they do not test a research hypothesis.',
            'Statistik deskriptif menggambarkan sampel yang diamati; tidak menguji hipotesis penelitian.',
            'openDescriptives',{variables:[target.name]});
          complete([target.name],[target.name]);
        } else if(['categorical','binary','ordinal'].includes(target.kind)){
          primary=make('frequencies','Frequencies','Frekuensi',
            'Summarizes category counts and percentages. For ordinal categories, keep the natural category order when interpreting results.',
            'Merangkum jumlah dan persentase kategori. Untuk kategori ordinal, pertahankan urutan kategori saat menafsirkan hasil.',
            'A numeric code such as 1, 2, 3 is not automatically a scale variable; its measurement level matters.',
            'Kode angka seperti 1, 2, 3 tidak otomatis menjadi variabel skala; tingkat pengukurannya tetap penting.',
            'openFrequencies',{variables:[target.name]});
          complete([target.name],[]);
        } else addIssue('The variable type is not supported for this descriptive recommendation.','Tipe variabel ini belum didukung untuk rekomendasi deskriptif.');
      }
    }

    if (value.goal==='relationship') {
      const x=requireVar(value.variables.x,'X variable');
      const y=requireVar(value.variables.y,'Y variable');
      const categoryLike=variable=>['categorical','binary'].includes(variable.kind)||
        (variable.kind==='ordinal'&&String(variable.type||'').toLowerCase()!=='numeric');
      const rankReady=variable=>['numeric','ordinal'].includes(variable.kind)&&
        (!datasetAvailable||String(variable.type||'').toLowerCase()==='numeric');

      const groupAssociation=(group,outcome)=>{
        const observedGroups=Number(group.distinctCount||((group.levels||[]).length));
        if(!Number.isFinite(observedGroups)||observedGroups<2){
          addIssue('The grouping variable must contain at least two observed categories.',
            'Variabel pengelompokan harus memiliki minimal dua kategori teramati.');
          return;
        }
        if(datasetAvailable&&String(outcome.type||'').toLowerCase()!=='numeric'){
          addIssue('The selected ordinal/text outcome cannot yet be converted to ordered numeric ranks by the current test engine. Use Crosstabs for categorical association or create numeric codes that preserve the intended order.',
            'Hasil ordinal/teks yang dipilih belum dapat diubah menjadi peringkat numerik oleh mesin uji saat ini. Gunakan Tabulasi Silang untuk asosiasi kategorik atau buat kode numerik yang mempertahankan urutan kategorinya.');
          return;
        }
        const twoGroups=observedGroups===2;
        if(twoGroups&&outcome.kind==='ordinal'){
          choose(make('mannwhitney','Mann–Whitney U','Mann–Whitney U',
            'Compares the rank distributions of an ordinal outcome across two independent categories.',
            'Membandingkan distribusi peringkat hasil ordinal pada dua kategori independen.',
            'The test compares rank/distribution patterns, not automatically medians. Observations must be independent.',
            'Uji ini membandingkan pola peringkat/distribusi, bukan otomatis median. Observasi harus independen.',
            'openNonparametric',{test:'mann_whitney',variable:outcome.name,grouping_variable:group.name}));
        }else if(twoGroups){
          const meanMethod=make('independent_t','Independent-Samples T-Test','Uji t Dua Sampel Independen',
            'Compares the mean numeric outcome across two independent categories.',
            'Membandingkan rata-rata hasil numerik pada dua kategori independen.',
            'Inspect group distributions, outliers, and variance assumptions. This is a group comparison rather than a correlation coefficient.',
            'Periksa distribusi kelompok, pencilan, dan asumsi varians. Ini merupakan perbandingan kelompok, bukan koefisien korelasi.',
            'openIndepT',{outcome:outcome.name,group:group.name,group1:group.levels[0]?.value,group2:group.levels[1]?.value});
          const rankMethod=make('mannwhitney','Mann–Whitney U','Mann–Whitney U',
            'A rank-based alternative for two independent categories when a mean comparison is unsuitable.',
            'Alternatif berbasis peringkat untuk dua kategori independen ketika perbandingan rata-rata tidak sesuai.',
            'The test compares rank/distribution patterns and is not automatically a test of medians.',
            'Uji membandingkan pola peringkat/distribusi dan tidak otomatis menjadi uji median.',
            'openNonparametric',{test:'mann_whitney',variable:outcome.name,grouping_variable:group.name});
          choose(meanMethod,[rankMethod]);
        }else if(outcome.kind==='ordinal'){
          choose(make('kruskalwallis','Kruskal–Wallis H','Kruskal–Wallis H',
            'Compares ordinal outcome ranks across three or more independent categories.',
            'Membandingkan peringkat hasil ordinal pada tiga kategori independen atau lebih.',
            'A significant omnibus result does not identify which categories differ; post-hoc comparisons are separate.',
            'Hasil omnibus yang signifikan belum menunjukkan kategori mana yang berbeda; perbandingan lanjutan dilakukan terpisah.',
            'openNonparametric',{test:'kruskal_wallis',variable:outcome.name,grouping_variable:group.name}));
        }else{
          const meanMethod=make('anova_oneway','One-Way ANOVA','ANOVA Satu Arah',
            'Tests whether the mean numeric outcome differs across three or more independent categories.',
            'Menguji apakah rata-rata hasil numerik berbeda pada tiga kategori independen atau lebih.',
            'Inspect residual behavior and variance assumptions. A significant omnibus result needs suitable post-hoc comparisons.',
            'Periksa perilaku residual dan asumsi varians. Hasil omnibus yang signifikan membutuhkan uji lanjut yang sesuai.',
            'openOneWayANOVA',{outcome:outcome.name,group:group.name});
          const rankMethod=make('kruskalwallis','Kruskal–Wallis H','Kruskal–Wallis H',
            'A rank-based alternative across three or more independent categories.',
            'Alternatif berbasis peringkat pada tiga kategori independen atau lebih.',
            'A significant omnibus result needs a separate post-hoc step.',
            'Hasil omnibus yang signifikan membutuhkan uji lanjut terpisah.',
            'openNonparametric',{test:'kruskal_wallis',variable:outcome.name,grouping_variable:group.name});
          choose(meanMethod,[rankMethod]);
        }
        groupCount=observedGroups;
        addCaution('This route expresses the association as differences across categories. It does not estimate an adjusted regression coefficient or establish causality.',
          'Jalur ini menggambarkan hubungan sebagai perbedaan antar kategori. Prosedur ini tidak mengestimasi koefisien regresi terkontrol atau membuktikan kausalitas.');
        if(group.kind==='ordinal')addCaution('The ordered categories are treated as separate groups; this test does not test a linear trend across their order.',
          'Kategori berurutan diperlakukan sebagai kelompok terpisah; uji ini tidak menguji kecenderungan linear berdasarkan urutan kategori.');
        complete([group.name,outcome.name],String(outcome.type||'').toLowerCase()==='numeric'?[outcome.name]:[]);
        if(datasetAvailable&&group.levels.length&&group.levels.some(level=>level.count<2)){
          addCaution('At least one observed category has fewer than two cases. Review group sizes before interpreting the result.',
            'Setidaknya satu kategori teramati memiliki kurang dari dua kasus. Periksa ukuran kelompok sebelum menafsirkan hasil.');
        }
      };

      if(x&&y){
        if(x.name===y.name){
          addIssue('Choose two different variables.','Pilih dua variabel yang berbeda.');
        }else if((x.kind==='binary'&&y.kind==='numeric')||(y.kind==='binary'&&x.kind==='numeric')){
          const binary=x.kind==='binary'?x:y;
          const numeric=x.kind==='numeric'?x:y;
          const binaryLevel=String(binary.measurementLevel||binary.measurement_level||'').toLowerCase();
          if(datasetAvailable&&(binaryLevel!=='nominal'||binary.distinctCount!==2)){
            addIssue('Point-biserial correlation requires one nominal variable with exactly two observed categories.',
              'Korelasi point-biserial memerlukan satu variabel nominal dengan tepat dua kategori teramati.');
          }else{
            primary=make('point_biserial','Point-Biserial Correlation','Korelasi Point-Biserial',
              'Measures the association between one nominal binary variable and one numeric/scale variable. The binary category is mapped internally to 0 and 1; the stored dataset is not changed.',
              'Mengukur hubungan antara satu variabel nominal biner dan satu variabel numerik/skala. Kategori biner dipetakan secara internal menjadi 0 dan 1; dataset tersimpan tidak diubah.',
              'The dialog asks which category is coded 1. A positive coefficient means that category tends to have higher numeric scores than the category coded 0. Check independent observations and inspect the numeric outcome distribution.',
              'Dialog meminta Anda memilih kategori yang diberi kode 1. Koefisien positif berarti kategori tersebut cenderung memiliki skor numerik lebih tinggi daripada kategori berkode 0. Periksa independensi observasi dan distribusi hasil numerik.',
              'openPointBiserial',{binary_variable:binary.name,numeric_variable:numeric.name,
                binary_one_value:binary.levels[1]?.value});
            complete([binary.name,numeric.name],[numeric.name]);
          }
        }else if(rankReady(x)&&rankReady(y)){
          const ordinal=x.kind==='ordinal'||y.kind==='ordinal';
          const pearson=make('pearson','Pearson Correlation','Korelasi Pearson',
            'Measures the strength and direction of a linear association between two numeric variables.',
            'Mengukur kekuatan dan arah hubungan linear antara dua variabel numerik.',
            'Inspect linearity and influential observations. Pearson is not a test of causality; the p-value does not establish practical importance.',
            'Periksa linearitas dan observasi berpengaruh. Pearson bukan uji kausalitas; nilai p tidak menunjukkan arti penting secara substantif.',
            'openCorrelation',{method:'pearson',variables:[x.name,y.name]});
          const spearman=make('spearman','Spearman Correlation','Korelasi Spearman',
            'Measures a monotonic association using ranks; suitable for ordinal variables or numeric relationships that are not well described by a straight line.',
            'Mengukur hubungan monotonik menggunakan peringkat; sesuai untuk variabel ordinal atau hubungan numerik yang tidak tergambarkan dengan baik oleh garis lurus.',
            'Spearman does not test every kind of association. Inspect the scatterplot and consider ties and measurement quality.',
            'Spearman tidak menguji semua bentuk hubungan. Periksa scatterplot serta pertimbangkan ties dan kualitas pengukuran.',
            'openCorrelation',{method:'spearman',variables:[x.name,y.name]});
          const kendall=make('kendall','Kendall’s Tau','Kendall Tau',
            'A rank-based association measure that can be useful with ordinal data and many tied ranks.',
            'Ukuran asosiasi berbasis peringkat yang dapat berguna untuk data ordinal dan banyak nilai peringkat yang sama.',
            'Interpret the coefficient in the context of the number of ties and sample size.',
            'Tafsirkan koefisien dengan mempertimbangkan banyaknya peringkat yang sama dan ukuran sampel.',
            'openCorrelation',{method:'kendall',variables:[x.name,y.name]});
          if(ordinal)choose(spearman,[kendall]);
          else if(value.relationshipPattern==='linear')choose(pearson,[spearman]);
          else if(value.relationshipPattern==='monotonic')choose(spearman,[kendall]);
          else choose(pearson,[spearman,kendall]);
          complete([x.name,y.name],[x.name,y.name]);
          if(!ordinal&&value.relationshipPattern==='unsure')addCaution(
            'The data type supports Pearson, but the relationship shape has not been confirmed. Review a scatterplot; consider Spearman if the pattern is monotonic but not approximately linear.',
            'Tipe data mendukung Pearson, tetapi bentuk hubungan belum dikonfirmasi. Tinjau scatterplot; pertimbangkan Spearman bila pola monotonik tetapi tidak mendekati linear.');
        }else if(categoryLike(x)&&categoryLike(y)){
          primary=make('crosstabs','Crosstabs + Chi-Square','Tabulasi Silang + Chi-Square',
            'Examines association between two categorical variables using a contingency table.',
            'Memeriksa asosiasi antara dua variabel kategorik menggunakan tabel kontingensi.',
            'Check expected cell frequencies and independence of observations. If either variable is ordinal text, this crosstab treats its values as categories and does not use their order.',
            'Periksa frekuensi harapan sel dan independensi observasi. Jika salah satu variabel berupa ordinal teks, tabulasi silang memperlakukan nilainya sebagai kategori dan tidak menggunakan urutannya.',
            'openCrosstabs',{row_variable:x.name,column_variable:y.name});
          complete([x.name,y.name],[]);
          if([x,y].some(variable=>variable.kind==='ordinal'))addCaution(
            'Ordinal text categories are analyzed as nominal categories in the current crosstab procedure; their order is not modeled.',
            'Kategori ordinal berbentuk teks dianalisis sebagai kategori nominal pada prosedur tabulasi silang saat ini; urutannya tidak dimodelkan.');
        }else if(categoryLike(x)&&rankReady(y)){
          groupAssociation(x,y);
        }else if(categoryLike(y)&&rankReady(x)){
          groupAssociation(y,x);
        }else{
          addIssue('The selected pair does not match a supported bivariate route. Numeric-scale × numeric/ordinal numeric supports Pearson or rank correlation; binary nominal × numeric-scale supports point-biserial; categorical pairs support Crosstabs; categorical groups with numeric or numeric-coded ordinal outcomes use group-comparison tests. Text ordinal levels cannot currently be converted to numeric ranks automatically.',
            'Pasangan variabel ini belum cocok dengan jalur bivariat yang didukung. Numerik-skala × numerik/ordinal berkode numerik mendukung korelasi Pearson atau peringkat; nominal biner × numerik-skala mendukung point-biserial; pasangan kategorik mendukung Tabulasi Silang; kategori kelompok dengan hasil numerik atau ordinal berkode numerik menggunakan uji perbandingan kelompok. Tingkat ordinal berbentuk teks belum dapat diubah otomatis menjadi peringkat numerik.');
        }
      }
    }
    if (value.goal==='compare') {
      const design=value.comparisonDesign || 'independent';
      const outcomeKind=datasetAvailable
        ? (getVariable(profile,value.variables.outcome)?.kind || value.outcomeKind)
        : (value.manual.outcomeKind || value.outcomeKind);
      if(design==='independent'){
        const y=requireVar(value.variables.outcome,'outcome variable');
        const group=requireVar(value.variables.group,'grouping variable');
        if(y&&group){
          if(y.name===group.name) addIssue('The outcome and grouping variables must be different.','Variabel hasil dan variabel kelompok harus berbeda.');
          else if(y.kind==='categorical'||y.kind==='binary'){
            if(!['categorical','binary','ordinal'].includes(group.kind)) addIssue(
              'A categorical or ordinal outcome can only be cross-tabulated with a categorical grouping variable in the current procedure catalogue.',
              'Variabel hasil kategorik atau ordinal hanya dapat ditabulasi silang dengan variabel kelompok kategorik pada katalog prosedur saat ini.'
            );
            else {
              primary=make('crosstabs','Crosstabs + Chi-Square','Tabulasi Silang + Chi-Square',
                'Compares the distribution of categorical outcomes across independent groups.',
                'Membandingkan distribusi hasil kategorik pada kelompok independen.',
                'Check expected frequencies. This is an association test, not a causal model. Fisher’s exact test may be appropriate for sparse 2×2 tables.',
                'Periksa frekuensi harapan. Ini merupakan uji asosiasi, bukan model kausal. Fisher’s exact test dapat sesuai untuk tabel 2×2 yang jarang.',
                'openCrosstabs',{row_variable:y.name,column_variable:group.name});
              complete([y.name,group.name],[]);
            }
          } else if((y.kind==='numeric'||y.kind==='ordinal') && ['categorical','binary','ordinal'].includes(group.kind)){
            const observedLevels=group.distinctCount;
            groupCount=observedLevels;
            const expected=value.groupCount==='two'?2:value.groupCount==='threeplus'?3:null;
            if(expected===2&&observedLevels>0&&observedLevels!==2) addIssue(
              'The selected grouping variable has '+observedLevels+' observed categories, not two. Confirm the grouping or choose the correct comparison design.',
              'Variabel kelompok yang dipilih memiliki '+observedLevels+' kategori teramati, bukan dua. Periksa pengelompokan atau pilih rancangan perbandingan yang sesuai.'
            );
            if(expected===3&&observedLevels>0&&observedLevels<3) addIssue(
              'The selected grouping variable has fewer than three observed categories.',
              'Variabel kelompok terpilih memiliki kurang dari tiga kategori teramati.'
            );
            const useTwo=expected===2 || (expected===null&&observedLevels===2);
            const useMany=expected===3 || (expected===null&&observedLevels>=3);
            if(!useTwo&&!useMany) addIssue('Confirm whether the comparison has exactly two or at least three independent groups.','Pastikan apakah perbandingan memiliki tepat dua atau minimal tiga kelompok independen.');
            else if(y.kind==='ordinal'||value.distribution==='ordinal_or_skewed'){
              primary=useTwo
                ?make('mannwhitney','Mann–Whitney U','Mann–Whitney U',
                  'Compares the rank distributions of a numeric or ordinal outcome across two independent groups.',
                  'Membandingkan distribusi peringkat hasil numerik atau ordinal pada dua kelompok independen.',
                  'The test is not automatically a test of medians unless group distribution shapes are sufficiently similar.',
                  'Uji ini tidak otomatis menjadi uji median kecuali bentuk distribusi kelompok cukup serupa.',
                  'openNonparametric',{test:'mann_whitney',variable:y.name,grouping_variable:group.name})
                :make('kruskalwallis','Kruskal–Wallis H','Kruskal–Wallis H',
                  'Compares rank distributions across three or more independent groups.',
                  'Membandingkan distribusi peringkat pada tiga atau lebih kelompok independen.',
                  'A significant omnibus result does not identify which groups differ; post-hoc pairwise comparisons are a separate step.',
                  'Hasil omnibus yang signifikan belum menunjukkan pasangan kelompok yang berbeda; uji lanjut pasangan merupakan tahap tersendiri.',
                  'openNonparametric',{test:'kruskal_wallis',variable:y.name,grouping_variable:group.name});
              const parametric=useTwo
                ?make('independent_t','Independent-Samples T-Test','Uji t Dua Sampel Independen',
                  'Compares the mean of a numeric outcome across two independent groups.',
                  'Membandingkan rata-rata hasil numerik pada dua kelompok independen.',
                  'Review group distributions and variance assumptions. The test compares means.',
                  'Tinjau distribusi kelompok dan asumsi varians. Uji ini membandingkan rata-rata.',
                  'openIndepT',{outcome:y.name,group:group.name,group1:group.levels[0]?.value,group2:group.levels[1]?.value})
                :make('anova_oneway','One-Way ANOVA','ANOVA Satu Arah',
                  'Compares the means of a numeric outcome across three or more independent groups.',
                  'Membandingkan rata-rata hasil numerik pada tiga atau lebih kelompok independen.',
                  'Review residual behavior and variance assumptions. A significant omnibus result needs suitable post-hoc comparisons.',
                  'Tinjau perilaku residual dan asumsi varians. Hasil omnibus yang signifikan membutuhkan uji lanjut yang sesuai.',
                  'openOneWayANOVA',{outcome:y.name,group:group.name});
              choose(primary,y.kind==='ordinal'?[]:[parametric]);
            } else {
              primary=useTwo
                ?make('independent_t','Independent-Samples T-Test','Uji t Dua Sampel Independen',
                  'Compares the mean of a numeric outcome across two independent groups.',
                  'Membandingkan rata-rata hasil numerik pada dua kelompok independen.',
                  'Review distributions and variance assumptions. A test of means may not answer a question about medians or distribution shapes.',
                  'Tinjau distribusi dan asumsi varians. Uji rata-rata belum tentu menjawab pertanyaan tentang median atau bentuk distribusi.',
                  'openIndepT',{outcome:y.name,group:group.name,group1:group.levels[0]?.value,group2:group.levels[1]?.value})
                :make('anova_oneway','One-Way ANOVA','ANOVA Satu Arah',
                  'Compares the means of a numeric outcome across three or more independent groups.',
                  'Membandingkan rata-rata hasil numerik pada tiga atau lebih kelompok independen.',
                  'Review residual behavior and variance assumptions. A significant omnibus result needs suitable post-hoc comparisons.',
                  'Tinjau perilaku residual dan asumsi varians. Hasil omnibus yang signifikan membutuhkan uji lanjut yang sesuai.',
                  'openOneWayANOVA',{outcome:y.name,group:group.name});
              const rank=useTwo
                ?make('mannwhitney','Mann–Whitney U','Mann–Whitney U',
                  'A rank-based alternative for two independent groups when an ordinal outcome or severe skew makes a mean comparison unsuitable.',
                  'Alternatif berbasis peringkat untuk dua kelompok independen ketika hasil ordinal atau kemencengan berat membuat perbandingan rata-rata tidak sesuai.',
                  'The interpretation is about ranks/distributions, not automatically a difference in medians.',
                  'Interpretasi berkaitan dengan peringkat/distribusi, bukan otomatis perbedaan median.',
                  'openNonparametric',{test:'mann_whitney',variable:y.name,grouping_variable:group.name})
                :make('kruskalwallis','Kruskal–Wallis H','Kruskal–Wallis H',
                  'A rank-based alternative across three or more independent groups.',
                  'Alternatif berbasis peringkat pada tiga atau lebih kelompok independen.',
                  'A significant omnibus result requires a separate post-hoc step.',
                  'Hasil omnibus yang signifikan membutuhkan tahap uji lanjut terpisah.',
                  'openNonparametric',{test:'kruskal_wallis',variable:y.name,grouping_variable:group.name});
              choose(primary,[rank]);
            }
            complete([y.name,group.name],[y.name]);
            if(datasetAvailable&&group.levels.length){
              const groupSizes=group.levels.map(level=>level.count).sort((a,b)=>a-b);
              if(groupSizes.some(size=>size<2)) addCaution(
                'At least one group has fewer than two observed rows. The current ANOVA procedure flags very small groups; verify group sizes before running.',
                'Setidaknya satu kelompok memiliki kurang dari dua baris teramati. Prosedur ANOVA saat ini menandai kelompok yang sangat kecil; periksa ukuran kelompok sebelum menjalankan.'
              );
            }
          } else addIssue('This outcome type is not supported for the selected group comparison.','Jenis variabel hasil ini belum didukung untuk perbandingan kelompok terpilih.');
        }
      } else if(design==='paired'||design==='repeated'){
        const measurements=requireMultiple(value.variables.measurements,'repeated-measure variables',design==='paired'?2:3);
        if(measurements.length){
          const invalid=measurements.filter(variable=>variable.kind!=='numeric'&&variable.kind!=='ordinal');
          if(invalid.length) addIssue('Paired/repeated numeric comparisons require numeric or ordinal measurements.','Perbandingan berpasangan/berulang memerlukan pengukuran numerik atau ordinal.');
          else if(design==='paired'&&measurements.length!==2) addIssue('Paired comparisons require exactly two measurements.','Perbandingan berpasangan memerlukan tepat dua pengukuran.');
          else if(design==='repeated'&&measurements.length<3) addIssue('Friedman requires at least three repeated measurements.','Friedman memerlukan minimal tiga pengukuran berulang.');
          else if(design==='paired'&&(measurements.some(variable=>variable.kind==='ordinal')||value.distribution==='ordinal_or_skewed')){
            primary=make('wilcoxon','Wilcoxon Signed-Rank','Wilcoxon Signed-Rank',
              'Compares two related measurements using paired ranks.',
              'Membandingkan dua pengukuran yang berhubungan menggunakan peringkat berpasangan.',
              'Zero differences are omitted by the current implementation. Confirm that paired rows represent the same participant or matched unit.',
              'Selisih nol dikeluarkan oleh implementasi saat ini. Pastikan baris berpasangan berasal dari peserta atau unit yang sama.',
              'openNonparametric',{test:'wilcoxon',before:measurements[0].name,after:measurements[1].name});
            choose(primary,measurements.some(variable=>variable.kind==='ordinal')?[]:[make('paired_t','Paired-Samples T-Test','Uji t Berpasangan',
              'Compares the mean of paired differences.',
              'Membandingkan rata-rata selisih pengukuran berpasangan.',
              'Assess the distribution of the within-pair differences, not just the two raw measurements separately.',
              'Nilai distribusi selisih dalam pasangan, bukan hanya dua variabel mentah secara terpisah.',
              'openPairedT',{before:measurements[0].name,after:measurements[1].name})]);
          } else if(design==='paired'){
            primary=make('paired_t','Paired-Samples T-Test','Uji t Berpasangan',
              'Compares the mean of paired differences from the same participants or matched units.',
              'Membandingkan rata-rata selisih dari peserta atau unit yang sama/berpasangan.',
              'Assess the distribution of the within-pair differences. The assumption concerns differences, not each measurement separately.',
              'Nilai distribusi selisih dalam pasangan. Asumsi berkaitan dengan selisih, bukan setiap pengukuran secara terpisah.',
              'openPairedT',{before:measurements[0].name,after:measurements[1].name});
            choose(primary,[make('wilcoxon','Wilcoxon Signed-Rank','Wilcoxon Signed-Rank',
              'A rank-based alternative for two related measurements.',
              'Alternatif berbasis peringkat untuk dua pengukuran yang berhubungan.',
              'Interpretation depends on the distribution of paired differences and symmetry assumptions.',
              'Interpretasi bergantung pada distribusi selisih berpasangan dan asumsi simetri.',
              'openNonparametric',{test:'wilcoxon',before:measurements[0].name,after:measurements[1].name})]);
          } else {
            primary=make('friedman','Friedman Test','Uji Friedman',
              'Compares three or more related measurements using within-subject ranks.',
              'Membandingkan tiga atau lebih pengukuran yang berhubungan menggunakan peringkat dalam subjek.',
              'The current catalogue has no repeated-measures ANOVA. Friedman is the available rank-based option; post-hoc comparisons are separate.',
              'Katalog saat ini belum memiliki repeated-measures ANOVA. Friedman merupakan opsi berbasis peringkat yang tersedia; uji lanjut dilakukan terpisah.',
              'openNonparametric',{test:'friedman',measurements:measurements.map(variable=>variable.name)});
          }
          complete(measurements.map(variable=>variable.name),measurements.filter(variable=>variable.kind==='numeric').map(variable=>variable.name));
        }
      } else if(design==='one_sample'){
        const y=requireVar(value.variables.outcome,'outcome variable','numeric');
        const reference=Number(value.referenceValue);
        if(!Number.isFinite(reference)) addIssue('Enter the reference value used in the one-sample comparison.','Masukkan nilai acuan untuk perbandingan satu sampel.');
        if(y){
          primary=make('one_sample_t','One-Sample T-Test','Uji t Satu Sampel',
            'Compares a numeric sample mean with a fixed reference value.',
            'Membandingkan rata-rata sampel numerik dengan suatu nilai acuan tetap.',
            'The test is about the sample mean. It assumes the sampling distribution of the mean is suitable for the chosen inference.',
            'Uji ini membahas rata-rata sampel. Distribusi sampling rata-rata harus sesuai untuk inferensi yang dipilih.',
            'openOneSampleT',{variables:[y.name],referenceValue:reference});
          complete([y.name],[y.name]);
        }
      } else addIssue('Choose an independent, paired, repeated-measures, or one-sample design.','Pilih rancangan independen, berpasangan, pengukuran berulang, atau satu sampel.');
    }

    if(value.goal==='effect'){
      const y=requireVar(value.variables.outcome,'outcome variable');
      const predictors=requireMultiple(value.variables.predictors,'predictors',1);
      if(y&&predictors.length){
        const predictorKinds=[...new Set(predictors.map(variable=>variable.kind))];
        const allNumeric=predictors.every(variable=>variable.type==='numeric'&&(variable.kind==='numeric'||variable.kind==='binary'));
        if(y.kind==='numeric'&&allNumeric){
          primary=make('linear_regression','Multiple Linear Regression','Regresi Linear Berganda',
            'Models a numeric outcome using one or more numeric predictors, conditional on the model specification.',
            'Memodelkan hasil numerik menggunakan satu atau lebih prediktor numerik, sesuai spesifikasi model.',
            'The model estimates conditional associations/predictions. A causal interpretation requires a defensible research design, temporal ordering, confounder strategy, and substantive assumptions.',
            'Model mengestimasi asosiasi/prediksi bersyarat. Penafsiran kausal memerlukan rancangan penelitian yang dapat dipertanggungjawabkan, urutan waktu, strategi pengendalian perancu, dan asumsi substantif.',
            'openLinearRegression',{outcome:y.name,predictors:predictors.map(variable=>variable.name)});
          complete([y.name,...predictors.map(variable=>variable.name)],[y.name,...predictors.map(variable=>variable.name)]);
        } else if((y.kind==='numeric'||y.kind==='ordinal')&&predictors.length===1&&
          ['categorical','ordinal','binary'].includes(predictors[0].kind)&&predictors[0].distinctCount>=2){
          const group=predictors[0];
          const useTwo=group.distinctCount===2;
          const rankPreferred=y.kind==='ordinal'||value.distribution==='ordinal_or_skewed';
          const rankMethod=useTwo
            ?make('mannwhitney','Mann–Whitney U','Mann–Whitney U',
              'Compares rank distributions of the outcome across two independent categories.',
              'Membandingkan distribusi peringkat hasil pada dua kategori independen.',
              'This is a rank/distribution comparison, not automatically a test of medians. It does not adjust for other covariates.',
              'Ini merupakan perbandingan peringkat/distribusi, bukan otomatis uji median. Uji ini tidak mengendalikan kovariat lain.',
              'openNonparametric',{test:'mann_whitney',variable:y.name,grouping_variable:group.name})
            :make('kruskalwallis','Kruskal–Wallis H','Kruskal–Wallis H',
              'Compares rank distributions across three or more independent categories.',
              'Membandingkan distribusi peringkat pada tiga atau lebih kategori independen.',
              'A significant omnibus result needs a separate post-hoc step. This does not adjust for other covariates.',
              'Hasil omnibus yang signifikan membutuhkan uji lanjut terpisah. Uji ini tidak mengendalikan kovariat lain.',
              'openNonparametric',{test:'kruskal_wallis',variable:y.name,grouping_variable:group.name});
          const meanMethod=useTwo
            ?make('independent_t','Independent-Samples T-Test','Uji t Dua Sampel Independen',
              'Compares the mean outcome across two independent categories.',
              'Membandingkan rata-rata hasil pada dua kategori independen.',
              'Review distribution and variance assumptions. This is an unadjusted two-group comparison, not a multivariable model.',
              'Tinjau distribusi dan asumsi varians. Ini merupakan perbandingan dua kelompok tanpa pengendalian kovariat, bukan model multivariabel.',
              'openIndepT',{outcome:y.name,group:group.name,group1:group.levels[0]?.value,group2:group.levels[1]?.value})
            :make('anova_oneway','One-Way ANOVA','ANOVA Satu Arah',
              'Compares the mean outcome across three or more independent categories.',
              'Membandingkan rata-rata hasil pada tiga atau lebih kategori independen.',
              'Review residual and variance assumptions. A significant omnibus result needs suitable post-hoc comparisons.',
              'Tinjau residual dan asumsi varians. Hasil omnibus yang signifikan membutuhkan uji lanjut yang sesuai.',
              'openOneWayANOVA',{outcome:y.name,group:group.name});
          if(rankPreferred){
            primary=rankMethod;
            if(y.kind!=='ordinal') alternatives=[meanMethod];
          }else{
            primary=meanMethod;
            alternatives=[rankMethod];
          }
          addCaution(
            'Only one categorical predictor is being compared here. This procedure does not adjust for additional confounders; use a supported multivariable design if adjustment is required.',
            'Di sini hanya satu prediktor kategorik yang dibandingkan. Prosedur ini tidak mengendalikan perancu tambahan; gunakan rancangan multivariabel yang tersedia jika pengendalian diperlukan.'
          );
          if(value.effectAim==='causal')addCaution(
            'A group comparison alone does not establish a causal effect. Consider assignment, timing, selection, and confounding.',
            'Perbandingan kelompok saja tidak membuktikan pengaruh kausal. Pertimbangkan penetapan kelompok, urutan waktu, seleksi, dan perancu.'
          );
          complete([y.name,group.name],[y.name]);
        } else if((y.kind==='categorical'||y.kind==='binary')&&predictors.length===1&&
          ['categorical','ordinal','binary'].includes(predictors[0].kind)&&
          !(y.kind==='binary'&&predictors[0].type==='numeric'&&predictors[0].kind==='binary')){
          const group=predictors[0];
          primary=make('crosstabs','Crosstabs + Chi-Square','Tabulasi Silang + Chi-Square',
            'Examines the association between a categorical outcome and a categorical predictor.',
            'Memeriksa asosiasi antara hasil kategorik dan prediktor kategorik.',
            'This is an unadjusted association test, not a multivariable model. Check expected cell frequencies and independent observations.',
            'Ini merupakan uji asosiasi tanpa pengendalian kovariat, bukan model multivariabel. Periksa frekuensi harapan sel dan independensi observasi.',
            'openCrosstabs',{row_variable:y.name,column_variable:group.name});
          complete([y.name,group.name],[]);
        } else if(y.kind==='binary'){
          const binaryOk=datasetAvailable
            ? y.numericValid===y.valid && y.distinctCount===2 && y.numericDistinctValues.includes(0) && y.numericDistinctValues.includes(1)
            : value.manual.outcomeKind==='binary' && value.manual.binaryCoding==='zero_one';
          if(!binaryOk) addIssue(
            'The selected Y variable is not demonstrably binary. Recode it to two numeric categories (usually 0/1) and verify event coding before logistic regression.',
            'Variabel Y terpilih belum terbukti biner. Kodekan menjadi dua kategori numerik (biasanya 0/1) dan pastikan pengodean kejadian sebelum regresi logistik.'
          );
          else if(!predictors.every(variable=>variable.type==='numeric'&&(variable.kind==='numeric'||variable.kind==='binary'))){
            addIssue(
              'The current logistic regression dialog is safest with numeric predictors. Recode categorical predictors into justified dummy variables before analysis.',
              'Dialog regresi logistik saat ini paling aman digunakan dengan prediktor numerik. Kodekan prediktor kategorik menjadi variabel dummy yang beralasan sebelum analisis.'
            );
          } else {
            primary=make('logistic_regression','Binary Logistic Regression','Regresi Logistik Biner',
              'Models the probability of a two-category outcome using numeric predictors.',
              'Memodelkan probabilitas hasil dengan dua kategori menggunakan prediktor numerik.',
              'Verify that Y is coded 0/1 and check events per predictor, separation, influential observations, and model fit. Prediction is not automatically causal.',
              'Pastikan Y dikodekan 0/1 dan periksa jumlah kejadian per prediktor, separation, observasi berpengaruh, serta kecocokan model. Prediksi tidak otomatis bersifat kausal.',
              'openLogisticRegression',{outcome:y.name,predictors:predictors.map(variable=>variable.name)});
            complete([y.name,...predictors.map(variable=>variable.name)],[...predictors.map(variable=>variable.name)]);
          }
        } else {
          addIssue(
            'This outcome/predictor combination is not supported by the current regression catalogue. Multinomial and ordinal regression are not yet implemented; categorical predictors also need a deliberate coding strategy.',
            'Kombinasi hasil/prediktor ini belum didukung katalog regresi saat ini. Regresi multinomial dan ordinal belum tersedia; prediktor kategorik juga memerlukan strategi pengodean yang tepat.'
          );
        }
        if(value.effectAim==='causal'){
          addCaution(
            value.causalDesign==='randomized'
              ?'Random assignment strengthens causal interpretation, but implementation, attrition, compliance, and outcome measurement still matter.'
              :'The study is observational or quasi-experimental. Regression adjustment alone does not remove all confounding or establish causality.',
            value.causalDesign==='randomized'
              ?'Pengacakan memperkuat penafsiran kausal, tetapi pelaksanaan, attrition, kepatuhan, dan pengukuran hasil tetap penting.'
              :'Penelitian bersifat observasional atau kuasi-eksperimental. Pengendalian regresi saja tidak menghilangkan seluruh perancu atau membuktikan kausalitas.'
          );
        }
      }
    }

    if(value.goal==='reliability'){
      const items=requireMultiple(value.variables.items,'scale items',2);
      if(items.length>=2){
        if(items.some(item=>item.type!=='numeric'||item.kind==='categorical'||item.kind==='binary')) addIssue('Reliability items must be numeric scale or ordinal scores, not nominal category codes.','Butir reliabilitas harus berupa skor skala numerik atau ordinal, bukan kode kategori nominal.');
        const ordinalItems=items.filter(item=>item.kind==='ordinal');
        if(ordinalItems.length) addCaution('Ordinal/Likert items are treated as numeric scores by the current alpha procedure. An ordinal reliability method is not implemented.','Butir ordinal/Likert diperlakukan sebagai skor numerik oleh prosedur alpha saat ini. Metode reliabilitas ordinal belum tersedia.');
        if(items.every(item=>item.type==='numeric'&&item.kind!=='categorical'&&item.kind!=='binary')) primary=make('reliability','Reliability Analysis (Cronbach’s Alpha)','Uji Reliabilitas (Cronbach Alpha)',
          'Estimates internal consistency across selected numeric scale items.',
          'Mengestimasi konsistensi internal antarbutir skala numerik yang dipilih.',
          'Reverse-code negatively keyed items first. Alpha does not prove validity, unidimensionality, or test–retest reliability.',
          'Balik skor butir negatif terlebih dahulu. Alpha tidak membuktikan validitas, unidimensionalitas, atau reliabilitas test–retest.',
          'openReliability',{items:items.map(variable=>variable.name)});
        if(items.every(item=>item.type==='numeric'&&item.kind!=='categorical'&&item.kind!=='binary')) complete(items.map(variable=>variable.name),items.map(variable=>variable.name));
      }
    }

    if(value.goal==='factor'){
      const items=requireMultiple(value.variables.items,'factor variables',3);
      if(items.length>=3){
        const n=datasetAvailable?getCompleteCaseCount(dataset,items.map(variable=>variable.name),items.map(variable=>variable.name)):Number(value.manual.sampleSize)||null;
        if(n!=null&&n<items.length+3)addCaution(
          'The built-in factor procedure will flag very small samples when N < number of variables + 3. This is only a minimal implementation check, not a full sample-adequacy rule.',
          'Prosedur faktor bawaan menandai sampel yang sangat kecil ketika N < jumlah variabel + 3. Ini hanya pemeriksaan minimum implementasi, bukan aturan lengkap kecukupan sampel.'
        );
        if(items.some(item=>item.type!=='numeric'||item.kind==='categorical'||item.kind==='binary')) addIssue('Factor indicators must be numeric scale or ordinal scores, not nominal category codes.','Indikator faktor harus berupa skor skala numerik atau ordinal, bukan kode kategori nominal.');
        const ordinalItems=items.filter(item=>item.kind==='ordinal');
        if(ordinalItems.length) addCaution('The current factor procedure uses numeric correlations. Ordinal/polychoric factor analysis is not implemented; interpret Likert-coded indicators with care.','Prosedur faktor saat ini menggunakan korelasi numerik. Analisis faktor ordinal/polychoric belum tersedia; tafsirkan indikator Likert dengan hati-hati.');
        if(items.every(item=>item.type==='numeric'&&item.kind!=='categorical'&&item.kind!=='binary')) primary=make('factor_analysis','Exploratory Factor Analysis','Analisis Faktor Eksploratori',
          'Explores whether correlations among several measured items can be represented by fewer latent dimensions.',
          'Mengeksplorasi apakah korelasi antarbutir dapat diringkas menjadi sejumlah dimensi laten.',
          'Inspect KMO, Bartlett, communalities, factor retention, loading patterns, and theoretical meaning. PCA and common-factor analysis answer different questions.',
          'Periksa KMO, Bartlett, komunalitas, jumlah faktor, pola loading, dan makna teoretis. PCA dan common-factor analysis menjawab pertanyaan yang berbeda.',
          'openFactorAnalysis',{variables:items.map(variable=>variable.name),extraction:'paf'});
        if(items.every(item=>item.type==='numeric'&&item.kind!=='categorical'&&item.kind!=='binary')) complete(items.map(variable=>variable.name),items.map(variable=>variable.name));
      }
    }

    if(value.goal==='cluster'){
      const variables=requireMultiple(value.variables.items,'clustering variables',2,'numeric');
      if(variables.length>=2){
        const n=datasetAvailable?getCompleteCaseCount(dataset,variables.map(variable=>variable.name),variables.map(variable=>variable.name)):Number(value.manual.sampleSize)||null;
        if(n!=null&&n<4)addIssue('Too few complete cases remain for a useful K-Means solution.','Kasus lengkap terlalu sedikit untuk solusi K-Means yang berguna.');
        else {
          primary=make('kmeans','K-Means Cluster Analysis','Analisis Klaster K-Means',
            'Groups cases by similarity across selected numeric variables.',
            'Mengelompokkan kasus berdasarkan kemiripan pada variabel numerik yang dipilih.',
            'Standardize variables when their units or spreads differ. Select k deliberately and evaluate stability and substantive meaning; K-Means always creates the requested number of clusters.',
            'Standarkan variabel ketika satuan atau rentangnya berbeda. Tentukan k dengan pertimbangan dan evaluasi stabilitas serta makna substantif; K-Means selalu membentuk jumlah klaster yang diminta.',
            'openKMeans',{variables:variables.map(variable=>variable.name),k:Number(value.manual.clusterCount)||3});
          complete(variables.map(variable=>variable.name),variables.map(variable=>variable.name));
        }
      }
    }

    if(value.goal==='survival'){
      const time=requireVar(value.variables.time,'time-to-event variable','numeric');
      const event=requireVar(value.variables.event,'event indicator');
      const group=value.variables.group?requireVar(value.variables.group,'optional grouping variable'):null;
      if(time&&event){
        const eventProfile=datasetAvailable?event:null;
        let eventValid=true;
        if(eventProfile&&dataset){
          const eventValues=new Set();
          dataset.cases.forEach(row=>{
            const raw=row&&own(row,event.name)?row[event.name]:undefined;
            const missing=typeof DataQuality!=='undefined'&&DataQuality.isMissingValue
              ?DataQuality.isMissingValue(raw,event):isEmpty(raw);
            if(!missing){const number=parseNumeric(raw);if(number!==null)eventValues.add(number);}
          });
          eventValid=eventValues.size===2&&eventValues.has(0)&&eventValues.has(1);
          if(!eventValid)addIssue('The event indicator must contain exactly two numeric values coded 0 (censored) and 1 (event).','Indikator kejadian harus memiliki tepat dua nilai numerik dengan kode 0 (tersensor) dan 1 (kejadian).');
        }
        if(!datasetAvailable)eventValid=value.manual.eventCoding==='zero_one';
        if(event.kind!=='numeric'&&event.kind!=='categorical'&&event.kind!=='binary')addIssue('The event indicator type is not supported.','Tipe indikator kejadian tidak didukung.');
        if(time.numericMin!=null&&time.numericMin<0)addIssue('The time-to-event variable contains negative values. Verify time units and coding.','Variabel waktu-ke-kejadian memiliki nilai negatif. Periksa satuan waktu dan pengodeannya.');
        if(eventValid){
          primary=make('kaplan_meier','Kaplan–Meier Survival Analysis','Analisis Survival Kaplan–Meier',
            'Estimates survival probabilities over time and can display curves by an optional group.',
            'Mengestimasi probabilitas survival dari waktu ke waktu dan dapat menampilkan kurva berdasarkan kelompok opsional.',
            'The event indicator must distinguish event (1) from censoring (0). The current procedure does not provide adjusted Cox regression or automatically test every survival assumption.',
            'Indikator kejadian harus membedakan kejadian (1) dari penyensoran (0). Prosedur saat ini tidak menyediakan regresi Cox teradjustasi atau otomatis menguji semua asumsi survival.',
            'openKaplanMeier',{time:time.name,event:event.name,group:group&&group.name||null});
          complete([time.name,event.name,...(group?[group.name]:[])],[time.name]);
        }
      }
    }

    if(datasetAvailable&&profile.activeFilter)addCaution(
      'This profile counts all stored rows. The active analysis filter may change the cases used by the actual procedure.',
      'Profil ini menghitung seluruh baris tersimpan. Filter analisis aktif dapat mengubah kasus yang digunakan oleh prosedur sesungguhnya.'
    );
    if(datasetAvailable&&profile.weightVariable)addCaution(
      'A case-weight variable is configured. Check whether the selected procedure handles the current weighting as intended.',
      'Variabel pembobotan kasus sedang aktif. Periksa apakah prosedur terpilih menangani pembobotan tersebut sesuai kebutuhan.'
    );
    if(datasetAvailable&&profile.splitVariables.length)addCaution(
      'Split-file variables are configured. Results may be produced separately by groups.',
      'Variabel split-file sedang aktif. Hasil dapat diproduksi secara terpisah menurut kelompok.'
    );

    if(!primary){
      status=issues.length?'blocked':'needs-input';
    }else if(issues.length){
      status='blocked';
    }else if(!datasetAvailable){
      status='needs-input';
    }else if(cautions.length||alternatives.length){
      status='review';
    }else{
      status='ready';
    }
    return {
      status, goal:value.goal, primary, alternatives, issues, cautions, assumptions,
      dataset:profile, selectedVariables:selectedNames, numericVariables:numericNames,
      completeCases, groupCount,
      summary:{
        selectedVariableCount:selectedNames.length,
        completeCases,
        hasDataset:datasetAvailable,
        hasActiveFilter:!!(datasetAvailable&&profile.activeFilter)
      }
    };
  }

  return { detectGoal, classifyVariable, profileDataset, getCompleteCaseCount, assess };
})();
