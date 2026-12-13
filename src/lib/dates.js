// Date helpers for ISO calendar dates ("YYYY-MM-DD"). Dates are compared as calendar days in
// UTC so a deadline never shifts by a day because of the visitor's time zone.

const DAY = 24 * 60 * 60 * 1000;

export function todayIso(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

export function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY);
}

const formatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(iso) {
  return formatter.format(new Date(`${iso}T00:00:00Z`));
}
