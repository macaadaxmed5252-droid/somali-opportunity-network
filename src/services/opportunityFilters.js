// Discovery filters <-> URL parameters. Lenient on purpose: an unknown value in a shared or
// edited link is dropped, not shown as an error. The shared store checks the same options
// strictly (public/core/opportunity-query.js, normalizeFilters), and a unit test keeps the
// option lists of both files identical.

import {
  CATEGORIES,
  COST_FILTERS,
  ELIGIBILITY_FILTERS,
  MAX_QUERY_LENGTH,
  SORT_OPTIONS,
} from "../config/opportunities.js";

const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));
const SORTS = new Set(SORT_OPTIONS.map((o) => o.value));
const ELIGIBILITY = new Set(ELIGIBILITY_FILTERS.map((o) => o.value).filter(Boolean));
const COSTS = new Set(COST_FILTERS.map((o) => o.value).filter(Boolean));

/** Reads filters from URLSearchParams (or a plain object) and drops anything invalid. */
export function readFilters(params) {
  const get = (k) => (typeof params.get === "function" ? params.get(k) : params[k]) ?? "";
  const q = String(get("q")).replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);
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
