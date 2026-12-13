// Plain-language labels for opportunity fields. No JSX, so pages and components share them.

import { CATEGORY_BY_ID, COST_TYPES, ELIGIBILITY_GRADES } from "../../config/opportunities.js";
import { daysBetween, formatDate } from "../../lib/dates.js";

export const categoryLabel = (id) => CATEGORY_BY_ID[id]?.label ?? "Opportunity";
export const costLabel = (cost) => COST_TYPES[cost?.type] ?? COST_TYPES.not_stated;
export const eligibilityInfo = (grade) => ELIGIBILITY_GRADES[grade] ?? ELIGIBILITY_GRADES.not_stated;

/** { text, tone, detail } for a deadline, relative to `today` (ISO date). */
export function deadlineInfo(deadline, today) {
  if (deadline?.type === "rolling") return { text: "Rolling: apply any time", tone: "neutral" };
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
