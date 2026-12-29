// Vocabulary for opportunity records: categories, eligibility grades, cost and deadline types,
// sort options. Plain data shared by services, components and pages.

export const CATEGORIES = [
  {
    id: "scholarship",
    label: "Scholarship",
    plural: "Scholarships",
    description: "Funding for undergraduate and postgraduate study.",
  },
  {
    id: "course",
    label: "Free course",
    plural: "Free courses",
    description: "Online courses you can take at no cost.",
  },
  {
    id: "tech_program",
    label: "Tech program",
    plural: "Tech programs",
    description: "Structured technology training and bootcamps.",
  },
  {
    id: "resource",
    label: "Programming resource",
    plural: "Programming resources",
    description: "Documentation, practice platforms and learning paths.",
  },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

// How strongly the published source supports applicants from Somalia.
export const ELIGIBILITY_GRADES = {
  explicit: {
    label: "Somalia named",
    description: "The official source names Somalia as an eligible country.",
  },
  all_countries: {
    label: "Open to all countries",
    description: "The official source says applicants from any country may apply.",
  },
  country_group: {
    label: "Open to a group with Somalia",
    description:
      "The official source accepts a group of countries that includes Somalia, without naming Somalia.",
  },
  not_stated: {
    label: "Eligibility not stated",
    description: "The official source does not say whether applicants from Somalia can apply.",
  },
  excluded: {
    label: "Somalia excluded",
    description: "The official source excludes applicants from Somalia.",
  },
};

export const COST_TYPES = {
  free: "Free",
  funded: "Fully funded",
  interest_free_loan: "Interest-free loan (repaid later)",
  partial: "Partly funded",
  paid: "Paid",
  free_with_paid_certificate: "Free (paid certificate optional)",
  not_stated: "Cost not stated",
};

// Whether finishing earns a certificate, and its cost (kept apart from the learning itself).
export const CERTIFICATE_TYPES = {
  free: "Free certificate",
  paid: "Paid certificate",
  none: "No certificate",
  not_applicable: "Not applicable",
  unknown: "Not stated",
};

export const SORT_OPTIONS = [
  { value: "relevance", label: "Best match" },
  { value: "deadline", label: "Deadline (soonest first)" },
  { value: "verified", label: "Recently verified" },
  { value: "title", label: "Title (A–Z)" },
];

export const ELIGIBILITY_FILTERS = [
  { value: "", label: "Any eligibility" },
  { value: "confirmed", label: "Confirmed for Somalia" },
  { value: "not_stated", label: "Not stated" },
];

export const COST_FILTERS = [
  { value: "", label: "Any cost" },
  { value: "no_cost", label: "Free or funded" },
];

// Longest search text, in characters (the shared store refuses longer queries).
export const MAX_QUERY_LENGTH = 100;

// A record checked longer ago than this is marked "Needs re-check" (V-4). The same value as
// STALE_AFTER_DAYS in public/core/opportunity-schema.js; a unit test keeps them equal.
export const STALE_AFTER_DAYS = 180;
