import { Link } from "react-router";
import { BadgeCheck, MessagesSquare, Search } from "lucide-react";
import { buttonClasses, Card } from "../components/ui";
import { SITE_TAGLINE } from "../config/site.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

const steps = [
  {
    icon: Search,
    title: "Search verified opportunities",
    text: "Scholarships, free courses, technology programs and programming resources, each linked to its official source.",
  },
  {
    icon: BadgeCheck,
    title: "See what is confirmed",
    text: "Every record shows whether Somali applicants are named, whether all countries are open, or whether it is not stated.",
  },
  {
    icon: MessagesSquare,
    title: "Ask in your own words",
    text: "An assistant that runs in your browser searches and compares the same verified records for you.",
  },
];

export default function HomePage() {
  useDocumentTitle(null);
  return (
    <>
      <section className="on-inverse" aria-labelledby="home-title">
        <div className="mx-auto max-w-content px-4 py-16 md:px-6 md:py-24">
          <p className="text-sm font-medium tracking-wide text-ink-inverse-accent uppercase">
            For Somali students and developers
          </p>
          <h1 id="home-title" className="mt-3 max-w-3xl text-4xl md:text-5xl">
            {SITE_TAGLINE}
          </h1>
          <p className="mt-5 max-w-prose text-lg text-ink-inverse-muted">
            Find trustworthy education opportunities in one place, with the eligibility details and sources
            you need to decide.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/opportunities" className={buttonClasses({ variant: "accent", size: "lg" })}>
              <Search aria-hidden="true" className="size-5" />
              Browse opportunities
            </Link>
            <Link to="/how-it-works" className="inline-flex min-h-12 items-center px-2 text-lg">
              How it works
            </Link>
          </div>
        </div>
      </section>
      <section aria-labelledby="steps-title" className="mx-auto max-w-content px-4 py-14 md:px-6">
        <h2 id="steps-title" className="text-2xl">
          Built for trust
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Card className="h-full">
                <Icon aria-hidden="true" className="size-6 text-ink-accent" />
                <h3 className="mt-3 text-xl">{title}</h3>
                <p className="mt-2 text-sm">{text}</p>
              </Card>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-ink-muted">
          The opportunity list and the assistant are being built.{" "}
          <Link to="/how-it-works">See how it will work</Link>.
        </p>
      </section>
    </>
  );
}
