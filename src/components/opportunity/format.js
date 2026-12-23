// Plain-language labels for opportunity fields. No JSX, so pages and components share them.

import {
  CATEGORY_BY_ID,
  CERTIFICATE_TYPES,
  COST_TYPES,
  ELIGIBILITY_GRADES,
  STALE_AFTER_DAYS,
} from "../../config/opportunities.js";
import { daysBetween, formatDate } from "../../lib/dates.js";
import { tr } from "../../lib/i18n.js";

// Labels come back in the page's language (lib/i18n.js); the config keeps the English.
export const categoryLabel = (id) => tr(CATEGORY_BY_ID[id]?.label ?? "Opportunity");
export const costLabel = (cost) => tr(COST_TYPES[cost?.type] ?? COST_TYPES.not_stated);
export const certificateLabel = (cost) =>
  tr(CERTIFICATE_TYPES[cost?.certificate] ?? CERTIFICATE_TYPES.unknown);
export function eligibilityInfo(grade) {
  const info = ELIGIBILITY_GRADES[grade] ?? ELIGIBILITY_GRADES.not_stated;
  return { label: tr(info.label), description: tr(info.description) };
}

const DEADLINE_TEXT = {
  rolling: "Rolling: apply any time",
  none: "No deadline: start any time",
  varies: "Deadline varies by programme",
  not_announced: "Next deadline not announced",
  closed: "Closed for this round",
  not_stated: "Deadline not stated",
};

/** { text, tone, detail } for a deadline, relative to `today` (ISO date). */
export function deadlineInfo(deadline, today) {
  const plain = DEADLINE_TEXT[deadline?.type];
  if (deadline?.type === "closed" && deadline.date)
    return {
      text: tr("Closed on {date}", { date: formatDate(deadline.date) }),
      tone: "danger",
      date: deadline.date,
    };
  if (plain) return { text: tr(plain), tone: deadline.type === "closed" ? "danger" : "neutral" };
  if (deadline?.type !== "fixed" || !deadline.date)
    return { text: tr("Deadline not stated"), tone: "neutral" };
  const left = daysBetween(today, deadline.date);
  const date = formatDate(deadline.date);
  if (left < 0) return { text: tr("Closed on {date}", { date }), tone: "danger", date: deadline.date };
  if (left === 0) return { text: tr("Closes today, {date}", { date }), tone: "warning", date: deadline.date };
  const soon = left <= 30;
  return {
    text: tr("Closes {date}", { date }),
    detail: left === 1 ? tr("1 day left") : tr("{n} days left", { n: left }),
    tone: soon ? "warning" : "neutral",
    date: deadline.date,
  };
}

export const isDemo = (record) => record?.status !== "verified";

/** A verified record whose last check is older than STALE_AFTER_DAYS (V-4). */
export const isStale = (record, today) =>
  !isDemo(record) &&
  !!record?.verifiedOn &&
  !!today &&
  daysBetween(record.verifiedOn, today) > STALE_AFTER_DAYS;
