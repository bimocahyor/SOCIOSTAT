/* Standard statistical critical-value reference tools */
const StatisticalTables = (() => {
  const T = (en, id) => I18N.getLang() === 'id' ? id : en;
  const fmt = (v, d=3) => Number.isFinite(v) ? Number(v.toFixed(d)).toLocaleString(I18N.getLang()==='id'?'id-ID':'en-US',{minimumFractionDigits:d,maximumFractionDigits:d}) : '—';

  function inverseUpper(cdf, alpha) {
    if (!(alpha > 0 && alpha < 1)) throw new Error(T('Alpha must be between 0 and 1.','Alpha harus di antara 0 dan 1.'));
    let lo = 0, hi = 1;
    for (let i=0; i<100 && cdf(hi) < 1-alpha; i++) hi *= 2;
    if (!Number.isFinite(hi) || cdf(hi) < 1-alpha) throw new Error(T('Could not find a critical value for these degrees of freedom.','Nilai kritis tidak ditemukan untuk derajat bebas tersebut.'));
    for (let i=0; i<120; i++) {
      const mid = (lo+hi)/2;
      if (cdf(mid) < 1-alpha) lo=mid; else hi=mid;
      if (hi-lo < 1e-10*Math.max(1,mid)) break;
    }
    return (lo+hi)/2;
  }

  function lookup(kind, p={}) {
    const alpha = Number(p.alpha == null ? 0.05 : p.alpha);
    if (!(alpha>0 && alpha<1)) throw new Error(T('Alpha must be greater than 0 and less than 1.','Alpha harus lebih dari 0 dan kurang dari 1.'));
    if (kind === 't') {
      const df = Number(p.df), tail = p.tail || 'two';
      if (!(df>0)) throw new Error(T('Degrees of freedom must be positive.','Derajat bebas harus positif.'));
      const prob = tail==='two' ? 1-alpha/2 : tail==='left' ? alpha : 1-alpha;
      return {label:'t',value:StudentTCalc.tPpf(prob,df),df,alpha,tail};
    }
    if (kind === 'z') {
      const tail=p.tail||'two';
      const upperAlpha=tail==='two'?alpha/2:alpha;
      const upper=inverseUpper(x=>Stats.normCdf(x),upperAlpha);
      const z=tail==='left'?-upper:upper;
      return {label:'Z',value:z,alpha,tail};
    }
    if (kind === 'chi2') {
      const df=Number(p.df);
      if (!(df>0)) throw new Error(T('Degrees of freedom must be positive.','Derajat bebas harus positif.'));
      return {label:'χ²',value:inverseUpper(x=>Stats.chi2Cdf(x,df),alpha),df,alpha,tail:'right'};
    }
    if (kind === 'f') {
      const df1=Number(p.df1),df2=Number(p.df2);
      if (!(df1>0&&df2>0)) throw new Error(T('Both F degrees of freedom must be positive.','Kedua derajat bebas F harus positif.'));
      return {label:'F',value:inverseUpper(x=>Stats.fCdf(x,df1,df2),alpha),df1,df2,alpha,tail:'right'};
    }
    if (kind === 'r') {
      const n=Number(p.n),tail=p.tail||'two';
      if (!(Number.isInteger(n)&&n>2)) throw new Error(T('Sample size must be an integer greater than 2.','Ukuran sampel harus berupa bilangan bulat lebih dari 2.'));
      const df=n-2,prob=tail==='two'?1-alpha/2:1-alpha,t=StudentTCalc.tPpf(prob,df);
      return {label:'r',value:Math.sqrt(t*t/(t*t+df)),n,df,alpha,tail};
    }
    throw new Error('Unknown distribution');
  }

  function render(container) {
    const id=I18N.getLang()==='id';
    const t=(en,indo)=>id?indo:en;
    let active='t',alpha=.05,tail='two',df=10,df1=1,df2=10,n=30;
    container.innerHTML='';
    const root=el('section',{class:'stat-tables-page'});
    const head=el('header',{class:'stat-tables-header'},
      el('div',{class:'formula-eyebrow'},'REFERENCE VALUES'),
      el('h2',{},t('Statistical Critical-Value Tables','Tabel Nilai Kritis Statistik')),
      el('p',{},t('Look up standard critical values by distribution, significance level, and degrees of freedom.','Cari nilai kritis standar berdasarkan distribusi, tingkat signifikansi, dan derajat bebas.'))
    );
    const tabs=el('div',{class:'stat-table-tabs'});
    const controls=el('div',{class:'stat-table-controls'});
    const result=el('div',{class:'stat-table-result'});
    const grid=el('div',{class:'stat-table-grid'});
    const note=el('p',{class:'stat-table-note'});
    const distLabels=id
      ? [['t','Distribusi t Student'],['z','Normal Z'],['chi2','Chi-Square'],['f','Distribusi F'],['r','Korelasi r Pearson']]
      : [['t','Student t'],['z','Normal Z'],['chi2','Chi-Square'],['f','F Distribution'],['r','Pearson r']];

    function control(label,value,opts,onChange) {
      const wrap=el('label',{class:'stat-table-control'},el('span',{},label));
      const node=opts ? el('select',{class:'formula-field-control'}) : el('input',{type:'number',class:'formula-field-control',step:'any',value:String(value)});
      if(opts) {
        opts.forEach(o=>node.appendChild(el('option',{value:String(o.value)},o.label)));
        node.value=String(value);
      }
      node.addEventListener('change',()=>onChange(opts?node.value:Number(node.value)));
      wrap.appendChild(node);
      return wrap;
    }
    function show(r) {
      result.innerHTML='';
      const cards=el('div',{class:'stat-table-result-cards'});
      const entries=[
        [t('Distribution','Distribusi'),r.label],
        ...(r.df!=null?[[t('Degrees of freedom','Derajat bebas'),r.df]]:[]),
        ...(r.df1!=null?[[t('Numerator df','Db pembilang'),r.df1],[t('Denominator df','Db penyebut'),r.df2]]:[]),
        ...(r.n!=null?[[t('Sample size','Ukuran sampel'),r.n]]:[]),
        ['α',r.alpha],
        [t('Tail','Arah uji'),r.tail==='two'?t('Two-tailed','Dua arah'):r.tail==='left'?t('Left-tailed','Kiri'):t('Right-tailed','Kanan')]
      ];
      entries.forEach(entry=>{
        const card=el('div',{class:'stat-table-result-card'});
        card.append(el('span',{},entry[0]),el('strong',{},String(entry[1])));
        cards.appendChild(card);
      });
      const critical=el('div',{class:'stat-table-critical'});
      critical.append(el('span',{},t('Critical value','Nilai kritis')),el('strong',{},fmt(r.value,4)));
      result.append(cards,critical);
    }
    function renderTReference() {
      const tbl=StudentTCalc.T_TABLE, dfs=StudentTCalc.T_TABLE_DFS;
      const headers=[.25,.10,.05,.025,.01];
      const table=el('table',{class:'stat-reference-table'});
      const hrow=el('tr');
      hrow.appendChild(el('th',{},'df'));
      headers.forEach(a=>hrow.appendChild(el('th',{},'α = '+a)));
      const thead=el('thead');thead.appendChild(hrow);
      const tbody=el('tbody');
      dfs.forEach(d=>{
        const row=el('tr',{class:Number(d)===Number(df)?'selected':''});
        row.appendChild(el('th',{},d===999?'∞':String(d)));
        headers.forEach(a=>{
          const val=tbl[d][a] != null ? tbl[d][a] : StudentTCalc.tPpf(1-a,Number(d));
          row.appendChild(el('td',{},fmt(val,3)));
        });
        tbody.appendChild(row);
      });
      table.append(thead,tbody);
      grid.innerHTML='';
      const scroll=el('div',{class:'stat-reference-scroll'});
      scroll.appendChild(table);
      grid.appendChild(scroll);
      note.textContent=t('The t reference values are rounded to three decimals and use one-tailed alpha. For a two-tailed test, use alpha/2 in the corresponding column.','Nilai referensi t dibulatkan tiga desimal dan menggunakan alpha satu arah. Untuk uji dua arah, gunakan alpha/2 pada kolom yang sesuai.');
    }
    function refresh() {
      controls.innerHTML='';
      const tails=[
        {value:'two',label:t('Two-tailed','Dua arah')},
        {value:'right',label:t('Right-tailed','Satu arah kanan')},
        {value:'left',label:t('Left-tailed','Satu arah kiri')}
      ];
      const alphas=[.20,.10,.05,.02,.01,.005,.001].map(v=>({value:v,label:String(v)}));
      try {
        let r;
        if(active==='t') {
          controls.append(control('df',df,null,v=>{df=v;refresh();}),
            control(t('Tail','Arah uji'),tail,tails,v=>{tail=v;refresh();}),
            control('α',alpha,alphas,v=>{alpha=Number(v);refresh();}));
          r=lookup('t',{df,tail,alpha});show(r);renderTReference();
        } else if(active==='z') {
          controls.append(control(t('Tail','Arah uji'),tail,tails,v=>{tail=v;refresh();}),
            control('α',alpha,alphas,v=>{alpha=Number(v);refresh();}));
          r=lookup('z',{tail,alpha});show(r);
          grid.innerHTML='';
          const quick=el('div',{class:'stat-quick-grid'});
          [.20,.10,.05,.02,.01,.001].forEach(a=>{
            const v=lookup('z',{tail:'two',alpha:a});
            quick.appendChild(el('div',{class:'stat-quick-card'},el('span',{},'α = '+a),el('strong',{},fmt(v.value,3))));
          });
          grid.appendChild(quick);
          note.textContent=t('Common two-tailed standard normal critical values.','Nilai kritis normal standar yang umum digunakan untuk uji dua arah.');
        } else if(active==='chi2') {
          controls.append(control('df',df,null,v=>{df=v;refresh();}),
            control(t('Right-tail alpha','Alpha ekor kanan'),alpha,[.20,.10,.05,.025,.01,.001].map(v=>({value:v,label:String(v)})),v=>{alpha=Number(v);refresh();}));
          r=lookup('chi2',{df,alpha});show(r);
          grid.innerHTML='';
          const quick=el('div',{class:'stat-quick-grid'});
          [1,2,3,4,5,10,15,20,25,30].forEach(d=>{
            const v=lookup('chi2',{df:d,alpha});
            quick.appendChild(el('div',{class:'stat-quick-card'},el('span',{},'df = '+d),el('strong',{},fmt(v.value,3))));
          });
          grid.appendChild(quick);
          note.textContent=t('Chi-square values are upper-tail critical values, calculated from the standard chi-square distribution.','Nilai Chi-Square merupakan nilai kritis ekor kanan dari distribusi Chi-Square standar.');
        } else if(active==='f') {
          controls.append(control(t('Numerator df','Db pembilang'),df1,null,v=>{df1=v;refresh();}),
            control(t('Denominator df','Db penyebut'),df2,null,v=>{df2=v;refresh();}),
            control(t('Right-tail alpha','Alpha ekor kanan'),alpha,[.20,.10,.05,.025,.01,.001].map(v=>({value:v,label:String(v)})),v=>{alpha=Number(v);refresh();}));
          r=lookup('f',{df1,df2,alpha});show(r);
          grid.innerHTML='';
          const quick=el('div',{class:'stat-quick-grid'});
          [1,2,3,4,5,10].forEach(a=>[5,10,20,30,60,120].forEach(b=>{
            const v=lookup('f',{df1:a,df2:b,alpha});
            quick.appendChild(el('div',{class:'stat-quick-card'},el('span',{},'df₁ '+a+' · df₂ '+b),el('strong',{},fmt(v.value,3))));
          }));
          grid.appendChild(quick);
          note.textContent=t('F values are upper-tail critical values based on numerator and denominator degrees of freedom.','Nilai F merupakan nilai kritis ekor kanan berdasarkan derajat bebas pembilang dan penyebut.');
        } else {
          controls.append(control(t('Sample size (n)','Ukuran sampel (n)'),n,null,v=>{n=v;refresh();}),
            control(t('Tail','Arah uji'),tail,tails,v=>{tail=v;refresh();}),
            control('α',alpha,alphas,v=>{alpha=Number(v);refresh();}));
          r=lookup('r',{n,tail,alpha});show(r);
          grid.innerHTML='';
          const quick=el('div',{class:'stat-quick-grid'});
          [10,20,30,50,100,200].forEach(size=>{
            const v=lookup('r',{n:size,tail,alpha});
            quick.appendChild(el('div',{class:'stat-quick-card'},el('span',{},'n = '+size),el('strong',{},fmt(v.value,3))));
          });
          grid.appendChild(quick);
          note.textContent=t('Pearson r critical values are derived from the t distribution with df = n − 2.','Nilai kritis r Pearson diturunkan dari distribusi t dengan df = n − 2.');
        }
      } catch(err) {
        result.innerHTML='';
        result.appendChild(el('div',{class:'formula-result-empty'},err.message||t('Lookup failed.','Pencarian gagal.')));
        grid.innerHTML='';
      }
    }
    distLabels.forEach(([key,label])=>{
      const button=el('button',{type:'button',class:'stat-table-tab'+(key===active?' active':'')},label);
      button.addEventListener('click',()=>{
        active=key;
        tabs.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b===button));
        refresh();
      });
      tabs.appendChild(button);
    });
    root.append(head,tabs,controls,result,grid,note);
    container.appendChild(root);
    refresh();
  }
  return {render,lookup};
})();