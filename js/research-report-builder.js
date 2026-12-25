/* SOCIOSTAT — Research Report Builder
   Browser-first report drafting, selected output embedding, and portable export. */

const ReportBuilderCore = (() => {
  const VERSION = 1;
  const STORAGE_KEY = 'sociostat_report_drafts_v1';
  const TEXT_FIELDS = [
    'title', 'author', 'institution', 'department', 'course', 'reportDate',
    'abstract', 'background', 'researchQuestion', 'objectives', 'methodology',
    'discussion', 'conclusion', 'limitations', 'references'
  ];
  const MAX_TEXT = 20000;

  function createDraft(options = {}) {
    const lang = options.lang === 'en' ? 'en' : 'id';
    const now = new Date().toISOString();
    const draft = {
      id: options.id || '',
      schemaVersion: VERSION,
      title: lang === 'id' ? 'Draf Laporan Penelitian' : 'Research Report Draft',
      author: '',
      institution: '',
      department: '',
      course: '',
      reportDate: now.slice(0, 10),
      abstract: '',
      background: '',
      researchQuestion: '',
      objectives: '',
      methodology: '',
      discussion: '',
      conclusion: '',
      limitations: '',
      references: '',
      selectedOutputIds: [],
      createdAt: now,
      updatedAt: now
    };
    return normalizeDraft({ ...draft, ...options });
  }

  function normalizeDraft(raw = {}) {
    const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const draft = {
      id: typeof source.id === 'string' ? source.id.slice(0, 120) : '',
      schemaVersion: VERSION,
      selectedOutputIds: Array.isArray(source.selectedOutputIds)
        ? [...new Set(source.selectedOutputIds.filter(id => typeof id === 'string' && id.trim()).map(id => id.slice(0, 120)))].slice(0, 500)
        : [],
      createdAt: typeof source.createdAt === 'string' ? source.createdAt : new Date().toISOString(),
      updatedAt: typeof source.updatedAt === 'string' ? source.updatedAt : new Date().toISOString()
    };
    TEXT_FIELDS.forEach(key => {
      const limit = key === 'title' ? 300 : key === 'reportDate' ? 20 : MAX_TEXT;
      draft[key] = typeof source[key] === 'string' ? source[key].slice(0, limit) : '';
    });
    if (!draft.title.trim()) draft.title = 'Untitled Research Report';
    return draft;
  }

  function normalizeDrafts(raw, lang = 'id') {
    const source = Array.isArray(raw) ? raw : [];
    const seen = new Set();
    const drafts = source.map(normalizeDraft).filter(draft => {
      if (!draft.id || seen.has(draft.id)) return false;
      seen.add(draft.id);
      return true;
    });
    if (drafts.length) return drafts;
    return [createDraft({ id: '', lang })];
  }

  function getCompletedAnalyses(outputs) {
    if (!Array.isArray(outputs)) return [];
    return outputs.filter(entry =>
      entry &&
      typeof entry.id === 'string' &&
      entry.result &&
      entry.result.status === 'complete' &&
      entry.result.result != null
    );
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  function textToParagraphs(value) {
    const text = String(value || '').trim();
    if (!text) return '';
    return text.split(/\r?\n\s*\r?\n/).map(paragraph => {
      const lines = paragraph.split(/\r?\n/).map(line => escapeHtml(line)).join('<br>');
      return '<p>' + lines + '</p>';
    }).join('');
  }

  function makeSection(title, value) {
    const body = textToParagraphs(value);
    return body ? '<section class="report-section"><h2>' + escapeHtml(title) + '</h2>' + body + '</section>' : '';
  }

  function buildReportMarkup(draftInput, analysesHtml = '', context = null, lang = 'id') {
    const draft = normalizeDraft(draftInput);
    const isId = lang !== 'en';
    const labels = isId ? {
      report: 'LAPORAN PENELITIAN',
      author: 'Penulis',
      institution: 'Institusi',
      department: 'Program / Departemen',
      course: 'Mata kuliah / Kegiatan',
      date: 'Tanggal',
      abstract: 'Abstrak',
      background: 'Pendahuluan',
      researchQuestion: 'Pertanyaan Penelitian',
      objectives: 'Tujuan Penelitian',
      methodology: 'Metode Penelitian',
      results: 'Hasil Analisis',
      discussion: 'Pembahasan',
      conclusion: 'Kesimpulan',
      limitations: 'Keterbatasan Penelitian',
      references: 'Daftar Pustaka',
      context: 'Konteks Dataset',
      project: 'Proyek',
      dataset: 'Dataset',
      cases: 'Kasus yang tersedia',
      variables: 'Variabel',
      source: 'Sumber data',
      filter: 'Filter aktif',
      noResults: 'Belum ada hasil analisis yang dipilih untuk laporan ini.',
      prepared: 'Disusun menggunakan SOCIOSTAT'
    } : {
      report: 'RESEARCH REPORT',
      author: 'Author',
      institution: 'Institution',
      department: 'Program / Department',
      course: 'Course / Activity',
      date: 'Date',
      abstract: 'Abstract',
      background: 'Introduction',
      researchQuestion: 'Research Questions',
      objectives: 'Research Objectives',
      methodology: 'Research Methods',
      results: 'Analysis Results',
      discussion: 'Discussion',
      conclusion: 'Conclusion',
      limitations: 'Research Limitations',
      references: 'References',
      context: 'Dataset Context',
      project: 'Project',
      dataset: 'Dataset',
      cases: 'Available cases',
      variables: 'Variables',
      source: 'Data source',
      filter: 'Active filter',
      noResults: 'No analysis outputs have been selected for this report.',
      prepared: 'Prepared using SOCIOSTAT'
    };

    const meta = [
      [labels.author, draft.author],
      [labels.institution, draft.institution],
      [labels.department, draft.department],
      [labels.course, draft.course],
      [labels.date, draft.reportDate]
    ].filter(item => item[1] && item[1].trim()).map(item =>
      '<div class="report-meta-item"><span>' + escapeHtml(item[0]) + '</span><strong>' + escapeHtml(item[1]) + '</strong></div>'
    ).join('');

    let contextHtml = '';
    if (context && typeof context === 'object' && (context.projectName || context.datasetName)) {
      const rows = [
        [labels.project, context.projectName],
        [labels.dataset, context.datasetName],
        [labels.cases, context.caseCount == null ? '' : String(context.caseCount)],
        [labels.variables, context.variableCount == null ? '' : String(context.variableCount)],
        [labels.source, context.sourceFile],
        [labels.filter, context.filter]
      ].filter(item => item[1] !== '' && item[1] != null).map(item =>
        '<div class="report-context-item"><dt>' + escapeHtml(item[0]) + '</dt><dd>' + escapeHtml(item[1]) + '</dd></div>'
      ).join('');
      if (rows) {
        contextHtml = '<section class="report-section report-context"><h2>' + labels.context +
          '</h2><dl>' + rows + '</dl></section>';
      }
    }

    const sectionTitles = {
      abstract: labels.abstract,
      background: labels.background,
      researchQuestion: labels.researchQuestion,
      objectives: labels.objectives,
      methodology: labels.methodology,
      discussion: labels.discussion,
      conclusion: labels.conclusion,
      limitations: labels.limitations,
      references: labels.references
    };

    const narrative = [
      'abstract', 'background', 'researchQuestion', 'objectives',
      'methodology', 'discussion', 'conclusion', 'limitations', 'references'
    ].map(key => makeSection(sectionTitles[key], draft[key])).join('');

    const safeAnalyses = String(analysesHtml || '');
    const resultsBody = safeAnalyses || '<p class="report-muted">' + escapeHtml(labels.noResults) + '</p>';

    return '<article class="report-document-preview">' +
      '<header class="report-cover">' +
        '<div class="report-kicker">' + labels.report + '</div>' +
        '<h1>' + escapeHtml(draft.title) + '</h1>' +
        (meta ? '<div class="report-meta">' + meta + '</div>' : '') +
      '</header>' +
      narrative +
      contextHtml +
      '<section class="report-section report-results"><h2>' + labels.results + '</h2>' + resultsBody + '</section>' +
      '<footer class="report-footer">' + labels.prepared + '</footer>' +
    '</article>';
  }

  function buildHtmlDocument(draft, analysesHtml = '', context = null, lang = 'id') {
    const normalized = normalizeDraft(draft);
    const title = escapeHtml(normalized.title);
    const body = buildReportMarkup(normalized, analysesHtml, context, lang);
    const language = lang === 'en' ? 'en' : 'id';
    return '<!DOCTYPE html><html lang="' + language + '"><head><meta charset="UTF-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + title + '</title><style>' +
      '*,*::before,*::after{box-sizing:border-box}body{margin:0;padding:32px 18px;background:#eef1f6;color:#25334a;font-family:Arial,Helvetica,sans-serif;font-size:11pt;line-height:1.65}' +
      '.report-document-preview{width:min(820px,100%);min-height:900px;margin:0 auto;padding:58px 64px;background:#fff;box-shadow:0 4px 24px rgba(20,34,61,.09)}' +
      '.report-cover{padding:0 0 27px;margin-bottom:28px;border-bottom:2px solid #243858}.report-kicker{color:#586f9b;font-size:9pt;font-weight:700;letter-spacing:2px}.report-cover h1{margin:14px 0 20px;color:#172943;font-size:25pt;line-height:1.2}' +
      '.report-meta{display:flex;flex-wrap:wrap;gap:8px 22px}.report-meta-item{display:flex;flex-direction:column;min-width:130px}.report-meta-item span,.report-context-item dt{color:#78869a;font-size:8.5pt}.report-meta-item strong{color:#34445f;font-size:9.5pt;font-weight:600}' +
      '.report-section{margin:22px 0;break-inside:auto}.report-section h2{margin:0 0 9px;padding-bottom:5px;border-bottom:1px solid #dfe5ee;color:#243858;font-size:14pt}.report-section p{margin:0 0 10px;text-align:justify;white-space:normal}' +
      '.report-context dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 18px;margin:10px 0}.report-context-item dd{margin:2px 0 0;color:#34445f;font-size:9.5pt}.report-muted{color:#8894a5;font-style:italic}' +
      '.report-analysis-block{margin:17px 0 22px;padding:14px;border:1px solid #e1e7ef;border-radius:7px;break-inside:avoid}.report-analysis-block h3{margin:0 0 10px;color:#2d4264;font-size:12pt}.report-analysis-block h2{font-size:11pt;border:0;margin:8px 0}.report-analysis-block h3,.report-analysis-block h4{break-after:avoid}' +
      'table{width:100%;border-collapse:collapse;margin:10px 0 15px;font-size:9pt}th,td{padding:6px 8px;border:1px solid #d9e0e9;text-align:left;vertical-align:top}th{background:#f1f4f8;color:#33445e}td{color:#34445f}' +
      '.output-warning,.report-analysis-block .output-warning{padding:10px;margin:8px 0;border:1px solid #eadfbd;background:#fffaf0;color:#725b2f;border-radius:5px;font-size:9pt}.report-analysis-block .muted{color:#78869a}' +
      '.report-footer{margin-top:45px;padding-top:12px;border-top:1px solid #e1e6ee;color:#8b96a6;font-size:8pt;text-align:center}' +
      '@page{size:A4;margin:18mm} @media print{body{padding:0;background:#fff}.report-document-preview{width:auto;min-height:0;margin:0;padding:0;box-shadow:none}.report-section h2{break-after:avoid}.report-analysis-block{break-inside:avoid}.report-footer{margin-top:28px}}' +
      '</style></head><body>' + body + '</body></html>';
  }

  return {
    VERSION,
    STORAGE_KEY,
    TEXT_FIELDS: TEXT_FIELDS.slice(),
    createDraft,
    normalizeDraft,
    normalizeDrafts,
    getCompletedAnalyses,
    escapeHtml,
    textToParagraphs,
    buildReportMarkup,
    buildHtmlDocument
  };
})();

const ReportBuilderUI = (() => {
  let _container = null;
  let _drafts = [];
  let _draftId = null;
  let _sourceKey = null;
  let _storageWarningShown = false;
  let _preview = null;
  let _analysisList = null;

  const FIELD_GROUPS = [
    {
      titleId: 'Identitas laporan',
      titleEn: 'Report details',
      fields: [
        ['title', 'Judul laporan', 'Report title', 'text'],
        ['author', 'Penulis', 'Author', 'text'],
        ['institution', 'Institusi', 'Institution', 'text'],
        ['department', 'Program / Departemen', 'Program / Department', 'text'],
        ['course', 'Mata kuliah / Kegiatan', 'Course / Activity', 'text'],
        ['reportDate', 'Tanggal laporan', 'Report date', 'date']
      ]
    },
    {
      titleId: 'Bagian laporan',
      titleEn: 'Report sections',
      fields: [
        ['abstract', 'Abstrak', 'Abstract', 'textarea'],
        ['background', 'Pendahuluan / Latar Belakang', 'Introduction / Background', 'textarea'],
        ['researchQuestion', 'Pertanyaan Penelitian', 'Research Questions', 'textarea'],
        ['objectives', 'Tujuan Penelitian', 'Research Objectives', 'textarea'],
        ['methodology', 'Metode Penelitian', 'Research Methods', 'textarea'],
        ['discussion', 'Pembahasan', 'Discussion', 'textarea'],
        ['conclusion', 'Kesimpulan', 'Conclusion', 'textarea'],
        ['limitations', 'Keterbatasan Penelitian', 'Research Limitations', 'textarea'],
        ['references', 'Daftar Pustaka', 'References', 'textarea']
      ]
    }
  ];

  function _isId() { return I18N.getLang() !== 'en'; }
  function _language() { return _isId() ? 'id' : 'en'; }
  function _project() { return AppState.get('currentProject'); }
  function _activeDraft() { return _drafts.find(draft => draft.id === _draftId) || _drafts[0] || null; }

  function _newDraft() {
    const lang = _language();
    const draft = ReportBuilderCore.createDraft({
      id: uuid(),
      lang,
      title: lang === 'id' ? 'Draf Laporan Penelitian' : 'Research Report Draft'
    });
    _drafts.push(draft);
    _draftId = draft.id;
    _persistDrafts(true);
  }

  function _loadDrafts() {
    const project = _project();
    const sourceKey = project ? 'project:' + project.id : 'local';
    if (_sourceKey !== sourceKey) {
      _sourceKey = sourceKey;
      _draftId = null;
    }

    if (project) {
      const raw = Array.isArray(project.reportDrafts) ? project.reportDrafts : [];
      _drafts = raw.map(ReportBuilderCore.normalizeDraft).filter(draft => draft.id);
    } else {
      try {
        const raw = localStorage.getItem(ReportBuilderCore.STORAGE_KEY);
        _drafts = ReportBuilderCore.normalizeDrafts(raw ? JSON.parse(raw) : [], _language())
          .filter(draft => draft.id);
      } catch (error) {
        console.warn('[SOCIOSTAT] Could not load local report drafts:', error);
        _drafts = [];
      }
    }
    if (!_drafts.length) _newDraft();
    if (!_draftId || !_drafts.some(draft => draft.id === _draftId)) _draftId = _drafts[_drafts.length - 1].id;
    _persistDrafts(false);
  }

  function _persistDrafts(markProjectDirty = true) {
    const project = _project();
    if (project) {
      project.reportDrafts = _drafts.map(ReportBuilderCore.normalizeDraft);
      if (markProjectDirty && typeof Project !== 'undefined' && Project.markDirty) Project.markDirty();
      return true;
    }
    try {
      localStorage.setItem(ReportBuilderCore.STORAGE_KEY, JSON.stringify(_drafts));
      return true;
    } catch (error) {
      if (!_storageWarningShown) {
        _storageWarningShown = true;
        notify(_isId() ? 'Draf tidak dapat disimpan di penyimpanan browser: ' + error.message : 'The draft could not be saved to browser storage: ' + error.message, 'error');
      }
      return false;
    }
  }

  function _field(parent, draft, fieldDef) {
    const [key, labelId, labelEn, type] = fieldDef;
    const isId = _isId();
    const label = el('label', { class: 'report-field' });
    label.appendChild(el('span', { class: 'report-field-label' }, isId ? labelId : labelEn));
    let control;
    if (type === 'textarea') {
      control = el('textarea', {
        class: 'report-control report-textarea',
        rows: key === 'abstract' ? 5 : 4,
        maxlength: key === 'title' ? 300 : 20000,
        placeholder: isId ? 'Tulis bagian ini. Pisahkan paragraf dengan baris kosong.' : 'Write this section. Separate paragraphs with a blank line.'
      });
    } else {
      control = el('input', {
        class: 'report-control',
        type,
        maxlength: key === 'title' ? 300 : 250
      });
    }
    control.value = draft[key] || '';
    control.addEventListener('input', () => {
      draft[key] = control.value;
      draft.updatedAt = new Date().toISOString();
      _persistDrafts(true);
      _renderPreview();
      _refreshDraftSelector();
    });
    label.appendChild(control);
    parent.appendChild(label);
    return control;
  }

  function _refreshDraftSelector() {
    const selector = _container && _container.querySelector('.report-draft-select');
    if (!selector) return;
    const selected = _draftId;
    selector.innerHTML = '';
    _drafts.forEach(draft => {
      selector.appendChild(el('option', { value: draft.id }, draft.title || (_isId() ? 'Tanpa judul' : 'Untitled')));
    });
    selector.value = selected;
  }

  function _getDatasetContext() {
    const project = _project();
    const dataset = AppState.get('activeDataset');
    const context = {
      projectName: project && project.name ? project.name : '',
      datasetName: dataset && dataset.name ? dataset.name : '',
      caseCount: null,
      variableCount: null,
      sourceFile: '',
      filter: ''
    };
    if (dataset) {
      if (typeof AnalysisEligibility !== 'undefined' && AnalysisEligibility.getActualCaseCount) {
        context.caseCount = AnalysisEligibility.getActualCaseCount(dataset);
      } else if (Array.isArray(dataset.cases)) {
        context.caseCount = dataset.cases.length;
      }
      context.variableCount = Array.isArray(dataset.variables) ? dataset.variables.length : null;
      context.sourceFile = dataset.sourceFile || dataset.metadata?.importSource || '';
      context.filter = dataset.activeFilter?.description || dataset.activeFilter?.expression || '';
    }
    return context;
  }

  function _renderSelectedAnalyses() {
    if (!_analysisList) return;
    _analysisList.innerHTML = '';
    const outputs = typeof Output !== 'undefined' && Output.getOutputs ? Output.getOutputs() : [];
    const completed = ReportBuilderCore.getCompletedAnalyses(outputs);
    const draft = _activeDraft();
    if (!completed.length) {
      _analysisList.appendChild(el('p', { class: 'report-empty-note' },
        _isId() ? 'Belum ada hasil analisis selesai. Jalankan analisis terlebih dahulu, lalu pilih hasil yang akan dimasukkan.' :
          'No completed analysis outputs yet. Run an analysis first, then select the results to include.'));
      return;
    }

    completed.forEach(entry => {
      const label = el('label', { class: 'report-analysis-choice' });
      const check = el('input', { type: 'checkbox' });
      check.checked = draft.selectedOutputIds.includes(entry.id);
      check.addEventListener('change', () => {
        const selected = new Set(draft.selectedOutputIds);
        if (check.checked) selected.add(entry.id);
        else selected.delete(entry.id);
        draft.selectedOutputIds = [...selected];
        draft.updatedAt = new Date().toISOString();
        _persistDrafts(true);
        _renderPreview();
      });
      label.append(
        check,
        el('span', { class: 'report-analysis-choice-copy' },
          el('strong', {}, entry.title || entry.procedure || 'Analysis'),
          el('small', {}, (entry.timestamp ? fmtDate(entry.timestamp) : '') + (entry.params ? ' · ' + String(entry.procedure || '') : ''))
        )
      );
      _analysisList.appendChild(label);
    });
  }

  function _renderAnalysisMarkup() {
    const outputs = typeof Output !== 'undefined' && Output.getOutputs ? Output.getOutputs() : [];
    const completed = ReportBuilderCore.getCompletedAnalyses(outputs);
    const selectedIds = new Set((_activeDraft() || {}).selectedOutputIds || []);
    const selected = completed.filter(entry => selectedIds.has(entry.id));
    const blocks = [];

    selected.forEach(entry => {
      const temp = document.createElement('div');
      try {
        if (typeof Output !== 'undefined' && Output.renderEntry) Output.renderEntry(temp, entry);
        else temp.textContent = JSON.stringify(entry.result.result, null, 2);
      } catch (error) {
        temp.textContent = (entry.title || entry.procedure || 'Analysis') + ': ' + error.message;
      }

      // Report exports are static documents: remove controls, syntax snippets,
      // charts without an embedded static image, and event-handler attributes.
      temp.querySelectorAll('button,input,select,textarea,script,iframe,object,embed,.output-chart,.output-syntax,.output-header').forEach(node => node.remove());
      temp.querySelectorAll('*').forEach(node => {
        [...node.attributes].forEach(attribute => {
          if (/^on/i.test(attribute.name) || attribute.name === 'srcdoc') node.removeAttribute(attribute.name);
        });
      });
      blocks.push(
        '<section class="report-analysis-block"><h3>' +
        ReportBuilderCore.escapeHtml(entry.title || entry.procedure || 'Analysis') +
        '</h3>' + temp.innerHTML + '</section>'
      );
    });
    return blocks.join('');
  }

  function _renderPreview() {
    if (!_preview) return;
    const draft = _activeDraft();
    if (!draft) return;
    _preview.innerHTML = ReportBuilderCore.buildReportMarkup(
      draft,
      _renderAnalysisMarkup(),
      _getDatasetContext(),
      _language()
    );
  }

  function _buildEditor() {
    const draft = _activeDraft();
    const editor = el('div', { class: 'report-editor' });
    FIELD_GROUPS.forEach(group => {
      const card = el('section', { class: 'report-editor-card' },
        el('h3', {}, _isId() ? group.titleId : group.titleEn)
      );
      group.fields.forEach(fieldDef => _field(card, draft, fieldDef));
      editor.appendChild(card);
    });

    const analysesCard = el('section', { class: 'report-editor-card report-analysis-selector-card' },
      el('h3', {}, _isId() ? 'Hasil analisis yang disertakan' : 'Analysis outputs to include'),
      el('p', { class: 'report-helper-text' }, _isId()
        ? 'Pilih output analisis yang akan disisipkan ke bagian Hasil. Nilai dan tabel diambil dari output yang tersimpan.'
        : 'Choose the analysis outputs to insert into Results. Values and tables are taken from saved outputs.')
    );
    _analysisList = el('div', { class: 'report-analysis-list' });
    analysesCard.appendChild(_analysisList);
    editor.appendChild(analysesCard);
    return editor;
  }

  function _buildToolbar() {
    const bar = el('div', { class: 'report-toolbar' });
    const selector = el('select', { class: 'report-draft-select', 'aria-label': _isId() ? 'Pilih draf laporan' : 'Select report draft' });
    _drafts.forEach(draft => selector.appendChild(el('option', { value: draft.id }, draft.title || (_isId() ? 'Tanpa judul' : 'Untitled'))));
    selector.value = _draftId;
    selector.addEventListener('change', () => {
      _draftId = selector.value;
      _build();
    });

    const button = (label, cls, handler) => el('button', { type: 'button', class: 'report-toolbar-button ' + (cls || ''), onclick: handler }, label);
    bar.append(
      selector,
      button(_isId() ? '+ Draf baru' : '+ New draft', 'secondary', () => {
        _newDraft();
        _build();
      }),
      button(_isId() ? 'Simpan draf' : 'Save draft', 'primary', _save),
      button(_isId() ? 'Unduh HTML' : 'Download HTML', 'secondary', _exportHtml),
      button(_isId() ? 'Cetak / Simpan PDF' : 'Print / Save PDF', 'secondary', _print),
      button(_isId() ? 'Hapus draf' : 'Delete draft', 'danger', _delete)
    );
    return bar;
  }

  function _save() {
    const draft = _activeDraft();
    if (!draft || !draft.title.trim()) {
      notify(_isId() ? 'Judul laporan harus diisi.' : 'A report title is required.', 'warning');
      return;
    }
    draft.updatedAt = new Date().toISOString();
    if (!_persistDrafts(true)) return;
    const project = _project();
    if (project && typeof Project !== 'undefined' && Project.saveProject) {
      Project.saveProject().then(saved => {
        if (saved) notify(_isId() ? 'Draf laporan disimpan dalam proyek.' : 'Report draft saved in the project.', 'success');
      });
    } else {
      notify(_isId() ? 'Draf laporan disimpan di browser ini.' : 'Report draft saved in this browser.', 'success');
    }
    _refreshDraftSelector();
  }

  function _delete() {
    if (_drafts.length <= 1) {
      notify(_isId() ? 'Minimal satu draf harus tersedia.' : 'At least one draft must remain.', 'info');
      return;
    }
    if (!confirm(_isId() ? 'Hapus draf laporan ini?' : 'Delete this report draft?')) return;
    _drafts = _drafts.filter(draft => draft.id !== _draftId);
    _draftId = _drafts[_drafts.length - 1].id;
    _persistDrafts(true);
    _build();
  }

  function _filename(extension) {
    const title = (_activeDraft()?.title || 'sociostat-report')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70) || 'sociostat-report';
    return title + '.' + extension;
  }

  function _exportHtml() {
    const draft = _activeDraft();
    if (!draft || !draft.title.trim()) {
      notify(_isId() ? 'Isi judul laporan sebelum mengekspor.' : 'Enter a report title before exporting.', 'warning');
      return;
    }
    const html = ReportBuilderCore.buildHtmlDocument(draft, _renderAnalysisMarkup(), _getDatasetContext(), _language());
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = el('a', { href: url, download: _filename('html') });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function _print() {
    const draft = _activeDraft();
    if (!draft || !draft.title.trim()) {
      notify(_isId() ? 'Isi judul laporan sebelum mencetak.' : 'Enter a report title before printing.', 'warning');
      return;
    }
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      notify(_isId() ? 'Pop-up diblokir. Izinkan pop-up untuk mencetak laporan.' : 'The pop-up was blocked. Allow pop-ups to print the report.', 'warning');
      return;
    }
    const html = ReportBuilderCore.buildHtmlDocument(draft, _renderAnalysisMarkup(), _getDatasetContext(), _language());
    let printed = false;
    const printWhenReady = () => {
      if (printed) return;
      printed = true;
      printWindow.focus();
      printWindow.print();
    };
    printWindow.onload = () => setTimeout(printWhenReady, 300);
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => {
      try {
        if (printWindow.document.readyState === 'complete') printWhenReady();
      } catch (error) {
        console.warn('[SOCIOSTAT] Print window is no longer available:', error);
      }
    }, 900);
  }

  function _build() {
    if (!_container) return;
    const isId = _isId();
    _container.innerHTML = '';
    const heading = el('header', { class: 'report-builder-heading' },
      el('div', { class: 'report-builder-kicker' }, isId ? 'PERANGKAT PENULISAN PENELITIAN' : 'RESEARCH WRITING TOOL'),
      el('h1', {}, isId ? 'Research Report Builder' : 'Research Report Builder'),
      el('p', {}, isId
        ? 'Susun draf laporan dari bagian naratif yang Anda tulis dan hasil analisis yang tersimpan di SOCIOSTAT.'
        : 'Build a report draft from your own narrative and analysis outputs saved in SOCIOSTAT.')
    );
    const note = el('div', { class: 'report-integrity-note' },
      el('strong', {}, isId ? 'Catatan integritas hasil' : 'Reporting integrity'),
      el('span', {}, isId
        ? 'Tabel dan angka disalin dari output analisis. SOCIOSTAT tidak mengarang interpretasi; periksa kembali metode, asumsi, dan kesimpulan sebelum laporan digunakan.'
        : 'Tables and values are copied from analysis outputs. SOCIOSTAT does not invent interpretations; verify methods, assumptions, and conclusions before using the report.')
    );

    const toolbar = _buildToolbar();
    const body = el('div', { class: 'report-builder-layout' });
    const editorColumn = el('div', { class: 'report-builder-editor-column' }, _buildEditor());
    const previewColumn = el('section', { class: 'report-builder-preview-column' },
      el('div', { class: 'report-preview-heading' },
        el('div', {},
          el('span', { class: 'report-builder-kicker' }, isId ? 'PRATINJAU' : 'PREVIEW'),
          el('h2', {}, isId ? 'Pratinjau Laporan' : 'Report Preview')
        ),
        el('span', { class: 'report-preview-status' }, isId ? 'Diperbarui langsung' : 'Live preview')
      )
    );
    _preview = el('div', { class: 'report-preview-surface' });
    previewColumn.appendChild(_preview);
    body.append(editorColumn, previewColumn);
    _container.append(heading, note, toolbar, body);
    _renderSelectedAnalyses();
    _renderPreview();
  }

  function render(container) {
    const host = container || document.getElementById('workspace-content');
    if (!host) return;
    host.innerHTML = '';
    _container = el('div', { class: 'report-builder-workspace' });
    host.appendChild(_container);
    _loadDrafts();
    _build();
  }

  return { render };
})();
