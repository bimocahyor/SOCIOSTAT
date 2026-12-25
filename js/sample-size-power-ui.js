/* SOCIOSTAT — Sample Size & Statistical Power UI */
const SampleSizePowerUI=(()=>{
  const t=(en,id)=>I18N.getLang()==="id"?id:en;
  const state={mode:"sample_size",testType:"one_sample_mean",alphaPct:"5",targetPowerPct:"80",alternative:"two",
    attritionPct:"0",sampleSizePerGroup:"64",d:".5",rho:".3",p0Pct:"50",p1Pct:"65",p2Pct:"65",f:".25",groups:"3",f2:".15",predictors:"5"};
  const number=value=>Number(value).toLocaleString(I18N.getLang()==="id"?"id-ID":"en-US",{maximumFractionDigits:0});
  const pct=value=>(Number(value)*100).toLocaleString(I18N.getLang()==="id"?"id-ID":"en-US",{minimumFractionDigits:1,maximumFractionDigits:2})+"%";

  function render(container){
    if(!container)return;
    container.innerHTML="";
    const page=el("div",{class:"ssp-page"});
    page.appendChild(el("header",{class:"ssp-header"},
      el("div",{class:"ssp-kicker"},"SOCIOSTAT · RESEARCH PLANNING"),
      el("h1",{},t("Sample Size & Statistical Power","Ukuran Sampel & Statistical Power")),
      el("p",{},t("Plan a defensible sample size before collecting data, or estimate statistical power for a sample you already have.",
        "Rencanakan jumlah sampel sebelum pengumpulan data, atau perkirakan statistical power berdasarkan jumlah sampel yang sudah tersedia."))));
    const layout=el("div",{class:"ssp-layout"});
    const formCard=el("section",{class:"ssp-card ssp-form-card","aria-label":t("Calculation settings","Pengaturan perhitungan")});
    const resultCard=el("section",{class:"ssp-card ssp-results-card","aria-live":"polite"});
    layout.append(formCard,resultCard);page.append(layout);
    page.appendChild(el("section",{class:"ssp-assumptions"},
      el("h2",{},t("Use the result responsibly","Gunakan hasil dengan bertanggung jawab")),
      el("p",{},t("Power depends on the expected effect, significance level, alternative, and design. Prefer effect estimates from relevant prior research or a pilot study.",
        "Power bergantung pada besar efek, taraf signifikansi, hipotesis alternatif, dan rancangan. Utamakan estimasi efek dari penelitian terdahulu yang relevan atau studi pendahuluan.")),
      el("p",{},t("80% is a common planning convention, not a universal rule. A larger sample cannot repair biased sampling, poor measurement, confounding, or an unsuitable design.",
        "80% merupakan acuan perencanaan yang umum, bukan aturan universal. Sampel lebih besar tidak memperbaiki pemilihan sampel yang bias, pengukuran buruk, perancu, atau rancangan yang tidak tepat."))));
    container.appendChild(page);

    const modeA=el("button",{type:"button",class:"ssp-mode-btn",onclick:()=>setMode("sample_size")},t("A priori · Sample size","A priori · Ukuran sampel"));
    const modeP=el("button",{type:"button",class:"ssp-mode-btn",onclick:()=>setMode("power")},t("Post-hoc · Power","Post-hoc · Power"));
    const modes=el("div",{class:"ssp-mode-switch",role:"group","aria-label":t("Calculation mode","Mode perhitungan")},modeA,modeP);
    const testLabel=el("label",{class:"ssp-field"},el("span",{class:"ssp-field-label"},t("Test family","Jenis pengujian")));
    const testSelect=el("select",{class:"ssp-select",onchange:e=>{state.testType=e.target.value;renderFields();clearResult();}});
    SampleSizePower.tests.forEach(x=>testSelect.appendChild(el("option",{value:x.value},I18N.getLang()==="id"?x.labelId:x.labelEn)));
    testLabel.appendChild(testSelect);
    const specific=el("div",{class:"ssp-field-grid"});
    const common=el("div",{class:"ssp-field-grid ssp-common-fields"});
    const calculateButton=el("button",{type:"button",class:"ssp-calculate-btn",onclick:calculate},t("Calculate","Hitung"));
    const resetButton=el("button",{type:"button",class:"ssp-reset-btn",onclick:reset},t("Reset","Atur ulang"));
    const actions=el("div",{class:"ssp-actions"},calculateButton,resetButton);
    formCard.append(el("div",{class:"ssp-card-heading"},
      el("h2",{},t("Analysis plan","Rencana analisis")),
      el("p",{},t("Choose a design that matches your research question.","Pilih rancangan yang sesuai dengan pertanyaan penelitian."))),
      modes,testLabel,specific,common,actions);

    function addNumber(parent,key,label,help,opts){
      const o=opts||{},wrap=el("label",{class:"ssp-field"});
      wrap.appendChild(el("span",{class:"ssp-field-label"},label));
      const input=el("input",{class:"ssp-input",type:"number",value:state[key],
        min:o.min==null?undefined:String(o.min),max:o.max==null?undefined:String(o.max),
        step:String(o.step==null?"any":o.step),oninput:e=>{state[key]=e.target.value;}});
      input.setAttribute("aria-label",label);wrap.appendChild(input);
      if(help)wrap.appendChild(el("small",{class:"ssp-field-help"},help));
      parent.appendChild(wrap);
    }
    function addChoice(parent,key,label,choices){
      const wrap=el("label",{class:"ssp-field"},el("span",{class:"ssp-field-label"},label));
      const select=el("select",{class:"ssp-select",onchange:e=>{state[key]=e.target.value;}});
      choices.forEach(item=>{
        const option=el("option",{value:item.value},item.label);
        if(item.value===state[key])option.selected=true;
        select.appendChild(option);
      });
      wrap.appendChild(select);parent.appendChild(wrap);
    }
    function renderCommon(){
      common.innerHTML="";
      addNumber(common,"alphaPct",t("Significance level α (%)","Taraf signifikansi α (%)"),
        t("A common planning value is 5%.","Nilai perencanaan yang umum adalah 5%."),{min:.1,max:49.9,step:.1});
      if(state.mode==="sample_size"){
        addNumber(common,"targetPowerPct",t("Target power (%)","Target power (%)"),
          t("80% is common; select a value appropriate to the study.","80% umum digunakan; pilih sesuai kebutuhan penelitian."),{min:51,max:99.9,step:1});
      }else{
        const label=state.testType==="multiple_regression"?t("Total analysed sample size","Jumlah total sampel yang dianalisis")
          :(state.testType==="independent_means"||state.testType==="two_proportions"||state.testType==="one_way_anova")
            ?t("Analysed sample size per group","Jumlah sampel analisis per kelompok")
            :t("Analysed sample size","Jumlah sampel yang dianalisis");
        addNumber(common,"sampleSizePerGroup",label,t("Enter usable cases retained for analysis, not the number initially approached.","Masukkan kasus yang dapat digunakan dalam analisis, bukan jumlah awal yang dihubungi."),{min:2,max:1000000,step:1});
      }
      if(!["one_way_anova","multiple_regression"].includes(state.testType)){
        addChoice(common,"alternative",t("Alternative hypothesis direction","Arah hipotesis alternatif"),[
          {value:"two",label:t("Two-sided (≠)","Dua arah (≠)")},
          {value:"greater",label:t("Greater / Group 1 higher (>)","Lebih besar / Kelompok 1 lebih tinggi (>)")},
          {value:"less",label:t("Less / Group 1 lower (<)","Lebih kecil / Kelompok 1 lebih rendah (<)")}
        ]);
      }
      addNumber(common,"attritionPct",t("Expected attrition / unusable cases (%)","Antisipasi kehilangan / data tidak dapat digunakan (%)"),
        t("Inflates the recruitment target; analysed sample size remains unchanged.","Menambah target rekrutmen; kebutuhan sampel analisis tidak berubah."),{min:0,max:94.9,step:.5});
    }
    function renderFields(){
      specific.innerHTML="";
      const type=state.testType;
      if(["one_sample_mean","paired_mean","independent_means"].includes(type)){
        const help=type==="paired_mean"?t("dz = mean paired difference / SD of paired differences.","dz = rata-rata selisih berpasangan / SD selisih berpasangan.")
          :type==="independent_means"?t("d = (Group 1 mean − Group 2 mean) / common planning SD.","d = (rata-rata Kelompok 1 − Kelompok 2) / SD perencanaan bersama.")
          :t("d = (population mean − null reference mean) / planning SD.","d = (rata-rata populasi − rata-rata acuan) / SD perencanaan.");
        addNumber(specific,"d",t("Expected standardized effect (Cohen's d)","Besar efek terstandar (Cohen's d)"),help,{min:-10,max:10,step:.01});
      }else if(type==="correlation"){
        addNumber(specific,"rho",t("Expected Pearson correlation (r)","Perkiraan korelasi Pearson (r)"),
          t("Use evidence from prior studies; the sign indicates direction.","Gunakan bukti penelitian terdahulu; tanda positif atau negatif menunjukkan arah hubungan."),{min:-.998,max:.998,step:.01});
      }else if(type==="one_proportion"){
        addNumber(specific,"p0Pct",t("Null / reference proportion (%)","Proporsi nol / acuan (%)"),
          t("The proportion stated in the null hypothesis.","Proporsi yang dinyatakan dalam hipotesis nol."),{min:.1,max:99.9,step:.1});
        addNumber(specific,"p1Pct",t("Expected proportion (%)","Proporsi yang diperkirakan (%)"),
          t("Expected under the research hypothesis.","Proporsi yang diperkirakan berdasarkan hipotesis penelitian."),{min:.1,max:99.9,step:.1});
      }else if(type==="two_proportions"){
        addNumber(specific,"p1Pct",t("Expected proportion · Group 1 (%)","Proporsi perkiraan · Kelompok 1 (%)"),"",{min:.1,max:99.9,step:.1});
        addNumber(specific,"p2Pct",t("Expected proportion · Group 2 (%)","Proporsi perkiraan · Kelompok 2 (%)"),"",{min:.1,max:99.9,step:.1});
      }else if(type==="one_way_anova"){
        addNumber(specific,"f",t("Expected effect size (Cohen's f)","Besar efek (Cohen's f)"),
          t("f = SD of group means / within-group SD.","f = SD rata-rata antarkelompok / SD dalam kelompok."),{min:.001,max:5,step:.01});
        addNumber(specific,"groups",t("Number of groups","Jumlah kelompok"),
          t("Balanced group sizes are assumed.","Perhitungan mengasumsikan ukuran kelompok seimbang."),{min:2,max:100,step:1});
      }else{
        addNumber(specific,"f2",t("Expected model effect (Cohen's f²)","Besar efek model (Cohen's f²)"),
          t("f² = R² / (1 − R²), for the overall model test.","f² = R² / (1 − R²), untuk pengujian model secara keseluruhan."),{min:.001,max:5,step:.01});
        addNumber(specific,"predictors",t("Number of predictors","Jumlah prediktor"),
          t("Count all predictors included in the full model.","Hitung seluruh prediktor yang dimasukkan ke model."),{min:1,max:200,step:1});
      }
      renderCommon();
      modeA.classList.toggle("active",state.mode==="sample_size");
      modeP.classList.toggle("active",state.mode==="power");
      modeA.setAttribute("aria-pressed",state.mode==="sample_size"?"true":"false");
      modeP.setAttribute("aria-pressed",state.mode==="power"?"true":"false");
      testSelect.value=state.testType;
    }
    function setMode(mode){state.mode=mode;renderFields();clearResult();}
    function emptyResult(){
      resultCard.appendChild(el("div",{class:"ssp-empty"},
        el("div",{class:"ssp-empty-icon"},"∑"),
        el("h2",{},t("Your calculation will appear here","Hasil perhitungan akan muncul di sini")),
        el("p",{},t("Choose a test family, enter the expected effect and study settings, then calculate.",
          "Pilih jenis pengujian, masukkan besar efek dan pengaturan penelitian, lalu tekan hitung."))));
    }
    function clearResult(){resultCard.innerHTML="";emptyResult();}
    function metric(label,value,detail,featured){
      const box=el("div",{class:"ssp-metric"+(featured?" ssp-metric-featured":"")},
        el("span",{class:"ssp-metric-label"},label),el("strong",{class:"ssp-metric-value"},value));
      if(detail)box.appendChild(el("small",{class:"ssp-metric-detail"},detail));return box;
    }
    function calculate(){
      const input={mode:state.mode,testType:state.testType,alpha:Number(state.alphaPct)/100,
        targetPower:Number(state.targetPowerPct)/100,alternative:state.alternative,
        attritionRate:Number(state.attritionPct)/100,sampleSizePerGroup:Number(state.sampleSizePerGroup),
        d:Number(state.d),rho:Number(state.rho),p0:Number(state.p0Pct)/100,p1:Number(state.p1Pct)/100,
        p2:Number(state.p2Pct)/100,f:Number(state.f),groups:Number(state.groups),f2:Number(state.f2),
        predictors:Number(state.predictors)};
      const result=SampleSizePower.calculate(input);resultCard.innerHTML="";
      if(!result.ok){
        const list=el("ul",{});
        result.errors.forEach(message=>list.appendChild(el("li",{},message)));
        resultCard.appendChild(el("div",{class:"ssp-error"},el("strong",{},t("Check the inputs","Periksa kembali input")),list));return;
      }
      const sample=result.mode==="sample_size",isId=I18N.getLang()==="id",test=state.testType;
      resultCard.appendChild(el("div",{class:"ssp-result-header"},
        el("div",{class:"ssp-result-kicker"},t("CALCULATION RESULT","HASIL PERHITUNGAN")),
        el("h2",{},sample?t("Required sample size","Kebutuhan ukuran sampel"):t("Estimated statistical power","Estimasi statistical power")),
        el("p",{},sample?t("The minimum analysed sample that reaches the selected target power.","Jumlah minimum sampel analisis untuk mencapai target power.")
          :t("Estimated probability of rejecting the null hypothesis when the stated effect is true.","Perkiraan peluang menolak hipotesis nol ketika efek yang dinyatakan benar."))));
      const metrics=el("div",{class:"ssp-metrics"});
      if(sample){
        metrics.append(metric(t("Minimum analysed sample","Minimum sampel analisis"),number(result.requiredTotal),
          t("Usable cases retained for analysis","Kasus yang dapat digunakan dalam analisis"),true));
        if(result.groups>1)metrics.append(metric(test==="one_way_anova"?t("Per group","Per kelompok"):t("Per group","Per kelompok"),
          number(result.sampleSizePerGroup),t("Balanced allocation","Alokasi seimbang")));
      }else{
        metrics.append(metric(t("Achieved power","Power yang diperoleh"),pct(result.achievedPower),
          t("Estimated under stated assumptions","Estimasi berdasarkan asumsi input"),true));
        metrics.append(metric(t("Analysed sample","Sampel yang dianalisis"),number(result.requiredTotal),
          result.groups>1?t("Total across all groups","Total seluruh kelompok"):t("Total model sample","Jumlah sampel model")));
      }
      metrics.append(metric(t("Recruitment target","Target rekrutmen"),number(result.recruitedTotal),
        result.attritionRate>0?t("Includes "+pct(result.attritionRate)+" anticipated attrition","Termasuk antisipasi kehilangan "+pct(result.attritionRate))
          :t("No attrition inflation applied","Tanpa penyesuaian kehilangan responden")));
      if(sample)metrics.append(metric(t("Achieved power at this n","Power pada jumlah sampel ini"),pct(result.achievedPower),
        t("Target: "+pct(result.targetPower),"Target: "+pct(result.targetPower))));
      else metrics.append(metric(t("Significance level α","Taraf signifikansi α"),pct(result.alpha),
        result.alternative==="two"?t("Two-sided test","Uji dua arah"):t("One-sided test","Uji satu arah")));
      resultCard.append(metrics);
      resultCard.appendChild(el("div",{class:"ssp-interpretation"},
        el("strong",{},t("Interpretation","Interpretasi")),
        el("p",{},sample?t("Plan to retain at least "+number(result.requiredTotal)+" analysable cases. Recruit approximately "+number(result.recruitedTotal)+" participants if the attrition assumption is realistic.",
          "Rencanakan minimal "+number(result.requiredTotal)+" kasus yang dapat dianalisis. Rekrut sekitar "+number(result.recruitedTotal)+" peserta apabila asumsi kehilangan responden realistis.")
          :t("Estimated power is "+pct(result.achievedPower)+". Compare it with the target specified in the study protocol; it is not the probability that the research hypothesis is true.",
            "Estimasi power adalah "+pct(result.achievedPower)+". Bandingkan dengan target dalam protokol penelitian; angka ini bukan peluang bahwa hipotesis penelitian benar."))));
      resultCard.appendChild(el("div",{class:"ssp-subheading"},
        el("h3",{},t("Method and assumptions","Metode dan asumsi")),el("span",{},result.method)));
      const notes=el("ul",{class:"ssp-notes"});
      result.notes.forEach(note=>notes.appendChild(el("li",{},note)));
      resultCard.appendChild(notes);
    }
    function reset(){
      Object.assign(state,{mode:"sample_size",testType:"one_sample_mean",alphaPct:"5",targetPowerPct:"80",alternative:"two",
        attritionPct:"0",sampleSizePerGroup:"64",d:".5",rho:".3",p0Pct:"50",p1Pct:"65",p2Pct:"65",
        f:".25",groups:"3",f2:".15",predictors:"5"});
      renderFields();clearResult();
    }
    renderFields();emptyResult();
  }
  return {render};
})();