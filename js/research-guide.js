/* SOCIOSTAT Research Analysis Advisor
 * Rule-based, explainable routing from a research description to existing procedures.
 * It asks for missing design information instead of guessing a test from keywords alone.
 */
const ResearchGuide = (() => {
  const t=(en,id)=>I18N.getLang()==='id'?id:en;
  const GOALS=[
    {id:'describe',label:()=>t('Describe data','Menggambarkan data'),hint:()=>t('Profile, frequency, mean, distribution','Profil, frekuensi, rata-rata, distribusi')},
    {id:'compare',label:()=>t('Compare groups','Membandingkan kelompok'),hint:()=>t('Test differences between groups or measurements','Menguji perbedaan kelompok atau pengukuran')},
    {id:'relationship',label:()=>t('Examine relationships','Menguji hubungan'),hint:()=>t('Association or correlation between variables','Asosiasi atau korelasi antarvariabel')},
    {id:'effect',label:()=>t('Estimate an effect','Menguji pengaruh'),hint:()=>t('Estimate how X relates to or predicts Y','Memperkirakan bagaimana X berkaitan dengan atau memprediksi Y')},
    {id:'reliability',label:()=>t('Check questionnaire reliability','Menguji reliabilitas kuesioner'),hint:()=>t('Internal consistency of scale items','Konsistensi internal butir instrumen')},
    {id:'factor',label:()=>t('Find latent dimensions','Mencari dimensi/faktor'),hint:()=>t('Reduce several indicators to underlying factors','Mereduksi sejumlah indikator menjadi faktor')},
    {id:'cluster',label:()=>t('Group similar cases','Mengelompokkan kasus'),hint:()=>t('Discover groups based on similarity','Menemukan kelompok berdasarkan kemiripan')}
  ];

  function detectGoal(text){
    const s=String(text||'').toLowerCase();
    if(/cronbach|reliabil|konsistensi internal/.test(s))return 'reliability';
    if(/analisis faktor|factor analysis|dimensi laten|faktor laten/.test(s))return 'factor';
    if(/cluster|klaster|pengelompokan kasus/.test(s))return 'cluster';
    if(/pengaruh|dampak|memengaruhi|mempengaruhi|effect of|impact of/.test(s))return 'effect';
    if(/prediksi|memprediksi|predict|forecast/.test(s))return 'effect';
    if(/perbedaan|membandingkan|bandingkan|difference between|compare groups/.test(s))return 'compare';
    if(/hubungan|korelasi|keterkaitan|berhubungan|asosiasi|relationship|correlation/.test(s))return 'relationship';
    if(/deskripsi|gambaran|karakteristik|distribusi|profil|describe|distribution/.test(s))return 'describe';
    return 'unclear';
  }
  function detectOutcome(text){
    const s=String(text||'').toLowerCase();
    const marker=s.search(/(?:terhadap|pada|outcome|dependent variable|variabel dependen|y\s*[:=])/);
    const yText=marker>=0?s.slice(marker):s;
    if(/y\s*(?:adalah|berupa|:|=)\s*(?:biner|binary)|biner|binary|ya\/?tidak|iya\/?tidak|lulus\/?gagal|hidup\/?mati|0\s*\/\s*1/.test(yText))return 'binary';
    if(/y\s*(?:adalah|berupa|:|=)\s*(?:nominal|kategori|kategorik)|nominal|kategori|kategorik|categorical|lebih dari dua kategori/.test(yText))return 'categorical';
    if(/y\s*(?:adalah|berupa|:|=)\s*(?:ordinal|likert)|ordinal|likert|peringkat|ranking/.test(yText))return 'ordinal';
    if(/y\s*(?:adalah|berupa|:|=)\s*(?:numerik|numeric|skala|interval|rasio)|numerik|numeric|skala|interval|rasio|skor y|nilai y|indeks y/.test(yText))return 'numeric';
    return null;
  }
  function detectPredictor(text){
    const s=String(text||'').toLowerCase();
    if(/sebelum dan sesudah|pre.?post|berpasangan|pengukuran berulang|same respondents/.test(s))return 'paired';
    if(/tiga kelompok|3 kelompok|lebih dari dua kelompok|three or more groups/.test(s))return 'threeplus';
    if(/dua kelompok|2 kelompok|dua kategori|two groups/.test(s))return 'two';
    if(/prediktor numerik|variabel numerik|beberapa prediktor|multiple predictors|skor x/.test(s))return 'numeric';
    return null;
  }
  function detectScale(text){
    const s=String(text||'').toLowerCase();
    if(/(?:keduanya|kedua variabel|dua variabel|both variables).*(?:ordinal|likert|ranked)|(?:ordinal|likert|ranked).*(?:keduanya|kedua variabel|dua variabel)/.test(s))return 'ordinal';
    if(/(?:keduanya|kedua variabel|dua variabel|both variables).*(?:kategorik|kategori|categorical)|(?:kategorik|kategori|categorical).*(?:keduanya|kedua variabel|dua variabel)/.test(s))return 'categorical';
    if(/(?:keduanya|kedua variabel|dua variabel|both variables).*(?:numerik|numeric|skala|interval|rasio)|(?:numerik|numeric|skala|interval|rasio).*(?:keduanya|kedua variabel|dua variabel)/.test(s))return 'numeric';
    return null;
  }

  let overlay=null, statement='', goal='unclear', outcome=null, predictor=null, scale=null, step='intro';
  function close(){if(overlay){overlay.remove();overlay=null;}}
  function open(){
    if(overlay)overlay.remove();
    statement='';goal='unclear';outcome=null;predictor=null;scale=null;step='intro';
    overlay=el('div',{class:'advisor-overlay',role:'presentation'});
    overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
    document.body.appendChild(overlay);
    render();
  }
  function shell(title,subtitle){
    const box=el('section',{class:'advisor-dialog',role:'dialog','aria-modal':'true','aria-label':title});
    const header=el('header',{class:'advisor-header'},
      el('div',{class:'advisor-kicker'},'SOCIOSTAT · RESEARCH SUPPORT'),
      el('h2',{},title),
      el('p',{},subtitle)
    );
    const body=el('div',{class:'advisor-body'});
    const footer=el('footer',{class:'advisor-footer'},
      el('button',{type:'button',class:'advisor-cancel',onclick:close},t('Close','Tutup'))
    );
    box.append(header,body,footer);
    overlay.innerHTML='';
    overlay.appendChild(box);
    return {body,footer};
  }
  function optionButton(label,description,onClick){
    const button=el('button',{type:'button',class:'advisor-option',onclick:onClick});
    button.append(el('strong',{},label),el('span',{},description||''));
    return button;
  }
  function askQuestion(title,description,options,onSelect){
    const ui=shell(t('A few details are still needed','Masih diperlukan beberapa informasi'),t('Choose the option that best matches your research design.','Pilih jawaban yang paling sesuai dengan rancangan penelitian.'));
    ui.body.append(el('div',{class:'advisor-progress'},t('Research design check','Pemeriksaan rancangan penelitian')));
    ui.body.append(el('h3',{class:'advisor-question'},title),el('p',{class:'advisor-question-help'},description));
    const list=el('div',{class:'advisor-options'});
    options.forEach(o=>list.appendChild(optionButton(o.label,o.desc,()=>onSelect(o.value))));
    ui.body.appendChild(list);
    ui.footer.appendChild(el('button',{type:'button',class:'advisor-back',onclick:()=>{step='intro';render();}},t('Back','Kembali')));
  }
  function infer(){
    goal=detectGoal(statement);
    outcome=detectOutcome(statement);
    predictor=detectPredictor(statement);
    scale=detectScale(statement);
    if(goal==='unclear'){
      step='goal';
      askQuestion(
        t('What is the main purpose of your analysis?','Apa tujuan utama analisis Anda?'),
        t('The description does not identify a clear statistical objective. Choose the closest goal.','Deskripsi belum menunjukkan tujuan statistik yang jelas. Pilih tujuan yang paling mendekati.'),
        GOALS.map(g=>({value:g.id,label:g.label(),desc:g.hint()})),
        v=>{goal=v;continueFlow();}
      );
      return;
    }
    continueFlow();
  }
  function continueFlow(){
    if(goal==='reliability')return recommend('reliability');
    if(goal==='factor')return recommend('factor');
    if(goal==='cluster')return recommend('cluster');
    if(goal==='describe'){
      if(!scale)return askQuestion(
        t('What type of variable are you describing?','Apa jenis variabel yang ingin Anda gambarkan?'),
        t('This determines whether a frequency table or numerical summary is more appropriate.','Pilihan ini menentukan apakah tabel frekuensi atau ringkasan numerik lebih sesuai.'),
        [
          {value:'categorical',label:t('Categorical','Kategorik'),desc:t('Examples: religion, occupation, region','Contoh: agama, pekerjaan, wilayah')},
          {value:'numeric',label:t('Numeric / scale','Numerik / skala'),desc:t('Examples: age, income, index score','Contoh: usia, pendapatan, skor indeks')}
        ],v=>{scale=v;recommend(v==='categorical'?'frequencies':'descriptives');});
      return recommend(scale==='categorical'?'frequencies':'descriptives');
    }
    if(goal==='relationship'){
      if(!scale)return askQuestion(
        t('What are the measurement types of the two variables?','Bagaimana jenis pengukuran kedua variabel?'),
        t('Select the closest description. If they differ, choose the categorical option when both are categories.','Pilih gambaran yang paling sesuai. Jika berbeda, pilih opsi kategorik apabila keduanya berupa kategori.'),
        [
          {value:'numeric',label:t('Both numeric / scale','Keduanya numerik / skala'),desc:t('Examples: education score and income','Contoh: skor pendidikan dan pendapatan')},
          {value:'ordinal',label:t('Ordinal / ranked','Ordinal / berperingkat'),desc:t('Examples: Likert responses or rankings','Contoh: jawaban Likert atau peringkat')},
          {value:'categorical',label:t('Both categorical','Keduanya kategorik'),desc:t('Examples: occupation and region','Contoh: pekerjaan dan wilayah')}
        ],v=>{scale=v;recommend(v==='categorical'?'crosstabs':v==='ordinal'?'spearman':'correlation');});
      return recommend(scale==='categorical'?'crosstabs':scale==='ordinal'?'spearman':'correlation');
    }
    if(goal==='compare'){
      if(!outcome)return askQuestion(
        t('What type of outcome are you comparing?','Apa jenis variabel hasil yang dibandingkan?'),
        t('The comparison test depends on whether the outcome is numeric, ordinal, or categorical.','Uji perbedaan bergantung pada apakah variabel hasil bersifat numerik, ordinal, atau kategorik.'),
        [
          {value:'numeric',label:t('Numeric / scale','Numerik / skala'),desc:t('Examples: income, age, attitude score, index','Contoh: pendapatan, usia, skor sikap, indeks')},
          {value:'ordinal',label:t('Ordinal / ranked','Ordinal / berperingkat'),desc:t('Examples: ordered levels or Likert scale','Contoh: jenjang terurut atau skala Likert')},
          {value:'categorical',label:t('Categorical','Kategorik'),desc:t('Examples: yes/no, occupation type, region','Contoh: ya/tidak, jenis pekerjaan, wilayah')}
        ],v=>{outcome=v;continueFlow();});
      if(outcome==='categorical')return recommend('crosstabs');
      if(outcome==='ordinal'){
        if(!predictor)return askQuestion(
          t('How are the groups or measurements arranged?','Bagaimana susunan kelompok atau pengukurannya?'),
          t('Select how many groups or repeated measurements you have.','Pilih jumlah kelompok atau pengukuran berulang.'),
          [
            {value:'two',label:t('Two independent groups','Dua kelompok independen'),desc:t('Different participants in each group','Peserta berbeda pada setiap kelompok')},
            {value:'paired',label:t('Paired / before and after','Berpasangan / sebelum dan sesudah'),desc:t('The same participants are measured twice','Peserta yang sama diukur dua kali')},
            {value:'threeplus',label:t('Three or more groups','Tiga atau lebih kelompok'),desc:t('Independent groups','Kelompok independen')}
          ],v=>{predictor=v;recommend('nonparametric');});
        return recommend('nonparametric');
      }
      if(!predictor)return askQuestion(
        t('How are the groups or measurements arranged?','Bagaimana susunan kelompok atau pengukurannya?'),
        t('Choose based on the number of groups and whether the same people are measured more than once.','Pilih berdasarkan jumlah kelompok dan apakah orang yang sama diukur lebih dari sekali.'),
        [
          {value:'two',label:t('Two independent groups','Dua kelompok independen'),desc:t('Different participants in each group','Peserta berbeda pada setiap kelompok')},
          {value:'paired',label:t('Paired / before and after','Berpasangan / sebelum dan sesudah'),desc:t('The same participants are measured twice','Peserta yang sama diukur dua kali')},
          {value:'threeplus',label:t('Three or more independent groups','Tiga atau lebih kelompok independen'),desc:t('Different participants across groups','Peserta berbeda pada beberapa kelompok')}
        ],v=>{predictor=v;recommend(v==='two'?'independent-t':v==='paired'?'paired-t':'anova');});
      return recommend(predictor==='two'?'independent-t':predictor==='paired'?'paired-t':'anova');
    }
    if(goal==='effect'){
      if(!outcome)return askQuestion(
        t('What type of outcome is Y?','Apa jenis variabel hasil Y?'),
        t('The outcome variable determines the model family.','Jenis variabel hasil menentukan keluarga model yang digunakan.'),
        [
          {value:'numeric',label:t('Numeric / continuous score','Skor numerik / kontinu'),desc:t('Examples: income, attitude score, index','Contoh: pendapatan, skor sikap, indeks')},
          {value:'binary',label:t('Binary outcome (yes/no)','Hasil biner (ya/tidak)'),desc:t('Examples: employed/unemployed, pass/fail','Contoh: bekerja/tidak, lulus/gagal')},
          {value:'categorical',label:t('More than two categories','Lebih dari dua kategori'),desc:t('Examples: type of occupation or choice','Contoh: jenis pekerjaan atau pilihan')}
        ],v=>{outcome=v;continueFlow();});
      if(outcome==='binary')return recommend('logistic');
      if(outcome==='categorical')return askQuestion(
        t('Is Y a nominal category with no natural order?','Apakah Y merupakan kategori nominal tanpa urutan?'),
        t('SOCIOSTAT does not yet include multinomial regression. A cross-tabulation can examine association, but it does not replace a multivariable multinomial model.','SOCIOSTAT belum menyediakan regresi multinomial. Tabulasi silang dapat memeriksa asosiasi, tetapi tidak menggantikan model multinomial multivariabel.'),
        [
          {value:'crosstabs',label:t('Yes, examine categorical association','Ya, periksa asosiasi kategorik'),desc:t('Use Crosstabs and Chi-Square','Gunakan tabulasi silang dan Chi-Square')},
          {value:'cancel',label:t('Not sure / need another method','Belum yakin / perlu metode lain'),desc:t('Return to the description and clarify the outcome','Kembali ke deskripsi dan perjelas variabel hasil')}
        ],v=>v==='crosstabs'?recommend('crosstabs'):render());
      if(!predictor)return askQuestion(
        t('What kind of predictor X do you have?','Apa bentuk variabel prediktor X?'),
        t('This distinguishes regression from tests comparing group means.','Pilihan ini membedakan regresi dari uji perbedaan rata-rata kelompok.'),
        [
          {value:'numeric',label:t('One or more numeric predictors','Satu atau lebih prediktor numerik'),desc:t('Estimate the relationship between numeric X and Y','Estimasi hubungan X numerik dengan Y')},
          {value:'two',label:t('Two independent groups','Dua kelompok independen'),desc:t('Compare a numeric outcome between two groups','Bandingkan hasil numerik antara dua kelompok')},
          {value:'paired',label:t('Same participants before and after','Peserta yang sama sebelum dan sesudah'),desc:t('Compare two repeated measurements','Bandingkan dua pengukuran berulang')},
          {value:'threeplus',label:t('Three or more groups','Tiga atau lebih kelompok'),desc:t('Compare a numeric outcome across groups','Bandingkan hasil numerik di beberapa kelompok')}
        ],v=>{predictor=v;recommend(v==='numeric'?'linear':v==='two'?'independent-t':v==='paired'?'paired-t':'anova');});
      return recommend(predictor==='numeric'?'linear':predictor==='two'?'independent-t':predictor==='paired'?'paired-t':'anova');
    }
  }
  const METHODS={
    frequencies:{label:'Frequencies',reason:['Use frequencies to summarize category counts and percentages.','Gunakan frekuensi untuk merangkum jumlah dan persentase setiap kategori.'],fn:()=>AnalysisDialogs.openFrequencies(),caveat:['For numeric variables with many distinct values, consider a descriptive summary or grouping.','Untuk variabel numerik dengan banyak nilai berbeda, pertimbangkan ringkasan deskriptif atau pengelompokan.']},
    descriptives:{label:'Descriptive Statistics',reason:['Use descriptive statistics for mean, median, spread, and distribution summaries.','Gunakan statistik deskriptif untuk mean, median, penyebaran, dan ringkasan distribusi.'],fn:()=>AnalysisDialogs.openDescriptives()},
    correlation:{label:'Pearson Correlation',reason:['Pearson summarizes linear association between two numeric variables.','Pearson merangkum hubungan linear antara dua variabel numerik.'],fn:()=>AnalysisDialogs.openCorrelation(),caveat:['Check linearity and influential outliers. Correlation does not establish causation.','Periksa linearitas dan pencilan berpengaruh. Korelasi tidak membuktikan sebab-akibat.']},
    spearman:{label:'Spearman Correlation',reason:['Spearman is suitable for ranked or ordinal data and monotonic relationships.','Spearman sesuai untuk data peringkat atau ordinal dan hubungan monotonik.'],fn:()=>AnalysisDialogs.openCorrelation('spearman'),caveat:['Select Spearman in the correlation dialog.','Pilih Spearman pada dialog korelasi.']},
    crosstabs:{label:'Crosstabs + Chi-Square',reason:['Cross-tabulation and Chi-Square examine association between categorical variables.','Tabulasi silang dan Chi-Square memeriksa asosiasi antarvariabel kategorik.'],fn:()=>AnalysisDialogs.openCrosstabs(),caveat:['Check expected cell counts and the independence of observations.','Periksa frekuensi harapan sel dan independensi observasi.']},
    'independent-t':{label:'Independent-Samples T-Test',reason:['Use this to compare the mean of a numeric outcome across two independent groups.','Gunakan metode ini untuk membandingkan rata-rata hasil numerik pada dua kelompok independen.'],fn:()=>AnalysisDialogs.openIndepT()},
    'paired-t':{label:'Paired-Samples T-Test',reason:['Use this to compare two measurements from the same participants or matched units.','Gunakan metode ini untuk membandingkan dua pengukuran dari peserta atau unit yang berpasangan.'],fn:()=>AnalysisDialogs.openPairedT()},
    anova:{label:'One-Way ANOVA',reason:['Use this to compare a numeric outcome across three or more independent groups.','Gunakan metode ini untuk membandingkan hasil numerik pada tiga atau lebih kelompok independen.'],fn:()=>AnalysisDialogs.openOneWayANOVA()},
    linear:{label:'Linear Regression',reason:['Linear regression models a numeric outcome using one or more predictors.','Regresi linear memodelkan hasil numerik menggunakan satu atau lebih prediktor.'],fn:()=>AnalysisDialogs.openLinearRegression(),caveat:['Check linearity, independence, homoscedasticity, residual behavior, and influential observations. An association alone does not prove a causal effect.','Periksa linearitas, independensi, homoskedastisitas, perilaku residual, dan observasi berpengaruh. Hubungan statistik saja tidak membuktikan pengaruh kausal.']},
    logistic:{label:'Binary Logistic Regression',reason:['Binary logistic regression models a two-category outcome, usually coded 0 and 1.','Regresi logistik biner memodelkan hasil dengan dua kategori, biasanya dikodekan 0 dan 1.'],fn:()=>AnalysisDialogs.openLogisticRegression(),caveat:['Verify the outcome coding and ensure the predictors are suitable. The current procedure expects a binary numeric outcome.','Periksa pengodean variabel hasil dan kesesuaian prediktor. Prosedur saat ini mengharapkan hasil numerik biner.']},
    reliability:{label:'Reliability (Cronbach’s Alpha)',reason:['Cronbach’s Alpha summarizes internal consistency across scale items.','Cronbach’s Alpha merangkum konsistensi internal antarbutir skala.'],fn:()=>AnalysisDialogs.openReliability(),caveat:['Reverse-code negatively worded items. Alpha does not prove validity or unidimensionality.','Balik skor butir negatif. Alpha tidak membuktikan validitas atau unidimensionalitas.']},
    factor:{label:'Exploratory Factor Analysis',reason:['Exploratory Factor Analysis explores latent dimensions behind a set of measured items.','Analisis Faktor Eksploratori mengeksplorasi dimensi laten di balik sejumlah butir terukur.'],fn:()=>AnalysisDialogs.openFactorAnalysis()},
    cluster:{label:'K-Means Cluster Analysis',reason:['K-Means groups cases based on similarity across numeric variables.','K-Means mengelompokkan kasus berdasarkan kemiripan pada variabel numerik.'],fn:()=>AnalysisDialogs.openKMeans(),caveat:['Scale variables consistently and choose the number of clusters based on substantive and diagnostic considerations.','Samakan skala variabel dan tentukan jumlah klaster berdasarkan pertimbangan substantif serta diagnostik.']}
  };
  const ID_METHOD_LABELS = {
    Frequencies:'Frekuensi',
    'Descriptive Statistics':'Statistik Deskriptif',
    'Independent-Samples T-Test':'Uji t Dua Sampel Independen',
    'Paired-Samples T-Test':'Uji t Berpasangan',
    'One-Way ANOVA':'ANOVA Satu Arah',
    'Pearson / Spearman Correlation':'Korelasi Pearson / Spearman',
    'Crosstabs + Chi-Square':'Tabulasi Silang + Chi-Square',
    'Linear Regression':'Regresi Linear',
    'Logistic Regression':'Regresi Logistik',
    'Reliability Analysis (Cronbach’s Alpha)':'Reliabilitas (Cronbach Alpha)',
    'Exploratory Factor Analysis':'Analisis Faktor Eksploratori',
    'K-Means Cluster Analysis':'Analisis Klaster K-Means',
    'Kaplan-Meier Survival Analysis':'Analisis Survival Kaplan-Meier'
  };
  function recommend(method){
    step='result';
    const data=METHODS[method];
    if(!data)return render();
    const methodLabel=I18N.getLang()==='id'?(ID_METHOD_LABELS[data.label]||data.label):data.label;
    const ui=shell(t('Recommended procedure','Prosedur yang direkomendasikan'),t('This recommendation is based on your stated objective and selected data characteristics.','Rekomendasi ini didasarkan pada tujuan yang Anda ceritakan dan karakteristik data yang dipilih.'));
    ui.body.append(
      el('div',{class:'advisor-recommendation-label'},t('SUGGESTED METHOD','METODE YANG DISARANKAN')),
      el('h3',{class:'advisor-recommendation-title'},methodLabel),
      el('p',{class:'advisor-recommendation-reason'},data.reason[I18N.getLang()==='id'?1:0])
    );
    const caveat=data.caveat;
    if(caveat)ui.body.appendChild(el('div',{class:'advisor-caveat'},el('strong',{},t('Check before running','Periksa sebelum menjalankan')),el('p',{},caveat[I18N.getLang()==='id'?1:0])));
    ui.body.appendChild(el('div',{class:'advisor-context'},t('Your description','Deskripsi Anda')+': '+statement));
    ui.footer.append(
      el('button',{type:'button',class:'advisor-back',onclick:()=>{step='intro';render();}},t('Edit description','Ubah deskripsi')),
      el('button',{type:'button',class:'advisor-open',onclick:()=>{
        close();
        const ds=AppState.get('activeDataset');
        const ready=ds&&Array.isArray(ds.variables)&&ds.variables.length&&Array.isArray(ds.cases)&&
          (typeof AnalysisEligibility==='undefined'||AnalysisEligibility.getActualCaseCount(ds)>0);
        if(!ready){
          notify(t('Recommendation saved for this session. Import a dataset, then reopen the advisor to run the procedure.','Rekomendasi sudah ditampilkan. Impor dataset, lalu buka kembali pemandu untuk menjalankan prosedur.'),'info');
          App.navigate('data');
          return;
        }
        data.fn();
      }},t('Open this procedure','Buka prosedur ini'))
    );
  }
  function render(){
    if(!overlay)return;
    const ui=shell(t('Describe your research','Ceritakan penelitian Anda'),t('Write your research objective in everyday language. SOCIOSTAT will ask about data types or study design when it cannot determine them safely.','Tuliskan tujuan penelitian dengan bahasa sehari-hari. SOCIOSTAT akan bertanya tentang jenis data atau rancangan penelitian jika informasinya belum cukup.'));
    const label=el('label',{class:'advisor-input-label'},t('Research description or question','Deskripsi atau pertanyaan penelitian'));
    const input=el('textarea',{class:'advisor-textarea',rows:'4',placeholder:t('Example: I want to examine the effect of social media exposure (X) on political participation (Y).','Contoh: Saya ingin meneliti pengaruh terpaan media sosial (X) terhadap partisipasi politik (Y).')});
    input.value=statement;
    ui.body.append(label,input);
    const quick=el('div',{class:'advisor-examples'});
    [t('Relationship between education and political participation','Hubungan pendidikan dengan partisipasi politik'),t('Effect of income on consumption','Pengaruh pendapatan terhadap konsumsi'),t('Compare attitudes before and after a program','Perbandingan sikap sebelum dan sesudah program')].forEach(v=>{
      quick.appendChild(el('button',{type:'button',class:'advisor-example',onclick:()=>{input.value=v;statement=v;}},v));
    });
    ui.body.appendChild(quick);
    ui.footer.appendChild(el('button',{type:'button',class:'advisor-open',onclick:()=>{statement=input.value.trim();if(!statement){notify(t('Write a short research description first.','Tuliskan deskripsi singkat penelitian terlebih dahulu.'),'warning');return;}infer();}},t('Find a suitable analysis','Cari analisis yang sesuai')));
  }
  return {open,close,detectGoal,detectOutcome,detectPredictor,detectScale};
})();