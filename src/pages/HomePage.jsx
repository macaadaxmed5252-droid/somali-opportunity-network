import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarCheck,
  Code2,
  GraduationCap,
  Laptop,
  Link2,
  MessagesSquare,
  ShieldCheck,
  UserCheck,
  Workflow,
} from "lucide-react";
import { buttonClasses, Card, Spinner } from "../components/ui";
import { DemoNotice, OpportunityCard, SearchForm } from "../components/opportunity";
import { CATEGORIES } from "../config/opportunities.js";
import { SITE_TAGLINE } from "../config/site.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";

const CATEGORY_ICONS = {
  scholarship: GraduationCap,
  course: BookOpen,
  tech_program: Laptop,
  resource: Code2,
};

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
  const { status, snapshot, retry } = useOpportunityStore();
  if (status === "loading") return <Spinner label="Loading featured opportunities" />;
  if (status === "error")
    return (
      <p className="text-sm">
        Featured opportunities could not load.{" "}
        <button type="button" onClick={retry} className="font-medium text-action underline">
          Try again
        </button>
      </p>
    );
  return (
    <>
      <DemoNotice notice={snapshot.records.notice} className="mb-6" />
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {snapshot.records.items.slice(0, 3).map((record) => (
          <li key={record.id}>
            <OpportunityCard record={record} />
          </li>
        ))}
      </ul>
    </>
  );
}

export default function HomePage() {
  useDocumentTitle(null);
  const navigate = useNavigate();
  return (
    <>
      <section className="on-inverse" aria-labelledby="home-title">
        <div className="mx-auto grid max-w-content gap-10 px-4 py-14 md:px-6 md:py-20 lg:grid-cols-[3fr_2fr] lg:items-end">
          <div>
            <p className="text-sm font-medium tracking-wide text-ink-inverse-accent uppercase">
              For Somali students and developers
            </p>
            <h1 id="home-title" className="mt-3 max-w-3xl text-4xl md:text-5xl">
              {SITE_TAGLINE}
            </h1>
            <p className="mt-5 max-w-prose text-lg text-ink-inverse-muted">
              Scholarships, free courses, technology programs and programming resources in one place, each
              checked against its official source, with a clear answer on whether applicants from Somalia can
              apply.
            </p>
          </div>
          <div className="rounded-md border border-inverse-raised bg-inverse-raised p-5">
            <SearchForm
              inverse
              label="What do you want to study or learn?"
              onSearch={(q) => navigate(q ? `/opportunities?q=${encodeURIComponent(q)}` : "/opportunities")}
            />
            <p className="mt-3 text-sm text-ink-inverse-muted">
              Or <Link to="/assistant">ask the assistant</Link> in your own words.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="categories-title" className="mx-auto max-w-content px-4 py-14 md:px-6">
        <h2 id="categories-title" className="text-2xl md:text-3xl">
          Browse by category
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category.id];
            return (
              <li key={category.id}>
                <Link
                  to={`/opportunities?category=${category.id}`}
                  className="group flex h-full flex-col gap-2 rounded-md border border-line bg-surface p-5 text-ink no-underline hover:border-action hover:text-ink"
                >
                  <Icon aria-hidden="true" className="size-6 text-ink-accent" />
                  <span className="font-serif text-xl font-semibold text-ink-strong group-hover:underline">
                    {category.plural}
                  </span>
                  <span className="text-sm text-ink-muted">{category.description}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="featured-title" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-content px-4 py-14 md:px-6">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 id="featured-title" className="text-2xl md:text-3xl">
              Featured opportunities
            </h2>
            <Link to="/opportunities" className="inline-flex min-h-11 items-center gap-1.5 font-medium">
              See all opportunities
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <Featured />
        </div>
      </section>

      <section aria-labelledby="agents-title" className="mx-auto max-w-content px-4 py-14 md:px-6">
        <h2 id="agents-title" className="text-2xl md:text-3xl">
          An assistant built on the open agentic web
        </h2>
        <p className="mt-3 max-w-prose text-ink-muted">
          This website publishes its own agents and actions in an open format, so the assistant on this page,
          and other compatible websites, can work with the same verified records.
        </p>
        <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {AGENT_STEPS.map(({ icon: Icon, title, text }, index) => (
            <li key={title}>
              <Card className="h-full">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm text-ink-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Icon aria-hidden="true" className="size-5 text-ink-accent" />
                </div>
                <h3 className="mt-3 text-lg">{title}</h3>
                <p className="mt-2 text-sm">{text}</p>
              </Card>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-ink-muted">
          To ask the assistant, connect an AI provider you choose. Browsing, searching and saving need no
          provider and no account. <Link to="/how-it-works">See what works today</Link>.
        </p>
      </section>

      <section aria-labelledby="trust-title" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-content px-4 py-14 md:px-6">
          <h2 id="trust-title" className="text-2xl md:text-3xl">
            Why you can trust what you read here
          </h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex flex-col gap-2">
                <Icon aria-hidden="true" className="size-6 text-ink-accent" />
                <h3 className="text-lg">{title}</h3>
                <p className="text-sm">{text}</p>
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link to="/opportunities" className={buttonClasses({ variant: "accent", size: "lg" })}>
              Browse opportunities
            </Link>
            <Link to="/how-it-works" className="inline-flex min-h-12 items-center px-2 text-lg">
              How verification works
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
