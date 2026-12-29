/* SOCIOSTAT — Data Library & Research Examples
   Curated, deterministic synthetic teaching datasets. No external requests. */

const DataLibraryCore = (() => {
  const VERSION = '1.0.0';

  const EXAMPLES = [
    {
      id: 'student-media-stigma',
      category: 'social',
      titleId: 'Survei Mahasiswa: Media Sosial dan Sikap Sosial',
      titleEn: 'Student Survey: Social Media and Social Attitudes',
      subtitleId: 'Terpaan konten digital, sikap terhadap isu sosial, dan karakteristik mahasiswa.',
      subtitleEn: 'Digital content exposure, attitudes toward social issues, and student characteristics.',
      descriptionId: 'Data latihan untuk mempelajari hubungan antara terpaan konten edukatif di media sosial dan sikap sosial mahasiswa. Variabel mencakup karakteristik responden, intensitas penggunaan media sosial, empat butir terpaan, dan empat butir sikap.',
      descriptionEn: 'A teaching dataset for examining associations between exposure to educational social-media content and students’ social attitudes. It includes respondent characteristics, social-media use, four exposure items, and four attitude items.',
      questionId: 'Apakah terpaan konten edukatif di media sosial berhubungan dengan sikap mahasiswa terhadap suatu isu sosial?',
      questionEn: 'Is exposure to educational social-media content associated with students’ attitudes toward a social issue?',
      analyses: ['Frequencies', 'Descriptive Statistics', 'Reliability Analysis', 'Pearson Correlation', 'Linear Regression', 'Independent-Samples T-Test'],
      cases: 120,
      seed: 24051,
      variables: [
        ['case_id','ID Responden','Respondent ID','numeric','nominal','Kode unik untuk setiap responden.','identifier'],
        ['age','Usia','Age','numeric','scale','Usia responden dalam tahun.','input'],
        ['gender','Jenis Kelamin','Gender','string','nominal','Kategori jenis kelamin yang dicatat dalam data latihan.','input'],
        ['study_program','Program Studi','Study Program','string','nominal','Program studi responden.','input'],
        ['semester','Semester','Semester','numeric','ordinal','Semester aktif responden.','input'],
        ['organization','Keikutsertaan Organisasi','Organization Membership','numeric','nominal','Keikutsertaan dalam organisasi kemahasiswaan; 0 = Tidak, 1 = Ya.','input'],
        ['social_media_hours','Durasi Media Sosial (jam/hari)','Social Media Use (hours/day)','numeric','scale','Perkiraan durasi penggunaan media sosial per hari.','input'],
        ['exposure_1','Terpaan Konten 1','Content Exposure Item 1','numeric','ordinal','Butir skala 1–5 tentang frekuensi melihat konten edukatif.','input'],
        ['exposure_2','Terpaan Konten 2','Content Exposure Item 2','numeric','ordinal','Butir skala 1–5 tentang perhatian pada konten edukatif.','input'],
        ['exposure_3','Terpaan Konten 3','Content Exposure Item 3','numeric','ordinal','Butir skala 1–5 tentang pemahaman isi konten.','input'],
        ['exposure_4','Terpaan Konten 4','Content Exposure Item 4','numeric','ordinal','Butir skala 1–5 tentang interaksi dengan konten.','input'],
        ['exposure_index','Indeks Terpaan Konten','Content Exposure Index','numeric','scale','Rata-rata empat butir terpaan; rentang 1–5.','input'],
        ['attitude_1','Sikap Sosial 1','Social Attitude Item 1','numeric','ordinal','Butir skala 1–5 tentang penilaian sosial.','input'],
        ['attitude_2','Sikap Sosial 2','Social Attitude Item 2','numeric','ordinal','Butir skala 1–5 tentang penerimaan sosial.','input'],
        ['attitude_3','Sikap Sosial 3','Social Attitude Item 3','numeric','ordinal','Butir skala 1–5 tentang kecenderungan dukungan.','input'],
        ['attitude_4','Sikap Sosial 4','Social Attitude Item 4','numeric','ordinal','Butir skala 1–5 tentang respons terhadap isu sosial.','input'],
        ['attitude_index','Indeks Sikap Sosial','Social Attitude Index','numeric','scale','Rata-rata empat butir sikap; rentang 1–5.','input'],
        ['gpa','IPK','GPA','numeric','scale','Indeks prestasi kumulatif pada skala 0–4.','input']
      ]
    },
    {
      id: 'community-participation',
      category: 'social',
      titleId: 'Pemetaan Sosial: Partisipasi Warga',
      titleEn: 'Social Mapping: Community Participation',
      subtitleId: 'Karakteristik rumah tangga, kepercayaan, kerja sama, dan keterlibatan warga.',
      subtitleEn: 'Household characteristics, trust, cooperation, and civic participation.',
      descriptionId: 'Data latihan untuk analisis partisipasi masyarakat dan modal sosial. Dapat digunakan untuk statistik deskriptif, tabulasi silang, reliabilitas butir, korelasi, serta regresi sederhana.',
      descriptionEn: 'A teaching dataset for studying community participation and social capital. Suitable for descriptive statistics, crosstabs, item reliability, correlation, and basic regression.',
      questionId: 'Bagaimana hubungan kepercayaan sosial dan kerja sama warga dengan partisipasi dalam kegiatan masyarakat?',
      questionEn: 'How are social trust and community cooperation associated with participation in local activities?',
      analyses: ['Frequencies', 'Crosstabs + Chi-Square', 'Descriptive Statistics', 'Reliability Analysis', 'Correlation', 'Linear Regression'],
      cases: 100,
      seed: 24052,
      variables: [
        ['respondent_id','ID Responden','Respondent ID','numeric','nominal','Kode unik untuk setiap responden.','identifier'],
        ['age','Usia','Age','numeric','scale','Usia responden dalam tahun.','input'],
        ['gender','Jenis Kelamin','Gender','string','nominal','Kategori jenis kelamin dalam data latihan.','input'],
        ['education_years','Lama Pendidikan (tahun)','Education (years)','numeric','scale','Jumlah tahun pendidikan formal yang telah ditempuh.','input'],
        ['employment','Status Pekerjaan','Employment Status','string','nominal','Status pekerjaan utama responden.','input'],
        ['area','Wilayah Tempat Tinggal','Residential Area','string','nominal','Wilayah tempat tinggal responden.','input'],
        ['meeting_attendance','Kehadiran Pertemuan Warga (kali/tahun)','Community Meetings (per year)','numeric','scale','Jumlah pertemuan warga yang dihadiri dalam satu tahun.','input'],
        ['trust_1','Kepercayaan Sosial 1','Social Trust Item 1','numeric','ordinal','Butir skala 1–5 mengenai kepercayaan antarwarga.','input'],
        ['trust_2','Kepercayaan Sosial 2','Social Trust Item 2','numeric','ordinal','Butir skala 1–5 mengenai rasa aman mempercayai tetangga.','input'],
        ['trust_3','Kepercayaan Sosial 3','Social Trust Item 3','numeric','ordinal','Butir skala 1–5 mengenai saling membantu.','input'],
        ['trust_4','Kepercayaan Sosial 4','Social Trust Item 4','numeric','ordinal','Butir skala 1–5 mengenai kepercayaan pada pengurus lingkungan.','input'],
        ['trust_index','Indeks Kepercayaan Sosial','Social Trust Index','numeric','scale','Rata-rata empat butir kepercayaan; rentang 1–5.','input'],
        ['cooperation_1','Kerja Sama 1','Cooperation Item 1','numeric','ordinal','Butir skala 1–5 mengenai kesediaan bergotong royong.','input'],
        ['cooperation_2','Kerja Sama 2','Cooperation Item 2','numeric','ordinal','Butir skala 1–5 mengenai kontribusi pada kegiatan bersama.','input'],
        ['cooperation_3','Kerja Sama 3','Cooperation Item 3','numeric','ordinal','Butir skala 1–5 mengenai koordinasi antarwarga.','input'],
        ['cooperation_4','Kerja Sama 4','Cooperation Item 4','numeric','ordinal','Butir skala 1–5 mengenai penyelesaian masalah bersama.','input'],
        ['cooperation_index','Indeks Kerja Sama','Cooperation Index','numeric','scale','Rata-rata empat butir kerja sama; rentang 1–5.','input'],
        ['participation_score','Skor Partisipasi Warga','Community Participation Score','numeric','scale','Indeks partisipasi yang dibentuk untuk latihan; bukan ukuran baku tervalidasi.','input'],
        ['program_satisfaction','Kepuasan Program Warga','Community Program Satisfaction','numeric','ordinal','Penilaian kepuasan program lokal pada skala 1–5.','input']
      ]
    },
    {
      id: 'customer-experience',
      category: 'business',
      titleId: 'Survei Bisnis: Kualitas Layanan dan Loyalitas',
      titleEn: 'Business Survey: Service Quality and Loyalty',
      subtitleId: 'Penilaian kualitas layanan, kepuasan pelanggan, dan niat pembelian ulang.',
      subtitleEn: 'Service quality, customer satisfaction, and repurchase intention.',
      descriptionId: 'Data latihan untuk analisis bisnis dan perilaku konsumen. Tersedia beberapa butir skala kualitas layanan, kepuasan, loyalitas, frekuensi kunjungan, serta pengeluaran bulanan.',
      descriptionEn: 'A teaching dataset for business and consumer-behavior analysis. It includes multiple service-quality, satisfaction, and loyalty scale items, visit frequency, and monthly spending.',
      questionId: 'Apakah kualitas layanan berhubungan dengan kepuasan dan loyalitas pelanggan?',
      questionEn: 'Is service quality associated with customer satisfaction and loyalty?',
      analyses: ['Descriptive Statistics', 'Frequencies', 'Reliability Analysis', 'Pearson Correlation', 'Linear Regression', 'One-Way ANOVA'],
      cases: 120,
      seed: 24053,
      variables: [
        ['customer_id','ID Pelanggan','Customer ID','numeric','nominal','Kode unik pelanggan dalam data latihan.','identifier'],
        ['age','Usia','Age','numeric','scale','Usia pelanggan dalam tahun.','input'],
        ['customer_segment','Segmen Pelanggan','Customer Segment','string','nominal','Segmen pelanggan berdasarkan pola kunjungan.','input'],
        ['visit_frequency','Frekuensi Kunjungan (kali/bulan)','Visit Frequency (per month)','numeric','scale','Perkiraan jumlah kunjungan per bulan.','input'],
        ['service_1','Kualitas Layanan 1','Service Quality Item 1','numeric','ordinal','Butir skala 1–5 tentang kecepatan layanan.','input'],
        ['service_2','Kualitas Layanan 2','Service Quality Item 2','numeric','ordinal','Butir skala 1–5 tentang keramahan petugas.','input'],
        ['service_3','Kualitas Layanan 3','Service Quality Item 3','numeric','ordinal','Butir skala 1–5 tentang kejelasan informasi.','input'],
        ['service_4','Kualitas Layanan 4','Service Quality Item 4','numeric','ordinal','Butir skala 1–5 tentang kenyamanan fasilitas.','input'],
        ['service_5','Kualitas Layanan 5','Service Quality Item 5','numeric','ordinal','Butir skala 1–5 tentang ketepatan pelayanan.','input'],
        ['service_quality_index','Indeks Kualitas Layanan','Service Quality Index','numeric','scale','Rata-rata lima butir kualitas layanan; rentang 1–5.','input'],
        ['satisfaction_1','Kepuasan 1','Satisfaction Item 1','numeric','ordinal','Butir skala 1–5 tentang kepuasan keseluruhan.','input'],
        ['satisfaction_2','Kepuasan 2','Satisfaction Item 2','numeric','ordinal','Butir skala 1–5 tentang kesesuaian harapan.','input'],
        ['satisfaction_3','Kepuasan 3','Satisfaction Item 3','numeric','ordinal','Butir skala 1–5 tentang pengalaman transaksi.','input'],
        ['satisfaction_index','Indeks Kepuasan','Satisfaction Index','numeric','scale','Rata-rata tiga butir kepuasan; rentang 1–5.','input'],
        ['loyalty_1','Loyalitas 1','Loyalty Item 1','numeric','ordinal','Butir skala 1–5 tentang niat membeli kembali.','input'],
        ['loyalty_2','Loyalitas 2','Loyalty Item 2','numeric','ordinal','Butir skala 1–5 tentang kesediaan merekomendasikan.','input'],
        ['loyalty_3','Loyalitas 3','Loyalty Item 3','numeric','ordinal','Butir skala 1–5 tentang preferensi pada merek.','input'],
        ['loyalty_index','Indeks Loyalitas','Loyalty Index','numeric','scale','Rata-rata tiga butir loyalitas; rentang 1–5.','input'],
        ['monthly_spend','Pengeluaran Bulanan (ribu rupiah)','Monthly Spend (thousand IDR)','numeric','scale','Perkiraan pengeluaran bulanan dalam ribuan rupiah.','input']
      ]
    }
  ];

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const round = (value, digits = 2) => Number(value.toFixed(digits));
  const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  const asLikert = value => clamp(Math.round(value), 1, 5);

  function rng(seed) {
    let state = seed >>> 0;
    return () => {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function variableFromSpec(spec) {
    const [name, labelId, labelEn, type, measurementLevel, descriptionId, role] = spec;
    const valueLabels = name === 'organization'
      ? { '0': 'Tidak', '1': 'Ya' }
      : {};
    return {
      id: uuid(),
      name,
      label: I18N.getLang() === 'en' ? labelEn : labelId,
      type,
      width: 12,
      decimals: type === 'numeric' && measurementLevel === 'scale' ? 2 : 0,
      valueLabels,
      missingValues: [],
      measurementLevel,
      role,
      columnWidth: 110,
      visibility: true,
      description: descriptionId,
      format: 'general',
      displayFormat: 'general'
    };
  }

  function makeStudentRows(random, count) {
    const rows = [];
    const genders = ['Perempuan', 'Laki-laki'];
    const programs = ['Sosiologi', 'Ilmu Politik', 'Administrasi Publik', 'Ilmu Komunikasi'];
    for (let i = 0; i < count; i++) {
      const organization = random() < .43 ? 1 : 0;
      const latentExposure = 2.1 + random() * 2.5;
      const exposureItems = [0,1,2,3].map(j => asLikert(latentExposure + (random() - .5) * 1.5 + (j === 2 ? .15 : 0)));
      const exposureIndex = round(average(exposureItems), 2);
      const latentAttitude = 2.35 + (exposureIndex - 3) * .43 + organization * .12 + (random() - .5) * 1.45;
      const attitudeItems = [0,1,2,3].map(j => asLikert(latentAttitude + (random() - .5) * 1.25 + (j === 1 ? .1 : 0)));
      const attitudeIndex = round(average(attitudeItems), 2);
      rows.push({
        case_id: i + 1,
        age: 18 + Math.floor(random() * 9),
        gender: genders[Math.floor(random() * genders.length)],
        study_program: programs[Math.floor(random() * programs.length)],
        semester: [1,2,3,4,5,6,7,8][Math.floor(random() * 8)],
        organization,
        social_media_hours: round(1 + random() * 8, 1),
        exposure_1: exposureItems[0],
        exposure_2: exposureItems[1],
        exposure_3: exposureItems[2],
        exposure_4: exposureItems[3],
        exposure_index: exposureIndex,
        attitude_1: attitudeItems[0],
        attitude_2: attitudeItems[1],
        attitude_3: attitudeItems[2],
        attitude_4: attitudeItems[3],
        attitude_index: attitudeIndex,
        gpa: round(clamp(2.25 + random() * 1.65 + organization * .06, 2, 4), 2)
      });
    }
    return rows;
  }

  function makeCommunityRows(random, count) {
    const rows = [];
    const genders = ['Perempuan', 'Laki-laki'];
    const jobs = ['Bekerja', 'Mengurus rumah tangga', 'Pelajar/Mahasiswa', 'Belum bekerja'];
    const areas = ['Dusun Utara', 'Dusun Selatan', 'Dusun Tengah'];
    for (let i = 0; i < count; i++) {
      const age = 19 + Math.floor(random() * 52);
      const education = [6,9,12,13,15,16][Math.floor(random() * 6)];
      const attendance = Math.floor(random() * 13);
      const latentTrust = clamp(2.25 + random() * 2.25 + attendance * .045, 1, 5);
      const trust = [0,1,2,3].map(j => asLikert(latentTrust + (random() - .5) * 1.45 + (j === 0 ? .1 : 0)));
      const latentCooperation = clamp(2.1 + random() * 1.7 + (average(trust) - 3) * .48 + attendance * .025, 1, 5);
      const cooperation = [0,1,2,3].map(() => asLikert(latentCooperation + (random() - .5) * 1.4));
      const trustIndex = round(average(trust), 2);
      const cooperationIndex = round(average(cooperation), 2);
      const participation = round(clamp(1.15 + trustIndex * .34 + cooperationIndex * .42 + attendance * .045 + (random() - .5) * .85, 1, 5), 2);
      rows.push({
        respondent_id: i + 1,
        age,
        gender: genders[Math.floor(random() * genders.length)],
        education_years: education,
        employment: jobs[Math.floor(random() * jobs.length)],
        area: areas[Math.floor(random() * areas.length)],
        meeting_attendance: attendance,
        trust_1: trust[0], trust_2: trust[1], trust_3: trust[2], trust_4: trust[3],
        trust_index: trustIndex,
        cooperation_1: cooperation[0], cooperation_2: cooperation[1], cooperation_3: cooperation[2], cooperation_4: cooperation[3],
        cooperation_index: cooperationIndex,
        participation_score: participation,
        program_satisfaction: asLikert(2.2 + participation * .48 + (random() - .5) * 1.4)
      });
    }
    return rows;
  }

  function makeCustomerRows(random, count) {
    const rows = [];
    const segments = ['Baru', 'Reguler', 'Loyal'];
    for (let i = 0; i < count; i++) {
      const segment = segments[Math.floor(random() * segments.length)];
      const visitFrequency = segment === 'Baru' ? 1 + Math.floor(random() * 3) :
        segment === 'Reguler' ? 3 + Math.floor(random() * 6) : 7 + Math.floor(random() * 9);
      const latentService = clamp(2.15 + random() * 2.5 + (segment === 'Loyal' ? .15 : 0), 1, 5);
      const service = [0,1,2,3,4].map(j => asLikert(latentService + (random() - .5) * 1.35 + (j === 1 ? .12 : 0)));
      const serviceIndex = round(average(service), 2);
      const latentSatisfaction = clamp(1.1 + serviceIndex * .72 + (random() - .5) * .95, 1, 5);
      const satisfaction = [0,1,2].map(() => asLikert(latentSatisfaction + (random() - .5) * 1.2));
      const satisfactionIndex = round(average(satisfaction), 2);
      const latentLoyalty = clamp(.9 + satisfactionIndex * .78 + (random() - .5) * .9, 1, 5);
      const loyalty = [0,1,2].map(() => asLikert(latentLoyalty + (random() - .5) * 1.25));
      rows.push({
        customer_id: i + 1,
        age: 18 + Math.floor(random() * 48),
        customer_segment: segment,
        visit_frequency: visitFrequency,
        service_1: service[0], service_2: service[1], service_3: service[2], service_4: service[3], service_5: service[4],
        service_quality_index: serviceIndex,
        satisfaction_1: satisfaction[0], satisfaction_2: satisfaction[1], satisfaction_3: satisfaction[2],
        satisfaction_index: satisfactionIndex,
        loyalty_1: loyalty[0], loyalty_2: loyalty[1], loyalty_3: loyalty[2],
        loyalty_index: round(average(loyalty), 2),
        monthly_spend: Math.round(75 + visitFrequency * (22 + random() * 18) + random() * 120)
      });
    }
    return rows;
  }

  const BUILDERS = {
    'student-media-stigma': makeStudentRows,
    'community-participation': makeCommunityRows,
    'customer-experience': makeCustomerRows
  };

  function getCatalog() {
    return EXAMPLES.map(example => ({
      id: example.id,
      category: example.category,
      titleId: example.titleId,
      titleEn: example.titleEn,
      subtitleId: example.subtitleId,
      subtitleEn: example.subtitleEn,
      descriptionId: example.descriptionId,
      descriptionEn: example.descriptionEn,
      questionId: example.questionId,
      questionEn: example.questionEn,
      analyses: example.analyses.slice(),
      cases: example.cases,
      variables: example.variables.length,
      seed: example.seed,
      synthetic: true
    }));
  }

  function getExample(id) {
    return EXAMPLES.find(example => example.id === id) || null;
  }

  function createDataset(id) {
    const example = getExample(id);
    const builder = BUILDERS[id];
    if (!example || !builder) throw new Error('Unknown example dataset.');
    const now = new Date().toISOString();
    const isEn = typeof I18N !== 'undefined' && I18N.getLang && I18N.getLang() === 'en';
    const random = rng(example.seed);
    const variables = example.variables.map(variableFromSpec);
    const cases = builder(random, example.cases);
    const dataset = {
      id: uuid(),
      name: isEn ? example.titleEn : example.titleId,
      description: isEn ? example.descriptionEn : example.descriptionId,
      variables,
      cases,
      activeFilter: null,
      weightVariable: null,
      splitVariables: [],
      metadata: {
        schemaVersion: 2,
        nCases: cases.length,
        nVariables: variables.length,
        encoding: 'UTF-8',
        importSource: 'SOCIOSTAT Data Library — synthetic teaching example',
        importedAt: now,
        sourceType: 'synthetic-example',
        synthetic: true,
        exampleId: example.id,
        generatorVersion: VERSION,
        reproducibleSeed: example.seed
      },
      transformationHistory: [],
      sourceFile: null,
      createdAt: now,
      updatedAt: now
    };
    const validation = validateDataset(dataset);
    if (!validation.valid) throw new Error('Example dataset failed validation: ' + validation.errors.join(' '));
    return dataset;
  }

  function validateDataset(dataset) {
    const errors = [];
    if (!dataset || typeof dataset !== 'object') return { valid:false, errors:['Dataset must be an object.'] };
    if (!Array.isArray(dataset.variables) || !dataset.variables.length) errors.push('Variables are missing.');
    if (!Array.isArray(dataset.cases) || !dataset.cases.length) errors.push('Cases are missing.');
    const variables = Array.isArray(dataset.variables) ? dataset.variables : [];
    const cases = Array.isArray(dataset.cases) ? dataset.cases : [];
    const names = variables.map(variable => variable && variable.name).filter(Boolean);
    if (new Set(names).size !== names.length) errors.push('Variable names must be unique.');
    variables.forEach(variable => {
      if (!variable || !variable.name || !['numeric','string','boolean'].includes(variable.type)) {
        errors.push('A variable has invalid metadata.');
        return;
      }
      if (!['nominal','ordinal','scale'].includes(variable.measurementLevel)) errors.push('Invalid measurement level for ' + variable.name + '.');
    });
    cases.forEach((row, rowIndex) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        errors.push('Case ' + (rowIndex + 1) + ' is not an object.');
        return;
      }
      variables.forEach(variable => {
        if (!variable || !variable.name) return;
        if (!Object.prototype.hasOwnProperty.call(row, variable.name)) {
          errors.push('Case ' + (rowIndex + 1) + ' is missing ' + variable.name + '.');
          return;
        }
        const value = row[variable.name];
        if (variable.type === 'numeric' && (value == null || value === '' || !Number.isFinite(Number(value)))) {
          errors.push('Numeric value is invalid for ' + variable.name + ' in case ' + (rowIndex + 1) + '.');
        }
      });
      if (errors.length > 20) return;
    });
    return { valid:errors.length === 0, errors:errors.slice(0,20), cases:cases.length, variables:variables.length };
  }

  function prepareDatasetForProject(project, currentDataset, newDataset) {
    if (!project || !newDataset) return newDataset;
    project.datasets = Array.isArray(project.datasets) ? project.datasets : [];
    if (currentDataset) {
      const existingIndex = project.datasets.findIndex(item => item.id === currentDataset.id);
      const preserved = JSON.parse(JSON.stringify(currentDataset));
      if (existingIndex >= 0) project.datasets[existingIndex] = preserved;
      else project.datasets.push(preserved);
    }
    const baseName = newDataset.name;
    if (project.datasets.some(item => item.name === baseName)) {
      let suffix = 2;
      while (project.datasets.some(item => item.name === baseName + ' (' + suffix + ')')) suffix++;
      newDataset.name = baseName + ' (' + suffix + ')';
    }
    return newDataset;
  }

  function toCSV(dataset) {
    const variables = dataset.variables || [];
    const rows = dataset.cases || [];
    const quote = value => {
      const text = value == null ? '' : String(value);
      return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g,'""') + '"' : text;
    };
    const lines = [variables.map(variable => quote(variable.label || variable.name)).join(',')];
    rows.forEach(row => lines.push(variables.map(variable => quote(row[variable.name])).join(',')));
    return '\uFEFF' + lines.join('\r\n');
  }

  return { VERSION, getCatalog, getExample, createDataset, validateDataset, prepareDatasetForProject, toCSV };
})();

const DataLibraryUI = (() => {
  let _container = null;
  let _selectedId = 'student-media-stigma';
  let _category = 'all';
  let _search = '';

  const isId = () => I18N.getLang() !== 'en';
  const t = (id, en) => isId() ? id : en;
  const examples = () => DataLibraryCore.getCatalog();

  function _exampleText(example, key) {
    return isId() ? example[key + 'Id'] : example[key + 'En'];
  }

  function _button(label, className, action) {
    return el('button', { type:'button', class:className, onclick:action }, label);
  }

  function _render() {
    if (!_container) return;
    const host = _container;
    host.innerHTML = '';
    const wrap = el('div', { class:'data-library-page' });
    const header = el('header', { class:'data-library-header' },
      el('div', { class:'data-library-kicker' }, t('PUSTAKA DATA & CONTOH RISET', 'DATA LIBRARY & RESEARCH EXAMPLES')),
      el('h1', {}, t('Jelajahi Data untuk Belajar dan Berlatih', 'Explore Data to Learn and Practice')),
      el('p', {}, t(
        'Gunakan dataset latihan yang dilengkapi konteks penelitian, definisi variabel, dan contoh analisis. Semua data di pustaka ini bersifat sintetis, bukan data responden nyata.',
        'Use teaching datasets with research context, variable definitions, and example analyses. Every dataset in this library is synthetic, not real respondent data.'
      ))
    );
    wrap.appendChild(header);

    const control = el('div', { class:'data-library-controls' });
    const search = el('input', {
      type:'search',
      class:'data-library-search',
      placeholder:t('Cari dataset, topik, atau metode analisis…','Search datasets, topics, or analysis methods…'),
      'aria-label':t('Cari pustaka dataset','Search dataset library')
    });
    search.value = _search;
    search.addEventListener('input', () => {
      _search = search.value;
      _renderCards();
    });
    control.appendChild(search);

    const filters = el('div', { class:'data-library-filters', role:'group', 'aria-label':t('Kategori dataset','Dataset categories') });
    [
      ['all', t('Semua','All')],
      ['social', t('Sosial','Social')],
      ['business', t('Bisnis','Business')]
    ].forEach(([value,label]) => {
      filters.appendChild(_button(label, 'data-library-filter' + (_category === value ? ' active' : ''), () => {
        _category = value;
        _render();
      }));
    });
    control.appendChild(filters);
    wrap.appendChild(control);

    const layout = el('div', { class:'data-library-layout' });
    const list = el('div', { class:'data-library-grid', id:'data-library-cards' });
    const detail = el('section', { class:'data-library-detail', id:'data-library-detail' });
    layout.append(list, detail);
    wrap.appendChild(layout);
    host.appendChild(wrap);
    _renderCards();
    _renderDetail();
  }

  function _renderCards() {
    if (!_container) return;
    const list = _container.querySelector('#data-library-cards');
    if (!list) return;
    list.innerHTML = '';
    const normalizedQuery = _search.toLowerCase();
    const visible = examples().filter(example => {
      const categoryOk = _category === 'all' || example.category === _category;
      const content = [
        example.titleId, example.titleEn, example.subtitleId, example.subtitleEn,
        example.descriptionId, example.descriptionEn, example.questionId, example.questionEn,
        ...example.analyses
      ].join(' ').toLowerCase();
      return categoryOk && (!normalizedQuery || content.includes(normalizedQuery));
    });
    if (!visible.length) {
      list.appendChild(el('div', { class:'data-library-empty' },
        t('Tidak ada dataset yang cocok. Coba kata kunci atau kategori lain.', 'No matching datasets. Try another keyword or category.')
      ));
      return;
    }
    visible.forEach(example => {
      const selected = _selectedId === example.id;
      const card = el('article', { class:'data-library-card' + (selected ? ' selected' : '') });
      card.appendChild(el('div', { class:'data-library-card-top' },
        el('span', { class:'data-library-category' }, example.category === 'social' ? t('SOSIAL','SOCIAL') : t('BISNIS','BUSINESS')),
        el('span', { class:'data-library-size' }, example.cases + ' ' + t('kasus','cases') + ' · ' + example.variables + ' ' + t('variabel','variables'))
      ));
      card.appendChild(el('h2', {}, _exampleText(example, 'title')));
      card.appendChild(el('p', {}, _exampleText(example, 'subtitle')));
      card.appendChild(el('div', { class:'data-library-card-question' },
        el('span', {}, t('CONTOH PERTANYAAN','EXAMPLE QUESTION')),
        el('p', {}, _exampleText(example, 'question'))
      ));
      card.appendChild(el('div', { class:'data-library-card-actions' },
        _button(t('Pratinjau','Preview'), 'data-library-preview-button' + (selected ? ' active' : ''), () => {
          _selectedId = example.id;
          _renderCards();
          _renderDetail();
        }),
        _button(t('Gunakan dataset','Use dataset'), 'data-library-use-button', () => _loadExample(example.id))
      ));
      list.appendChild(card);
    });
  }

  function _renderDetail() {
    if (!_container) return;
    const panel = _container.querySelector('#data-library-detail');
    if (!panel) return;
    panel.innerHTML = '';
    const example = DataLibraryCore.getExample(_selectedId);
    if (!example) return;
    const dataset = DataLibraryCore.createDataset(example.id);
    const isEnglish = !isId();

    panel.appendChild(el('div', { class:'data-library-detail-heading' },
      el('div', { class:'data-library-kicker' }, t('PRATINJAU DATASET','DATASET PREVIEW')),
      el('h2', {}, isEnglish ? example.titleEn : example.titleId),
      el('p', {}, isEnglish ? example.descriptionEn : example.descriptionId)
    ));
    panel.appendChild(el('div', { class:'data-library-meta-grid' },
      el('div', {}, el('span', {}, t('JUMLAH KASUS','CASES')), el('strong', {}, String(dataset.cases.length))),
      el('div', {}, el('span', {}, t('JUMLAH VARIABEL','VARIABLES')), el('strong', {}, String(dataset.variables.length))),
      el('div', {}, el('span', {}, t('KATEGORI','CATEGORY')), el('strong', {}, example.category === 'social' ? t('Sosial','Social') : t('Bisnis','Business')))
    ));
    panel.appendChild(el('div', { class:'data-library-question' },
      el('strong', {}, t('Contoh pertanyaan penelitian','Example research question')),
      el('p', {}, isEnglish ? example.questionEn : example.questionId)
    ));

    const methods = el('div', { class:'data-library-methods' },
      el('strong', {}, t('Analisis yang dapat dicoba','Analyses to try')),
      el('div', { class:'data-library-tags' }, ...example.analyses.map(method => el('span', {}, method)))
    );
    panel.appendChild(methods);

    panel.appendChild(el('div', { class:'data-library-table-heading' },
      el('strong', {}, t('Daftar variabel','Variable dictionary')),
      el('span', {}, t('Nama, label, tingkat pengukuran, dan keterangan.','Name, label, measurement level, and description.'))
    ));
    const variableScroll = el('div', { class:'data-library-table-scroll' });
    const variableTable = el('table', { class:'data-library-table' });
    variableTable.appendChild(el('thead', {}, el('tr', {},
      el('th', {}, t('Nama variabel','Variable name')),
      el('th', {}, t('Label','Label')),
      el('th', {}, t('Tipe','Type')),
      el('th', {}, t('Pengukuran','Measure')),
      el('th', {}, t('Keterangan','Description'))
    )));
    const variableBody = el('tbody');
    dataset.variables.forEach(variable => {
      variableBody.appendChild(el('tr', {},
        el('td', {}, el('code', {}, variable.name)),
        el('td', {}, variable.label),
        el('td', {}, variable.type),
        el('td', {}, variable.measurementLevel),
        el('td', {}, variable.description)
      ));
    });
    variableTable.appendChild(variableBody);
    variableScroll.appendChild(variableTable);
    panel.appendChild(variableScroll);

    panel.appendChild(el('div', { class:'data-library-table-heading' },
      el('strong', {}, t('Pratinjau 8 kasus pertama','Preview of first 8 cases')),
      el('span', {}, t('Nilai ditampilkan sebagaimana akan dimuat.','Values shown as they will be loaded.'))
    ));
    const dataScroll = el('div', { class:'data-library-table-scroll data-library-data-scroll' });
    const dataTable = el('table', { class:'data-library-table data-library-case-table' });
    dataTable.appendChild(el('thead', {}, el('tr', {},
      ...dataset.variables.map(variable => el('th', {}, variable.name))
    )));
    const dataBody = el('tbody');
    dataset.cases.slice(0,8).forEach(row => {
      dataBody.appendChild(el('tr', {},
        ...dataset.variables.map(variable => el('td', {}, String(row[variable.name])))
      ));
    });
    dataTable.appendChild(dataBody);
    dataScroll.appendChild(dataTable);
    panel.appendChild(dataScroll);

    panel.appendChild(el('div', { class:'data-library-provenance' },
      el('strong', {}, t('Catatan sumber data','Data provenance')),
      el('p', {}, t(
        'Data sintetis dibuat secara deterministik untuk pembelajaran dan pengujian fitur. Data ini tidak mewakili populasi, tidak dikumpulkan dari responden nyata, dan tidak boleh dikutip sebagai temuan empiris.',
        'Synthetic data generated deterministically for learning and feature testing. It does not represent a population, was not collected from real respondents, and must not be cited as empirical findings.'
      ))
    ));
    panel.appendChild(el('div', { class:'data-library-detail-actions' },
      _button(t('Unduh CSV','Download CSV'), 'data-library-download-button', () => _download(example.id)),
      _button(t('Gunakan sebagai dataset baru','Use as a new dataset'), 'data-library-use-button', () => _loadExample(example.id))
    ));
  }

  function _download(id) {
    const example = DataLibraryCore.getExample(id);
    if (!example) return;
    const dataset = DataLibraryCore.createDataset(id);
    const blob = new Blob([DataLibraryCore.toCSV(dataset)], { type:'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = el('a', {
      href:url,
      download:id + '-synthetic-example.csv'
    });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function _loadExample(id) {
    const example = DataLibraryCore.getExample(id);
    if (!example) return;
    const currentDataset = AppState.get('activeDataset');
    const project = AppState.get('currentProject');
    if (currentDataset && !confirm(t(
      'Dataset contoh akan ditambahkan sebagai dataset baru. Dataset aktif Anda tidak akan dihapus. Lanjutkan?',
      'The example will be added as a new dataset. Your active dataset will not be removed. Continue?'
    ))) return;

    const dataset = DataLibraryCore.createDataset(id);
    DataLibraryCore.prepareDatasetForProject(project, currentDataset, dataset);
    Project.loadDatasetIntoApp(dataset);
    notify(t(
      'Dataset contoh ditambahkan. Data sebelumnya tetap tersimpan dalam proyek.',
      'Example dataset added. Your previous data remains in the project.'
    ), 'success');
  }

  function render(container) {
    _container = container || document.getElementById('workspace-content');
    if (!_container) return;
    _category = 'all';
    _search = '';
    _render();
  }

  return { render };
})();
