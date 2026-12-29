// Registers this website's operations with the agent runtime (agentify-website workflow).
//
// agent-manifest.json loads this module through "actions.module"; only the names in
// "actions.agentTools" become model tools, called website_<name>. Every action wraps the
// shared store the page itself uses, imported by the same URL as the page
// ("/core/opportunity-store.js", no ?v= query), so the assistant and the page follow one set
// of rules and see one state. No business rule is copied here: this file only describes the
// actions, shapes their results for the model and, for the one write, asks the visitor.
//
// Security: every argument is checked by the runtime against the schema (ids are an enum of
// the real catalogue) and again by the store. No action takes a URL or fetches anything:
// the only request is the store's own same-origin data file. Reads change nothing.
// docs/WEBSITE_ACTIONS.md describes each action.
import { store } from "./core/opportunity-store.js";
import { compareReadiness, evaluateReadiness, profileStore } from "./core/profile-store.js";
import { buildPlan, planStore, upcomingDeadlines } from "./core/plan-store.js";
import { requestApproval } from "./core/action-approval.js";
import { PARTNER_SITES } from "./core/partner-sites.js";
import { STALE_AFTER_DAYS } from "./core/opportunity-schema.js";

const MAX_RESULTS = 25;
const DEFAULT_RESULTS = 10;

const CATEGORY_LABELS = {
  scholarship: "Scholarship",
  course: "Free online course",
  tech_program: "Technology learning program",
  resource: "Programming resource",
};
const SOMALIA = {
  explicit: ["named", "The official source names Somalia as eligible."],
  all_countries: ["all_countries", "The official source says applicants from any country may apply."],
  country_group: [
    "group_includes_somalia",
    "The official source accepts a group of countries that includes Somalia, without naming Somalia.",
  ],
  not_stated: ["not_stated", "The official source does not say whether applicants from Somalia can apply."],
  excluded: ["excluded", "The official source excludes applicants from Somalia."],
};
const COST_LABELS = {
  free: "Free",
  funded: "Fully funded",
  interest_free_loan: "Interest-free loan (repaid later)",
  partial: "Partly funded",
  paid: "Paid",
  free_with_paid_certificate: "Free to learn; the certificate is paid",
  not_stated: "Cost not stated",
};
const CERTIFICATE_LABELS = {
  free: "Free certificate",
  paid: "Paid certificate",
  none: "No certificate",
  not_applicable: "Not applicable",
  unknown: "Not stated",
};
const DEADLINE_LABELS = {
  rolling: "Rolling: apply any time",
  none: "No deadline: start any time",
  varies: "Varies by programme",
  not_announced: "Next deadline not announced",
  closed: "Closed for this round",
  not_stated: "Deadline not stated",
};

const DAY = 24 * 60 * 60 * 1000;
const dateLabel = (iso) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
const daysBetween = (from, to) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

// ------------------------------------------------------------------ result shapes
// Results leave out unknown values instead of sending null: the runtime checks every result
// against the action's outputSchema, and a missing key is the plain way to say "not stated".
const compact = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, v]) => v !== null && v !== undefined));

function deadlineFor(deadline, today) {
  const out = {
    kind: deadline.type,
    date: deadline.date,
    date_label: null,
    days_left: null,
    status: "no_date",
    text: "",
  };
  if (deadline.date) out.date_label = dateLabel(deadline.date);
  if (deadline.type === "fixed") {
    const left = daysBetween(today, deadline.date);
    out.status = left < 0 ? "closed" : "open";
    out.days_left = left < 0 ? null : left;
    out.text = left < 0 ? `Closed on ${out.date_label}` : `Closes ${out.date_label} (${left} days left)`;
  } else {
    out.status = deadline.type === "closed" ? "closed" : "no_date";
    out.text = DEADLINE_LABELS[deadline.type] ?? DEADLINE_LABELS.not_stated;
  }
  if (deadline.note) out.note = deadline.note;
  return compact(out);
}

function somaliaFor(record) {
  const [status, meaning] = SOMALIA[record.somaliaEligibility.grade] ?? SOMALIA.not_stated;
  const out = { status, meaning };
  if (record.somaliaEligibility.quote) out.evidence = record.somaliaEligibility.quote;
  if (record.somaliaEligibility.sourceUrl) out.evidence_source = record.somaliaEligibility.sourceUrl;
  return out;
}

/** The short form used in lists. */
function summaryOf(record, today) {
  return {
    id: record.id,
    title: record.title,
    provider: record.provider,
    category: record.category,
    category_label: CATEGORY_LABELS[record.category],
    summary: record.summary,
    somalia_eligibility: somaliaFor(record),
    cost: COST_LABELS[record.cost.type],
    certificate: CERTIFICATE_LABELS[record.cost.certificate] ?? CERTIFICATE_LABELS.unknown,
    deadline: deadlineFor(record.deadline, today),
    level: record.level,
    verified_on: record.verifiedOn,
    ...(record.status === "verified" && daysBetween(record.verifiedOn, today) > STALE_AFTER_DAYS
      ? {
          needs_recheck: `Last checked more than ${STALE_AFTER_DAYS} days ago. Tell the visitor to confirm every detail on the official site.`,
        }
      : {}),
    official_url: record.officialUrl,
    page: `/opportunities/${record.id}`,
    saved: store.isSaved(record.id),
  };
}

/** Everything the detail page shows. */
function detailsOf(record, today) {
  return compact({
    ...summaryOf(record, today),
    description: record.description,
    eligibility: record.eligibility ?? "Not published by the provider.",
    cost_details: compact({
      type: record.cost.type,
      label: COST_LABELS[record.cost.type],
      certificate: record.cost.certificate,
      certificate_label: CERTIFICATE_LABELS[record.cost.certificate] ?? CERTIFICATE_LABELS.unknown,
      note: record.cost.note,
    }),
    mode: record.mode ?? "Not stated",
    duration: record.duration ?? "Not stated",
    language: record.language.length ? record.language.join(", ") : "Not stated",
    documents: record.documents?.map((d) => d.name) ?? null,
    notes: record.notes,
    tags: record.tags,
    sources: record.sources.map((s) => s.url),
    verification: `Checked against the official source on ${record.verifiedOn}. Details can change: confirm on the provider's site before applying.`,
  });
}

// A model that read only the list said "requirements not stated" although the record has them.
const NOT_IN_LIST =
  "Requirements, documents to prepare and test scores are not in this list, but the records have them. Asked what is needed or what to prepare, call get_opportunity_details for the best three. Never say they are not stated from this list.";

const today = () => store.getState().today;
// The store refuses by returning {ok: false, reason, field}; keep exactly that shape.
const refusal = (result) => ({ ok: false, reason: result.reason, field: result.field });

// ------------------------------------------------------------------ operations

async function ready() {
  const loaded = await store.load();
  return loaded.ok
    ? null
    : { ok: false, reason: "The opportunity data could not be loaded.", field: "records" };
}

const badLimit = (limit) => !Number.isInteger(limit) || limit < 1 || limit > MAX_RESULTS;

/**
 * When nothing matches, says which single condition to drop to find related records, with
 * how many each would give. Read-only: it only runs more searches on the store.
 */
function nextStep(filters, labels) {
  const options = [];
  for (const [key, label] of labels) {
    if (!filters[key]) continue;
    const widened = store.search({ ...filters, [key]: "" });
    if (widened.ok && widened.items.length) options.push(`without ${label}: ${widened.items.length}`);
  }
  const { closest = [] } = store.search(filters);
  const near = closest.length
    ? ` Closest records, which match only some of the words: ${closest.map((r) => `${r.id} (${r.title})`).join("; ")}. Say which part of the request they do not meet.`
    : "";
  if (!options.length) return `No record on this site matches. Say so plainly.${near}`;
  return `No record matches all of these conditions. Records that match with one condition dropped (${options.join("; ")}). Call again without that condition and report those records, saying plainly which condition they do not meet or do not state (for example: level not stated).${near}`;
}

/**
 * A filter for free or funded records hides loans. Return the ones it hid, apart from the
 * results, so an answer about money never leaves a loan out without saying so.
 */
function loansLeftOut(filters, day) {
  if (filters.cost !== "no_cost") return null;
  const all = store.search({ ...filters, cost: "" });
  const loans = all.ok ? all.items.filter((r) => r.cost.type === "interest_free_loan") : [];
  if (!loans.length) return null;
  return {
    note: "Not free or funded: interest-free loans that must be repaid later. Report each one after the results, under a line that says it is a loan, with its deadline, verified_on and official link.",
    items: loans.slice(0, DEFAULT_RESULTS).map((r) => ({
      id: r.id,
      title: r.title,
      somalia_status: somaliaFor(r).status,
      cost: COST_LABELS[r.cost.type],
      deadline: compact(deadlineFor(r.deadline, day)).text,
      ...(r.deadline.note ? { deadline_note: r.deadline.note } : {}),
      level: r.level,
      verified_on: r.verifiedOn,
      official_url: r.officialUrl,
    })),
  };
}

export async function searchOpportunities({ query, category = "", limit = DEFAULT_RESULTS }) {
  if (badLimit(limit))
    return { ok: false, reason: `limit must be a whole number from 1 to ${MAX_RESULTS}.`, field: "limit" };
  if (typeof query !== "string" || !query.trim())
    return { ok: false, reason: "Give the words to search for.", field: "query" };
  const notReady = await ready();
  if (notReady) return notReady;
  const result = store.search({ q: query, category });
  if (!result.ok) return refusal({ ...result, field: result.field === "q" ? "query" : result.field });
  const day = today();
  return compact({
    ok: true,
    today: day,
    query: result.filters.q,
    category: result.filters.category || null,
    next_step: result.items.length ? null : nextStep({ q: query, category }, [["category", "category"]]),
    count: result.items.length,
    shown: Math.min(result.items.length, limit),
    total_records: result.total,
    ...(result.items.length && { not_in_this_list: NOT_IN_LIST }),
    results: result.items.slice(0, limit).map((r) => summaryOf(r, day.date)),
  });
}

export async function filterOpportunities({
  query = "",
  category = "",
  somalia_eligibility = "",
  cost = "",
  level = "",
  open_only = false,
  sort = "deadline",
  limit = DEFAULT_RESULTS,
}) {
  if (badLimit(limit))
    return { ok: false, reason: `limit must be a whole number from 1 to ${MAX_RESULTS}.`, field: "limit" };
  if (typeof open_only !== "boolean")
    return { ok: false, reason: "open_only must be true or false.", field: "open_only" };
  if (!["deadline", "verified", "title"].includes(sort))
    return { ok: false, reason: "sort must be deadline, verified or title.", field: "sort" };
  if (typeof query !== "string") return { ok: false, reason: "query must be text.", field: "query" };
  const notReady = await ready();
  if (notReady) return notReady;
  const result = store.search({
    q: query,
    category,
    eligibility: somalia_eligibility,
    cost,
    level,
    deadline: open_only ? "open" : "",
    sort,
  });
  if (!result.ok) {
    const field =
      { q: "query", eligibility: "somalia_eligibility", deadline: "open_only" }[result.field] ?? result.field;
    return refusal({ ...result, field });
  }
  const day = today();
  const loans = loansLeftOut(result.filters, day.date);
  return {
    ok: true,
    today: day,
    filters: compact({
      query: result.filters.q || null,
      category: category || null,
      somalia_eligibility: somalia_eligibility || null,
      cost: cost || null,
      level: level || null,
      open_only,
      sort,
    }),
    ...(result.items.length
      ? {
          ...(loans && { loans_left_out: loans }),
          ...(result.items.length > limit && {
            next_step: `Only ${limit} of ${result.items.length} are listed. Tell the visitor how many there are, and offer to narrow by level, category or cost.`,
          }),
        }
      : {
          next_step: nextStep(
            {
              q: query,
              category,
              eligibility: somalia_eligibility,
              cost,
              level,
              deadline: open_only ? "open" : "",
              sort,
            },
            [
              ["q", `query "${query}"`],
              ["eligibility", "somalia_eligibility"],
              ["cost", "cost"],
              ["level", "level"],
              ["deadline", "open_only"],
              ["category", "category"],
            ],
          ),
        }),
    count: result.items.length,
    shown: Math.min(result.items.length, limit),
    total_records: result.total,
    ...(result.items.length && { not_in_this_list: NOT_IN_LIST }),
    results: result.items.slice(0, limit).map((r) => summaryOf(r, day.date)),
  };
}

export async function getOpportunityDetails({ id }) {
  const notReady = await ready();
  if (notReady) return notReady;
  const result = store.getOpportunity(id);
  if (!result.ok) return refusal(result);
  const day = today();
  return { ok: true, today: day, opportunity: detailsOf(result.opportunity, day.date) };
}

export async function compareOpportunities({ ids }) {
  if (!Array.isArray(ids) || ids.length < 2 || ids.length > 4 || new Set(ids).size !== ids.length)
    return { ok: false, reason: "Give 2 to 4 different opportunity ids.", field: "ids" };
  const notReady = await ready();
  if (notReady) return notReady;
  const records = [];
  for (const id of ids) {
    const result = store.getOpportunity(id);
    if (!result.ok) return refusal(result);
    records.push(result.opportunity);
  }
  const day = today();
  const rows = records.map((r) => {
    const s = summaryOf(r, day.date);
    return compact({
      id: s.id,
      title: s.title,
      provider: s.provider,
      category: s.category_label,
      somalia_eligibility: s.somalia_eligibility.status,
      cost: s.cost,
      certificate: s.certificate,
      deadline: s.deadline.text,
      deadline_status: s.deadline.status,
      days_left: s.deadline.days_left,
      level: s.level,
      mode: r.mode ?? "Not stated",
      duration: r.duration ?? "Not stated",
      verified_on: s.verified_on,
      needs_recheck: s.needs_recheck,
      official_url: r.officialUrl,
      saved: s.saved,
    });
  });
  const same = (key) => new Set(rows.map((row) => JSON.stringify(row[key]))).size === 1;
  const fields = [
    "category",
    "somalia_eligibility",
    "cost",
    "certificate",
    "deadline",
    "level",
    "mode",
    "duration",
  ];
  return {
    ok: true,
    today: day,
    opportunities: rows,
    same_in_all: fields.filter(same),
    different: fields.filter((f) => !same(f)),
  };
}

/**
 * Saves one opportunity to the visitor's saved list, after the visitor approves it in the
 * page's dialog. Already saved: nothing to approve, nothing changes.
 */
export async function saveOpportunity({ id }, context = {}) {
  const notReady = await ready();
  if (notReady) return notReady;
  const check = store.checkSave(id);
  if (!check.ok) return refusal(check);
  const record = store.getOpportunity(id).opportunity;
  if (check.alreadySaved)
    return {
      ok: true,
      changed: false,
      id,
      title: record.title,
      saved: true,
      note: "It was already in the saved list.",
    };
  const answer = await requestApproval(
    {
      action: "save_opportunity",
      origin: globalThis.location?.origin ?? null,
      title: "Save this opportunity?",
      approveLabel: "Save it",
      declineLabel: "Don't save",
      summary: `The assistant asks to add "${record.title}" to your saved list on this site. You can remove it at any time on the Saved page.`,
      details: [
        { label: "Opportunity", value: record.title },
        { label: "Provider", value: record.provider },
        { label: "Saved in", value: "This browser only" },
      ],
      arguments: { id },
    },
    context.signal,
  );
  if (!answer.approved) return { ok: false, reason: answer.reason, field: "approval", declined: true };
  // State may have changed while the dialog was open: save() runs the same check again.
  const result = store.save(id);
  if (!result.ok) return refusal(result);
  return {
    ok: true,
    changed: result.changed,
    id,
    title: record.title,
    saved: true,
    saved_count: result.saved.ids.length,
    persisted: result.persisted !== false,
    note: result.changed
      ? "Saved. The visitor can see it on the Saved page."
      : "It was already in the saved list.",
  };
}

export const PROFILE_PAGE = "/profile";
const PROFILE_FIELD_NAMES = {
  education: "education",
  workYears: "work_years",
  age: "age",
  languageTest: "language_test",
  languageScore: "language_score",
};
const VERDICT_TEXT = {
  meets_all_listed: "Meets every requirement listed here.",
  partly_known: "Misses none of the listed requirements, but some cannot be checked from the profile.",
  misses_some: "Does not meet at least one listed requirement.",
  none_recorded: "No entry requirements are recorded for this opportunity.",
};

export const SAVED_PAGE = "/saved";
const MAX_PLAN_ITEMS = 25;

/**
 * The visitor's application plan for their saved opportunities: deadline and days left, the
 * documents the provider names (with how many the visitor ticked as ready on the Saved page),
 * the readiness verdict and one next step. Changes nothing; the visitor ticks documents and
 * downloads calendar reminders themselves on the Saved page.
 */
export async function getMyPlan() {
  const notReady = await ready();
  if (notReady) return notReady;
  const listed = store.listSaved();
  if (!listed.ok) return refusal(listed);
  const day = today();
  const profile = profileStore.getSnapshot().profile;
  const plan = buildPlan(listed.items, profile, planStore.getSnapshot().done, day);
  const next = upcomingDeadlines(plan)[0];
  const note =
    "Deadlines and documents are the provider's published ones; the provider's own list may be longer. The visitor ticks documents and adds calendar reminders on the Saved page. It is not an eligibility decision.";
  if (!plan.length)
    return {
      ok: true,
      saved_count: 0,
      saved_page: SAVED_PAGE,
      next_step:
        "The visitor has saved nothing yet. Offer to find opportunities, and save one only if they ask.",
      note,
    };
  return compact({
    ok: true,
    saved_count: plan.length,
    saved_page: SAVED_PAGE,
    profile: profile ? "ready" : "missing",
    next_deadline: next ? `${next.title}: ${deadlineFor(next.record.deadline, day).text}` : null,
    note,
    items: plan.slice(0, MAX_PLAN_ITEMS).map((item) =>
      compact({
        id: item.id,
        title: item.title,
        deadline: deadlineFor(item.record.deadline, day).text,
        deadline_status: item.deadline.status,
        documents_total: item.documents.length,
        documents_ready: item.documentsDone,
        documents_to_prepare: item.documents.filter((d) => !d.done).map((d) => d.name),
        readiness: item.readiness.verdict,
        readiness_text: VERDICT_TEXT[item.readiness.verdict],
        next_step: item.nextStep.text,
        official_url: item.record.status === "verified" ? item.record.officialUrl : null,
        page: `/opportunities/${item.id}`,
      }),
    ),
  });
}

/**
 * Compares the visitor's own profile (kept in their browser, filled in on the profile page)
 * with each opportunity's published entry requirements. Changes nothing. The result carries
 * statuses and the provider's wording, never the profile's values.
 */
export async function checkMyReadiness({ ids } = {}) {
  if (
    ids !== undefined &&
    (!Array.isArray(ids) || ids.length < 1 || ids.length > 4 || new Set(ids).size !== ids.length)
  )
    return {
      ok: false,
      reason: "Give 1 to 4 different opportunity ids, or none for every opportunity.",
      field: "ids",
    };
  const notReady = await ready();
  if (notReady) return notReady;
  const records = [];
  if (ids) {
    for (const id of ids) {
      const found = store.getOpportunity(id);
      if (!found.ok) return refusal(found);
      records.push(found.opportunity);
    }
  } else records.push(...store.getSnapshot().records.items);

  const profile = profileStore.getSnapshot().profile;
  const note =
    "This compares the visitor's own answers with the published requirements. It is not an eligibility decision: only the provider decides. Age limits may count on the provider's date, such as the closing date.";
  if (!profile)
    return {
      ok: true,
      profile: "missing",
      profile_page: PROFILE_PAGE,
      next_step:
        "The visitor has not filled in a profile on this site. Tell them to open the profile page (profile_page) and fill it in. You cannot fill it in or change it.",
      note,
    };

  const day = today();
  const rows = records
    .map((r) => ({ record: r, readiness: evaluateReadiness(r, profile) }))
    .filter((row) => ids || row.readiness.verdict !== "none_recorded")
    .sort((a, b) => compareReadiness(a.readiness, b.readiness));
  return {
    ok: true,
    profile: "ready",
    profile_page: PROFILE_PAGE,
    profile_fields: Object.keys(PROFILE_FIELD_NAMES)
      .filter((key) => profile[key] !== null)
      .map((key) => PROFILE_FIELD_NAMES[key]),
    note,
    ...(ids ? {} : { not_recorded: records.length - rows.length }),
    results: rows.map(({ record, readiness }) =>
      compact({
        id: record.id,
        title: record.title,
        verdict: readiness.verdict,
        verdict_text: VERDICT_TEXT[readiness.verdict],
        met: readiness.met,
        not_met: readiness.notMet,
        unknown: readiness.unknown,
        total: readiness.total,
        somalia_eligibility: somaliaFor(record).status,
        deadline: deadlineFor(record.deadline, day.date).text,
        official_url: record.officialUrl,
        page: `/opportunities/${record.id}`,
        // Each requirement only when the visitor asked about particular opportunities.
        requirements: ids
          ? readiness.items.map((i) => ({
              kind: i.kind,
              status: i.status,
              text: i.text,
              reason: i.reason,
              source: i.sourceUrl,
            }))
          : null,
      }),
    ),
  };
}

// ------------------------------------------------------------------ definitions

const LIMIT = {
  type: "integer",
  minimum: 1,
  maximum: MAX_RESULTS,
  description: `How many results to return, 1 to ${MAX_RESULTS}. Default ${DEFAULT_RESULTS}.`,
};
const CATEGORY = {
  type: "string",
  enum: Object.keys(CATEGORY_LABELS),
  description:
    "Optional. scholarship, course (free online course), tech_program (technology learning program) or resource (programming resource).",
};
// Output schemas: the runtime checks every result against them and rejects any key they do
// not list, so they are the exact output format. A refusal is {ok: false, reason, field}.
const str = { type: "string" };
const strs = { type: "array", items: str };
const bool = { type: "boolean" };
const count = { type: "integer", minimum: 0 };
const obj = (properties, required = []) => ({ type: "object", properties, required });
const RESULT = (properties) =>
  obj({ ok: bool, reason: str, field: str, declined: bool, ...properties }, ["ok"]);
const TODAY = obj({ date: str, label: str }, ["date", "label"]);
const DEADLINE = obj(
  {
    kind: str,
    date: str,
    date_label: str,
    days_left: count,
    status: { type: "string", enum: ["open", "closed", "no_date"] },
    text: str,
    note: str,
  },
  ["kind", "status", "text"],
);
const SOMALIA_OUT = obj(
  {
    status: {
      type: "string",
      enum: ["named", "all_countries", "group_includes_somalia", "not_stated", "excluded"],
    },
    meaning: str,
    evidence: str,
    evidence_source: str,
  },
  ["status", "meaning"],
);
const SUMMARY_FIELDS = {
  id: str,
  title: str,
  provider: str,
  category: str,
  category_label: str,
  summary: str,
  somalia_eligibility: SOMALIA_OUT,
  cost: str,
  certificate: str,
  deadline: DEADLINE,
  level: strs,
  verified_on: str,
  needs_recheck: str,
  official_url: str,
  page: str,
  saved: bool,
};
// needs_recheck appears only for a record whose last check is old (V-4).
const SUMMARY = obj(
  SUMMARY_FIELDS,
  Object.keys(SUMMARY_FIELDS).filter((k) => k !== "needs_recheck"),
);
const DETAILS = obj(
  {
    ...SUMMARY_FIELDS,
    description: str,
    eligibility: str,
    cost_details: obj({ type: str, label: str, certificate: str, certificate_label: str, note: str }, [
      "type",
      "label",
    ]),
    mode: str,
    duration: str,
    language: str,
    documents: strs,
    notes: str,
    tags: strs,
    sources: strs,
    verification: str,
  },
  [...SUMMARY.required, "description", "eligibility", "sources", "verification"],
);
const RESULTS = { type: "array", maxItems: MAX_RESULTS, items: SUMMARY };
const COMPARE_ROW = obj(
  {
    id: str,
    title: str,
    provider: str,
    category: str,
    somalia_eligibility: str,
    cost: str,
    certificate: str,
    deadline: str,
    deadline_status: str,
    days_left: count,
    level: strs,
    mode: str,
    duration: str,
    verified_on: str,
    needs_recheck: str,
    official_url: str,
    saved: bool,
  },
  ["id", "title", "somalia_eligibility", "cost", "deadline", "deadline_status", "official_url", "saved"],
);
const OUTPUT = {
  search_opportunities: RESULT({
    today: TODAY,
    query: str,
    category: str,
    next_step: str,
    count,
    shown: count,
    total_records: count,
    not_in_this_list: str,
    results: RESULTS,
  }),
  filter_opportunities: RESULT({
    today: TODAY,
    filters: obj({
      query: str,
      category: str,
      somalia_eligibility: str,
      cost: str,
      level: str,
      open_only: bool,
      sort: str,
    }),
    loans_left_out: obj({
      note: str,
      items: {
        type: "array",
        items: obj(
          {
            id: str,
            title: str,
            somalia_status: str,
            cost: str,
            deadline: str,
            deadline_note: str,
            level: strs,
            verified_on: str,
            official_url: str,
          },
          ["id", "title", "cost", "deadline", "official_url"],
        ),
      },
    }),
    next_step: str,
    count,
    shown: count,
    total_records: count,
    not_in_this_list: str,
    results: RESULTS,
  }),
  get_opportunity_details: RESULT({ today: TODAY, opportunity: DETAILS }),
  compare_opportunities: RESULT({
    today: TODAY,
    opportunities: { type: "array", minItems: 2, maxItems: 4, items: COMPARE_ROW },
    same_in_all: strs,
    different: strs,
  }),
  get_partner_sites: RESULT({
    partners: {
      type: "array",
      items: obj(
        { name: str, page_url: str, origin: str, tool_name: str, answers: str, receives: str, cannot: str },
        ["name", "page_url", "origin", "tool_name"],
      ),
    },
  }),
  check_my_readiness: RESULT({
    profile: { type: "string", enum: ["missing", "ready"] },
    profile_page: str,
    profile_fields: strs,
    next_step: str,
    note: str,
    not_recorded: count,
    results: {
      type: "array",
      items: obj(
        {
          id: str,
          title: str,
          verdict: { type: "string", enum: Object.keys(VERDICT_TEXT) },
          verdict_text: str,
          met: count,
          not_met: count,
          unknown: count,
          total: count,
          somalia_eligibility: str,
          deadline: str,
          official_url: str,
          page: str,
          requirements: {
            type: "array",
            items: obj(
              {
                kind: str,
                status: { type: "string", enum: ["met", "not_met", "unknown"] },
                text: str,
                reason: str,
                source: str,
              },
              ["kind", "status", "text", "reason", "source"],
            ),
          },
        },
        ["id", "title", "verdict", "verdict_text", "met", "not_met", "unknown", "total", "page"],
      ),
    },
  }),
  get_my_plan: RESULT({
    saved_count: count,
    saved_page: str,
    profile: { type: "string", enum: ["missing", "ready"] },
    next_deadline: str,
    next_step: str,
    note: str,
    items: {
      type: "array",
      maxItems: MAX_PLAN_ITEMS,
      items: obj(
        {
          id: str,
          title: str,
          deadline: str,
          deadline_status: { type: "string", enum: ["soon", "open", "no_date", "closed"] },
          documents_total: count,
          documents_ready: count,
          documents_to_prepare: strs,
          readiness: { type: "string", enum: Object.keys(VERDICT_TEXT) },
          readiness_text: str,
          next_step: str,
          official_url: str,
          page: str,
        },
        [
          "id",
          "title",
          "deadline",
          "deadline_status",
          "documents_total",
          "documents_ready",
          "documents_to_prepare",
          "readiness",
          "next_step",
          "page",
        ],
      ),
    },
  }),
  save_opportunity: RESULT({
    changed: bool,
    id: str,
    title: str,
    saved: bool,
    saved_count: count,
    persisted: bool,
    note: str,
  }),
};

/** The partner sites the assistant may ask, with each one's page link. Changes nothing. */
export function getPartnerSites() {
  return {
    ok: true,
    partners: PARTNER_SITES.map((p) => ({
      name: p.name,
      page_url: p.page_url,
      origin: p.origin,
      tool_name: p.tool_name,
      answers: p.answers,
      receives: p.receives,
      cannot: p.cannot,
    })),
  };
}

/** The action definitions, with id enums built from the loaded catalogue. */
export function actionDefinitions(ids) {
  const ID = {
    type: "string",
    enum: ids,
    description: "An opportunity id from website_search_opportunities or website_filter_opportunities.",
  };
  return [
    {
      name: "search_opportunities",
      description:
        "Search the site's verified education opportunities (scholarships, free courses, technology programs, programming resources) by words such as a subject, provider or level. Returns up to `limit` matches, best first, with today's date, each one's Somalia eligibility status, cost, certificate, deadline and whether the visitor saved it. Changes nothing. Call it first for any subject, skill or level word, such as Python, AI or beginner; only records that mention the word match. It only searches this site's records; it does not search the web.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: {
            type: "string",
            minLength: 1,
            maxLength: 100,
            description: 'The words to search for, from the visitor\'s request, such as "computer science".',
          },
          category: CATEGORY,
          limit: LIMIT,
        },
      },
      outputSchema: OUTPUT.search_opportunities,
      execute: searchOpportunities,
    },
    {
      name: "filter_opportunities",
      description:
        "List the site's verified opportunities that match structured filters: category, Somalia eligibility (confirmed = the official source names or includes Somalia), cost (no_cost = free or funded), level of study and open_only (leaves out closed rounds and passed deadlines). Sorted by deadline unless `sort` says otherwise. Changes nothing. Pass the subject words in query: without them the list is not about Python or any other subject.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: {
            type: "string",
            maxLength: 100,
            description:
              'Optional. Subject or skill words from the request, such as "python" or "beginner". Pass them whenever the request names a subject: without them the list is not about any subject.',
          },
          category: CATEGORY,
          somalia_eligibility: {
            type: "string",
            enum: ["confirmed", "not_stated"],
            description:
              "Optional. confirmed: Somalia named or included. not_stated: the source does not say.",
          },
          cost: {
            type: "string",
            enum: ["no_cost"],
            description: "Optional. no_cost: free or funded only; loans are left out.",
          },
          level: {
            type: "string",
            enum: ["undergraduate", "masters", "doctoral", "beginner"],
            description:
              "Set it whenever the visitor names or implies a level of study. Someone who finished secondary (high) school needs undergraduate; someone with a bachelor's degree needs masters.",
          },
          open_only: {
            type: "boolean",
            description: "true leaves out closed rounds and passed deadlines.",
          },
          sort: {
            type: "string",
            enum: ["deadline", "verified", "title"],
            description:
              "Optional. deadline (soonest open first, the default), verified (most recently checked) or title.",
          },
          limit: LIMIT,
        },
      },
      outputSchema: OUTPUT.filter_opportunities,
      execute: filterOpportunities,
    },
    {
      name: "get_opportunity_details",
      description:
        "Get everything the site knows about one opportunity: requirements, documents to prepare, Somalia evidence, source, cost and certificate, deadline with days left, level, format, duration, notes, official link, sources and verification date. Changes nothing. Call it before answering detailed questions about one opportunity, with an id from a search or filter result.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["id"], properties: { id: ID } },
      outputSchema: OUTPUT.get_opportunity_details,
      execute: getOpportunityDetails,
    },
    {
      name: "compare_opportunities",
      description:
        "Compare 2 to 4 different opportunities side by side: Somalia eligibility, cost, certificate, deadline and days left, level, format, duration and verification date, plus which of these are the same in all and which differ. Changes nothing. Call it when the visitor asks which of several options suits them, with ids from earlier results.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["ids"],
        properties: {
          ids: {
            type: "array",
            minItems: 2,
            maxItems: 4,
            items: ID,
            description: "2 to 4 different opportunity ids.",
          },
        },
      },
      outputSchema: OUTPUT.compare_opportunities,
      execute: compareOpportunities,
    },
    {
      name: "get_partner_sites",
      description:
        "List the partner sites this assistant can ask: sites run by other teams. Gives each one's name, page link (page_url), origin, tool name, what it answers, what it receives and what it cannot do. Changes nothing and contacts no site.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      outputSchema: OUTPUT.get_partner_sites,
      execute: async () => getPartnerSites(),
    },
    {
      name: "check_my_readiness",
      description:
        "Compare the visitor's own readiness profile (education, work experience, age, English test; filled in by the visitor on the profile page and kept in their browser) with the published entry requirements of opportunities. Each requirement is met, not_met or unknown, with the provider's wording and source; each opportunity gets a verdict and counts. With ids (1 to 4) it lists every requirement; without, it summarises all opportunities that have requirements, best fit first. Changes nothing, and never returns the profile's values. If profile is missing, tell the visitor to fill in the profile page. It is not an eligibility decision.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          ids: {
            type: "array",
            minItems: 1,
            maxItems: 4,
            items: ID,
            description: "Optional. 1 to 4 different opportunity ids. Leave out to check every opportunity.",
          },
        },
      },
      outputSchema: OUTPUT.check_my_readiness,
      execute: checkMyReadiness,
    },
    {
      name: "get_my_plan",
      description:
        "The visitor's application plan for the opportunities they saved: each one's deadline and days left, the documents the provider names and how many the visitor has marked ready, what is still to prepare, how their profile compares, and one next step. Changes nothing. Use it for questions about their saved list, plan, deadlines or documents. The visitor ticks documents and downloads calendar reminders themselves on the Saved page (saved_page); you cannot.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      outputSchema: OUTPUT.get_my_plan,
      execute: getMyPlan,
    },
    {
      name: "save_opportunity",
      description:
        "Add one opportunity to the visitor's saved list in this browser. Call it only when the visitor asks to save it. The page first asks the visitor to approve; if they do not, nothing is saved and the result says so (declined: true) — do not ask again in the same turn. Saving one already saved changes nothing. It does not apply to the opportunity or contact the provider.",
      effect: "write",
      timeoutMs: 120000,
      inputSchema: { type: "object", additionalProperties: false, required: ["id"], properties: { id: ID } },
      outputSchema: OUTPUT.save_opportunity,
      execute: saveOpportunity,
    },
  ];
}

/**
 * Registers every action. Waits for the catalogue first, so each id argument is an enum of
 * the real, verified ids and the model cannot name an opportunity that does not exist.
 */
export async function registerActions(actions) {
  const loaded = await store.load();
  if (!loaded.ok)
    throw new Error("The opportunity data could not be loaded, so no website actions were registered.");
  const ids = store.getSnapshot().records.items.map((r) => r.id);
  for (const definition of actionDefinitions(ids)) actions.register(definition);
}
