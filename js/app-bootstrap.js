let _appMode = localStorage.getItem('sociostat_mode') || 'simple'; // 'simple' | 'pro'

const App = (() => {
  let _currentModule = 'home';
  let _dataSubview = 'data';
  const _lang = () => I18N.getLang();

  const NAV_SECTIONS = [
    { label: 'WORKSPACE', items: [
      { id: 'home',      label: 'Home',         icon: '⌂' },
      { id: 'data',      label: 'Data',         icon: '⊞' },
      { id: 'data-library', label: 'Data Library', icon: '▤' },
      { id: 'transform', label: 'Transform',    icon: '⇄' },
      { id: 'analyze',   label: 'Analyze',      icon: '📊' },
      { id: 'graphs',    label: 'Graphs',       icon: '📈' },
    ]},
    { label: 'RESULTS', items: [
      { id: 'output',    label: 'Output',       icon: '📋' },
      { id: 'history',   label: 'History',      icon: '🕐' },
      { id: 'report-builder', label: 'Report Builder', icon: '📝' },
    ]},
    { label: 'ASSIST', items: [
      { id: 'ai',        label: 'AI Assistant', icon: '🤖' },
      { id: 'syntax',    label: 'Syntax',       icon: '📝' },
      { id: 'sample-size', label: 'Sample Size & Power', icon: '∑' },
    ]},
    { label: 'SYSTEM', items: [
      { id: 'help',      label: 'Help',         icon: '❓' },
      { id: 'settings',  label: 'Settings',     icon: '⚙' },
    ]},
  ];

  function init() {
    renderShell();
    if (typeof Project !== 'undefined' && Project.init) Project.init();
    navigate('home');
    // Show onboarding on first ever visit
    if (!localStorage.getItem('sociostat_toured')) {
      setTimeout(() => { localStorage.setItem('sociostat_toured','1'); OnboardingTour.start(); }, 800);
    }
  }

  /* ── Mobile Bottom Navigation builder ────────────────────────────
     Five primary items + "More" sheet for secondary modules.
     All navigation goes through the existing navigate() function.
  ─────────────────────────────────────────────────────────────── */
  function _buildMobileNav() {
    // Primary bottom-nav items
    const PRIMARY = [
      { id: 'home',    icon: '⌂', label: 'Home' },
      { id: 'data',    icon: '⊞', label: 'Data' },
      { id: 'analyze', icon: '📊', label: 'Analyze', requiresDataset: true },
      { id: 'graphs',  icon: '📈', label: 'Graphs', requiresDataset: true },
    ];
    // Secondary items in the "More" sheet
    const SECONDARY = [
      { id: 'transform', icon: '⇄',  label: 'Transform', requiresDataset: true },
      { id: 'output',    icon: '📋', label: 'Output', requiresDataset: true },
      { id: 'history',   icon: '🕐', label: 'History', requiresDataset: true },
      { id: 'syntax',    icon: '📝', label: 'Syntax', requiresDataset: true },
      { id: 'sample-size', icon: '∑', label: I18N.getLang() === 'id' ? 'Ukuran Sampel & Power' : 'Sample Size & Power' },
      { id: 'report-builder', icon: '📝', label: I18N.getLang() === 'id' ? 'Pembuat Laporan Penelitian' : 'Research Report Builder' },
      { id: 'data-library', icon: '▤', label: I18N.getLang() === 'id' ? 'Pustaka Data & Contoh Riset' : 'Data Library & Research Examples' },
      { id: 'quality',   icon: '◈',  label: I18N.getLang() === 'id' ? 'Kualitas Data' : 'Data Quality', requiresDataset: true },
      { id: 'ai',        icon: '🤖', label: 'AI Assistant', requiresDataset: true },
      { id: 'settings',  icon: '⚙',  label: 'Settings' },
      { id: 'help',      icon: '❓', label: 'Help' },
    ];

    const nav = el('div', { class: 'mobile-bottom-nav', id: 'mobile-bottom-nav' });

    // Scrim for "More" overlay
    const scrim = el('div', { class: 'mobile-more-scrim', id: 'mobile-more-scrim' });
    const moreOverlay = el('div', { class: 'mobile-more-overlay', id: 'mobile-more-overlay' });

    function closeMore() {
      moreOverlay.classList.remove('open');
      scrim.classList.remove('open');
      const moreBtn = document.getElementById('mobile-nav-more');
      if (moreBtn) moreBtn.classList.remove('active');
    }
    scrim.addEventListener('click', closeMore);

    SECONDARY.forEach(item => {
      const row = el('div', { class: 'mobile-more-item' + (item.requiresDataset ? ' requires-dataset' : '') },
        el('span', { class: 'mobile-more-icon' }, item.icon),
        item.label
      );
      row.addEventListener('click', () => {
        closeMore();
        navigate(item.id);
      });
      moreOverlay.appendChild(row);
    });

    document.body.appendChild(scrim);
    document.body.appendChild(moreOverlay);

    // Primary items
    PRIMARY.forEach(item => {
      const btn = el('button', {
        class: 'mobile-nav-item' + (item.requiresDataset ? ' requires-dataset' : ''),
        id: `mobile-nav-${item.id}`,
        type: 'button',
      },
        el('span', { class: 'mobile-nav-icon' }, item.icon),
        item.label
      );
      btn.addEventListener('click', () => {
        closeMore();
        navigate(item.id);
      });
      nav.appendChild(btn);
    });

    // "More" button
    const moreBtn = el('button', {
      class: 'mobile-nav-item',
      id: 'mobile-nav-more',
      type: 'button',
    },
      el('span', { class: 'mobile-nav-icon' }, '···'),
      'More'
    );
    moreBtn.addEventListener('click', () => {
      const open = moreOverlay.classList.toggle('open');
      scrim.classList.toggle('open', open);
      moreBtn.classList.toggle('active', open);
    });
    nav.appendChild(moreBtn);

    return nav;
  }

  /* ── Dataset-aware workspace navigation ───────────────────────── */
  const DATA_REQUIRED_MODULES = new Set([
    'transform', 'analyze', 'graphs', 'output', 'history', 'ai', 'syntax', 'quality'
  ]);

  function _hasUsableDataset() {
    const ds = AppState.get('activeDataset');
    if (!ds || !Array.isArray(ds.variables) || !ds.variables.length || !Array.isArray(ds.cases)) return false;
    if (typeof AnalysisEligibility !== 'undefined' && AnalysisEligibility.getActualCaseCount) {
      return AnalysisEligibility.getActualCaseCount(ds) > 0;
    }
    return ds.cases.some(row => ds.variables.some(v => row && row[v.name] != null && row[v.name] !== ''));
  }

  function _renderWorkspaceRibbon(hasData) {
    const ribbon = document.getElementById('workspace-ribbon');
    if (!ribbon) return;
    ribbon.innerHTML = '';
    const inWorkspace = _currentModule !== 'home';
    ribbon.classList.toggle('visible', inWorkspace);
    if (!inWorkspace) return;

    const ds = AppState.get('activeDataset');
    const isId = I18N.getLang() === 'id';

    // Keep Home in the same horizontal navigation row as workspace tools.
    const homeButton = el('button', {
      type: 'button',
      class: 'workflow-home-button',
      'aria-label': isId ? 'Kembali ke beranda' : 'Return to Home',
      onclick: () => navigate('home')
    },
      el('span', { class: 'workflow-home-icon', 'aria-hidden': 'true' }, '⌂'),
      el('span', {}, isId ? 'Beranda' : 'Home')
    );

    const steps = [
      { id: 'data', label: isId ? 'Data' : 'Data', number: '01' },
      { id: 'analyze', label: isId ? 'Analisis' : 'Analyze', number: '02' },
      { id: 'output', label: isId ? 'Hasil' : 'Results', number: '03' },
    ];
    const stepNav = el('div', { class: 'workflow-steps', role: 'navigation', 'aria-label': 'Analysis workflow' });
    steps.forEach(step => {
      const available = step.id === 'data' || hasData;
      if (!available) return;
      const active = _currentModule === step.id;
      stepNav.appendChild(el('button', {
        type: 'button',
        class: 'workflow-step' + (active ? ' active' : ''),
        'aria-current': active ? 'page' : null,
        onclick: () => navigate(step.id)
      },
        el('span', { class: 'workflow-step-number' }, step.number),
        el('span', { class: 'workflow-step-label' }, step.label)
      ));
    });

    const tools = el('div', { class: 'workflow-tools' });
    if (hasData) {
      [
        { id: 'quality', label: isId ? 'Kualitas Data' : 'Data Quality' },
        { id: 'transform', label: isId ? 'Transformasi' : 'Transform' },
        { id: 'graphs', label: isId ? 'Grafik' : 'Graphs' },
        { id: 'variables', label: isId ? 'Variabel' : 'Variables' },
      ].forEach(tool => {
        const active = tool.id === _currentModule || (tool.id === 'variables' && _currentModule === 'data' && _dataSubview === 'variable');
        tools.appendChild(el('button', {
          type: 'button',
          class: 'workflow-tool' + (active ? ' active' : ''),
          onclick: () => {
            if (tool.id === 'variables') {
              _dataSubview = 'variable';
              navigate('data');
            } else {
              navigate(tool.id);
            }
          }
        }, tool.label));
      });
    }

    const formulaButton = el('button', {
      type: 'button',
      class: 'workflow-tool' + (_currentModule === 'formulas' ? ' active' : ''),
      onclick: () => navigate('formulas')
    }, isId ? 'Rumus & Kalkulator' : 'Formula Calculator');

    // This module must remain reachable in the redesigned desktop ribbon:
    // the legacy sidebar is hidden by navigation-home-upgrade.css.
    const sampleSizeButton = el('button', {
      type: 'button',
      class: 'workflow-tool' + (_currentModule === 'sample-size' ? ' active' : ''),
      'aria-current': _currentModule === 'sample-size' ? 'page' : null,
      onclick: () => navigate('sample-size')
    }, isId ? 'Ukuran Sampel & Power' : 'Sample Size & Power');

    const reportBuilderButton = el('button', {
      type: 'button',
      class: 'workflow-tool' + (_currentModule === 'report-builder' ? ' active' : ''),
      'aria-current': _currentModule === 'report-builder' ? 'page' : null,
      onclick: () => navigate('report-builder')
    }, isId ? 'Pembuat Laporan' : 'Report Builder');

    const dataLibraryButton = el('button', {
      type: 'button',
      class: 'workflow-tool' + (_currentModule === 'data-library' ? ' active' : ''),
      'aria-current': _currentModule === 'data-library' ? 'page' : null,
      onclick: () => navigate('data-library')
    }, isId ? 'Pustaka Data' : 'Data Library');

    ribbon.append(homeButton, stepNav);
    if (hasData) {
      ribbon.append(tools, formulaButton, sampleSizeButton, reportBuilderButton, dataLibraryButton);
      const cases = (typeof AnalysisEligibility !== 'undefined')
        ? AnalysisEligibility.getActualCaseCount(ds)
        : ds.cases.length;
      const meta = el('div', { class: 'workflow-dataset-meta' },
        el('span', { class: 'workflow-live-dot' }),
        el('span', { class: 'workflow-dataset-name', title: ds.name }, ds.name || 'Dataset'),
        el('span', { class: 'workflow-dataset-count' }, cases + ' ' + (isId ? 'kasus' : 'cases') + ' · ' + ds.variables.length + ' ' + (isId ? 'variabel' : 'variables'))
      );
      ribbon.append(meta);
    } else {
      ribbon.append(formulaButton, sampleSizeButton, reportBuilderButton, dataLibraryButton);
    }
  }

  function updateNavigation() {
    const hasData = _hasUsableDataset();
    document.body.classList.toggle('has-dataset', hasData);
    document.body.dataset.appMode = _appMode;
    document.body.classList.toggle('mode-simple', _appMode === 'simple');
    document.body.classList.toggle('mode-pro', _appMode === 'pro');
    document.body.classList.toggle('home-mode', _currentModule === 'home');
    document.body.classList.toggle('workspace-active', _currentModule !== 'home');
    _renderWorkspaceRibbon(hasData);
    return hasData;
  }

  /* ── Sync mobile nav active state ───────────────────────────── */
  function _syncMobileNav(moduleId) {
    $$('.mobile-nav-item').forEach(btn => btn.classList.remove('active'));
    const mobileBtn = document.getElementById(`mobile-nav-${moduleId}`);
    if (mobileBtn) mobileBtn.classList.add('active');
  }

  function renderShell() {
    document.body.innerHTML = '';

    // ── Top Bar ──────────────────────────────────────────────────
    const topbar = el('div', { class: 'topbar', id: 'topbar' },
      el('button', { type: 'button', class: 'topbar-brand', onclick: () => navigate('home'), title: 'Kembali ke beranda' },
        'SOCIOSTAT',
        el('span', { class: 'topbar-brand-badge' }, 'BETA')
      ),
      el('div', { class: 'topbar-title', id: 'topbar-title' },
        el('span', {}, 'Statistical Analysis Workbench')
      ),
      // Command palette search button
      el('button', { class: 'topbar-search-btn', onclick: () => CommandPalette.open() },
        '🔍 Search SOCIOSTAT...',
        el('span', { class: 'topbar-search-kbd' }, 'Ctrl K')
      ),
      // Mode toggle
      el('div', { class: 'topbar-mode-toggle', id: 'mode-toggle' },
        el('button', { class: `mode-btn${_appMode === 'simple' ? ' active' : ''}`, id: 'mode-btn-simple',
          type:'button', 'aria-pressed':_appMode==='simple'?'true':'false',
          onclick: () => setMode('simple'), title: 'Simple: guided steps, core procedures and learning support' }, '🎓 Simple'),
        el('button', { class: `mode-btn${_appMode === 'pro' ? ' active' : ''}`, id: 'mode-btn-pro',
          type:'button', 'aria-pressed':_appMode==='pro'?'true':'false',
          onclick: () => setMode('pro'), title: 'Pro: complete procedures, advanced controls and syntax' }, '⚡ Pro')
      ),
      el('div', { class: 'topbar-lang', id: 'topbar-lang' },
        el('button', { class: `lang-btn-mini${I18N.getLang()==='id'?' active':''}`, id: 'lang-btn-id',
          onclick: () => { I18N.setLang('id'); updateTopbarLang(); notify('Bahasa Indonesia aktif','info'); navigate(getCurrentModule()); }
        }, 'ID'),
        el('span', { style:{color:'rgba(255,255,255,0.3)',fontSize:'11px'} }, '|'),
        el('button', { class: `lang-btn-mini${I18N.getLang()==='en'?' active':''}`, id: 'lang-btn-en',
          onclick: () => { I18N.setLang('en'); updateTopbarLang(); notify('English active','info'); navigate(getCurrentModule()); }
        }, 'EN')
      ),
      el('div', { class: 'topbar-actions' },
        el('button', { class: 'btn btn-sm', onclick: () => Project.newProject() }, '+ New'),
        el('button', { class: 'btn btn-sm', id: 'topbar-save-button', onclick: () => Project.saveProject() }, '💾 Save'),
        el('button', { class: 'btn btn-sm', onclick: () => openImportFile() }, '📥 Import'),
        el('button', { class: 'btn btn-sm', onclick: () => Project.exportProject() }, '📤 Export'),
        el('span', { class: 'topbar-save-status', id: 'topbar-save-status', 'aria-live': 'polite' }, I18N.getLang() === 'id' ? 'Tersimpan lokal' : 'Saved locally')
      )
    );

    // ── Sidebar ──────────────────────────────────────────────────
    const sidebar = el('nav', { class: 'sidebar', id: 'sidebar' });
    NAV_SECTIONS.forEach((sec, si) => {
      const gatedGroup = si === 1 || si === 2;
      if (si > 0) sidebar.appendChild(el('div', { class: 'sidebar-divider requires-dataset' }));
      sidebar.appendChild(el('div', { class: 'sidebar-section-label' + (gatedGroup ? ' requires-dataset' : '') }, sec.label));
      sec.items.forEach(item => {
        const needsData = DATA_REQUIRED_MODULES.has(item.id);
        const li = el('div', {
          class: 'nav-item' + (needsData ? ' requires-dataset' : ''), id: `nav-${item.id}`,
          onclick: () => navigate(item.id),
          title: item.label
        },
          el('span', { class: 'nav-icon' }, item.icon),
          el('span', { class: 'nav-label' }, item.label)
        );
        sidebar.appendChild(li);
      });
    });

    // ── Main Workspace ───────────────────────────────────────────
    const workspace = el('div', { class: 'workspace', id: 'workspace' });
    const workspaceRibbon = el('div', { class: 'workspace-ribbon', id: 'workspace-ribbon' });
    const workspaceContent = el('div', { class: 'workspace-content', id: 'workspace-content' });
    workspace.append(workspaceRibbon, workspaceContent);

    // ── Status Bar ───────────────────────────────────────────────
    const statusbar = el('div', { class: 'statusbar', id: 'statusbar' });

    // Notification area
    const notifArea = el('div', { class: 'notif-area', id: 'notif-area' });

    // ── Mobile Bottom Navigation ─────────────────────────────────
    // Rendered into DOM always; CSS hides it on desktop (≥768px).
    const mobileNav = _buildMobileNav();

    document.body.append(topbar, sidebar, workspace, statusbar, notifArea, mobileNav);

    // Init sub-modules
    Output.init(null);  // Will be set when navigating to output
    History.init(null);
    SyntaxEditor.init(null);
    AIAssistant.init(null);
    GraphsModule.init(null);

    updateNavigation();
    updateStatusBar();
  }

  let _homeTransition = false;

  function navigate(moduleId) {
    if (moduleId === 'home' && (AppState.get('currentProject') || AppState.get('activeDataset'))) {
      if (!_homeTransition) {
        _homeTransition = true;
        Project.closeProject().then(() => {
          _homeTransition = false;
          navigate('home');
        }).catch(error => {
          _homeTransition = false;
          notify('Proyek belum dapat ditutup: ' + (error && error.message ? error.message : 'gagal menyimpan data.'), 'error');
        });
      }
      return;
    }
    if (DATA_REQUIRED_MODULES.has(moduleId) && !_hasUsableDataset()) {
      notify(I18N.getLang() === 'id' ? 'Masukkan data terlebih dahulu untuk membuka alat analisis.' : 'Load data first to unlock the analysis workspace.', 'info');
      moduleId = 'data';
    }
    _currentModule = moduleId;
    if (moduleId !== 'home' && typeof HomeTagline !== 'undefined') HomeTagline.unmount();
    updateNavigation();
    $$('.nav-item').forEach(n => n.classList.remove('active'));
    const navEl = document.getElementById(`nav-${moduleId}`);
    if (navEl) navEl.classList.add('active');

    // Sync mobile bottom nav active state
    _syncMobileNav(moduleId);

    const workspace = document.getElementById('workspace-content') || document.getElementById('workspace');
    if (!workspace) return;
    workspace.innerHTML = '';

    switch (moduleId) {
      case 'home':      renderHome(workspace); break;
      case 'data':      renderDataModule(workspace); break;
      case 'transform': renderTransformModule(workspace); break;
      case 'analyze':   renderAnalyzeModule(workspace); break;
      case 'graphs':    GraphsModule.init(workspace); GraphsModule.render(); break;
      case 'syntax':    SyntaxEditor.init(workspace); SyntaxEditor.render(); break;
      case 'output':    Output.init(workspace); _patchOutputForMobile(); break;
      case 'history':   History.init(workspace); History.render(); break;
      case 'ai':        AIAssistant.init(workspace); AIAssistant.render(); break;
      case 'settings':  renderSettings(workspace); break;
      case 'help':      renderHelpModule(workspace); break;
      case 'formulas':  FormulaCalculator.render(workspace); break;
      case 'quality':   DataDiagnostics.render(workspace); break;
      case 'sample-size': SampleSizePowerUI.render(workspace); break;
      case 'report-builder': ReportBuilderUI.render(workspace); break;
      case 'data-library': DataLibraryUI.render(workspace); break;
    }
    updateStatusBar();
  }

  /* ── Output history drawer for mobile ───────────────────────── */
  function _patchOutputForMobile() {
    // First render the output module normally
    Output.render();
    // Then, on mobile, inject the "Output History" toggle button and scrim
    if (window.innerWidth >= 768) return;
    const tree = document.querySelector('.output-tree');
    const content = document.querySelector('.output-content');
    if (!tree || !content) return;

    // Inject "Output History" toggle button at top of content area
    const existingBtn = content.querySelector('.mobile-output-history-btn');
    if (!existingBtn) {
      const toggleBtn = el('button', {
        class: 'mobile-output-history-btn',
        type: 'button',
      }, '📋 Output History ▲');

      // Build and inject a scrim element for the drawer
      let scrim = document.getElementById('output-tree-scrim');
      if (!scrim) {
        scrim = el('div', { class: 'output-tree-scrim', id: 'output-tree-scrim' });
        document.body.appendChild(scrim);
      }

      function openDrawer() {
        tree.classList.add('mobile-drawer-open');
        scrim.classList.add('open');
        toggleBtn.textContent = '📋 Output History ▼';
      }
      function closeDrawer() {
        tree.classList.remove('mobile-drawer-open');
        scrim.classList.remove('open');
        toggleBtn.textContent = '📋 Output History ▲';
      }

      toggleBtn.addEventListener('click', () => {
        if (tree.classList.contains('mobile-drawer-open')) closeDrawer();
        else openDrawer();
      });
      scrim.addEventListener('click', closeDrawer);

      content.insertBefore(toggleBtn, content.firstChild);
    }
  }

  // Expose navigate for modules that need it (AIAssistant action system, GraphsModule empty state)
  AIAssistant.setNavigateFn(navigate);
  window._sociostatNavigate = navigate;
  window._sociostatRenderDataModule = () => renderDataModule();

  function setMode(mode) {
    _appMode = mode;
    localStorage.setItem('sociostat_mode', mode);
    // Update buttons
    const bs = document.getElementById('mode-btn-simple');
    const bp = document.getElementById('mode-btn-pro');
    if (bs) {
      bs.classList.toggle('active', mode === 'simple');
      bs.setAttribute('aria-pressed', mode === 'simple' ? 'true' : 'false');
    }
    if (bp) {
      bp.classList.toggle('active', mode === 'pro');
      bp.setAttribute('aria-pressed', mode === 'pro' ? 'true' : 'false');
    }
    updateNavigation();
    notify(mode === 'simple'
      ? 'Simple Mode aktif: panduan penelitian dan prosedur inti ditampilkan.'
      : 'Pro Mode aktif: seluruh prosedur dan pencarian lanjutan tersedia.', 'info');
    // Re-render current module
    navigate(_currentModule);
  }

  function setDataSubview(v) { _dataSubview = v; }

  function triggerImport() { openImportFile(); }

  function renderDataModule(container) {
    const ws = container || document.getElementById('workspace-content') || document.getElementById('workspace');
    if (!ws) return;
    ws.innerHTML = '';

    // Simple mode hint
    if (_appMode === 'simple') {
      ws.appendChild(el('div', { class: 'simple-hint', style: { margin: '8px 10px 0' } },
        el('span', { class: 'simple-hint-icon' }, 'ℹ️'),
        el('div', {},
          el('strong', {}, 'Data View'), ' shows your cases (rows) and variables (columns). ',
          el('strong', {}, 'Variable View'), ' lets you define labels, measurement levels, and missing values. ',
          el('span', { style: { color: 'var(--accent)', cursor: 'pointer', fontWeight: '600' },
            onclick: () => OnboardingTour.start() }, 'Start guided tour →')
        )
      ));
    }

    const tabs = el('div', { class: 'data-tabs' },
      el('button', { class: `tab-btn${_dataSubview === 'data' ? ' active' : ''}`,
        onclick: () => { _dataSubview = 'data'; renderDataModule(); } }, '⊞ Data View'),
      el('button', { class: `tab-btn${_dataSubview === 'variable' ? ' active' : ''}`,
        onclick: () => { _dataSubview = 'variable'; renderDataModule(); } }, '📋 Variable View')
    );
    ws.appendChild(tabs);

    const content = el('div', { class: 'data-content' });
    ws.appendChild(content);

    const ds = AppState.get('activeDataset');
    if (_dataSubview === 'data') { DataView.init(content); DataView.render(ds); }
    else { VariableView.init(content); VariableView.render(ds); }
  }

  function renderTransformModule(container) {
    const ws = container || document.getElementById('workspace-content') || document.getElementById('workspace');
    ws.innerHTML = '';

    const ds = AppState.get('activeDataset');
    const isId = _lang() === 'id';

    const wrap = el('div', { class: 'transform-workspace' });

    // ── Header ───────────────────────────────────────────────────
    wrap.appendChild(el('div', { class: 'transform-header' },
      el('h2', {}, I18N.t('transformTitle')),
      el('p', {}, isId
        ? 'Apa yang ingin Anda ubah dari data Anda?'
        : 'What would you like to change about your data?')
    ));

    // ── Simple mode guidance card ────────────────────────────────
    if (_appMode === 'simple') {
      wrap.appendChild(el('div', { class: 'simple-hint', style: { marginBottom: '16px' } },
        el('span', { class: 'simple-hint-icon' }, '💡'),
        el('div', {},
          isId
            ? 'Transformasi tidak menghancurkan data asli. Anda selalu bisa membatalkan atau membuat variabel baru.'
            : 'Transformations do not delete your original data. You can always undo or create a new variable instead of overwriting.'
        )
      ));
    }

    // ── Active state badges ──────────────────────────────────────
    const activeKeys = new Set();
    if (ds) {
      if (ds.activeFilter) activeKeys.add('filter');
      if (ds.weightVariable) activeKeys.add('weight');
      if (ds.splitVariables && ds.splitVariables.length) activeKeys.add('split');
    }

    // ── Card definitions ─────────────────────────────────────────
    const CARDS = [
      {
        icon: 'ƒ', key: 'compute',
        title: I18N.t('computeTitle'),
        desc: isId
          ? 'Hitung kolom baru dari variabel yang ada menggunakan ekspresi matematika.'
          : 'Create a variable using a formula.',
        example: 'price_million = harga_usd / 1000000',
        fn: () => TransformDialogs.openComputeVariable()
      },
      {
        icon: '↔', key: 'recode',
        title: I18N.t('recodeTitle'),
        desc: isId
          ? 'Petakan nilai lama ke nilai baru, atau kelompokkan kategori.'
          : 'Change values or group categories.',
        example: 'LCGC + Menengah → 1',
        fn: () => TransformDialogs.openRecode()
      },
      {
        icon: '↕', key: 'sort',
        title: I18N.t('sortTitle'),
        desc: isId
          ? 'Susun ulang baris data berdasarkan satu atau lebih variabel.'
          : 'Reorder cases by variable values.',
        example: null,
        fn: () => TransformDialogs.openSortCases()
      },
      {
        icon: '⊃', key: 'filter',
        title: I18N.t('filterTitle'),
        desc: isId
          ? 'Sementara simpan hanya kasus yang memenuhi kondisi tertentu.'
          : 'Temporarily include only matching cases.',
        example: 'age >= 18',
        fn: () => TransformDialogs.openSelectCases()
      },
      {
        icon: '⚖', key: 'weight',
        title: I18N.t('weightTitle'),
        desc: isId
          ? 'Berikan frekuensi berbeda pada kasus untuk analisis berbobot survei.'
          : 'Give different frequency weights to cases.',
        example: null,
        fn: () => TransformDialogs.openWeightCases()
      },
      {
        icon: '⊞', key: 'split',
        title: I18N.t('splitTitle'),
        desc: isId
          ? 'Jalankan analisis secara terpisah untuk setiap kelompok variabel.'
          : 'Run analyses separately by groups.',
        example: null,
        fn: () => TransformDialogs.openSplitFile()
      }
    ];

    // ── Grid of cards ─────────────────────────────────────────────
    const grid = el('div', { class: 'transform-grid-v2' });
    CARDS.forEach(card => {
      const isActive = activeKeys.has(card.key);
      const c = el('div', { class: 'transform-card-v2' + (isActive ? ' tc-active' : '') });

      // Icon (large, centered)
      c.appendChild(el('div', { class: 'tc-icon' }, card.icon));

      // Title
      c.appendChild(el('div', { class: 'tc-title' }, card.title));

      // Description
      c.appendChild(el('div', { class: 'tc-desc' }, card.desc));

      // Example code (if any)
      if (card.example) {
        c.appendChild(el('div', { class: 'tc-example' }, card.example));
      }

      // Active badge
      if (isActive) {
        c.appendChild(el('div', { class: 'tc-active-badge' }, '✓ Active'));
      }

      // Spacer to push button to bottom
      c.appendChild(el('div', { class: 'tc-spacer' }));

      // Start button (ONLY this launches dialog)
      const startBtn = el('button', { class: 'tc-start-btn' }, isId ? 'Mulai →' : 'Start →');
      startBtn.addEventListener('click', e => { e.stopPropagation(); card.fn(); });
      c.appendChild(startBtn);

      grid.appendChild(c);
    });

    wrap.appendChild(grid);
    ws.appendChild(wrap);
  }

  function renderAnalyzeModule(container) {
    const ws = container || document.getElementById('workspace-content') || document.getElementById('workspace');
    if (!ws) return;
    ws.innerHTML = '';
    const isId = I18N.getLang() === 'id';
    const localizedLabels = {
      'Descriptive Statistics':'Statistik Deskriptif','Frequencies':'Frekuensi','Crosstabs + Chi-Square':'Tabulasi Silang + Chi-Square',
      'Compare Means':'Uji Perbedaan Rata-rata','One-Sample T-Test':'Uji t Satu Sampel',
      'Independent-Samples T-Test':'Uji t Dua Sampel Independen','Paired-Samples T-Test':'Uji t Berpasangan',
      'One-Way ANOVA':'ANOVA Satu Arah','Correlate':'Korelasi','Bivariate Correlation':'Korelasi Bivariat',
      'Point-Biserial Correlation':'Korelasi Point-Biserial',
      'Regression':'Regresi','Linear Regression':'Regresi Linear','Binary Logistic Regression':'Regresi Logistik Biner',
      'Scale / Reliability':'Skala / Reliabilitas',"Reliability (Cronbach's α)":'Reliabilitas (Cronbach Alpha)',
      'Dimension Reduction':'Reduksi Dimensi','Exploratory Factor Analysis':'Analisis Faktor Eksploratori',
      'Nonparametric Tests':'Uji Nonparametrik','Cluster Analysis':'Analisis Klaster','K-Means Cluster Analysis':'Analisis Klaster K-Means',
      'Survival Analysis':'Analisis Survival','Kaplan-Meier':'Kaplan-Meier',
      'Probability & Distributions':'Probabilitas & Distribusi','Probability Calculator':'Kalkulator Probabilitas',
      "Student's t Distribution":'Distribusi t Student'
    };
    const localizedDescriptions = {
      'Count and percent for each value':'Hitung frekuensi dan persentase setiap kategori.',
      'Mean, SD, min/max, skewness':'Mean, standar deviasi, nilai minimum/maksimum, dan kemencengan.',
      'Association between categorical variables':'Asosiasi antara variabel kategorik.',
      'Compare one mean to a known value':'Bandingkan satu rata-rata dengan nilai acuan.',
      'Compare two independent groups':'Bandingkan rata-rata dua kelompok independen.',
      'Compare two related measurements':'Bandingkan dua pengukuran berpasangan.',
      'Compare three or more groups':'Bandingkan tiga kelompok atau lebih.',
      'Pearson, Spearman, or Kendall':'Pearson, Spearman, atau Kendall.',
      'Association between a binary category and a numeric variable':'Hubungan antara variabel dua kategori dan variabel numerik.',
      'Predict a continuous outcome':'Prediksi variabel hasil numerik.',
      'Predict a binary outcome':'Prediksi variabel hasil biner.',
      'Internal consistency of Likert scales':'Konsistensi internal butir skala Likert.',
      'Find latent constructs':'Temukan konstruk laten.',
      'Mann-Whitney, Wilcoxon, Kruskal-Wallis, Friedman':'Mann-Whitney, Wilcoxon, Kruskal-Wallis, dan Friedman.',
      'Classify cases into k groups':'Kelompokkan kasus ke dalam k klaster.',
      'Survival curves and log-rank test':'Kurva survival dan uji log-rank.',
      'Normal distribution: Z-score, probability, critical Z, p-value.':'Distribusi normal: skor Z, probabilitas, nilai kritis, dan p-value.',
      'Critical t, p-value, hypothesis test, reference table, graph.':'Nilai kritis t, p-value, uji hipotesis, tabel referensi, dan grafik.'
    };
    const showProcedureLabel = value => isId ? (localizedLabels[value] || value) : value;
    const showProcedureDescription = value => isId ? (localizedDescriptions[value] || value) : value;

    const wrap = el('div', { class: 'analyze-workspace' });
    wrap.appendChild(el('div', { class: 'analyze-header' },
      el('h2', {}, '📊 ' + (isId ? 'Analisis' : 'Analyze')),
      el('p', {}, isId
        ? (_appMode === 'simple' ? 'Mulai dari tujuan penelitian atau pilih prosedur statistik yang sesuai.' : 'Telusuri seluruh prosedur statistik dan tentukan pengaturan analisis secara langsung.')
        : (_appMode === 'simple' ? 'Start with your research objective or choose a suitable statistical procedure.' : 'Browse all statistical procedures and configure your analysis directly.'))
    ));
    wrap.appendChild(el('button', {
      type:'button',
      class:'advisor-launch-button',
      onclick:()=>ResearchGuide.open()
    }, isId ? '✦ Analisis Otomatis dari Cerita Penelitian' : '✦ Automatic Analysis from Research Description'));

    // Simple mode: guided question chips
    if (_appMode === 'simple') {
      const qBox = el('div', { class: 'analyze-question-box' });
      qBox.appendChild(el('h3', {}, isId ? '💡 Apa yang ingin Anda ketahui?' : '💡 What do you want to know?'));
      const questions = [
        { label: isId ? 'Gambarkan data' : 'Describe my data' },
        { label: isId ? 'Bandingkan kelompok' : 'Compare groups' },
        { label: isId ? 'Cari hubungan' : 'Find relationships' },
        { label: isId ? 'Prediksi hasil' : 'Predict an outcome' },
        { label: isId ? 'Uji reliabilitas kuesioner' : 'Analyze questionnaire reliability' },
        { label: isId ? 'Cari dimensi/faktor' : 'Find dimensions/factors' },
        { label: isId ? 'Kelompokkan kasus' : 'Cluster cases' },
      ];
      const chips = el('div', { class: 'question-chips' });
      questions.forEach(q => {
        chips.appendChild(el('button', { type:'button', class:'question-chip', onclick: () => ResearchGuide.open() }, q.label));
      });
      qBox.appendChild(chips);
      qBox.appendChild(el('p', { style: { fontSize:'11px', color:'var(--text-muted)', marginTop:'10px' } },
        isId ? 'Simple Mode menampilkan prosedur inti dan panduan. Gunakan Pro untuk membuka katalog lengkap dan pencarian langsung.' : 'Simple Mode provides core procedures and guidance. Switch to Pro for the full catalogue and direct search.'));
      wrap.appendChild(qBox);
    }

    // All procedures as cards
    const CATALOG = [
      { title: 'Descriptive Statistics', desc: '', recommended: ['Frequencies', 'Descriptive Statistics'], items: [
        { label: 'Frequencies', desc: 'Count and percent for each value', badge: 'beginner', fn: () => AnalysisDialogs.openFrequencies() },
        { label: 'Descriptive Statistics', desc: 'Mean, SD, min/max, skewness', badge: 'beginner', fn: () => AnalysisDialogs.openDescriptives() },
        { label: 'Crosstabs + Chi-Square', desc: 'Association between categorical variables', badge: 'beginner', fn: () => AnalysisDialogs.openCrosstabs() },
      ]},
      { title: 'Compare Means', desc: '', items: [
        { label: 'One-Sample T-Test', desc: 'Compare one mean to a known value', badge: 'intermediate', fn: () => AnalysisDialogs.openOneSampleT() },
        { label: 'Independent-Samples T-Test', desc: 'Compare two independent groups', badge: 'intermediate', fn: () => AnalysisDialogs.openIndepT() },
        { label: 'Paired-Samples T-Test', desc: 'Compare two related measurements', badge: 'intermediate', fn: () => AnalysisDialogs.openPairedT() },
        { label: 'One-Way ANOVA', desc: 'Compare three or more groups', badge: 'intermediate', fn: () => AnalysisDialogs.openOneWayANOVA() },
      ]},
      { title: 'Correlate', desc: '', items: [
        { label: 'Bivariate Correlation', desc: 'Pearson, Spearman, or Kendall', badge: 'beginner', fn: () => AnalysisDialogs.openCorrelation() },
        { label: 'Point-Biserial Correlation', desc: 'Association between a binary category and a numeric variable', badge: 'intermediate', fn: () => AnalysisDialogs.openPointBiserial() },
      ]},
      { title: 'Regression', desc: '', items: [
        { label: 'Linear Regression', desc: 'Predict a continuous outcome', badge: 'intermediate', fn: () => AnalysisDialogs.openLinearRegression() },
        { label: 'Binary Logistic Regression', desc: 'Predict a binary outcome', badge: 'advanced', fn: () => AnalysisDialogs.openLogisticRegression() },
      ]},
      { title: 'Scale / Reliability', desc: '', items: [
        { label: "Reliability (Cronbach's α)", desc: 'Internal consistency of Likert scales', badge: 'intermediate', fn: () => AnalysisDialogs.openReliability() },
      ]},
      { title: 'Dimension Reduction', desc: '', items: [
        { label: 'Exploratory Factor Analysis', desc: 'Find latent constructs', badge: 'advanced', fn: () => AnalysisDialogs.openFactorAnalysis() },
      ]},
      { title: 'Nonparametric Tests', desc: '', items: [
        { label: 'Nonparametric Tests', desc: 'Mann-Whitney, Wilcoxon, Kruskal-Wallis, Friedman', badge: 'intermediate', fn: () => AnalysisDialogs.openNonparametric() },
      ]},
      { title: 'Cluster Analysis', desc: '', items: [
        { label: 'K-Means Cluster Analysis', desc: 'Classify cases into k groups', badge: 'advanced', fn: () => AnalysisDialogs.openKMeans() },
      ]},
      { title: 'Survival Analysis', desc: '', items: [
        { label: 'Kaplan-Meier', desc: 'Survival curves and log-rank test', badge: 'advanced', fn: () => AnalysisDialogs.openKaplanMeier() },
      ]},
      { title: 'Probability & Distributions', desc: '', items: [
        { label: 'Probability Calculator', desc: 'Normal distribution: Z-score, probability, critical Z, p-value.', badge: 'beginner', fn: () => ProbabilityCalcUI.open() },
        { label: "Student's t Distribution", desc: 'Critical t, p-value, hypothesis test, reference table, graph.', badge: 'intermediate', fn: () => StudentTUI.open() },
      ]},
    ];

    const badgeColor = { beginner: '#dcfce7', intermediate: '#fef3c7', advanced: '#ede9fe' };
    const badgeText = { beginner: '#15803d', intermediate: '#92400e', advanced: '#6d28d9' };
    const domainSections = {
      social: new Set([
        'Descriptive Statistics', 'Compare Means', 'Correlate', 'Regression',
        'Scale / Reliability', 'Dimension Reduction', 'Nonparametric Tests', 'Cluster Analysis'
      ]),
      business: new Set([
        'Descriptive Statistics', 'Compare Means', 'Correlate', 'Regression',
        'Scale / Reliability', 'Cluster Analysis'
      ]),
      all: null
    };
    let selectedDomain = _appMode === 'simple' ? 'social' : 'all';
    let procedureSearch = '';

    if (_appMode === 'pro') {
      const searchBox = el('div', { class:'pro-procedure-search' },
        el('label', {}, isId ? 'Cari prosedur' : 'Search procedures'),
        el('input', { type:'search', placeholder:isId?'Contoh: regresi, korelasi, reliabilitas…':'Example: regression, correlation, reliability…', 'aria-label':isId?'Cari prosedur analisis':'Search analysis procedures' })
      );
      const searchInput = searchBox.querySelector('input');
      searchInput.addEventListener('input', () => { procedureSearch = searchInput.value.trim().toLowerCase(); renderDomainCatalog(); });
      wrap.appendChild(searchBox);
    }

    const domainIntro = el('div', { class: 'recommendation-intro' });
    const domainTabs = el('div', { class: 'recommendation-tabs', role: 'tablist', 'aria-label': 'Analysis recommendations' });
    const domainContent = el('div', { class: 'recommendation-content' });
    const domainOptions = [
      { key: 'social', label: isId ? 'Analisis Sosial' : 'Social Analysis', note: isId ? 'Untuk penelitian sosiologi, survei masyarakat, perilaku, hubungan sosial, dan evaluasi program.' : 'For sociology research, community surveys, behavior, social relationships, and program evaluation.' },
      { key: 'business', label: isId ? 'Analisis Bisnis' : 'Business Analysis', note: isId ? 'Untuk perusahaan, pelanggan, penjualan, segmentasi pasar, kinerja, dan pengambilan keputusan.' : 'For companies, customers, sales, market segmentation, performance, and decision-making.' },
      { key: 'all', label: isId ? 'Semua Prosedur' : 'All Procedures', note: isId ? 'Lihat seluruh prosedur statistik yang tersedia di SOCIOSTAT.' : 'Browse every statistical procedure available in SOCIOSTAT.' }
    ];

    function renderDomainCatalog() {
      const active = domainOptions.find(item => item.key === selectedDomain) || domainOptions[0];
      domainIntro.innerHTML = '';
      domainIntro.append(
        el('div', { class: 'recommendation-kicker' }, isId ? 'REKOMENDASI ANALISIS' : 'RECOMMENDED ANALYSIS'),
        el('h3', {}, active.label),
        el('p', {}, active.note)
      );
      domainContent.innerHTML = '';

      const sections = CATALOG
        .filter(section => !domainSections[selectedDomain] || domainSections[selectedDomain].has(section.title))
        .map(section => {
          let items = section.items.slice();
          if (_appMode === 'simple') items = items.filter(item => item.badge !== 'advanced');
          if (_appMode === 'pro' && procedureSearch) {
            items = items.filter(item => {
              const searchText = (section.title + ' ' + item.label + ' ' + item.desc + ' ' +
                showProcedureLabel(section.title) + ' ' + showProcedureLabel(item.label) + ' ' +
                showProcedureDescription(item.desc)).toLowerCase();
              return searchText.includes(procedureSearch);
            });
          }
          return { title: section.title, items };
        })
        .filter(section => section.items.length);
      if (!sections.length) {
        domainContent.appendChild(el('div', { class:'formula-empty' }, isId ? 'Tidak ada prosedur yang cocok. Coba kata kunci lain atau pilih Semua Prosedur.' : 'No procedures match. Try another keyword or choose All Procedures.'));
        return;
      }
      sections.forEach(sec => {
        domainContent.appendChild(el('div', { class: 'analyze-section-header' }, showProcedureLabel(sec.title)));
        const grid = el('div', { class: 'analyze-grid' });
        sec.items.forEach(item => {
          const card = el('button', { type: 'button', class: 'analyze-card', onclick: item.fn },
            el('div', { class: 'analyze-card-title' }, showProcedureLabel(item.label)),
            el('div', { class: 'analyze-card-desc' }, showProcedureDescription(item.desc)),
            el('div', { class: 'analyze-card-badge',
              style: { background: badgeColor[item.badge] || '#f3f4f6', color: badgeText[item.badge] || '#374151' } },
              isId
                ? (item.badge === 'beginner' ? 'Dasar' : item.badge === 'intermediate' ? 'Menengah' : 'Lanjutan')
                : (item.badge === 'beginner' ? 'Beginner' : item.badge === 'intermediate' ? 'Intermediate' : 'Advanced'))
          );
          grid.appendChild(card);
        });
        domainContent.appendChild(grid);
      });
    }

    domainOptions.forEach(option => {
      const tab = el('button', {
        type: 'button',
        class: 'recommendation-tab' + (option.key === selectedDomain ? ' active' : ''),
        role: 'tab',
        'aria-selected': option.key === selectedDomain ? 'true' : 'false',
        onclick: () => {
          selectedDomain = option.key;
          $$('.recommendation-tab').forEach(btn => {
            const isActive = btn.dataset.domain === selectedDomain;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
          });
          renderDomainCatalog();
        }
      }, option.label);
      tab.dataset.domain = option.key;
      domainTabs.appendChild(tab);
    });

    if (_appMode === 'simple') {
      const guideNote = el('div', { class:'simple-mode-footnote' },
        isId
          ? 'Simple menampilkan prosedur inti dan panduan pemilihan metode. Beralih ke Pro untuk membuka seluruh prosedur lanjutan dan pencarian langsung.'
          : 'Simple shows core procedures and method-selection guidance. Switch to Pro to access the full catalogue and direct search.'
      );
      wrap.append(guideNote);
    }
    wrap.append(domainTabs, domainIntro, domainContent);
    renderDomainCatalog();

    ws.appendChild(wrap);
  }

  function _buildAuthorCredit(isId) {
    return el('footer', {
      class: 'home-author-credit',
      'aria-label': isId ? 'Informasi pembuat SOCIOSTAT' : 'SOCIOSTAT creator information'
    },
      el('span', { class: 'home-author-name' },
        isId ? 'Dibuat oleh Bimo Cahyo Ramadhan' : 'Created by Bimo Cahyo Ramadhan'
      ),
      el('nav', {
        class: 'home-author-links',
        'aria-label': isId ? 'Tautan kontak pembuat' : 'Creator contact links'
      },
        el('a', {
          href: 'https://www.linkedin.com/in/bicara',
          target: '_blank',
          rel: 'noopener noreferrer'
        }, 'LinkedIn'),
        el('a', {
          href: 'https://www.instagram.com/bimocahyor/',
          target: '_blank',
          rel: 'noopener noreferrer'
        }, 'Instagram'),
        el('a', {
          href: 'mailto:bimocahyor01@gmail.com'
        }, 'Email')
      )
    );
  }

  function renderHome(container) {
    const ws = container || document.getElementById('workspace-content') || document.getElementById('workspace');
    if (!ws) return;
    ws.innerHTML = '';
    const isId = I18N.getLang() === 'id';

    const screen = el('div', { class: 'home-screen home-landing' });
    const inner = el('div', { class: 'home-landing-inner' });
    const tagline = el('h1', { class: 'home-dynamic-tagline' },
      isId ? 'Data tertata. Analisis terarah. Temuan bermakna.' : 'Organized data. Focused analysis. Meaningful findings.');
    if (typeof HomeTagline !== 'undefined') {
      const savedOutputs = typeof Output !== 'undefined' && Output.getOutputs ? Output.getOutputs() : [];
      const currentProject = AppState.get('currentProject');
      const hasPriorAnalysis = savedOutputs.length > 0 ||
        !!(currentProject && Array.isArray(currentProject.outputs) && currentProject.outputs.length > 0);
      HomeTagline.mount(tagline, isId, hasPriorAnalysis);
    }
    const intro = el('section', { class: 'home-intro' },
      el('div', { class: 'home-overline' }, isId ? 'WORKBENCH ANALISIS STATISTIK' : 'STATISTICAL ANALYSIS WORKBENCH'),
      tagline,
      el('p', {}, isId
        ? 'Impor dan rapikan dataset, periksa kualitasnya, pilih metode statistik yang sesuai, lalu pahami hasilnya dalam satu ruang kerja.'
        : 'Import and prepare datasets, check data quality, choose suitable statistical methods, and understand results in one workspace.')
    );
    inner.appendChild(intro);

    const actions = el('section', { class: 'home-action-grid', 'aria-label': isId ? 'Mulai proyek' : 'Start a project' });
    const actionItems = [
      { icon: '＋', title: isId ? 'Proyek Baru' : 'New Project', desc: isId ? 'Buat ruang kerja baru untuk penelitian atau analisis.' : 'Create a new workspace for a research or analysis project.', action: () => Project.newProject(), primary: true },
      { icon: '▤', title: isId ? 'Tambahkan Data' : 'Add Data', desc: isId ? 'Impor data dari CSV atau Excel untuk mulai bekerja.' : 'Import data from CSV or Excel to get started.', action: () => openImportFile() },
      { icon: '↗', title: isId ? 'Buka File Proyek' : 'Open Project File', desc: isId ? 'Lanjutkan pekerjaan dari file proyek SOCIOSTAT.' : 'Continue working from a SOCIOSTAT project file.', action: () => openProjectImport() }
    ];
    actionItems.forEach(item => {
      actions.appendChild(el('button', {
        type: 'button',
        class: 'home-action-card' + (item.primary ? ' primary' : ''),
        onclick: item.action
      },
        el('span', { class: 'home-action-icon', 'aria-hidden': 'true' }, item.icon),
        el('span', { class: 'home-action-copy' },
          el('strong', {}, item.title),
          el('small', {}, item.desc)
        ),
        el('span', { class: 'home-action-arrow', 'aria-hidden': 'true' }, '→')
      ));
    });
    inner.appendChild(actions);

    const recoveryArea = el('section', { class: 'home-recovery-section', id: 'home-recovery-area' });
    Project.getRecoveryCandidates().then(candidates => {
      if (!screen.isConnected || !candidates.length) return;
      recoveryArea.appendChild(el('div', { class:'home-recovery-heading' },
        el('strong', {}, isId ? 'Draf yang belum selesai' : 'Unfinished recovery drafts'),
        el('span', {}, isId ? 'SOCIOSTAT menemukan perubahan yang belum masuk ke versi proyek terakhir.' : 'SOCIOSTAT found changes not included in the last saved project version.')
      ));
      candidates.forEach(candidate => {
        const card = el('article', { class:'home-recovery-card' },
          el('div', { class:'home-recovery-copy' },
            el('strong', {}, candidate.projectName),
            el('small', {}, (isId ? 'Draf pemulihan · ' : 'Recovery draft · ') + (candidate.capturedAt ? fmtDate(candidate.capturedAt) : '—'))
          ),
          el('div', { class:'home-recovery-actions' },
            el('button', { type:'button', class:'home-recovery-restore', onclick:async () => {
              try { await Project.restoreRecovery(candidate.projectId); }
              catch(error) { notify((isId?'Pemulihan gagal: ':'Recovery failed: ')+error.message,'error'); }
            }}, isId ? 'Pulihkan' : 'Restore'),
            el('button', { type:'button', class:'home-recovery-discard', onclick:async () => {
              if (!confirm(isId ? 'Buang draf pemulihan ini? Proyek tersimpan tidak akan berubah.' : 'Discard this recovery draft? The saved project will remain unchanged.')) return;
              await Project.discardRecovery(candidate.projectId);
              card.remove();
              if (!recoveryArea.querySelector('.home-recovery-card')) recoveryArea.remove();
            }}, isId ? 'Buang draf' : 'Discard')
          )
        );
        recoveryArea.appendChild(card);
      });
      inner.insertBefore(recoveryArea, learningSection);
    }).catch(error => console.warn('[SOCIOSTAT] Recovery check failed:', error));

    const learningSection = el('section', { class: 'home-learning-section', 'aria-label': isId ? 'Perangkat statistik' : 'Statistical tools' });
    const learningGrid = el('div', { class: 'home-learning-grid' });
    learningGrid.append(
      el('article', { class: 'home-learning-card' },
        el('div', { class: 'home-learning-icon', 'aria-hidden': 'true' }, 'ƒx'),
        el('div', { class: 'home-learning-copy' },
          el('div', { class: 'home-overline' }, isId ? 'PERANGKAT PEMBELAJARAN STATISTIK' : 'STATISTICS LEARNING TOOLS'),
          el('h2', {}, isId ? 'Rumus & Kalkulator Statistik' : 'Statistics Formula & Calculator'),
          el('p', {}, isId ? 'Pelajari rumus, masukkan angka langsung pada simbol, lihat langkah perhitungan, dan pahami batas penggunaan metode.' : 'Learn formulas, enter values directly into symbols, see calculation steps, and understand each method’s limitations.')
        ),
        el('button', { type:'button', class:'home-learning-button', onclick:()=>navigate('formulas') }, isId ? 'Buka kalkulator →' : 'Open calculator →')
      ),
      el('article', { class: 'home-learning-card' },
        el('div', { class: 'home-learning-icon home-sample-size-icon', 'aria-hidden': 'true' }, '∑'),
        el('div', { class: 'home-learning-copy' },
          el('div', { class: 'home-overline' }, isId ? 'PERENCANAAN UKURAN SAMPEL' : 'RESEARCH SAMPLE PLANNING'),
          el('h2', {}, 'Sample Size & Power'),
          el('p', {}, isId ? 'Rencanakan jumlah sampel, tentukan target statistical power, dan perkirakan kebutuhan responden.' : 'Plan the required sample size, set a target statistical power, and estimate recruitment needs.')
        ),
        el('button', { type:'button', class:'home-learning-button home-sample-size-button', onclick:()=>navigate('sample-size') }, isId ? 'Buka perencanaan →' : 'Open sample planner →')
      )
    );
    learningSection.appendChild(learningGrid);
    const secondaryTools = el('div', { class:'home-secondary-tools' },
      el('button', { type:'button', class:'home-library-link', onclick:()=>navigate('data-library') },
        isId ? '▤ Jelajahi Pustaka Data & Contoh Riset →' : '▤ Explore Data Library & Research Examples →'),
      el('button', { type:'button', class:'home-advisor-link', onclick:()=>ResearchGuide.open() },
        isId ? '✦ Ceritakan penelitian dan temukan analisis yang sesuai' : '✦ Describe your research and find a suitable analysis')
    );
    learningSection.appendChild(secondaryTools);

    const projectSection = el('section', { class: 'home-project-section' });
    projectSection.appendChild(el('div', { class: 'home-section-heading' },
      el('div', {},
        el('div', { class: 'home-overline' }, isId ? 'RUANG KERJA ANDA' : 'YOUR WORKSPACE'),
        el('h2', {}, isId ? 'Proyek Terakhir' : 'Recent Projects')
      ),
      el('button', { type: 'button', class: 'home-secondary-btn', onclick: () => openProjectImport() }, isId ? 'Impor file proyek' : 'Import project file')
    ));
    const recentArea = el('div', { class: 'home-project-grid', id: 'recent-projects-area' },
      el('div', { class: 'home-project-loading' }, isId ? 'Memuat daftar proyek…' : 'Loading recent projects…')
    );
    projectSection.appendChild(recentArea);
    inner.append(learningSection, projectSection, _buildAuthorCredit(isId));

    screen.appendChild(inner);
    ws.appendChild(screen);

    DB.listProjects().then(projects => {
      if (!recentArea.isConnected) return;
      recentArea.innerHTML = '';
      const ordered = (projects || []).slice().sort((a, b) =>
        new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
      );
      if (!ordered.length) {
        recentArea.appendChild(el('div', { class: 'home-empty-state' },
          el('div', { class: 'home-empty-icon' }, '▱'),
          el('strong', {}, isId ? 'Belum ada proyek tersimpan' : 'No saved projects yet'),
          el('p', {}, isId ? 'Buat proyek baru atau impor data untuk memulai. Proyek Anda akan muncul di area ini.' : 'Create a new project or import data to get started. Your projects will appear here.')
        ));
        return;
      }

      ordered.slice(0, 12).forEach(p => {
        const datasets = Array.isArray(p.datasets) ? p.datasets : [];
        const card = el('article', { class: 'home-project-card' });
        const head = el('div', { class: 'home-project-card-head' },
          el('div', { class: 'home-project-file-icon' }, '▤'),
          el('div', { class: 'home-project-card-title' },
            el('strong', {}, p.name || 'Untitled project'),
            el('span', {}, (datasets.length || 0) + ' ' + (isId ? 'dataset' : 'dataset' + (datasets.length === 1 ? '' : 's')))
          )
        );
        card.appendChild(head);
        card.appendChild(el('div', { class: 'home-project-meta' }, (isId ? 'Diperbarui ' : 'Updated ') + fmtDate(p.updatedAt || p.createdAt)));
        const datasetNames = datasets.slice(0, 2).map(ds => ds.name || 'Dataset').join(' · ');
        if (datasetNames) card.appendChild(el('div', { class: 'home-project-datasets' }, datasetNames));

        const controls = el('div', { class: 'home-project-actions' },
          el('button', { type: 'button', class: 'home-open-project', onclick: () => Project.openProject(p.id) }, isId ? 'Buka proyek' : 'Open project'),
          el('button', { type: 'button', class: 'home-project-more', title: isId ? 'Ubah nama proyek' : 'Rename project', onclick: async () => {
            const nextName = prompt(isId ? 'Nama proyek baru:' : 'New project name:', p.name || '');
            if (nextName && nextName.trim()) {
              await Project.renameProject(p.id, nextName.trim());
              renderHome(ws);
            }
          }}, isId ? 'Ubah nama' : 'Rename'),
          el('button', { type: 'button', class: 'home-project-more', title: isId ? 'Duplikasi proyek' : 'Duplicate project', onclick: async () => {
            await Project.duplicateProject(p.id);
            renderHome(ws);
          }}, isId ? 'Duplikasi' : 'Duplicate'),
          el('button', { type: 'button', class: 'home-project-more danger', title: isId ? 'Hapus proyek' : 'Delete project', onclick: async () => {
            if (!confirm(I18N.t('deleteProjectConfirm', p.name))) return;
            await Project.deleteProject(p.id);
            renderHome(ws);
          }}, isId ? 'Hapus' : 'Delete')
        );
        card.append(head, controls);
        recentArea.appendChild(card);
      });
    }).catch(error => {
      if (!recentArea.isConnected) return;
      recentArea.innerHTML = '';
      recentArea.appendChild(el('div', { class: 'home-empty-state' },
        el('strong', {}, isId ? 'Daftar proyek tidak dapat dimuat' : 'Could not load projects'),
        el('p', {}, error && error.message ? error.message : (isId ? 'Terjadi kesalahan saat membaca penyimpanan lokal.' : 'An error occurred while reading local storage.'))
      ));
    });
  }

  function renderSettings(container) {
    container.innerHTML = '';
    const wrap = el('div', { class: 'settings-workspace' });
    wrap.appendChild(el('h2', { style: { marginBottom: '20px' } }, `⚙ ${I18N.t('settingsTitle')}`));

    // Mode
    wrap.appendChild(el('div', { class: 'settings-section' },
      el('h4', {}, I18N.t('modeLabel')),
      el('div', { class: 'settings-row' },
        el('label', {}, I18N.t('simpleModeDesc')),
        el('button', { class: `btn btn-sm${_appMode === 'simple' ? ' btn-primary' : ''}`,
          onclick: () => setMode('simple') }, _appMode === 'simple' ? '✓ Active' : 'Switch')
      ),
      el('div', { class: 'settings-row' },
        el('label', {}, I18N.t('proModeDesc')),
        el('button', { class: `btn btn-sm${_appMode === 'pro' ? ' btn-primary' : ''}`,
          onclick: () => setMode('pro') }, _appMode === 'pro' ? '✓ Active' : 'Switch')
      )
    ));

    // Language
    const langSec = el('div', { class: 'settings-section' },
      el('h4', {}, I18N.t('languageLabel'))
    );
    const langToggle = el('div', { class: 'lang-toggle' });
    ['en','id'].forEach(code => {
      const label = code === 'en' ? '🇬🇧 English' : '🇮🇩 Bahasa Indonesia';
      const btn = el('button', {
        class: `lang-btn${I18N.getLang() === code ? ' active' : ''}`,
        onclick: () => {
          I18N.setLang(code);
          notify(code === 'id' ? 'Bahasa diubah ke Indonesia' : 'Language set to English', 'success');
          navigate('settings');
        }
      }, label);
      langToggle.appendChild(btn);
    });
    langSec.appendChild(langToggle);
    wrap.appendChild(langSec);

    // Storage Manager — local storage, persistence and restore points.
    const storageSec = el('div', { class:'settings-section storage-manager', id:'storage-section' },
      el('h4', {}, I18N.getLang()==='id' ? 'Penyimpanan & Cadangan Lokal' : 'Local Storage & Backups'),
      el('p', { class:'muted small' }, I18N.getLang()==='id'
        ? 'Proyek disimpan di browser perangkat ini. Unduh cadangan berkala untuk memindahkan atau mengamankan pekerjaan.'
        : 'Projects are stored in this browser on this device. Download backups regularly to move or protect your work.'),
      el('div', { class:'storage-stats', id:'storage-stats' }),
      el('div', { class:'storage-quota-panel', id:'storage-quota-panel' },
        el('span', {}, I18N.getLang()==='id' ? 'Memeriksa kapasitas penyimpanan…' : 'Checking storage capacity…')
      ),
      el('div', { class:'storage-actions' },
        el('button', { class:'btn btn-sm btn-secondary', type:'button', onclick:async () => {
          try { await Project.exportAllProjects(); }
          catch(error) { notify((I18N.getLang()==='id'?'Cadangan gagal: ':'Backup failed: ')+error.message,'error'); }
        }}, I18N.getLang()==='id' ? 'Unduh semua proyek' : 'Download all projects'),
        el('button', { class:'btn btn-sm btn-secondary', type:'button', onclick:() => openProjectImport() },
          I18N.getLang()==='id' ? 'Pulihkan dari file' : 'Restore from file'),
        el('button', { class:'btn btn-sm btn-secondary', type:'button', onclick:async () => {
          try {
            const result = await Project.requestPersistentStorage();
            notify(result.persisted
              ? (I18N.getLang()==='id'?'Browser memberikan perlindungan penyimpanan persisten.':'The browser granted persistent storage.')
              : (I18N.getLang()==='id'?'Browser tidak memberikan jaminan penyimpanan persisten.':'The browser did not grant persistent storage.'),
              result.persisted?'success':'warning');
            navigate('settings');
          } catch(error) { notify((I18N.getLang()==='id'?'Permintaan penyimpanan gagal: ':'Storage request failed: ')+error.message,'error'); }
        }}, I18N.getLang()==='id' ? 'Lindungi penyimpanan browser' : 'Protect browser storage'),
        el('button', { class:'btn btn-sm btn-danger', type:'button', onclick:async () => {
          if (!confirm(I18N.t('clearAllConfirm'))) return;
          await Project.clearAllProjects();
          navigate('settings');
        }}, I18N.t('clearAllProjectsBtn'))
      ),
      el('div', { class:'storage-backup-history', id:'storage-backup-history' })
    );
    wrap.appendChild(storageSec);

    function formatStorageBytes(bytes) {
      if (!Number.isFinite(bytes) || bytes < 0) return '—';
      if (bytes < 1024) return bytes + ' B';
      const units=['KB','MB','GB','TB']; let value=bytes/1024,index=0;
      while(value>=1024&&index<units.length-1){value/=1024;index++;}
      return value.toFixed(value>=100?0:value>=10?1:2)+' '+units[index];
    }

    Promise.all([Project.getStorageDiagnostics(),DB.listProjects()]).then(([info]) => {
      const stats=storageSec.querySelector('#storage-stats');
      const quota=storageSec.querySelector('#storage-quota-panel');
      const history=storageSec.querySelector('#storage-backup-history');
      if(!stats||!quota||!history)return;
      stats.innerHTML='';
      [
        [I18N.getLang()==='id'?'Proyek':'Projects',info.projects],
        [I18N.getLang()==='id'?'Dataset':'Datasets',info.datasets],
        [I18N.getLang()==='id'?'Hasil':'Outputs',info.outputs],
        [I18N.getLang()==='id'?'Versi cadangan':'Backup versions',info.backups]
      ].forEach(([label,value])=>stats.appendChild(el('div',{class:'storage-stat'},
        el('div',{class:'storage-stat-num'},String(value)),
        el('div',{class:'storage-stat-label'},label)
      )));
      quota.innerHTML='';
      const usage=info.usage==null?'—':formatStorageBytes(info.usage);
      const limit=info.quota==null?(I18N.getLang()==='id'?'Tidak dilaporkan browser':'Not reported by browser'):formatStorageBytes(info.quota);
      const percent=info.usage!=null&&info.quota>0?Math.min(100,info.usage/info.quota*100):null;
      quota.appendChild(el('div',{class:'storage-quota-head'},
        el('strong',{},I18N.getLang()==='id'?'Penggunaan penyimpanan browser':'Browser storage usage'),
        el('span',{},usage+' / '+limit)
      ));
      if(percent!=null)quota.appendChild(el('div',{class:'storage-quota-track'},
        el('span',{style:{width:percent.toFixed(1)+'%'}})
      ));
      quota.appendChild(el('p',{class:'storage-quota-note'},
        (info.persisted===true
          ? (I18N.getLang()==='id'?'Penyimpanan persisten aktif.':'Persistent storage is enabled.')
          : info.persisted===false
            ? (I18N.getLang()==='id'?'Browser belum memberikan penyimpanan persisten. Gunakan tombol perlindungan bila tersedia.':'Persistent storage has not been granted. Use the protection button if available.')
            : (I18N.getLang()==='id'?'Status penyimpanan persisten tidak tersedia.':'Persistent storage status is unavailable.'))
        +' '+(I18N.getLang()==='id'?'Kuota merupakan perkiraan browser, bukan jaminan kapasitas.':'Quota is a browser estimate, not a guaranteed capacity.')
      ));
      const active=AppState.get('currentProject');
      history.innerHTML='';
      history.appendChild(el('h4',{},I18N.getLang()==='id'?'Riwayat versi proyek aktif':'Active project version history'));
      if(!active)history.appendChild(el('p',{class:'muted small'},I18N.getLang()==='id'?'Buka proyek untuk melihat versi lokal sebelumnya.':'Open a project to view local previous versions.'));
      else Project.listBackups(active.id).then(backups=>{
        if(!history.isConnected)return;
        const list=el('div',{class:'storage-backup-list'});
        if(!backups.length)list.appendChild(el('p',{class:'muted small'},I18N.getLang()==='id'
          ?'Belum ada versi lama. Versi dibuat otomatis saat proyek berubah dan tersimpan.'
          :'No previous versions yet. Versions are created automatically when a changed project is saved.'));
        backups.forEach(backup=>{
          list.appendChild(el('div',{class:'storage-backup-row'},
            el('div',{class:'storage-backup-copy'},
              el('strong',{},fmtDate(backup.createdAt)),
              el('small',{},backup.source==='before-restore'
                ? (I18N.getLang()==='id'?'Versi sebelum pemulihan':'Version before restore')
                : (I18N.getLang()==='id'?'Simpan otomatis':'Automatic version'))
            ),
            el('div',{class:'storage-backup-controls'},
              el('button',{class:'btn btn-sm btn-secondary',type:'button',onclick:async()=>{
                if(!confirm(I18N.getLang()==='id'?'Pulihkan versi ini? Versi sekarang akan dipertahankan sebagai cadangan bila memungkinkan.':'Restore this version? The current version will be preserved as a backup when possible.'))return;
                try{await Project.restoreBackup(backup.id);navigate('settings');}
                catch(error){notify((I18N.getLang()==='id'?'Pemulihan gagal: ':'Restore failed: ')+error.message,'error');}
              }},I18N.getLang()==='id'?'Pulihkan':'Restore'),
              el('button',{class:'btn btn-sm btn-secondary',type:'button',onclick:async()=>{
                await Project.deleteBackup(backup.id);navigate('settings');
              }},I18N.getLang()==='id'?'Hapus':'Delete')
            )
          ));
        });
        history.appendChild(list);
      }).catch(error=>history.appendChild(el('p',{class:'muted small'},error.message)));
    }).catch(error=>{
      const quota=storageSec.querySelector('#storage-quota-panel');
      if(quota)quota.textContent=(I18N.getLang()==='id'?'Informasi penyimpanan tidak dapat dibaca: ':'Storage information unavailable: ')+error.message;
    });

    // Project
    wrap.appendChild(el('div', { class: 'settings-section' },
      el('h4', {}, I18N.t('projectLabel')),
      el('div', { class: 'form-row' },
        el('button', { class: 'btn btn-sm btn-secondary', onclick: () => Project.exportProject() }, I18N.t('exportProjectBtn')),
        el('button', { class: 'btn btn-sm btn-secondary', onclick: () => openProjectImport() }, I18N.t('importProjectBtn'))
      )
    ));

    // Data
    wrap.appendChild(el('div', { class: 'settings-section' },
      el('h4', {}, 'Data'),
      el('div', { class: 'form-row' },
        el('button', { class: 'btn btn-sm btn-secondary', onclick: () => exportDataCSV() }, I18N.t('exportCsvBtn')),
        el('button', { class: 'btn btn-sm btn-secondary', onclick: () => exportDataXLSX() }, I18N.t('exportXlsxBtn'))
      )
    ));

    // Tour
    wrap.appendChild(el('div', { class: 'settings-section' },
      el('h4', {}, 'Help & Tour'),
      el('div', { class: 'form-row' },
        el('button', { class: 'btn btn-sm btn-secondary', onclick: () => OnboardingTour.start() }, I18N.t('tourBtn')),
        el('button', { class: 'btn btn-sm btn-secondary', onclick: () => {
          localStorage.removeItem('sociostat_toured');
          notify(I18N.t('tourReset'), 'info');
        }}, I18N.t('resetTourBtn'))
      )
    ));

    // System Status
    const statusSec = el('div', { class: 'settings-section' }, el('h4', {}, '🔧 System Status'));
    function renderLibStatusRows() {
      statusSec.querySelectorAll('.lib-status-row').forEach(r => r.remove());
      const libs = [
        { key: 'jstat',      label: 'Statistics (jStat)',  icon: '📐' },
        { key: 'papaparse',  label: 'CSV (PapaParse)',     icon: '📄' },
        { key: 'xlsx',       label: 'Excel (XLSX)',        icon: '📊' },
        { key: 'echarts',    label: 'Charts (ECharts)',    icon: '📈' },
        { key: 'jspdf',      label: 'PDF (jsPDF)',         icon: '🖨️'  },
      ];
      libs.forEach(lib => {
        const info = LibraryLoader.status(lib.key);
        const badgeCls = info.state === 'ready' ? 'splash-badge-ok' : info.state === 'loading' ? 'splash-badge-loading' : 'splash-badge-fail';
        const badgeTxt = info.state === 'ready' ? 'Ready' : info.state === 'loading' ? 'Loading…' : 'Unavailable';
        const row = el('div', { class: 'settings-row lib-status-row', style: { alignItems: 'center' } },
          el('span', { style: { marginRight: '6px' } }, lib.icon),
          el('label', { style: { flex: '1' } }, lib.label),
          el('span', { class: `splash-status-badge ${badgeCls}`, style: { marginRight: '8px' } }, badgeTxt),
          info.state !== 'ready'
            ? el('button', { class: 'btn btn-sm', onclick: () => {
                LibraryLoader.retry(lib.key).then(() => renderLibStatusRows()).catch(() => renderLibStatusRows());
              }}, 'Retry')
            : el('span', {})
        );
        statusSec.appendChild(row);
      });
    }
    renderLibStatusRows();
    wrap.appendChild(statusSec);

    // Developer Diagnostics
    const devSec = el('div', { class: 'settings-section' });
    devSec.appendChild(el('h4', {}, '🔬 Developer Diagnostics'));
    devSec.appendChild(el('p', { class: 'muted small' }, 'Trace the data pipeline to diagnose N=0 issues. Results print to the browser console (F12) and appear below.'));

    const diagOutput = el('div', {
      style: {
        fontFamily: 'monospace', fontSize: '11px', background: '#1e1e2e', color: '#cdd6f4',
        borderRadius: '8px', padding: '12px', marginTop: '10px', maxHeight: '400px',
        overflowY: 'auto', whiteSpace: 'pre', display: 'none', lineHeight: '1.5'
      }
    });

    function showDiagResult(text) {
      diagOutput.style.display = '';
      diagOutput.textContent = text;
    }

    // Row 1: Self-test + active dataset
    const row1 = el('div', { class: 'form-row', style: { flexWrap: 'wrap', gap: '8px' } });

    row1.appendChild(el('button', {
      class: 'btn btn-sm btn-primary',
      onclick: () => {
        const r = DataPipelineInspector.printSelfTest();
        const lines = ['╔══ PIPELINE SELF-TEST ══╗'];
        Object.entries(r).forEach(([k, v]) => {
          if (k === '_summary') return;
          lines.push(`[${v.pass ? 'PASS' : 'FAIL'}] ${k}: ${v.detail}`);
        });
        lines.push('');
        lines.push(`CONCLUSION: ${r._summary.conclusion}`);
        showDiagResult(lines.join('\n'));
      }
    }, '▶ Run Pipeline Self-Test'));

    row1.appendChild(el('button', {
      class: 'btn btn-sm',
      onclick: () => {
        const ds = AppState.get('activeDataset');
        if (!ds) { showDiagResult('No active dataset loaded. Import a CSV first.'); return; }
        const text = DataPipelineInspector.printInspect(ds);
        showDiagResult(text);
      }
    }, '🔍 Inspect Active Dataset'));

    row1.appendChild(el('button', {
      class: 'btn btn-sm',
      onclick: () => {
        const ds = AppState.get('activeDataset');
        if (!ds) { showDiagResult('No active dataset.'); return; }
        // Show first 3 raw case objects
        const cases3 = ds.cases.slice(0, 3);
        const lines = ['=== FIRST 3 RAW CASE OBJECTS ==='];
        cases3.forEach((row, i) => { lines.push(`Case[${i}]: ${JSON.stringify(row)}`); });
        lines.push('');
        lines.push('=== VARIABLE METADATA ===');
        ds.variables.forEach(v => {
          lines.push(`  ${v.name} | type:${v.type} | level:${v.measurementLevel} | missing:${JSON.stringify(v.missingValues||[])}`);
        });
        console.log(lines.join('\n'));
        showDiagResult(lines.join('\n'));
      }
    }, '📋 Show Raw Cases'));

    row1.appendChild(el('button', {
      class: 'btn btn-sm',
      onclick: () => {
        const ds = AppState.get('activeDataset');
        if (!ds) { showDiagResult('No active dataset.'); return; }
        const firstNumVar = ds.variables.find(v => v.type === 'numeric');
        if (!firstNumVar) { showDiagResult('No numeric variable found.'); return; }
        try {
          const resolved = Stats.resolveDataset(ds, [firstNumVar.name], {});
          const lines = [
            `=== RESOLVE TRACE: ${firstNumVar.name} ===`,
            `Metadata: FOUND (type=${firstNumVar.type}, level=${firstNumVar.measurementLevel})`,
            `Cases total: ${ds.cases.length}`,
            `Raw col length: ${resolved.data[firstNumVar.name]?.length ?? 'N/A'}`,
            `Resolved N (after listwise): ${resolved.n}`,
            `Active filter: ${ds.activeFilter || 'NONE'}`,
            `Weight: ${ds.weightVariable || 'NONE'}`,
            `Warnings: ${resolved.warnings.join('; ') || 'none'}`,
            '',
            `First 5 resolved values: ${JSON.stringify((resolved.data[firstNumVar.name] || []).slice(0, 5))}`,
          ];
          // Also show first 5 raw values from cases
          const raw5 = ds.cases.slice(0, 5).map(row => row[firstNumVar.name]);
          lines.push(`First 5 raw case values: ${JSON.stringify(raw5)}`);
          lines.push(`typeof first raw: ${typeof raw5[0]}`);
          console.log(lines.join('\n'));
          showDiagResult(lines.join('\n'));
        } catch (e) {
          showDiagResult(`resolveDataset threw: ${e.message}\n${e.stack || ''}`);
        }
      }
    }, '⚙ Trace resolveDataset'));

    devSec.appendChild(row1);
    devSec.appendChild(diagOutput);
    wrap.appendChild(devSec);

    // About
    wrap.appendChild(el('div', { class: 'settings-section' },
      el('h4', {}, I18N.t('aboutLabel')),
      el('p', { class: 'muted text-sm' }, 'SOCIOSTAT — Statistical Analysis Workbench'),
      el('p', { class: 'muted text-sm' }, I18N.t('version')),
      el('p', { class: 'muted text-sm' }, I18N.t('disclaimer'))
    ));

    container.appendChild(wrap);
  }

  function renderHelpModule(container) {
    container.innerHTML = '';
    const HELP = [
      { section: 'Getting Started', items: [
        { title: 'What is SOCIOSTAT?', content: '<h2>What is SOCIOSTAT?</h2><p>SOCIOSTAT is a web-based statistical analysis workbench inspired by the workflow of professional statistical software. It runs entirely in your browser — no installation, no server required.</p><p>It supports the full research workflow: data import → variable metadata → transformation → analysis → output → interpretation → report.</p>' },
        { title: 'Importing Data', content: '<h2>Importing Data</h2><p>SOCIOSTAT supports CSV and XLSX files. Use the <strong>📥 Import</strong> button in the topbar to open the Import Wizard.</p><h3>Import Wizard Steps</h3><ul><li><strong>Upload</strong> — drag and drop or select your file</li><li><strong>Preview</strong> — see detected columns and sample rows</li><li><strong>Types</strong> — confirm or correct data types</li><li><strong>Missing values</strong> — define how missing data is coded</li><li><strong>Measurement levels</strong> — set Nominal, Ordinal, or Scale for each variable</li><li><strong>Confirm</strong> — import into your active project</li></ul>' },
        { title: 'Simple vs Pro Mode', content: '<h2>Simple vs Pro Mode</h2><p><strong>Simple Mode (🎓)</strong> — designed for beginners and students. Shows explanations, guided analysis, and contextual hints throughout the interface.</p><p><strong>Pro Mode (⚡)</strong> — direct access to all procedures without guidance. Recommended for researchers familiar with statistical methods.</p><p>Switch modes at any time using the toggle in the topbar or via Settings.</p>' },
      ]},
      { section: 'Measurement Levels', items: [
        { title: 'Nominal', content: '<h2>Nominal Variables</h2><p>Nominal variables represent categories without any natural order. The numbers are just labels.</p><h3>Examples</h3><ul><li>Gender: 1 = Male, 2 = Female, 3 = Other</li><li>Region: 1 = Urban, 2 = Suburban, 3 = Rural</li><li>Religion, ethnicity, political party</li></ul><h3>Appropriate analyses</h3><ul><li>Frequencies</li><li>Crosstabs + Chi-Square</li><li>Mode</li></ul><div class="help-example-box"><strong>Research example:</strong> "Is there a difference in political party preference between urban and rural residents?" → Crosstabs with Chi-Square.</div>' },
        { title: 'Ordinal', content: '<h2>Ordinal Variables</h2><p>Ordinal variables have a meaningful order, but the intervals between values are not necessarily equal.</p><h3>Examples</h3><ul><li>Education level: 1 = Primary, 2 = Secondary, 3 = Tertiary</li><li>Likert scale: 1 = Strongly Disagree … 5 = Strongly Agree</li><li>Socioeconomic class: Low, Middle, High</li></ul><h3>Appropriate analyses</h3><ul><li>Frequencies, crosstabs</li><li>Spearman or Kendall correlation</li><li>Mann-Whitney U, Kruskal-Wallis</li></ul><div class="help-example-box"><strong>Note:</strong> Many researchers treat 5-point or 7-point Likert scales as approximately continuous (Scale) for practical reasons, but the ordinal approach is more conservative.</div>' },
        { title: 'Scale', content: '<h2>Scale (Continuous) Variables</h2><p>Scale variables have equal intervals between values and can be meaningfully added, subtracted, and averaged.</p><h3>Examples</h3><ul><li>Age, income, temperature, test scores</li><li>Composite index scores (e.g. social trust score)</li></ul><h3>Appropriate analyses</h3><ul><li>Mean, SD, variance</li><li>Pearson correlation</li><li>T-tests, ANOVA</li><li>Linear regression</li></ul>' },
      ]},
      { section: 'Statistical Tests', items: [
        { title: 'Choosing the Right Test', content: '<h2>Choosing the Right Test</h2><p>Use <strong>🔬 Guided Analysis</strong> on the Home screen or Analyze module to get recommendations.</p><h3>Quick decision guide</h3><ul><li><strong>Describe data</strong> → Frequencies, Descriptives</li><li><strong>Two categorical variables</strong> → Crosstabs + Chi-Square</li><li><strong>Two scale variables</strong> → Pearson Correlation</li><li><strong>Compare 2 independent groups (scale outcome)</strong> → Independent T-Test</li><li><strong>Compare 3+ groups</strong> → One-Way ANOVA</li><li><strong>Predict continuous outcome</strong> → Linear Regression</li><li><strong>Predict binary outcome</strong> → Logistic Regression</li><li><strong>Scale reliability</strong> → Reliability Analysis (Cronbach\'s α)</li></ul>' },
        { title: 'p-value and Significance', content: '<h2>Understanding p-values</h2><p>The p-value is the probability of observing a result as extreme as yours (or more) if the null hypothesis were true.</p><p>p < .05 is commonly used as a threshold for "statistical significance", but this does NOT mean:</p><ul><li>The result is important or large</li><li>The effect is real with certainty</li><li>The relationship is causal</li></ul><p>Always report effect sizes alongside p-values. Always consider sample size and research design.</p><div class="help-example-box"><strong>Caution:</strong> p < .05 with N = 10,000 may reflect a trivially small effect. p = .08 with N = 20 may reflect a meaningful but underpowered effect.</div>' },
        { title: 'Effect Sizes', content: '<h2>Effect Sizes</h2><p>Effect sizes measure the magnitude of an effect independently of sample size.</p><ul><li><strong>Cohen\'s d</strong> (T-test): Small = 0.2, Medium = 0.5, Large = 0.8</li><li><strong>r</strong> (Correlation): Small = 0.1, Medium = 0.3, Large = 0.5</li><li><strong>η² (eta squared)</strong> (ANOVA): Small = .01, Medium = .06, Large = .14</li><li><strong>R²</strong> (Regression): proportion of variance explained</li></ul><p>Effect sizes are arguably more informative than p-values for practical and substantive interpretation.</p>' },
      ]},
      { section: 'Sociology Research', items: [
        { title: 'Likert Scale Analysis', content: '<h2>Analyzing Likert Scales</h2><p>Likert scales (e.g. 1–5 Strongly Disagree to Strongly Agree) are common in social science surveys.</p><h3>Steps</h3><ol><li>Define value labels in Variable View (1 = Strongly Disagree, etc.)</li><li>Check internal consistency with Reliability Analysis (Cronbach\'s α)</li><li>Create a composite score with Compute Variable (average of items)</li><li>Use the composite as a Scale variable in further analyses</li></ol><div class="help-example-box"><strong>Example:</strong> Social trust scale with 5 items → α = .82 (Good) → compute trust_index = mean of items → use in correlation with political participation.</div>' },
        { title: 'Survey Data Workflow', content: '<h2>Survey Data Workflow</h2><ol><li>Import CSV from survey export</li><li>Define variable labels and value labels in Variable View</li><li>Define missing values (e.g. 99 = refused, 98 = don\'t know)</li><li>Set measurement levels (nominal for categorical, ordinal/scale for Likert)</li><li>Check missing data patterns</li><li>Recode reverse-scored items if needed</li><li>Compute composite scale scores</li><li>Run reliability analysis on scales</li><li>Run descriptive statistics for the sample profile</li><li>Run inferential analyses based on research questions</li></ol>' },
      ]},
    ];

    const helpWrap = el('div', { class: 'help-workspace' });
    const helpSide = el('div', { class: 'help-sidebar' });
    const helpContent = el('div', { class: 'help-content', id: 'help-content' });

    let _activeItem = HELP[0].items[0];

    function showHelp(item) {
      _activeItem = item;
      helpContent.innerHTML = item.content;
      $$('.help-sidebar-item').forEach(i => i.classList.remove('active'));
      const matching = Array.from(helpSide.querySelectorAll('.help-sidebar-item')).find(i => i.dataset.title === item.title);
      if (matching) matching.classList.add('active');
    }

    HELP.forEach(sec => {
      helpSide.appendChild(el('div', { class: 'help-sidebar-section' }, sec.section));
      sec.items.forEach(item => {
        const sideItem = el('div', {
          class: 'help-sidebar-item' + (item === _activeItem ? ' active' : ''),
          onclick: () => showHelp(item)
        }, item.title);
        sideItem.dataset.title = item.title;
        helpSide.appendChild(sideItem);
      });
    });

    showHelp(_activeItem);
    helpWrap.append(helpSide, helpContent);
    container.appendChild(helpWrap);
  }

  function openImportFile() {
    const inp = el('input', { type: 'file', accept: '.csv,.xlsx,.xls' });
    inp.onchange = e => {
      const file = e.target.files[0];
      if (!file) return;
      ImportWizard.open(file, dataset => {
        Project.loadDatasetIntoApp(dataset);
        History.addEntry({ type: 'import', name: dataset.name, cases: dataset.cases.length, timestamp: new Date().toISOString() });
      });
    };
    inp.click();
  }

  function openProjectImport() {
    const inp = el('input', { type: 'file', accept: '.json,application/json' });
    inp.onchange = e => { const file = e.target.files[0]; if (file) Project.importProject(file).catch(() => {}); };
    inp.click();
  }

  function exportDataCSV() {
    const ds = AppState.get('activeDataset');
    if (!ds) { notify('No dataset loaded', 'warning'); return; }
    const headers = ds.variables.map(v => v.name);
    const rows = ds.cases.map(c => headers.map(h => c[h] ?? ''));
    const csv = [headers.join(','), ...rows.map(r => r.map(v => typeof v === 'string' && v.includes(',') ? `"${v}"` : v).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `${ds.name}.csv` });
    a.click();
  }

  function exportDataXLSX() {
    const ds = AppState.get('activeDataset');
    if (!ds) { notify('No dataset loaded', 'warning'); return; }
    if (typeof XLSX === 'undefined') { notify('Excel export unavailable — library not loaded. Retry from Settings → System Status.', 'error'); return; }
    const headers = ds.variables.map(v => v.name);
    const rows = ds.cases.map(c => headers.map(h => c[h] ?? null));
    const ws2 = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws2, 'Data');
    XLSX.writeFile(wb, `${ds.name}.xlsx`);
  }

  function updateStatusBar() {
    const sb = document.getElementById('statusbar');
    if (!sb) return;
    const ds = AppState.get('activeDataset');
    if (!ds) {
      sb.innerHTML = '<span class="status-item">No dataset loaded</span>';
      return;
    }
    // Actual cases = rows with at least one non-missing registered value.
    // This excludes untouched visual placeholder rows.
    const actualCases = (typeof AnalysisEligibility !== 'undefined')
      ? AnalysisEligibility.getActualCaseCount(ds)
      : ds.cases.length;
    const filterCases = ds.activeFilter
      ? Transform.applyFilter(ds.cases, ds.activeFilter, ds.variables).length
      : actualCases;

    sb.innerHTML = '';
    const items = [
      `Dataset: ${ds.name}`,
      `Cases: ${filterCases}${ds.activeFilter ? ` (of ${actualCases} filtered)` : ''}`,
      `Variables: ${ds.variables.length}`,
      ds.activeFilter ? `Filter: ${ds.activeFilter.slice(0, 30)}` : null,
      ds.weightVariable ? `Weight: ${ds.weightVariable}` : null,
      ds.splitVariables && ds.splitVariables.length ? `Split: ${ds.splitVariables.join(', ')}` : null
    ].filter(Boolean);
    items.forEach(i => sb.appendChild(el('span', { class: 'status-item' }, i)));
  }

  function updateTopbarLang() {
    const bid = document.getElementById('lang-btn-id');
    const ben = document.getElementById('lang-btn-en');
    if (bid) bid.classList.toggle('active', I18N.getLang() === 'id');
    if (ben) ben.classList.toggle('active', I18N.getLang() === 'en');
  }

  function updateTitleBar() {
    const proj = AppState.get('currentProject');
    const titleEl = document.getElementById('topbar-title');
    if (titleEl) {
      titleEl.innerHTML = '';
      titleEl.appendChild(el('span', {}, proj ? proj.name + (Project.isDirty() ? ' *' : '') : 'Statistical Analysis Workbench'));
    }
  }

  function getCurrentModule() { return _currentModule; }

  return {
    init, navigate, renderDataModule, updateStatusBar, updateNavigation, updateTitleBar,
    getCurrentModule, setMode, setDataSubview, triggerImport,
    exportDataCSV, exportDataXLSX, updateTopbarLang
  };
})();

/* ══════════════════════════════════════════════════════════════════
   SECTION 19: LIBRARY LOADER + BOOTSTRAP
   Loads optional CDN libraries asynchronously.
   Core application starts immediately — never waits for optional libs.
   ══════════════════════════════════════════════════════════════════ */

const LibraryLoader = (() => {
  const LIBS = {
    jstat: {
      url: 'https://cdnjs.cloudflare.com/ajax/libs/jstat/1.9.6/jstat.min.js',
      global: 'jStat', timeout: 8000
    },
    papaparse: {
      url: 'https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js',
      global: 'Papa', timeout: 8000
    },
    xlsx: {
      url: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
      global: 'XLSX', timeout: 10000
    },
    echarts: {
      url: 'https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js',
      global: 'echarts', timeout: 10000
    },
    jspdf: {
      url: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
      global: 'jspdf', timeout: 10000
    },
    jspdf_autotable: {
      url: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.6.0/jspdf.plugin.autotable.min.js',
      global: null, timeout: 8000, dependsOn: 'jspdf'
    },
  };

  // state: 'idle' | 'loading' | 'ready' | 'failed'
  const _state = {};
  const _callbacks = {};

  Object.keys(LIBS).forEach(k => { _state[k] = 'idle'; _callbacks[k] = []; });

  function status(key) {
    return { state: _state[key] || 'idle' };
  }

  function load(key) {
    const def = LIBS[key];
    if (!def) return Promise.resolve();

    // If already ready, resolve immediately
    if (_state[key] === 'ready') return Promise.resolve();

    // If loading, return a promise that resolves/rejects when done
    if (_state[key] === 'loading') {
      return new Promise((res, rej) => { _callbacks[key].push({ res, rej }); });
    }

    _state[key] = 'loading';

    // If depends on another lib, load that first
    const parentLoad = def.dependsOn ? load(def.dependsOn) : Promise.resolve();

    return parentLoad.then(() => new Promise((res, rej) => {
      _callbacks[key].push({ res, rej });

      // Check if already in DOM (e.g. duplicate call)
      if (def.global && typeof window[def.global] !== 'undefined') {
        _state[key] = 'ready';
        _drain(key, true);
        return;
      }

      const script = document.createElement('script');
      script.src = def.url;
      script.async = true;

      const timer = setTimeout(() => {
        script.onload = script.onerror = null;
        _state[key] = 'failed';
        console.warn(`[LibraryLoader] ${key} timed out after ${def.timeout}ms`);
        _drain(key, false, new Error(`${key} load timeout`));
      }, def.timeout);

      script.onload = () => {
        clearTimeout(timer);
        _state[key] = 'ready';
        console.log(`[LibraryLoader] ${key} ready`);
        _drain(key, true);
      };

      script.onerror = () => {
        clearTimeout(timer);
        _state[key] = 'failed';
        console.warn(`[LibraryLoader] ${key} failed to load`);
        _drain(key, false, new Error(`${key} failed to load`));
      };

      document.head.appendChild(script);
    })).catch(err => {
      _state[key] = 'failed';
      console.warn(`[LibraryLoader] ${key} dependency failed:`, err);
    });
  }

  function retry(key) {
    if (_state[key] === 'loading') return new Promise((res, rej) => { _callbacks[key].push({ res, rej }); });
    _state[key] = 'idle';
    // Remove existing script tag to force reload
    const existing = document.head.querySelector(`script[src="${LIBS[key]?.url}"]`);
    if (existing) existing.remove();
    return load(key);
  }

  function _drain(key, ok, err) {
    const cbs = _callbacks[key].splice(0);
    cbs.forEach(cb => ok ? cb.res() : cb.rej(err));
  }

  function loadAll() {
    return Promise.allSettled(
      Object.keys(LIBS).filter(k => !LIBS[k].dependsOn).map(k => load(k))
    );
  }

  return { load, loadAll, retry, status };
})();

/* ── Fault-tolerant Splash ───────────────────────────────────────── */
(function bootSplash() {
  const CORE_TIMEOUT_MS = 5000; // max wait before forcing app open
  const OPTIONAL_LIBS = ['jstat', 'papaparse', 'xlsx', 'echarts', 'jspdf', 'jspdf_autotable'];

  const splashSub    = document.getElementById('splash-sub');
  const splashStatus = document.getElementById('splash-status');
  const splashSpin   = document.getElementById('splash-spinner');
  const splashActs   = document.getElementById('splash-actions');

  function updateSplashStatus() {
    if (!splashStatus) return;
    const libs = [
      { key: 'jstat',     label: 'Statistics engine' },
      { key: 'papaparse', label: 'CSV library' },
      { key: 'xlsx',      label: 'Excel library' },
      { key: 'echarts',   label: 'Charts library' },
      { key: 'jspdf',     label: 'PDF library' },
    ];
    splashStatus.innerHTML = '';
    splashStatus.classList.add('visible');
    libs.forEach(lib => {
      const s = LibraryLoader.status(lib.key).state;
      const icon = s === 'ready' ? '✓' : s === 'failed' ? '⚠' : '⏳';
      const badge = s === 'ready' ? 'splash-badge-ok' : s === 'failed' ? 'splash-badge-fail' : 'splash-badge-loading';
      const badgeTxt = s === 'ready' ? 'Ready' : s === 'failed' ? 'Unavailable' : 'Loading…';
      const row = document.createElement('div');
      row.className = 'splash-status-row';
      row.innerHTML = `<span class="splash-status-icon">${icon}</span>` +
        `<span class="splash-status-label">${lib.label}</span>` +
        `<span class="splash-status-badge ${badge}">${badgeTxt}</span>`;
      splashStatus.appendChild(row);
    });
  }

  function launchApp() {
    DB.init().then(() => App.init()).catch(err => {
      console.error('[SOCIOSTAT] DB init failed, running without persistence:', err);
      App.init();
    });

    // Expose diagnostic helpers to the browser console so developers can run:
    //   DataIntegrity.inspect(AppState.get('activeDataset'))
    //   SS.ds()          → get active dataset
    //   SS.check()       → run integrity check on active dataset
    //   SS.inspect()     → print detailed report to console
    window.DataIntegrity = DataIntegrity;
    window.DataTypeConverter = DataTypeConverter;
    window.SS = {
      ds:      ()  => AppState.get('activeDataset'),
      check:   ()  => DataIntegrity.check(AppState.get('activeDataset')),
      inspect: ()  => DataIntegrity.inspect(AppState.get('activeDataset')),
      migrate: ()  => {
        const ds = AppState.get('activeDataset');
        if (!ds) { console.log('No active dataset'); return; }
        const r = DataIntegrity.migrateSchema(ds);
        console.log('Migration result:', r);
        return r;
      },
      resolve: (varNames) => {
        const ds = AppState.get('activeDataset');
        if (!ds) { console.log('No active dataset'); return; }
        return Stats.resolveDataset(ds, varNames || ds.variables.slice(0,3).map(v=>v.name));
      },
      parse: (val) => DataTypeConverter.parseSemanticNumber(val),
      convert: (varName, targetType, onInvalid) => {
        const ds = AppState.get('activeDataset');
        if (!ds) { console.log('No active dataset'); return; }
        const r = DataTypeConverter.convertVariable(ds, varName, targetType, onInvalid || 'missing');
        console.log('Conversion result:', r);
        return r;
      },
      preview: (varName, targetType) => {
        const ds = AppState.get('activeDataset');
        if (!ds) { console.log('No active dataset'); return; }
        return DataTypeConverter.previewConversion(ds, varName, targetType);
      },
    };
    console.log('[SOCIOSTAT] Developer tools: SS.inspect(), SS.check(), SS.ds(), SS.resolve(["var"]), SS.parse(val), SS.convert("var","numeric"), SS.preview("var","numeric")');
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (splashSub) splashSub.textContent = 'Starting workspace…';

    // Start loading all optional libraries in parallel
    OPTIONAL_LIBS.forEach(k => LibraryLoader.load(k));

    let _launched = false;
    let _pollTimer = null;
    let _forceTimer = null;

    function launch() {
      if (_launched) return;
      _launched = true;
      clearTimeout(_pollTimer);
      clearTimeout(_forceTimer);
      launchApp();
    }

    // Begin polling — update status display and launch when all settled
    function pollStatus() {
      updateSplashStatus();
      const allDone = OPTIONAL_LIBS.every(k => {
        const s = LibraryLoader.status(k).state;
        return s === 'ready' || s === 'failed';
      });
      if (!allDone) {
        _pollTimer = setTimeout(pollStatus, 300);
      } else {
        launch();
      }
    }

    // Hard deadline: open the core workspace even if optional CDNs are still loading.
    // Individual tools report unavailable dependencies and can be retried independently.
    _forceTimer = setTimeout(() => {
      if (_launched) return;
      updateSplashStatus();
      if (splashSub) splashSub.textContent = 'Starting with available tools…';
      launch();
    }, CORE_TIMEOUT_MS);

    // Start polling immediately
    pollStatus();
  });
})();
