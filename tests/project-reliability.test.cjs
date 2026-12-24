'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'project-reliability.js'), 'utf8');

function createIndexedDB() {
  const stores = new Map();
  const keyPaths = new Map();

  class Transaction {
    constructor(names) {
      this.names = Array.isArray(names) ? names : [names];
      this.pending = 0;
      this.oncomplete = null;
      this.onerror = null;
      this.onabort = null;
      this.error = null;
    }
    objectStore(name) {
      assert.ok(this.names.includes(name), 'object store must belong to transaction');
      return new Store(this, name);
    }
    run(work) {
      const request = { result:undefined, error:null, onsuccess:null, onerror:null };
      this.pending += 1;
      Promise.resolve().then(() => {
        try {
          request.result = work();
          if (request.onsuccess) request.onsuccess({ target:request });
        } catch (error) {
          request.error = error;
          this.error = error;
          if (request.onerror) request.onerror({ target:request });
          if (this.onerror) this.onerror({ target:this });
        }
        this.pending -= 1;
        if (this.pending === 0) Promise.resolve().then(() => this.oncomplete && this.oncomplete());
      });
      return request;
    }
  }

  class Store {
    constructor(transaction, name) { this.transaction = transaction; this.name = name; }
    put(value) {
      return this.transaction.run(() => {
        const key = value[keyPaths.get(this.name)];
        stores.get(this.name).set(key, JSON.parse(JSON.stringify(value)));
        return key;
      });
    }
    get(key) {
      return this.transaction.run(() => {
        const value = stores.get(this.name).get(key);
        return value == null ? undefined : JSON.parse(JSON.stringify(value));
      });
    }
    getAll() {
      return this.transaction.run(() => [...stores.get(this.name).values()].map(value => JSON.parse(JSON.stringify(value))));
    }
    delete(key) { return this.transaction.run(() => stores.get(this.name).delete(key)); }
    clear() { return this.transaction.run(() => stores.get(this.name).clear()); }
    createIndex() {}
    index() {
      return {
        getAll: key => this.transaction.run(() =>
          [...stores.get(this.name).values()]
            .filter(value => value.projectId === key)
            .map(value => JSON.parse(JSON.stringify(value)))
        )
      };
    }
  }

  const database = {
    objectStoreNames: { contains:name => stores.has(name) },
    createObjectStore(name, options) {
      stores.set(name, new Map());
      keyPaths.set(name, options.keyPath);
      return new Store(new Transaction(name), name);
    },
    transaction(names) { return new Transaction(names); }
  };

  return {
    open() {
      const request = { result:null, onupgradeneeded:null, onsuccess:null, onerror:null, onblocked:null };
      Promise.resolve().then(() => {
        request.result = database;
        if (!stores.size && request.onupgradeneeded) request.onupgradeneeded({ target:{ result:database } });
        if (request.onsuccess) request.onsuccess({ target:{ result:database } });
      });
      return request;
    }
  };
}

let uuid = 0;
const clone = value => JSON.parse(JSON.stringify(value));
const projectState = { currentProject:null, activeDataset:null };
const mainStore = new Map();
const notices = [];
const Project = { newProject(){}, deleteProject(){}, clearAllProjects(){} };
const AppState = {
  get:key => projectState[key],
  set:(key,value) => { projectState[key] = value; }
};
const DB = {
  async saveProject(project) { mainStore.set(project.id, clone(project)); return clone(project); },
  async loadProject(id) { return clone(mainStore.get(id)); },
  async deleteProject(id) { mainStore.delete(id); },
  async listProjects() { return [...mainStore.values()].map(clone); }
};
const Output = { getOutputs:()=>[], setOutputs:()=>{} };
const History = { getEntries:()=>[], setEntries:()=>{} };
const App = { updateTitleBar(){}, updateStatusBar(){}, navigate(){} };
const I18N = { getLang:()=> 'id' };
const document = { getElementById:()=>null, addEventListener(){}, visibilityState:'visible' };
const window = { addEventListener(){} };
const navigator = { storage:{
  estimate:async()=>({ usage:2048, quota:10240 }),
  persisted:async()=>false,
  persist:async()=>true
}};
const notify = message => notices.push(message);
const prompt = () => null;
const fakeSetTimeout = () => 1;
const fakeClearTimeout = () => {};

const context = {
  Project, uuid:()=> 'generated-' + (++uuid), indexedDB:createIndexedDB(), navigator,
  window, document, AppState, DB, Output, History, App, I18N, notify, prompt,
  setTimeout:fakeSetTimeout, clearTimeout:fakeClearTimeout, console
};
vm.createContext(context);
vm.runInContext(source + '\nglobalThis.__Project = Project; globalThis.__Recovery = ProjectRecovery;', context);
const projectApi = context.__Project;
const recovery = context.__Recovery;

(async () => {
  const project = {
    id:'legacy-project',
    name:'Social Research',
    createdAt:'2026-01-01T00:00:00.000Z',
    updatedAt:'2026-01-01T00:00:00.000Z',
    datasets:[{
      id:'survey-1',
      name:'Survey',
      variables:[{ name:'education', type:'numeric' }],
      cases:[{ education:3 }]
    }],
    activeDatasetId:'survey-1',
    outputs:[],
    history:[]
  };

  assert.equal(recovery.validateProject(project).valid, true, 'valid projects should be accepted');
  assert.equal(recovery.validateProject({ id:'x', datasets:[] }).valid, false, 'missing project names should be rejected');
  assert.equal(recovery.parseImportPayload(project).projects.length, 1, 'legacy project exports remain supported');
  assert.equal(recovery.parseImportPayload({
    format:'sociostat-project', schemaVersion:1, project
  }).projects.length, 1, 'versioned single-project exports should be accepted');
  assert.equal(recovery.parseImportPayload({
    format:'sociostat-archive', schemaVersion:1, projects:[project,{...project,id:'p2',name:'Second'}]
  }).projects.length, 2, 'full archives should be accepted');

  const imported = recovery.prepareImportedProject(project);
  assert.notEqual(imported.id, project.id, 'imports must receive a new project ID');
  assert.notEqual(imported.datasets[0].id, project.datasets[0].id, 'dataset IDs must be remapped');
  assert.equal(imported.activeDatasetId, imported.datasets[0].id, 'active dataset reference must be remapped');
  assert.equal(
    recovery.contentSignature({...project,updatedAt:'2026-01-01'}),
    recovery.contentSignature({...project,updatedAt:'2026-12-01'}),
    'timestamp-only changes must not create duplicate backups'
  );
  assert.throws(() => recovery.parseImportPayload({
    format:'sociostat-archive',schemaVersion:9,projects:[project]
  }), /not supported/);
  assert.throws(() => recovery.parseImportPayload({
    id:'invalid',name:'Invalid',datasets:[{variables:[],cases:{}}]
  }), /case list/);

  await recovery.init();
  await DB.saveProject(project);
  projectState.currentProject = clone(project);
  projectState.activeDataset = clone(project.datasets[0]);
  projectState.activeDataset.cases[0].education = 4;

  projectApi.markDirty();
  await projectApi.saveProject({ silent:true });
  const saved = await DB.loadProject(project.id);
  const backups = await projectApi.listBackups(project.id);
  assert.equal(saved.datasets[0].cases[0].education, 4, 'autosave should persist current dataset values');
  assert.equal(backups.length, 1, 'the previous saved version should be backed up before overwrite');
  assert.equal(backups[0].project.datasets[0].cases[0].education, 3, 'backup should preserve the prior data');
  assert.equal((await recovery.listRecovery()).length, 0, 'successful save should clear the recovery draft');
  assert.equal(projectApi.isDirty(), false, 'successful save should clear the dirty state');

  const draft = clone(saved);
  draft.datasets[0].cases[0].education = 5;
  draft.updatedAt = '2026-12-24T10:00:00.000Z';
  await recovery.saveRecovery({
    projectId:project.id,projectName:project.name,capturedAt:draft.updatedAt,project:draft
  });
  const candidates = await projectApi.getRecoveryCandidates();
  assert.equal(candidates.length, 1, 'a newer differing recovery draft should be surfaced');
  await projectApi.restoreRecovery(project.id);
  const recovered = await DB.loadProject(project.id);
  assert.equal(recovered.datasets[0].cases[0].education, 5, 'recovery should restore the draft values');
  assert.equal((await recovery.listRecovery()).length, 0, 'successful recovery should remove the recovery draft');
  assert.ok((await projectApi.listBackups(project.id)).length >= 2, 'the pre-recovery saved version should be preserved');

  const storage = await projectApi.getStorageDiagnostics();
  assert.equal(storage.projects, 1);
  assert.ok(storage.backups >= 2);
  assert.equal(storage.usage, 2048);
  assert.equal((await projectApi.requestPersistentStorage()).persisted, true);

  await projectApi.clearAllProjects();
  assert.equal((await DB.listProjects()).length, 0, 'clear-all should remove local projects');
  assert.equal((await recovery.listBackups()).length, 0, 'clear-all should also remove local backup versions');
  assert.equal((await recovery.listRecovery()).length, 0, 'clear-all should also remove recovery drafts');

  console.log('SOCIOSTAT project reliability tests: PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
