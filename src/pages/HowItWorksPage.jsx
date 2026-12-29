import { Link } from "react-router";
import {
  ArrowRight,
  BadgeCheck,
  Bookmark,
  CircleCheck,
  Globe2,
  KeyRound,
  Link2,
  MessagesSquare,
  MousePointerClick,
  Search,
  Workflow,
} from "lucide-react";
import { Badge, buttonClasses } from "../components/ui";
import { EligibilityBadge } from "../components/opportunity";
import { HeaderArt } from "../components/illustrations/HeaderArt.jsx";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { ELIGIBILITY_GRADES } from "../config/opportunities.js";
import { useT } from "../lib/i18n.js";

// The three parts named in the lead, as pills under the page title.
const HOW_FACTS = [
  { icon: BadgeCheck, text: "Verified data" },
  { icon: Workflow, text: "Published agent network" },
  { icon: Globe2, text: "Runs in your browser" },
];

// What a visitor can rely on today, and what each part needs. Kept in step with
// docs/PROJECT_PROGRESS.md; tests/components/pages.test.jsx checks it against the manifest.
const STATUS = [
  {
    feature: "Browse, search, filter and sort opportunities",
    status: "Works",
    tone: "success",
    icon: Search,
  },
  { feature: "Save opportunities in this browser", status: "Works", tone: "success", icon: Bookmark },
  {
    feature: "Opportunity records",
    icon: BadgeCheck,
    status: "Verified",
    tone: "success",
    note: "A small first set, each checked on its official page on the date shown. Details can change: confirm on the provider's site.",
  },
  {
    feature: "Assistant replies",
    icon: MessagesSquare,
    status: "Works",
    tone: "success",
    note: "With no key, a demo script answers common questions. Connect an AI provider to ask in your own words. AI answers can be wrong: check the official link.",
  },
  {
    feature: "Website actions for agents",
    icon: MousePointerClick,
    status: "Works",
    tone: "success",
    note: "Search, filter, read details, compare and save. A save happens only after you approve it.",
  },
  {
    feature: "Help from partner websites",
    icon: Link2,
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
  const { t } = useT();
  const working = STATUS.filter((row) => row.tone === "success").length;
  return (
    <>
      <PageHeader
        eyebrow={t("Open agentic website")}
        title={t("How it works")}
        lead={t(
          "Three parts work together: opportunity records checked against official sources, a published network of two cooperating agents, and the browser you already use to run them. Below: what works today, how each record is checked, and what each label means.",
        )}
        facts={HOW_FACTS.map((fact) => ({ ...fact, text: t(fact.text) }))}
        art={<HeaderArt name="flow" />}
      />

      <PageBody>
        <section aria-labelledby="today-title" className="grid gap-10 lg:grid-cols-[19rem_1fr] lg:gap-14">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="eyebrow bg-sunken text-ink-accent">{t("Status")}</p>
            <h2 id="today-title" className="mt-4 text-3xl md:text-4xl">
              {t("What works today")}
            </h2>
            <p className="mt-3 text-ink-muted">
              {t("This list shows what works now and what each part needs.")}
            </p>
            <div className="status-meter reveal mt-8">
              <p className="flex items-baseline gap-2">
                <span className="font-serif text-5xl font-semibold text-ink-strong">{working}</span>
                <span className="text-ink-muted">{t("of {n} work today", { n: STATUS.length })}</span>
              </p>
              <span aria-hidden="true" className="status-meter-bar">
                <span style={{ "--fill": `${(working / STATUS.length) * 100}%` }} />
              </span>
              <p className="mt-4 flex items-start gap-2 text-sm text-ink-muted">
                <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
                {t("Where a part needs something from you, its note says what.")}
              </p>
            </div>
          </div>

          <div className="reveal overflow-x-auto">
            <table className="status-table">
              <caption className="sr-only">{t("Feature status")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("Feature")}</th>
                  <th scope="col">{t("Status")}</th>
                </tr>
              </thead>
              <tbody>
                {STATUS.map(({ feature, note, status, tone, icon: Icon }) => (
                  <tr key={feature}>
                    <th scope="row">
                      <span className="flex gap-4">
                        <span aria-hidden="true" className="tile-3d size-10 shrink-0 max-sm:hidden">
                          <Icon className="size-5" />
                        </span>
                        <span>
                          <span className="block font-semibold text-ink-strong">{t(feature)}</span>
                          {note && <span className="mt-1 block text-ink-muted">{t(note)}</span>}
                        </span>
                      </span>
                    </th>
                    <td>
                      <Badge tone={tone} icon={CircleCheck}>
                        {t(status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </PageBody>

      <section aria-labelledby="parts-title" className="on-inverse surface-hero">
        <div className="mx-auto max-w-content px-4 py-20 md:px-6 md:py-24">
          <div className="max-w-3xl">
            <p className="eyebrow glass text-ink-inverse-accent">{t("Architecture")}</p>
            <h2 id="parts-title" className="mt-4 text-3xl md:text-4xl">
              {t("The four parts")}
            </h2>
            <p className="mt-4 max-w-prose text-lg text-ink-inverse-muted">
              {t(
                "Each part does one job. Together they let you, and the agents working for you, use the same verified records.",
              )}
            </p>
          </div>
          <ol className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {PARTS.map(({ title, text, icon: Icon }, i) => (
              <li key={title} className="part-card reveal">
                <span aria-hidden="true" className="part-num">
                  0{i + 1}
                </span>
                <span aria-hidden="true" className="part-icon">
                  <Icon className="size-6" />
                </span>
                <h3 className="mt-6 text-xl">{t(title)}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-inverse-muted">{t(text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <PageBody className="flex flex-col gap-20">
        <section aria-labelledby="checks-title" className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <p className="eyebrow bg-sunken text-ink-accent">{t("Method")}</p>
            <h2 id="checks-title" className="mt-4 text-3xl md:text-4xl">
              {t("How a record is checked")}
            </h2>
            <p className="mt-3 max-w-prose text-ink-muted">
              {t("Five steps behind every record on this site.")}
            </p>
            <ol className="check-flow mt-10">
              {CHECKS.map((step, i) => (
                <li key={step} className="check-step reveal">
                  <span aria-hidden="true" className="check-num">
                    {i + 1}
                  </span>
                  <p className="check-body">{t(step)}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:sticky lg:top-28 lg:self-start">
            <div className="legend-panel reveal">
              <span aria-hidden="true" className="tile-3d size-12">
                <Globe2 className="size-6" />
              </span>
              <h2 className="mt-5 text-2xl">{t("What the eligibility labels mean")}</h2>
              <p className="mt-2 text-sm text-ink-muted">
                {t("Every record carries one of these labels for applicants from Somalia.")}
              </p>
              <dl className="mt-5">
                {Object.entries(ELIGIBILITY_GRADES).map(([grade, info]) => (
                  <div key={grade} className="legend-row">
                    <dt>
                      <EligibilityBadge grade={grade} />
                    </dt>
                    <dd className="text-sm">{t(info.description)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="next-title"
          className="on-inverse surface-hero rounded-2xl px-6 py-14 text-center shadow-float md:px-12"
        >
          <h2 id="next-title" className="text-3xl md:text-4xl">
            {t("See it in action")}
          </h2>
          <p className="mx-auto mt-4 max-w-prose text-lg text-ink-inverse-muted">
            {t(
              "Browse the verified records, ask the assistant in your own words, or read about the project.",
            )}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/opportunities" className={buttonClasses({ variant: "accent", size: "lg" })}>
              {t("Start browsing")}
              <ArrowRight aria-hidden="true" className="size-5" />
            </Link>
            <Link to="/assistant" className="inline-flex min-h-12 items-center px-3 text-lg">
              {t("Ask the assistant")}
            </Link>
            <Link to="/about" className="inline-flex min-h-12 items-center px-3 text-lg">
              {t("Read about the project")}
            </Link>
          </div>
        </section>
      </PageBody>
    </>
  );
}
