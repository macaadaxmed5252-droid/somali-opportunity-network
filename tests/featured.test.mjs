import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toRecord } from "../public/core/opportunity-schema.js";
import { byFeatured, featuredCards, featuredPerCategory } from "../src/lib/featured.js";

const live = JSON.parse(
  readFileSync(new URL("../public/data/opportunities.json", import.meta.url)),
).records.map(toRecord);
const isClosed = (r, day) => r.deadline.type === "closed" || (r.deadline.date && r.deadline.date < day);

test("the home page never leads with a closed round", () => {
  for (const day of ["2026-12-28", "2027-02-21", "2027-08-01"]) {
    const cards = featuredCards(live, day);
    assert.equal(cards.length, 3);
    for (const record of [...cards, ...featuredPerCategory(live, ["scholarship", "course"], day)])
      assert.ok(!isClosed(record, day), `${day}: ${record.id}`);
  }
});

test("a dated round open to Somalia comes first, a grant before a loan", () => {
  assert.deepEqual(
    featuredCards(live, "2026-12-28").map((r) => r.id),
    ["turkiye-isdb-joint-2027-graduate", "turkiye-isdb-joint-2027-undergraduate", "harvard-cs50x"],
  );
  assert.equal(byFeatured(live, "2026-12-28").length, live.length);
});
