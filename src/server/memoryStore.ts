import type { Row, Store, TableName } from './core';

/** A Store kept in memory, optionally saved to localStorage after every write (the try-it-out mode). */
export function memoryStore(storageKey?: string): Store {
  type Db = Record<TableName, Row[]> & { _secret?: string };
  const empty = (): Db => ({ classes: [], students: [], groups: [], assignments: [], stories: [], results: [] });
  let db: Db = empty();
  if (storageKey) {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) db = { ...empty(), ...JSON.parse(saved) };
    } catch {
      /* start fresh */
    }
  }
  const save = () => {
    if (storageKey) localStorage.setItem(storageKey, JSON.stringify(db));
  };
  const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
  return {
    all: (t) => clone(db[t]),
    insert(t, row) {
      db[t].push(clone(row));
      save();
    },
    update(t, id, row) {
      const i = db[t].findIndex((r) => r.id === id);
      if (i >= 0) db[t][i] = clone(row);
      save();
    },
    remove(t, id) {
      db[t] = db[t].filter((r) => r.id !== id);
      save();
    },
    secret() {
      if (!db._secret) {
        db._secret = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
        save();
      }
      return db._secret;
    },
    locked: (fn) => fn(),
  };
}
