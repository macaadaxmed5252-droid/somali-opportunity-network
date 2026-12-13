// Opportunity vocabulary and search / filter / sort (record validation is in opportunity-schema.js).
//
// Plain ES module (its only import is the schema), served from public/ unchanged. The shared store
// (opportunity-store.js) uses it, and so will the website actions, through the store, so the
// page and the assistant follow one set of rules. Pure functions only: no DOM, no storage,
// no clock (callers pass "today"), so Node unit tests import it directly.

import { CATEGORIES, COST_TYPES, DEADLINE_KINDS } from "./opportunity-schema.js";

// The data vocabulary comes from the schema, so search and validation never disagree.
export { CATEGORIES, COST_TYPES };
export const DEADLINE_TYPES = DEADLINE_KINDS;
export const ELIGIBILITY_GRADES = ["explicit", "all_countries", "not_stated", "excluded"];
export const RECORD_STATUSES = ["demo", "verified"];
export const SORTS = ["relevance", "deadline", "verified", "title"];
export const ELIGIBILITY_FILTERS = ["confirmed", "not_stated"];
export const COST_FILTERS = ["no_cost"];
// "open": leaves out opportunities whose round is closed or whose fixed deadline has passed.
export const DEADLINE_FILTERS = ["open"];
export const MAX_QUERY_LENGTH = 100;

export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isId = (value) => typeof value === "string" && value.length <= 80 && ID_PATTERN.test(value);

const DAY = 24 * 60 * 60 * 1000;
export const daysBetween = (fromIso, toIso) =>
  Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY);

// ------------------------------------------------------------------ filters

/**
 * Checks search input from the page or an agent. Returns {ok: true, filters} or a refusal
 * {ok: false, reason, field}; never throws for bad input.
 */
export function normalizeFilters(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { ok: false, reason: "Search options must be an object.", field: "filters" };
  const allowed = ["q", "category", "sort", "eligibility", "cost", "deadline"];
  const extra = Object.keys(input).find((k) => !allowed.includes(k));
  if (extra) return { ok: false, reason: `Unknown search option: ${extra}.`, field: extra };
  const { q = "", category = "", sort = "relevance", eligibility = "", cost = "", deadline = "" } = input;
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
  if (deadline !== "" && !DEADLINE_FILTERS.includes(deadline))
    return {
      ok: false,
      reason: `Deadline filter must be one of: ${DEADLINE_FILTERS.join(", ")}.`,
      field: "deadline",
    };
  return { ok: true, filters: { q: query, category, sort, eligibility, cost, deadline } };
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
    [fold([record.summary, record.level?.join(" "), record.category, record.tags?.join(" ")].join(" ")), 1],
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
  if (record.deadline?.type === "closed") return true;
  return record.deadline?.type === "fixed" && daysBetween(today, record.deadline.date) < 0;
}

/** Search + filter + sort over already-normalised filters. Returns a new array. */
export function queryOpportunities(records, filters, today) {
  const scored = records
    .map((record, index) => ({ record, index, score: scoreRecord(record, filters.q) }))
    .filter(({ record, score }) => score > 0 && matchesFilters(record, filters))
    .filter(({ record }) => filters.deadline !== "open" || !isClosed(record, today));
  const byTitle = (a, b) => a.record.title.localeCompare(b.record.title, "en");
  const compare = {
    relevance: (a, b) => b.score - a.score || a.index - b.index,
    title: byTitle,
    verified: (a, b) => b.record.verifiedOn.localeCompare(a.record.verifiedOn) || byTitle(a, b),
    // Open fixed deadlines first (soonest first), then no deadline / rolling, then varies or
    // not announced, then closed.
    deadline: (a, b) => {
      const rank = (r) => {
        const left = daysLeft(r, today);
        if (left !== null) return [0, left];
        if (r.deadline?.type === "rolling" || r.deadline?.type === "none") return [1, 0];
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
