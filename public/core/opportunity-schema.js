// The opportunity data schema (version 2) and its validator.
//
// public/data/opportunities.json is written in this format. The shared store validates every
// record with validateRecord() before showing it, and `npm run validate:data` runs the strict
// publishing check (validateDataset with publish: true) over the whole file. Plain ES module,
// no dependencies, no clock: callers pass "today" as a YYYY-MM-DD string.
//
// Rule of the dataset: a field the official source does not state is null, or an explicit
// "unknown" / "not_stated" value. Never a guess. docs/DATA_SOURCES.md explains each field.

export const SCHEMA_VERSION = 2;

export const CATEGORIES = ["scholarship", "course", "tech_program", "resource"];
export const VERIFICATION_STATUSES = ["verified", "needs_review", "unverified", "demo"];
export const LEVELS = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  all_levels: "All levels",
  undergraduate: "Undergraduate",
  masters: "Master's",
  doctoral: "Doctoral",
  not_stated: "Not stated",
};
export const MODES = {
  online: "Online",
  online_self_paced: "Online, self-paced",
  online_live: "Online, live classes",
  in_person: "In person",
  hybrid: "Online and in person",
};
// Who may apply, by country, as the official source states it.
export const COUNTRY_SCOPES = ["all_countries", "listed_countries", "not_stated"];
// What the source says about applicants from Somalia specifically.
export const SOMALIA_STATUSES = ["eligible", "not_eligible", "unknown"];
export const COST_TYPES = ["free", "funded", "partial", "paid", "free_with_paid_certificate", "not_stated"];
// Kept apart from the cost of learning: a free course can have a paid certificate.
export const CERTIFICATE_TYPES = ["free", "paid", "none", "not_applicable", "unknown"];
export const DEADLINE_KINDS = ["fixed", "rolling", "varies", "not_announced", "closed", "none", "not_stated"];
// A record older than this must be checked again before it is published.
export const STALE_AFTER_DAYS = 180;

const FIELDS = [
  "id",
  "title",
  "category",
  "provider",
  "summary",
  "description",
  "eligibility",
  "country_restrictions",
  "cost",
  "deadline",
  "official_url",
  "source_url",
  "additional_sources",
  "verification_date",
  "verification_status",
  "tags",
  "level",
  "language",
  "duration",
  "mode",
  "notes",
];
// Fields that may be null when the official source does not state them.
const NULLABLE = new Set(["eligibility", "language", "duration", "mode", "notes"]);

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TAG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 24 * 60 * 60 * 1000;

const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const isText = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max && v === v.trim();
export const isIsoDate = (v) => {
  if (typeof v !== "string" || !ISO_DATE.test(v)) return false;
  const time = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === v;
};
const days = (from, to) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

// Hosts a public link never needs: IP addresses and names that point into the visitor's own
// computer or network (T13), so a record cannot link to a router or printer on their LAN.
const PRIVATE_HOST =
  /^(\d{1,3}(\.\d{1,3}){3}|\[.*\]|localhost)$|\.(localhost|local|internal|lan|home|arpa)$/i;

/**
 * An absolute https URL on a public host name, without credentials. Rejects javascript:,
 * data:, http:, relative links, IP addresses and local network names.
 */
export function isHttpsUrl(v) {
  if (typeof v !== "string" || v.length > 500 || v !== v.trim()) return false;
  try {
    const url = new URL(v);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.hostname.includes(".") &&
      !PRIVATE_HOST.test(url.hostname)
    );
  } catch {
    return false;
  }
}

/**
 * Checks one record. Returns a list of problems ("field: problem"); an empty list means the
 * record is valid. With `today`, a fixed deadline before today and a verification date after
 * today are problems too. Never throws.
 */
export function validateRecord(r, { today } = {}) {
  if (!isObject(r)) return ["record: must be an object"];
  const errors = [];
  const err = (field, problem) => errors.push(`${field}: ${problem}`);

  for (const key of Object.keys(r)) if (!FIELDS.includes(key)) err(key, "unknown field");
  for (const key of FIELDS)
    if (!(key in r) && key !== "additional_sources") err(key, "missing (use null when unknown)");
  if (errors.length) return errors;

  for (const key of NULLABLE) if (r[key] === undefined) err(key, "missing (use null when unknown)");

  if (typeof r.id !== "string" || r.id.length > 80 || !ID.test(r.id))
    err("id", "must be a lowercase slug of at most 80 characters");
  if (!isText(r.title, 160)) err("title", "required text, at most 160 characters");
  if (!isText(r.provider, 160)) err("provider", "required text, at most 160 characters");
  if (!CATEGORIES.includes(r.category)) err("category", `must be one of ${CATEGORIES.join(", ")}`);
  if (!isText(r.summary, 300)) err("summary", "required text, at most 300 characters");
  if (!isText(r.description, 2000)) err("description", "required text, at most 2000 characters");
  if (r.eligibility !== null && !isText(r.eligibility, 1500))
    err("eligibility", "text of at most 1500 characters, or null");
  if (r.duration !== null && !isText(r.duration, 120))
    err("duration", "text of at most 120 characters, or null");
  if (r.notes !== null && !isText(r.notes, 800)) err("notes", "text of at most 800 characters, or null");
  if (r.mode !== null && !(r.mode in MODES))
    err("mode", `must be one of ${Object.keys(MODES).join(", ")}, or null`);

  // Country restrictions and Somalia.
  const c = r.country_restrictions;
  if (!isObject(c)) err("country_restrictions", "must be an object");
  else {
    const keys = ["scope", "somalia", "evidence", "source_url"];
    for (const key of Object.keys(c))
      if (!keys.includes(key)) err(`country_restrictions.${key}`, "unknown field");
    if (!COUNTRY_SCOPES.includes(c.scope))
      err("country_restrictions.scope", `must be one of ${COUNTRY_SCOPES.join(", ")}`);
    if (!SOMALIA_STATUSES.includes(c.somalia))
      err("country_restrictions.somalia", `must be one of ${SOMALIA_STATUSES.join(", ")}`);
    if (c.evidence !== null && !isText(c.evidence, 500))
      err("country_restrictions.evidence", "a quote of at most 500 characters, or null");
    if (c.source_url !== null && !isHttpsUrl(c.source_url))
      err("country_restrictions.source_url", "must be an https URL, or null");
    // A claim about Somalia needs the quote and the page it comes from.
    if (c.somalia !== "unknown" && (c.evidence === null || c.source_url === null))
      err("country_restrictions.somalia", "a status other than unknown needs evidence and source_url");
    if (c.scope === "not_stated" && c.somalia !== "unknown")
      err("country_restrictions.scope", "not_stated contradicts a known Somalia status");
    if (c.scope === "all_countries" && c.somalia === "unknown")
      err(
        "country_restrictions.somalia",
        "all_countries means Somalia is eligible; set eligible with evidence",
      );
  }

  // Cost, with the certificate kept apart from the learning itself.
  const cost = r.cost;
  if (!isObject(cost)) err("cost", "must be an object");
  else {
    for (const key of Object.keys(cost))
      if (!["type", "certificate", "note"].includes(key)) err(`cost.${key}`, "unknown field");
    if (!COST_TYPES.includes(cost.type)) err("cost.type", `must be one of ${COST_TYPES.join(", ")}`);
    if (!CERTIFICATE_TYPES.includes(cost.certificate))
      err("cost.certificate", `must be one of ${CERTIFICATE_TYPES.join(", ")}`);
    if (cost.note !== null && !isText(cost.note, 400))
      err("cost.note", "text of at most 400 characters, or null");
    if (cost.type === "free" && cost.certificate === "paid")
      err("cost.type", "a free course whose certificate is paid must use free_with_paid_certificate");
    if (cost.type === "free_with_paid_certificate" && cost.certificate !== "paid")
      err("cost.certificate", "free_with_paid_certificate needs certificate: paid");
  }

  // Deadline: a date only when the official source confirms it.
  const d = r.deadline;
  if (!isObject(d)) err("deadline", "must be an object");
  else {
    for (const key of Object.keys(d))
      if (!["kind", "date", "note"].includes(key)) err(`deadline.${key}`, "unknown field");
    if (!DEADLINE_KINDS.includes(d.kind)) err("deadline.kind", `must be one of ${DEADLINE_KINDS.join(", ")}`);
    if (d.note !== null && !isText(d.note, 400))
      err("deadline.note", "text of at most 400 characters, or null");
    if (d.date !== null && !isIsoDate(d.date))
      err("deadline.date", "must be a real YYYY-MM-DD date, or null");
    if (d.kind === "fixed" && d.date === null)
      err("deadline.date", "a fixed deadline needs its confirmed date");
    if (!["fixed", "closed"].includes(d.kind) && d.date !== null)
      err("deadline.date", `must be null when kind is ${d.kind}`);
    if (today && d.kind === "fixed" && isIsoDate(d.date) && days(today, d.date) < 0)
      err("deadline.date", `the deadline ${d.date} has passed: re-verify, or mark it closed`);
  }

  if (!isHttpsUrl(r.official_url)) err("official_url", "must be an https URL");
  if (!isHttpsUrl(r.source_url)) err("source_url", "must be an https URL");
  if (r.additional_sources !== undefined) {
    if (!Array.isArray(r.additional_sources) || r.additional_sources.length > 10)
      err("additional_sources", "must be a list of at most 10 https URLs");
    else if (!r.additional_sources.every(isHttpsUrl))
      err("additional_sources", "every entry must be an https URL");
  }

  if (!isIsoDate(r.verification_date)) err("verification_date", "must be a real YYYY-MM-DD date");
  else if (today && days(today, r.verification_date) > 0) err("verification_date", "cannot be in the future");
  if (!VERIFICATION_STATUSES.includes(r.verification_status))
    err("verification_status", `must be one of ${VERIFICATION_STATUSES.join(", ")}`);

  if (
    !Array.isArray(r.tags) ||
    r.tags.length === 0 ||
    r.tags.length > 12 ||
    !r.tags.every((t) => typeof t === "string" && t.length <= 30 && TAG.test(t)) ||
    new Set(r.tags).size !== r.tags.length
  )
    err("tags", "1 to 12 different lowercase slugs of at most 30 characters");
  if (
    !Array.isArray(r.level) ||
    r.level.length === 0 ||
    r.level.length > 7 ||
    !r.level.every((l) => l in LEVELS) ||
    (r.level.includes("not_stated") && r.level.length > 1) ||
    new Set(r.level).size !== r.level.length
  )
    err("level", `1 or more different values from ${Object.keys(LEVELS).join(", ")}`);
  if (
    r.language !== null &&
    (!Array.isArray(r.language) ||
      r.language.length === 0 ||
      r.language.length > 20 ||
      !r.language.every((l) => isText(l, 40)))
  )
    err("language", "a list of language names, or null when not stated");

  return errors;
}

/**
 * Checks a whole data file. With `publish: true` (the release check) it also requires the
 * dataset to be marked verified, every record verified, and no verification older than
 * STALE_AFTER_DAYS. Returns {ok, errors: ["<id or #index> field: problem"], count}.
 */
export function validateDataset(data, { today, publish = false } = {}) {
  const errors = [];
  if (!isObject(data)) return { ok: false, errors: ["file: must be a JSON object"], count: 0 };
  if (data.schemaVersion !== SCHEMA_VERSION) errors.push(`file: schemaVersion must be ${SCHEMA_VERSION}`);
  if (!["verified", "demo"].includes(data.dataset)) errors.push("file: dataset must be verified or demo");
  if (!Array.isArray(data.records)) {
    errors.push("file: records must be a list");
    return { ok: false, errors, count: 0 };
  }
  if (publish && data.dataset !== "verified") errors.push("file: a published dataset must be verified");
  const seen = new Set();
  data.records.forEach((record, index) => {
    const name = typeof record?.id === "string" && record.id ? record.id : `#${index}`;
    for (const problem of validateRecord(record, { today })) errors.push(`${name} ${problem}`);
    if (typeof record?.id === "string") {
      if (seen.has(record.id)) errors.push(`${name} id: duplicate id`);
      seen.add(record.id);
    }
    if (publish && isObject(record)) {
      if (record.verification_status !== "verified")
        errors.push(`${name} verification_status: only verified records can be published`);
      if (
        today &&
        isIsoDate(record.verification_date) &&
        days(record.verification_date, today) > STALE_AFTER_DAYS
      )
        errors.push(`${name} verification_date: older than ${STALE_AFTER_DAYS} days, verify again`);
    }
  });
  return { ok: errors.length === 0, errors, count: data.records.length };
}

const GRADE = { all_countries: "all_countries", listed_countries: "explicit" };

/**
 * Turns a valid data-file record into the record the page and the assistant read (the
 * shape opportunity-query.js searches). Call only after validateRecord() returned [].
 */
export function toRecord(r) {
  const c = r.country_restrictions;
  const grade =
    c.somalia === "not_eligible" ? "excluded" : c.somalia === "eligible" ? GRADE[c.scope] : "not_stated";
  const sources = [r.source_url, ...(r.additional_sources ?? [])].filter((u, i, all) => all.indexOf(u) === i);
  return {
    id: r.id,
    status: r.verification_status === "verified" ? "verified" : "demo",
    category: r.category,
    title: r.title,
    provider: r.provider,
    summary: r.summary,
    description: r.description,
    eligibility: r.eligibility,
    somaliaEligibility: { grade, quote: c.evidence, sourceUrl: c.source_url },
    cost: { type: r.cost.type, certificate: r.cost.certificate, note: r.cost.note },
    deadline: { type: r.deadline.kind, date: r.deadline.date, note: r.deadline.note },
    officialUrl: r.official_url,
    sources: sources.map((url, i) => ({ url, label: i === 0 ? "Verification source" : "Additional source" })),
    verifiedOn: r.verification_date,
    tags: [...r.tags],
    level: r.level.map((l) => LEVELS[l]),
    language: r.language ? [...r.language] : [],
    duration: r.duration,
    mode: r.mode ? MODES[r.mode] : null,
    notes: r.notes,
  };
}
