// Which records the home page shows first. A visitor's first sight should be something they can
// act on: rounds with a published date, then other open ones; a closed round comes last.

const CONFIRMED = new Set(["explicit", "all_countries", "country_group"]);

const closed = (record, today) =>
  record.deadline?.type === "closed" || (record.deadline?.type === "fixed" && record.deadline.date < today);

const rank = (record, today) => {
  if (closed(record, today)) return 9;
  const dated = record.category === "scholarship" && record.deadline?.type === "fixed" ? 0 : 1;
  const confirmed = CONFIRMED.has(record.somaliaEligibility?.grade) ? 0 : 2;
  const loan = record.cost?.type === "interest_free_loan" ? 1 : 0;
  return confirmed * 2 + dated * 2 + loan;
};

// The sooner of two dated rounds goes first; records without a date come after them.
const closes = (record) => record.deadline?.date ?? "9999";

/** Records in the order to feature them; equal ones keep the data file's order. */
export const byFeatured = (records, today) =>
  records
    .map((record, index) => ({ record, index, rank: rank(record, today) }))
    .sort((a, b) => a.rank - b.rank || closes(a.record).localeCompare(closes(b.record)) || a.index - b.index)
    .map(({ record }) => record);

/** The first record to feature in each of the given categories. */
export const featuredPerCategory = (records, categories, today) => {
  const ordered = byFeatured(records, today);
  return categories.map((category) => ordered.find((r) => r.category === category)).filter(Boolean);
};

/** The home page's three cards: two scholarships, then a course. */
export const featuredCards = (records, today) => {
  const ordered = byFeatured(records, today);
  return [
    ...ordered.filter((r) => r.category === "scholarship").slice(0, 2),
    ...ordered.filter((r) => r.category === "course").slice(0, 1),
  ];
};
