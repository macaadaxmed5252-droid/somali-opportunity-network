import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarCheck,
  CircleCheck,
  Globe2,
  Link2,
  MessagesSquare,
  Quote,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Workflow,
} from "lucide-react";
import { buttonClasses, Spinner } from "../components/ui";
import { CATEGORY_ICONS, DemoNotice, OpportunityFeatureCard, SearchForm } from "../components/opportunity";
import { CATEGORIES } from "../config/opportunities.js";
import { SITE_TAGLINE } from "../config/site.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";
import { usePointerTilt } from "../hooks/usePointerTilt.js";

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
      <ul className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
        {snapshot.records.items.slice(0, 3).map((record, index) => (
          <li key={record.id} className="reveal">
            <OpportunityFeatureCard record={record} index={index} />
          </li>
        ))}
      </ul>
    </>
  );
}

// The hero's 3D picture: three record cards fanned out in depth on a lit floor, linked by one
// verification thread, turning towards the pointer. Decorative (aria-hidden): every fact it
// shows is also said in words on the page (eligibility grades, official sources, dated checks).
const SCENE = [
  {
    category: "scholarship",
    label: "Scholarship",
    grade: "Somalia named",
    icon: CircleCheck,
    check: "Eligibility quoted",
    checkIcon: Quote,
  },
  {
    category: "course",
    label: "Free course",
    grade: "Open to all countries",
    icon: Globe2,
    check: "Official source",
    checkIcon: Link2,
  },
  {
    category: "tech_program",
    label: "Tech program",
    grade: "Checked on the official page",
    icon: BadgeCheck,
    check: "Dated check",
    checkIcon: CalendarCheck,
  },
];

function HeroScene() {
  const ref = usePointerTilt();
  return (
    <div
      aria-hidden="true"
      className="scene-3d rise-fade relative hidden h-[30rem] lg:block"
      style={{ "--rise-delay": "200ms" }}
    >
      <div className="console-halo" />
      <div className="absolute inset-0 grid place-items-center">
        <span className="orbit size-[30rem]" />
        <span className="orbit size-[38rem]" style={{ animationDelay: "-3s" }} />
      </div>
      <div ref={ref} className="console-3d mx-auto h-full w-[23rem]">
        <div className="console-floor" />
        <div className="console-thread" />
        {SCENE.map(({ category, label, grade, icon: GradeIcon, check, checkIcon: CheckIcon }, i) => {
          const Icon = CATEGORY_ICONS[category];
          return (
            <div
              key={category}
              data-depth={i}
              className="console-card"
              style={{ "--sheen-delay": `${i * 2.3}s` }}
            >
              <div className="float-slow" style={{ "--float-delay": `${i * -2.3}s` }}>
                <div className="flex items-center gap-4">
                  <span className="tile-3d size-12 shrink-0">
                    <Icon className="size-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold tracking-wide text-ink-inverse-accent uppercase">
                        {label}
                      </p>
                      <span className="console-dot" />
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 font-serif text-lg font-semibold text-ink-inverse">
                      <GradeIcon className="size-4 shrink-0 text-ink-inverse-accent" />
                      {grade}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-end justify-between gap-4">
                  <div className="flex flex-1 flex-col gap-2">
                    <span className="console-line w-full" />
                    <span className="console-line w-3/5" />
                  </div>
                  <span className="console-chip shrink-0">
                    <CheckIcon className="size-3.5 text-ink-inverse-accent" />
                    {check}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        <div className="console-seal">
          <ShieldCheck className="size-9" strokeWidth={1.75} />
        </div>
        <div className="console-tag glass flex items-center gap-2 rounded-full px-4 py-2 text-sm text-ink-inverse shadow-float">
          <Link2 className="size-4 text-ink-inverse-accent" />
          Official sources only
        </div>
      </div>
    </div>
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
  useDocumentTitle(null);
  const navigate = useNavigate();
  return (
    <>
      <section className="on-inverse surface-hero" aria-labelledby="home-title" data-tilt-area>
        <div className="mx-auto grid max-w-content gap-12 px-4 pt-14 pb-20 md:px-6 md:pt-20 md:pb-28 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            <p className="eyebrow glass rise text-ink-inverse-accent">For Somali students and developers</p>
            <h1
              id="home-title"
              className="rise mt-5 max-w-3xl text-4xl leading-[1.08] md:text-6xl"
              style={{ "--rise-delay": "80ms" }}
            >
              {SITE_TAGLINE}
            </h1>
            <p
              className="rise mt-6 max-w-prose text-lg text-ink-inverse-muted"
              style={{ "--rise-delay": "160ms" }}
            >
              Scholarships, free courses, technology programs and programming resources in one place, each
              checked against its official source, with a clear answer on whether applicants from Somalia can
              apply.
            </p>
            <div
              className="glass rise mt-8 rounded-2xl p-5 shadow-float md:p-6"
              style={{ "--rise-delay": "240ms" }}
            >
              <SearchForm
                inverse
                label="What do you want to study or learn?"
                onSearch={(q) => navigate(q ? `/opportunities?q=${encodeURIComponent(q)}` : "/opportunities")}
              />
              <p className="mt-3 flex items-center gap-2 text-sm text-ink-inverse-muted">
                <Sparkles aria-hidden="true" className="size-4 text-ink-inverse-accent" />
                <span>
                  Or <Link to="/assistant">ask the assistant</Link> in your own words.
                </span>
              </p>
            </div>
          </div>
          <HeroScene />
        </div>
      </section>

      <section aria-labelledby="categories-title" className="mx-auto max-w-content px-4 py-20 md:px-6">
        <SectionIntro id="categories-title" eyebrow="Explore" title="Browse by category" />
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
                    {category.plural}
                  </span>
                  <span className="text-sm text-ink-muted">{category.description}</span>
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
            <SectionIntro id="featured-title" eyebrow="Hand-picked" title="Featured opportunities" />
            <Link
              to="/opportunities"
              className={buttonClasses({ variant: "secondary", className: "shrink-0" })}
            >
              See all opportunities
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
            eyebrow="Agentic"
            title="An assistant built on the open agentic web"
            inverse
          >
            This website publishes its own agents and actions in an open format, so the assistant on this
            page, and other compatible websites, can work with the same verified records.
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
                        Step {index + 1} of {AGENT_STEPS.length}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg">{title}</h3>
                    <p className="mt-2 text-sm text-ink-inverse-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-10 text-sm text-ink-inverse-muted">
            To ask the assistant, connect an AI provider you choose. Browsing, searching and saving need no
            provider and no account. <Link to="/how-it-works">See what works today</Link>.
          </p>
        </div>
      </section>

      <section aria-labelledby="trust-title" className="mx-auto max-w-content px-4 py-20 md:px-6">
        <SectionIntro id="trust-title" eyebrow="Trust" title="Why you can trust what you read here" />
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_POINTS.map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="reveal tile-host flex flex-col gap-3 rounded-xl border border-line/60 bg-surface p-6 shadow-card"
            >
              <span aria-hidden="true" className="tile-3d size-12">
                <Icon className="size-6" />
              </span>
              <h3 className="mt-2 text-lg">{title}</h3>
              <p className="text-sm text-ink-muted">{text}</p>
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
            Your next step is one search away.
          </p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/opportunities" className={buttonClasses({ variant: "accent", size: "lg" })}>
              Browse opportunities
            </Link>
            <Link to="/how-it-works" className="inline-flex min-h-12 items-center px-3 text-lg">
              How verification works
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
