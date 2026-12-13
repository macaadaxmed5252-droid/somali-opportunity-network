// Pure search, filter and sort logic for opportunity records. No React, no I/O, so it is
// unit-tested directly (tests/opportunityQuery.test.mjs) and can later move into the shared
// store that the agent actions also use.

import { daysBetween } from "../lib/dates.js";

const CATEGORY_IDS = new Set(["scholarship", "course", "tech_program", "resource"]);
const SORTS = new Set(["relevance", "deadline", "verified", "title"]);
const ELIGIBILITY = new Set(["confirmed", "not_stated"]);
const COSTS = new Set(["no_cost"]);
const MAX_QUERY = 100;

/** Reads filters from URLSearchParams (or a plain object) and drops anything invalid. */
export function readFilters(params) {
  const get = (k) => (typeof params.get === "function" ? params.get(k) : params[k]) ?? "";
  const q = String(get("q")).replace(/\s+/g, " ").trim().slice(0, MAX_QUERY);
  const category = CATEGORY_IDS.has(get("category")) ? get("category") : "";
  const sort = SORTS.has(get("sort")) ? get("sort") : "relevance";
  const eligibility = ELIGIBILITY.has(get("eligibility")) ? get("eligibility") : "";
  const cost = COSTS.has(get("cost")) ? get("cost") : "";
  return { q, category, sort, eligibility, cost };
}

/** Filters back to URL parameters, leaving out defaults so URLs stay short and shareable. */
export function filtersToParams(filters) {
  const out = {};
  for (const [k, v] of Object.entries(filters)) if (v && !(k === "sort" && v === "relevance")) out[k] = v;
  return out;
}

export function hasActiveFilters(filters) {
  return Boolean(filters.q || filters.category || filters.eligibility || filters.cost);
}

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
    const best = Math.max(...fields.map(([text, weight]) => (text.includes(word) ? weight : 0)));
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

/** Search + filter + sort. Returns new array; the input is not changed. */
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
