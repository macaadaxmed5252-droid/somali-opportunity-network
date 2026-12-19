// "Ma u qalantaa?" (T18): compares the visitor's own profile with an opportunity's published
// entry requirements (schema v3). Deterministic and local: no model, no request.
//
// Each requirement gets one status:
//   met      the profile clearly reaches the stated value
//   not_met  the profile clearly falls short of it
//   unknown  the profile lacks the value, or the requirement cannot be compared (text only,
//            no named score). Never guessed: unknown is the honest answer.
// The result is never an eligibility decision. Only the provider decides who is accepted,
// and age limits often count on the provider's own date (such as the closing date).
//
// Reasons never repeat the visitor's own values (age, years, score), so a result can be
// passed to the assistant without copying the profile into it.
import { EDUCATION_LEVELS } from "./opportunity-schema.js";

export const READINESS_STATUSES = ["met", "not_met", "unknown"];
// Overall verdicts for one opportunity.
//   none_recorded     the record has no structured requirements
//   meets_all_listed  every listed requirement is met
//   misses_some       at least one listed requirement is not met
//   partly_known      none is missed, but some cannot be checked from the profile
export const VERDICTS = ["none_recorded", "meets_all_listed", "misses_some", "partly_known"];

// Language tests a profile can hold, with the score range each one uses.
export const LANGUAGE_TESTS = {
  ielts: { label: "IELTS", min: 0, max: 9, step: 0.5 },
  toefl: { label: "TOEFL iBT", min: 0, max: 120, step: 1 },
  duolingo: { label: "Duolingo English Test", min: 10, max: 160, step: 5 },
};

const LEVEL_ORDER = Object.keys(EDUCATION_LEVELS); // lowest first
const rank = (level) => LEVEL_ORDER.indexOf(level);
const normalise = (name) =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z]/g, "");
// "TOEFL", "TOEFL iBT" and "toefl" all name the same test.
const testKey = (name) => Object.keys(LANGUAGE_TESTS).find((key) => normalise(name).startsWith(key)) ?? null;

function ageRange(q) {
  if (q.minAge != null && q.maxAge != null) return `${q.minAge} to ${q.maxAge}`;
  if (q.maxAge != null) return `at most ${q.maxAge}`;
  return `at least ${q.minAge}`;
}

const result = (status, reason) => ({ status, reason });

/** One requirement against the profile: {status, reason}. */
export function checkRequirement(q, profile) {
  switch (q.kind) {
    case "open":
      return result("met", "Open to everyone, as the provider states.");
    case "education": {
      const needed = EDUCATION_LEVELS[q.minEducation];
      if (!profile?.education)
        return result("unknown", "Add your highest completed education to your profile.");
      return rank(profile.education) >= rank(q.minEducation)
        ? result("met", `Your completed education reaches ${needed}.`)
        : result("not_met", `Needs at least ${needed}. Your profile shows a lower level.`);
    }
    case "work_experience": {
      const years = `${q.minYears} ${q.minYears === 1 ? "year" : "years"}`;
      if (profile?.workYears == null)
        return result("unknown", "Add your years of work experience to your profile.");
      return profile.workYears >= q.minYears
        ? result("met", `You have at least ${years} of work experience.`)
        : result("not_met", `Needs at least ${years} of work experience. Your profile shows fewer.`);
    }
    case "age": {
      if (profile?.age == null) return result("unknown", "Add your age to your profile.");
      const inside =
        (q.minAge == null || profile.age >= q.minAge) && (q.maxAge == null || profile.age <= q.maxAge);
      return inside
        ? result(
            "met",
            `Your age is within the limit (${ageRange(q)}). Check the date the provider counts it on.`,
          )
        : result("not_met", `Your age is outside the limit (${ageRange(q)}).`);
    }
    case "language": {
      const named = (q.tests ?? []).map((t) => ({ ...t, key: testKey(t.test) }));
      if (!named.length)
        return result("unknown", "No test or score is named. Check which proof the provider accepts.");
      if (!profile?.languageTest)
        return result(
          "unknown",
          "Add a language test result to your profile, or check which proof the provider accepts.",
        );
      const match = named.find((t) => t.key === profile.languageTest);
      const label = LANGUAGE_TESTS[profile.languageTest].label;
      if (!match)
        return result(
          "unknown",
          `${label} is not one of the tests named here. Check whether the provider accepts it.`,
        );
      if (match.minScore == null)
        return result(
          "unknown",
          `You have ${label}, but no minimum score is named here. Check the provider's page.`,
        );
      if (profile.languageScore == null) return result("unknown", `Add your ${label} score to your profile.`);
      return profile.languageScore >= match.minScore
        ? result("met", `Your ${label} score reaches the minimum (${match.minScore}).`)
        : result("not_met", `Needs ${label} ${match.minScore} or more. Your profile shows a lower score.`);
    }
    default:
      return result("unknown", "Check this yourself on the provider's page.");
  }
}

/**
 * One opportunity (the record shape from toRecord) against the profile. A null profile
 * leaves every comparable requirement unknown, so the page can still list them.
 */
export function evaluateReadiness(record, profile) {
  const requirements = record?.requirements ?? null;
  if (!requirements?.length)
    return { verdict: "none_recorded", met: 0, notMet: 0, unknown: 0, total: 0, items: [] };
  const items = requirements.map((q) => ({
    kind: q.kind,
    text: q.text,
    sourceUrl: q.sourceUrl,
    ...checkRequirement(q, profile),
  }));
  const count = (status) => items.filter((i) => i.status === status).length;
  const met = count("met");
  const notMet = count("not_met");
  const unknown = count("unknown");
  const verdict = notMet ? "misses_some" : unknown ? "partly_known" : "meets_all_listed";
  return { verdict, met, notMet, unknown, total: items.length, items };
}

// Best fit first: everything met, then partly known (more met first), then missed.
const VERDICT_ORDER = { meets_all_listed: 0, partly_known: 1, misses_some: 2, none_recorded: 3 };
export function compareReadiness(a, b) {
  return VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict] || b.met - a.met || a.notMet - b.notMet;
}
