/* SOCIOSTAT Research & Analysis Intelligence
 * A transparent advisor that confirms research purpose, design, measurement,
 * data eligibility, and method limits before opening a procedure.
 */
const ResearchGuide = (() => {
  const t=(en,id)=>I18N.getLang()==='id'?id:en;
  const GOALS=[
    {value:'describe',en:'Describe a variable',id:'Menggambarkan variabel',hintEn:'Summarize categories or numeric values',hintId:'Merangkum kategori atau nilai numerik'},
    {value:'relationship',en:'Examine a relationship',id:'Menguji hubungan',hintEn:'Association between two or more variables',hintId:'Asosiasi antara dua atau lebih variabel'},
    {value:'compare',en:'Compare groups or measurements',id:'Membandingkan kelompok atau pengukuran',hintEn:'Compare independent groups or repeated measurements',hintId:'Membandingkan kelompok independen atau pengukuran berulang'},
    {value:'effect',en:'Model or predict an outcome',id:'Memodelkan atau memprediksi hasil',hintEn:'Explain or predict a numeric or binary outcome',hintId:'Menjelaskan atau memprediksi hasil numerik atau biner'},
    {value:'one_sample',en:'Compare a sample with a reference value',id:'Membandingkan sampel dengan nilai acuan',hintEn:'One-sample mean comparison',hintId:'Perbandingan rata-rata satu sampel'},
    {value:'reliability',en:'Check questionnaire reliability',id:'Menguji reliabilitas kuesioner',hintEn:'Internal consistency of scale items',hintId:'Konsistensi internal butir skala'},
    {value:'factor',en:'Explore latent dimensions',id:'Mengeksplorasi dimensi laten',hintEn:'Factor analysis of multiple indicators',hintId:'Analisis faktor dari beberapa indikator'},
    {value:'cluster',en:'Group similar cases',id:'Mengelompokkan kasus yang mirip',hintEn:'Discover groups based on numeric profiles',hintId:'Menemukan kelompok berdasarkan profil numerik'},
    {value:'survival',en:'Analyze time-to-event data',id:'Menganalisis waktu hingga kejadian',hintEn:'Survival curves and censoring',hintId:'Kurva survival dan penyensoran'}
  ];
  const KIND_OPTIONS=[
    {value:'numeric',en:'Numeric / scale',id:'Numerik / skala'},
    {value:'ordinal',en:'Ordinal / ordered categories',id:'Ordinal / kategori berurutan'},
    {value:'categorical',en:'Nominal / categorical',id:'Nominal / kategorik'},
    {value:'binary',en:'Binary (two categories)',id:'Biner (dua kategori)'}
  ];
  let overlay=null,statement='',form=null,assessment=null,selectedMethod=null,activeDataset=null;

  function freshForm(){
    return {
      goal:null,variables:{},manual:{},distribution:'unsure',relationshipPattern:'unsure',
      comparisonDesign:'independent',groupCount:'unsure',outcomeKind:'unknown',
      predictorKind:'numeric',effectAim:'association',causalDesign:'observational',
      referenceValue:'0',assumptionPath:'unsure'
    };
  }
  function close(){if(overlay){overlay.remove();overlay=null;}}
  function open(){
    if(overlay)overlay.remove();
    statement='';
    form=freshForm();
    assessment=null;
    selectedMethod=null;
    activeDataset=AppState.get('activeDataset');
    overlay=el('div',{class:'advisor-overlay',role:'presentation'});
    overlay.addEventListener('click',event=>{if(event.target===overlay)close();});
    document.body.appendChild(overlay);
    renderIntro();
  }
  function shell(title,subtitle){
    const box=el('section',{class:'advisor-dialog advisor-dialog-intelligence',role:'dialog','aria-modal':'true','aria-label':title});
    const header=el('header',{class:'advisor-header'},
      el('div',{class:'advisor-kicker'},'SOCIOSTAT · RESEARCH INTELLIGENCE'),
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
  function setFormPath(path,value){
    const parts=String(path).split('.');
    let target=form;
    for(let index=0;index<parts.length-1;index++){
      if(!target[parts[index]]||typeof target[parts[index]]!=='object')target[parts[index]]={};
      target=target[parts[index]];
    }
    target[parts[parts.length-1]]=value;
  }

  function section(title,description){
    return el('section',{class:'advisor-form-section'},
      el('div',{class:'advisor-form-section-heading'},
        el('h3',{},title),
        description?el('p',{},description):null));
  }
  function addSelect(parent,key,label,options,selected,help){
    const wrap=el('label',{class:'advisor-field'});
    wrap.append(el('span',{class:'advisor-field-label'},label));
    if(help)wrap.appendChild(el('small',{class:'advisor-field-help'},help));
    const select=el('select',{class:'advisor-select','aria-label':label});
    select.appendChild(el('option',{value:''},t('Choose an option','Pilih salah satu')));
    options.forEach(option=>{
      select.appendChild(el('option',{value:option.value},I18N.getLang()==='id'?option.id:option.en));
    });
    select.value=selected||'';
    // A displayed default is already a user-visible choice. Persist it into
    // the form model immediately; relying only on "change" misses untouched
    // defaults and attempts to re-select the current option.
    if(selected!==undefined&&selected!==null&&selected!==''&&select.value!==''){
      setFormPath(key,select.value);
    }
    select.addEventListener('change',()=>{
      setFormPath(key,select.value);
      assessment=null;
      if(['goal','comparisonDesign','effectAim','causalDesign','manual.outcomeKind','manual.predictorKind'].includes(key))renderDesign();
    });
    wrap.appendChild(select);
    parent.appendChild(wrap);
    return select;
  }
  function addInput(parent,key,label,defaultValue,opts={}){
    const wrap=el('label',{class:'advisor-field'});
    wrap.append(el('span',{class:'advisor-field-label'},label));
    if(opts.help)wrap.appendChild(el('small',{class:'advisor-field-help'},opts.help));
    const input=el('input',{class:'advisor-input',type:opts.type||'text',min:opts.min,step:opts.step||'any',placeholder:opts.placeholder||''});
    input.value=defaultValue==null?'':String(defaultValue);
    input.addEventListener('input',()=>{setFormPath(key,input.value);assessment=null;});
    wrap.appendChild(input);
    parent.appendChild(wrap);
    return input;
  }
  function variableOptions(datasetProfile,filter){
    return (datasetProfile&&datasetProfile.variables||[])
      .filter(variable=>!filter||filter(variable))
      .map(variable=>({
        value:variable.name,
        en:variable.name+' · '+variable.kind+' · '+variable.valid+' valid',
        id:variable.name+' · '+variable.kind+' · '+variable.valid+' valid'
      }));
  }
  function addVariableSelect(parent,key,label,profile,filter,selected,help){
    const options=variableOptions(profile,filter);
    return addSelect(parent,'variables.'+key,label,options,selected,help);
  }
  function addVariablePicker(parent,key,label,profile,filter,selected,minCount,help){
    const wrap=el('div',{class:'advisor-field advisor-variable-picker'});
    wrap.appendChild(el('span',{class:'advisor-field-label'},label));
    if(help)wrap.appendChild(el('small',{class:'advisor-field-help'},help));
    const current=Array.isArray(selected)?selected.slice():[];
    const list=el('div',{class:'advisor-variable-list'});
    const options=variableOptions(profile,filter);
    options.forEach(option=>{
      const variable=profile.variables.find(item=>item.name===option.value);
      const checkbox=el('input',{type:'checkbox',value:option.value});
      checkbox.checked=current.includes(option.value);
      checkbox.addEventListener('change',()=>{
        const index=current.indexOf(option.value);
        if(checkbox.checked&&index===-1)current.push(option.value);
        else if(!checkbox.checked&&index!==-1)current.splice(index,1);
        setFormPath('variables.'+key,current.slice());
        count.textContent=current.length+' '+t('selected','dipilih')+' · '+t('minimum','minimal')+' '+minCount;
        assessment=null;
      });
      list.appendChild(el('label',{class:'advisor-variable-option'},
        checkbox,
        el('span',{class:'advisor-variable-option-copy'},
          el('strong',{},option.value),
          el('small',{},variable.kind+' · '+variable.valid+' '+t('valid','valid')+' · '+variable.missing+' '+t('missing','hilang')))));
    });
    const count=el('small',{class:'advisor-picker-count'},current.length+' '+t('selected','dipilih')+' · '+t('minimum','minimal')+' '+minCount);
    if(!options.length)list.appendChild(el('div',{class:'advisor-empty-vars'},t(
      'No visible variables match this requirement.',
      'Tidak ada variabel yang terlihat dan sesuai dengan kebutuhan ini.'
    )));
    wrap.append(list,count);
    parent.appendChild(wrap);
    return wrap;
  }
  function addManualKind(parent,key,label,selected,includeBinary){
    const options=KIND_OPTIONS.filter(option=>includeBinary||option.value!=='binary');
    const validSelection=options.some(option=>option.value===selected);
    const initialValue=validSelection?selected:'numeric';
    setFormPath('manual.'+key,initialValue);
    return addSelect(parent,'manual.'+key,label,options,initialValue);
  }
  function renderIntro(){
    const ui=shell(t('Research & Analysis Intelligence','Kecerdasan Penelitian & Analisis'),
      t('Describe the research question first. Then confirm the design and variables so the method is selected for the right reason.',
        'Ceritakan pertanyaan penelitian terlebih dahulu. Setelah itu konfirmasi rancangan dan variabel agar metode dipilih dengan alasan yang tepat.'));
    ui.body.appendChild(el('div',{class:'advisor-principle-note'},
      el('strong',{},t('The advisor does not decide from keywords alone.','Pemandu tidak mengambil keputusan hanya dari kata kunci.')),
      el('span',{},t('It separates research objective, study design, measurement level, and data readiness.',
        'Sistem membedakan tujuan penelitian, rancangan studi, tingkat pengukuran, dan kesiapan data.'))));
    const label=el('label',{class:'advisor-field'},
      el('span',{class:'advisor-field-label'},t('Research question or short description','Pertanyaan atau deskripsi singkat penelitian')));
    const input=el('textarea',{class:'advisor-textarea advisor-statement',rows:'4',
      placeholder:t('Example: Does exposure to anti-smoking content relate to stigma toward smokers among university students?',
        'Contoh: Apakah terpaan konten antirokok berhubungan dengan stigma terhadap perokok pada mahasiswa?')});
    input.value=statement;
    label.appendChild(input);
    ui.body.appendChild(label);
    const examples=el('div',{class:'advisor-examples'});
    [
      t('Relationship between education and political participation','Hubungan pendidikan dengan partisipasi politik'),
      t('Compare attitude scores before and after a program','Membandingkan skor sikap sebelum dan sesudah program'),
      t('Predict a numeric outcome from several numeric factors','Memprediksi hasil numerik dari beberapa faktor numerik'),
      t('Check reliability of questionnaire items','Menguji reliabilitas butir kuesioner')
    ].forEach(example=>examples.appendChild(el('button',{type:'button',class:'advisor-example',onclick:()=>{input.value=example;statement=example;}},example)));
    ui.body.appendChild(examples);
    const profile=ResearchIntelligence.profileDataset(activeDataset);
    if(profile.available){
      ui.body.appendChild(el('div',{class:'advisor-dataset-banner'},
        el('span',{class:'advisor-dataset-live'}),
        el('div',{},
          el('strong',{},profile.name),
          el('small',{},profile.observations+' '+t('usable observations','observasi terpakai')+' · '+profile.variables.length+' '+t('variables','variabel')))));
    }else{
      ui.body.appendChild(el('div',{class:'advisor-dataset-banner advisor-no-dataset'},
        el('span',{},'ⓘ'),
        el('div',{},
          el('strong',{},t('No active dataset','Belum ada dataset aktif')),
          el('small',{},t('You can still explore the method logic, but variable compatibility cannot be verified until data are loaded.',
            'Anda tetap dapat mempelajari alur pemilihan metode, tetapi kecocokan variabel belum dapat diverifikasi sebelum data dimuat.')))));
    }
    ui.footer.appendChild(el('button',{type:'button',class:'advisor-open',onclick:()=>{
      statement=input.value.trim();
      if(!statement){notify(t('Write the research question first.','Tuliskan pertanyaan penelitian terlebih dahulu.'),'warning');return;}
      const suggested=ResearchIntelligence.detectGoal(statement);
      form=freshForm();
      form.goal=suggested||null;
      renderDesign();
    }},t('Continue to research design','Lanjutkan ke rancangan penelitian')));
  }
  function renderDesign(){
    activeDataset=AppState.get('activeDataset');
    const profile=ResearchIntelligence.profileDataset(activeDataset);
    const ui=shell(t('Confirm the research design','Konfirmasi rancangan penelitian'),
      t('A method depends on how variables are measured and how observations are arranged. Correct the suggested objective if needed.',
        'Metode bergantung pada cara variabel diukur dan bagaimana observasi disusun. Ubah tujuan yang disarankan bila tidak sesuai.'));
    ui.body.appendChild(el('div',{class:'advisor-progress'},t('STEP 1 · RESEARCH DESIGN','LANGKAH 1 · RANCANGAN PENELITIAN')));
    const goalSection=section(t('1. Main research objective','1. Tujuan utama penelitian'),
      t('The text is only a clue. Confirm the actual question you want to answer.',
        'Teks hanya menjadi petunjuk. Konfirmasi pertanyaan yang benar-benar ingin dijawab.'));
    addSelect(goalSection,'goal',t('What do you want to find out?','Apa yang ingin diketahui?'),GOALS,form.goal);
    ui.body.appendChild(goalSection);

    if(profile.available){
      ui.body.appendChild(el('div',{class:'advisor-dataset-banner'},
        el('span',{class:'advisor-dataset-live'}),
        el('div',{},el('strong',{},profile.name),
          el('small',{},profile.observations+' '+t('usable observations','observasi terpakai')+' · '+profile.variables.length+' '+t('visible variables','variabel terlihat')))));
    }else{
      ui.body.appendChild(el('div',{class:'advisor-dataset-banner advisor-no-dataset'},
        el('span',{},'ⓘ'),el('div',{},el('strong',{},t('Working without a dataset','Bekerja tanpa dataset')),
          el('small',{},t('Choose measurement types manually. The final recommendation will not be checked against real observations.',
            'Pilih jenis pengukuran secara manual. Rekomendasi akhir belum dapat dicocokkan dengan observasi nyata.')))));
    }

    if(form.goal==='describe'){
      const part=section(t('2. Variable to describe','2. Variabel yang akan digambarkan'),
        t('Measurement level matters: numeric codes for categories should not be treated as scale measurements.',
          'Tingkat pengukuran penting: kode angka untuk kategori tidak boleh otomatis diperlakukan sebagai data skala.'));
      if(profile.available)addVariableSelect(part,'target',t('Variable','Variabel'),profile,null,form.variables.target);
      else addManualKind(part,'targetKind',t('Variable measurement level','Tingkat pengukuran variabel'),form.manual.targetKind);
      ui.body.appendChild(part);
    }

    if(form.goal==='relationship'){
      const part=section(t('2. Variables in the relationship','2. Variabel dalam hubungan'),
        t('Choose two distinct variables. The system will distinguish numeric, ordinal, and categorical pairs.',
          'Pilih dua variabel yang berbeda. Sistem akan membedakan pasangan numerik, ordinal, dan kategorik.'));
      if(profile.available){
        addVariableSelect(part,'x',t('Variable X','Variabel X'),profile,null,form.variables.x);
        addVariableSelect(part,'y',t('Variable Y','Variabel Y'),profile,null,form.variables.y);
      }else{
        addManualKind(part,'xKind',t('Measurement level of X','Tingkat pengukuran X'),form.manual.xKind,true);
        addManualKind(part,'yKind',t('Measurement level of Y','Tingkat pengukuran Y'),form.manual.yKind,true);
      }
      addSelect(part,'relationshipPattern',t('Expected relationship shape','Bentuk hubungan yang diperkirakan'),[
        {value:'linear',en:'Approximately linear',id:'Mendekati linear'},
        {value:'monotonic',en:'Monotonic, not necessarily linear',id:'Monotonik, belum tentu linear'},
        {value:'unsure',en:'Not sure yet',id:'Belum yakin'}
      ],form.relationshipPattern);
      ui.body.appendChild(part);
    }

    if(form.goal==='compare'){
      const part=section(t('2. Comparison design','2. Rancangan perbandingan'),
        t('The same people measured twice is not the same design as two independent groups.',
          'Orang yang sama diukur dua kali berbeda dengan dua kelompok independen.'));
      addSelect(part,'comparisonDesign',t('How are measurements arranged?','Bagaimana pengukuran disusun?'),[
        {value:'independent',en:'Independent groups',id:'Kelompok independen'},
        {value:'paired',en:'Two paired measurements',id:'Dua pengukuran berpasangan'},
        {value:'repeated',en:'Three or more repeated measurements',id:'Tiga atau lebih pengukuran berulang'},
        {value:'one_sample',en:'One sample versus a reference value',id:'Satu sampel dibandingkan nilai acuan'}
      ],form.comparisonDesign);
      if(form.comparisonDesign==='independent'){
        if(profile.available){
          addVariableSelect(part,'outcome',t('Outcome variable (Y)','Variabel hasil (Y)'),profile,null,form.variables.outcome);
          addVariableSelect(part,'group',t('Grouping variable (X)','Variabel kelompok (X)'),profile,null,form.variables.group);
        }else{
          addManualKind(part,'outcomeKind',t('Outcome measurement level','Tingkat pengukuran hasil'),form.outcomeKind,true);
          addSelect(part,'groupCount',t('Number of independent groups','Jumlah kelompok independen'),[
            {value:'two',en:'Exactly two groups',id:'Tepat dua kelompok'},
            {value:'threeplus',en:'Three or more groups',id:'Tiga atau lebih kelompok'}
          ],form.groupCount);
        }
        addSelect(part,'distribution',t('How does the numeric outcome look?','Bagaimana bentuk variabel hasil numerik?'),[
          {value:'parametric',en:'Roughly symmetric, no severe outliers',id:'Kurang lebih simetris, tanpa pencilan berat'},
          {value:'ordinal_or_skewed',en:'Ordinal or strongly skewed',id:'Ordinal atau sangat menceng'},
          {value:'unsure',en:'Not sure; I need to inspect it',id:'Belum yakin; perlu diperiksa'}
        ],form.distribution);
      }else if(form.comparisonDesign==='paired'||form.comparisonDesign==='repeated'){
        if(profile.available)addVariablePicker(part,'measurements',form.comparisonDesign==='paired'
          ?t('Before and after variables','Variabel sebelum dan sesudah')
          :t('Repeated-measure variables','Variabel pengukuran berulang'),
          profile,variable=>variable.kind==='numeric'||variable.kind==='ordinal',form.variables.measurements,
          form.comparisonDesign==='paired'?2:3,
          t('Choose variables from the same participants or matched units.','Pilih variabel dari peserta atau unit yang sama/berpasangan.'));
        else{
          addManualKind(part,'outcomeKind',t('Measurement level','Tingkat pengukuran'),form.outcomeKind,true);
          addInput(part,'manual.measurementCount',t('Number of measurements','Jumlah pengukuran'),form.manual.measurementCount|| (form.comparisonDesign==='paired'?2:3),{type:'number',min:2});
          addSelect(part,'distribution',t('Distribution of paired differences','Distribusi selisih pengukuran'),[
            {value:'parametric',en:'Roughly symmetric',id:'Kurang lebih simetris'},
            {value:'ordinal_or_skewed',en:'Ordinal or strongly skewed',id:'Ordinal atau sangat menceng'},
            {value:'unsure',en:'Not sure',id:'Belum yakin'}
          ],form.distribution);
        }
      }else if(form.comparisonDesign==='one_sample'){
        if(profile.available)addVariableSelect(part,'outcome',t('Numeric variable','Variabel numerik'),profile,variable=>variable.kind==='numeric',form.variables.outcome);
        else addManualKind(part,'outcomeKind',t('Outcome measurement level','Tingkat pengukuran hasil'),form.outcomeKind);
        addInput(part,'referenceValue',t('Reference value','Nilai acuan'),form.referenceValue,{type:'number',help:t('Example: compare a sample mean with 50.','Contoh: membandingkan rata-rata sampel dengan 50.')});
      }
      ui.body.appendChild(part);
    }

    if(form.goal==='effect'){
      const part=section(t('2. Outcome and predictors','2. Variabel hasil dan prediktor'),
        t('“Effect” in a research title does not automatically mean that a statistical model proves causality.',
          'Kata “pengaruh” dalam judul penelitian tidak otomatis berarti model statistik membuktikan kausalitas.'));
      if(profile.available){
        addVariableSelect(part,'outcome',t('Outcome variable (Y)','Variabel hasil (Y)'),profile,null,form.variables.outcome);
        addVariablePicker(part,'predictors',t('Predictor variable(s) (X)','Variabel prediktor (X)'),profile,null,form.variables.predictors,1);
      }else{
        addManualKind(part,'outcomeKind',t('Measurement level of Y','Tingkat pengukuran Y'),form.manual.outcomeKind||form.outcomeKind,true);
        if(form.manual.outcomeKind==='binary')addSelect(part,'manual.binaryCoding',t('How is the event category coded?','Bagaimana kategori kejadian dikodekan?'),[
          {value:'zero_one',en:'0 = no / non-event, 1 = yes / event',id:'0 = tidak / bukan kejadian, 1 = ya / kejadian'},
          {value:'other',en:'Other coding / not sure',id:'Kode lain / belum yakin'}
        ],form.manual.binaryCoding||'');
        addManualKind(part,'predictorKind',t('Measurement level of X','Tingkat pengukuran X'),form.manual.predictorKind||form.predictorKind,true);
        addInput(part,'manual.predictorCount',t('Number of predictors','Jumlah prediktor'),form.manual.predictorCount||1,{type:'number',min:1});
        if(['categorical','ordinal'].includes(form.manual.predictorKind||form.predictorKind))addSelect(part,'manual.groupCount',t('Number of categories in the predictor','Jumlah kategori pada prediktor'),[
          {value:'two',en:'Two categories',id:'Dua kategori'},
          {value:'threeplus',en:'Three or more categories',id:'Tiga kategori atau lebih'}
        ],form.manual.groupCount||'');
      }
      addSelect(part,'effectAim',t('What is the aim of the model?','Apa tujuan model?'),[
        {value:'association',en:'Estimate an adjusted association',id:'Mengestimasi hubungan terkontrol'},
        {value:'prediction',en:'Predict an outcome',id:'Memprediksi hasil'},
        {value:'causal',en:'Support a causal claim',id:'Mendukung klaim kausal'}
      ],form.effectAim);
      if(form.effectAim==='causal')addSelect(part,'causalDesign',t('What is the study design?','Apa rancangan penelitiannya?'),[
        {value:'observational',en:'Observational (survey / non-randomized)',id:'Observasional (survei / tidak diacak)'},
        {value:'quasi_experimental',en:'Quasi-experimental',id:'Kuasi-eksperimental'},
        {value:'randomized',en:'Randomized experiment',id:'Eksperimen dengan pengacakan'}
      ],form.causalDesign);
      ui.body.appendChild(part);
    }

    if(form.goal==='reliability'||form.goal==='factor'||form.goal==='cluster'){
      const part=section(form.goal==='reliability'?t('2. Scale items','2. Butir skala'):
        form.goal==='factor'?t('2. Indicators for factor analysis','2. Indikator untuk analisis faktor'):
        t('2. Variables for clustering','2. Variabel untuk klaster'),
        form.goal==='reliability'
          ?t('Select items intended to measure the same construct.','Pilih butir yang dimaksudkan untuk mengukur konstruk yang sama.')
          :form.goal==='factor'
            ?t('Select numeric indicators that are theoretically related.','Pilih indikator numerik yang secara teoretis saling berhubungan.')
            :t('Select numeric features that describe the cases you want to group.','Pilih fitur numerik yang menggambarkan kasus yang ingin dikelompokkan.'));
      const min=form.goal==='reliability'?2:form.goal==='factor'?3:2;
      if(profile.available)addVariablePicker(part,'items',t('Variables','Variabel'),profile,
        variable=>form.goal==='cluster'?variable.kind==='numeric':(variable.kind==='numeric'||variable.kind==='ordinal'),form.variables.items,min);
      else{
        addInput(part,'manual.'+(form.goal==='reliability'?'itemCount':'variableCount'),t('Number of numeric variables','Jumlah variabel numerik'),(form.goal==='reliability'?form.manual.itemCount:form.manual.variableCount)||min,{type:'number',min});
        if(form.goal==='factor'||form.goal==='cluster')addInput(part,'manual.sampleSize',t('Approximate sample size','Perkiraan ukuran sampel'),form.manual.sampleSize||'',{type:'number',min:1});
      }
      if(form.goal==='cluster')addInput(part,'manual.clusterCount',t('Number of clusters (k)','Jumlah klaster (k)'),form.manual.clusterCount||3,{type:'number',min:2});
      ui.body.appendChild(part);
    }

    if(form.goal==='survival'){
      const part=section(t('2. Time and event variables','2. Variabel waktu dan kejadian'),
        t('Survival analysis must distinguish event cases from right-censored observations.',
          'Analisis survival harus membedakan kasus kejadian dan observasi yang tersensor.'));
      if(profile.available){
        addVariableSelect(part,'time',t('Time-to-event variable','Variabel waktu hingga kejadian'),profile,null,form.variables.time);
        addVariableSelect(part,'event',t('Event indicator (0 = censored, 1 = event)','Indikator kejadian (0 = tersensor, 1 = kejadian)'),profile,null,form.variables.event);
        addVariableSelect(part,'group',t('Optional group variable','Variabel kelompok (opsional)'),profile,null,form.variables.group);
      }else{
        addSelect(part,'manual.timeKind',t('Time variable type','Tipe variabel waktu'),[
          {value:'numeric',en:'Numeric / duration',id:'Numerik / durasi'},
          {value:'date',en:'Date/time',id:'Tanggal/waktu'}
        ],form.manual.timeKind||'numeric');
        addSelect(part,'manual.eventCoding',t('Event indicator coding','Pengodean indikator kejadian'),[
          {value:'zero_one',en:'0 = censored, 1 = event',id:'0 = tersensor, 1 = kejadian'},
          {value:'other',en:'Other / not sure',id:'Lainnya / belum yakin'}
        ],form.manual.eventCoding||'zero_one');
      }
      ui.body.appendChild(part);
    }

    if(!form.goal){
      ui.body.appendChild(el('div',{class:'advisor-block-note'},
        t('Choose a research objective to see the relevant design questions.','Pilih tujuan penelitian untuk menampilkan pertanyaan rancangan yang relevan.')));
    }
    ui.body.appendChild(el('div',{class:'advisor-privacy-note'},
      t('The advisor reads variable definitions and stored values to check basic compatibility. It does not edit the dataset.',
        'Pemandu membaca definisi variabel dan nilai tersimpan untuk memeriksa kecocokan dasar. Dataset tidak diubah.')));
    ui.footer.append(
      el('button',{type:'button',class:'advisor-back',onclick:renderIntro},t('Back','Kembali')),
      el('button',{type:'button',class:'advisor-open',onclick:runAssessment},t('Assess method fit','Nilai kecocokan metode'))
    );
  }

  function runAssessment(){
    activeDataset=AppState.get('activeDataset');
    assessment=ResearchIntelligence.assess(form,activeDataset);
    selectedMethod=assessment.primary?assessment.primary.id:null;
    renderAssessment();
  }
  function findCandidate(id){
    if(!assessment)return null;
    return [assessment.primary,...(assessment.alternatives||[])].filter(Boolean).find(candidate=>candidate.id===id)||null;
  }
  function methodLabel(candidate){
    return I18N.getLang()==='id'?candidate.label.id:candidate.label.en;
  }
  function textFor(item){
    if(!item)return '';
    return I18N.getLang()==='id'?item.id:item.en;
  }
  function openMethod(candidate){
    if(!candidate)return;
    activeDataset=AppState.get('activeDataset');
    const profile=ResearchIntelligence.profileDataset(activeDataset);
    if(!profile.available){
      close();
      notify(t('Load a dataset before running a procedure.','Muat dataset terlebih dahulu sebelum menjalankan prosedur.'),'info');
      App.navigate('data');
      return;
    }
    const p=candidate.parameters||{};
    const D=AnalysisDialogs;
    close();
    const variableNames=form.variables||{};
    switch(candidate.dialog){
      case 'openFrequencies': D.openFrequencies(p.variables||[]); break;
      case 'openDescriptives': D.openDescriptives(p.variables||[]); break;
      case 'openCrosstabs': D.openCrosstabs(p.row_variable,p.column_variable); break;
      case 'openCorrelation': D.openCorrelation(p.method,p.variables||[]); break;
      case 'openPointBiserial': D.openPointBiserial(p.binary_variable,p.numeric_variable,p.binary_one_value); break;
      case 'openOneSampleT': D.openOneSampleT(p.variables||[],p.referenceValue); break;
      case 'openIndepT': D.openIndepT(p.outcome,p.group,p.group1,p.group2); break;
      case 'openPairedT': D.openPairedT(p.before,p.after); break;
      case 'openOneWayANOVA': D.openOneWayANOVA(p.outcome,p.group); break;
      case 'openLinearRegression': D.openLinearRegression(p.outcome,p.predictors||[]); break;
      case 'openLogisticRegression': D.openLogisticRegression(p.outcome,p.predictors||[]); break;
      case 'openReliability': D.openReliability(p.items||[]); break;
      case 'openFactorAnalysis': D.openFactorAnalysis(p.variables||[],p.extraction||'paf'); break;
      case 'openNonparametric': D.openNonparametric(p.test,p); break;
      case 'openKMeans': D.openKMeans(p.variables||[],p.k||3); break;
      case 'openKaplanMeier': D.openKaplanMeier(p.time,p.event,p.group); break;
      default:
        notify(t('The selected procedure is not connected yet.','Prosedur terpilih belum terhubung.'),'warning');
    }
  }
  function candidateCard(candidate,isPrimary){
    const card=el('article',{class:'advisor-method-card'+(isPrimary?' is-primary':'')});
    const top=el('div',{class:'advisor-method-top'},
      el('div',{},el('span',{class:'advisor-method-kicker'},isPrimary?t('MAIN RECOMMENDATION','REKOMENDASI UTAMA'):t('ALTERNATIVE','ALTERNATIF')),
        el('h3',{},methodLabel(candidate))),
      el('span',{class:'advisor-method-status'},isPrimary?t('Recommended','Disarankan'):t('Alternative','Alternatif')));
    card.appendChild(top);
    card.appendChild(el('p',{class:'advisor-method-reason'},textFor(candidate.why)));
    if(candidate.caution)card.appendChild(el('div',{class:'advisor-method-caution'},
      el('strong',{},t('Important considerations','Hal yang perlu diperhatikan')),
      el('p',{},textFor(candidate.caution))));
    card.appendChild(el('button',{type:'button',class:isPrimary?'advisor-open':'advisor-back',onclick:()=>openMethod(candidate)},
      t('Use this procedure','Gunakan prosedur ini')));
    return card;
  }
  function renderAssessment(){
    const ui=shell(t('Method assessment','Penilaian metode'),
      t('Read why the method fits, what must be checked, and what the current engine cannot do.',
        'Pelajari alasan kecocokan metode, hal yang perlu diperiksa, dan batas kemampuan mesin statistik saat ini.'));
    ui.body.appendChild(el('div',{class:'advisor-progress'},t('STEP 2 · RECOMMENDATION','LANGKAH 2 · REKOMENDASI')));
    const statusLabel=assessment.status==='ready'?t('Basic fit identified','Kecocokan dasar ditemukan'):
      assessment.status==='review'?t('Fit identified · review assumptions','Kecocokan ditemukan · tinjau asumsi'):
      assessment.status==='blocked'?t('No safe recommendation yet','Belum ada rekomendasi yang aman'):
      t('More information needed','Informasi tambahan diperlukan');
    const status=el('div',{class:'advisor-readiness advisor-readiness-'+assessment.status},
      el('strong',{},statusLabel),
      el('span',{},assessment.status==='ready'
        ?t('Required inputs and basic data types are compatible.','Input wajib dan tipe data dasar sudah sesuai.')
        :assessment.status==='review'
          ?t('A procedure can be suggested, but the listed checks still matter.','Prosedur dapat disarankan, tetapi hal yang tercantum tetap perlu diperiksa.')
          :t('The current information or data do not support a reliable procedure choice.','Informasi atau data saat ini belum mendukung pemilihan prosedur yang dapat dipercaya.')));
    ui.body.appendChild(status);
    if(assessment.dataset.available){
      const s=assessment.dataset;
      ui.body.appendChild(el('div',{class:'advisor-dataset-summary'},
        el('strong',{},s.name),
        el('span',{},s.observations+' '+t('usable observations','observasi terpakai')),
        el('span',{},s.variables.length+' '+t('visible variables','variabel terlihat')),
        assessment.completeCases!=null?el('span',{},assessment.completeCases+' '+t('complete cases for selected variables','kasus lengkap pada variabel terpilih')):null));
      const selected=(assessment.selectedVariables||[]).map(name=>s.variables.find(variable=>variable.name===name)).filter(Boolean);
      if(selected.length){
        const list=el('div',{class:'advisor-selected-profile-list'});
        selected.forEach(variable=>list.appendChild(el('div',{class:'advisor-selected-profile'},
          el('strong',{},variable.name),
          el('span',{},variable.kind+' · '+variable.valid+' '+t('valid','valid')+' · '+variable.missing+' '+t('missing','hilang')+
            ' · '+variable.distinctCount+' '+t('distinct','nilai unik')))));
        ui.body.appendChild(list);
      }
    }else{
      ui.body.appendChild(el('div',{class:'advisor-no-dataset-note'},
        t('This recommendation is based on the design you described only. Load a dataset to verify variable types and usable cases.',
          'Rekomendasi ini hanya didasarkan pada rancangan yang Anda jelaskan. Muat dataset untuk memeriksa tipe variabel dan kasus yang dapat digunakan.')));
    }

    if(assessment.primary){
      const primary=findCandidate(selectedMethod)||assessment.primary;
      ui.body.appendChild(candidateCard(primary,true));
      if(assessment.alternatives.length){
        const altSection=section(t('Other reasonable options','Pilihan lain yang masuk akal'),
          t('Choose an alternative when its assumptions or research purpose fit better.',
            'Pilih alternatif ketika asumsi atau tujuan penelitiannya lebih sesuai.'));
        assessment.alternatives.forEach(candidate=>{
          const item=candidateCard(candidate,false);
          altSection.appendChild(item);
        });
        ui.body.appendChild(altSection);
      }
    }
    if(assessment.issues.length){
      const issueBox=section(t('What must be clarified or corrected','Hal yang perlu diperjelas atau diperbaiki'),
        t('These are blockers, not cosmetic warnings. Resolve them before opening the procedure.',
          'Ini merupakan penghambat, bukan sekadar peringatan tampilan. Selesaikan sebelum membuka prosedur.'));
      assessment.issues.forEach(issue=>issueBox.appendChild(el('div',{class:'advisor-issue-item'},'• '+textFor(issue))));
      ui.body.appendChild(issueBox);
    }
    if(assessment.cautions.length){
      const cautionBox=section(t('Data and design checks','Pemeriksaan data dan rancangan'),
        t('These checks help prevent a technically successful but substantively misleading analysis.',
          'Pemeriksaan ini mencegah analisis yang berhasil secara teknis tetapi menyesatkan secara substantif.'));
      assessment.cautions.forEach(caution=>cautionBox.appendChild(el('div',{class:'advisor-caution-item advisor-caution-'+caution.level},textFor(caution))));
      ui.body.appendChild(cautionBox);
    }
    if(form.goal==='effect'&&form.effectAim==='causal'){
      ui.body.appendChild(el('div',{class:'advisor-causal-note'},
        el('strong',{},t('Causal interpretation needs more than regression.','Penafsiran kausal membutuhkan lebih dari regresi.')),
        el('p',{},t('The selected procedure estimates a model under its assumptions. It does not, by itself, eliminate confounding, reverse causality, selection bias, or measurement error.',
          'Prosedur terpilih mengestimasi model berdasarkan asumsi tertentu. Regresi tidak dengan sendirinya menghilangkan perancu, kausalitas terbalik, bias seleksi, atau kesalahan pengukuran.'))));
    }
    if(assessment.dataset.available&&assessment.cautions.some(item=>/missing value|nilai hilang/i.test(item.en+' '+item.id))){
      ui.body.appendChild(el('button',{type:'button',class:'advisor-quality-link',onclick:()=>{
        close();App.navigate('quality');
      }},t('Review Data Quality first →','Periksa Kualitas Data terlebih dahulu →')));
    }
    ui.body.appendChild(el('div',{class:'advisor-explanation-note'},
      t('Why this recommendation? The system checks the research objective, measurement level, independent/paired design, selected variable types, and basic case availability. It does not infer a causal claim or treat a non-significant test as proof of an assumption.',
        'Mengapa metode ini dipilih? Sistem memeriksa tujuan penelitian, tingkat pengukuran, rancangan independen/berpasangan, tipe variabel terpilih, dan ketersediaan kasus dasar. Sistem tidak menyimpulkan klaim kausal atau menganggap hasil uji tidak signifikan sebagai bukti terpenuhinya asumsi.')));
    ui.footer.append(
      el('button',{type:'button',class:'advisor-back',onclick:renderDesign},t('Edit design','Ubah rancangan')),
      el('button',{type:'button',class:'advisor-open',disabled:!assessment.primary||assessment.issues.length>0||!assessment.dataset.available,
        onclick:()=>openMethod(findCandidate(selectedMethod)||assessment.primary)},
        assessment.dataset.available?t('Open selected procedure','Buka prosedur terpilih'):t('Load data to continue','Muat data untuk melanjutkan'))
    );
  }

  function detectOutcome(statementText){
    const value=String(statementText||'').toLowerCase();
    const marker=value.search(/(?:variabel\s*y|outcome|dependent variable|variabel dependen|y\s*[:=]|\by\b)/);
    const section=marker>=0?value.slice(marker):'';
    if(!section)return null;
    if(/\b(biner|binary|ya\s*\/?\s*tidak|iya\s*\/?\s*tidak|0\s*\/\s*1|lulus\s*\/?\s*gagal)\b/.test(section))return 'binary';
    if(/\b(ordinal|likert|peringkat|ranking)\b/.test(section))return 'ordinal';
    if(/\b(kategorik|kategori|nominal|categorical|lebih dari dua kategori)\b/.test(section))return 'categorical';
    if(/\b(numerik|numeric|skala|interval|rasio|skor)\b/.test(section))return 'numeric';
    return null;
  }
  function detectPredictor(statementText){
    const value=String(statementText||'').toLowerCase();
    if(/sebelum dan sesudah|pre.?post|berpasangan|pengukuran berulang|same respondents/.test(value))return 'paired';
    if(/tiga kelompok|3 kelompok|lebih dari dua kelompok|three or more groups/.test(value))return 'threeplus';
    if(/dua kelompok|2 kelompok|two groups/.test(value))return 'two';
    if(/prediktor numerik|variabel numerik|beberapa prediktor|multiple predictors|skor x/.test(value))return 'numeric';
    return null;
  }
  function detectScale(statementText){
    const value=String(statementText||'').toLowerCase();
    if(/(?:keduanya|kedua variabel|dua variabel|both variables).*(?:ordinal|likert|ranked)|(?:ordinal|likert|ranked).*(?:keduanya|kedua variabel|dua variabel)/.test(value))return 'ordinal';
    if(/(?:keduanya|kedua variabel|dua variabel|both variables).*(?:kategorik|kategori|categorical)|(?:kategorik|kategori|categorical).*(?:keduanya|kedua variabel|dua variabel)/.test(value))return 'categorical';
    if(/(?:keduanya|kedua variabel|dua variabel|both variables).*(?:numerik|numeric|skala|interval|rasio)|(?:numerik|numeric|skala|interval|rasio).*(?:keduanya|kedua variabel|dua variabel)/.test(value))return 'numeric';
    return null;
  }
  return {
    open,close,detectGoal:ResearchIntelligence.detectGoal,detectOutcome,detectPredictor,detectScale,
    assess:(input,dataset)=>ResearchIntelligence.assess(input,dataset)
  };
})();
