// Calendar reminders (RFC 5545 .ics) for confirmed deadlines only. Each deadline is an all-day
// event with two alarms, 14 days and 3 days before. The file is made in the browser and saved
// only when the visitor clicks the button: no agent action can download it.
import { tr } from "./i18n.js";

export const REMINDER_DAYS = [14, 3];
const SITE = "somali-opportunity-network.pages.dev";

// Text values escape backslash, semicolon, comma and line breaks.
const text = (value) =>
  String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

// Lines longer than 75 octets continue on the next line after a space.
function fold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const n = new TextEncoder().encode(char).length;
    if (size + n > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += n;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compactDate = (iso) => iso.replaceAll("-", "");
const nextDay = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const stamp = (now) =>
  now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");

/**
 * Builds the calendar file. `items` are { id, title, date (YYYY-MM-DD), url, note }; only
 * items with a date are included. Returns null when there is nothing to add.
 */
export function buildCalendar(items, now = new Date()) {
  const dated = items.filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(i.date ?? ""));
  if (!dated.length) return null;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//Somali Opportunity Network//Application plan//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const item of dated) {
    const summary = tr("Deadline: {title}", { title: item.title });
    const description = [
      tr("Closing date published by the provider. Check the official page before you apply."),
      item.url ? tr("Official page: {url}", { url: item.url }) : "",
      item.note ?? "",
    ]
      .filter(Boolean)
      .join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.id}-deadline@${SITE}`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${compactDate(item.date)}`,
      `DTEND;VALUE=DATE:${compactDate(nextDay(item.date))}`,
      `SUMMARY:${text(summary)}`,
      `DESCRIPTION:${text(description)}`,
      ...(item.url ? [`URL:${item.url}`] : []),
      "TRANSP:TRANSPARENT",
    );
    for (const days of REMINDER_DAYS)
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${text(tr("{title} closes in {n} days", { title: item.title, n: days }))}`,
        `TRIGGER:-P${days}D`,
        "END:VALARM",
      );
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

/** Saves the file, from the visitor's click. */
export function downloadCalendar(content, filename = "opportunity-deadlines.ics") {
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
