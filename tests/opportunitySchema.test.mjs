// Unit tests for the data schema (public/core/opportunity-schema.js) and the live dataset
// (public/data/opportunities.json): invalid URLs, missing fields, duplicate ids, incorrect
// categories, expired deadlines, unverified records, and the research rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CATEGORIES,
  isHttpsUrl,
  SCHEMA_VERSION,
  STALE_AFTER_DAYS,
  toRecord,
  validateDataset,
  validateRecord,
} from "../public/core/opportunity-schema.js";

const LIVE = JSON.parse(readFileSync(new URL("../public/data/opportunities.json", import.meta.url)));
const TODAY = "2026-12-19";
const clone = (v) => JSON.parse(JSON.stringify(v));
const base = () => clone(LIVE.records.find((r) => r.id === "harvard-cs50x"));
const problems = (record, options = { today: TODAY }) => validateRecord(record, options);
const has = (list, pattern) => list.some((p) => pattern.test(p));
const dataset = (records, extra = {}) => ({
  schemaVersion: SCHEMA_VERSION,
  dataset: "verified",
  records,
  ...extra,
});

// ------------------------------------------------------------------ the live dataset

test("the live dataset passes the publishing check", () => {
  const result = validateDataset(LIVE, { today: TODAY, publish: true });
  assert.deepEqual(result.errors, []);
  assert.ok(result.count >= 10, "a manageable but useful number of records");
});

test("the live dataset covers all four categories with real, verified records", () => {
  assert.equal(LIVE.dataset, "verified");
  for (const category of CATEGORIES)
    assert.ok(
      LIVE.records.some((r) => r.category === category),
      `at least one ${category}`,
    );
  for (const r of LIVE.records) {
    assert.equal(r.verification_status, "verified", r.id);
    assert.doesNotMatch(JSON.stringify(r), /example\.(org|com)|demo-/, `${r.id} has no placeholder content`);
  }
});

test("Somalia eligibility is claimed only with a quote and its official page", () => {
  for (const r of LIVE.records) {
    const c = r.country_restrictions;
    if (c.somalia === "unknown") {
      assert.equal(c.scope, "not_stated", r.id);
      continue;
    }
    assert.ok(c.evidence && isHttpsUrl(c.source_url), r.id);
  }
  const confirmed = LIVE.records
    .filter((r) => r.country_restrictions.somalia === "eligible")
    .map((r) => r.id);
  const unknown = LIVE.records.filter((r) => r.country_restrictions.somalia === "unknown");
  assert.ok(
    confirmed.length > 0 && unknown.length > 0,
    "the dataset does not claim every record accepts Somalia",
  );
});

test("deadlines carry a date only when fixed or closed, and free learning keeps certificate cost apart", () => {
  for (const r of LIVE.records) {
    if (!["fixed", "closed"].includes(r.deadline.kind)) assert.equal(r.deadline.date, null, r.id);
    if (r.cost.type === "free") assert.notEqual(r.cost.certificate, "paid", r.id);
  }
});

// ------------------------------------------------------------------ invalid URLs

test("invalid URLs are rejected", () => {
  for (const url of [
    "http://cs50.harvard.edu/x/",
    "javascript:alert(1)",
    "data:text/html,hi",
    "/x/faqs/",
    "https://user:pass@cs50.harvard.edu/",
    "https://localhost/",
    " https://cs50.harvard.edu/x/",
    "not a url",
    `https://cs50.harvard.edu/${"a".repeat(500)}`,
  ]) {
    for (const field of ["official_url", "source_url"]) {
      const r = base();
      r[field] = url;
      assert.ok(has(problems(r), new RegExp(`^${field}: must be an https URL`)), `${field} = ${url}`);
    }
  }
  const r = base();
  r.additional_sources = ["https://ok.example.net/", "ftp://files.example.net/"];
  assert.ok(has(problems(r), /^additional_sources: every entry/));
  const c = base();
  c.country_restrictions = {
    scope: "all_countries",
    somalia: "eligible",
    evidence: "All",
    source_url: "http://x.org",
  };
  assert.ok(has(problems(c), /^country_restrictions\.source_url/));
});

// ------------------------------------------------------------------ missing and unknown fields

test("missing fields are rejected; unknown information must be an explicit null", () => {
  for (const field of [
    "id",
    "title",
    "category",
    "provider",
    "description",
    "eligibility",
    "country_restrictions",
    "cost",
    "deadline",
    "official_url",
    "source_url",
    "verification_date",
    "verification_status",
    "tags",
    "level",
    "language",
    "duration",
  ]) {
    const r = base();
    delete r[field];
    assert.ok(has(problems(r), new RegExp(`^${field}: missing`)), field);
  }
  const r = base();
  r.language = null;
  r.duration = null;
  r.eligibility = null;
  assert.deepEqual(problems(r), [], "null is the accepted way to say not stated");
  const extra = base();
  extra.application_url = "https://cs50.harvard.edu/x/";
  assert.ok(has(problems(extra), /^application_url: unknown field/));
  const empty = base();
  empty.title = "   ";
  assert.ok(has(problems(empty), /^title:/));
});

// ------------------------------------------------------------------ duplicate ids

test("duplicate ids are rejected", () => {
  const result = validateDataset(dataset([base(), base()]), { today: TODAY });
  assert.equal(result.ok, false);
  assert.ok(has(result.errors, /^harvard-cs50x id: duplicate id$/));
});

// ------------------------------------------------------------------ incorrect categories

test("incorrect categories are rejected", () => {
  for (const category of ["loans", "Scholarship", "", null, 3]) {
    const r = base();
    r.category = category;
    assert.ok(has(problems(r), /^category: must be one of/), String(category));
  }
});

// ------------------------------------------------------------------ deadlines

test("expired deadlines are rejected; today's deadline is still open", () => {
  const r = base();
  r.deadline = { kind: "fixed", date: "2026-12-12", note: null };
  assert.ok(has(problems(r), /^deadline\.date: the deadline 2026-12-12 has passed/));
  r.deadline.date = TODAY;
  assert.deepEqual(problems(r), []);
  assert.ok(
    has(problems(base(), { today: "2027-07-01" }), /has passed/),
    "the CS50x term end expires on time",
  );
});

test("deadline dates must be confirmed real dates, and only for fixed or closed deadlines", () => {
  const cases = [
    [{ kind: "fixed", date: null, note: null }, /needs its confirmed date/],
    [{ kind: "fixed", date: "2027-02-30", note: null }, /real YYYY-MM-DD/],
    [{ kind: "varies", date: "2027-01-31", note: null }, /must be null when kind is varies/],
    [{ kind: "soon", date: null, note: null }, /^deadline\.kind/],
  ];
  for (const [deadline, pattern] of cases) {
    const r = base();
    r.deadline = deadline;
    assert.ok(has(problems(r), pattern), JSON.stringify(deadline));
  }
});

// ------------------------------------------------------------------ verification

test("unverified records fail the publishing check, and so do stale or future verifications", () => {
  for (const status of ["unverified", "needs_review", "demo"]) {
    const r = base();
    r.verification_status = status;
    assert.deepEqual(problems(r), [], `${status} is a valid working state`);
    const result = validateDataset(dataset([r]), { today: TODAY, publish: true });
    assert.ok(has(result.errors, /only verified records can be published/), status);
  }
  const bogus = base();
  bogus.verification_status = "trusted";
  assert.ok(has(problems(bogus), /^verification_status:/));

  const stale = base();
  stale.verification_date = "2026-05-01";
  const staleResult = validateDataset(dataset([stale]), { today: TODAY, publish: true });
  assert.ok(has(staleResult.errors, new RegExp(`older than ${STALE_AFTER_DAYS} days`)));

  const future = base();
  future.verification_date = "2026-12-20";
  assert.ok(has(problems(future), /cannot be in the future/));
  assert.ok(
    has(
      validateDataset(dataset([base()], { dataset: "demo" }), { today: TODAY, publish: true }).errors,
      /must be verified/,
    ),
  );
});

// ------------------------------------------------------------------ research rules in the schema

test("a free course with a paid certificate cannot be called simply free", () => {
  const r = base();
  r.cost = { type: "free", certificate: "paid", note: null };
  assert.ok(has(problems(r), /must use free_with_paid_certificate/));
  r.cost.type = "free_with_paid_certificate";
  assert.deepEqual(problems(r), []);
  r.cost.certificate = "free";
  assert.ok(has(problems(r), /needs certificate: paid/));
});

test("a claim about Somalia needs evidence; open-to-all must say so", () => {
  const cases = [
    [{ scope: "listed_countries", somalia: "eligible", evidence: null, source_url: null }, /needs evidence/],
    [
      { scope: "not_stated", somalia: "eligible", evidence: "x", source_url: "https://a.example.net/" },
      /contradicts/,
    ],
    [{ scope: "all_countries", somalia: "unknown", evidence: null, source_url: null }, /all_countries means/],
  ];
  for (const [restrictions, pattern] of cases) {
    const r = base();
    r.country_restrictions = restrictions;
    assert.ok(has(problems(r), pattern), JSON.stringify(restrictions));
  }
});

test("bad file shapes are reported, not thrown", () => {
  for (const data of [
    null,
    [],
    { schemaVersion: 1, dataset: "verified", records: [] },
    { schemaVersion: 2 },
  ]) {
    const result = validateDataset(data, { today: TODAY });
    assert.equal(result.ok, false, JSON.stringify(data));
  }
  assert.deepEqual(validateRecord("text"), ["record: must be an object"]);
});

// ------------------------------------------------------------------ mapping for the page

test("toRecord maps the data file to the record the page reads", () => {
  const chevening = toRecord(LIVE.records.find((r) => r.id === "chevening-scholarships"));
  assert.equal(chevening.somaliaEligibility.grade, "explicit");
  assert.equal(chevening.status, "verified");
  assert.deepEqual(chevening.level, ["Master's"]);
  assert.equal(chevening.deadline.type, "closed");
  const turkiye = toRecord(LIVE.records.find((r) => r.id === "turkiye-scholarships"));
  assert.equal(turkiye.somaliaEligibility.grade, "all_countries");
  const cs50 = toRecord(base());
  assert.equal(cs50.somaliaEligibility.grade, "not_stated");
  assert.deepEqual(cs50.language, []);
  assert.equal(cs50.sources[0].url, "https://cs50.harvard.edu/x/faqs/");
  assert.equal(new Set(cs50.sources.map((s) => s.url)).size, cs50.sources.length, "no duplicate sources");
});

// ------------------------------------------------------------------ version 3: requirements, documents

const SRC = "https://cs50.harvard.edu/x/";

test("requirements and documents are optional; leaving them out means nothing is recorded", () => {
  const r = base();
  delete r.requirements;
  delete r.documents;
  assert.deepEqual(problems(r), []);
  const page = toRecord(r);
  assert.equal(page.requirements, null, "unknown, never 'no requirements'");
  assert.equal(page.documents, null);
});

test("each requirement kind takes only its own fields, with the provider's wording and page", () => {
  const ok = [
    { kind: "open", text: "Anyone may enrol.", source_url: SRC },
    { kind: "language", text: "Taught in English.", source_url: SRC, tests: [] },
  ];
  assert.deepEqual(problems({ ...base(), requirements: ok }), []);
  const scholarship = [
    { kind: "education", text: "A bachelor's degree.", source_url: SRC, min_education: "bachelor" },
    { kind: "work_experience", text: "Two years of work.", source_url: SRC, min_years: 2 },
    { kind: "age", text: "Under 35.", source_url: SRC, max_age: 34 },
    { kind: "language", text: "IELTS 6.5.", source_url: SRC, tests: [{ test: "IELTS", min_score: 6.5 }] },
    { kind: "other", text: "Return home for two years.", source_url: SRC },
  ];
  assert.deepEqual(problems({ ...base(), requirements: scholarship }), []);

  const bad = (requirements) => problems({ ...base(), requirements });
  assert.ok(has(bad([]), /requirements: must be a list of 1 to 12/), "an empty list is not 'unknown'");
  assert.ok(has(bad([{ kind: "visa", text: "x", source_url: SRC }]), /kind must be one of/));
  assert.ok(has(bad([{ kind: "open", text: "x" }]), /source_url: must be an https URL/));
  assert.ok(has(bad([{ kind: "open", text: "", source_url: SRC }]), /text: the provider's wording/));
  assert.ok(
    has(bad([{ kind: "education", text: "x", source_url: SRC, min_education: "phd" }]), /min_education/),
  );
  assert.ok(has(bad([{ kind: "work_experience", text: "x", source_url: SRC, min_years: 0 }]), /min_years/));
  assert.ok(has(bad([{ kind: "work_experience", text: "x", source_url: SRC, min_years: 1.5 }]), /min_years/));
  assert.ok(has(bad([{ kind: "age", text: "x", source_url: SRC }]), /needs min_age or max_age/));
  assert.ok(has(bad([{ kind: "language", text: "x", source_url: SRC }]), /tests: a list/));
  assert.ok(
    has(
      bad([{ kind: "language", text: "x", source_url: SRC, tests: [{ test: "IELTS", min_score: "6.5" }] }]),
      /tests #1/,
    ),
  );
  assert.ok(
    has(bad([{ kind: "open", text: "x", source_url: SRC, min_years: 2 }]), /min_years: not a field of open/),
  );
  assert.ok(
    has(
      bad([ok[0], { kind: "education", text: "x", source_url: SRC, min_education: "bachelor" }]),
      /open cannot be combined/,
    ),
  );
  assert.ok(has(bad([ok[0], ok[0]]), /at most one open requirement/));
});

test("documents need a name and their page", () => {
  const docs = [{ name: "Passport", note: null, source_url: SRC }];
  assert.deepEqual(problems({ ...base(), documents: docs }), []);
  const bad = (documents) => problems({ ...base(), documents });
  assert.ok(has(bad([]), /documents: must be a list of 1 to 15/));
  assert.ok(has(bad([{ name: "", note: null, source_url: SRC }]), /name: required text/));
  assert.ok(
    has(bad([{ name: "Passport", source_url: SRC }]), /note: text of at most 300/),
    "note must be present (null)",
  );
  assert.ok(has(bad([{ name: "Passport", note: null, source_url: "http://x.org" }]), /source_url/));
  assert.ok(
    has(bad([{ name: "Passport", note: null, source_url: SRC, copies: 2 }]), /copies: unknown field/),
  );
});

test("toRecord passes requirements and documents to the page in its own shape", () => {
  const r = {
    ...base(),
    requirements: [
      { kind: "language", text: "IELTS 6.5.", source_url: SRC, tests: [{ test: "IELTS", min_score: 6.5 }] },
    ],
    documents: [{ name: "Passport", note: "Valid for six months.", source_url: SRC }],
  };
  const page = toRecord(r);
  assert.deepEqual(page.requirements, [
    {
      kind: "language",
      text: "IELTS 6.5.",
      sourceUrl: SRC,
      minEducation: null,
      minYears: null,
      minAge: null,
      maxAge: null,
      tests: [{ test: "IELTS", minScore: 6.5 }],
    },
  ]);
  assert.deepEqual(page.documents, [{ name: "Passport", note: "Valid for six months.", sourceUrl: SRC }]);
});
