// T1 spike store (replaced by opportunity-store.js in T5).
// A plain ES module with no imports, served from public/ as-is. React, the page's plain
// scripts and the runtime's actions module all import it by the same URL, so the browser
// keeps ONE module instance. The random id proves that: every importer must see the same id.

const listeners = new Set();
let state = { count: 0 };

export const store = {
  id: Math.random().toString(36).slice(2, 10),
  getState() {
    return state;
  },
  increment() {
    state = { count: state.count + 1 };
    for (const listener of listeners) listener();
    return state;
  },
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
