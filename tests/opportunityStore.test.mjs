// Unit tests for the shared store (public/core/opportunity-store.js): loading states, saved
// list operations, subscriptions, duplicates, missing records, invalid data, persistence.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createOpportunityStore,
  MAX_SAVED,
  parseDataset,
  readSavedIds,
  STORAGE_KEY,
} from "../public/core/opportunity-store.js";
import * as query from "../public/core/opportunity-query.js";
import * as config from "../src/config/opportunities.js";

import * as schema from "../public/core/opportunity-schema.js";

// The demonstration fixture keeps these tests independent of the live dataset.
const DATA = JSON.parse(readFileSync(new URL("./fixtures/demo-opportunities.json", import.meta.url)));
const A = "demo-python-beginners";
const B = "demo-cloud-bootcamp";
const clone = (v) => JSON.parse(JSON.stringify(v));

function memoryStorage(initial) {
  const map = new Map(initial === undefined ? [] : [[STORAGE_KEY, initial]]);
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
}
function fakeEvents() {
  const handlers = new Set();
  return {
    handlers,
    addEventListener: (type, h) => type === "storage" && handlers.add(h),
    removeEventListener: (type, h) => type === "storage" && handlers.delete(h),
    fire: (event) => [...handlers].forEach((h) => h(event)),
  };
}
function setup({ data = DATA, stored, loadData } = {}) {
  const storage = memoryStorage(stored);
  const events = fakeEvents();
  let calls = 0;
  const store = createOpportunityStore({
    loadData: loadData ?? (async () => (calls++, clone(data))),
    storage,
    events,
    now: () => new Date("2026-12-13T10:00:00Z"),
  });
  return { store, storage, events, calls: () => calls };
}
const saved = (storage) => JSON.parse(storage.getItem(STORAGE_KEY));

// ------------------------------------------------------------------ loading states

test("load: idle → loading → ready, one download for concurrent and repeated calls", async () => {
  const { store, calls } = setup();
  const seen = [];
  store.subscribe(() => seen.push(store.getSnapshot().records.status));
  assert.equal(store.getSnapshot().records.status, "idle");
  const [a, b] = [store.load(), store.load()];
  assert.equal(a, b, "concurrent calls share one promise");
  assert.equal(store.getSnapshot().records.status, "loading");
  assert.deepEqual(await a, { ok: true, status: "ready" });
  await store.load();
  assert.equal(calls(), 1);
  assert.deepEqual(seen, ["loading", "ready"]);
  assert.equal(store.getSnapshot().records.items.length, 6);
  assert.equal(store.getSnapshot().version, 2);
});

test("load error → status error; no automatic retry; forced retry recovers", async () => {
  let fail = true;
  const { store } = setup({
    loadData: async () => (fail ? Promise.reject(new Error("HTTP 503")) : clone(DATA)),
  });
  const result = await store.load();
  assert.equal(result.ok, false);
  assert.equal(store.getSnapshot().records.status, "error");
  assert.equal(store.getSnapshot().records.error, "HTTP 503");
  assert.equal((await store.load()).status, "error", "no retry without force");
  fail = false;
  assert.equal((await store.load({ force: true })).status, "ready");
  assert.equal(store.getSnapshot().records.error, null);
});

test("operations before the data is ready are refused, not guessed", async () => {
  const { store } = setup();
  for (const r of [store.save(A), store.search({}), store.getOpportunity(A), store.listSaved()]) {
    assert.equal(r.ok, false);
    assert.equal(r.field, "records");
  }
});

// ------------------------------------------------------------------ invalid data

test("invalid data file: bad JSON, wrong shape", async () => {
  const bad = setup({ loadData: async () => JSON.parse("{not json") });
  await bad.store.load();
  assert.equal(bad.store.getSnapshot().records.error, "The opportunity data file is not valid JSON.");
  for (const data of [
    null,
    [],
    { schemaVersion: 1, records: [] },
    { schemaVersion: schema.SCHEMA_VERSION, records: "x" },
  ]) {
    assert.throws(() => parseDataset(data), /unexpected format/);
  }
});

test("invalid records are dropped and reported; valid ones are kept", () => {
  const good = DATA.records[0];
  const variants = [
    { ...good, id: "Bad Id" },
    { ...good, id: "x-1", official_url: "javascript:alert(1)" },
    { ...good, id: "x-2", source_url: "http://example.org/" },
    { ...good, id: "x-3", apply_url: "https://example.org/apply" }, // unknown field
    { ...good, id: "x-4", category: "loans" },
    { ...good, id: "x-5", deadline: { kind: "fixed", date: "2027-13-45", note: null } },
    { ...good, id: "x-6", title: "" },
    { ...good, id: "x-7", tags: [] },
    { ...good, id: "x-8", country_restrictions: { ...good.country_restrictions, somalia: "maybe" } },
    { ...good, id: "x-9", verification_status: "unverified" },
    "not an object",
    good, // duplicate of the first record
  ];
  const { items, rejected } = parseDataset({
    schemaVersion: schema.SCHEMA_VERSION,
    dataset: "demo",
    records: [good, ...variants],
  });
  assert.deepEqual(
    items.map((r) => r.id),
    [good.id],
  );
  assert.equal(rejected.length, variants.length);
  assert.equal(rejected.at(-1).problem, "id: duplicate id");
  assert.match(rejected[1].problem, /^official_url: .*https/);
  assert.match(rejected[9].problem, /unverified records are not shown/);
});

test("a verified file shows verified records only, never demonstration ones", () => {
  const demo = DATA.records[0];
  const real = { ...demo, id: "real-record", verification_status: "verified" };
  const { items, rejected, notice } = parseDataset({
    schemaVersion: schema.SCHEMA_VERSION,
    dataset: "verified",
    records: [demo, real],
  });
  assert.deepEqual(
    items.map((r) => [r.id, r.status]),
    [["real-record", "verified"]],
  );
  assert.equal(rejected[0].id, demo.id);
  assert.equal(notice, null, "a verified file has no demonstration notice");
});

test("stored saved list: malformed values are ignored", () => {
  const cases = [
    ["not json", []],
    ['{"a":1}', []],
    ['["demo-a", 42, "<script>", "demo-a", "Upper", "demo-b"]', ["demo-a", "demo-b"]],
    [
      JSON.stringify(Array.from({ length: 300 }, (_, i) => `id-${i}`)),
      Array.from({ length: MAX_SAVED }, (_, i) => `id-${i}`),
    ],
  ];
  for (const [raw, expected] of cases)
    assert.deepEqual(readSavedIds(memoryStorage(raw)), expected, raw.slice(0, 30));
  assert.deepEqual(
    readSavedIds({
      getItem: () => {
        throw new Error("blocked");
      },
    }),
    [],
  );
});

// ------------------------------------------------------------------ add / remove / duplicates / missing

test("add: saves, persists, bumps the version, notifies once", async () => {
  const { store, storage } = setup();
  await store.load();
  let notified = 0;
  store.subscribe(() => notified++);
  const v = store.getSnapshot().version;
  const r = store.save(A);
  assert.equal(r.ok, true);
  assert.equal(r.changed, true);
  assert.equal(r.persisted, true);
  assert.deepEqual(r.saved.ids, [A]);
  assert.equal(r.version, v + 1);
  assert.deepEqual(saved(storage), [A]);
  assert.equal(notified, 1);
  store.save(B);
  assert.deepEqual(store.getSnapshot().saved.ids, [B, A], "newest first");
});

test("duplicate save and duplicate remove change nothing", async () => {
  const { store } = setup();
  await store.load();
  store.save(A);
  const before = store.getSnapshot();
  let notified = 0;
  store.subscribe(() => notified++);
  const again = store.save(A);
  assert.equal(again.ok, true);
  assert.equal(again.changed, false);
  assert.equal(again.note, "Already saved.");
  assert.equal(store.getSnapshot(), before, "same snapshot: no change, no re-render");
  store.remove(A);
  const removedTwice = store.remove(A);
  assert.equal(removedTwice.changed, false);
  assert.equal(notified, 1, "only the real removal notified");
});

test("remove and clear", async () => {
  const { store, storage } = setup();
  await store.load();
  store.save(A);
  store.save(B);
  assert.equal(store.remove(A).changed, true);
  assert.deepEqual(saved(storage), [B]);
  const cleared = store.clearSaved();
  assert.equal(cleared.removed, 1);
  assert.deepEqual(saved(storage), []);
  assert.equal(store.clearSaved().changed, false);
});

test("invalid and unknown ids are refused without changes", async () => {
  const { store } = setup();
  await store.load();
  const v = store.getSnapshot().version;
  for (const id of [undefined, 42, "", "Demo-A", "<img src=x>", "a".repeat(81), { id: A }]) {
    for (const op of ["save", "remove", "getOpportunity"]) {
      const r = store[op](id);
      assert.equal(r.ok, false, `${op}(${String(id)})`);
      assert.equal(r.field, "id");
    }
  }
  const unknown = store.save("demo-not-a-record");
  assert.equal(unknown.ok, false);
  assert.match(unknown.reason, /No opportunity has the id/);
  assert.equal(store.getOpportunity("demo-not-a-record").ok, false);
  assert.equal(store.getSnapshot().version, v);
});

test("missing records: saved ids whose records disappeared are reported and can be removed", async () => {
  const { store, storage } = setup({ stored: JSON.stringify([A, "demo-removed-record"]) });
  assert.deepEqual(store.getSnapshot().saved.missingIds, [], "unknown until the data loads");
  await store.load();
  assert.deepEqual(store.getSnapshot().saved.missingIds, ["demo-removed-record"]);
  const list = store.listSaved();
  assert.deepEqual(
    list.items.map((r) => r.id),
    [A],
  );
  assert.deepEqual(list.missingIds, ["demo-removed-record"]);
  assert.equal(store.remove("demo-removed-record").changed, true, "a missing id can still be removed");
  store.save(B);
  assert.deepEqual(saved(storage), [B, A]);
  assert.equal(store.removeMissing().changed, false);
});

test("the saved list is limited", async () => {
  const ids = Array.from({ length: MAX_SAVED }, (_, i) => `gone-${i}`);
  const { store } = setup({ stored: JSON.stringify(ids) });
  await store.load();
  const r = store.save(A);
  assert.equal(r.ok, false);
  assert.match(r.reason, /full/);
  assert.equal(store.removeMissing().removed, MAX_SAVED);
  assert.equal(store.save(A).ok, true);
});

test("blocked storage: the list still works for this visit", async () => {
  const store = createOpportunityStore({
    loadData: async () => clone(DATA),
    storage: {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    },
  });
  await store.load();
  const r = store.save(A);
  assert.equal(r.ok, true);
  assert.equal(r.persisted, false);
  assert.deepEqual(store.getSnapshot().saved.ids, [A]);
});

// ------------------------------------------------------------------ update (other tabs, refresh)

test("update from another tab: storage events are adopted after validation", async () => {
  const { store, storage, events } = setup();
  await store.load();
  let notified = 0;
  store.subscribe(() => notified++);
  storage.map.set(STORAGE_KEY, JSON.stringify([B, A]));
  events.fire({ key: STORAGE_KEY });
  assert.deepEqual(store.getSnapshot().saved.ids, [B, A]);
  events.fire({ key: STORAGE_KEY }); // same value: no change
  events.fire({ key: "unrelated" });
  storage.map.set(STORAGE_KEY, "{garbage");
  events.fire({ key: STORAGE_KEY });
  assert.deepEqual(store.getSnapshot().saved.ids, []);
  assert.equal(notified, 2);
});

test("page refresh: a new store reads the persisted list", async () => {
  const first = setup();
  await first.store.load();
  first.store.save(A);
  first.store.save(B);
  const raw = first.storage.getItem(STORAGE_KEY);
  const second = setup({ stored: raw });
  assert.deepEqual(second.store.getSnapshot().saved.ids, [B, A], "known before the data loads");
  await second.store.load();
  assert.deepEqual(
    second.store.listSaved().items.map((r) => r.id),
    [B, A],
  );
});

// ------------------------------------------------------------------ subscribe / unsubscribe

test("subscribe and unsubscribe; the storage listener exists only while someone listens", async () => {
  const { store, events } = setup();
  await store.load();
  const calls = [];
  const offA = store.subscribe(() => calls.push("a"));
  const offB = store.subscribe(() => calls.push("b"));
  assert.equal(store.subscriberCount(), 2);
  assert.equal(events.handlers.size, 1);
  store.save(A);
  offA();
  offA(); // harmless twice
  store.save(B);
  assert.deepEqual(calls, ["a", "b", "b"]);
  offB();
  assert.equal(store.subscriberCount(), 0);
  assert.equal(events.handlers.size, 0, "no leaked window listener");
  store.remove(A);
  assert.deepEqual(calls, ["a", "b", "b"]);
  assert.throws(() => store.subscribe("not a function"), TypeError);
});

test("a throwing subscriber does not stop the others", async () => {
  const { store } = setup();
  await store.load();
  const reported = [];
  const original = globalThis.reportError;
  globalThis.reportError = (e) => reported.push(e.message);
  try {
    let reached = false;
    store.subscribe(() => {
      throw new Error("boom");
    });
    store.subscribe(() => (reached = true));
    assert.equal(store.save(A).ok, true);
    assert.equal(reached, true);
    assert.deepEqual(reported, ["boom"]);
  } finally {
    globalThis.reportError = original;
  }
});

// ------------------------------------------------------------------ snapshots and state copies

test("snapshot is immutable and stable; getState returns a fresh JSON copy", async () => {
  const { store } = setup();
  await store.load();
  const snap = store.getSnapshot();
  assert.equal(store.getSnapshot(), snap, "same identity without changes");
  assert.ok(Object.isFrozen(snap) && Object.isFrozen(snap.records.items[0].cost));
  assert.throws(() => {
    "use strict";
    snap.saved.ids.push("x");
  }, TypeError);
  const state = store.getState();
  assert.notEqual(store.getState(), state);
  state.saved.ids.push("demo-injected");
  assert.deepEqual(store.getSnapshot().saved.ids, []);
  assert.deepEqual(state.today, { date: "2026-12-13", label: "Sun, Dec 13, 2026" });
  assert.equal(state.version, snap.version);
  assert.equal(state.records.status, "ready");
  assert.equal(state.opportunities.length, 6);
});

test("search validates its options", async () => {
  const { store } = setup();
  await store.load();
  assert.deepEqual(
    store.search({ q: "python" }).items.map((r) => r.id),
    [A],
  );
  for (const [options, field] of [
    [{ category: "loans" }, "category"],
    [{ q: 7 }, "q"],
    [{ q: "x".repeat(101) }, "q"],
    [{ sort: "random" }, "sort"],
    [{ hack: 1 }, "hack"],
    [[], "filters"],
  ])
    assert.equal(store.search(options).field, field, JSON.stringify(options));
});

// ------------------------------------------------------------------ one vocabulary

test("the UI option lists match the store's vocabulary", () => {
  assert.deepEqual(
    config.CATEGORIES.map((c) => c.id),
    query.CATEGORIES,
  );
  assert.deepEqual(Object.keys(config.ELIGIBILITY_GRADES), query.ELIGIBILITY_GRADES);
  assert.deepEqual(Object.keys(config.COST_TYPES), query.COST_TYPES);
  assert.deepEqual(Object.keys(config.CERTIFICATE_TYPES), schema.CERTIFICATE_TYPES);
  assert.deepEqual(query.CATEGORIES, schema.CATEGORIES);
  assert.deepEqual(
    config.SORT_OPTIONS.map((o) => o.value),
    query.SORTS,
  );
  assert.deepEqual(config.ELIGIBILITY_FILTERS.map((o) => o.value).filter(Boolean), query.ELIGIBILITY_FILTERS);
  assert.deepEqual(config.COST_FILTERS.map((o) => o.value).filter(Boolean), query.COST_FILTERS);
  assert.equal(config.MAX_QUERY_LENGTH, query.MAX_QUERY_LENGTH);
  assert.equal(config.STALE_AFTER_DAYS, schema.STALE_AFTER_DAYS);
});
