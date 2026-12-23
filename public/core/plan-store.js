// The visitor's application plan (T19): for each saved opportunity, which of its published
// documents the visitor has ready. Kept in this browser (localStorage), and in their account
// when they sign in. The page and the website actions share ONE instance, because both
// import this module by the same URL, "/core/plan-store.js" (see opportunity-store.js).
//
// Only the visitor ticks documents, on the Saved page. The assistant reads the plan through
// get_my_plan and cannot change it.
//
// buildPlan() turns saved records + profile + ticks into the plan both of them show: the
// deadline and days left, the document checklist, the readiness verdict and one next step.
// It never invents a date: only a confirmed ("fixed") deadline counts down.
import { evaluateReadiness } from "./readiness.js";

export const PLAN_KEY = "son:plan:v1";
export const SOON_DAYS = 14;
const MAX_PLANS = 200;
const MAX_DOCS = 15;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY = 24 * 60 * 60 * 1000;

const refuse = (reason, field) => ({ ok: false, reason, field });
const isName = (v) => typeof v === "string" && v.trim() !== "" && v.length <= 200;

/**
 * Checks stored ticks (from storage or the visitor's account): { [opportunityId]: [document
 * names] }. Returns a clean frozen copy, or null when the value is not a plan. Empty lists and
 * duplicates are dropped.
 */
export function parseStoredPlan(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > MAX_PLANS) return null;
  const clean = {};
  for (const [id, names] of entries) {
    if (id.length > 80 || !ID.test(id) || !Array.isArray(names) || names.length > MAX_DOCS) return null;
    if (!names.every(isName)) return null;
    const unique = [...new Set(names)];
    if (unique.length) clean[id] = Object.freeze(unique);
  }
  return Object.freeze(clean);
}

export function readPlan(storage) {
  try {
    const raw = storage?.getItem(PLAN_KEY);
    return (raw && parseStoredPlan(JSON.parse(raw))) || Object.freeze({});
  } catch {
    return Object.freeze({});
  }
}

const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
};

/** Creates a plan store. The page uses `planStore` below; tests create their own. */
export function createPlanStore({ storage = memoryStorage(), events = null } = {}) {
  const listeners = new Set();
  let snapshot = Object.freeze({ version: 0, done: readPlan(storage) });

  function commit(done) {
    let persisted = true;
    try {
      if (Object.keys(done).length) storage.setItem(PLAN_KEY, JSON.stringify(done));
      else storage.removeItem(PLAN_KEY);
    } catch {
      persisted = false; // storage full or blocked: the plan still works for this visit
    }
    snapshot = Object.freeze({ version: snapshot.version + 1, done });
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        globalThis.reportError?.(error);
      }
    }
    return persisted;
  }

  function onStorage(event) {
    if (event.key !== PLAN_KEY && event.key !== null) return;
    const next = readPlan(storage);
    if (JSON.stringify(next) === JSON.stringify(snapshot.done)) return;
    snapshot = Object.freeze({ version: snapshot.version + 1, done: next });
    for (const listener of [...listeners]) listener();
  }

  const store = {
    subscribe(listener) {
      if (typeof listener !== "function") throw new TypeError("subscribe needs a function.");
      listeners.add(listener);
      if (listeners.size === 1) events?.addEventListener("storage", onStorage);
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        listeners.delete(listener);
        if (listeners.size === 0) events?.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot: () => snapshot,

    /** A plain copy, for non-React code and the account sync. */
    getState: () => Object.fromEntries(Object.entries(snapshot.done).map(([id, n]) => [id, [...n]])),

    isDone: (id, name) => Boolean(snapshot.done[id]?.includes(name)),

    /** Ticks (done: true) or unticks one document of one opportunity. */
    setDone(id, name, done) {
      if (typeof id !== "string" || !ID.test(id)) return refuse("The id is not valid.", "id");
      if (!isName(name)) return refuse("The document name is not valid.", "name");
      const current = snapshot.done[id] ?? [];
      const has = current.includes(name);
      if (has === Boolean(done)) return { ok: true, changed: false };
      if (done && current.length >= MAX_DOCS) return refuse("Too many documents.", "name");
      if (done && !has && Object.keys(snapshot.done).length >= MAX_PLANS && !snapshot.done[id])
        return refuse("Too many plans.", "id");
      const next = done ? [...current, name] : current.filter((n) => n !== name);
      const all = { ...snapshot.done };
      if (next.length) all[id] = Object.freeze(next);
      else delete all[id];
      const persisted = commit(Object.freeze(all));
      return { ok: true, changed: true, persisted };
    },

    /** Puts a stored plan in place (the visitor's account). Invalid values change nothing. */
    replace(value) {
      const done = value === null || value === undefined ? Object.freeze({}) : parseStoredPlan(value);
      if (!done) return refuse("That is not a valid plan.", "plan");
      if (JSON.stringify(done) === JSON.stringify(snapshot.done)) return { ok: true, changed: false };
      commit(done);
      return { ok: true, changed: true };
    },

    /** Forgets every tick in this browser. */
    clear() {
      const had = Object.keys(snapshot.done).length > 0;
      if (had) commit(Object.freeze({}));
      return { ok: true, changed: had };
    },
  };
  return store;
}

// ------------------------------------------------------------------------- the plan itself

const daysBetween = (from, to) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

/**
 * Where the deadline stands on `today` (YYYY-MM-DD):
 *   closed: a fixed date passed, or the round is closed;
 *   soon / open: a confirmed date ahead (soon: within SOON_DAYS);
 *   no_date: there is no confirmed date (rolling, varies, not announced, not stated, none).
 */
export function deadlineStatus(deadline, today) {
  if (deadline?.type === "fixed" && deadline.date) {
    const daysLeft = daysBetween(today, deadline.date);
    if (daysLeft < 0) return { status: "closed", daysLeft: null };
    return { status: daysLeft <= SOON_DAYS ? "soon" : "open", daysLeft };
  }
  return { status: deadline?.type === "closed" ? "closed" : "no_date", daysLeft: null };
}

// One next step, the first that applies. It never claims eligibility: only the provider decides.
function nextStepFor({ deadline, readiness, documents, hasProfile }) {
  if (deadline.status === "closed")
    return { kind: "closed", text: "This round is closed. Watch the official page for the next one." };
  if (readiness.verdict === "misses_some")
    return {
      kind: "check_requirements",
      text: "Your profile misses a listed requirement. Read the provider's wording before you spend time on it.",
    };
  const missing = documents.filter((d) => !d.done);
  if (missing.length)
    return {
      kind: "prepare_documents",
      text: `Prepare: ${missing[0].name}${missing.length > 1 ? ` (and ${missing.length - 1} more)` : ""}.`,
    };
  if (readiness.total > 0 && !hasProfile)
    return {
      kind: "fill_profile",
      text: "Fill in your profile to compare yourself with the published requirements.",
    };
  if (deadline.status === "soon")
    return { kind: "apply", text: `Apply on the official page: it closes in ${deadline.daysLeft} days.` };
  return { kind: "apply", text: "Open the official page and follow its application steps." };
}

/**
 * The plan for saved records, in the saved list's order (newest first): each with its deadline,
 * documents (with ticks), readiness and next step.
 */
export function buildPlan(records, profile, done, today) {
  return records.map((record) => {
    const deadline = deadlineStatus(record.deadline, today);
    const ticks = done?.[record.id] ?? [];
    const documents = (record.documents ?? []).map((d) => ({ ...d, done: ticks.includes(d.name) }));
    const readiness = evaluateReadiness(record, profile);
    return {
      id: record.id,
      title: record.title,
      record,
      deadline: { ...deadline, type: record.deadline?.type, date: record.deadline?.date ?? null },
      documents,
      documentsDone: documents.filter((d) => d.done).length,
      readiness,
      nextStep: nextStepFor({ deadline, readiness, documents, hasProfile: Boolean(profile) }),
    };
  });
}

/** Confirmed deadlines still ahead, soonest first (for the summary and the calendar). */
export function upcomingDeadlines(plan) {
  return plan
    .filter((item) => item.deadline.status === "soon" || item.deadline.status === "open")
    .sort((a, b) => a.deadline.daysLeft - b.deadline.daysLeft);
}

const inBrowser = typeof window !== "undefined" && typeof window.addEventListener === "function";
const browserStorage = () => {
  try {
    return window.localStorage ?? memoryStorage();
  } catch {
    return memoryStorage();
  }
};

/** The page's single plan store. */
export const planStore = inBrowser
  ? createPlanStore({ storage: browserStorage(), events: window })
  : createPlanStore();
