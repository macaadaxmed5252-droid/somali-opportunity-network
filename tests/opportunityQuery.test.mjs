import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { queryOpportunities, scoreRecord } from "../public/core/opportunity-query.js";
import { toRecord, validateRecord } from "../public/core/opportunity-schema.js";
import { filtersToParams, hasActiveFilters, readFilters } from "../src/services/opportunityFilters.js";

const rawDemo = JSON.parse(
  readFileSync(new URL("./fixtures/demo-opportunities.json", import.meta.url)),
).records;
const demoOpportunities = rawDemo.map(toRecord);

const TODAY = "2026-12-13";
const ids = (list) => list.map((r) => r.id);
const run = (params) => queryOpportunities(demoOpportunities, readFilters(params), TODAY);

test("readFilters drops invalid values and trims the query", () => {
  const f = readFilters(
    new URLSearchParams("q=%20%20python%20%20&category=hacking&sort=zzz&eligibility=x&cost=no_cost"),
  );
  assert.deepEqual(f, { q: "python", category: "", sort: "relevance", eligibility: "", cost: "no_cost" });
  assert.equal(readFilters({ q: "x".repeat(500) }).q.length, 100);
});

test("filtersToParams leaves out defaults", () => {
  assert.deepEqual(
    filtersToParams({ q: "", category: "course", sort: "relevance", eligibility: "", cost: "" }),
    {
      category: "course",
    },
  );
  assert.equal(hasActiveFilters(readFilters({})), false);
  assert.equal(hasActiveFilters(readFilters({ q: "a" })), true);
});

test("every query word must match; title outranks summary", () => {
  assert.equal(scoreRecord(demoOpportunities[3], "python beginners"), 6);
  assert.equal(scoreRecord(demoOpportunities[3], "python rust"), 0);
  assert.deepEqual(ids(run({ q: "python" })), ["demo-python-beginners"]);
  assert.deepEqual(ids(run({ q: "PYTHON" })), ["demo-python-beginners"]);
});

test("category, eligibility and cost filters", () => {
  assert.deepEqual(ids(run({ category: "scholarship" })), [
    "demo-undergraduate-scholarship",
    "demo-masters-scholarship",
  ]);
  assert.ok(
    run({ eligibility: "confirmed" }).every((r) =>
      ["explicit", "all_countries"].includes(r.somaliaEligibility.grade),
    ),
  );
  assert.deepEqual(ids(run({ eligibility: "not_stated" })), ["demo-python-beginners"]);
  assert.ok(!ids(run({ cost: "no_cost" })).includes("demo-masters-scholarship"));
  assert.deepEqual(run({ q: "nothing-matches-this" }), []);
});

test("deadline sort: open fixed deadlines soonest first, then rolling, then unknown", () => {
  const order = ids(run({ sort: "deadline" }));
  assert.deepEqual(order.slice(0, 3), [
    "demo-masters-scholarship",
    "demo-cloud-bootcamp",
    "demo-undergraduate-scholarship",
  ]);
  assert.equal(order.at(-1), "demo-javascript-practice");
});

test("closed deadlines sort after unknown ones", () => {
  const order = ids(queryOpportunities(demoOpportunities, readFilters({ sort: "deadline" }), "2027-02-01"));
  assert.equal(order[0], "demo-cloud-bootcamp");
  assert.equal(order.at(-1), "demo-masters-scholarship");
});

test("title and verified sorts", () => {
  const titles = run({ sort: "title" }).map((r) => r.title);
  assert.deepEqual(
    titles,
    [...titles].sort((a, b) => a.localeCompare(b, "en")),
  );
  assert.equal(run({ sort: "verified" })[0].id, "demo-web-development-course");
});

test("demo records are clearly marked and use reserved example domains", () => {
  for (const r of demoOpportunities) {
    assert.equal(r.status, "demo", r.id);
    assert.ok(r.id.startsWith("demo-"), r.id);
    for (const url of [r.officialUrl, ...r.sources.map((s) => s.url), r.somaliaEligibility.sourceUrl].filter(
      Boolean,
    ))
      assert.match(url, /^https:\/\/example\.org\//, `${r.id}: ${url}`);
    assert.equal(r.applicationUrl, undefined, `${r.id} must not have an application link`);
  }
  for (const raw of rawDemo)
    assert.deepEqual(validateRecord(raw), [], `${raw.id} must pass record validation`);
});
