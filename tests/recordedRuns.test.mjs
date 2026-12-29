import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const DATA = read("../public/data/opportunities.json");

for (const [language, name] of [
  ["en", "English"],
  ["so", "Somali"],
])
  test(`the recorded example in ${name} is a complete, grounded run`, async () => {
    const run = JSON.parse(read(`../src/config/recordedRuns/${language}.json`));
    const { replyLanguage } = await import("../public/core/reply-language.js");
    assert.equal(replyLanguage(run.question), name);
    assert.equal(replyLanguage(run.answer.replace(/[*_`(].*?[*_`)]/g, " ")), name);
    assert.match(run.recordedOn, /^2\d{3}-\d{2}-\d{2}$/);
    assert.ok(run.model);
    assert.deepEqual(
      [...new Set(run.steps.map((s) => s.agent))],
      ["opportunity_concierge", "opportunity_researcher"],
    );
    const links = run.answer.match(/https:\/\/[^\s)\]]+/g);
    assert.ok(links.length >= 3);
    for (const link of links) assert.ok(DATA.includes(link), link);
    assert.doesNotMatch(JSON.stringify(run), /sk-|AIza|Bearer/);
  });
