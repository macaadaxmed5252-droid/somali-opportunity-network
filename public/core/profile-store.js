// The visitor's readiness profile (T18, "Ma u qalantaa?"): a few facts about their studies,
// work and English, kept ONLY in this browser: in localStorage (kept until deleted), or, on a
// shared device, in sessionStorage (forgotten when the tab closes). Nothing is sent to a server:
// the site has none. The page and the website actions share ONE instance, because both
// import this module by the same URL, "/core/profile-store.js" (see opportunity-store.js).
//
// Only the visitor changes the profile, on the profile page. The assistant has no action that
// writes it; check_my_readiness reads the comparison, not the profile's values.
//
// Same contract as the opportunity store: subscribe/getSnapshot for React, getState() as a
// plain copy, and operations that refuse by returning {ok: false, reason, field}.
import { EDUCATION_LEVELS } from "./opportunity-schema.js";
import { LANGUAGE_TESTS } from "./readiness.js";

export { EDUCATION_LEVELS } from "./opportunity-schema.js";
export {
  LANGUAGE_TESTS,
  READINESS_STATUSES,
  VERDICTS,
  checkRequirement,
  compareReadiness,
  evaluateReadiness,
} from "./readiness.js";

export const PROFILE_KEY = "son:profile:v1";
export const PROFILE_FIELDS = ["education", "workYears", "age", "languageTest", "languageScore"];

const refuse = (reason, field) => ({ ok: false, reason, field });
const empty = (v) => v === null || v === undefined || v === "";
const toNumber = (v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v);

/**
 * Checks a profile, from the page's form (strings) or from storage (numbers). Empty values
 * mean "not given". Returns {ok: true, profile} or a refusal naming the field.
 */
export function validateProfile(input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return refuse("The profile must be an object.", "profile");
  for (const key of Object.keys(input))
    if (!PROFILE_FIELDS.includes(key) && key !== "updatedOn" && key !== "avatar")
      return refuse(`${key} is not a profile field.`, key);

  const profile = { education: null, workYears: null, age: null, languageTest: null, languageScore: null };

  if (!empty(input.education)) {
    if (!(input.education in EDUCATION_LEVELS))
      return refuse("Choose your highest completed education from the list.", "education");
    profile.education = input.education;
  }
  if (!empty(input.workYears)) {
    const years = toNumber(input.workYears);
    if (!Number.isInteger(years) || years < 0 || years > 50)
      return refuse("Work experience must be a whole number of years from 0 to 50.", "workYears");
    profile.workYears = years;
  }
  if (!empty(input.age)) {
    const age = toNumber(input.age);
    if (!Number.isInteger(age) || age < 10 || age > 99)
      return refuse("Age must be a whole number from 10 to 99.", "age");
    profile.age = age;
  }
  if (!empty(input.languageTest)) {
    if (!(input.languageTest in LANGUAGE_TESTS))
      return refuse("Choose a test from the list.", "languageTest");
    profile.languageTest = input.languageTest;
  }
  if (!empty(input.languageScore)) {
    if (!profile.languageTest) return refuse("Choose the test before giving a score.", "languageScore");
    const { label, min, max, step } = LANGUAGE_TESTS[profile.languageTest];
    const score = toNumber(input.languageScore);
    const onStep = Number.isFinite(score) && Math.abs(score / step - Math.round(score / step)) < 1e-9;
    if (!Number.isFinite(score) || score < min || score > max || !onStep)
      return refuse(`A ${label} score is from ${min} to ${max}, in steps of ${step}.`, "languageScore");
    profile.languageScore = score;
  }
  if (!empty(input.avatar)) {
    const avatar = input.avatar;
    if (
      typeof avatar !== "string" ||
      avatar.length > 65536 ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar)
    )
      return refuse("Choose a valid JPEG profile photo.", "avatar");
    try {
      const bytes = atob(avatar.slice(23));
      if (
        bytes.charCodeAt(0) !== 255 ||
        bytes.charCodeAt(1) !== 216 ||
        bytes.charCodeAt(bytes.length - 2) !== 255 ||
        bytes.charCodeAt(bytes.length - 1) !== 217
      )
        return refuse("Choose a valid JPEG profile photo.", "avatar");
    } catch {
      return refuse("Choose a valid JPEG profile photo.", "avatar");
    }
    profile.avatar = avatar;
  }

  return { ok: true, profile };
}

const isFilled = (profile) => Boolean(profile.avatar) || PROFILE_FIELDS.some((key) => profile[key] !== null);

/** Reads the stored profile. Anything malformed is ignored, never trusted. */
export function readProfile(storage) {
  try {
    const raw = storage?.getItem(PROFILE_KEY);
    return raw ? parseStoredProfile(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/**
 * Checks a saved profile (from storage or from the visitor's account) and returns it frozen,
 * or null when it is not a valid, filled-in profile. The account server uses it too.
 */
export function parseStoredProfile(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const checked = validateProfile(value);
  if (!checked.ok || !isFilled(checked.profile)) return null;
  const updatedOn = /^\d{4}-\d{2}-\d{2}$/.test(value.updatedOn) ? value.updatedOn : null;
  return Object.freeze({ ...checked.profile, updatedOn });
}

const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
};

/**
 * Creates a profile store. The page uses `profileStore` below; tests create their own.
 * `storage` keeps the profile until it is deleted; `session` keeps it only for this tab
 * ("shared device"). A profile lives in one of the two, never both.
 */
export function createProfileStore({
  storage = memoryStorage(),
  session = memoryStorage(),
  now = () => new Date(),
  events = null,
} = {}) {
  const listeners = new Set();
  const inSession = readProfile(session);
  let snapshot = Object.freeze({
    version: 0,
    profile: inSession ?? readProfile(storage),
    shared: inSession !== null,
  });
  const remove = (where) => {
    try {
      where.removeItem(PROFILE_KEY);
    } catch {
      // blocked storage: nothing was stored there either
    }
  };

  function commit(profile, shared = snapshot.shared) {
    snapshot = Object.freeze({ version: snapshot.version + 1, profile, shared });
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        globalThis.reportError?.(error);
      }
    }
  }

  // Another tab changed the profile: adopt it (validated like any stored value).
  function onStorage(event) {
    if (event.key !== PROFILE_KEY && event.key !== null) return;
    if (snapshot.shared) return; // this tab keeps its own shared-device profile
    const next = readProfile(storage);
    if (JSON.stringify(next) !== JSON.stringify(snapshot.profile)) commit(next);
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
    subscriberCount: () => listeners.size,

    /** A plain copy for non-React code. */
    getState: () => ({
      version: snapshot.version,
      profile: snapshot.profile ? { ...snapshot.profile } : null,
      shared: snapshot.shared,
    }),

    /**
     * Saves the whole profile (the page's form). An all-empty profile is removed instead.
     * `shared: true` keeps it only until this tab closes; the default keeps the current mode.
     */
    save(input, { shared = snapshot.shared } = {}) {
      if (typeof shared !== "boolean") return refuse("shared must be true or false.", "shared");
      const checked = validateProfile(input);
      if (!checked.ok) return checked;
      if (!isFilled(checked.profile)) return store.clear();
      const profile = Object.freeze({ ...checked.profile, updatedOn: now().toISOString().slice(0, 10) });
      let persisted = true;
      try {
        (shared ? session : storage).setItem(PROFILE_KEY, JSON.stringify(profile));
      } catch {
        persisted = false; // storage full or blocked: the profile still works for this visit
      }
      remove(shared ? storage : session); // never in both places
      commit(profile, shared);
      return { ok: true, changed: true, persisted, shared, profile: { ...profile } };
    },

    /**
     * Puts a saved profile in place as it is, keeping its date (used when the visitor's
     * account brings their profile to this browser). null deletes it. The mode is kept.
     */
    replace(value) {
      if (value === null) return store.clear();
      const profile = parseStoredProfile(value);
      if (!profile) return refuse("That is not a valid profile.", "profile");
      if (JSON.stringify(profile) === JSON.stringify(snapshot.profile)) return { ok: true, changed: false };
      try {
        (snapshot.shared ? session : storage).setItem(PROFILE_KEY, JSON.stringify(profile));
      } catch {
        // storage full or blocked: it still works for this visit
      }
      commit(profile);
      return { ok: true, changed: true, profile: { ...profile } };
    },

    /** Deletes the profile from this browser (both places). */
    clear() {
      const had = snapshot.profile !== null;
      remove(storage);
      remove(session);
      if (had) commit(null);
      return { ok: true, changed: had, profile: null };
    },
  };
  return store;
}

const inBrowser = typeof window !== "undefined" && typeof window.addEventListener === "function";
const browserStorage = (name) => {
  try {
    return window[name] ?? memoryStorage();
  } catch {
    return memoryStorage(); // storage blocked (privacy settings): keep it for this visit
  }
};

/** The page's single profile store. */
export const profileStore = inBrowser
  ? createProfileStore({
      storage: browserStorage("localStorage"),
      session: browserStorage("sessionStorage"),
      events: window,
    })
  : createProfileStore();
