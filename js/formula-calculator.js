/* SOCIOSTAT Formula & Statistics Calculator — pure calculations + browser UI. */
const FormulaCalculator = (() => {
  const CATEGORIES = ['Semua','Deskriptif','Sampling','Hubungan','Pengujian','Regresi','Instrumen'];
  const CATALOG = [
    {id:'descriptive',category:'Deskriptif',name:'Statistik Deskriptif',description:'Ringkas data numerik: mean, median, modus, rentang, varians, dan standar deviasi.',formula:'x̄ = Σx / n · s² = Σ(x − x̄)² / (n − 1) · s = √s²',
      fields:[{key:'values',label:'Data numerik',kind:'list',value:'10, 12, 15, 17, 21',help:'Pisahkan angka dengan koma, titik koma, spasi, atau baris baru.'}],
      calculate:i=>{const x=parseList(i.values,'Data numerik');if(x.length<2)throw Error('Masukkan minimal dua angka.');const a=x.slice().sort((u,v)=>u-v),m=mean(x),med=a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2,c=new Map();x.forEach(v=>c.set(v,(c.get(v)||0)+1));const max=Math.max(...c.values()),modes=max>1?[...c].filter(([,n])=>n===max).map(([v])=>v):[],v=sampleVariance(x),sd=Math.sqrt(v);return result('Ringkasan statistik berhasil dihitung.',[metric('Jumlah observasi (n)',x.length),metric('Mean',m),metric('Median',med),metric('Modus',modes.length?modes.join(', '):'Tidak ada modus tunggal'),metric('Minimum',a[0]),metric('Maksimum',a[a.length-1]),metric('Rentang',a[a.length-1]-a[0]),metric('Varians sampel (s²)',v),metric('Standar deviasi sampel (s)',sd)],'Mean memakai seluruh observasi. Varians dan standar deviasi menggunakan penyebut n − 1 (sampel).',['x̄ = Σx / n = '+fmt(m),'s² = Σ(xᵢ − x̄)² / (n − 1) = '+fmt(v),'s = √s² = '+fmt(sd)],['Modus ditampilkan hanya jika ada nilai yang paling sering muncul lebih dari sekali. Jika beberapa nilai memiliki frekuensi tertinggi yang sama, semuanya ditampilkan.']);}},
    {id:'percentage',category:'Deskriptif',name:'Persentase dan Proporsi',description:'Hitung proporsi bagian terhadap keseluruhan, misalnya persentase responden dalam kategori tertentu.',formula:'P = (f / N) × 100%',
      fields:[{key:'part',label:'Jumlah bagian (f)',kind:'number',value:'35'},{key:'total',label:'Jumlah keseluruhan (N)',kind:'number',value:'100'}],
      calculate:i=>{const f=num(i.part,'Jumlah bagian'),n=num(i.total,'Jumlah keseluruhan');if(n<=0)throw Error('Jumlah keseluruhan harus lebih besar dari nol.');if(f<0||f>n)throw Error('Jumlah bagian harus berada di antara nol dan jumlah keseluruhan.');const p=f/n*100;return result(fmt(p)+'%',[metric('Proporsi',f/n),metric('Persentase',p+'%'),metric('Sisa kasus',n-f)],'Sebanyak '+fmt(f)+' dari '+fmt(n)+' kasus termasuk bagian yang dihitung.',['P = (f / N) × 100%','P = ('+fmt(f)+' / '+fmt(n)+') × 100% = '+fmt(p)+'%'],['Persentase ini bersifat deskriptif. Pastikan kategori saling eksklusif dan total kasus yang digunakan jelas.']);}},
    {id:'coefficient-variation',category:'Deskriptif',name:'Koefisien Variasi',description:'Bandingkan besar penyebaran relatif terhadap rata-rata; lazim digunakan untuk data rasio dengan mean positif.',formula:'CV = (s / x̄) × 100%',
      fields:[{key:'mean',label:'Mean (x̄)',kind:'number',value:'50'},{key:'sd',label:'Standar deviasi sampel (s)',kind:'number',value:'8'}],
      calculate:i=>{const m=num(i.mean,'Mean'),s=num(i.sd,'Standar deviasi');if(m<=0||s<0)throw Error('Gunakan mean positif dan standar deviasi tidak negatif untuk interpretasi CV ini.');const cv=s/m*100;return result(fmt(cv)+'%',[metric('Koefisien variasi',cv+'%'),metric('Mean',m),metric('Standar deviasi',s)],'Penyebaran standar deviasi setara dengan '+fmt(cv)+'% dari nilai rata-rata.',['CV = (s / x̄) × 100%','CV = ('+fmt(s)+' / '+fmt(m)+') × 100% = '+fmt(cv)+'%'],['CV tidak memiliki batas universal untuk kategori rendah atau tinggi. Bandingkan hanya pada variabel dan satuan yang bermakna serta mean positif.']);}},
    {id:'slovin',category:'Sampling',name:'Ukuran Sampel Slovin',description:'Estimasi ukuran sampel dari ukuran populasi dan toleransi kesalahan yang ditentukan.',formula:'n = N / (1 + N e²)',
      fields:[{key:'population',label:'Ukuran populasi (N)',kind:'number',value:'1000'},{key:'error',label:'Margin of error (e)',kind:'number',value:'0.05',help:'Masukkan proporsi desimal, contoh 0,05 untuk 5%.'}],
      calculate:i=>{const N=num(i.population,'Ukuran populasi'),e=num(i.error,'Margin of error');if(N<=0||!Number.isInteger(N))throw Error('Ukuran populasi harus bilangan bulat positif.');if(e<=0||e>=1)throw Error('Margin of error harus lebih dari 0 dan kurang dari 1.');const raw=N/(1+N*e*e),n=Math.ceil(raw);return result(n+' responden',[metric('Ukuran sebelum pembulatan',raw),metric('Ukuran sampel minimum',n),metric('Populasi',N),metric('Margin of error',(e*100)+'%')],'Hasil dibulatkan ke atas agar jumlah sampel tidak kurang dari estimasi.',['n = N / (1 + N e²)','n = '+N+' / (1 + '+N+' × '+e+'²)','n = '+fmt(raw)+' → '+n],['Slovin adalah pendekatan praktis yang sering dipakai dalam tugas penelitian, tetapi bukan pengganti perencanaan ukuran sampel berbasis desain, proporsi, daya uji, tingkat kepercayaan, dan efek yang ingin dideteksi. Jelaskan asumsi penelitian saat menggunakannya.']);}},
    {id:'cochran',category:'Sampling',name:'Ukuran Sampel Cochran',description:'Hitung kebutuhan sampel untuk estimasi proporsi dengan koreksi populasi terbatas.',formula:'n₀ = z² p(1 − p) / e² · n = n₀ / [1 + (n₀ − 1)/N]',
      fields:[{key:'population',label:'Ukuran populasi (N)',kind:'number',value:'1000'},{key:'z',label:'Nilai Z tingkat kepercayaan',kind:'number',value:'1.96',help:'1,645 untuk 90%; 1,96 untuk 95%; 2,576 untuk 99%.'},{key:'p',label:'Proporsi dugaan (p)',kind:'number',value:'0.5',help:'Gunakan 0,5 jika proporsi belum diketahui; memberi kebutuhan sampel konservatif.'},{key:'error',label:'Margin of error (e)',kind:'number',value:'0.05',help:'Masukkan desimal, contoh 0,05 untuk 5%.'}],
      calculate:i=>{const N=num(i.population,'Ukuran populasi'),z=num(i.z,'Nilai Z'),p=num(i.p,'Proporsi'),e=num(i.error,'Margin of error');if(N<=0||!Number.isInteger(N))throw Error('Ukuran populasi harus bilangan bulat positif.');if(z<=0||p<=0||p>=1||e<=0||e>=1)throw Error('Periksa nilai Z, p (0–1), dan margin of error (0–1).');const n0=z*z*p*(1-p)/(e*e),adj=n0/(1+(n0-1)/N),n=Math.ceil(adj);return result(n+' responden',[metric('Sampel awal (n₀)',n0),metric('Setelah koreksi populasi terbatas',adj),metric('Ukuran sampel minimum',n)],'Koreksi populasi terbatas diterapkan karena ukuran populasi N diketahui.',['n₀ = z²p(1 − p) / e² = '+fmt(n0),'n = n₀ / [1 + (n₀ − 1)/N]','n = '+fmt(n0)+' / [1 + ('+fmt(n0)+' − 1)/'+N+'] = '+fmt(adj),'Dibulatkan ke atas menjadi '+n],['Mengasumsikan estimasi proporsi dengan pengambilan sampel acak sederhana. Tambahkan antisipasi nonrespons atau design effect bila desain penelitian memerlukannya.']);}},
    {id:'krejcie-morgan',category:'Sampling',name:'Ukuran Sampel Krejcie–Morgan',description:'Estimasi ukuran sampel berdasarkan populasi, nilai chi-square, proporsi, dan tingkat presisi.',formula:'s = X² N P(1 − P) / [d²(N − 1) + X²P(1 − P)]',
      fields:[{key:'population',label:'Ukuran populasi (N)',kind:'number',value:'1000'},{key:'chi',label:'Nilai chi-square (X²)',kind:'number',value:'3.841',help:'3,841 lazim untuk tingkat kepercayaan 95% dengan df = 1.'},{key:'p',label:'Proporsi populasi (P)',kind:'number',value:'0.5'},{key:'precision',label:'Tingkat presisi (d)',kind:'number',value:'0.05',help:'Masukkan desimal, contoh 0,05 untuk presisi 5%.'}],
      calculate:i=>{const N=num(i.population,'Ukuran populasi'),x2=num(i.chi,'Nilai chi-square'),p=num(i.p,'Proporsi'),d=num(i.precision,'Tingkat presisi');if(N<=0||!Number.isInteger(N)||x2<=0||p<=0||p>=1||d<=0||d>=1)throw Error('Periksa N, X², proporsi P (0–1), dan presisi d (0–1).');const top=x2*N*p*(1-p),bottom=d*d*(N-1)+x2*p*(1-p),raw=top/bottom,n=Math.ceil(raw);return result(n+' responden',[metric('Hasil sebelum pembulatan',raw),metric('Ukuran sampel minimum',n)],'Hasil dibulatkan ke atas ke bilangan responden utuh.',['Pembilang = X² × N × P(1 − P) = '+fmt(top),'Penyebut = d²(N − 1) + X²P(1 − P) = '+fmt(bottom),'s = '+fmt(raw)+' → '+n],['Nilai X² = 3,841, P = 0,5, dan d = 0,05 lazim digunakan untuk asumsi 95% dan presisi 5%. Sesuaikan parameter dengan rancangan penelitian.']);}},
    {id:'pearson',category:'Hubungan',name:'Korelasi Pearson',description:'Ukur kekuatan dan arah hubungan linear antara dua variabel numerik berpasangan.',formula:'r = Σ[(x − x̄)(y − ȳ)] / √[Σ(x − x̄)² Σ(y − ȳ)²]',
      fields:[{key:'x',label:'Data variabel X',kind:'list',value:'1, 2, 3, 4, 5'},{key:'y',label:'Data variabel Y',kind:'list',value:'2, 4, 5, 4, 7'}],
      calculate:i=>{const x=parseList(i.x,'Variabel X'),y=parseList(i.y,'Variabel Y');paired(x,y);const mx=mean(x),my=mean(y),cross=sum(x.map((v,j)=>(v-mx)*(y[j]-my))),sx=sum(x.map(v=>(v-mx)**2)),sy=sum(y.map(v=>(v-my)**2));if(sx===0||sy===0)throw Error('Korelasi tidak dapat dihitung jika salah satu variabel tidak memiliki variasi.');const r=cross/Math.sqrt(sx*sy);return result(fmt(r),[metric('Koefisien korelasi Pearson (r)',r),metric('Jumlah pasangan',x.length),metric('r²',r*r)],'Arah hubungan '+(r>0?'positif':r<0?'negatif':'netral')+'; nilai absolut koefisien merangkum kekuatan hubungan linear pada sampel.',['x̄ = '+fmt(mx)+'; ȳ = '+fmt(my),'Σ hasil kali deviasi = '+fmt(cross),'r = '+fmt(r)],['Korelasi tidak membuktikan sebab-akibat. Periksa pencilan dan pola hubungan; Pearson terutama merangkum asosiasi linear.']);}},
    {id:'spearman',category:'Hubungan',name:'Korelasi Spearman',description:'Ukur hubungan monotonik berdasarkan peringkat; nilai seri memakai peringkat rata-rata.',formula:'ρ = corr[rank(X), rank(Y)]',
      fields:[{key:'x',label:'Data variabel X',kind:'list',value:'10, 20, 30, 40, 50'},{key:'y',label:'Data variabel Y',kind:'list',value:'5, 8, 7, 10, 12'}],
      calculate:i=>{const x=parseList(i.x,'Variabel X'),y=parseList(i.y,'Variabel Y');paired(x,y);const rx=ranks(x),ry=ranks(y),mx=mean(rx),my=mean(ry),cross=sum(rx.map((v,j)=>(v-mx)*(ry[j]-my))),sx=sum(rx.map(v=>(v-mx)**2)),sy=sum(ry.map(v=>(v-my)**2));if(sx===0||sy===0)throw Error('Peringkat salah satu variabel tidak bervariasi.');const rho=cross/Math.sqrt(sx*sy);return result(fmt(rho),[metric('Koefisien Spearman (ρ)',rho),metric('Jumlah pasangan',x.length)],'Hubungan monotonik berdasarkan peringkat bersifat '+(rho>0?'positif':rho<0?'negatif':'netral')+'.',['Peringkat X = '+rx.map(fmt).join(', '),'Peringkat Y = '+ry.map(fmt).join(', '),'ρ = corr[rank(X),rank(Y)] = '+fmt(rho)],['Spearman sesuai untuk data ordinal atau hubungan monotonik yang tidak harus linear. Nilai p tidak dihitung pada kalkulator ringkas ini.']);}},
    {id:'chi-square',category:'Hubungan',name:'Chi-Square dan Cramer’s V',description:'Uji asosiasi dua variabel kategorik dari tabel kontingensi dan ukur kekuatan asosiasinya.',formula:'χ² = Σ[(O − E)²/E] · V = √[χ² / (n × min(r − 1, c − 1))]',
      fields:[{key:'table',label:'Tabel frekuensi',kind:'matrix',value:'20, 10\n10, 20',help:'Satu baris per kategori variabel pertama. Pisahkan sel dengan koma atau tab. Masukkan frekuensi observasi.'}],
      calculate:i=>{const m=parseMatrix(i.table);if(m.length<2||m[0].length<2)throw Error('Tabel minimal dua baris dan dua kolom.');const c=m[0].length;if(m.some(r=>r.length!==c))throw Error('Semua baris harus memiliki jumlah kolom sama.');if(m.some(r=>r.some(v=>v<0)))throw Error('Frekuensi tidak boleh negatif.');const n=sum(m.flat()),r=m.length;if(n<=0)throw Error('Total frekuensi harus lebih besar dari nol.');const rt=m.map(sum),ct=Array.from({length:c},(_,j)=>sum(m.map(row=>row[j])));let chi=0,small=0;for(let a=0;a<r;a++)for(let b=0;b<c;b++){const e=rt[a]*ct[b]/n;if(e<=0)throw Error('Ada frekuensi harapan nol; kategori kosong perlu ditinjau.');if(e<5)small++;chi+=(m[a][b]-e)**2/e;}const df=(r-1)*(c-1),v=Math.sqrt(chi/(n*Math.min(r-1,c-1)));return result(fmt(chi),[metric('Chi-Square (χ²)',chi),metric('Derajat bebas',df),metric('Total kasus (n)',n),metric('Cramer’s V',v),metric('Sel expected < 5',small)],'Cramer’s V berada pada rentang 0 sampai 1; semakin besar nilainya, semakin kuat asosiasi dalam tabel.',['Hitung Eᵢⱼ = (total baris × total kolom) / n.','χ² = Σ[(O − E)²/E] = '+fmt(chi),'df = (baris − 1)(kolom − 1) = '+df,'V = √[χ² / (n × min(r − 1,c − 1))] = '+fmt(v)],[(small?'Sebagian frekuensi harapan kurang dari 5. Aproksimasi chi-square mungkin kurang memadai; pertimbangkan penggabungan kategori yang masuk akal atau prosedur exact. ':'Periksa independensi observasi dan kecukupan frekuensi harapan.'),'Kalkulator ini belum menghitung nilai p atau koreksi kontinuitas.']);}},
    {id:'one-sample-t',category:'Pengujian',name:'Uji t Satu Sampel',description:'Hitung statistik t untuk membandingkan rata-rata sampel dengan nilai pembanding.',formula:'t = (x̄ − μ₀) / (s / √n) · df = n − 1',
      fields:[{key:'mean',label:'Mean sampel (x̄)',kind:'number',value:'72'},{key:'mu',label:'Mean pembanding (μ₀)',kind:'number',value:'68'},{key:'sd',label:'Standar deviasi sampel (s)',kind:'number',value:'10'},{key:'n',label:'Jumlah sampel (n)',kind:'number',value:'25'}],
      calculate:i=>{const x=num(i.mean,'Mean sampel'),mu=num(i.mu,'Mean pembanding'),s=num(i.sd,'Standar deviasi'),n=num(i.n,'Jumlah sampel');if(s<=0||n<2||!Number.isInteger(n))throw Error('Standar deviasi harus positif dan n bilangan bulat minimal 2.');const se=s/Math.sqrt(n),t=(x-mu)/se,df=n-1;return result(fmt(t),[metric('Statistik t',t),metric('Standard error',se),metric('Derajat bebas',df),metric('Selisih mean',x-mu)],'Statistik t menunjukkan jarak mean sampel dari nilai pembanding dalam satuan standard error.',['SE = s / √n = '+fmt(s)+' / √'+n+' = '+fmt(se),'t = (x̄ − μ₀) / SE','t = ('+fmt(x)+' − '+fmt(mu)+') / '+fmt(se)+' = '+fmt(t),'df = n − 1 = '+df],['Ini menghitung statistik t, bukan keputusan signifikansi. Tentukan arah hipotesis, tingkat α, dan nilai p atau nilai kritis distribusi t secara terpisah.']);}},
    {id:'linear-regression',category:'Regresi',name:'Regresi Linear Sederhana',description:'Estimasi intersep, kemiringan, dan R² dari pasangan observasi X dan Y.',formula:'Ŷ = a + bX · b = Σ[(X − x̄)(Y − ȳ)] / Σ(X − x̄)²',
      fields:[{key:'x',label:'Data prediktor X',kind:'list',value:'1, 2, 3, 4, 5'},{key:'y',label:'Data hasil Y',kind:'list',value:'3, 5, 6, 8, 9'}],
      calculate:i=>{const x=parseList(i.x,'Prediktor X'),y=parseList(i.y,'Hasil Y');paired(x,y);const mx=mean(x),my=mean(y),ssx=sum(x.map(v=>(v-mx)**2));if(ssx===0)throw Error('Variabel X tidak memiliki variasi.');const sxy=sum(x.map((v,j)=>(v-mx)*(y[j]-my))),b=sxy/ssx,a=my-b*mx,fit=x.map(v=>a+b*v),sse=sum(y.map((v,j)=>(v-fit[j])**2)),sst=sum(y.map(v=>(v-my)**2));if(sst===0)throw Error('Variabel Y tidak memiliki variasi.');const r2=1-sse/sst;return result('Ŷ = '+fmt(a)+' + '+fmt(b)+'X',[metric('Intersep (a)',a),metric('Koefisien X (b)',b),metric('R²',r2),metric('Jumlah observasi',x.length)],'Setiap kenaikan satu unit X berkaitan dengan perubahan prediksi Y sebesar '+fmt(b)+' unit pada model linear sederhana ini.',['x̄ = '+fmt(mx)+'; ȳ = '+fmt(my),'b = Sxy / SSx = '+fmt(sxy)+' / '+fmt(ssx)+' = '+fmt(b),'a = ȳ − b x̄ = '+fmt(a),'R² = 1 − SSE/SST = '+fmt(r2)],['Regresi menunjukkan pola prediksi, bukan otomatis hubungan sebab-akibat. Periksa linearitas, independensi, homoskedastisitas, distribusi residual, dan pencilan sebelum menarik kesimpulan inferensial.']);}},
    {id:'cronbach-alpha',category:'Instrumen',name:'Reliabilitas Cronbach’s Alpha',description:'Hitung konsistensi internal kumpulan item dari matriks responden × item.',formula:'α = [k / (k − 1)] × [1 − Σsᵢ² / sₜ²]',
      fields:[{key:'matrix',label:'Matriks jawaban item',kind:'matrix',value:'4, 4, 5\n3, 4, 4\n5, 5, 5\n2, 3, 3\n4, 5, 4',help:'Setiap baris adalah responden; setiap kolom satu item. Reverse-code item negatif terlebih dahulu.'}],
      calculate:i=>{const m=parseMatrix(i.matrix);if(m.length<2||m[0].length<2)throw Error('Masukkan minimal dua responden dan dua item.');const k=m[0].length;if(m.some(r=>r.length!==k))throw Error('Semua responden harus memiliki jumlah jawaban item yang sama.');const vars=Array.from({length:k},(_,j)=>sampleVariance(m.map(r=>r[j]))),tv=sampleVariance(m.map(sum));if(tv===0)throw Error('Varians skor total nol; alpha tidak dapat dihitung.');const a=k/(k-1)*(1-sum(vars)/tv);return result(fmt(a),[metric('Cronbach’s Alpha (α)',a),metric('Jumlah item (k)',k),metric('Jumlah responden',m.length),metric('Varians skor total',tv)],'Nilai alpha merangkum konsistensi internal item pada sampel ini; interpretasi harus mempertimbangkan konstruk dan dimensionalitas.',['Varians setiap item = '+vars.map(fmt).join(', '),'Jumlah varians item = '+fmt(sum(vars)),'Varians skor total = '+fmt(tv),'α = [k/(k−1)] × [1 − Σsᵢ²/sₜ²] = '+fmt(a)],['Pastikan item mengukur konstruk yang dimaksud, penanganan missing value konsisten, dan item berarah negatif telah dibalik skornya. Alpha tinggi tidak membuktikan unidimensionalitas atau validitas.']);}},
    {id:'z-score',category:'Pengujian',name:'Skor Z',description:'Ubah nilai pengamatan menjadi jarak dari rata-rata dalam satuan standar deviasi.',formula:'z = (X − μ) / σ',
      fields:[{key:'x',label:'Nilai pengamatan (X)',kind:'number',value:'85'},{key:'mean',label:'Mean populasi (μ)',kind:'number',value:'70'},{key:'sd',label:'Standar deviasi populasi (σ)',kind:'number',value:'10'}],
      calculate:i=>{const x=num(i.x,'Nilai pengamatan'),m=num(i.mean,'Mean'),s=num(i.sd,'Standar deviasi');if(s<=0)throw Error('Standar deviasi harus lebih besar dari nol.');const z=(x-m)/s;return result(fmt(z),[metric('Skor Z',z),metric('Jarak dari mean',x-m)],z===0?'Nilai sama dengan rata-rata.':(z>0?'Nilai berada di atas rata-rata.':'Nilai berada di bawah rata-rata.'),['z = (X − μ) / σ','z = ('+fmt(x)+' − '+fmt(m)+') / '+fmt(s)+' = '+fmt(z)],['Gunakan σ populasi jika diketahui. Jika hanya memakai standar deviasi sampel, interpretasikan sebagai skor standar berbasis estimasi sampel.']);}},
    {id:'likert-index',category:'Instrumen',name:'Indeks Skor Kuesioner',description:'Hitung persentase skor aktual terhadap skor ideal maksimum berdasarkan definisi indeks yang digunakan.',formula:'Indeks = (Skor aktual / Skor ideal maksimum) × 100%',
      fields:[{key:'actual',label:'Total skor aktual',kind:'number',value:'820'},{key:'ideal',label:'Total skor ideal maksimum',kind:'number',value:'1000'}],
      calculate:i=>{const a=num(i.actual,'Skor aktual'),b=num(i.ideal,'Skor ideal');if(b<=0||a<0||a>b)throw Error('Skor ideal harus positif; skor aktual berada antara nol dan skor ideal.');const v=a/b*100;return result(fmt(v)+'%',[metric('Indeks skor',v+'%'),metric('Skor aktual',a),metric('Skor ideal maksimum',b)],'Skor aktual mencapai '+fmt(v)+'% dari skor ideal maksimum.',['Indeks = (Skor aktual / Skor ideal maksimum) × 100%','Indeks = ('+a+' / '+b+') × 100% = '+fmt(v)+'%'],['Rumus ini adalah bentuk indeks persentase skor. Kategori rendah, sedang, atau tinggi harus mengikuti pedoman instrumen atau desain penelitian, bukan dibuat otomatis tanpa dasar.']);}}
  ];
  function sum(a){return a.reduce((s,v)=>s+v,0);}
  function mean(a){return sum(a)/a.length;}
  function fmt(v){return typeof v!=='number'?String(v):(!Number.isFinite(v)?'Tidak terdefinisi':Number(v.toFixed(6)).toLocaleString('id-ID',{maximumFractionDigits:6}));}
  function num(v,label){const raw=String(v==null?'':v).trim(),n=Number(raw);if(!raw||!Number.isFinite(n))throw Error(label+' harus berupa angka yang valid.');return n;}
  function parseList(v,label){const t=String(v||'').trim().split(/[,\s;]+/).filter(Boolean);if(!t.length)throw Error(label+' belum diisi.');const a=t.map(Number);if(a.some(n=>!Number.isFinite(n)))throw Error(label+' berisi nilai bukan angka. Gunakan titik untuk desimal.');return a;}
  function parseMatrix(v){const lines=String(v||'').trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(!lines.length)throw Error('Matriks belum diisi.');return lines.map((line,i)=>{const p=line.split(/[,\t;]+/).map(s=>s.trim()).filter(Boolean);if(!p.length)throw Error('Baris '+(i+1)+' kosong.');const r=p.map(Number);if(r.some(n=>!Number.isFinite(n)))throw Error('Baris '+(i+1)+' berisi nilai bukan angka.');return r;});}
  function paired(x,y){if(x.length!==y.length)throw Error('Jumlah data X dan Y harus sama.');if(x.length<3)throw Error('Masukkan minimal tiga pasangan observasi.');}
  function sampleVariance(a){if(a.length<2)throw Error('Minimal dua observasi diperlukan.');const m=mean(a);return sum(a.map(v=>(v-m)**2))/(a.length-1);}
  function ranks(a){const order=a.map((v,i)=>({v,i})).sort((x,y)=>x.v-y.v),out=Array(a.length);let i=0;while(i<order.length){let j=i+1;while(j<order.length&&order[j].v===order[i].v)j++;const r=((i+1)+j)/2;for(let k=i;k<j;k++)out[order[k].i]=r;i=j;}return out;}
  function metric(label,value){return{label,value};}
  function result(headline,metrics,interpretation,steps,notes){return{headline,metrics,interpretation,steps,notes:notes||[]};}
  function calculate(id,input){const d=CATALOG.find(x=>x.id===id);if(!d)throw Error('Kalkulator tidak ditemukan.');return d.calculate(input||{});}
  const EN_META = {
    descriptive:{category:'Descriptive',name:'Descriptive Statistics',description:'Summarize numeric data: mean, median, mode, range, variance, and standard deviation.'},
    percentage:{category:'Descriptive',name:'Percentage and Proportion',description:'Calculate the proportion of a subgroup relative to the total.'},
    'coefficient-variation':{category:'Descriptive',name:'Coefficient of Variation',description:'Compare relative dispersion against the mean; generally meaningful for ratio-scale data with a positive mean.'},
    slovin:{category:'Sampling',name:'Slovin Sample Size',description:'Estimate a sample size from population size and a selected error tolerance.'},
    cochran:{category:'Sampling',name:'Cochran Sample Size',description:'Estimate a sample size for a population proportion, with finite-population correction.'},
    'krejcie-morgan':{category:'Sampling',name:'Krejcie–Morgan Sample Size',description:'Estimate a sample size using population size, chi-square, population proportion, and precision.'},
    pearson:{category:'Relationships',name:'Pearson Correlation',description:'Measure the strength and direction of a linear relationship between two paired numeric variables.'},
    spearman:{category:'Relationships',name:'Spearman Correlation',description:'Measure a monotonic relationship using ranks; tied values receive average ranks.'},
    'chi-square':{category:'Relationships',name:'Chi-Square and Cramer’s V',description:'Test association between categorical variables using a contingency table and measure its strength.'},
    'one-sample-t':{category:'Hypothesis Testing',name:'One-Sample t-Test',description:'Calculate the t statistic for comparing a sample mean with a reference value.'},
    'linear-regression':{category:'Regression',name:'Simple Linear Regression',description:'Estimate the intercept, slope, and R-squared from paired X and Y observations.'},
    'cronbach-alpha':{category:'Measurement',name:'Cronbach’s Alpha Reliability',description:'Calculate internal consistency from a respondent-by-item matrix.'},
    'z-score':{category:'Hypothesis Testing',name:'Z-Score',description:'Express an observation as the number of standard deviations from the mean.'},
    'likert-index':{category:'Measurement',name:'Questionnaire Score Index',description:'Calculate the actual score as a percentage of the maximum ideal score.'}
  };
  const EN_FIELDS = {
    values:['Numeric data','Separate numbers with commas, semicolons, spaces, or new lines.'],
    part:['Part count (f)','Frequency or count in the category being measured.'],
    total:['Total count (N)','Total number of cases; must be greater than zero.'],
    mean:['Mean (x̄)',''], sd:['Sample standard deviation (s)',''],
    population:['Population size (N)',''], error:['Margin of error (e)','Enter a decimal, for example 0.05 for 5%.'],
    z:['Z value for confidence level','1.645 for 90%; 1.96 for 95%; 2.576 for 99%.'],
    p:['Assumed proportion (p)','Use 0.5 when the proportion is unknown; this gives a conservative sample size.'],
    chi:['Chi-square value (X²)','3.841 is commonly used for 95% confidence with df = 1.'],
    precision:['Precision (d)','Enter a decimal, for example 0.05 for 5%.'],
    x:['X variable data',''], y:['Y variable data',''],
    table:['Observed frequency table','One row per category of the first variable. Enter observed frequencies, not percentages.'],
    mu:['Reference mean (μ₀)',''], n:['Sample size (n)',''],
    matrix:['Item response matrix','Each row is one respondent and each column is one item. Reverse-code negatively worded items first.'],
    actual:['Actual total score',''], ideal:['Maximum ideal score','']
  };
  const EN_METRICS = {
    'Jumlah observasi (n)':'Number of observations (n)','Mean':'Mean','Median':'Median','Modus':'Mode',
    'Minimum':'Minimum','Maksimum':'Maximum','Rentang':'Range','Varians sampel (s²)':'Sample variance (s²)',
    'Standar deviasi sampel (s)':'Sample standard deviation (s)','Proporsi':'Proportion','Persentase':'Percentage',
    'Sisa kasus':'Remaining cases','Koefisien variasi':'Coefficient of variation','Ukuran sebelum pembulatan':'Unrounded sample size',
    'Ukuran sampel minimum':'Minimum sample size','Populasi':'Population','Margin of error':'Margin of error',
    'Sampel awal (n₀)':'Initial sample size (n₀)','Setelah koreksi populasi terbatas':'After finite-population correction',
    'Hasil sebelum pembulatan':'Unrounded result','Koefisien korelasi Pearson (r)':'Pearson correlation coefficient (r)',
    'Jumlah pasangan':'Number of pairs','r²':'r-squared','Koefisien Spearman (ρ)':'Spearman correlation coefficient (ρ)',
    'Chi-Square (χ²)':'Chi-square (χ²)','Derajat bebas':'Degrees of freedom','Total kasus (n)':'Total cases (n)',
    'Cramer’s V':'Cramer’s V','Sel expected < 5':'Cells with expected count < 5','Statistik t':'t statistic',
    'Standard error':'Standard error','Selisih mean':'Mean difference','Intersep (a)':'Intercept (a)',
    'Koefisien X (b)':'X coefficient (b)','R²':'R-squared','Cronbach’s Alpha (α)':'Cronbach’s alpha (α)',
    'Jumlah item (k)':'Number of items (k)','Jumlah responden':'Number of respondents',
    'Varians skor total':'Total-score variance','Skor Z':'Z-score','Jarak dari mean':'Distance from mean',
    'Indeks skor':'Score index','Skor aktual':'Actual score','Skor ideal maksimum':'Maximum ideal score'
  };
  const EN_COPY = {
    descriptive:{headline:'Descriptive summary calculated.',interpretation:'The mean uses all observations. Sample variance and standard deviation use n − 1.',notes:['A mode is shown only when a value occurs more than once. If several values share the highest frequency, all are shown.']},
    percentage:{interpretation:'A total of the selected cases out of the overall cases fall into the measured subgroup.',notes:['This is a descriptive percentage. Make sure categories are mutually exclusive and the denominator is clearly defined.']},
    'coefficient-variation':{interpretation:'The standard deviation is '+ 'the displayed percentage of the mean.',notes:['There is no universal threshold for a low or high coefficient of variation. Compare only meaningful ratio-scale variables with a positive mean.']},
    slovin:{interpretation:'The result is rounded upward so the sample size is not below the estimate.',notes:['Slovin is a practical approximation often used in student projects, but it is not a substitute for sample-size planning based on design, proportion, power, confidence level, and target effect. State the assumptions when using it.']},
    cochran:{interpretation:'Finite-population correction is applied because the population size is known.',notes:['This assumes simple random sampling for a proportion. Add nonresponse allowance or design effect when the study design requires it.']},
    'krejcie-morgan':{interpretation:'The result is rounded upward to a whole number of respondents.',notes:['X² = 3.841, P = 0.5, and d = 0.05 are commonly used for 95% confidence and 5% precision. Adjust the parameters to the research design.']},
    pearson:{interpretation:'The direction is '+ 'shown by the sign; the absolute coefficient summarizes the strength of the linear association in this sample.',notes:['Correlation does not establish causation. Inspect outliers and the shape of the relationship; Pearson summarizes linear association.']},
    spearman:{interpretation:'The ranked monotonic relationship is summarized by the Spearman coefficient.',notes:['Spearman is suitable for ordinal data or monotonic relationships that do not need to be linear. This compact calculator does not calculate the p-value.']},
    'chi-square':{interpretation:'Cramer’s V ranges from 0 to 1; larger values indicate stronger association in the contingency table.',notes:['Check independence of observations and expected cell frequencies.','This calculator does not compute the p-value or continuity correction.']},
    'one-sample-t':{interpretation:'The t statistic expresses how far the sample mean is from the reference value in standard-error units.',notes:['This calculates the t statistic, not a significance decision. Specify the hypothesis direction and alpha level, then obtain a p-value or critical value from the t distribution.']},
    'linear-regression':{interpretation:'A one-unit increase in X is associated with a change in predicted Y equal to the displayed slope, in this simple linear model.',notes:['Regression describes a predictive pattern and does not automatically establish causation. Check linearity, independence, homoscedasticity, residual behavior, and influential observations before inferential conclusions.']},
    'cronbach-alpha':{interpretation:'Alpha summarizes internal consistency across the items in this sample; interpretation must consider the construct and dimensionality.',notes:['Ensure items measure the intended construct, missing data are handled consistently, and negatively keyed items are reverse-coded. A high alpha does not prove unidimensionality or validity.']},
    'z-score':{interpretation:'The observation is '+ 'relative to the reference mean.',notes:['Use population σ when known. If a sample standard deviation is used, interpret this as a standardized score based on a sample estimate.']},
    'likert-index':{interpretation:'The actual score reaches the displayed percentage of the maximum ideal score.',notes:['This is a percentage score index. Low, moderate, or high categories must follow the instrument guide or research design, not be assigned without a basis.']}
  };
  const EN_STEP_REPLACEMENTS = [
    ['Varians setiap item','Variance of each item'],['Jumlah varians item','Sum of item variances'],
    ['Varians skor total','Total-score variance'],['Pembilang','Numerator'],['Penyebut','Denominator'],
    ['Dibulatkan ke atas menjadi','Rounded upward to'],['Peringkat X','Rank X'],['Peringkat Y','Rank Y'],
    ['Hitung Eᵢⱼ','Calculate Eᵢⱼ'],['Intersep','Intercept'],['Koefisien X','X coefficient'],
    ['Sampel awal','Initial sample size'],['Jumlah observasi','Number of observations'],
    ['hasil kali deviasi','cross-deviation sum'],['Jumlah pasangan','Number of pairs']
  ];
  const EN_ERRORS = [
    ['Masukkan minimal dua angka.','Enter at least two numbers.'],
    ['Masukkan minimal tiga pasangan observasi.','Enter at least three paired observations.'],
    ['Jumlah data X dan Y harus sama.','X and Y must contain the same number of values.'],
    ['Variabel X tidak memiliki variasi.','Variable X has no variation.'],
    ['Variabel Y tidak memiliki variasi.','Variable Y has no variation.'],
    ['Korelasi tidak dapat dihitung jika salah satu variabel tidak memiliki variasi.','Correlation cannot be calculated when either variable has no variation.'],
    ['Tabel minimal dua baris dan dua kolom.','The table must contain at least two rows and two columns.'],
    ['Semua baris harus memiliki jumlah kolom sama.','Every row must have the same number of columns.'],
    ['Frekuensi tidak boleh negatif.','Frequencies cannot be negative.'],
    ['Total frekuensi harus lebih besar dari nol.','The total frequency must be greater than zero.'],
    ['Masukkan minimal dua responden dan dua item.','Enter at least two respondents and two items.'],
    ['Semua responden harus memiliki jumlah jawaban item yang sama.','Every respondent must have the same number of item responses.'],
    ['Ukuran populasi harus bilangan bulat positif.','Population size must be a positive integer.'],
    ['Standar deviasi harus lebih besar dari nol.','Standard deviation must be greater than zero.'],
    ['Mean harus lebih besar dari nol.','Mean must be greater than zero.'],
    ['Jumlah keseluruhan harus lebih besar dari nol.','The total count must be greater than zero.'],
    ['Jumlah bagian harus berada di antara nol dan jumlah keseluruhan.','The part count must be between zero and the total count.'],
    ['Gunakan mean positif dan standar deviasi tidak negatif untuk interpretasi CV ini.','Use a positive mean and a non-negative standard deviation for this CV interpretation.'],
    ['Margin of error harus lebih dari 0 dan kurang dari 1.','Margin of error must be greater than 0 and less than 1.'],
    ['Periksa nilai Z, p (0–1), dan margin of error (0–1).','Check Z, p (0–1), and margin of error (0–1).'],
    ['Periksa N, X², proporsi P (0–1), dan presisi d (0–1).','Check N, X², proportion P (0–1), and precision d (0–1).'],
    ['Korelasi tidak dapat dihitung jika salah satu variabel tidak memiliki variasi.','Correlation cannot be calculated when either variable has no variation.'],
    ['Ada frekuensi harapan nol; kategori kosong perlu ditinjau.','An expected frequency is zero; review empty categories.'],
    ['Standar deviasi harus positif dan n bilangan bulat minimal 2.','Standard deviation must be positive and n must be an integer of at least 2.'],
    ['Varians skor total nol; alpha tidak dapat dihitung.','Total-score variance is zero; alpha cannot be calculated.'],
    ['Skor ideal harus positif; skor aktual berada antara nol dan skor ideal.','The ideal score must be positive; the actual score must be between zero and the ideal score.']
  ];
  const TEXT = {
    eyebrow:'SOCIOSTAT LEARNING TOOLS',
    title:'Rumus & Kalkulator Statistik',
    subtitle:'Pelajari rumus, masukkan nilai langsung pada simbol, dan lihat hasil serta langkah perhitungan.',
    calculator:'Kalkulator Rumus',tables:'Tabel Nilai Kritis',
    count:'kalkulator interaktif',local:'Perhitungan berjalan di browser',private:'Data tidak dikirim ke server',
    search:'Cari rumus, metode, atau kata kunci…',all:'Semua',
    formula:'RUMUS',enter:'Masukkan nilai pada simbol rumus',data:'Data yang digunakan',
    dataHelp:'Klik simbol variabel pada rumus untuk mengisi data di sini.',
    editData:'Edit data',calculate:'Hitung hasil',result:'HASIL PERHITUNGAN',
    steps:'Langkah perhitungan',notes:'Catatan penggunaan',empty:'Hasil akan muncul setelah nilai yang diperlukan diisi.',
    invalid:'Periksa kembali nilai yang dimasukkan.',searchEmpty:'Tidak ada kalkulator yang cocok dengan pencarian.',
    categories:{'Semua':'Semua','Deskriptif':'Deskriptif','Sampling':'Sampling','Hubungan':'Hubungan','Pengujian':'Pengujian','Regresi':'Regresi','Instrumen':'Instrumen'}
  };
  const TEXT_EN = {
    eyebrow:'SOCIOSTAT LEARNING TOOLS',title:'Statistics Formula & Calculator',
    subtitle:'Learn each formula, edit values directly inside its symbols, and see the result and calculation steps.',
    calculator:'Formula Calculator',tables:'Critical-Value Tables',
    count:'interactive calculators',local:'Calculations run in your browser',private:'Data is not sent to a server',
    search:'Search a formula, method, or keyword…',all:'All',
    formula:'FORMULA',enter:'Enter values directly in the formula symbols',data:'Data inputs',
    dataHelp:'Click a variable symbol in the formula to focus its data input.',
    editData:'Edit data',calculate:'Calculate',result:'CALCULATION RESULT',
    steps:'Calculation steps',notes:'Usage notes',empty:'Results appear after the required values are entered.',
    invalid:'Check the values you entered.',searchEmpty:'No calculator matches this search.',
    categories:{'Semua':'All','Deskriptif':'Descriptive','Sampling':'Sampling','Hubungan':'Relationships','Pengujian':'Hypothesis Testing','Regresi':'Regression','Instrumen':'Measurement'}
  };
  const F = (key,symbol) => ({type:'field',key,symbol});
  const X = value => ({type:'text',value});
  const FR = (top,bottom) => ({type:'fraction',top,bottom});
  const SQ = value => ({type:'sqrt',children:Array.isArray(value)?value:[X(value)]});
  const FORMULA_LAYOUTS = {
    descriptive:[X('x̄ = '),FR([X('Σ'),F('values','X')],X('n')),X('     s² = '),FR(X('Σ(xᵢ − x̄)²'),X('n − 1')),X('     s = √s²')],
    percentage:[X('P = '),FR(F('part','f'),F('total','N')),X(' × 100%')],
    'coefficient-variation':[X('CV = '),FR(F('sd','s'),F('mean','x̄')),X(' × 100%')],
    slovin:[X('n = '),FR(F('population','N'),[X('1 + '),F('population','N'),X(' × '),F('error','e'),X('²')])],
    cochran:[X('n₀ = '),FR([F('z','z'),X('² × '),F('p','p'),X('(1 − p)')],[F('error','e'),X('²')]),X('     n = '),FR(X('n₀'),[X('1 + '),FR(X('n₀ − 1'),F('population','N'))])],
    'krejcie-morgan':[X('s = '),FR([F('chi','X²'),X(' × '),F('population','N'),X(' × '),F('p','P'),X('(1 − P)')],[F('precision','d'),X('²(N − 1) + X²P(1 − P)')])],
    pearson:[X('r = '),FR([X('Σ[('),F('x','X'),X(' − x̄)('),F('y','Y'),X(' − ȳ)]')],SQ('Σ(x − x̄)² × Σ(y − ȳ)²'))],
    spearman:[X('ρ = corr[rank('),F('x','X'),X('), rank('),F('y','Y'),X(')]')],
    'chi-square':[X('χ² = Σ[(O − E)² / E]     V = '),SQ([FR(X('χ²'),X('n × min(r − 1, c − 1)'))]),X('     '),F('table','O')],
    'one-sample-t':[X('t = '),FR([F('mean','x̄'),X(' − '),F('mu','μ₀')],[F('sd','s'),X(' / √'),F('n','n')]),X('     df = n − 1')],
    'linear-regression':[X('Ŷ = a + bX     b = '),FR(X('Sxy'),X('SSx')),X('     '),F('x','X'),X(' , '),F('y','Y')],
    'cronbach-alpha':[X('α = '),FR(X('k'),X('k − 1')),X(' × [1 − '),FR(X('Σsᵢ²'),X('sₜ²')),X(']     '),F('matrix','R')],
    'z-score':[X('z = '),FR([F('x','X'),X(' − '),F('mean','μ')],F('sd','σ'))],
    'likert-index':[X('Indeks = '),FR(F('actual','A'),F('ideal','Smax')),X(' × 100%')]
  };
  function currentText(){return I18N.getLang()==='id'?TEXT:TEXT_EN;}
  function metaFor(def,id){return I18N.getLang()==='id'?{category:def.category,name:def.name,description:def.description}:EN_META[id]||{category:def.category,name:def.name,description:def.description};}
  function fieldFor(field){
    if(I18N.getLang()==='id')return {label:field.label,help:field.help||''};
    const entry=EN_FIELDS[field.key]||[];
    return {label:entry[0]||field.label,help:entry[1]||''};
  }
  function resultFor(id,raw){
    if(I18N.getLang()==='id')return raw;
    const r={...raw,metrics:raw.metrics.map(m=>({...m,label:EN_METRICS[m.label]||m.label,value:m.value==='Tidak ada modus tunggal'?'No unique mode':m.value})),steps:raw.steps.map(s=>EN_STEP_REPLACEMENTS.reduce((v,p)=>v.replace(p[0],p[1]),s))};
    const copy=EN_COPY[id]||{};
    if(copy.headline)r.headline=copy.headline;
    if(copy.interpretation)r.interpretation=copy.interpretation;
    if(copy.notes)r.notes=copy.notes;
    if(id==='coefficient-variation')r.interpretation='The standard deviation equals '+String(raw.metrics.find(m=>m.label==='Koefisien variasi')?.value||'')+' of the mean.';
    if(id==='pearson')r.interpretation='The direction is '+(Number(raw.metrics[0].value)>0?'positive':Number(raw.metrics[0].value)<0?'negative':'neutral')+'; the absolute coefficient summarizes linear association strength in this sample.';
    if(id==='spearman')r.interpretation='The ranked monotonic association is '+(Number(raw.metrics[0].value)>0?'positive':Number(raw.metrics[0].value)<0?'negative':'neutral')+'.';
    if(id==='z-score')r.interpretation=Number(raw.metrics[0].value)>0?'The observation is above the reference mean.':Number(raw.metrics[0].value)<0?'The observation is below the reference mean.':'The observation equals the reference mean.';
    return r;
  }

  function chartModelFor(id, inputs, raw) {
    const mv = index => Number(raw && raw.metrics && raw.metrics[index] ? raw.metrics[index].value : NaN);
    if(id==='one-sample-t')return {kind:'density',distribution:'t',statistic:mv(0),df:mv(2)};
    if(id==='z-score')return {kind:'density',distribution:'normal',statistic:mv(0)};
    if(id==='chi-square')return {kind:'density',distribution:'chi2',statistic:mv(0),df:mv(1)};
    if(id==='pearson')return {kind:'scatter',x:parseList(inputs.x,'Variabel X'),y:parseList(inputs.y,'Variabel Y'),fit:true,axis:'value'};
    if(id==='spearman')return {kind:'scatter',x:ranks(parseList(inputs.x,'Variabel X')),y:ranks(parseList(inputs.y,'Variabel Y')),fit:false,axis:'rank'};
    if(id==='linear-regression')return {kind:'scatter',x:parseList(inputs.x,'Prediktor X'),y:parseList(inputs.y,'Hasil Y'),fit:true,intercept:mv(0),slope:mv(1),axis:'value'};
    return null;
  }

  function logGammaForChart(z) {
    const p=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
    if(z<0.5)return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-logGammaForChart(1-z);
    z-=1;let x=p[0];for(let i=1;i<p.length;i++)x+=p[i]/(z+i);
    const t=z+7.5;return 0.9189385332046727+(z+0.5)*Math.log(t)-t+Math.log(x);
  }

  function distributionDensity(kind,x,df) {
    if(kind==='normal')return Math.exp(-0.5*x*x)/Math.sqrt(2*Math.PI);
    if(kind==='t')return Math.exp(logGammaForChart((df+1)/2)-logGammaForChart(df/2)-0.5*Math.log(df*Math.PI)-((df+1)/2)*Math.log(1+x*x/df));
    if(kind==='chi2'){if(x<=0)return 0;const k=df/2;return Math.exp((k-1)*Math.log(x)-x/2-k*Math.log(2)-logGammaForChart(k));}
    return 0;
  }

  function svgElement(name,attributes,textValue) {
    const node=document.createElementNS('http://www.w3.org/2000/svg',name);
    Object.entries(attributes||{}).forEach(([key,value])=>node.setAttribute(key,String(value)));
    if(textValue!=null)node.textContent=String(textValue);
    return node;
  }

  function chartText(en,id) { return I18N.getLang()==='id'?id:en; }

  function renderDistributionChart(model) {
    const chi=model.distribution==='chi2',student=model.distribution==='t',stat=Number(model.statistic),df=Number(model.df);
    if(!Number.isFinite(stat)||(chi||student)&&!(df>0))return null;
    let xMin,xMax;
    if(chi){xMin=0;xMax=Math.max(8,df+4*Math.sqrt(2*df),stat*1.15);}
    else{const span=Math.max(4,Math.abs(stat)+1.25);xMin=-span;xMax=span;}
    const start=chi?Math.max(.0001,xMax/900):xMin;
    const points=Array.from({length:161},(_,i)=>{const x=start+(xMax-start)*i/160;return{x,y:distributionDensity(model.distribution,x,df)};});
    const peak=Math.max(...points.map(p=>p.y));if(!Number.isFinite(peak)||peak<=0)return null;
    const W=680,H=260,L=54,R=20,T=20,B=48,PW=W-L-R,PH=H-T-B;
    const sx=x=>L+(x-xMin)/(xMax-xMin)*PW,sy=y=>T+PH-(y/(peak*1.12))*PH;
    const svg=svgElement('svg',{viewBox:'0 0 680 260',role:'img','aria-label':chartText('Reference distribution curve with observed statistic','Kurva distribusi acuan dengan penanda statistik hasil')});
    for(let i=0;i<=4;i++){const y=T+PH-i*PH/4;svg.appendChild(svgElement('line',{x1:L,y1:y,x2:W-R,y2:y,stroke:'#e8edf5','stroke-width':1}));if(i>0)svg.appendChild(svgElement('text',{x:L-10,y:y+4,'text-anchor':'end',fill:'#8290a5','font-size':10},fmt(peak*i/4)));}
    svg.appendChild(svgElement('line',{x1:L,y1:T,x2:L,y2:T+PH,stroke:'#aeb9ca','stroke-width':1.2}));
    svg.appendChild(svgElement('line',{x1:L,y1:T+PH,x2:W-R,y2:T+PH,stroke:'#aeb9ca','stroke-width':1.2}));
    let d='';points.forEach((p,i)=>{d+=(i?' L ':'M ')+sx(p.x).toFixed(2)+' '+sy(p.y).toFixed(2);});
    svg.appendChild(svgElement('path',{d,fill:'none',stroke:'#526ce5','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'}));
    const marker=Math.min(xMax,Math.max(xMin,stat)),markerDensity=distributionDensity(model.distribution,Math.max(start,marker),df),mx=sx(marker);
    svg.appendChild(svgElement('line',{x1:mx,y1:T+5,x2:mx,y2:T+PH,stroke:'#d97757','stroke-width':2,'stroke-dasharray':'5 4'}));
    svg.appendChild(svgElement('circle',{cx:mx,cy:sy(markerDensity),r:5,fill:'#d97757',stroke:'#fff','stroke-width':2}));
    for(let i=0;i<=4;i++){const x=xMin+(xMax-xMin)*i/4,px=sx(x);svg.appendChild(svgElement('line',{x1:px,y1:T+PH,x2:px,y2:T+PH+5,stroke:'#aeb9ca','stroke-width':1}));svg.appendChild(svgElement('text',{x:px,y:T+PH+19,'text-anchor':'middle',fill:'#8290a5','font-size':10},fmt(x,1)));}
    svg.appendChild(svgElement('text',{x:W/2,y:H-7,'text-anchor':'middle',fill:'#687891','font-size':11},chartText('Test statistic','Nilai statistik')));
    const title=chi?chartText('Chi-square reference distribution','Kurva distribusi Chi-Square'):student?chartText('Student t reference distribution','Kurva distribusi t Student'):chartText('Standard normal distribution','Kurva distribusi normal standar');
    const label=chi?'χ² = '+fmt(stat,3):student?'t = '+fmt(stat,3):'z = '+fmt(stat,3);
    return el('section',{class:'formula-chart-card'},
      el('div',{class:'formula-chart-heading'},el('h3',{},title),el('span',{class:'formula-chart-stat'},label)),
      svg,
      el('p',{class:'formula-chart-note'},chartText('The vertical marker shows the calculated statistic. The curve is a reference distribution, not a significance decision.','Garis tegak menunjukkan statistik hasil perhitungan. Kurva merupakan distribusi acuan, bukan keputusan signifikansi.'))
    );
  }

  function renderScatterChart(model,id) {
    const xs=model.x,ys=model.y;if(!Array.isArray(xs)||!Array.isArray(ys)||xs.length!==ys.length||xs.length<2)return null;
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),xPad=(x1-x0)||1,yPad=(y1-y0)||1;
    const xMin=x0-xPad*.12,xMax=x1+xPad*.12,yMin=y0-yPad*.12,yMax=y1+yPad*.12;
    const W=680,H=280,L=58,R=20,T=18,B=48,PW=W-L-R,PH=H-T-B,sx=x=>L+(x-xMin)/(xMax-xMin)*PW,sy=y=>T+PH-(y-yMin)/(yMax-yMin)*PH;
    const svg=svgElement('svg',{viewBox:'0 0 680 280',role:'img','aria-label':chartText('Scatter plot of paired observations','Diagram pencar pasangan observasi')});
    for(let i=0;i<=4;i++){const y=T+PH-i*PH/4,x=L+i*PW/4;svg.appendChild(svgElement('line',{x1:L,y1:y,x2:W-R,y2:y,stroke:'#e8edf5','stroke-width':1}));svg.appendChild(svgElement('line',{x1:x,y1:T,x2:x,y2:T+PH,stroke:'#eef1f6','stroke-width':1}));svg.appendChild(svgElement('text',{x:L-9,y:y+4,'text-anchor':'end',fill:'#8290a5','font-size':10},fmt(yMin+(yMax-yMin)*i/4,1)));svg.appendChild(svgElement('text',{x,y:T+PH+18,'text-anchor':'middle',fill:'#8290a5','font-size':10},fmt(xMin+(xMax-xMin)*i/4,1)));}
    svg.appendChild(svgElement('line',{x1:L,y1:T,x2:L,y2:T+PH,stroke:'#aeb9ca','stroke-width':1.2}));
    svg.appendChild(svgElement('line',{x1:L,y1:T+PH,x2:W-R,y2:T+PH,stroke:'#aeb9ca','stroke-width':1.2}));
    if(model.fit){
      let intercept=model.intercept,slope=model.slope;
      if(!Number.isFinite(intercept)||!Number.isFinite(slope)){const mx=mean(xs),my=mean(ys),ssx=sum(xs.map(x=>(x-mx)**2));slope=ssx?sum(xs.map((x,i)=>(x-mx)*(ys[i]-my)))/ssx:0;intercept=my-slope*mx;}
      svg.appendChild(svgElement('path',{d:'M '+sx(x0)+' '+sy(intercept+slope*x0)+' L '+sx(x1)+' '+sy(intercept+slope*x1),fill:'none',stroke:'#d97757','stroke-width':2.5,'stroke-linecap':'round'}));
    }
    const stride=Math.max(1,Math.ceil(xs.length/350));for(let i=0;i<xs.length;i+=stride)svg.appendChild(svgElement('circle',{cx:sx(xs[i]),cy:sy(ys[i]),r:4,fill:'#526ce5',opacity:.82,stroke:'#fff','stroke-width':1}));
    svg.appendChild(svgElement('text',{x:W/2,y:H-6,'text-anchor':'middle',fill:'#687891','font-size':11},model.axis==='rank'?chartText('Rank X','Peringkat X'):'X'));
    const title=id==='linear-regression'?chartText('Scatter plot and fitted regression line','Diagram pencar dan garis regresi'):id==='spearman'?chartText('Ranked scatter plot for Spearman correlation','Diagram pencar peringkat untuk korelasi Spearman'):chartText('Scatter plot for Pearson correlation','Diagram pencar untuk korelasi Pearson');
    const note=id==='linear-regression'?chartText('The line represents the fitted simple linear regression model.','Garis menunjukkan model regresi linear sederhana yang diestimasi.'):id==='spearman'?chartText('Both axes show ranks; the points display the monotonic association pattern.','Kedua sumbu menunjukkan peringkat; titik memperlihatkan pola hubungan monotonik.'):chartText('The line is a visual linear trend; correlation does not establish causation.','Garis merupakan tren linear visual; korelasi tidak membuktikan sebab-akibat.');
    return el('section',{class:'formula-chart-card'},el('div',{class:'formula-chart-heading'},el('h3',{},title),el('span',{class:'formula-chart-stat'},xs.length+' '+chartText('pairs','pasangan'))),svg,el('p',{class:'formula-chart-note'},note));
  }

  function renderChart(model,id) { return !model?null:model.kind==='density'?renderDistributionChart(model):model.kind==='scatter'?renderScatterChart(model,id):null; }

  function renderResult(container,data,id,inputs) {
    container.innerHTML='';const t=currentText();
    const top=el('div',{class:'formula-result-top'},el('div',{class:'formula-result-kicker'},t.result),el('strong',{class:'formula-result-headline'},data.headline),el('p',{},data.interpretation));
    const metrics=el('div',{class:'formula-metrics'});
    (data.metrics||[]).forEach(item=>metrics.appendChild(el('div',{class:'formula-metric'},el('span',{},item.label),el('strong',{},String(item.value)))));
    container.append(top,metrics);
    try{const chart=renderChart(chartModelFor(id,inputs,data),id);if(chart)container.appendChild(chart);}catch(chartError){/* Keep numeric results visible if a chart cannot be rendered. */}
    const explanation=el('section',{class:'formula-explanation'},el('h3',{},t.steps));
    (data.steps||[]).forEach((step,index)=>explanation.appendChild(el('div',{class:'formula-step'},el('span',{class:'formula-step-index'},String(index+1).padStart(2,'0')),el('span',{},step))));
    container.appendChild(explanation);
    if(data.notes&&data.notes.length){const notes=el('section',{class:'formula-notes'},el('h3',{},t.notes));data.notes.forEach(note=>notes.appendChild(el('p',{},note)));container.appendChild(notes);}
  }


  function errorFor(error){
    if(I18N.getLang()==='id')return error;
    return EN_ERRORS.reduce((v,p)=>v.replace(p[0],p[1]),error);
  }
  function render(container){
    if(!container)throw new Error('Formula area unavailable.');
    container.innerHTML='';
    let view='calculator',selected='descriptive',category='Semua',query='';
    const t=currentText();
    const page=el('div',{class:'formula-page'});
    const hero=el('section',{class:'formula-hero'},
      el('div',{class:'formula-eyebrow'},t.eyebrow),
      el('h1',{},t.title),
      el('p',{},t.subtitle),
      el('div',{class:'formula-hero-meta'},
        el('span',{},CATALOG.length+' '+t.count),
        el('span',{},t.local),
        el('span',{},t.private)
      )
    );
    const pageTabs=el('div',{class:'formula-page-tabs'});
    const calculatorView=el('div',{class:'formula-calculator-view'});
    function activate(next){
      view=next;
      pageTabs.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
      calculatorView.innerHTML='';
      if(view==='tables'){
        if(typeof StatisticalTables==='undefined'){
          calculatorView.appendChild(el('div',{class:'formula-result-empty'},'Statistical reference tables are not available.'));
        }else StatisticalTables.render(calculatorView);
      }else renderCalculator();
    }
    [['calculator',t.calculator],['tables',t.tables]].forEach(([key,label])=>{
      const b=el('button',{type:'button',class:'formula-page-tab'+(view===key?' active':'')},label);
      b.dataset.view=key;
      b.addEventListener('click',()=>activate(key));
      pageTabs.appendChild(b);
    });
    function renderCalculator(){
      calculatorView.innerHTML='';
      const search=el('input',{type:'search',class:'formula-search',placeholder:t.search,'aria-label':t.search});
      const categories=el('div',{class:'formula-categories'});
      const list=el('div',{class:'formula-list'});
      const detail=el('section',{class:'formula-detail'});
      function renderCategories(){
        categories.innerHTML='';
        const cats=['Semua',...new Set(CATALOG.map(d=>d.category))];
        cats.forEach(c=>{
          const b=el('button',{type:'button',class:'formula-category'+(c===category?' active':'')},I18N.getLang()==='id'?c:(TEXT_EN.categories[c]||c));
          b.addEventListener('click',()=>{category=c;renderCategories();renderList();});
          categories.appendChild(b);
        });
      }
      function renderList(){
        list.innerHTML='';
        const defs=CATALOG.filter(d=>{
          const meta=metaFor(d,d.id);
          const searchable=(meta.name+' '+meta.description+' '+meta.category+' '+d.formula).toLowerCase();
          return (category==='Semua'||d.category===category)&&(!query||searchable.includes(query));
        });
        if(!defs.length){list.appendChild(el('div',{class:'formula-empty'},t.searchEmpty));return;}
        defs.forEach(d=>{
          const m=metaFor(d,d.id);
          const b=el('button',{type:'button',class:'formula-card'+(d.id===selected?' active':'')},
            el('span',{class:'formula-card-category'},m.category),
            el('strong',{},m.name),
            el('span',{class:'formula-card-desc'},m.description)
          );
          b.addEventListener('click',()=>{selected=d.id;renderList();renderDetail();});
          list.appendChild(b);
        });
      }
      function renderNode(node,parent,fieldInputs,fieldDefs){
        if(node.type==='text'){parent.appendChild(el('span',{class:'formula-math-text'},node.value));return;}
        if(node.type==='sqrt'){
          const root=el('span',{class:'formula-square-root'});
          root.appendChild(el('span',{class:'formula-root-symbol'},'√'));
          const radicand=el('span',{class:'formula-radicand'});
          (node.children||[]).forEach(child=>renderNode(child,radicand,fieldInputs,fieldDefs));
          root.appendChild(radicand);
          parent.appendChild(root);
          return;
        }
        if(node.type==='field'){
          const field=fieldDefs.find(f=>f.key===node.key);
          if(!field)return;
          if(field.kind==='number'){
            const wrap=el('label',{class:'formula-inline-variable',title:fieldFor(field).label});
            wrap.appendChild(el('span',{class:'formula-inline-symbol'},node.symbol));
            const input=el('input',{type:'number',step:'any',class:'formula-inline-input','aria-label':fieldFor(field).label,value:field.value,'data-field':node.key});
            fieldInputs.push(input);
            wrap.appendChild(input);
            parent.appendChild(wrap);
          }else{
            const chip=el('button',{type:'button',class:'formula-variable-chip',title:(I18N.getLang()==='id'?'Klik untuk memasukkan data variabel ini':'Click to enter this variable’s data')},node.symbol);
            chip.addEventListener('click',()=>{
              const target=detail.querySelector('[data-data-field="'+node.key+'"]');
              if(target){target.focus();target.scrollIntoView({behavior:'smooth',block:'center'});}
            });
            parent.appendChild(chip);
          }
          return;
        }
        if(node.type==='fraction'){
          const frac=el('span',{class:'formula-fraction'});
          const top=el('span',{class:'formula-fraction-numerator'});
          const bottom=el('span',{class:'formula-fraction-denominator'});
          (Array.isArray(node.top)?node.top:[node.top]).forEach(x=>renderNode(x,top,fieldInputs,fieldDefs));
          (Array.isArray(node.bottom)?node.bottom:[node.bottom]).forEach(x=>renderNode(x,bottom,fieldInputs,fieldDefs));
          frac.append(top,bottom);
          parent.appendChild(frac);
        }
      }
      function renderDetail(){
        const d=CATALOG.find(x=>x.id===selected)||CATALOG[0],m=metaFor(d,d.id),fieldInputs=[];
        detail.innerHTML='';
        const head=el('div',{class:'formula-detail-head'},
          el('div',{class:'formula-detail-kicker'},m.category.toUpperCase()),
          el('h2',{},m.name),
          el('p',{},m.description),
          el('div',{class:'formula-equation'},el('span',{},t.formula),el('div',{class:'formula-equation-math'}))
        );
        const equation=head.querySelector('.formula-equation-math');
        (FORMULA_LAYOUTS[d.id]||[X(d.formula)]).forEach(node=>renderNode(node,equation,fieldInputs,d.fields));

        const help=el('p',{class:'formula-input-caption'},t.enter);
        const dataPanel=el('div',{class:'formula-data-panel'});
        const dataFields=d.fields.filter(f=>f.kind!=='number');
        if(dataFields.length){
          dataPanel.appendChild(el('div',{class:'formula-data-heading'},t.data));
          dataFields.forEach(field=>{
            const meta=fieldFor(field);
            const wrap=el('label',{class:'formula-field formula-data-field'},el('span',{class:'formula-field-label'},meta.label));
            const input=el('textarea',{rows:field.kind==='matrix'?'5':'3',class:'formula-field-control '+(field.kind==='matrix'?'formula-matrix':'formula-list-input'),spellcheck:'false','data-data-field':field.key});
            input.value=field.value;
            if(meta.help)wrap.appendChild(el('small',{class:'formula-field-help'},meta.help));
            wrap.appendChild(input);
            dataPanel.appendChild(wrap);
          });
          const hint=el('p',{class:'formula-data-help'},t.dataHelp);
          dataPanel.appendChild(hint);
        }
        const output=el('div',{class:'formula-result','aria-live':'polite'},el('div',{class:'formula-result-empty'},t.empty));
        const error=el('div',{class:'formula-error','aria-live':'polite'});
        const button=el('button',{type:'button',class:'formula-calculate-button'},t.calculate);
        const values={};
        d.fields.forEach(f=>values[f.key]=f.value);
        function syncAndCalculate(sourceInput){
          if(sourceInput){
            const key=sourceInput.dataset.field||sourceInput.dataset.dataField;
            if(key)values[key]=sourceInput.value;
            detail.querySelectorAll('[data-field="'+key+'"],[data-data-field="'+key+'"]').forEach(elm=>{
              if(elm!==sourceInput)elm.value=sourceInput.value;
            });
          }
          try{
            const result=resultFor(d.id,calculate(d.id,values));
            error.textContent='';
            renderResult(output,result,d.id,values);
          }catch(err){
            error.textContent=errorFor(err&&err.message?err.message:String(err));
          }
        }
        fieldInputs.forEach(input=>input.addEventListener('input',()=>syncAndCalculate(input)));
        dataPanel.querySelectorAll('textarea').forEach(input=>input.addEventListener('change',()=>syncAndCalculate(input)));
        button.addEventListener('click',()=>syncAndCalculate(null));
        const actionRow=el('div',{class:'formula-action-row'},button,error);
        detail.append(head,help);
        if(dataFields.length)detail.appendChild(dataPanel);
        detail.append(actionRow,output);
        syncAndCalculate(null);
      }
      search.addEventListener('input',()=>{query=search.value.trim().toLowerCase();renderList();});
      renderCategories();
      renderList();
      renderDetail();
      calculatorView.append(el('div',{class:'formula-toolbar'},search),categories,el('div',{class:'formula-layout'},list,detail));
    }
    page.append(hero,pageTabs,calculatorView);
    container.appendChild(page);
    renderCalculator();
  }

  return {render,calculate,chartModelFor,catalog:()=>CATALOG.map(({id,category,name,description,formula})=>({id,category,name,description,formula}))};
})();
