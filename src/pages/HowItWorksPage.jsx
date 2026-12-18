import { Link } from "react-router";
import { BadgeCheck, Globe2, KeyRound, Link2, Workflow } from "lucide-react";
import { Badge, Card } from "../components/ui";
import { EligibilityBadge } from "../components/opportunity";
import { HeaderArt } from "../components/illustrations/HeaderArt.jsx";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { ELIGIBILITY_GRADES } from "../config/opportunities.js";

// The three parts named in the lead, as pills under the page title.
const HOW_FACTS = [
  { icon: BadgeCheck, text: "Verified data" },
  { icon: Workflow, text: "Published agent network" },
  { icon: Globe2, text: "Runs in your browser" },
];

// What a visitor can rely on today, and what each part needs. Kept in step with
// docs/PROJECT_PROGRESS.md; tests/components/pages.test.jsx checks it against the manifest.
const STATUS = [
  { feature: "Browse, search, filter and sort opportunities", status: "Works", tone: "success" },
  { feature: "Save opportunities in this browser", status: "Works", tone: "success" },
  {
    feature: "Opportunity records",
    status: "Verified",
    tone: "success",
    note: "A small first set, each checked on its official page on the date shown. Details can change: confirm on the provider's site.",
  },
  {
    feature: "Assistant replies",
    status: "Works",
    tone: "success",
    note: "You first connect an AI provider of your choice. Its answers can still be wrong: check the official link.",
  },
  {
    feature: "Website actions for agents",
    status: "Works",
    tone: "success",
    note: "Search, filter, read details, compare and save. A save happens only after you approve it.",
  },
  {
    feature: "Help from partner websites",
    status: "Works",
    tone: "success",
    note: "One partner, Opportunity Compass, run by another team. It is asked only after you select Allow, and it must be online.",
  },
];

const PARTS = [
  {
    title: "Verified records",
    icon: BadgeCheck,
    text: "Each opportunity links to the provider's official page, lists its sources and shows the date it was last checked. When a fact such as a deadline or country eligibility is not published, we show it as not stated.",
  },
  {
    title: "Two cooperating agents",
    icon: Workflow,
    text: "An Opportunity Concierge understands your request and hands the research to an Opportunity Researcher, which searches the records through this website's own published actions.",
  },
  {
    title: "Your key, your browser",
    icon: KeyRound,
    text: "The agents run in your browser with an AI provider you choose. Your key is stored in your browser and sent only to that provider.",
  },
  {
    title: "Partner sites, with your consent",
    icon: Link2,
    text: "The assistant can ask another open agentic website for help. Before it does, you see which site and what will be sent, and nothing is sent without your approval.",
  },
];

const CHECKS = [
  "Find the opportunity on the provider's own website, not on a third-party list.",
  "Record each fact (cost, deadline, level, eligibility) with the page it came from.",
  "Quote the exact eligibility wording, and grade it: Somalia named, all countries, not stated, or excluded.",
  "Date the check, and show that date on the record.",
  "Remove or correct records when the official page changes or the opportunity closes.",
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHeader
        eyebrow="Open agentic website"
        title="How it works"
        lead="Three parts work together: opportunity records checked against official sources, a published network of two cooperating agents, and the browser you already use to run them. Below: what works today, how each record is checked, and what each label means."
        facts={HOW_FACTS}
        art={<HeaderArt name="flow" />}
      />
      <PageBody className="flex flex-col gap-14">
        <section aria-labelledby="today-title">
          <h2 id="today-title" className="text-2xl">
            What works today
          </h2>
          <p className="mt-2 max-w-prose text-ink-muted">
            This list shows what works now and what each part needs.
          </p>
          <div className="reveal mt-6 overflow-x-auto rounded-xl border border-line/60 bg-surface shadow-card">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Feature status</caption>
              <thead className="border-b border-line bg-sunken">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold text-ink-strong">
                    Feature
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold text-ink-strong">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {STATUS.map((row) => (
                  <tr
                    key={row.feature}
                    className="border-b border-line last:border-b-0 transition-colors duration-(--duration-base) hover:bg-canvas"
                  >
                    <th scope="row" className="px-4 py-3 font-normal">
                      {row.feature}
                      {row.note && <span className="block text-ink-muted">{row.note}</span>}
                    </th>
                    <td className="px-4 py-3 align-top">
                      <Badge tone={row.tone}>{row.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="parts-title">
          <h2 id="parts-title" className="text-2xl">
            The four parts
          </h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-2">
            {PARTS.map(({ title, text, icon: Icon }, i) => (
              <li key={title} className="reveal">
                <Card lift className="relative h-full overflow-hidden">
                  <span aria-hidden="true" className="brand-stripe absolute inset-x-0 top-0" />
                  <div className="flex items-center gap-4">
                    <span aria-hidden="true" className="tile-3d size-12">
                      <Icon className="size-6" />
                    </span>
                    <p className="font-mono text-sm text-ink-accent">0{i + 1}</p>
                  </div>
                  <h3 className="mt-4 text-xl">{title}</h3>
                  <p className="mt-2 text-sm text-ink-muted">{text}</p>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="checks-title" className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 id="checks-title" className="text-2xl">
              How a record is checked
            </h2>
            <ol className="mt-6 flex flex-col gap-4">
              {CHECKS.map((step, i) => (
                <li key={step} className="reveal flex gap-4">
                  <span
                    aria-hidden="true"
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-action font-mono text-sm text-on-action shadow-card"
                  >
                    {i + 1}
                  </span>
                  <span className="pt-1">{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="text-2xl">What the eligibility labels mean</h2>
            <dl className="mt-6 flex flex-col gap-3">
              {Object.entries(ELIGIBILITY_GRADES).map(([grade, info]) => (
                <div
                  key={grade}
                  className="reveal flex flex-col gap-2 rounded-xl border border-line/60 bg-surface p-4 shadow-card"
                >
                  <dt>
                    <EligibilityBadge grade={grade} />
                  </dt>
                  <dd className="text-sm">{info.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <p className="max-w-prose text-sm text-ink-muted">
          Want the details? <Link to="/about">Read about the project</Link>, or{" "}
          <Link to="/opportunities">start browsing</Link>.
        </p>
      </PageBody>
    </>
  );
}
