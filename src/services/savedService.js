// Saved opportunity ids, kept in this browser only (localStorage). A tiny external store:
// subscribe/getSnapshot for React's useSyncExternalStore, and it follows changes made in
// other tabs. Later the shared store in public/core/ takes this over so the assistant can
// save too.

const KEY = "son:saved:v1";
const MAX = 200;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const listeners = new Set();
let snapshot = read();

function read() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((id) => typeof id === "string" && ID.test(id)))].slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

function write(ids) {
  snapshot = ids;
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Storage full or blocked: keep the list for this visit only.
  }
  for (const l of listeners) l();
}

export const savedStore = {
  getSnapshot: () => snapshot,
  subscribe(listener) {
    listeners.add(listener);
    const onStorage = (e) => {
      if (e.key === KEY) {
        snapshot = read();
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  },
  has: (id) => snapshot.includes(id),
  save(id) {
    if (ID.test(id) && !snapshot.includes(id)) write([id, ...snapshot].slice(0, MAX));
  },
  remove(id) {
    if (snapshot.includes(id)) write(snapshot.filter((x) => x !== id));
  },
  clear() {
    write([]);
  },
};
