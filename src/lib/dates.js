// Date helpers for ISO calendar dates ("YYYY-MM-DD"). Dates are compared as calendar days in
// UTC so a deadline never shifts by a day because of the visitor's time zone.

import { formatDateIn, getActiveLocale } from "./i18n.js";

const DAY = 24 * 60 * 60 * 1000;

export function todayIso(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

export function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY);
}

/** A calendar date in the page's language (English: "30 June 2027"). */
export function formatDate(iso) {
  return formatDateIn(getActiveLocale(), iso);
}
