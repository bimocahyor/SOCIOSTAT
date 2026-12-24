/* SOCIOSTAT Data Quality & Diagnostics — browser-first, read-only diagnostics. */
const DataDiagnostics = (() => {
  const CHUNK_SIZE = 1200;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);
  const isSystemMissing = value => value === null || value === undefined ||
    (typeof value === 'string' && value.trim() === '');

  function text(en, id) { return I18N.getLang() === 'id' ? id : en; }
  function number(value, digits = 2) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
    return new Intl.NumberFormat(I18N.getLang() === 'id' ? 'id-ID' : 'en-US', {
      maximumFractionDigits: digits
    }).format(Number(value));
  }
  function percent(value, digits = 1) { return value == null ? '—' : number(value, digits) + '%'; }
  function display(value) {
    if (value === null) return 'null';
    if (value === undefined) return '—';
    if (typeof value === 'object') {
      try { return JSON.stringify(value); } catch (_) { return String(value); }
    }
    return String(value);
  }
  function valueKey(value) {
    try { return typeof value + ':' + JSON.stringify(value); }
    catch (_) { return typeof value + ':' + String(value); }
  }
  function numericValue(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? { value: raw, format: 'plain', fromText: false } : null;
    if (typeof raw === 'boolean') return { value: raw ? 1 : 0, format: 'plain', fromText: false };
    if (typeof DataTypeConverter !== 'undefined' && DataTypeConverter.parseSemanticNumber) {
      const parsed = DataTypeConverter.parseSemanticNumber(raw);
      return parsed ? { value: parsed.value, format: parsed.format, fromText: typeof raw === 'string' } : null;
    }
    const n = Number(raw);
    return Number.isFinite(n) ? { value: n, format: 'plain', fromText: typeof raw === 'string' } : null;
  }
  function yieldToBrowser() {
    return new Promise(resolve => {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: 60 });
      else setTimeout(resolve, 0);
    });
  }
  function makeFinding(severity, code, titleEn, titleId, detailEn, detailId, options = {}) {
    return {
      severity, code, title: text(titleEn, titleId), detail: text(detailEn, detailId),
      variable: options.variable || null, count: options.count == null ? null : options.count,
      recommendation: text(options.recommendationEn || 'Review this finding before analysis.',
        options.recommendationId || 'Tinjau temuan ini sebelum menjalankan analisis.')
    };
  }
  function addFinding(findings, severity, code, titleEn, titleId, detailEn, detailId, options) {
    findings.push(makeFinding(severity, code, titleEn, titleId, detailEn, detailId, options));
  }
  function histogram(values) {
    if (!values.length) return [];
    let min = Infinity, max = -Infinity;
    values.forEach(value => { if (value < min) min = value; if (value > max) max = value; });
    if (min === max) return [{ start: min, end: max, count: values.length, label: number(min) }];
    const bins = Math.max(5, Math.min(12, Math.ceil(Math.sqrt(values.length))));
    const width = (max - min) / bins;
    const out = Array.from({ length: bins }, (_, i) => ({
      start: min + i * width, end: i === bins - 1 ? max : min + (i + 1) * width,
      count: 0, label: number(min + (i + .5) * width)
    }));
    values.forEach(v => {
      const index = Math.min(bins - 1, Math.max(0, Math.floor((v - min) / width)));
      out[index].count++;
    });
    return out;
  }
  function numericSummary(values) {
    if (!values.length) return null;
    const sorted = Stats.sortNum(values);
    const q1 = Stats.quantile(sorted, .25);
    const median = Stats.quantile(sorted, .5);
    const q3 = Stats.quantile(sorted, .75);
    const iqr = q3 - q1;
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;
    const outlierIndexes = [];
    const mean = Stats.mean(values);
    const standardDeviation = values.length > 1 ? Stats.std(values, 1) : null;
    return {
      n: values.length, min: sorted[0], q1, median, q3, max: sorted[sorted.length - 1],
      mean, standardDeviation, skewness: values.length >= 3 ? Stats.skewness(values) : null,
      excessKurtosis: values.length >= 4 ? Stats.kurtosis(values) : null,
      iqr, lowerFence, upperFence, histogram: histogram(values)
    };
  }

  async function analyzeDataset(dataset, onProgress) {
    const progress = typeof onProgress === 'function' ? onProgress : () => {};
    if (!dataset || !Array.isArray(dataset.variables) || !Array.isArray(dataset.cases)) {
      return {
        fatal: text('The selected dataset does not have a valid variable list and case list.',
          'Dataset yang dipilih tidak memiliki daftar variabel dan daftar kasus yang valid.'),
        datasetName: dataset && dataset.name || 'Dataset',
        summary: { rows: 0, observations: 0, variables: 0, missingCells: 0, missingPercent: 0 },
        findings: [], variables: [], structure: {}
      };
    }

    const variables = dataset.variables;
    const cases = dataset.cases;
    const findings = [];
    const variableNames = variables.map(v => v && v.name != null ? String(v.name) : '');
    const validNameSet = new Set(variableNames.filter(Boolean));
    const nameCounts = new Map();
    variableNames.forEach(name => nameCounts.set(name, (nameCounts.get(name) || 0) + 1));
    const duplicateNames = [...nameCounts].filter(([, count]) => count > 1).map(([name]) => name);
    const blankNameCount = variableNames.filter(name => !name.trim()).length;
    if (duplicateNames.length) addFinding(findings, 'critical', 'duplicate-variable-name',
      'Duplicate variable names', 'Nama variabel duplikat',
      duplicateNames.length + ' variable name(s) occur more than once. This can make column references ambiguous.',
      duplicateNames.length + ' nama variabel muncul lebih dari sekali. Hal ini dapat membuat rujukan kolom menjadi ambigu.',
      { count: duplicateNames.length, recommendationEn: 'Rename duplicate variables so every column has a unique name.',
        recommendationId: 'Ubah nama variabel duplikat agar setiap kolom memiliki nama yang unik.' });
    if (blankNameCount) addFinding(findings, 'critical', 'blank-variable-name',
      'Blank variable names', 'Nama variabel kosong',
      blankNameCount + ' variable(s) have an empty name.',
      blankNameCount + ' variabel tidak memiliki nama.',
      { count: blankNameCount, recommendationEn: 'Assign a unique, meaningful name to each affected variable.',
        recommendationId: 'Berikan nama yang unik dan bermakna pada setiap variabel yang terdampak.' });

    const actualRowIndexes = [];
    const orphanKeys = new Set();
    const duplicateRows = [];
    const firstRowBySignature = new Map();
    let emptyRows = 0, malformedRows = 0, duplicateCount = 0;
    for (let start = 0; start < cases.length; start += CHUNK_SIZE) {
      const end = Math.min(cases.length, start + CHUNK_SIZE);
      for (let i = start; i < end; i++) {
        const row = cases[i];
        if (!row || typeof row !== 'object' || Array.isArray(row)) {
          malformedRows++;
          continue;
        }
        Object.keys(row).forEach(key => { if (!validNameSet.has(key)) orphanKeys.add(key); });
        let hasValue = false;
        for (const variable of variables) {
          if (variable && variable.name != null &&
              !DataQuality.isMissingValue(own(row, variable.name) ? row[variable.name] : undefined, variable)) {
            hasValue = true;
            break;
          }
        }
        if (!hasValue) { emptyRows++; continue; }
        actualRowIndexes.push(i);
        const signature = JSON.stringify(variableNames.map(name => valueKey(name && own(row, name) ? row[name] : undefined)));
        if (firstRowBySignature.has(signature)) {
          duplicateCount++;
          if (duplicateRows.length < 50) duplicateRows.push({
            firstCase: firstRowBySignature.get(signature) + 1, duplicateCase: i + 1
          });
        } else firstRowBySignature.set(signature, i);
      }
      progress(Math.round(end / Math.max(1, cases.length) * 22), text('Checking rows and dataset structure', 'Memeriksa baris dan struktur dataset'));
      if (end < cases.length) await yieldToBrowser();
    }

    if (malformedRows) addFinding(findings, 'critical', 'malformed-rows',
      'Rows with invalid structure', 'Baris dengan struktur tidak valid',
      malformedRows + ' row(s) are not valid case objects and were excluded from profiling.',
      malformedRows + ' baris bukan objek kasus yang valid dan dikeluarkan dari pemrofilan.',
      { count: malformedRows, recommendationEn: 'Inspect the source file or restore the affected rows before analysis.',
        recommendationId: 'Periksa file sumber atau pulihkan baris yang terdampak sebelum analisis.' });
    if (orphanKeys.size) addFinding(findings, 'warning', 'orphan-case-keys',
      'Unregistered columns in case data', 'Kolom kasus tanpa metadata variabel',
      orphanKeys.size + ' key(s) are present in case rows but are not registered in the variable list: ' +
        [...orphanKeys].slice(0, 8).join(', ') + (orphanKeys.size > 8 ? ', …' : '') + '.',
      orphanKeys.size + ' kunci ditemukan pada baris kasus tetapi tidak terdaftar dalam metadata variabel: ' +
        [...orphanKeys].slice(0, 8).join(', ') + (orphanKeys.size > 8 ? ', …' : '') + '.',
      { count: orphanKeys.size, recommendationEn: 'Compare variable definitions with the imported dataset schema.',
        recommendationId: 'Bandingkan definisi variabel dengan struktur dataset yang diimpor.' });
    if (duplicateCount) addFinding(findings, 'warning', 'duplicate-cases',
      'Exact duplicate records', 'Catatan duplikat identik',
      duplicateCount + ' repeated row(s) were detected by exact matching across registered variables. Only the first 50 examples are retained.',
      duplicateCount + ' baris berulang terdeteksi melalui pencocokan persis pada seluruh variabel terdaftar. Maksimal 50 contoh disimpan.',
      { count: duplicateCount, recommendationEn: 'Verify whether repeated records represent legitimate repeated observations or accidental duplicates. Do not delete them automatically.',
        recommendationId: 'Pastikan apakah catatan berulang merupakan observasi yang sah atau duplikasi tidak sengaja. Sistem tidak menghapusnya otomatis.' });
    if (!actualRowIndexes.length) addFinding(findings, 'warning', 'no-observations',
      'No usable observations', 'Tidak ada observasi yang dapat digunakan',
      'No row contains a value that is considered observed under the dataset missing-value rules.',
      'Tidak ada baris yang memiliki nilai teramati berdasarkan aturan missing value dataset.',
      { recommendationEn: 'Check whether data were imported and whether user-defined missing codes are configured correctly.',
        recommendationId: 'Periksa apakah data sudah diimpor dan apakah kode missing value telah diatur dengan benar.' });

    const profiles = [];
    let totalMissingCells = 0;
    let totalUserMissing = 0;
    for (let variableIndex = 0; variableIndex < variables.length; variableIndex++) {
      const variable = variables[variableIndex] || {};
      const name = variable.name == null ? '' : String(variable.name);
      const numericValues = [], numericValueRows = [], frequency = new Map(), distinct = new Set();
      let missing = 0, systemMissing = 0, userMissing = 0, keyMissing = 0;
      let invalidNumeric = 0, numericStoredAsText = 0, observed = 0, nonScalar = 0;
      for (let j = 0; j < actualRowIndexes.length; j++) {
        const caseIndex = actualRowIndexes[j];
        const row = cases[caseIndex];
        const hasKey = !!row && own(row, name);
        const raw = hasKey ? row[name] : undefined;
        if (!hasKey) keyMissing++;
        if (DataQuality.isMissingValue(raw, variable)) {
          missing++;
          if (isSystemMissing(raw)) systemMissing++;
          else userMissing++;
        } else {
          observed++;
          if (raw && typeof raw === 'object') nonScalar++;
          if (variable.type === 'numeric') {
            const parsed = numericValue(raw);
            if (!parsed) {
              invalidNumeric++;
              distinct.add(valueKey(raw));
            } else {
              numericValues.push(parsed.value);
              numericValueRows.push({ caseNumber: caseIndex + 1, rawValue: display(raw), value: parsed.value });
              distinct.add(valueKey(parsed.value));
              if (parsed.fromText) numericStoredAsText++;
            }
          } else {
            distinct.add(valueKey(raw));
            const key = valueKey(raw);
            const current = frequency.get(key);
            if (current) current.count++;
            else frequency.set(key, { value: raw, label: display(raw), count: 1 });
          }
        }
      }
      totalMissingCells += missing;
      totalUserMissing += userMissing;

      const stats = variable.type === 'numeric' ? numericSummary(numericValues) : null;
      let outliers = [];
      if (stats && stats.n >= 4) {
        const allOutliers = numericValueRows.filter(row => row.value < stats.lowerFence || row.value > stats.upperFence);
        outliers = allOutliers.slice(0, 12).map(row => ({
          caseNumber: row.caseNumber, value: row.rawValue, numericValue: row.value
        }));
        if (allOutliers.length) addFinding(findings, 'warning', 'iqr-outliers',
          'Potential IQR outliers', 'Potensi pencilan berdasarkan IQR',
          name + ' contains ' + allOutliers.length + ' value(s) outside the 1.5 × IQR fences. This is a screening flag, not proof of an error.',
          name + ' memiliki ' + allOutliers.length + ' nilai di luar batas 1,5 × IQR. Ini merupakan penanda penyaringan, bukan bukti bahwa nilainya salah.',
          { variable: name, count: allOutliers.length,
            recommendationEn: 'Check the original record and research context. An extreme value may be valid and should not be removed solely because it is flagged.',
            recommendationId: 'Periksa catatan sumber dan konteks penelitian. Nilai ekstrem mungkin sah dan tidak boleh dihapus hanya karena terdeteksi.' });
      }
      const topValues = [...frequency.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, 10);
      const isConstant = variable.type === 'numeric'
        ? numericValues.length > 0 && new Set(numericValues).size === 1
        : observed > 0 && distinct.size === 1;
      const missingRate = actualRowIndexes.length ? missing / actualRowIndexes.length * 100 : 0;
      const outlierCount = stats && stats.n >= 4
        ? numericValueRows.filter(row => row.value < stats.lowerFence || row.value > stats.upperFence).length
        : 0;
      const profile = {
        name, label: variable.label || name || text('(unnamed variable)', '(variabel tanpa nama)'),
        type: variable.type || 'unknown',
        measurementLevel: variable.measurementLevel || variable.measurement_level || 'unspecified',
        observations: observed, missing, systemMissing, userMissing, missingRate,
        keyMissing, distinct: distinct.size, invalidNumeric, numericStoredAsText, nonScalar,
        constant: isConstant, numeric: stats, outliers, outlierCount, topValues, histogram: stats ? stats.histogram : [],
        hasIssues: !!(missing || keyMissing || invalidNumeric || outlierCount || isConstant || nonScalar)
      };
      profiles.push(profile);

      if (missing > 0) addFinding(findings, 'warning', 'missing-values',
        'Missing values', 'Nilai hilang',
        name + ' has ' + missing + ' missing value(s) across usable observations (' + percent(missingRate) + ').',
        name + ' memiliki ' + missing + ' nilai hilang pada observasi yang dapat digunakan (' + percent(missingRate) + ').',
        { variable: name, count: missing,
          recommendationEn: 'Review the missing-value pattern and decide how to handle it based on the research design and analysis method.',
          recommendationId: 'Tinjau pola nilai hilang dan tentukan penanganannya berdasarkan rancangan penelitian serta metode analisis.' });
      if (keyMissing > 0) addFinding(findings, 'warning', 'missing-case-keys',
        'Missing column keys', 'Kunci kolom tidak tersedia',
        name + ' is absent as a key in ' + keyMissing + ' usable case row(s).',
        name + ' tidak tersedia sebagai kunci pada ' + keyMissing + ' baris kasus yang dapat digunakan.',
        { variable: name, count: keyMissing,
          recommendationEn: 'Check schema consistency. Missing keys are treated as missing values in this report.',
          recommendationId: 'Periksa konsistensi struktur. Kunci yang tidak tersedia dihitung sebagai nilai hilang dalam laporan ini.' });
      if (invalidNumeric > 0) addFinding(findings, 'critical', 'invalid-numeric',
        'Non-numeric values in a numeric variable', 'Nilai nonnumerik pada variabel numerik',
        name + ' contains ' + invalidNumeric + ' non-missing value(s) that cannot be parsed safely as numbers.',
        name + ' memiliki ' + invalidNumeric + ' nilai tidak hilang yang tidak dapat dibaca secara aman sebagai angka.',
        { variable: name, count: invalidNumeric,
          recommendationEn: 'Inspect the listed variable values and correct the measurement or variable type before using numeric procedures.',
          recommendationId: 'Periksa nilai pada variabel tersebut dan perbaiki pengukuran atau tipe variabel sebelum memakai prosedur numerik.' });
      if (numericStoredAsText > 0) addFinding(findings, 'info', 'numeric-text',
        'Numeric values stored as text', 'Angka tersimpan sebagai teks',
        name + ' contains ' + numericStoredAsText + ' numeric-like text value(s). They can be read for this profile, but the dataset itself has not been converted.',
        name + ' memiliki ' + numericStoredAsText + ' nilai berbentuk angka yang tersimpan sebagai teks. Nilai dapat dibaca untuk profil ini, tetapi dataset tidak diubah.',
        { variable: name, count: numericStoredAsText,
          recommendationEn: 'Consider a reviewed type conversion if this variable is intended to be numeric.',
          recommendationId: 'Pertimbangkan konversi tipe setelah ditinjau apabila variabel ini memang dimaksudkan sebagai numerik.' });
      if (!observed && actualRowIndexes.length) addFinding(findings, 'warning', 'empty-variable',
        'Variable has no observed values', 'Variabel tidak memiliki nilai teramati',
        name + ' has no observed values among the usable case rows.',
        name + ' tidak memiliki nilai teramati pada baris kasus yang dapat digunakan.',
        { variable: name, recommendationEn: 'Check the imported column and the variable’s user-defined missing-value codes.',
          recommendationId: 'Periksa kolom yang diimpor dan kode missing value yang ditetapkan pada variabel.' });
      if (isConstant) addFinding(findings, 'info', 'constant-variable',
        'No variation in variable', 'Variabel tidak memiliki variasi',
        name + ' has only one distinct observed value. Many inferential procedures require variation.',
        name + ' hanya memiliki satu nilai teramati yang berbeda. Banyak prosedur inferensial membutuhkan variasi.',
        { variable: name, count: observed,
          recommendationEn: 'Confirm that this is expected; a constant variable is usually not informative as a predictor.',
          recommendationId: 'Pastikan kondisi ini memang diharapkan; variabel konstan umumnya tidak informatif sebagai prediktor.' });
      if (nonScalar > 0) addFinding(findings, 'warning', 'non-scalar-values',
        'Non-scalar cell values', 'Nilai sel bukan skalar',
        name + ' contains ' + nonScalar + ' object or array value(s), which are unusual in a rectangular statistical dataset.',
        name + ' memiliki ' + nonScalar + ' nilai berupa objek atau array yang tidak umum pada dataset statistik berbentuk tabel.',
        { variable: name, count: nonScalar,
          recommendationEn: 'Review the source import and flatten or recode nested values intentionally.',
          recommendationId: 'Periksa impor sumber dan ratakan atau kodekan ulang nilai bertingkat secara sengaja.' });
      progress(22 + Math.round((variableIndex + 1) / Math.max(1, variables.length) * 68),
        text('Profiling variables', 'Membuat profil variabel'));
      if (variableIndex < variables.length - 1) await yieldToBrowser();
    }

    if (dataset.weightVariable && !validNameSet.has(dataset.weightVariable)) addFinding(findings, 'warning', 'invalid-weight-variable',
      'Weight variable is not registered', 'Variabel pembobotan tidak terdaftar',
      'The configured weight variable "' + dataset.weightVariable + '" is not present in the variable list.',
      'Variabel pembobotan "' + dataset.weightVariable + '" tidak ditemukan dalam daftar variabel.',
      { recommendationEn: 'Select a registered variable or clear the weight setting.',
        recommendationId: 'Pilih variabel yang terdaftar atau hapus pengaturan pembobotan.' });
    const splitVariables = Array.isArray(dataset.splitVariables) ? dataset.splitVariables : [];
    const invalidSplit = splitVariables.filter(name => !validNameSet.has(name));
    if (invalidSplit.length) addFinding(findings, 'warning', 'invalid-split-variable',
      'Split variables are not registered', 'Variabel pemisah tidak terdaftar',
      invalidSplit.join(', ') + ' are not present in the variable list.',
      invalidSplit.join(', ') + ' tidak ditemukan dalam daftar variabel.',
      { recommendationEn: 'Review the split-file configuration before interpreting split output.',
        recommendationId: 'Tinjau konfigurasi split file sebelum menafsirkan hasil yang dipisahkan.' });

    if (dataset.activeFilter) addFinding(findings, 'info', 'filter-not-applied',
      'Active filter is not applied to this scan', 'Filter aktif tidak diterapkan pada pemeriksaan ini',
      'The quality scan reviews all stored rows. The active analysis filter is shown separately and does not reduce these counts.',
      'Pemeriksaan kualitas meninjau seluruh baris tersimpan. Filter analisis aktif ditampilkan terpisah dan tidak mengurangi jumlah pada laporan ini.');

    const denominator = actualRowIndexes.length * variables.length;
    const missingPercent = denominator ? totalMissingCells / denominator * 100 : 0;
    const criticalCount = findings.filter(item => item.severity === 'critical').length;
    const warningCount = findings.filter(item => item.severity === 'warning').length;
    const infoCount = findings.filter(item => item.severity === 'info').length;
    progress(100, text('Quality scan completed', 'Pemeriksaan kualitas selesai'));

    return {
      datasetName: dataset.name || text('Untitled dataset', 'Dataset tanpa nama'),
      checkedAt: new Date().toISOString(),
      summary: {
        rows: cases.length, observations: actualRowIndexes.length, emptyRows, malformedRows,
        variables: variables.length, missingCells: totalMissingCells, userMissingCells: totalUserMissing,
        missingPercent, completeness: denominator ? 100 - missingPercent : null,
        duplicateRows: duplicateCount, orphanKeys: orphanKeys.size,
        criticalCount, warningCount, infoCount
      },
      structure: {
        duplicateVariableNames: duplicateNames, blankNameCount, orphanKeys: [...orphanKeys],
        duplicateRows, actualRowIndexes: actualRowIndexes.slice(0, 100), activeFilter: dataset.activeFilter || null,
        weightVariable: dataset.weightVariable || null, splitVariables
      },
      findings, variables: profiles
    };
  }

  function exportPayload(report) {
    return {
      format: 'sociostat-data-quality-report',
      schemaVersion: 1,
      dataset: report.datasetName,
      generatedAt: report.checkedAt,
      summary: report.summary,
      structure: {
        duplicateVariableNames: report.structure.duplicateVariableNames,
        blankNameCount: report.structure.blankNameCount,
        orphanKeys: report.structure.orphanKeys,
        duplicateRows: report.structure.duplicateRows,
        activeFilter: report.structure.activeFilter,
        weightVariable: report.structure.weightVariable,
        splitVariables: report.structure.splitVariables
      },
      findings: report.findings,
      variables: report.variables.map(v => ({
        name: v.name, label: v.label, type: v.type, measurementLevel: v.measurementLevel,
        observations: v.observations, missing: v.missing, systemMissing: v.systemMissing,
        userMissing: v.userMissing, missingRate: v.missingRate, keyMissing: v.keyMissing,
        distinct: v.distinct, invalidNumeric: v.invalidNumeric, numericStoredAsText: v.numericStoredAsText,
        constant: v.constant, min: v.numeric && v.numeric.min, q1: v.numeric && v.numeric.q1,
        median: v.numeric && v.numeric.median, q3: v.numeric && v.numeric.q3,
        max: v.numeric && v.numeric.max, mean: v.numeric && v.numeric.mean,
        standardDeviation: v.numeric && v.numeric.standardDeviation,
        outlierCount: v.outlierCount
      }))
    };
  }

  function csvCell(value) {
    const raw = value == null ? '' : String(value);
    return '"' + raw.replace(/"/g, '""') + '"';
  }
  function exportProfilesCsv(report) {
    const headers = ['variable','label','type','measurement_level','observations','missing','missing_percent','distinct',
      'invalid_numeric','numeric_text','minimum','q1','median','q3','maximum','mean','sample_standard_deviation','iqr_outliers'];
    const rows = [headers];
    report.variables.forEach(v => rows.push([
      v.name, v.label, v.type, v.measurementLevel, v.observations, v.missing, v.missingRate, v.distinct,
      v.invalidNumeric, v.numericStoredAsText,
      v.numeric && v.numeric.min, v.numeric && v.numeric.q1, v.numeric && v.numeric.median,
      v.numeric && v.numeric.q3, v.numeric && v.numeric.max, v.numeric && v.numeric.mean,
      v.numeric && v.numeric.standardDeviation, v.outliers.length
    ]));
    return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
  }
  function downloadFile(name, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }
  function createSvg(name, attrs, label) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, String(value)));
    if (label != null) node.textContent = String(label);
    return node;
  }

  function renderNumericChart(profile) {
    if (!profile.numeric || !profile.histogram.length) return el('div', { class: 'dq-empty-note' },
      text('No numeric distribution is available for this variable.', 'Distribusi numerik tidak tersedia untuk variabel ini.'));
    const bins = profile.histogram;
    const W = 560, H = 190, L = 28, R = 12, T = 14, B = 32;
    const maxCount = Math.max(1, ...bins.map(bin => bin.count));
    const innerW = W - L - R, innerH = H - T - B;
    const gap = 4, barW = Math.max(2, (innerW - gap * (bins.length - 1)) / bins.length);
    const svg = createSvg('svg', {
      viewBox: '0 0 560 190', role: 'img',
      'aria-label': text('Numeric variable histogram', 'Histogram variabel numerik')
    });
    for (let i = 0; i <= 3; i++) {
      const y = T + innerH - (i / 3) * innerH;
      svg.appendChild(createSvg('line', { x1: L, y1: y, x2: W - R, y2: y, stroke: '#e8edf5', 'stroke-width': 1 }));
    }
    bins.forEach((bin, index) => {
      const height = bin.count / maxCount * innerH;
      const x = L + index * (barW + gap);
      svg.appendChild(createSvg('rect', {
        x, y: T + innerH - height, width: barW, height: Math.max(0, height),
        rx: 2, fill: '#6479df'
      }));
    });
    svg.appendChild(createSvg('line', { x1: L, y1: T + innerH, x2: W - R, y2: T + innerH, stroke: '#aeb9ca', 'stroke-width': 1.2 }));
    svg.appendChild(createSvg('text', { x: L, y: H - 8, fill: '#7c899d', 'font-size': 10 }, number(bins[0].start)));
    svg.appendChild(createSvg('text', { x: W - R, y: H - 8, fill: '#7c899d', 'font-size': 10, 'text-anchor': 'end' }, number(bins[bins.length - 1].end)));
    return el('div', { class: 'dq-chart-wrap' }, svg,
      el('div', { class: 'dq-chart-legend' },
        el('span', {}, text('Frequency', 'Frekuensi')),
        el('span', {}, profile.numeric.n + ' ' + text('observations', 'observasi'))
      ));
  }
  function renderVariableDetail(profile) {
    const root = el('section', { class: 'dq-detail-card' });
    root.appendChild(el('div', { class: 'dq-detail-heading' },
      el('div', {}, el('span', { class: 'dq-kicker' }, text('VARIABLE PROFILE', 'PROFIL VARIABEL')),
        el('h3', {}, profile.label),
        el('p', {}, profile.name + ' · ' + profile.type + ' · ' + profile.measurementLevel)),
      el('span', { class: 'dq-detail-count' }, profile.observations + ' ' + text('observed', 'teramati'))
    ));
    const metrics = [
      [text('Missing', 'Hilang'), profile.missing + ' · ' + percent(profile.missingRate)],
      [text('Distinct', 'Nilai unik'), profile.distinct],
      [text('Invalid numeric', 'Angka tidak valid'), profile.invalidNumeric],
      [text('IQR outliers', 'Pencilan IQR'), profile.outlierCount]
    ];
    root.appendChild(el('div', { class: 'dq-detail-metrics' }, ...metrics.map(([label, value]) =>
      el('div', { class: 'dq-detail-metric' }, el('span', {}, label), el('strong', {}, String(value)))
    )));
    if (profile.numeric) {
      const s = profile.numeric;
      const stats = [
        [text('Minimum', 'Minimum'), number(s.min)], ['Q1', number(s.q1)],
        [text('Median', 'Median'), number(s.median)], ['Q3', number(s.q3)],
        [text('Maximum', 'Maksimum'), number(s.max)], [text('Mean', 'Mean'), number(s.mean)],
        [text('Sample SD', 'SD sampel'), number(s.standardDeviation)], ['IQR', number(s.iqr)]
      ];
      root.appendChild(el('div', { class: 'dq-stat-grid' }, ...stats.map(([label, value]) =>
        el('div', { class: 'dq-stat-item' }, el('span', {}, label), el('strong', {}, value))
      )));
      root.appendChild(el('h4', { class: 'dq-subheading' }, text('Distribution shape', 'Bentuk distribusi')));
      root.appendChild(renderNumericChart(profile));
      if (s.skewness != null || s.excessKurtosis != null) {
        root.appendChild(el('p', { class: 'dq-subnote' },
          text('Skewness: ', 'Skewness: ') + number(s.skewness) + ' · ' +
          text('Excess kurtosis: ', 'Kurtosis berlebih: ') + number(s.excessKurtosis)));
      }
      root.appendChild(el('p', { class: 'dq-caveat' },
        text('The histogram and shape statistics are descriptive. They do not establish normality or determine whether a specific analysis assumption is satisfied.',
          'Histogram dan statistik bentuk bersifat deskriptif. Keduanya tidak membuktikan normalitas atau menentukan terpenuhinya asumsi analisis tertentu.')));
      if (profile.outlierCount) {
        root.appendChild(el('h4', { class: 'dq-subheading' }, text('Potential outlier examples', 'Contoh potensi pencilan')));
        if (profile.outlierCount > profile.outliers.length) root.appendChild(el('p', { class: 'dq-subnote' },
          text('Showing the first 12 of ', 'Menampilkan 12 contoh pertama dari ') + profile.outlierCount + text(' flagged values.', ' nilai yang ditandai.')));
        const list = el('div', { class: 'dq-outlier-list' });
        profile.outliers.forEach(row => list.appendChild(el('div', { class: 'dq-outlier-item' },
          el('span', {}, text('Case ', 'Kasus ') + row.caseNumber),
          el('strong', {}, row.value))));
        root.appendChild(list);
      }
    } else if (profile.topValues.length) {
      root.appendChild(el('h4', { class: 'dq-subheading' }, text('Most frequent values', 'Nilai paling sering muncul')));
      const list = el('div', { class: 'dq-category-list' });
      const max = Math.max(1, ...profile.topValues.map(item => item.count));
      profile.topValues.forEach(item => list.appendChild(el('div', { class: 'dq-category-item' },
        el('div', { class: 'dq-category-label' }, el('span', {}, item.label), el('strong', {}, item.count)),
        el('div', { class: 'dq-category-track' }, el('span', { style: { width: (item.count / max * 100) + '%' } }))
      )));
      root.appendChild(list);
    }
    if (profile.userMissing) root.appendChild(el('p', { class: 'dq-subnote' },
      profile.userMissing + ' ' + text('user-defined missing code(s) were detected.', 'nilai dengan kode missing yang ditentukan pengguna terdeteksi.')));
    if (profile.numericStoredAsText) root.appendChild(el('p', { class: 'dq-caveat' },
      text('Some numeric-looking values are stored as text. They were parsed only for this profile; the dataset was not modified.',
        'Sebagian nilai yang tampak numerik tersimpan sebagai teks. Nilai hanya dibaca untuk profil ini; dataset tidak diubah.')));
    return root;
  }

  function render(container) {
    if (!container) return;
    container.innerHTML = '';
    const dataset = AppState.get('activeDataset');
    const root = el('section', { class: 'dq-page' });
    const header = el('header', { class: 'dq-header' },
      el('div', {}, el('div', { class: 'dq-kicker' }, 'SOCIOSTAT · DATA QUALITY'),
        el('h1', {}, text('Data Quality & Diagnostics', 'Kualitas Data & Diagnostik')),
        el('p', {}, text('Inspect dataset structure, missing values, variable profiles, duplicates, and potential outliers before analysis.',
          'Periksa struktur dataset, nilai hilang, profil variabel, duplikasi, dan potensi pencilan sebelum analisis.'))),
      el('div', { class: 'dq-actions' },
        el('button', { type: 'button', class: 'dq-button dq-button-primary', onclick: () => runScan() },
          text('Run scan', 'Periksa ulang')),
        el('button', { type: 'button', class: 'dq-button', disabled: 'disabled', id: 'dq-export-json',
          onclick: () => report && downloadFile('sociostat-quality-report.json', JSON.stringify(exportPayload(report), null, 2), 'application/json') },
          text('Export report', 'Ekspor laporan')),
        el('button', { type: 'button', class: 'dq-button', disabled: 'disabled', id: 'dq-export-csv',
          onclick: () => report && downloadFile('sociostat-variable-profile.csv', exportProfilesCsv(report), 'text/csv;charset=utf-8') },
          text('Export CSV', 'Ekspor CSV'))
      )
    );
    const progress = el('div', { class: 'dq-progress' },
      el('div', { class: 'dq-progress-track' }, el('span', { class: 'dq-progress-fill' })),
      el('span', { class: 'dq-progress-label' }, text('Preparing scan…', 'Menyiapkan pemeriksaan…')));
    const summary = el('div', { class: 'dq-summary-grid' });
    const notice = el('div', { class: 'dq-scan-note' },
      text('This scan is read-only. It does not edit, remove, or recode dataset values.', 'Pemeriksaan ini hanya membaca data. Nilai dataset tidak diedit, dihapus, atau dikodekan ulang.'));
    const findingsSection = el('section', { class: 'dq-section' });
    const variablesSection = el('section', { class: 'dq-section' });
    root.append(header, progress, summary, notice, findingsSection, variablesSection);
    container.appendChild(root);

    if (!dataset) {
      progress.remove();
      summary.appendChild(el('div', { class: 'dq-empty-state' },
        el('strong', {}, text('No active dataset', 'Belum ada dataset aktif')),
        el('p', {}, text('Open or import a dataset to inspect its quality.', 'Buka atau impor dataset untuk memeriksa kualitasnya.')),
        el('button', { type: 'button', class: 'dq-button dq-button-primary', onclick: () => App.navigate('data') },
          text('Open Data', 'Buka Data'))));
      return;
    }

    let report = null, scanSequence = 0, selectedName = null, searchTerm = '', showIssuesOnly = false;
    const exportJsonButton = header.querySelector('#dq-export-json');
    const exportCsvButton = header.querySelector('#dq-export-csv');
    const fill = progress.querySelector('.dq-progress-fill');
    const progressLabel = progress.querySelector('.dq-progress-label');

    function renderSummary() {
      summary.innerHTML = '';
      const s = report.summary;
      const cards = [
        [text('Usable observations', 'Observasi terpakai'), s.observations, text('of ', 'dari ') + s.rows + ' ' + text('stored rows', 'baris tersimpan')],
        [text('Variables', 'Variabel'), s.variables, text('registered columns', 'kolom terdaftar')],
        [text('Completeness', 'Kelengkapan'), percent(s.completeness), s.missingCells + ' ' + text('missing cells', 'sel hilang')],
        [text('Critical findings', 'Temuan kritis'), s.criticalCount, text('require review', 'perlu ditinjau')]
      ];
      cards.forEach((item, index) => summary.appendChild(el('div', { class: 'dq-summary-card' + (index === 3 && s.criticalCount ? ' has-critical' : '') },
        el('span', {}, item[0]), el('strong', {}, String(item[1])), el('small', {}, item[2]))));
      if (s.emptyRows || s.userMissingCells) summary.appendChild(el('div', { class: 'dq-summary-footnote' },
        s.emptyRows + ' ' + text('blank or all-missing rows excluded from observations', 'baris kosong atau seluruh nilainya missing yang dikecualikan dari observasi') +
        ' · ' + s.userMissingCells + ' ' + text('user-defined missing cells', 'sel dengan kode missing yang ditentukan pengguna')));
    }
    function renderFindings() {
      findingsSection.innerHTML = '';
      const heading = el('div', { class: 'dq-section-heading' },
        el('div', {}, el('h2', {}, text('Findings', 'Temuan')),
          el('p', {}, text('Items that may need review. A flag is not an automatic instruction to change data.',
            'Hal yang mungkin perlu ditinjau. Penanda bukan perintah otomatis untuk mengubah data.'))),
        el('div', { class: 'dq-severity-counts' },
          el('span', { class: 'dq-severity-critical' }, report.summary.criticalCount + ' ' + text('critical', 'kritis')),
          el('span', { class: 'dq-severity-warning' }, report.summary.warningCount + ' ' + text('warnings', 'peringatan')),
          el('span', { class: 'dq-severity-info' }, report.summary.infoCount + ' ' + text('info', 'info'))
        ));
      findingsSection.appendChild(heading);
      if (!report.findings.length) {
        findingsSection.appendChild(el('div', { class: 'dq-clear-state' },
          el('strong', {}, text('No issues detected by these checks', 'Tidak ada masalah yang terdeteksi oleh pemeriksaan ini')),
          el('p', {}, text('This does not guarantee that the dataset is suitable for every statistical procedure.',
            'Hal ini tidak menjamin dataset sesuai untuk semua prosedur statistik.'))));
        return;
      }
      const list = el('div', { class: 'dq-findings-list' });
      report.findings.forEach(item => {
        const card = el('article', { class: 'dq-finding dq-finding-' + item.severity });
        const content = el('div', { class: 'dq-finding-content' },
          el('div', { class: 'dq-finding-title-row' }, el('strong', {}, item.title),
            el('span', { class: 'dq-finding-badge' }, item.severity)),
          el('p', {}, item.detail),
          el('small', {}, item.recommendation));
        card.appendChild(content);
        if (item.variable) card.appendChild(el('button', { type: 'button', class: 'dq-finding-link',
          onclick: () => selectVariable(item.variable) }, text('View variable', 'Lihat variabel')));
        list.appendChild(card);
      });
      findingsSection.appendChild(list);
    }
    function selectVariable(name) {
      selectedName = name;
      renderVariables();
      const detail = variablesSection.querySelector('.dq-variable-detail');
      if (detail) detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    function renderVariables() {
      variablesSection.innerHTML = '';
      const heading = el('div', { class: 'dq-section-heading dq-variable-section-heading' },
        el('div', {}, el('h2', {}, text('Variable profiles', 'Profil variabel')),
          el('p', {}, text('Select a variable to inspect its distribution and diagnostics.', 'Pilih variabel untuk melihat distribusi dan diagnostiknya.'))),
        el('div', { class: 'dq-variable-controls' },
          el('input', { type: 'search', class: 'dq-search', placeholder: text('Search variables…', 'Cari variabel…'),
            value: searchTerm, 'aria-label': text('Search variables', 'Cari variabel') }),
          el('button', { type: 'button', class: 'dq-filter-button' + (showIssuesOnly ? ' active' : ''),
            onclick: () => { showIssuesOnly = !showIssuesOnly; renderVariables(); } },
            showIssuesOnly ? text('All variables', 'Semua variabel') : text('Issues only', 'Hanya bermasalah'))
        ));
      const search = heading.querySelector('.dq-search');
      search.addEventListener('input', () => { searchTerm = search.value.trim().toLowerCase(); renderVariableTable(); });
      const tableWrap = el('div', { class: 'dq-variable-table-wrap' });
      const tableArea = el('div', { class: 'dq-variable-table-area' });
      const detailArea = el('div', { class: 'dq-variable-detail' });
      variablesSection.append(heading, tableWrap, detailArea);

      function renderVariableTable() {
        tableArea.innerHTML = '';
        const filtered = report.variables.filter(v => {
          const matches = (v.name + ' ' + v.label + ' ' + v.type).toLowerCase().includes(searchTerm);
          return matches && (!showIssuesOnly || v.hasIssues);
        });
        if (!filtered.length) {
          tableArea.appendChild(el('div', { class: 'dq-empty-state' },
            el('strong', {}, text('No matching variables', 'Tidak ada variabel yang cocok'))));
        } else {
          const table = el('table', { class: 'dq-variable-table' });
          table.appendChild(el('thead', {}, el('tr', {},
            ...['Variable','Type / level','Observed','Missing','Unique','IQR outliers'].map(label =>
              el('th', {}, text(label, ({'Variable':'Variabel','Type / level':'Tipe / level','Observed':'Teramati','Missing':'Hilang','Unique':'Unik','IQR outliers':'Pencilan IQR'})[label] || label))
            )
          )));
          const body = el('tbody');
          filtered.forEach(profile => {
            const active = profile.name === selectedName;
            const row = el('tr', { class: (active ? 'selected ' : '') + (profile.hasIssues ? 'has-issues' : '') });
            const nameCell = el('td', {});
            const select = el('button', { type: 'button', class: 'dq-variable-select' }, profile.label);
            select.addEventListener('click', () => { selectedName = profile.name; renderVariables(); });
            nameCell.appendChild(select);
            row.append(nameCell,
              el('td', {}, profile.type + ' · ' + profile.measurementLevel),
              el('td', {}, profile.observations),
              el('td', {}, profile.missing + ' (' + percent(profile.missingRate) + ')'),
              el('td', {}, profile.distinct),
              el('td', {}, profile.outlierCount));
            body.appendChild(row);
          });
          table.appendChild(body);
          tableArea.appendChild(table);
        }
        tableWrap.innerHTML = '';
        tableWrap.appendChild(tableArea);
      }

      tableWrap.appendChild(tableArea);
      renderVariableTable();
      const selected = report.variables.find(v => v.name === selectedName) || filteredFirst();
      if (selected) {
        selectedName = selected.name;
        detailArea.appendChild(renderVariableDetail(selected));
      } else detailArea.appendChild(el('div', { class: 'dq-empty-state' },
        el('strong', {}, text('Select a variable to see its profile.', 'Pilih variabel untuk melihat profilnya.'))));

      function filteredFirst() {
        return report.variables.find(v => (v.name + ' ' + v.label + ' ' + v.type).toLowerCase().includes(searchTerm) &&
          (!showIssuesOnly || v.hasIssues));
      }
    }

    async function runScan() {
      const mySequence = ++scanSequence;
      progress.classList.remove('is-complete');
      progress.style.display = '';
      summary.innerHTML = '';
      findingsSection.innerHTML = '';
      variablesSection.innerHTML = '';
      exportJsonButton.disabled = true;
      exportCsvButton.disabled = true;
      fill.style.width = '0%';
      progressLabel.textContent = text('Scanning dataset…', 'Memeriksa dataset…');
      const currentDataset = AppState.get('activeDataset');
      try {
        const nextReport = await analyzeDataset(currentDataset, (value, label) => {
          if (mySequence !== scanSequence) return;
          fill.style.width = value + '%';
          progressLabel.textContent = label;
        });
        if (mySequence !== scanSequence) return;
        report = nextReport;
        renderSummary();
        renderFindings();
        renderVariables();
        exportJsonButton.disabled = !!report.fatal;
        exportCsvButton.disabled = !!report.fatal;
        fill.style.width = '100%';
        progressLabel.textContent = text('Scan completed · ', 'Pemeriksaan selesai · ') +
          new Date(report.checkedAt || Date.now()).toLocaleString(I18N.getLang() === 'id' ? 'id-ID' : 'en-US');
        progress.classList.add('is-complete');
        if (report.fatal) summary.appendChild(el('div', { class: 'dq-empty-state' }, report.fatal));
      } catch (error) {
        if (mySequence !== scanSequence) return;
        progressLabel.textContent = text('Scan failed', 'Pemeriksaan gagal');
        summary.appendChild(el('div', { class: 'dq-empty-state' }, error.message || String(error)));
      }
    }
    runScan();
  }

  return { analyzeDataset, exportPayload, exportProfilesCsv, render };
})();
