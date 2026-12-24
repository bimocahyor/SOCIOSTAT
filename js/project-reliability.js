/* SOCIOSTAT Project Reliability — local recovery, versioned backups and storage diagnostics. */
const ProjectRecovery = (() => {
  const DB_NAME = 'sociostat_reliability_v1';
  const DB_VERSION = 1;
  let _db = null;
  let _opening = null;

  function open() {
    if (_db) return Promise.resolve(_db);
    if (_opening) return _opening;
    if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB is not available in this browser.'));
    _opening = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = event => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('recovery')) db.createObjectStore('recovery', { keyPath: 'projectId' });
        if (!db.objectStoreNames.contains('backups')) {
          const store = db.createObjectStore('backups', { keyPath: 'id' });
          store.createIndex('projectId', 'projectId', { unique: false });
        }
      };
      request.onsuccess = event => {
        _db = event.target.result;
        _db.onversionchange = () => { _db.close(); _db = null; };
        resolve(_db);
      };
      request.onerror = () => reject(request.error || new Error('Could not open local recovery storage.'));
      request.onblocked = () => reject(new Error('Recovery storage is blocked by another SOCIOSTAT tab. Close the other tab and retry.'));
    }).then(db => { _opening = null; return db; }).catch(error => { _opening = null; throw error; });
    return _opening;
  }

  async function request(storeName, mode, operation) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      let req;
      try { req = operation(tx.objectStore(storeName)); }
      catch (error) { reject(error); return; }
      let result;
      if (req && 'onsuccess' in req) {
        req.onsuccess = () => { result = req.result; };
        req.onerror = () => reject(req.error || tx.error || new Error('Local storage request failed.'));
      }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error('Local storage transaction failed.'));
      tx.onabort = () => reject(tx.error || new Error('Local storage transaction was aborted.'));
    });
  }

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function validateProject(project) {
    const errors = [];
    if (!project || typeof project !== 'object' || Array.isArray(project)) errors.push('Project content must be a JSON object.');
    else {
      if (typeof project.id !== 'string' || !project.id.trim()) errors.push('Project ID is missing.');
      if (typeof project.name !== 'string' || !project.name.trim()) errors.push('Project name is missing.');
      if (!Array.isArray(project.datasets)) errors.push('Project datasets must be an array.');
      else project.datasets.forEach((dataset, index) => {
        if (!dataset || typeof dataset !== 'object') errors.push('Dataset ' + (index + 1) + ' is invalid.');
        else {
          if (!Array.isArray(dataset.variables)) errors.push('Dataset ' + (index + 1) + ' has no valid variable list.');
          if (!Array.isArray(dataset.cases)) errors.push('Dataset ' + (index + 1) + ' has no valid case list.');
        }
      });
    }
    return { valid: errors.length === 0, errors };
  }

  function parseImportPayload(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('The selected file is not a valid SOCIOSTAT project.');
    let projects;
    if (payload.format === 'sociostat-archive') {
      if (payload.schemaVersion !== 1 || !Array.isArray(payload.projects)) throw new Error('The SOCIOSTAT archive format is not supported.');
      projects = payload.projects;
    } else if (payload.format === 'sociostat-project') {
      if (payload.schemaVersion !== 1 || !payload.project) throw new Error('The SOCIOSTAT project format is not supported.');
      projects = [payload.project];
    } else {
      // Legacy project JSON files remain importable.
      projects = [payload];
    }
    if (!projects.length) throw new Error('The backup file does not contain any projects.');
    projects.forEach((project, index) => {
      const validation = validateProject(project);
      if (!validation.valid) throw new Error('Project ' + (index + 1) + ': ' + validation.errors.join(' '));
    });
    return { projects, isArchive: payload.format === 'sociostat-archive' };
  }

  function prepareImportedProject(source) {
    const project = clone(source);
    const originalProjectId = project.id;
    project.id = uuid();
    const idMap = new Map();
    project.datasets = (project.datasets || []).map(dataset => {
      const copy = { ...dataset };
      const originalId = copy.id;
      copy.id = uuid();
      if (originalId) idMap.set(originalId, copy.id);
      return copy;
    });
    project.activeDatasetId = idMap.get(project.activeDatasetId) || (project.datasets[0] && project.datasets[0].id) || null;
    project.createdAt = new Date().toISOString();
    project.updatedAt = project.createdAt;
    project.importedFrom = { projectId: originalProjectId, importedAt: project.createdAt };
    return project;
  }

  function contentSignature(project) {
    const copyProject = clone(project);
    delete copyProject.updatedAt;
    delete copyProject.lastSavedAt;
    return JSON.stringify(copyProject);
  }

  async function saveRecovery(record) { return request('recovery', 'readwrite', store => store.put(record)); }
  async function getRecovery(projectId) { return request('recovery', 'readonly', store => store.get(projectId)); }
  async function listRecovery() { return request('recovery', 'readonly', store => store.getAll()); }
  async function deleteRecovery(projectId) { return request('recovery', 'readwrite', store => store.delete(projectId)); }
  async function saveBackup(backup) { return request('backups', 'readwrite', store => store.put(backup)); }
  async function getBackup(id) { return request('backups', 'readonly', store => store.get(id)); }
  async function deleteBackup(id) { return request('backups', 'readwrite', store => store.delete(id)); }

  async function listBackups(projectId) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('backups', 'readonly');
      const store = tx.objectStore('backups');
      const req = projectId ? store.index('projectId').getAll(projectId) : store.getAll();
      req.onsuccess = () => resolve((req.result || []).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)));
      req.onerror = () => reject(req.error || new Error('Could not list local backups.'));
    });
  }

  async function pruneBackups(projectId, keep = 5) {
    const entries = await listBackups(projectId);
    for (const item of entries.slice(Math.max(0, keep))) await deleteBackup(item.id);
  }

  async function clearProject(projectId) {
    await deleteRecovery(projectId);
    const entries = await listBackups(projectId);
    for (const item of entries) await deleteBackup(item.id);
  }

  async function clearAll() {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['recovery','backups'], 'readwrite');
      tx.objectStore('recovery').clear();
      tx.objectStore('backups').clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('Could not clear local recovery data.'));
      tx.onabort = () => reject(tx.error || new Error('Could not clear local recovery data.'));
    });
  }

  async function storageInfo() {
    const storage = typeof navigator !== 'undefined' && navigator.storage ? navigator.storage : null;
    let estimate = null, persisted = null;
    if (storage && typeof storage.estimate === 'function') {
      try { estimate = await storage.estimate(); } catch (_) { estimate = null; }
    }
    if (storage && typeof storage.persisted === 'function') {
      try { persisted = await storage.persisted(); } catch (_) { persisted = null; }
    }
    return {
      available: !!storage,
      usage: estimate && Number.isFinite(estimate.usage) ? estimate.usage : null,
      quota: estimate && Number.isFinite(estimate.quota) ? estimate.quota : null,
      persisted
    };
  }

  async function requestPersistentStorage() {
    const storage = typeof navigator !== 'undefined' && navigator.storage ? navigator.storage : null;
    if (!storage || typeof storage.persist !== 'function') return { supported:false, persisted:false };
    const persisted = await storage.persist();
    return { supported:true, persisted:!!persisted };
  }

  return {
    init:open, clone, validateProject, parseImportPayload, prepareImportedProject, contentSignature,
    saveRecovery, getRecovery, listRecovery, deleteRecovery,
    saveBackup, getBackup, listBackups, deleteBackup, pruneBackups, clearProject, clearAll,
    storageInfo, requestPersistentStorage
  };
})();

/* Attach reliability features to the existing Project API without changing legacy project records. */
(() => {
  const base = {
    newProject: Project.newProject,
    deleteProject: Project.deleteProject,
    clearAllProjects: Project.clearAllProjects
  };
  let dirty = false;
  let version = 0;
  let queue = Promise.resolve();
  let autosaveTimer = null;
  let recoveryTimer = null;
  let initialized = false;
  const AUTOSAVE_DELAY = 1800;
  const RECOVERY_DELAY = 350;
  const MAX_BACKUPS = 5;

  function status(state) {
    const node = document.getElementById('topbar-save-status');
    if (!node) return;
    const id = I18N.getLang() === 'id';
    const labels = {
      saved:id?'Tersimpan lokal':'Saved locally',
      dirty:id?'Ada perubahan':'Unsaved changes',
      saving:id?'Menyimpan…':'Saving…',
      recovery:id?'Draf pemulihan tersimpan':'Recovery draft saved',
      error:id?'Gagal menyimpan':'Save failed'
    };
    node.textContent = labels[state] || labels.saved;
    node.dataset.state = state;
    node.title = state === 'error'
      ? (id?'Penyimpanan lokal gagal. Unduh cadangan sebelum menutup halaman.':'Local saving failed. Download a backup before closing this page.')
      : state === 'saved'
        ? (id?'Proyek terakhir tersimpan di perangkat ini.':'The latest project version is saved on this device.')
        : labels[state] || '';
  }

  function clearTimers() {
    clearTimeout(autosaveTimer);
    clearTimeout(recoveryTimer);
    autosaveTimer = null;
    recoveryTimer = null;
  }

  function syncSnapshot() {
    const current = AppState.get('currentProject');
    if (!current) return null;
    const snapshot = ProjectRecovery.clone(current);
    snapshot.datasets = Array.isArray(snapshot.datasets) ? snapshot.datasets : [];
    const ds = AppState.get('activeDataset');
    if (ds) {
      const copy = ProjectRecovery.clone(ds);
      const index = snapshot.datasets.findIndex(item => item.id === copy.id);
      if (index >= 0) snapshot.datasets[index] = copy;
      else snapshot.datasets.push(copy);
      snapshot.activeDatasetId = copy.id;
    }
    snapshot.outputs = typeof Output !== 'undefined' ? Output.getOutputs() : (snapshot.outputs || []);
    snapshot.history = typeof History !== 'undefined' ? History.getEntries() : (snapshot.history || []);
    snapshot.updatedAt = new Date().toISOString();
    return snapshot;
  }

  function enqueue(task) {
    const run = queue.then(task, task);
    queue = run.catch(() => {});
    return run;
  }

  async function writeRecovery() {
    if (!dirty || !AppState.get('currentProject')) return false;
    const draftVersion = version;
    const snapshot = syncSnapshot();
    if (!snapshot) return false;
    try {
      await enqueue(() => ProjectRecovery.saveRecovery({
        projectId:snapshot.id,
        projectName:snapshot.name,
        capturedAt:new Date().toISOString(),
        changeVersion:draftVersion,
        project:snapshot
      }));
      if (dirty && version === draftVersion) status('recovery');
      return true;
    } catch (error) {
      console.warn('[SOCIOSTAT] Could not persist a recovery draft:', error);
      return false;
    }
  }

  function schedule() {
    clearTimeout(recoveryTimer);
    clearTimeout(autosaveTimer);
    recoveryTimer = setTimeout(() => { recoveryTimer = null; writeRecovery(); }, RECOVERY_DELAY);
    autosaveTimer = setTimeout(() => {
      autosaveTimer = null;
      Project.saveProject({ silent:true, force:true }).catch(error => console.error('[SOCIOSTAT] Autosave failed:', error));
    }, AUTOSAVE_DELAY);
  }

  async function saveProject(options = {}) {
    const silent = !!options.silent;
    const force = options.force !== false;
    if (!AppState.get('currentProject')) {
      if (!silent) notify(I18N.getLang()==='id'?'Tidak ada proyek untuk disimpan.':'No project to save.','warning');
      return false;
    }
    if (!dirty && !force) return true;
    clearTimers();
    status('saving');
    try {
      const saved = await enqueue(async () => {
        const saveVersion = version;
        const snapshot = syncSnapshot();
        if (!snapshot) throw new Error('The active project is no longer available.');
        const previous = await DB.loadProject(snapshot.id);
        if (previous) {
          try {
            const previousHash = ProjectRecovery.contentSignature(previous);
            const nextHash = ProjectRecovery.contentSignature(snapshot);
            if (previousHash !== nextHash) {
              const existing = await ProjectRecovery.listBackups(snapshot.id);
              if (!existing.some(entry => entry.contentHash === previousHash)) {
                await ProjectRecovery.saveBackup({
                  id:uuid(),projectId:snapshot.id,projectName:previous.name || snapshot.name,
                  createdAt:previous.updatedAt || new Date().toISOString(),
                  contentHash:previousHash,source:'autosave',project:previous
                });
                await ProjectRecovery.pruneBackups(snapshot.id,MAX_BACKUPS);
              }
            }
          } catch (backupError) {
            console.warn('[SOCIOSTAT] Previous version backup failed; current save will continue:',backupError);
          }
        }
        try {
          await ProjectRecovery.saveRecovery({
            projectId:snapshot.id,projectName:snapshot.name,capturedAt:new Date().toISOString(),
            changeVersion:saveVersion,project:snapshot
          });
        } catch (recoveryError) {
          console.warn('[SOCIOSTAT] Recovery snapshot failed; current save will continue:',recoveryError);
        }
        await DB.saveProject(snapshot);
        try { await ProjectRecovery.deleteRecovery(snapshot.id); }
        catch (cleanupError) { console.warn('[SOCIOSTAT] Recovery cleanup deferred:',cleanupError); }
        return { version:saveVersion,projectId:snapshot.id };
      });
      if (version === saved.version) {
        dirty = false;
        status('saved');
      } else {
        dirty = true;
        status('dirty');
        schedule();
      }
      App.updateTitleBar();
      if (!silent) notify(I18N.getLang()==='id'?'Proyek berhasil disimpan di perangkat ini.':'Project saved on this device.','success');
      return true;
    } catch (error) {
      dirty = true;
      status('error');
      App.updateTitleBar();
      if (!silent) notify((I18N.getLang()==='id'?'Gagal menyimpan proyek: ':'Could not save project: ')+error.message,'error');
      throw error;
    }
  }

  function markDirty() {
    dirty = true;
    version += 1;
    status('dirty');
    App.updateTitleBar();
    schedule();
  }

  async function getRecoveryCandidates() {
    const records = await ProjectRecovery.listRecovery();
    const candidates = [];
    for (const record of records) {
      if (!record || !record.project) continue;
      const saved = await DB.loadProject(record.projectId);
      const recoveryHash = ProjectRecovery.contentSignature(record.project);
      const savedHash = saved ? ProjectRecovery.contentSignature(saved) : null;
      if (!saved || recoveryHash !== savedHash) {
        candidates.push({
          projectId:record.projectId,
          projectName:record.projectName || record.project.name || 'Untitled project',
          capturedAt:record.capturedAt
        });
      } else {
        await ProjectRecovery.deleteRecovery(record.projectId);
      }
    }
    return candidates.sort((a,b)=>new Date(b.capturedAt)-new Date(a.capturedAt));
  }

  async function restoreRecovery(projectId) {
    const record = await ProjectRecovery.getRecovery(projectId);
    if (!record || !record.project) throw new Error('Recovery draft not found.');
    const check = ProjectRecovery.validateProject(record.project);
    if (!check.valid) throw new Error(check.errors.join(' '));
    if (dirty) await saveProject({silent:true});
    if (dirty) await saveProject({silent:true});
    const previous = await DB.loadProject(projectId);
    if (previous && ProjectRecovery.contentSignature(previous) !== ProjectRecovery.contentSignature(record.project)) {
      try {
        await ProjectRecovery.saveBackup({
          id:uuid(),projectId,projectName:previous.name || record.project.name,
          createdAt:new Date().toISOString(),contentHash:ProjectRecovery.contentSignature(previous),
          source:'before-recovery',project:previous
        });
        await ProjectRecovery.pruneBackups(projectId,MAX_BACKUPS);
      } catch (backupError) {
        console.warn('[SOCIOSTAT] Could not preserve the saved version before recovery:',backupError);
      }
    }
    const project = ProjectRecovery.clone(record.project);
    project.updatedAt = new Date().toISOString();
    await DB.saveProject(project);
    await ProjectRecovery.deleteRecovery(projectId);
    await Project.openProject(project.id);
    notify(I18N.getLang()==='id'?'Draf pemulihan berhasil dipulihkan.':'Recovery draft restored.','success');
    return true;
  }

  async function importProject(file) {
    if (!file) return false;
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onerror = () => {
        const error = reader.error || new Error('Could not read the selected file.');
        notify((I18N.getLang()==='id'?'Gagal membaca file: ':'Could not read file: ')+error.message,'error');
        reject(error);
      };
      reader.onload = async event => {
        try {
          const parsed = ProjectRecovery.parseImportPayload(JSON.parse(event.target.result));
          if (dirty) await saveProject({silent:true});
          const imported = [];
          for (const source of parsed.projects) {
            const project = ProjectRecovery.prepareImportedProject(source);
            await DB.saveProject(project);
            imported.push(project);
          }
          if (imported.length) await Project.openProject(imported[0].id);
          notify(I18N.getLang()==='id'
            ? imported.length+' proyek berhasil dipulihkan dari file cadangan.'
            : imported.length+' project(s) successfully restored from backup.','success');
          resolve(imported);
        } catch (error) {
          notify((I18N.getLang()==='id'?'Impor cadangan gagal: ':'Backup import failed: ')+error.message,'error');
          reject(error);
        }
      };
      reader.readAsText(file);
    });
  }

  async function exportProject() {
    const current = AppState.get('currentProject');
    if (!current) {
      notify(I18N.getLang()==='id'?'Tidak ada proyek aktif untuk dicadangkan.':'There is no active project to back up.','warning');
      return false;
    }
    await saveProject({silent:true,force:true});
    const stored = await DB.loadProject(current.id);
    if (!stored) throw new Error('The saved project could not be found.');
    const payload = {format:'sociostat-project',schemaVersion:1,product:'SOCIOSTAT',exportedAt:new Date().toISOString(),project:stored};
    download(payload,safeFilename(stored.name)+'.sociostat.json');
    notify(I18N.getLang()==='id'?'Cadangan proyek berhasil dibuat.':'Project backup created.','success');
    return true;
  }

  async function exportAllProjects() {
    if (dirty) await saveProject({silent:true});
    const projects = await DB.listProjects();
    const payload = {format:'sociostat-archive',schemaVersion:1,product:'SOCIOSTAT',exportedAt:new Date().toISOString(),projectCount:projects.length,projects};
    download(payload,'SOCIOSTAT_full_backup_'+new Date().toISOString().slice(0,10)+'.json');
    notify(I18N.getLang()==='id'?'Cadangan seluruh proyek berhasil diunduh.':'Full project backup downloaded.','success');
    return true;
  }

  function download(payload,filename) {
    const blob = new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const anchor = el('a',{href:url,download:filename});
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  function safeFilename(name) {
    return String(name || 'sociostat-project').trim().replace(/[<>:"/\\|?*\u0000-\u001F]/g,'_').replace(/\s+/g,'_').slice(0,90) || 'sociostat-project';
  }

  async function listBackups(projectId) { return ProjectRecovery.listBackups(projectId); }

  async function restoreBackup(backupId) {
    const backup = await ProjectRecovery.getBackup(backupId);
    if (!backup || !backup.project) throw new Error('Backup version not found.');
    const check = ProjectRecovery.validateProject(backup.project);
    if (!check.valid) throw new Error(check.errors.join(' '));
    if (dirty) await saveProject({silent:true});
    const current = await DB.loadProject(backup.projectId);
    if (current) {
      try {
        const hash = ProjectRecovery.contentSignature(current);
        await ProjectRecovery.saveBackup({
          id:uuid(),projectId:current.id,projectName:current.name,
          createdAt:new Date().toISOString(),contentHash:hash,source:'before-restore',project:current
        });
        await ProjectRecovery.pruneBackups(current.id,MAX_BACKUPS);
      } catch (error) { console.warn('[SOCIOSTAT] Could not preserve the current version:',error); }
    }
    const restored = ProjectRecovery.clone(backup.project);
    restored.updatedAt = new Date().toISOString();
    await DB.saveProject(restored);
    await ProjectRecovery.deleteRecovery(restored.id);
    if (AppState.get('currentProject') && AppState.get('currentProject').id === restored.id) await Project.openProject(restored.id);
    notify(I18N.getLang()==='id'?'Versi cadangan berhasil dipulihkan.':'Backup version restored.','success');
    return true;
  }

  async function storageDiagnostics() {
    const info = await ProjectRecovery.storageInfo();
    const projects = await DB.listProjects();
    const backups = await ProjectRecovery.listBackups();
    const recovery = await ProjectRecovery.listRecovery();
    return {
      ...info,
      projects:projects.length,
      datasets:projects.reduce((n,p)=>n+((p.datasets||[]).length),0),
      outputs:projects.reduce((n,p)=>n+((p.outputs||[]).length),0),
      backups:backups.length,
      recovery:recovery.length
    };
  }

  async function requestPersistentStorage() { return ProjectRecovery.requestPersistentStorage(); }

  async function openProject(projectId) {
    if (dirty && AppState.get('currentProject')) await saveProject({silent:true});
    clearTimers();
    const project = await DB.loadProject(projectId);
    if (!project) {
      notify(I18N.getLang()==='id'?'Proyek tidak ditemukan.':'Project not found.','error');
      return;
    }
    let migrated = false;
    if (typeof DataIntegrity !== 'undefined' && Array.isArray(project.datasets)) {
      project.datasets.forEach(dataset => {
        const needsMigration = !dataset.metadata?.schemaVersion || dataset.metadata.schemaVersion < 2;
        if (needsMigration) {
          const result = DataIntegrity.check(dataset);
          if (!result.ok) {
            const migration = DataIntegrity.migrateSchema(dataset);
            if (migration.migrated) console.warn('[Project] Migrated dataset "'+dataset.name+'":',migration.changes);
          }
          dataset.metadata = dataset.metadata || {};
          dataset.metadata.schemaVersion = 2;
          migrated = true;
        }
      });
    }
    AppState.set('currentProject',project);
    const active = (project.datasets||[]).find(dataset=>dataset.id===project.activeDatasetId) || (project.datasets||[])[0] || null;
    AppState.set('activeDataset',active);
    Output.setOutputs(project.outputs||[]);
    History.setEntries(project.history||[]);
    dirty = false;
    version += 1;
    status('saved');
    App.navigate('data');
    if (migrated) Project.markDirty();
    notify((I18N.getLang()==='id'?'Proyek dibuka: ':'Opened project: ')+project.name,'success');
    App.updateTitleBar();
    App.updateStatusBar();
  }

  function loadDatasetIntoApp(dataset) {
    let project = AppState.get('currentProject');
    if (!project) {
      project = {
        id:uuid(),name:dataset.name||'Untitled Project',description:'',
        createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),
        datasets:[ProjectRecovery.clone(dataset)],activeDatasetId:dataset.id,
        outputs:[],history:[],syntaxHistory:[],aiConversations:[]
      };
      AppState.set('currentProject',project);
      DB.saveProject(project).catch(error=>{
        status('error');
        notify((I18N.getLang()==='id'?'Proyek belum tersimpan: ':'Project was not saved: ')+error.message,'error');
      });
    } else {
      project.datasets = Array.isArray(project.datasets)?project.datasets:[];
      const index = project.datasets.findIndex(item=>item.id===dataset.id);
      if (index>=0) project.datasets[index]=ProjectRecovery.clone(dataset);
      else project.datasets.push(ProjectRecovery.clone(dataset));
      project.activeDatasetId=dataset.id;
    }
    AppState.set('activeDataset',dataset);
    Project.markDirty();
    App.navigate('data');
    App.updateStatusBar();
    notify((I18N.getLang()==='id'?'Dataset dimuat: ':'Dataset loaded: ')+dataset.name+' ('+dataset.cases.length+' cases, '+dataset.variables.length+' variables)','success');
  }

  async function closeProject() {
    clearTimers();
    if (AppState.get('currentProject')) await saveProject({silent:true,force:true});
    dirty = false;
    version += 1;
    AppState.set('activeDataset',null);
    AppState.set('currentProject',null);
    Output.setOutputs([]);
    History.setEntries([]);
    status('saved');
    App.updateTitleBar();
    App.updateStatusBar();
  }

  async function deleteProject(projectId) {
    const current = AppState.get('currentProject');
    if (current && current.id===projectId) {
      clearTimers();
      dirty=false;
      version += 1;
    }
    await DB.deleteProject(projectId);
    await ProjectRecovery.clearProject(projectId);
    if (current && current.id===projectId) {
      AppState.set('currentProject',null);
      AppState.set('activeDataset',null);
      Output.setOutputs([]);
      History.setEntries([]);
      status('saved');
      App.updateTitleBar();
      App.updateStatusBar();
    }
    notify(I18N.getLang()==='id'?'Proyek berhasil dihapus.':'Project deleted.','success');
  }

  async function clearAllProjects() {
    clearTimers();
    const projects = await DB.listProjects();
    for (const project of projects) await DB.deleteProject(project.id);
    await ProjectRecovery.clearAll();
    dirty=false;
    version += 1;
    AppState.set('currentProject',null);
    AppState.set('activeDataset',null);
    Output.setOutputs([]);
    History.setEntries([]);
    status('saved');
    App.updateTitleBar();
    App.updateStatusBar();
    notify(I18N.getLang()==='id'?'Semua proyek lokal telah dihapus.':'All local projects have been cleared.','info');
  }

  function init() {
    if (initialized) return;
    initialized=true;
    status('saved');
    ProjectRecovery.init().catch(error=>console.warn('[SOCIOSTAT] Recovery database unavailable:',error));
    if (typeof window!=='undefined') {
      window.addEventListener('pagehide',()=>{if(dirty)writeRecovery();});
      window.addEventListener('beforeunload',event=>{
        if (!dirty) return;
        event.preventDefault();
        event.returnValue='';
      });
      document.addEventListener('visibilitychange',()=>{
        if (document.visibilityState==='hidden' && dirty) writeRecovery();
      });
    }
  }

  Project.init = init;
  Project.markDirty = markDirty;
  Project.isDirty = () => dirty;
  Project.saveProject = saveProject;
  Project.openProject = openProject;
  Project.loadDatasetIntoApp = loadDatasetIntoApp;
  Project.closeProject = closeProject;
  Project.deleteProject = deleteProject;
  Project.clearAllProjects = clearAllProjects;
  Project.exportProject = exportProject;
  Project.exportAllProjects = exportAllProjects;
  Project.importProject = importProject;
  Project.getRecoveryCandidates = async () => {
    const records = await ProjectRecovery.listRecovery();
    const candidates=[];
    for(const record of records) {
      if(!record||!record.project) continue;
      const saved=await DB.loadProject(record.projectId);
      if(!saved||ProjectRecovery.contentSignature(saved)!==ProjectRecovery.contentSignature(record.project)) {
        candidates.push({projectId:record.projectId,projectName:record.projectName||record.project.name||'Untitled project',capturedAt:record.capturedAt});
      } else await ProjectRecovery.deleteRecovery(record.projectId);
    }
    return candidates.sort((a,b)=>new Date(b.capturedAt)-new Date(a.capturedAt));
  };
  Project.restoreRecovery = restoreRecovery;
  Project.discardRecovery = projectId => ProjectRecovery.deleteRecovery(projectId);
  Project.listBackups = listBackups;
  Project.restoreBackup = restoreBackup;
  Project.deleteBackup = backupId => ProjectRecovery.deleteBackup(backupId);
  Project.getStorageDiagnostics = storageDiagnostics;
  Project.requestPersistentStorage = requestPersistentStorage;

  async function newProject() {
    const id = I18N.getLang()==='id';
    const name = prompt(id ? 'Nama proyek:' : 'Project name:', id ? 'Proyek Baru' : 'New Project');
    if (!name || !name.trim()) return null;
    if (AppState.get('currentProject') && dirty) {
      try { await saveProject({silent:true}); }
      catch (error) {
        notify((id?'Proyek sebelumnya gagal disimpan. Proyek baru tidak dibuat: ':'The current project could not be saved. New project was not created: ')+error.message,'error');
        return null;
      }
    }
    clearTimers();
    dirty=false;
    version += 1;
    const project = {
      id:uuid(),name:name.trim(),description:'',
      createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),
      datasets:[],activeDatasetId:null,outputs:[],history:[],syntaxHistory:[],aiConversations:[]
    };
    AppState.set('currentProject',project);
    AppState.set('activeDataset',null);
    Output.setOutputs([]);
    History.setEntries([]);
    status('saving');
    App.navigate('data');
    try {
      await DB.saveProject(project);
      status('saved');
      notify(id ? 'Proyek baru dibuat dan disimpan di perangkat ini.' : 'New project created and saved on this device.','success');
    } catch (error) {
      dirty=true;
      version += 1;
      status('error');
      schedule();
      notify((id?'Proyek belum tersimpan: ':'Project was not saved: ')+error.message,'error');
    }
    App.updateTitleBar();
    return project;
  }

  async function duplicateProject(projectId) {
    const source = await DB.loadProject(projectId);
    if (!source) return null;
    const copy = ProjectRecovery.prepareImportedProject(source);
    copy.name = (source.name || 'Project') + (I18N.getLang()==='id' ? ' (Salinan)' : ' (Copy)');
    copy.createdAt = new Date().toISOString();
    copy.updatedAt = copy.createdAt;
    await DB.saveProject(copy);
    notify(I18N.getLang()==='id' ? 'Salinan proyek berhasil dibuat.' : 'Project duplicated.','success');
    return copy;
  }

  Project.newProject = newProject;
  Project.duplicateProject = duplicateProject;
  Project.deleteProject = deleteProject;
  Project.clearAllProjects = clearAllProjects;
})();