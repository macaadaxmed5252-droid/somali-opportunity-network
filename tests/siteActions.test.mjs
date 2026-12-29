// Tests for the website actions (public/site-actions.js), run through the official runtime's
// own ActionRegistry (public/runtime/actions.js): registration, the runtime's schema checks on
// arguments and results, every action on the live verified dataset, refusals, reads that
// change nothing, and the save action's approval gate.
import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const LIVE = JSON.parse(readFileSync(new URL("../public/data/opportunities.json", import.meta.url)));
// The store downloads its data with fetch; in Node, answer with the live data file.
let fetches = 0;
globalThis.fetch = async (url) => {
  fetches++;
  assert.match(String(url), /\/data\/opportunities\.json$/, "the only request is the site's own data file");
  return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(LIVE)) };
};

const { ActionRegistry } = await import("../public/runtime/actions.js");
const site = await import("../public/site-actions.js");
const { store } = await import("../public/core/opportunity-store.js");
const approval = await import("../public/core/action-approval.js");
const { profileStore } = await import("../public/core/profile-store.js");

const scope = { base: "https://son.example.net", network: "opportunity_concierge" };
const registry = new ActionRegistry();
await site.registerActions({ register: (definition) => registry.register(scope, definition) });
const entry = (name) => [...registry.entries.values()].find((e) => e.name === name);
const MANIFEST = JSON.parse(readFileSync(new URL("../public/agent-manifest.json", import.meta.url)));
const NAMES = MANIFEST.actions.agentTools;
const IDS = LIVE.records.map((r) => r.id);

/** Runs one action as the runtime does for a website_* tool: prepare (schema), execute. */
async function run(name, args, confirm = async () => true) {
  const plan = registry.prepare({ kind: "action", action: entry(name).ref, arguments: args });
  const receipts = await registry.execute(plan, confirm, "test");
  return receipts?.[0] ?? null;
}
const result = async (name, args) => {
  const receipt = await run(name, args);
  assert.equal(receipt.status, "succeeded", `${name}: ${receipt.error}`);
  return receipt.result;
};
const schemaRejects = (name, args) =>
  assert.throws(
    () => registry.prepare({ kind: "action", action: entry(name).ref, arguments: args }),
    /Invalid|Missing|Unexpected/,
  );
const state = () => JSON.stringify({ snap: store.getSnapshot(), approverPending: approval.isPending() });

// ------------------------------------------------------------------ registration

test("exactly the manifest's agentTools are registered, local-only, with the right effects", () => {
  assert.deepEqual(
    registry
      .catalog(scope)
      .map((a) => a.name)
      .sort(),
    [...NAMES].sort(),
  );
  const effects = Object.fromEntries(
    registry.catalog(scope).map((a) => [a.name, [a.effect, a.availability]]),
  );
  assert.deepEqual(effects, {
    search_opportunities: ["read", "local-only"],
    filter_opportunities: ["read", "local-only"],
    get_opportunity_details: ["read", "local-only"],
    compare_opportunities: ["read", "local-only"],
    check_my_readiness: ["read", "local-only"],
    get_partner_sites: ["read", "local-only"],
    get_my_plan: ["read", "local-only"],
    save_opportunity: ["write", "local-only"],
  });
  assert.equal(MANIFEST.actions.module, "./site-actions.js");
  assert.equal(MANIFEST.actions.version, 1);
  for (const name of NAMES) assert.ok(entry(name).outputSchema, `${name} declares its output format`);
});

test("id arguments are an enum of the real verified ids; no action takes a URL", () => {
  for (const name of ["get_opportunity_details", "save_opportunity"])
    assert.deepEqual(entry(name).inputSchema.properties.id.enum, IDS);
  assert.deepEqual(entry("compare_opportunities").inputSchema.properties.ids.items.enum, IDS);
  const text = JSON.stringify(registry.catalog(scope).map((a) => a.inputSchema));
  assert.doesNotMatch(text, /"url"|"href"|"format"/i);
  for (const a of registry.catalog(scope)) assert.equal(a.inputSchema.additionalProperties, false, a.name);
});

// ------------------------------------------------------------------ search_opportunities

test("search_opportunities: real results, best match first, with today's date", async () => {
  const before = state();
  const r = await result("search_opportunities", { query: "computer science" });
  assert.equal(r.ok, true);
  assert.equal(r.results[0].id, "harvard-cs50x");
  assert.match(r.today.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(r.total_records, IDS.length);
  const cs50 = r.results[0];
  assert.equal(cs50.certificate, "Free certificate");
  assert.equal(cs50.somalia_eligibility.status, "not_stated");
  assert.equal(cs50.page, "/opportunities/harvard-cs50x");
  assert.equal(state(), before, "a search changes nothing");

  const scholarships = await result("search_opportunities", { query: "masters", category: "scholarship" });
  assert.ok(scholarships.count >= 3 && scholarships.results.every((x) => x.category === "scholarship"));
  const one = await result("search_opportunities", { query: "masters", limit: 1 });
  assert.equal(one.shown, 1);
  assert.ok(one.count > 1);
});

test("search_opportunities: input is validated and treated as plain text", async () => {
  schemaRejects("search_opportunities", {});
  schemaRejects("search_opportunities", { query: "" });
  schemaRejects("search_opportunities", { query: "x".repeat(101) });
  schemaRejects("search_opportunities", { query: 42 });
  schemaRejects("search_opportunities", { query: "ai", limit: 0 });
  schemaRejects("search_opportunities", { query: "ai", limit: 26 });
  schemaRejects("search_opportunities", { query: "ai", category: "loans" });
  schemaRejects("search_opportunities", { query: "ai", url: "https://evil.example/" });
  assert.deepEqual(await result("search_opportunities", { query: "   " }), {
    ok: false,
    reason: "Give the words to search for.",
    field: "query",
  });
  for (const query of ["<img src=x onerror=alert(1)>", "(.*", "'; DROP TABLE x;--", "${process.env}"]) {
    const r = await result("search_opportunities", { query });
    assert.equal(r.ok, true);
    assert.equal(r.count, 0, query);
  }
  // Direct calls (not through the runtime) are checked too.
  assert.equal((await site.searchOpportunities({ query: "ai", limit: 1000 })).field, "limit");
});

// ------------------------------------------------------------------ filter_opportunities

test("filter_opportunities: every filter and sort works on the real data", async () => {
  const before = state();
  const all = await result("filter_opportunities", { limit: 25 });
  assert.equal(all.count, IDS.length);
  const confirmed = await result("filter_opportunities", { somalia_eligibility: "confirmed", limit: 25 });
  assert.deepEqual(
    confirmed.results.map((x) => x.id).sort(),
    LIVE.records
      .filter((r) => r.country_restrictions.somalia === "eligible")
      .map((r) => r.id)
      .sort(),
  );
  assert.ok(
    confirmed.results.every((x) =>
      ["named", "all_countries", "group_includes_somalia"].includes(x.somalia_eligibility.status),
    ),
  );
  const notStated = await result("filter_opportunities", { somalia_eligibility: "not_stated", limit: 25 });
  assert.equal(notStated.count + confirmed.count, IDS.length);
  const courses = await result("filter_opportunities", { category: "course" });
  assert.deepEqual(
    courses.results.map((x) => x.category),
    Array(6).fill("course"),
  );
  const noCost = await result("filter_opportunities", { cost: "no_cost", limit: 25 });
  assert.ok(noCost.results.every((x) => ["Free", "Fully funded"].includes(x.cost)));
  assert.ok(
    !noCost.results.some((x) => x.id === "daad-epos-development-postgraduate"),
    "partly funded is left out",
  );
  const loans = LIVE.records.filter((r) => r.cost.type === "interest_free_loan").map((r) => r.id);
  assert.ok(loans.includes("isdb-icf-undergraduate-ldmc"));
  assert.ok(!noCost.results.some((x) => loans.includes(x.id)), "a loan is not free or funded");
  const loan = await result("get_opportunity_details", { id: "isdb-icf-undergraduate-ldmc" });
  assert.match(JSON.stringify(loan), /Interest-free loan \(repaid later\)/);
  const open = await result("filter_opportunities", { open_only: true, limit: 25 });
  assert.ok(!open.results.some((x) => x.id === "chevening-scholarships"), "a closed round is left out");
  assert.equal(open.count, IDS.length - 1);
  const byTitle = await result("filter_opportunities", { sort: "title", limit: 25 });
  const titles = byTitle.results.map((x) => x.title);
  assert.deepEqual(
    titles,
    [...titles].sort((a, b) => a.localeCompare(b, "en")),
  );
  const byDeadline = await result("filter_opportunities", { category: "course", sort: "deadline" });
  assert.equal(byDeadline.results[0].id, "harvard-cs50x", "the only fixed open deadline comes first");
  assert.equal(byDeadline.results[0].deadline.status, "open");
  assert.ok(byDeadline.results[0].deadline.days_left >= 0);
  assert.equal(state(), before, "filters change nothing");
});

test("filter_opportunities: input is validated", async () => {
  schemaRejects("filter_opportunities", { somalia_eligibility: "yes" });
  schemaRejects("filter_opportunities", { cost: "free" });
  schemaRejects("filter_opportunities", { open_only: "true" });
  schemaRejects("filter_opportunities", { sort: "relevance" });
  schemaRejects("filter_opportunities", { country: "Somalia" });
  assert.equal((await site.filterOpportunities({ sort: "random" })).field, "sort");
  assert.equal((await site.filterOpportunities({ open_only: 1 })).field, "open_only");
});

// ------------------------------------------------------------------ get_opportunity_details

test("get_opportunity_details: every record, with evidence, sources and verification", async () => {
  const before = state();
  for (const id of IDS) {
    const r = await result("get_opportunity_details", { id });
    assert.equal(r.ok, true);
    assert.equal(r.opportunity.id, id);
    assert.ok(
      r.opportunity.sources.length >= 1 && r.opportunity.sources.every((u) => u.startsWith("https://")),
    );
    assert.match(r.opportunity.verification, /Checked against the official source on \d{4}-\d{2}-\d{2}/);
  }
  const chevening = (await result("get_opportunity_details", { id: "chevening-scholarships" })).opportunity;
  assert.equal(chevening.somalia_eligibility.status, "named");
  assert.match(chevening.somalia_eligibility.evidence, /Chevening in Somalia/);
  assert.equal(
    chevening.somalia_eligibility.evidence_source,
    "https://www.chevening.org/scholarship/somalia/",
  );
  assert.equal(chevening.deadline.status, "closed");
  assert.match(chevening.notes, /visa/);
  const ocw = (await result("get_opportunity_details", { id: "mit-opencourseware" })).opportunity;
  assert.equal(ocw.eligibility, "Not published by the provider.");
  assert.equal(ocw.language, "Not stated");
  assert.equal(ocw.cost_details.certificate, "none");
  assert.equal(state(), before, "details change nothing");
});

test("get_opportunity_details: unknown, malformed and injected ids never run", async () => {
  for (const id of [
    "no-such-record",
    "Harvard-CS50x",
    "<script>alert(1)</script>",
    "../data/opportunities.json",
    "",
  ])
    schemaRejects("get_opportunity_details", { id });
  schemaRejects("get_opportunity_details", {});
  assert.equal((await site.getOpportunityDetails({ id: "no-such-record" })).ok, false);
  assert.equal((await site.getOpportunityDetails({ id: "<b>" })).field, "id");
});

// ------------------------------------------------------------------ compare_opportunities

test("compare_opportunities: side by side, with what is the same and what differs", async () => {
  const before = state();
  const r = await result("compare_opportunities", {
    ids: ["chevening-scholarships", "turkiye-scholarships"],
  });
  assert.deepEqual(
    r.opportunities.map((x) => x.id),
    ["chevening-scholarships", "turkiye-scholarships"],
  );
  assert.deepEqual(
    r.opportunities.map((x) => x.somalia_eligibility),
    ["named", "all_countries"],
  );
  assert.ok(r.same_in_all.includes("category") && r.same_in_all.includes("cost"));
  assert.ok(r.different.includes("somalia_eligibility") && r.different.includes("deadline"));
  const four = await result("compare_opportunities", {
    ids: ["harvard-cs50x", "freecodecamp", "mit-opencourseware", "elements-of-ai-introduction"],
  });
  assert.equal(four.opportunities.length, 4);
  assert.deepEqual(
    four.opportunities.map((x) => x.certificate),
    ["Free certificate", "Free certificate", "No certificate", "Free certificate"],
  );
  // Every pair of records passes the runtime's output check.
  for (const a of IDS)
    for (const b of IDS)
      if (a < b) assert.equal((await run("compare_opportunities", { ids: [a, b] })).status, "succeeded");
  assert.equal(state(), before, "a comparison changes nothing");
});

test("compare_opportunities: 2 to 4 different known ids only", async () => {
  schemaRejects("compare_opportunities", { ids: ["harvard-cs50x"] });
  schemaRejects("compare_opportunities", { ids: IDS.slice(0, 5) });
  schemaRejects("compare_opportunities", { ids: ["harvard-cs50x", "made-up"] });
  schemaRejects("compare_opportunities", { ids: "harvard-cs50x" });
  const dup = await result("compare_opportunities", { ids: ["harvard-cs50x", "harvard-cs50x"] });
  assert.deepEqual(dup, { ok: false, reason: "Give 2 to 4 different opportunity ids.", field: "ids" });
});

// ------------------------------------------------------------------ get_partner_sites

test("get_partner_sites: the partner list, read only, with no request to any site", async () => {
  const { PARTNER_SITES } = await import("../public/core/partner-sites.js");
  const before = state();
  const calls = fetches;
  const r = await result("get_partner_sites", {});
  assert.equal(fetches, calls, "it contacts no site");
  assert.equal(state(), before, "it changes nothing");
  assert.deepEqual(
    r.partners.map((p) => [p.name, p.page_url, p.origin, p.tool_name]),
    PARTNER_SITES.map((p) => [p.name, p.page_url, p.origin, p.tool_name]),
  );
  assert.ok(Object.isFrozen(PARTNER_SITES) && PARTNER_SITES.every(Object.isFrozen));
  schemaRejects("get_partner_sites", { url: "https://evil.example/" });
});

// ------------------------------------------------------------------ save_opportunity

test("save_opportunity: with no approval dialog on the page, nothing is written", async () => {
  assert.equal(approval.hasApprover(), false);
  const before = state();
  const r = await result("save_opportunity", { id: "exercism" });
  assert.equal(r.ok, false);
  assert.equal(r.declined, true);
  assert.equal(r.field, "approval");
  assert.equal(state(), before);
});

test("save_opportunity: the visitor sees what will change and decides", async () => {
  const asked = [];
  let answer = false;
  const uninstall = approval.setApprover(async (request) => (asked.push(request), answer));
  try {
    const before = state();
    const declined = await result("save_opportunity", { id: "exercism" });
    assert.deepEqual([declined.ok, declined.declined], [false, true]);
    assert.equal(state(), before, "a declined save changes nothing");
    assert.equal(asked.length, 1);
    assert.deepEqual(asked[0].arguments, { id: "exercism" });
    assert.equal(asked[0].action, "save_opportunity");
    assert.equal(asked[0].details[0].value, "Exercism");
    assert.equal(asked[0].approveLabel, "Save it");

    answer = true;
    const version = store.getSnapshot().version;
    const saved = await result("save_opportunity", { id: "exercism" });
    assert.equal(saved.ok, true);
    assert.equal(saved.changed, true);
    assert.equal(saved.saved, true);
    assert.equal(store.isSaved("exercism"), true);
    assert.equal(store.getSnapshot().version, version + 1);
    assert.equal(asked.length, 2);

    const again = await result("save_opportunity", { id: "exercism" });
    assert.deepEqual([again.ok, again.changed], [true, false]);
    assert.equal(asked.length, 2, "nothing to approve when it is already saved");
    assert.equal(store.getSnapshot().version, version + 1);

    // The page and the assistant share one state: reads report it.
    const found = await result("search_opportunities", { query: "exercism" });
    assert.equal(found.results[0].saved, true);
  } finally {
    uninstall();
    store.remove("exercism");
  }
});

test("save_opportunity: refusals, schema checks, a busy dialog and a timeout write nothing", async () => {
  for (const id of ["made-up", "<script>", "", 7]) schemaRejects("save_opportunity", { id });
  schemaRejects("save_opportunity", { id: "exercism", note: "x" });
  assert.equal((await site.saveOpportunity({ id: "made-up" })).field, "id");

  // A second request while the first is waiting is declined at once.
  let release;
  const uninstall = approval.setApprover(() => new Promise((resolve) => (release = resolve)));
  try {
    const first = run("save_opportunity", { id: "freecodecamp" });
    await new Promise((r) => setTimeout(r, 10));
    const second = await result("save_opportunity", { id: "the-odin-project" });
    assert.equal(second.declined, true);
    assert.match(second.reason, /Another request/);
    release(false);
    assert.equal((await first).result.declined, true);
    assert.equal(store.isSaved("freecodecamp") || store.isSaved("the-odin-project"), false);

    // The runtime's timeout aborts the call: the dialog closes and a late approval is ignored.
    const controller = new AbortController();
    const pending = site.saveOpportunity({ id: "freecodecamp" }, { signal: controller.signal });
    await new Promise((r) => setTimeout(r, 10));
    controller.abort();
    const timedOut = await pending;
    assert.equal(timedOut.declined, true);
    assert.match(timedOut.reason, /timed out/);
    release(true); // too late
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(store.isSaved("freecodecamp"), false);
    assert.equal(approval.isPending(), false);
  } finally {
    uninstall();
  }
});

// ------------------------------------------------------------------ data and privacy

test("results contain no private data and the only request is the site's data file", async () => {
  store.save("ibm-skillsbuild"); // the visitor's own list, saved on the page
  const outputs = [];
  outputs.push(await result("search_opportunities", { query: "ai" }));
  outputs.push(await result("filter_opportunities", {}));
  outputs.push(await result("get_opportunity_details", { id: "ibm-skillsbuild" }));
  outputs.push(await result("compare_opportunities", { ids: ["ibm-skillsbuild", "exercism"] }));
  const text = JSON.stringify(outputs);
  assert.doesNotMatch(text, /son:saved|localStorage|apiKey|api_key|token/i);
  assert.doesNotMatch(
    text,
    /"saved_ids"|"ids":\[/,
    "the saved list itself is not returned, only each result's own flag",
  );
  store.remove("ibm-skillsbuild");
  assert.equal(fetches, 1, "one download of the site's own data, shared by every action");
});

// ------------------------------------------------------------------ stale records (V-4)

test("a record last checked more than 180 days ago says so; a fresh one does not", async () => {
  const id = "ibm-skillsbuild";
  const checked = LIVE.records.find((r) => r.id === id).verification_date;
  const fresh = await result("get_opportunity_details", { id });
  assert.equal(fresh.opportunity.needs_recheck, undefined, "fresh record: no flag");
  const later = Date.parse(`${checked}T12:00:00Z`) + 200 * 24 * 60 * 60 * 1000;
  mock.timers.enable({ apis: ["Date"], now: later });
  try {
    const old = await result("get_opportunity_details", { id });
    assert.match(old.opportunity.needs_recheck, /more than 180 days/);
    const listed = await result("search_opportunities", { query: "ai" });
    assert.ok(
      listed.results.every((r) => typeof r.needs_recheck === "string"),
      "every verified result is flagged",
    );
    const rows = await result("compare_opportunities", { ids: [id, "exercism"] });
    assert.ok(rows.opportunities.every((r) => typeof r.needs_recheck === "string"));
  } finally {
    mock.timers.reset();
  }
});

// ------------------------------------------------------------------ check_my_readiness (T18)

test("check_my_readiness: without a profile it points to the profile page and changes nothing", async () => {
  profileStore.clear();
  const before = state();
  const r = await result("check_my_readiness", {});
  assert.equal(r.profile, "missing");
  assert.equal(r.profile_page, "/profile");
  assert.match(r.next_step, /cannot fill it in/);
  assert.equal(r.results, undefined);
  assert.equal(state(), before);
});

test("check_my_readiness: compares the profile, never returns its values, and is not a decision", async () => {
  profileStore.save({
    education: "bachelor",
    workYears: "1",
    age: "47",
    languageTest: "ielts",
    languageScore: "8.5",
  });
  const profileBefore = profileStore.getSnapshot();
  const before = state();
  try {
    const one = await result("check_my_readiness", { ids: ["chevening-scholarships", "isdb-msc-ldmc"] });
    assert.equal(one.profile, "ready");
    assert.deepEqual(one.profile_fields, [
      "education",
      "work_years",
      "age",
      "language_test",
      "language_score",
    ]);
    assert.match(one.note, /not an eligibility decision/);
    const chevening = one.results.find((x) => x.id === "chevening-scholarships");
    assert.equal(chevening.verdict, "misses_some", "1 year of the 2 required");
    const work = chevening.requirements.find((q) => q.kind === "work_experience");
    assert.equal(work.status, "not_met");
    assert.ok(work.source.startsWith("https://") && work.text.includes("2,800 hours"));
    const msc = one.results.find((x) => x.id === "isdb-msc-ldmc");
    assert.equal(msc.requirements.find((q) => q.kind === "age").status, "not_met", "47 is over 30");
    assert.equal(msc.somalia_eligibility, "named");

    const all = await result("check_my_readiness", {});
    const order = { meets_all_listed: 0, partly_known: 1, misses_some: 2 };
    const verdicts = all.results.map((x) => order[x.verdict]);
    assert.deepEqual(
      verdicts,
      [...verdicts].sort((a, b) => a - b),
      "best fit first",
    );
    assert.ok(
      all.results.every((x) => x.requirements === undefined),
      "summaries only",
    );
    assert.equal(all.results.length + all.not_recorded, IDS.length);

    const text = JSON.stringify([one, all]);
    assert.doesNotMatch(text, /\b47\b|8\.5|"bachelor"/, "the profile's values are not in the result");
    assert.equal(state(), before, "reads change nothing");
    assert.equal(profileStore.getSnapshot(), profileBefore, "the profile is unchanged");
  } finally {
    profileStore.clear();
  }
});

test("check_my_readiness: input is validated", async () => {
  schemaRejects("check_my_readiness", { ids: [] });
  schemaRejects("check_my_readiness", { ids: ["not-a-real-id"] });
  schemaRejects("check_my_readiness", { ids: IDS.slice(0, 5) });
  schemaRejects("check_my_readiness", { profile: { age: 20 } });
  assert.equal((await site.checkMyReadiness({ ids: ["exercism", "exercism"] })).field, "ids");
});

// ------------------------------------------------------------------ get_my_plan (T19)
const { planStore } = await import("../public/core/plan-store.js");

test("get_my_plan: nothing saved → says so and changes nothing", async () => {
  store.clearSaved();
  const r = await result("get_my_plan", {});
  assert.equal(r.saved_count, 0);
  assert.equal(r.saved_page, "/saved");
  assert.match(r.next_step, /saved nothing/);
});

test("get_my_plan: deadlines, documents ticked on the Saved page, readiness and a next step; read only", async () => {
  store.clearSaved();
  profileStore.clear();
  planStore.clear();
  store.save("harvard-cs50x");
  store.save("chevening-scholarships");
  const docs = LIVE.records.find((r) => r.id === "chevening-scholarships").documents;
  planStore.setDone("chevening-scholarships", docs[0].name, true);
  const before = [store.getSnapshot(), planStore.getSnapshot(), profileStore.getSnapshot()];
  const r = await result("get_my_plan", {});
  assert.equal(r.saved_count, 2);
  assert.equal(r.profile, "missing");
  const chevening = r.items.find((i) => i.id === "chevening-scholarships");
  assert.equal(chevening.documents_total, docs.length);
  assert.equal(chevening.documents_ready, 1);
  assert.deepEqual(
    chevening.documents_to_prepare,
    docs.slice(1).map((d) => d.name),
  );
  assert.equal(chevening.deadline_status, "closed");
  assert.match(chevening.next_step, /closed/i);
  const cs50 = r.items.find((i) => i.id === "harvard-cs50x");
  assert.equal(cs50.documents_total, 0);
  assert.match(r.next_deadline, /^CS50x|Harvard|CS50/);
  assert.ok(["open", "soon"].includes(cs50.deadline_status));
  assert.deepEqual([store.getSnapshot(), planStore.getSnapshot(), profileStore.getSnapshot()], before);
  store.clearSaved();
  planStore.clear();
});

test("a level filter keeps only that level, and an unknown level is refused", async () => {
  const r = await result("filter_opportunities", { category: "scholarship", level: "undergraduate" });
  assert.deepEqual(r.results.map((x) => x.id).sort(), [
    "al-qasimia",
    "brunei-bdgs",
    "isdb-icf-undergraduate-ldmc",
    "romania-mfa",
    "turkiye-isdb-joint-2027-undergraduate",
    "turkiye-scholarships",
    "udst-amiri",
  ]);
  assert.equal(r.filters.level, "undergraduate");
  schemaRejects("filter_opportunities", { level: "kindergarten" });
});

test("a free or funded filter names the loans it left out", async () => {
  const args = { category: "scholarship", level: "undergraduate" };
  const funded = await result("filter_opportunities", { ...args, cost: "no_cost" });
  assert.deepEqual(funded.results.map((x) => x.id).sort(), [
    "al-qasimia",
    "brunei-bdgs",
    "turkiye-scholarships",
    "udst-amiri",
  ]);
  assert.deepEqual(funded.loans_left_out.items.map((x) => x.id).sort(), [
    "isdb-icf-undergraduate-ldmc",
    "turkiye-isdb-joint-2027-undergraduate",
  ]);
  assert.match(funded.loans_left_out.note, /must be repaid/);
  assert.equal((await result("filter_opportunities", args)).loans_left_out, undefined);
});

test("a list cut short says how many there are", async () => {
  const r = await result("filter_opportunities", { category: "scholarship", limit: 5 });
  assert.equal(r.shown, 5);
  assert.match(r.next_step, new RegExp(`Only 5 of ${r.count} are listed`));
});

test("a search with no full match names the closest records", async () => {
  const r = await result("search_opportunities", { query: "python scholarship" });
  assert.equal(r.count, 0);
  assert.match(r.next_step, /Closest records, which match only some of the words/);
});
