// Tests for the readiness profile store (public/core/profile-store.js, T18): validation of the
// form's values, storage in this browser only, deleting, other tabs and subscriptions.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PROFILE_KEY,
  createProfileStore,
  readProfile,
  validateProfile,
} from "../public/core/profile-store.js";

const memory = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
};
const fixedNow = () => new Date("2026-12-19T10:00:00Z");

test("form values (strings) become a typed profile; empty means not given", () => {
  const result = validateProfile({
    education: "bachelor",
    workYears: "2",
    age: "",
    languageTest: "ielts",
    languageScore: "6.5",
  });
  assert.deepEqual(result, {
    ok: true,
    profile: { education: "bachelor", workYears: 2, age: null, languageTest: "ielts", languageScore: 6.5 },
  });
});

test("bad values are refused with the field to fix", () => {
  const field = (input) => validateProfile(input).field;
  assert.equal(field({ education: "phd" }), "education");
  assert.equal(field({ workYears: "2.5" }), "workYears");
  assert.equal(field({ workYears: "-1" }), "workYears");
  assert.equal(field({ age: "9" }), "age");
  assert.equal(field({ age: "abc" }), "age");
  assert.equal(field({ languageTest: "cambridge" }), "languageTest");
  assert.equal(field({ languageScore: "7" }), "languageScore", "a score needs its test");
  assert.equal(
    field({ languageTest: "ielts", languageScore: "6.3" }),
    "languageScore",
    "IELTS goes in halves",
  );
  assert.equal(field({ languageTest: "toefl", languageScore: "121" }), "languageScore");
  assert.equal(field({ password: "x" }), "password", "unknown fields are refused");
  assert.equal(validateProfile(null).ok, false);
});

test("save keeps the profile in storage with today's date; a new store reads it back", () => {
  const storage = memory();
  const store = createProfileStore({ storage, now: fixedNow });
  const saved = store.save({ education: "masters", age: "30" });
  assert.equal(saved.ok, true);
  assert.equal(saved.persisted, true);
  assert.equal(JSON.parse(storage.map.get(PROFILE_KEY)).updatedOn, "2026-12-19");
  const again = createProfileStore({ storage });
  assert.equal(again.getSnapshot().profile.education, "masters");
  assert.equal(again.getSnapshot().profile.age, 30);
});

test("a refused save changes nothing", () => {
  const store = createProfileStore({ storage: memory() });
  store.save({ age: "25" });
  const before = store.getSnapshot();
  assert.equal(store.save({ age: "200" }).ok, false);
  assert.equal(store.getSnapshot(), before);
});

test("delete removes it; saving an empty form deletes too", () => {
  const storage = memory();
  const store = createProfileStore({ storage });
  store.save({ workYears: "3" });
  assert.deepEqual(store.clear(), { ok: true, changed: true, profile: null });
  assert.equal(storage.map.has(PROFILE_KEY), false);
  assert.equal(store.clear().changed, false, "deleting twice is harmless");
  store.save({ workYears: "3" });
  store.save({ education: "", workYears: "" });
  assert.equal(store.getSnapshot().profile, null);
  assert.equal(storage.map.has(PROFILE_KEY), false);
});

test("malformed or tampered storage is ignored", () => {
  for (const raw of ["{", "[]", '{"age":5}', '{"education":"wizard"}', '{"admin":true}', "{}"])
    assert.equal(readProfile(memory({ [PROFILE_KEY]: raw })), null, raw);
  assert.equal(
    readProfile({
      getItem: () => {
        throw new Error("blocked");
      },
    }),
    null,
  );
});

test("blocked storage: the profile still works for this visit", () => {
  const store = createProfileStore({
    storage: {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
      removeItem() {},
    },
  });
  const result = store.save({ age: "22" });
  assert.equal(result.ok, true);
  assert.equal(result.persisted, false);
  assert.equal(store.getSnapshot().profile.age, 22);
});

test("another tab's change is adopted; subscribers are told once; unsubscribe removes the listener", () => {
  const storage = memory();
  const events = new EventTarget();
  const store = createProfileStore({ storage, events });
  let calls = 0;
  const stop = store.subscribe(() => calls++);
  storage.setItem(PROFILE_KEY, JSON.stringify({ education: "diploma" }));
  const event = new Event("storage");
  event.key = PROFILE_KEY;
  events.dispatchEvent(event);
  assert.equal(store.getSnapshot().profile.education, "diploma");
  assert.equal(calls, 1);
  events.dispatchEvent(event);
  assert.equal(calls, 1, "the same value again changes nothing");
  stop();
  stop();
  assert.equal(store.subscriberCount(), 0);
});

test("shared device: kept only in this tab's session, never in both places, and forgotten with it", () => {
  const storage = memory();
  const session = memory();
  const store = createProfileStore({ storage, session });
  store.save({ age: "25" });
  assert.equal(storage.map.has(PROFILE_KEY), true);
  const shared = store.save({ age: "25" }, { shared: true });
  assert.equal(shared.shared, true);
  assert.equal(session.map.has(PROFILE_KEY), true);
  assert.equal(storage.map.has(PROFILE_KEY), false, "moved, not copied");
  assert.equal(store.getSnapshot().shared, true);
  assert.equal(store.save({ age: "26" }).shared, true, "the mode is kept on the next save");
  // A new tab (an empty session) on the same browser sees no profile.
  assert.equal(createProfileStore({ storage, session: memory() }).getSnapshot().profile, null);
  // The same tab after a reload reads it back from the session.
  assert.equal(createProfileStore({ storage, session }).getSnapshot().profile.age, 26);
  assert.equal(store.save({ age: "26" }, { shared: "yes" }).field, "shared");
  store.clear();
  assert.equal(session.map.has(PROFILE_KEY) || storage.map.has(PROFILE_KEY), false);
  assert.equal(store.getSnapshot().profile, null);
});
