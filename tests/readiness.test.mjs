// Tests for the readiness check (public/core/readiness.js, T18): each requirement kind against
// a profile, the overall verdict, the order, and that no reason repeats the profile's values.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toRecord } from "../public/core/opportunity-schema.js";
import { checkRequirement, compareReadiness, evaluateReadiness } from "../public/core/readiness.js";

const LIVE = JSON.parse(readFileSync(new URL("../public/data/opportunities.json", import.meta.url)));
const record = (id) => toRecord(LIVE.records.find((r) => r.id === id));
const profile = (values) => ({
  education: null,
  workYears: null,
  age: null,
  languageTest: null,
  languageScore: null,
  ...values,
});
const status = (q, p) => checkRequirement(q, p).status;

test("open is always met; other is always for the visitor to check", () => {
  assert.equal(status({ kind: "open" }, null), "met");
  assert.equal(status({ kind: "other" }, profile({ education: "doctoral" })), "unknown");
});

test("education compares completed levels in order", () => {
  const q = { kind: "education", minEducation: "bachelor" };
  assert.equal(status(q, profile({})), "unknown", "not given");
  assert.equal(status(q, profile({ education: "secondary" })), "not_met");
  assert.equal(status(q, profile({ education: "diploma" })), "not_met");
  assert.equal(status(q, profile({ education: "bachelor" })), "met");
  assert.equal(status(q, profile({ education: "masters" })), "met");
});

test("work experience and age use the stated numbers only", () => {
  const work = { kind: "work_experience", minYears: 2 };
  assert.equal(status(work, profile({})), "unknown");
  assert.equal(status(work, profile({ workYears: 1 })), "not_met");
  assert.equal(status(work, profile({ workYears: 2 })), "met");
  const age = { kind: "age", maxAge: 24 };
  assert.equal(status(age, profile({})), "unknown");
  assert.equal(status(age, profile({ age: 24 })), "met", "the limit itself is inside");
  assert.equal(status(age, profile({ age: 25 })), "not_met");
  assert.equal(status({ kind: "age", minAge: 18 }, profile({ age: 17 })), "not_met");
  assert.equal(status({ kind: "age", minAge: 18 }, profile({ age: 18 })), "met");
});

test("language: met or not met only against a named minimum score", () => {
  const scored = {
    kind: "language",
    tests: [
      { test: "IELTS", minScore: 6.5 },
      { test: "TOEFL iBT", minScore: 90 },
    ],
  };
  assert.equal(status(scored, profile({})), "unknown", "no test in the profile");
  assert.equal(status(scored, profile({ languageTest: "ielts", languageScore: 7 })), "met");
  assert.equal(status(scored, profile({ languageTest: "ielts", languageScore: 6 })), "not_met");
  assert.equal(
    status(scored, profile({ languageTest: "toefl", languageScore: 90 })),
    "met",
    "TOEFL iBT is TOEFL",
  );
  assert.equal(status(scored, profile({ languageTest: "ielts" })), "unknown", "score not given");
  assert.equal(
    status(scored, profile({ languageTest: "duolingo", languageScore: 120 })),
    "unknown",
    "test not named",
  );
  const noScore = { kind: "language", tests: [{ test: "TOEFL", minScore: null }] };
  assert.equal(status(noScore, profile({ languageTest: "toefl", languageScore: 110 })), "unknown");
  assert.equal(
    status({ kind: "language", tests: [] }, profile({ languageTest: "ielts", languageScore: 9 })),
    "unknown",
  );
});

test("verdicts on real records: missed, partly known, all met, none recorded", () => {
  const chevening = record("chevening-scholarships");
  const short = evaluateReadiness(chevening, profile({ education: "bachelor", workYears: 1 }));
  assert.equal(short.verdict, "misses_some");
  assert.deepEqual([short.met, short.notMet, short.unknown, short.total], [1, 1, 3, 5]);
  assert.equal(
    evaluateReadiness(chevening, profile({ education: "bachelor", workYears: 3 })).verdict,
    "partly_known",
  );
  assert.equal(
    evaluateReadiness(record("harvard-cs50x"), null).verdict,
    "meets_all_listed",
    "open to everyone",
  );
  assert.equal(evaluateReadiness(record("freecodecamp"), profile({})).verdict, "none_recorded");
  const msp = evaluateReadiness(
    record("isdb-merit-phd-msp"),
    profile({ education: "masters", age: 36, workYears: 3 }),
  );
  assert.equal(msp.items.find((i) => i.kind === "age").status, "not_met");
  assert.equal(msp.items.find((i) => i.kind === "education").status, "met");
  for (const item of msp.items) assert.ok(item.text && item.sourceUrl.startsWith("https://"));
});

test("reasons never repeat the visitor's own values", () => {
  const p = profile({
    education: "masters",
    workYears: 13,
    age: 47,
    languageTest: "ielts",
    languageScore: 8.5,
  });
  for (const r of LIVE.records) {
    for (const item of evaluateReadiness(toRecord(r), p).items) {
      assert.doesNotMatch(item.reason, /\b(13|47|8\.5)\b/, `${r.id}: ${item.reason}`);
    }
  }
});

test("best fit first", () => {
  const rows = [
    { verdict: "misses_some", met: 3, notMet: 1 },
    { verdict: "partly_known", met: 1, notMet: 0 },
    { verdict: "meets_all_listed", met: 1, notMet: 0 },
    { verdict: "partly_known", met: 2, notMet: 0 },
  ].sort(compareReadiness);
  assert.deepEqual(
    rows.map((r) => `${r.verdict}:${r.met}`),
    ["meets_all_listed:1", "partly_known:2", "partly_known:1", "misses_some:3"],
  );
});
