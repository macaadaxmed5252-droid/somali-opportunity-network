// Opportunity vocabulary, record validation, and search / filter / sort.
//
// Plain ES module with no dependencies, served from public/ unchanged. The shared store
// (opportunity-store.js) uses it, and so will the website actions, through the store, so the
// page and the assistant follow one set of rules. Pure functions only: no DOM, no storage,
// no clock (callers pass "today"), so Node unit tests import it directly.

export const CATEGORIES = ["scholarship", "course", "tech_program", "resource"];
export const ELIGIBILITY_GRADES = ["explicit", "all_countries", "not_stated", "excluded"];
export const COST_TYPES = ["free", "funded", "partial", "paid", "free_with_paid_certificate", "not_stated"];
export const DEADLINE_TYPES = ["fixed", "rolling", "not_stated"];
export const RECORD_STATUSES = ["demo", "verified"];
export const SORTS = ["relevance", "deadline", "verified", "title"];
export const ELIGIBILITY_FILTERS = ["confirmed", "not_stated"];
export const COST_FILTERS = ["no_cost"];
export const MAX_QUERY_LENGTH = 100;

export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isId = (value) => typeof value === "string" && value.length <= 80 && ID_PATTERN.test(value);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 24 * 60 * 60 * 1000;
const isIsoDate = (v) =>
  typeof v === "string" && ISO_DATE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const daysBetween = (fromIso, toIso) =>
  Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY);

// ------------------------------------------------------------------ record validation

const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const optionalText = (v, max) => v === undefined || text(v, max);
const textList = (v, max) => Array.isArray(v) && v.length <= 10 && v.every((x) => text(x, max));
const httpsUrl = (v) => {
  if (typeof v !== "string" || v.length > 500) return false;
  try {
    const url = new URL(v);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};

/**
 * Checks one record from the data file. Returns null when valid, or the first problem as a
 * short sentence. Data is untrusted input: anything not described here is rejected, and
 * links must be https (never javascript:, data: or http:).
 */
export function recordProblem(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return "not an object";
  if (!isId(r.id)) return "id must be a lowercase slug of at most 80 characters";
  if (!RECORD_STATUSES.includes(r.status)) return "status must be demo or verified";
  if (!CATEGORIES.includes(r.category)) return "unknown category";
  if (!text(r.title, 200) || !text(r.provider, 200)) return "title and provider are required";
  if (!text(r.summary, 400) || !text(r.description, 4000)) return "summary and description are required";
  if (!text(r.eligibility, 2000)) return "eligibility text is required";
  if (!textList(r.level, 60) || !textList(r.language, 60))
    return "level and language must be lists of short text";
  if (!optionalText(r.mode, 120) || !optionalText(r.duration, 120))
    return "mode and duration must be short text";
  if (!r.cost || !COST_TYPES.includes(r.cost.type) || !optionalText(r.cost.note, 300)) return "invalid cost";
  const d = r.deadline;
  if (!d || !DEADLINE_TYPES.includes(d.type) || (d.type === "fixed") !== isIsoDate(d.date))
    return "invalid deadline";
  const e = r.somaliaEligibility;
  if (!e || !ELIGIBILITY_GRADES.includes(e.grade) || !optionalText(e.quote, 1000))
    return "invalid Somalia eligibility";
  if (e.sourceUrl !== undefined && !httpsUrl(e.sourceUrl)) return "eligibility source must be an https URL";
  if (!httpsUrl(r.officialUrl)) return "officialUrl must be an https URL";
  if (!Array.isArray(r.sources) || r.sources.length === 0 || r.sources.length > 10)
    return "sources are required";
  if (!r.sources.every((s) => s && httpsUrl(s.url) && optionalText(s.label, 200)))
    return "every source needs an https URL";
  if (!isIsoDate(r.verifiedOn)) return "verifiedOn must be a YYYY-MM-DD date";
  if (r.applicationUrl !== undefined && (r.status !== "verified" || !httpsUrl(r.applicationUrl)))
    return "applicationUrl is allowed only on verified records, as an https URL";
  return null;
}

// ------------------------------------------------------------------ filters

/**
 * Checks search input from the page or an agent. Returns {ok: true, filters} or a refusal
 * {ok: false, reason, field}; never throws for bad input.
 */
export function normalizeFilters(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { ok: false, reason: "Search options must be an object.", field: "filters" };
  const allowed = ["q", "category", "sort", "eligibility", "cost"];
  const extra = Object.keys(input).find((k) => !allowed.includes(k));
  if (extra) return { ok: false, reason: `Unknown search option: ${extra}.`, field: extra };
  const { q = "", category = "", sort = "relevance", eligibility = "", cost = "" } = input;
  if (typeof q !== "string") return { ok: false, reason: "The search text must be text.", field: "q" };
  const query = q.replace(/\s+/g, " ").trim();
  if (query.length > MAX_QUERY_LENGTH)
    return {
      ok: false,
      reason: `The search text can be at most ${MAX_QUERY_LENGTH} characters.`,
      field: "q",
    };
  if (category !== "" && !CATEGORIES.includes(category))
    return { ok: false, reason: `Category must be one of: ${CATEGORIES.join(", ")}.`, field: "category" };
  if (!SORTS.includes(sort))
    return { ok: false, reason: `Sort must be one of: ${SORTS.join(", ")}.`, field: "sort" };
  if (eligibility !== "" && !ELIGIBILITY_FILTERS.includes(eligibility))
    return {
      ok: false,
      reason: `Eligibility filter must be one of: ${ELIGIBILITY_FILTERS.join(", ")}.`,
      field: "eligibility",
    };
  if (cost !== "" && !COST_FILTERS.includes(cost))
    return { ok: false, reason: `Cost filter must be one of: ${COST_FILTERS.join(", ")}.`, field: "cost" };
  return { ok: true, filters: { q: query, category, sort, eligibility, cost } };
}

// ------------------------------------------------------------------ search and sort

const fold = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");

/** Relevance score for a query: 0 means no match. Every word must appear somewhere. */
export function scoreRecord(record, q) {
  const words = fold(q).split(" ").filter(Boolean);
  if (!words.length) return 1;
  const fields = [
    [fold(record.title), 3],
    [fold(record.provider), 2],
    [fold([record.summary, record.level?.join(" "), record.category].join(" ")), 1],
  ];
  let score = 0;
  for (const word of words) {
    const best = Math.max(...fields.map(([value, weight]) => (value.includes(word) ? weight : 0)));
    if (!best) return 0;
    score += best;
  }
  return score;
}

const CONFIRMED = new Set(["explicit", "all_countries"]);
const NO_COST = new Set(["free", "funded", "free_with_paid_certificate"]);

export function matchesFilters(record, f) {
  if (f.category && record.category !== f.category) return false;
  if (f.eligibility === "confirmed" && !CONFIRMED.has(record.somaliaEligibility?.grade)) return false;
  if (f.eligibility === "not_stated" && record.somaliaEligibility?.grade !== "not_stated") return false;
  if (f.cost === "no_cost" && !NO_COST.has(record.cost?.type)) return false;
  return true;
}

/** Days left before a fixed deadline; null for rolling, unknown or past deadlines. */
export function daysLeft(record, today) {
  if (record.deadline?.type !== "fixed" || !record.deadline.date) return null;
  const d = daysBetween(today, record.deadline.date);
  return d >= 0 ? d : null;
}

export function isClosed(record, today) {
  return record.deadline?.type === "fixed" && daysBetween(today, record.deadline.date) < 0;
}

/** Search + filter + sort over already-normalised filters. Returns a new array. */
export function queryOpportunities(records, filters, today) {
  const scored = records
    .map((record, index) => ({ record, index, score: scoreRecord(record, filters.q) }))
    .filter(({ record, score }) => score > 0 && matchesFilters(record, filters));
  const byTitle = (a, b) => a.record.title.localeCompare(b.record.title, "en");
  const compare = {
    relevance: (a, b) => b.score - a.score || a.index - b.index,
    title: byTitle,
    verified: (a, b) => b.record.verifiedOn.localeCompare(a.record.verifiedOn) || byTitle(a, b),
    // Open fixed deadlines first (soonest first), then rolling, then unknown, then closed.
    deadline: (a, b) => {
      const rank = (r) => {
        const left = daysLeft(r, today);
        if (left !== null) return [0, left];
        if (r.deadline?.type === "rolling") return [1, 0];
        if (isClosed(r, today)) return [3, 0];
        return [2, 0];
      };
      const [ra, la] = rank(a.record);
      const [rb, lb] = rank(b.record);
      return ra - rb || la - lb || byTitle(a, b);
    },
  }[filters.sort];
  return scored.sort(compare).map(({ record }) => record);
}
