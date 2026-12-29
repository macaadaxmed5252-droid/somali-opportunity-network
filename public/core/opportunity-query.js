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
export const ELIGIBILITY_GRADES = ["explicit", "all_countries", "country_group", "not_stated", "excluded"];
export const RECORD_STATUSES = ["demo", "verified"];
export const SORTS = ["relevance", "deadline", "verified", "title"];
export const ELIGIBILITY_FILTERS = ["confirmed", "not_stated"];
export const COST_FILTERS = ["no_cost"];
// A level filter keeps only records that state that level. The values are the records' own labels.
export const LEVEL_FILTERS = {
  undergraduate: "Undergraduate",
  masters: "Master's",
  doctoral: "Doctoral",
  beginner: "Beginner",
};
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
  const allowed = ["q", "category", "sort", "eligibility", "cost", "deadline", "level"];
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
  const { level = "" } = input;
  if (level !== "" && !Object.hasOwn(LEVEL_FILTERS, level))
    return {
      ok: false,
      reason: `Level must be one of: ${Object.keys(LEVEL_FILTERS).join(", ")}.`,
      field: "level",
    };
  if (deadline !== "" && !DEADLINE_FILTERS.includes(deadline))
    return {
      ok: false,
      reason: `Deadline filter must be one of: ${DEADLINE_FILTERS.join(", ")}.`,
      field: "deadline",
    };
  return {
    ok: true,
    filters: { q: query, category, sort, eligibility, cost, deadline, ...(level && { level }) },
  };
}

// ------------------------------------------------------------------ search and sort

const fold = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");

// Words that carry no subject, in English and Somali. A query of only these searches as typed.
const SKIP = new Set(
  "a an and are at can for from i in is me my of on or that the to which with ah aan ee i iyo ka ku la oo u waxbarasho".split(
    " ",
  ),
);

// One idea, several words: the first list is what people type (with Somali), the second what
// the records say. Only plain synonyms: nothing here widens a search to another subject.
const SAME = [
  ["scholarship deeq deeqo deeqaha deeqda deeqdii", ["scholarship"]],
  ["course koorso koorsada koorsooyin", ["course"]],
  ["program programme barnaamij barnaamijyo", ["program"]],
  ["free bilaash", ["free"]],
  ["loan deyn deynta", ["loan"]],
  ["somalia somali soomaaliya soomaali", ["somalia"]],
  ["bachelor undergraduate", ["bachelor", "undergraduate"]],
  ["phd doctoral doctorate", ["phd", "doctoral"]],
  ["ai", ["ai", "artificial intelligence"]],
  ["coding programming", ["coding", "programming"]],
  ["turkey turkiye turki", ["turkiye"]],
];
const MEANINGS = new Map(SAME.flatMap(([typed, said]) => typed.split(" ").map((word) => [word, said])));

const singular = (word) => (word.length > 4 && /[^su]s$/.test(word) ? word.slice(0, -1) : word);

/** The words of a query to look for, each as the list of texts that would match it. */
function queryWords(q) {
  const typed = fold(q)
    .replace(/['\u2019]s\b/g, "")
    .split(/[^\p{L}\p{N}+#.]+/u)
    .filter(Boolean);
  const words = typed.filter((word) => !SKIP.has(word));
  return (words.length ? words : typed).map((word) => MEANINGS.get(singular(word)) ?? [singular(word)]);
}

const CATEGORY_WORDS = {
  scholarship: "scholarship",
  course: "course",
  tech_program: "technology program",
  resource: "resource",
};
const COST_WORDS = { free: "free", funded: "fully funded", partial: "partly funded" };

/** Texts of up to 3 letters must be whole words, so "ai" does not match "training". */
const mentions = (value, text) =>
  text.length > 3
    ? value.includes(text)
    : ` ${value.replace(/[^\p{L}\p{N}+#]+/gu, " ")} `.includes(` ${text} `);

// A level of study counts only where a record states its own level. Its eligibility text names
// other levels too: a master's scholarship asks for a bachelor's degree.
const LEVEL_WORDS = new Set(["bachelor", "undergraduate", "master", "phd", "doctoral", "beginner"]);

function matchWords(record, words) {
  const level = [record.level?.join(" "), record.tags?.join(" ")].join(" ");
  const about = [
    level,
    record.summary,
    record.description,
    record.eligibility,
    CATEGORY_WORDS[record.category],
    COST_WORDS[record.cost?.type],
    CONFIRMED.has(record.somaliaEligibility?.grade) ? "somalia" : "",
  ].join(" ");
  const fields = [
    [fold(record.title), 3],
    [fold(record.provider), 2],
    [fold(about), 1],
  ];
  const levelFields = [fields[0], [fold(level), 1]];
  let score = 0;
  let matched = 0;
  for (const texts of words) {
    const where = texts.every((text) => LEVEL_WORDS.has(text)) ? levelFields : fields;
    const best = Math.max(
      ...where.map(([value, weight]) => (texts.some((text) => mentions(value, text)) ? weight : 0)),
    );
    if (best) matched++;
    score += best;
  }
  return { score, matched };
}

/** Relevance score for a query: 0 means no match. Every word must appear somewhere. */
export function scoreRecord(record, q) {
  const words = queryWords(q);
  if (!words.length) return 1;
  const { score, matched } = matchWords(record, words);
  return matched === words.length ? score : 0;
}

/** The most records suggested when nothing matches every word. */
const MAX_CLOSEST = 6;

/**
 * For a search with no result: the records that match the most of its words, at least half,
 * under the same filters. The caller must say that they do not match every word.
 */
export function closestOpportunities(records, filters, today) {
  const words = queryWords(filters.q);
  if (words.length < 2) return [];
  const scored = records
    .filter((record) => matchesFilters(record, filters))
    .filter((record) => filters.deadline !== "open" || !isClosed(record, today))
    .map((record, index) => ({ record, index, ...matchWords(record, words) }));
  const most = Math.max(0, ...scored.map(({ matched }) => matched));
  if (most * 2 < words.length || !most) return [];
  return scored
    .filter(({ matched }) => matched === most)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, MAX_CLOSEST)
    .map(({ record }) => record);
}

const CONFIRMED = new Set(["explicit", "all_countries", "country_group"]);
const NO_COST = new Set(["free", "funded", "free_with_paid_certificate"]);

export function matchesFilters(record, f) {
  if (f.category && record.category !== f.category) return false;
  if (f.level && !record.level?.includes(LEVEL_FILTERS[f.level])) return false;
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
    // Equal matches keep the file's order, except that a closed round never leads the list.
    relevance: (a, b) =>
      b.score - a.score || isClosed(a.record, today) - isClosed(b.record, today) || a.index - b.index,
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
