/* SOCIOSTAT landing-page microcopy rotation.
 * A line stays visible for 30 minutes, then fades gently to the next line.
 * A completed analysis advances the line on the next visit to the home screen.
 */
const HomeTagline = (() => {
  const STATE_KEY = 'sociostat_home_tagline_state_v1';
  const ANALYSIS_KEY = 'sociostat_last_analysis_completed_at';
  const ROTATE_AFTER_MS = 30 * 60 * 1000;
  let _timer = null;
  let _activeElement = null;

  const copy = isId => isId ? [
    'Data tertata. Analisis terarah. Temuan bermakna.',
    'Siapkan data, pilih metode, pahami hasil.',
    'Dari data mentah menuju temuan yang dapat dijelaskan.',
    'Satu ruang kerja untuk data, metode, dan hasil penelitian.',
    'Uji data dengan tepat. Tafsirkan hasil dengan cermat.'
  ] : [
    'Organized data. Focused analysis. Meaningful findings.',
    'Prepare data, choose methods, understand results.',
    'Turn raw data into findings you can explain.',
    'One workspace for research data, methods, and results.',
    'Analyze carefully. Interpret results with confidence.'
  ];

  function readNumber(key) {
    try {
      const value = Number(localStorage.getItem(key));
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch (_) {
      return 0;
    }
  }

  function readState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) return null;
      const state = JSON.parse(raw);
      if (!state || !Number.isInteger(state.index) || !Number.isFinite(state.changedAt)) return null;
      return state;
    } catch (_) {
      return null;
    }
  }

  function writeState(state) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  function markAnalysisCompleted() {
    try {
      const previous = readNumber(ANALYSIS_KEY);
      localStorage.setItem(ANALYSIS_KEY, String(Math.max(Date.now(), previous + 1)));
    } catch (_) {}
  }

  function mount(element, isId, hasPriorAnalysis) {
    if (!element) return;
    if (_timer) clearTimeout(_timer);
    _timer = null;
    _activeElement = element;

    const messages = copy(!!isId);
    const now = Date.now();
    const completedAt = readNumber(ANALYSIS_KEY);
    let state = readState();

    if (!state) {
      state = {
        index: hasPriorAnalysis ? 1 : 0,
        changedAt: now,
        lastAnalysisAtSeen: completedAt
      };
    } else {
      state.index = ((state.index % messages.length) + messages.length) % messages.length;
      if (completedAt > Number(state.lastAnalysisAtSeen || 0)) {
        state.index = (state.index + 1) % messages.length;
        state.changedAt = now;
        state.lastAnalysisAtSeen = completedAt;
      } else if (now - state.changedAt >= ROTATE_AFTER_MS) {
        const elapsedIntervals = Math.floor((now - state.changedAt) / ROTATE_AFTER_MS);
        state.index = (state.index + elapsedIntervals) % messages.length;
        state.changedAt += elapsedIntervals * ROTATE_AFTER_MS;
      }
    }

    writeState(state);
    element.textContent = messages[state.index];

    const transitionTo = nextIndex => {
      if (_activeElement !== element || element.isConnected === false) return;
      element.classList.add('home-tagline-switching');
      setTimeout(() => {
        if (_activeElement !== element || element.isConnected === false) return;
        element.textContent = messages[nextIndex];
        element.classList.remove('home-tagline-switching');
      }, 150);
    };

    const scheduleNext = () => {
      if (_activeElement !== element) return;
      const remaining = Math.max(1000, ROTATE_AFTER_MS - (Date.now() - state.changedAt));
      _timer = setTimeout(() => {
        if (_activeElement !== element || element.isConnected === false) return;
        state.index = (state.index + 1) % messages.length;
        state.changedAt = Date.now();
        writeState(state);
        transitionTo(state.index);
        scheduleNext();
      }, remaining);
    };

    scheduleNext();
  }

  function unmount(element) {
    if (element && _activeElement !== element) return;
    if (_timer) clearTimeout(_timer);
    _timer = null;
    _activeElement = null;
  }

  return { mount, unmount, markAnalysisCompleted };
})();
