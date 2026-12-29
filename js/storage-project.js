const DB = (() => {
  let _db = null;
  let _opening = null;
  const DB_NAME = 'sociostat_v1';
  const DB_VERSION = 1;

  function invalidate(db) {
    if (!db || _db === db) _db = null;
  }

  function isClosingConnectionError(error) {
    const message = String(error?.message || '');
    return error?.name === 'InvalidStateError' ||
      /database connection is closing|connection is closing|database connection.*closed/i.test(message);
  }

  function bindConnectionLifecycle(db) {
    db.onversionchange = () => {
      // Release this connection so a newer application version or another tab
      // can complete its database upgrade. The next operation will reconnect.
      try { db.close(); } catch (_) {}
      invalidate(db);
    };
    const onClose = () => invalidate(db);
    if (typeof db.addEventListener === 'function') {
      db.addEventListener('close', onClose);
    } else {
      db.onclose = onClose;
    }
  }

  function open() {
    if (_db) return Promise.resolve(_db);
    if (_opening) return _opening;

    _opening = new Promise((resolve, reject) => {
      let request;
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (error) {
        _opening = null;
        reject(error);
        return;
      }

      request.onupgradeneeded = event => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('datasets')) {
          const ds = db.createObjectStore('datasets', { keyPath: 'id' });
          ds.createIndex('projectId', 'projectId', { unique: false });
        }
        if (!db.objectStoreNames.contains('outputs')) {
          const out = db.createObjectStore('outputs', { keyPath: 'id' });
          out.createIndex('projectId', 'projectId', { unique: false });
        }
      };

      request.onsuccess = event => {
        const db = event.target.result;
        _db = db;
        bindConnectionLifecycle(db);
        _opening = null;
        resolve(db);
      };

      request.onerror = event => {
        const error = event.target.error || new Error('Unable to open the local project database.');
        _opening = null;
        reject(error);
      };
    });

    return _opening;
  }

  async function tx(store, mode, fn) {
    // A cached IDBDatabase may already be closing (for example after a
    // versionchange in another tab). A transaction-creation failure is safe
    // to retry because no request has been submitted yet.
    for (let attempt = 0; attempt < 2; attempt++) {
      const db = await open();
      try {
        return await new Promise((resolve, reject) => {
          let transaction;
          let request;
          try {
            transaction = db.transaction(store, mode);
          } catch (error) {
            const retryableError = new Error(error?.message || 'The database connection is unavailable.');
            retryableError.name = error?.name || 'InvalidStateError';
            retryableError.sociostatSafeToRetry = true;
            retryableError.cause = error;
            reject(retryableError);
            return;
          }
          try {
            request = fn(transaction.objectStore(store));
          } catch (error) {
            reject(error);
            return;
          }

          let result;
          let settled = false;
          const fail = error => {
            if (settled) return;
            settled = true;
            reject(error || new Error('The database transaction failed.'));
          };

          request.onsuccess = event => { result = event.target.result; };
          request.onerror = event => {
            // Let the transaction finish aborting before rejecting. This also
            // preserves the transaction's own error when it is available.
            request._sociostatError = event.target.error;
          };
          transaction.oncomplete = () => {
            if (settled) return;
            settled = true;
            resolve(result);
          };
          transaction.onerror = event => fail(
            transaction.error || request._sociostatError || event.target?.error
          );
          transaction.onabort = event => fail(
            transaction.error || request._sociostatError || event.target?.error
          );
        });
      } catch (error) {
        if (attempt === 0 && error?.sociostatSafeToRetry && isClosingConnectionError(error)) {
          invalidate(db);
          continue;
        }
        throw error;
      }
    }
    throw new Error('Unable to reconnect to the local project database.');
  }

  return {
    init: () => open(),
    saveProject: project => tx('projects', 'readwrite', store => store.put(project)),
    loadProject: id => tx('projects', 'readonly', store => store.get(id)),
    getProject: id => tx('projects', 'readonly', store => store.get(id)),
    listProjects: () => tx('projects', 'readonly', store => store.getAll()),
    getAllProjects: () => tx('projects', 'readonly', store => store.getAll()),
    deleteProject: id => tx('projects', 'readwrite', store => store.delete(id)),
    saveDataset: dataset => tx('datasets', 'readwrite', store => store.put(dataset)),
    getDataset: id => tx('datasets', 'readonly', store => store.get(id)),
    deleteDataset: id => tx('datasets', 'readwrite', store => store.delete(id)),
    getDatasetsForProject: projectId => tx('datasets', 'readonly',
      store => store.index('projectId').getAll(projectId)),
    saveOutput: output => tx('outputs', 'readwrite', store => store.put(output)),
    getOutputsForProject: projectId => tx('outputs', 'readonly',
      store => store.index('projectId').getAll(projectId))
  };
})();
/* ══════════════════════════════════════════════════════════════════
   SECTION 4: STATISTICAL ENGINE (CLIENT-SIDE)
   All computations performed in JavaScript.
   No values are fabricated or hard-coded.
   ══════════════════════════════════════════════════════════════════ */


const Project = (() => {
  let _dirty = false;
  let _autosaveTimer = null;

  function newProject() {
    const name = prompt('Project name:', 'New Project');
    if (!name) return;
    const proj = {
      id: uuid(),
      name,
      description: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      datasets: [],
      activeDatasetId: null,
      outputs: [],
      history: [],
      reportDrafts: [],
      syntaxHistory: [],
      aiConversations: []
    };
    AppState.set('currentProject', proj);
    AppState.set('activeDataset', null);
    Output.setOutputs([]);
    History.setEntries([]);
    _dirty = false;
    App.navigate('data');
    notify(`Project "${name}" created`, 'success');
    DB.saveProject(proj).catch(error => {
      console.error('[SOCIOSTAT] Initial project save failed:', error);
      notify('Project was created, but the first save failed: ' + error.message, 'error');
    });
  }

  function saveProject() {
    const proj = AppState.get('currentProject');
    if (!proj) { notify('No project to save', 'warning'); return; }
    proj.updatedAt = new Date().toISOString();
    // Sync dataset
    const ds = AppState.get('activeDataset');
    if (ds) {
      const idx = proj.datasets.findIndex(d => d.id === ds.id);
      if (idx >= 0) proj.datasets[idx] = ds;
      else proj.datasets.push(ds);
      proj.activeDatasetId = ds.id;
    }
    proj.outputs = Output.getOutputs();
    proj.history = History.getEntries();
    return DB.saveProject(proj).then(() => {
      _dirty = false;
      notify('Project saved', 'success');
      App.updateTitleBar();
      return true;
    }).catch(error => {
      _dirty = true;
      App.updateTitleBar();
      console.error('[SOCIOSTAT] Project save failed:', error);
      notify('Project save failed: ' + error.message, 'error');
      return false;
    });
  }

  function markDirty() {
    _dirty = true;
    App.updateTitleBar();
    clearTimeout(_autosaveTimer);
    _autosaveTimer = setTimeout(() => saveProject(), 5000);
  }

  function isDirty() { return _dirty; }

  async function openProject(projId) {
    const proj = await DB.loadProject(projId);
    if (!proj) { notify('Project not found', 'error'); return; }

    // Migrate all datasets in the project that have schema version < 2
    // (i.e., were created before the canonical key schema was enforced).
    if (typeof DataIntegrity !== 'undefined' && Array.isArray(proj.datasets)) {
      proj.datasets.forEach(ds => {
        const needsMigration = !ds.metadata?.schemaVersion || ds.metadata.schemaVersion < 2;
        if (needsMigration) {
          const integrity = DataIntegrity.check(ds);
          if (!integrity.ok) {
            const mig = DataIntegrity.migrateSchema(ds);
            if (mig.migrated) {
              console.warn(`[Project] Migrated dataset "${ds.name}":`, mig.changes);
              markDirty();
            }
          }
          ds.metadata = ds.metadata || {};
          ds.metadata.schemaVersion = 2;
        }
      });
    }

    AppState.set('currentProject', proj);
    const ds = proj.datasets.find(d => d.id === proj.activeDatasetId) || proj.datasets[0] || null;
    AppState.set('activeDataset', ds);
    if (proj.outputs) Output.setOutputs(proj.outputs);
    if (proj.history) History.setEntries(proj.history);
    _dirty = false;
    App.navigate('data');
    notify(`Opened project: ${proj.name}`, 'success');
    App.updateTitleBar();
    App.updateStatusBar();
  }

  async function loadProjectList() {
    return DB.listProjects();
  }

  function exportProject() {
    const proj = AppState.get('currentProject');
    if (!proj) { notify('No project to export', 'warning'); return; }
    const ds = AppState.get('activeDataset');
    if (ds) {
      const idx = proj.datasets.findIndex(d => d.id === ds.id);
      if (idx >= 0) proj.datasets[idx] = ds; else proj.datasets.push(ds);
    }
    proj.outputs = Output.getOutputs();
    const blob = new Blob([JSON.stringify(proj, null, 2)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `${proj.name}.sociostat.json` });
    a.click();
  }

  function importProject(file) {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const proj = JSON.parse(e.target.result);
        if (!proj.id || !proj.datasets) throw new Error('Invalid project file');
        proj.id = uuid(); // new ID to avoid collision
        DB.saveProject(proj).then(() => openProject(proj.id));
      } catch (err) {
        notify('Import error: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
  }

  function loadDatasetIntoApp(dataset) {
    const proj = AppState.get('currentProject');
    if (!proj) {
      // Create a default project if none
      const p = {
        id: uuid(), name: dataset.name || 'Untitled Project',
        description: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        datasets: [dataset], activeDatasetId: dataset.id,
        outputs: [], history: [], reportDrafts: [], syntaxHistory: [], aiConversations: []
      };
      AppState.set('currentProject', p);
      DB.saveProject(p);
    } else {
      proj.datasets = Array.isArray(proj.datasets) ? proj.datasets : [];
      if (!Array.isArray(proj.reportDrafts)) proj.reportDrafts = [];
      const idx = proj.datasets.findIndex(d => d.id === dataset.id);
      if (idx >= 0) proj.datasets[idx] = dataset; else proj.datasets.push(dataset);
      proj.activeDatasetId = dataset.id;
    }
    AppState.set('activeDataset', dataset);
    markDirty();
    App.navigate('data');
    App.updateStatusBar();
    notify(`Dataset "${dataset.name}" loaded (${dataset.cases.length} cases, ${dataset.variables.length} variables)`, 'success');
  }

  async function deleteProject(projId) {
    const currentProj = AppState.get('currentProject');
    await DB.deleteProject(projId);
    // If the deleted project was the active one, clear it
    if (currentProj && currentProj.id === projId) {
      AppState.set('currentProject', null);
      AppState.set('activeDataset', null);
      Output.setOutputs([]);
      History.setEntries([]);
      _dirty = false;
      App.updateTitleBar();
      App.updateStatusBar();
    }
    notify(I18N.t('projectDeleted', projId), 'success');
  }

  async function renameProject(projId, newName) {
    const proj = await DB.loadProject(projId);
    if (!proj) return;
    proj.name = newName;
    proj.updatedAt = new Date().toISOString();
    await DB.saveProject(proj);
    const current = AppState.get('currentProject');
    if (current && current.id === projId) {
      current.name = newName;
      App.updateTitleBar();
    }
    notify(`Renamed to "${newName}"`, 'success');
  }

  async function duplicateProject(projId) {
    const proj = await DB.loadProject(projId);
    if (!proj) return;
    const copy = JSON.parse(JSON.stringify(proj));
    copy.id = uuid();
    copy.name = proj.name + ' (Copy)';
    copy.createdAt = new Date().toISOString();
    copy.updatedAt = new Date().toISOString();
    // Assign new IDs to datasets
    copy.datasets = (copy.datasets || []).map(d => ({ ...d, id: uuid() }));
    if (copy.datasets.length) copy.activeDatasetId = copy.datasets[0].id;
    await DB.saveProject(copy);
    notify(`Duplicated as "${copy.name}"`, 'success');
    return copy;
  }

  async function closeProject() {
    clearTimeout(_autosaveTimer);
    const proj = AppState.get('currentProject');
    if (proj) {
      proj.datasets = Array.isArray(proj.datasets) ? proj.datasets : [];
      const ds = AppState.get('activeDataset');
      if (ds) {
        const idx = proj.datasets.findIndex(item => item.id === ds.id);
        if (idx >= 0) proj.datasets[idx] = ds;
        else proj.datasets.push(ds);
        proj.activeDatasetId = ds.id;
      }
      proj.updatedAt = new Date().toISOString();
      proj.outputs = Output.getOutputs();
      proj.history = History.getEntries();
      await DB.saveProject(proj);
    }
    _dirty = false;
    AppState.set('activeDataset', null);
    AppState.set('currentProject', null);
    Output.setOutputs([]);
    History.setEntries([]);
    App.updateTitleBar();
    App.updateStatusBar();
  }

  async function clearAllProjects() {
    const projects = await DB.listProjects();
    for (const p of projects) await DB.deleteProject(p.id);
    AppState.set('currentProject', null);
    AppState.set('activeDataset', null);
    Output.setOutputs([]);
    History.setEntries([]);
    _dirty = false;
    App.updateTitleBar();
    App.updateStatusBar();
    notify('All projects cleared.', 'info');
  }

  return { newProject, saveProject, markDirty, isDirty, openProject, closeProject, loadProjectList, exportProject, importProject, loadDatasetIntoApp, deleteProject, renameProject, duplicateProject, clearAllProjects };
})();

/* ══════════════════════════════════════════════════════════════════
   SECTION 14: AI ASSISTANT
   ══════════════════════════════════════════════════════════════════ */

