// "Recently viewed": the last opportunities the visitor opened, newest first, so they can go
// back without searching again. Ids only, kept in this browser (localStorage), never sent.
// Stored values are untrusted: anything that is not a list of id slugs is ignored.

export const RECENT_KEY = "son:recent:v1";
export const MAX_RECENT = 6;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMPTY = Object.freeze([]);

const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked: the list still works for this visit
  }
};

function read() {
  try {
    const parsed = JSON.parse(storage()?.getItem(RECENT_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return EMPTY;
    const ids = [...new Set(parsed.filter((id) => typeof id === "string" && id.length <= 80 && ID.test(id)))];
    return Object.freeze(ids.slice(0, MAX_RECENT));
  } catch {
    return EMPTY;
  }
}

let ids = null; // read on first use
const listeners = new Set();

function set(next) {
  ids = Object.freeze(next);
  try {
    if (next.length) storage()?.setItem(RECENT_KEY, JSON.stringify(next));
    else storage()?.removeItem(RECENT_KEY);
  } catch {
    // storage full or blocked
  }
  for (const listener of [...listeners]) listener();
}

function onStorage(event) {
  if (event.key !== RECENT_KEY && event.key !== null) return;
  const next = read();
  if (next.join() !== getRecentIds().join()) {
    ids = next;
    for (const listener of [...listeners]) listener();
  }
}

/** The recent ids, newest first. The same array until the list changes. */
export function getRecentIds() {
  ids ??= read();
  return ids;
}

/** Calls `listener` after every change, including changes from other tabs. */
export function subscribeRecent(listener) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** Puts an opened opportunity first. Opening it again only moves it to the front. */
export function recordView(id) {
  if (typeof id !== "string" || !ID.test(id)) return;
  const current = getRecentIds();
  if (current[0] === id) return;
  set([id, ...current.filter((x) => x !== id)].slice(0, MAX_RECENT));
}

/** Replaces the whole list (the visitor's account bringing it to this browser). */
export function replaceRecent(next) {
  if (!Array.isArray(next)) return;
  const clean = [...new Set(next.filter((id) => typeof id === "string" && id.length <= 80 && ID.test(id)))];
  const capped = clean.slice(0, MAX_RECENT);
  if (capped.join() !== getRecentIds().join()) set(capped);
}

export function clearRecent() {
  if (getRecentIds().length) set([]);
}
