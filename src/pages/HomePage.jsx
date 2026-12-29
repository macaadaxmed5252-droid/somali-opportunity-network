import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarCheck,
  Link2,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Workflow,
} from "lucide-react";
import { buttonClasses, Spinner } from "../components/ui";
import { HeroShowcase } from "../components/illustrations/ProductScenes.jsx";
import { CATEGORY_ICONS, DemoNotice, OpportunityFeatureCard, SearchForm } from "../components/opportunity";
import { CATEGORIES } from "../config/opportunities.js";

import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";
import { todayIso } from "../lib/dates.js";
import { featuredCards } from "../lib/featured.js";
import { useT } from "../lib/i18n.js";

const AGENT_STEPS = [
  {
    icon: MessagesSquare,
    title: "You ask",
    text: "Describe what you are looking for in your own words: subject, level, country, budget.",
  },
  {
    icon: Workflow,
    title: "Two agents work together",
    text: "An Opportunity Concierge understands the request. An Opportunity Researcher searches this site's records through published website actions.",
  },
  {
    icon: Link2,
    title: "Partner sites, only with your consent",
    text: "If another open agentic website could help, you see which site and exactly what would be shared before anything is sent.",
  },
  {
    icon: BadgeCheck,
    title: "Answers with sources",
    text: "Every result links to its record and its official source, so you can check it yourself.",
  },
];

const TRUST_POINTS = [
  {
    icon: Link2,
    title: "Official sources only",
    text: "Each record links to the provider's own page. We do not copy from aggregators.",
  },
  {
    icon: CalendarCheck,
    title: "Dated checks",
    text: "Every record shows the date it was last checked against its source.",
  },
  {
    icon: UserCheck,
    title: "Honest eligibility",
    text: "We say whether Somalia is named, all countries are open, or eligibility is not stated, and quote the source.",
  },
  {
    icon: ShieldCheck,
    title: "Nothing done for you silently",
    text: "The site never applies, books or submits on your behalf. You decide every step.",
  },
];

function Featured() {
  const { t } = useT();
  const { status, snapshot, retry } = useOpportunityStore();
  if (status === "loading") return <Spinner label={t("Loading featured opportunities")} />;
  if (status === "error")
    return (
      <p className="text-sm">
        {t("Featured opportunities could not load.")}{" "}
        <button type="button" onClick={retry} className="font-medium text-action underline">
          {t("Try again")}
        </button>
      </p>
    );
  return (
    <>
      <DemoNotice notice={snapshot.records.notice} className="mb-6" />
      <ul className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
        {featuredCards(snapshot.records.items, todayIso()).map((record, index) => (
          <li key={record.id} className="reveal">
            <OpportunityFeatureCard record={record} index={index} />
          </li>
        ))}
      </ul>
    </>
  );
}

function SectionIntro({ id, eyebrow, title, children, inverse = false }) {
  return (
    <div className="max-w-3xl">
      <p className={`eyebrow ${inverse ? "glass text-ink-inverse-accent" : "bg-sunken text-ink-accent"}`}>
        {eyebrow}
      </p>
      <h2 id={id} className="mt-4 text-3xl md:text-4xl">
        {title}
      </h2>
      {children && (
        <p className={`mt-4 max-w-prose text-lg ${inverse ? "text-ink-inverse-muted" : "text-ink-muted"}`}>
          {children}
        </p>
      )}
    </div>
  );
}

export default function HomePage() {
  const { t } = useT();
  useDocumentTitle(null);
  const navigate = useNavigate();
  return (
    <>
      <section className="on-inverse surface-hero home-hero" aria-labelledby="home-title">
        <div className="mx-auto grid max-w-content gap-12 px-4 pt-14 pb-20 md:px-6 md:pt-20 md:pb-28 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            <p className="eyebrow glass rise text-ink-inverse-accent">
              {t("For Somali students and developers")}
            </p>
            <h1
              id="home-title"
              className="rise mt-5 max-w-3xl text-4xl leading-[1.08] md:text-6xl"
              style={{ "--rise-delay": "80ms" }}
            >
              <>
                {t("Discover Opportunities.")} <br />
                <span className="text-ink-inverse-accent">{t("Unlock Potential.")}</span>
              </>
            </h1>
            <p
              className="rise mt-6 max-w-prose text-lg text-ink-inverse-muted"
              style={{ "--rise-delay": "160ms" }}
            >
              {t(
                "Scholarships, free courses, technology programs and programming resources in one place, each checked against its official source, with a clear answer on whether applicants from Somalia can apply.",
              )}
            </p>
            <div className="hero-search-panel rise mt-8" style={{ "--rise-delay": "240ms" }}>
              <SearchForm
                inverse
                label={t("What do you want to study or learn?")}
                onSearch={(q) => navigate(q ? `/opportunities?q=${encodeURIComponent(q)}` : "/opportunities")}
              />
              <p className="mt-3 flex items-center gap-2 text-sm text-ink-inverse-muted">
                <Sparkles aria-hidden="true" className="size-4 text-ink-inverse-accent" />
                <span>
                  {t("Or")} <Link to="/assistant">{t("ask the assistant")}</Link> {t("in your own words.")}
                </span>
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2" aria-label={t("Explore categories")}>
              <span className="mr-1 text-xs font-medium text-ink-inverse-muted">{t("Explore")}</span>
              {CATEGORIES.map((category) => (
                <Link key={category.id} className="hero-topic" to={`/opportunities?category=${category.id}`}>
                  {t(category.plural)} <ArrowUpRight aria-hidden="true" className="size-3" />
                </Link>
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="rise-fade hidden lg:block" style={{ "--rise-delay": "200ms" }}>
            <HeroShowcase />
          </div>
        </div>
      </section>

      <section aria-labelledby="categories-title" className="mx-auto max-w-content px-4 py-20 md:px-6">
        <SectionIntro id="categories-title" eyebrow={t("Explore")} title={t("Browse by category")} />
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category.id];
            return (
              <li key={category.id} className="reveal">
                <Link
                  to={`/opportunities?category=${category.id}`}
                  className="card-3d group relative flex h-full flex-col gap-3 overflow-hidden rounded-xl border border-line/60 bg-surface p-6 text-ink no-underline shadow-card hover:border-action hover:text-ink"
                >
                  <span aria-hidden="true" className="brand-stripe absolute inset-x-0 top-0" />
                  <span aria-hidden="true" className="tile-3d size-12">
                    <Icon className="size-6" />
                  </span>
                  <span className="mt-2 font-serif text-xl font-semibold text-ink-strong group-hover:underline">
                    {t(category.plural)}
                  </span>
                  <span className="text-sm text-ink-muted">{t(category.description)}</span>
                  <ArrowUpRight aria-hidden="true" className="card-arrow mt-auto size-5 text-ink-accent" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="featured-title" className="surface-band border-y border-line/60">
        <div className="mx-auto max-w-content px-4 py-20 md:px-6">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <SectionIntro
              id="featured-title"
              eyebrow={t("Hand-picked")}
              title={t("Featured opportunities")}
            />
            <Link
              to="/opportunities"
              className={buttonClasses({ variant: "secondary", className: "shrink-0" })}
            >
              {t("See all opportunities")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <Featured />
        </div>
      </section>

      <section aria-labelledby="agents-title" className="on-inverse surface-hero">
        <div className="mx-auto max-w-content px-4 py-20 md:px-6 md:py-24">
          <SectionIntro
            id="agents-title"
            eyebrow={t("Agentic")}
            title={t("An assistant built on the open agentic web")}
            inverse
          >
            {t(
              "This website publishes its own agents and actions in an open format, so the assistant on this page, and other compatible websites, can work with the same verified records.",
            )}
          </SectionIntro>
          <div className="pipeline mt-14">
            <div aria-hidden="true" className="pipeline-track">
              <span className="pipeline-beam" />
            </div>
            <ol className="relative grid gap-6 lg:grid-cols-4">
              {AGENT_STEPS.map(({ icon: Icon, title, text }, index) => (
                <li
                  key={title}
                  className="reveal relative flex gap-5 lg:flex-col lg:items-center lg:gap-6"
                  style={{ "--step": index }}
                >
                  <span aria-hidden="true" className="pipeline-node">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="pipeline-card glass card-3d w-full">
                    <div className="flex items-center justify-between gap-3">
                      <span aria-hidden="true" className="tile-3d size-11">
                        <Icon className="size-5" />
                      </span>
                      <span className="font-mono text-xs tracking-wide text-ink-inverse-muted uppercase">
                        {t("Step {n} of {total}", { n: index + 1, total: AGENT_STEPS.length })}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg">{t(title)}</h3>
                    <p className="mt-2 text-sm text-ink-inverse-muted">{t(text)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-10 text-sm text-ink-inverse-muted">
            {t(
              "The assistant answers common questions in demo mode with no key. For questions in your own words, connect an AI provider you choose. Browsing, searching and saving need no provider and no account.",
            )}{" "}
            <Link to="/how-it-works">{t("See what works today")}</Link>.
          </p>
        </div>
      </section>

      <section aria-labelledby="trust-title" className="mx-auto max-w-content px-4 py-20 md:px-6">
        <SectionIntro
          id="trust-title"
          eyebrow={t("Trust")}
          title={t("Why you can trust what you read here")}
        />
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_POINTS.map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="reveal tile-host flex flex-col gap-3 rounded-xl border border-line/60 bg-surface p-6 shadow-card"
            >
              <span aria-hidden="true" className="tile-3d size-12">
                <Icon className="size-6" />
              </span>
              <h3 className="mt-2 text-lg">{t(title)}</h3>
              <p className="text-sm text-ink-muted">{t(text)}</p>
            </li>
          ))}
        </ul>

        <div className="on-inverse surface-hero reveal relative mt-16 overflow-hidden rounded-2xl px-6 py-14 text-center shadow-float md:px-12">
          <div
            aria-hidden="true"
            className="scene-3d pointer-events-none absolute inset-0 grid place-items-center"
          >
            <span className="orbit size-[28rem]" />
            <span className="orbit size-[40rem]" style={{ animationDelay: "-3s" }} />
          </div>
          <p className="relative font-serif text-2xl font-semibold text-ink-inverse md:text-3xl">
            {t("Your next step is one search away.")}
          </p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/opportunities" className={buttonClasses({ variant: "accent", size: "lg" })}>
              {t("Browse opportunities")}
            </Link>
            <Link to="/how-it-works" className="inline-flex min-h-12 items-center px-3 text-lg">
              {t("How verification works")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
