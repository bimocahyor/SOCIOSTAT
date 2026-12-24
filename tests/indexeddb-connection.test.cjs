'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'storage-project.js'), 'utf8').replace(/\\r\\n/g, '\\n');
const dbSectionEnd = source.indexOf('/* ══════════════════════════════════════════════════════════════════\n   SECTION 4: STATISTICAL ENGINE');
assert.ok(dbSectionEnd > 0, 'the IndexedDB module should be isolated at the start of storage-project.js');

function createIndexedDBMock() {
  const stores = new Map();
  const keyPaths = new Map();
  const connections = [];
  let openCount = 0;

  class FakeStore {
    constructor(transaction, name) {
      this.transaction = transaction;
      this.name = name;
    }
    put(value) {
      return this.transaction.request(() => {
        const key = value[keyPaths.get(this.name)];
        stores.get(this.name).set(key, JSON.parse(JSON.stringify(value)));
        return key;
      });
    }
    get(key) {
      return this.transaction.request(() => {
        const value = stores.get(this.name).get(key);
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
      });
    }
    getAll() {
      return this.transaction.request(() =>
        [...stores.get(this.name).values()].map(value => JSON.parse(JSON.stringify(value))));
    }
    delete(key) {
      return this.transaction.request(() => stores.get(this.name).delete(key));
    }
    createIndex() {}
    index() {
      return {
        getAll: key => this.transaction.request(() =>
          [...stores.get(this.name).values()]
            .filter(value => value.projectId === key)
            .map(value => JSON.parse(JSON.stringify(value))))
      };
    }
  }

  class FakeTransaction {
    constructor(db, name) {
      this.db = db;
      this.name = name;
      this.error = null;
      this.oncomplete = null;
      this.onerror = null;
      this.onabort = null;
    }
    objectStore(name) {
      assert.equal(name, this.name);
      return new FakeStore(this, name);
    }
    request(work) {
      const request = { result:undefined, error:null, onsuccess:null, onerror:null };
      queueMicrotask(() => {
        try {
          request.result = work();
          request.onsuccess?.({ target:request });
          queueMicrotask(() => this.oncomplete?.({ target:this }));
        } catch (error) {
          request.error = error;
          this.error = error;
          request.onerror?.({ target:request });
          this.onerror?.({ target:this });
          this.onabort?.({ target:this });
        }
      });
      return request;
    }
  }

  class FakeDatabase {
    constructor() {
      this.closed = false;
      this.closing = false;
      this.onversionchange = null;
      this.onclose = null;
      this.listeners = {};
      this.objectStoreNames = { contains:name => stores.has(name) };
      connections.push(this);
    }
    createObjectStore(name, options) {
      stores.set(name, new Map());
      keyPaths.set(name, options.keyPath);
      return new FakeStore(new FakeTransaction(this, name), name);
    }
    transaction(name) {
      if (this.closing || this.closed) {
        throw new DOMException('The database connection is closing', 'InvalidStateError');
      }
      if (!stores.has(name)) throw new Error('Unknown object store: ' + name);
      return new FakeTransaction(this, name);
    }
    addEventListener(type, callback) {
      (this.listeners[type] ||= []).push(callback);
    }
    close() {
      this.closed = true;
      this.closing = true;
    }
    fireVersionChange() {
      this.onversionchange?.({ oldVersion:1, newVersion:2 });
    }
  }

  return {
    connections,
    get openCount() { return openCount; },
    open() {
      openCount += 1;
      const request = { result:null, onupgradeneeded:null, onsuccess:null, onerror:null };
      queueMicrotask(() => {
        const db = new FakeDatabase();
        request.result = db;
        if (!stores.size) request.onupgradeneeded?.({ target:{ result:db } });
        request.onsuccess?.({ target:{ result:db } });
      });
      return request;
    }
  };
}

(async () => {
  const indexedDB = createIndexedDBMock();
  const context = { indexedDB, console, DOMException, setTimeout, clearTimeout };
  vm.createContext(context);
  vm.runInContext(source.slice(0, dbSectionEnd) + '\nglobalThis.__DB = DB;', context);
  const DB = context.__DB;

  await DB.init();
  assert.equal(indexedDB.openCount, 1, 'the initial database connection should open once');

  await DB.saveProject({ id:'p1', name:'Original' });
  assert.equal((await DB.loadProject('p1')).name, 'Original');

  // Simulate a stale cached connection whose close event was not observed.
  indexedDB.connections[0].closing = true;
  await DB.saveProject({ id:'p1', name:'After reconnect' });
  assert.equal(indexedDB.openCount, 2,
    'a synchronous transaction creation failure from a closing connection should reopen and retry once');
  assert.equal((await DB.loadProject('p1')).name, 'After reconnect');

  // A versionchange event must release the old connection and invalidate the cache.
  indexedDB.connections[1].fireVersionChange();
  assert.equal(indexedDB.connections[1].closed, true);
  await DB.saveDataset({ id:'d1', projectId:'p1', name:'Dataset' });
  await DB.saveOutput({ id:'o1', projectId:'p1', title:'Output' });
  assert.equal(indexedDB.openCount, 3,
    'the next database operation after versionchange should establish a fresh connection');
  assert.equal((await DB.getDatasetsForProject('p1')).length, 1);
  assert.equal((await DB.getOutputsForProject('p1')).length, 1);

  // Transaction promises resolve after the transaction's completion event,
  // not merely after an individual request reports success.
  const all = await DB.listProjects();
  assert.equal(all.length, 1);
  assert.equal(all[0].name, 'After reconnect');

  console.log('SOCIOSTAT IndexedDB connection lifecycle tests: PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
