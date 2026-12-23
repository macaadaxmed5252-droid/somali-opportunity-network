// The application plan (public/core/plan-store.js) and the calendar file (src/lib/ics.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildPlan,
  createPlanStore,
  deadlineStatus,
  parseStoredPlan,
  upcomingDeadlines,
} from "../public/core/plan-store.js";
import { buildCalendar } from "../src/lib/ics.js";

const TODAY = "2026-12-23";
const record = (id, deadline, extra = {}) => ({ id, title: `Title ${id}`, deadline, ...extra });
const DOCS = [
  { name: "Passport", note: null, sourceUrl: "https://x.example/a" },
  { name: "Transcript", note: "Certified copy.", sourceUrl: "https://x.example/b" },
];

test("deadline status: only a confirmed date counts down; nothing is invented", () => {
  assert.deepEqual(deadlineStatus({ type: "fixed", date: "2027-01-01" }, TODAY), {
    status: "soon",
    daysLeft: 9,
  });
  assert.deepEqual(deadlineStatus({ type: "fixed", date: "2027-06-30" }, TODAY).status, "open");
  assert.deepEqual(deadlineStatus({ type: "fixed", date: "2026-12-22" }, TODAY), {
    status: "closed",
    daysLeft: null,
  });
  assert.equal(deadlineStatus({ type: "fixed", date: TODAY }, TODAY).daysLeft, 0);
  assert.equal(deadlineStatus({ type: "closed", date: null }, TODAY).status, "closed");
  for (const type of ["rolling", "none", "varies", "not_announced", "not_stated"])
    assert.deepEqual(deadlineStatus({ type, date: null }, TODAY), { status: "no_date", daysLeft: null });
});

test("plan store: ticks, unticks, persists, refuses bad input, ignores tampered storage", () => {
  const data = new Map();
  const storage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  };
  const plan = createPlanStore({ storage });
  assert.equal(plan.setDone("chevening", "Passport", true).changed, true);
  assert.equal(plan.setDone("chevening", "Passport", true).changed, false);
  assert.ok(plan.isDone("chevening", "Passport"));
  assert.deepEqual(createPlanStore({ storage }).getState(), { chevening: ["Passport"] });
  plan.setDone("chevening", "Passport", false);
  assert.equal(data.has("son:plan:v1"), false, "an empty plan leaves nothing stored");
  assert.equal(plan.setDone("<script>", "Passport", true).ok, false);
  assert.equal(plan.setDone("chevening", "", true).ok, false);
  data.set("son:plan:v1", '{"Bad Id":["x"]}');
  assert.deepEqual(createPlanStore({ storage }).getState(), {});
  data.set("son:plan:v1", "not json");
  assert.deepEqual(createPlanStore({ storage }).getState(), {});
  assert.equal(parseStoredPlan({ a: ["x", "x"], b: [] }).a.length, 1);
  assert.equal(parseStoredPlan({ a: "x" }), null);
  assert.equal(parseStoredPlan([]), null);
  assert.equal(plan.replace({ a: [1] }).ok, false);
});

test("plan: documents with ticks, readiness, one next step, saved order kept", () => {
  const records = [
    record("closed-one", { type: "closed", date: null }, { documents: DOCS }),
    record("soon-one", { type: "fixed", date: "2027-01-02" }, { documents: DOCS }),
    record("open-one", { type: "rolling", date: null }),
  ];
  const plan = buildPlan(records, null, { "soon-one": ["Passport"] }, TODAY);
  assert.deepEqual(
    plan.map((p) => p.id),
    ["closed-one", "soon-one", "open-one"],
  );
  const soon = plan[1];
  assert.equal(soon.documentsDone, 1);
  assert.deepEqual(
    soon.documents.map((d) => d.done),
    [true, false],
  );
  assert.equal(soon.nextStep.kind, "prepare_documents");
  assert.equal(soon.nextStep.text, "Prepare: Transcript.");
  assert.equal(plan[0].nextStep.kind, "closed");
  assert.equal(plan[2].nextStep.kind, "apply");
  const done = buildPlan([records[1]], null, { "soon-one": ["Passport", "Transcript"] }, TODAY)[0];
  assert.match(done.nextStep.text, /closes in 10 days/);
  assert.deepEqual(
    upcomingDeadlines(plan).map((p) => p.id),
    ["soon-one"],
  );
});

test("plan: a missed requirement comes before documents", () => {
  const r = record(
    "needs-degree",
    { type: "fixed", date: "2027-03-01" },
    {
      documents: DOCS,
      requirements: [
        { kind: "education", minEducation: "masters", text: "A master's degree.", sourceUrl: "https://x" },
      ],
    },
  );
  const [item] = buildPlan([r], { education: "secondary" }, {}, TODAY);
  assert.equal(item.readiness.verdict, "misses_some");
  assert.equal(item.nextStep.kind, "check_requirements");
});

test("calendar: valid .ics with one all-day event per confirmed date and two reminders", () => {
  assert.equal(buildCalendar([{ id: "a", title: "A", date: null }]), null);
  const ics = buildCalendar(
    [
      {
        id: "cs50x",
        title: "CS50x, Harvard; online",
        date: "2027-06-30",
        url: "https://cs50.harvard.edu/x/",
      },
      { id: "none", title: "No date", date: null },
    ],
    new Date("2026-12-23T10:00:00Z"),
  );
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 1);
  assert.match(ics, /DTSTART;VALUE=DATE:20270630\r\nDTEND;VALUE=DATE:20270701/);
  assert.match(ics, /UID:cs50x-deadline@somali-opportunity-network\.pages\.dev/);
  assert.match(ics, /DTSTAMP:20261223T100000Z/);
  assert.ok(ics.includes(String.raw`SUMMARY:Deadline: CS50x\, Harvard\; online`), "text is escaped");
  assert.deepEqual(ics.match(/TRIGGER:-P\d+D/g), ["TRIGGER:-P14D", "TRIGGER:-P3D"]);
  for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.doesNotMatch(ics, /[^\r]\n/, "every line ends in CRLF");
});
