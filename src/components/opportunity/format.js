// Plain-language labels for opportunity fields. No JSX, so pages and components share them.

import {
  CATEGORY_BY_ID,
  CERTIFICATE_TYPES,
  COST_TYPES,
  ELIGIBILITY_GRADES,
  STALE_AFTER_DAYS,
} from "../../config/opportunities.js";
import { daysBetween, formatDate } from "../../lib/dates.js";

export const categoryLabel = (id) => CATEGORY_BY_ID[id]?.label ?? "Opportunity";
export const costLabel = (cost) => COST_TYPES[cost?.type] ?? COST_TYPES.not_stated;
export const certificateLabel = (cost) => CERTIFICATE_TYPES[cost?.certificate] ?? CERTIFICATE_TYPES.unknown;
export const eligibilityInfo = (grade) => ELIGIBILITY_GRADES[grade] ?? ELIGIBILITY_GRADES.not_stated;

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
    return { text: `Closed on ${formatDate(deadline.date)}`, tone: "danger", date: deadline.date };
  if (plain) return { text: plain, tone: deadline.type === "closed" ? "danger" : "neutral" };
  if (deadline?.type !== "fixed" || !deadline.date) return { text: "Deadline not stated", tone: "neutral" };
  const left = daysBetween(today, deadline.date);
  const date = formatDate(deadline.date);
  if (left < 0) return { text: `Closed on ${date}`, tone: "danger", date: deadline.date };
  if (left === 0) return { text: `Closes today, ${date}`, tone: "warning", date: deadline.date };
  const soon = left <= 30;
  return {
    text: `Closes ${date}`,
    detail: `${left} day${left === 1 ? "" : "s"} left`,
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
