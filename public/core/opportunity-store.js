// The shared application state of Somali Opportunity Network: opportunity records, the
// visitor's saved list, and their loading status.
//
// ONE instance per page. Everything imports this module by the same URL,
// "/core/opportunity-store.js", with no ?v= query (agentify-website, site_actions.md §6):
//   - React, through importPublicModule() (src/lib/publicModule.js), and
//   - the website actions module, which the official runtime loads with a native import()
//     (runtime/action-transport.js, loadActionModule) and which imports this URL itself.
// The browser keys modules by URL, so both get this same object, and a change made by either
// side reaches the other.
//
// It follows the official "page object" shape (site_actions.md, "Prepare the site code"):
//   - getState() returns a plain-JSON COPY with a version number, for actions;
//   - each operation validates its whole input first, refuses by RETURNING
//     {ok: false, reason, field} without changing anything, and throws only on unexpected
//     failures;
//   - operations do not move focus or reset forms (the page's handlers do that).
// For React it adds the external-store contract of useSyncExternalStore:
//   - subscribe(listener) returns its unsubscribe function;
//   - getSnapshot() returns an immutable snapshot that keeps the same identity until the
//     state changes (getState() cannot serve here: it makes a new copy on every call).

import { closestOpportunities, isId, normalizeFilters, queryOpportunities } from "./opportunity-query.js";
import { SCHEMA_VERSION, toRecord, validateRecord } from "./opportunity-schema.js";

export const STORAGE_KEY = "son:saved:v1";
export const MAX_SAVED = 200;

const deepFreeze = (value) => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
};
const copy = (value) => JSON.parse(JSON.stringify(value));
const refuse = (reason, field) => ({ ok: false, reason, field });
const todayIso = (now) => now().toISOString().slice(0, 10);
const weekdayLabel = (iso) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));

/** Reads the saved ids from storage. Anything malformed is ignored, never trusted. */
export function readSavedIds(storage) {
  try {
    const parsed = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? [...new Set(parsed.filter(isId))].slice(0, MAX_SAVED) : [];
  } catch {
    return [];
  }
}

/**
 * Turns the parsed data file into records. Invalid or duplicate records are dropped and
 * counted, so one bad entry cannot break the page. A file of the wrong shape is an error.
 */
export function parseDataset(data) {
  if (
    !data ||
    typeof data !== "object" ||
    data.schemaVersion !== SCHEMA_VERSION ||
    !Array.isArray(data.records)
  )
    throw new Error("The opportunity data file has an unexpected format.");
  const dataset = data.dataset === "verified" ? "verified" : "demo";
  const items = [];
  const rejected = [];
  const seen = new Set();
  for (const record of data.records.slice(0, 5000)) {
    let problem = validateRecord(record)[0] ?? null;
    if (!problem && seen.has(record.id)) problem = "id: duplicate id";
    // Only verified records are shown; demonstration records only in a demonstration file.
    if (
      !problem &&
      record.verification_status !== "verified" &&
      !(dataset === "demo" && record.verification_status === "demo")
    )
      problem = `verification_status: ${record.verification_status} records are not shown`;
    if (problem) {
      rejected.push({ id: typeof record?.id === "string" ? record.id.slice(0, 80) : null, problem });
      continue;
    }
    seen.add(record.id);
    items.push(toRecord(record));
  }
  const notice = dataset === "demo" && typeof data.notice === "string" ? data.notice.slice(0, 300) : null;
  return { items, rejected, dataset, notice };
}

async function fetchDataset() {
  // Relative to this module, so it works under any base path.
  const response = await fetch(new URL("../data/opportunities.json", import.meta.url), {
    credentials: "same-origin",
  });
  if (!response.ok)
    throw new Error(`The opportunity data could not be downloaded (HTTP ${response.status}).`);
  return response.json();
}

const memoryStorage = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
};

/**
 * Creates a store. The page uses the single `store` exported below; tests create their own
 * with a fake loader, storage, clock and event target.
 */
export function createOpportunityStore({
  loadData = fetchDataset,
  storage = memoryStorage(),
  now = () => new Date(),
  events = null, // where "storage" events (changes from other tabs) arrive: window in a page
} = {}) {
  const listeners = new Set();
  let byId = new Map();
  let pending = null; // the running load, shared by concurrent callers
  let loadToken = 0; // only the latest load may write its result
  let snapshot = deepFreeze({
    version: 0,
    records: { status: "idle", items: [], error: null, dataset: null, notice: null, rejected: [] },
    saved: { ids: readSavedIds(storage), missingIds: [] },
  });

  const missingOf = (ids, records) => (records.status === "ready" ? ids.filter((id) => !byId.has(id)) : []);

  // The one place state changes: a new frozen snapshot, a higher version, then listeners.
  function commit(change) {
    const records = change.records ?? snapshot.records;
    const ids = change.savedIds ?? snapshot.saved.ids;
    snapshot = deepFreeze({
      version: snapshot.version + 1,
      records,
      saved: { ids, missingIds: missingOf(ids, records) },
    });
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        // One failing subscriber must not stop the others or the operation. Report it the
        // way an uncaught error would be (window "error" event), without throwing here.
        globalThis.reportError?.(error);
      }
    }
  }

  function persist(ids) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(ids));
      return true;
    } catch {
      return false; // storage full or blocked: the list still works for this visit
    }
  }

  // Another tab changed the saved list: adopt it (it is validated like any stored value).
  function onStorage(event) {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    const ids = readSavedIds(storage);
    if (ids.join() !== snapshot.saved.ids.join()) commit({ savedIds: ids });
  }

  function setSaved(ids) {
    const persisted = persist(ids);
    commit({ savedIds: ids });
    return persisted;
  }

  function savedReceipt(extra) {
    return { ok: true, ...extra, saved: copy(snapshot.saved), version: snapshot.version };
  }

  function requireRecords() {
    const { status } = snapshot.records;
    if (status === "ready") return null;
    return refuse(
      status === "error"
        ? "The opportunity data could not be loaded. Try again later."
        : "The opportunity data is still loading.",
      "records",
    );
  }

  const store = {
    // ------------------------------------------------------------- subscription (React)

    /** Calls `listener` after every change. Returns a function that removes it. */
    subscribe(listener) {
      if (typeof listener !== "function") throw new TypeError("subscribe needs a function.");
      listeners.add(listener);
      if (listeners.size === 1) events?.addEventListener("storage", onStorage);
      let active = true;
      return () => {
        if (!active) return; // calling it twice is harmless
        active = false;
        listeners.delete(listener);
        if (listeners.size === 0) events?.removeEventListener("storage", onStorage);
      };
    },

    /** Immutable snapshot; the same object until the next change. Do not change it. */
    getSnapshot: () => snapshot,

    subscriberCount: () => listeners.size,

    // ------------------------------------------------------------- reads

    /**
     * The official state reader: a plain-JSON copy for actions and other non-React code.
     * Today's date is worked out on every read (the page may stay open past midnight).
     */
    getState() {
      const { version, records, saved } = snapshot;
      const today = todayIso(now);
      return {
        version,
        today: { date: today, label: weekdayLabel(today) },
        records: {
          status: records.status,
          error: records.error,
          dataset: records.dataset,
          notice: records.notice,
          count: records.items.length,
        },
        opportunities: records.items.map((r) => ({
          id: r.id,
          title: r.title,
          provider: r.provider,
          category: r.category,
          status: r.status,
        })),
        saved: copy(saved),
      };
    },

    /** Starts loading the records once. Later calls share it; `force` retries after an error. */
    load({ force = false } = {}) {
      const { status } = snapshot.records;
      if (pending) return pending;
      if (status === "ready" || (status === "error" && !force))
        return Promise.resolve({ ok: status === "ready", status });
      const token = ++loadToken;
      commit({ records: { ...snapshot.records, status: "loading", error: null } });
      pending = Promise.resolve()
        .then(loadData)
        .then(parseDataset)
        .then(
          ({ items, rejected, dataset, notice }) => {
            if (token !== loadToken) return { ok: false, status: "stale" };
            byId = new Map(items.map((r) => [r.id, r]));
            commit({ records: { status: "ready", items, error: null, dataset, notice, rejected } });
            return { ok: true, status: "ready" };
          },
          (error) => {
            if (token !== loadToken) return { ok: false, status: "stale" };
            const message =
              error instanceof SyntaxError
                ? "The opportunity data file is not valid JSON."
                : String(error?.message || error);
            commit({ records: { ...snapshot.records, status: "error", error: message } });
            return { ok: false, status: "error", reason: message };
          },
        )
        .finally(() => {
          if (token === loadToken) pending = null;
        });
      return pending;
    },

    /**
     * Search, filter and sort. Returns {ok, items, closest, total} or a refusal for bad options.
     * `closest` holds records that match only some of the words, when no record matches all.
     */
    search(options = {}) {
      const notReady = requireRecords();
      if (notReady) return notReady;
      const checked = normalizeFilters(options);
      if (!checked.ok) return checked;
      const day = todayIso(now);
      const items = queryOpportunities(snapshot.records.items, checked.filters, day);
      const closest = items.length ? [] : closestOpportunities(snapshot.records.items, checked.filters, day);
      return { ok: true, filters: checked.filters, items, closest, total: snapshot.records.items.length };
    },

    /** One record by id, or a refusal when the id is malformed or unknown. */
    getOpportunity(id) {
      if (!isId(id)) return refuse("The id must be a lowercase slug such as demo-python-beginners.", "id");
      const notReady = requireRecords();
      if (notReady) return notReady;
      const record = byId.get(id);
      return record ? { ok: true, opportunity: record } : refuse(`No opportunity has the id ${id}.`, "id");
    },

    /** The saved records, newest first, plus saved ids whose records no longer exist. */
    listSaved() {
      const notReady = requireRecords();
      if (notReady) return notReady;
      const { ids, missingIds } = snapshot.saved;
      return { ok: true, items: ids.filter((id) => byId.has(id)).map((id) => byId.get(id)), missingIds };
    },

    isSaved: (id) => snapshot.saved.ids.includes(id),

    // ------------------------------------------------------------- saved list (writes)

    /** Adds a record to the saved list. Saving it again changes nothing (changed: false). */
    /**
     * The whole check save() runs first, changing nothing: a refusal, or {ok: true,
     * alreadySaved}. The website action calls it before asking the visitor to approve.
     */
    checkSave(id) {
      if (!isId(id)) return refuse("The id must be a lowercase slug such as demo-python-beginners.", "id");
      const notReady = requireRecords();
      if (notReady) return notReady;
      if (!byId.has(id)) return refuse(`No opportunity has the id ${id}, so it cannot be saved.`, "id");
      if (snapshot.saved.ids.includes(id)) return { ok: true, alreadySaved: true };
      if (snapshot.saved.ids.length >= MAX_SAVED)
        return refuse(`The saved list is full (${MAX_SAVED}). Remove something first.`, "id");
      return { ok: true, alreadySaved: false };
    },

    save(id) {
      const check = store.checkSave(id);
      if (!check.ok) return check;
      if (check.alreadySaved) return savedReceipt({ changed: false, note: "Already saved." });
      const persisted = setSaved([id, ...snapshot.saved.ids]);
      return savedReceipt({ changed: true, persisted });
    },

    /** Removes an id from the saved list, including ids whose record no longer exists. */
    remove(id) {
      if (!isId(id)) return refuse("The id must be a lowercase slug such as demo-python-beginners.", "id");
      if (!snapshot.saved.ids.includes(id))
        return savedReceipt({ changed: false, note: "It was not in the saved list." });
      const persisted = setSaved(snapshot.saved.ids.filter((x) => x !== id));
      return savedReceipt({ changed: true, persisted });
    },

    /** The page's Save button: save or remove. */
    toggle(id) {
      return snapshot.saved.ids.includes(id) ? store.remove(id) : store.save(id);
    },

    /** Empties the saved list. Reports how many entries were removed. */
    clearSaved() {
      const removed = snapshot.saved.ids.length;
      if (removed === 0) return savedReceipt({ changed: false, removed: 0 });
      const persisted = setSaved([]);
      return savedReceipt({ changed: true, removed, persisted });
    },

    /**
     * Replaces the whole saved list (used when the visitor's account brings their list to
     * this browser). Ids are checked like stored ones; records need not be loaded.
     */
    replaceSaved(ids) {
      if (!Array.isArray(ids)) return refuse("ids must be a list.", "ids");
      const next = [...new Set(ids.filter(isId))].slice(0, MAX_SAVED);
      if (next.join() === snapshot.saved.ids.join()) return savedReceipt({ changed: false });
      const persisted = setSaved(next);
      return savedReceipt({ changed: true, persisted });
    },

    /** Removes saved ids whose records are no longer published. */
    removeMissing() {
      const notReady = requireRecords();
      if (notReady) return notReady;
      const missing = snapshot.saved.missingIds;
      if (missing.length === 0) return savedReceipt({ changed: false, removed: 0 });
      const persisted = setSaved(snapshot.saved.ids.filter((id) => !missing.includes(id)));
      return savedReceipt({ changed: true, removed: missing.length, persisted });
    },
  };
  return store;
}

const inBrowser = typeof window !== "undefined" && typeof window.addEventListener === "function";
const browserStorage = () => {
  try {
    return window.localStorage ?? memoryStorage();
  } catch {
    return memoryStorage(); // storage blocked (privacy settings): keep the list for this visit
  }
};

/** The page's single store. */
export const store = inBrowser
  ? createOpportunityStore({ storage: browserStorage(), events: window })
  : createOpportunityStore();
