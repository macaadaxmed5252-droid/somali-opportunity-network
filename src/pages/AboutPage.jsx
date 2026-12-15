import { Link } from "react-router";
import { Compass, Globe2, HeartHandshake, Scale, Users } from "lucide-react";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { SOURCE_URL } from "../config/site.js";

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="About"
        lead="Why Somali Opportunity Network exists, who it is for, and how it is built."
      />
      <PageBody className="flex max-w-3xl flex-col gap-6">
        <section
          aria-labelledby="why-title"
          className="reveal tile-host flex flex-col gap-3 rounded-2xl border border-line/60 bg-surface p-6 shadow-card md:p-8"
        >
          <span aria-hidden="true" className="tile-3d size-12">
            <Compass className="size-6" />
          </span>
          <h2 id="why-title" className="mt-2 text-2xl">
            Why it exists
          </h2>
          <p>
            Education opportunities are spread across many websites, and it is often unclear whether
            applicants from Somalia can apply. Lists copied from other lists go out of date, and the important
            detail, who is eligible, is often missing.
          </p>
          <p>
            Somali Opportunity Network brings scholarships, free courses, technology programs and programming
            resources together, checks each one against its official source, and says plainly what is
            confirmed and what is not.
          </p>
        </section>

        <section
          aria-labelledby="who-title"
          className="reveal tile-host flex flex-col gap-3 rounded-2xl border border-line/60 bg-surface p-6 shadow-card md:p-8"
        >
          <span aria-hidden="true" className="tile-3d size-12">
            <Users className="size-6" />
          </span>
          <h2 id="who-title" className="mt-2 text-2xl">
            Who it is for
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>Secondary school leavers and university students looking for scholarships.</li>
            <li>Self-taught learners and developers looking for free, good-quality courses and resources.</li>
            <li>Teachers, parents and mentors who help others find their next step.</li>
          </ul>
        </section>

        <section
          aria-labelledby="principles-title"
          className="reveal tile-host flex flex-col gap-3 rounded-2xl border border-line/60 bg-surface p-6 shadow-card md:p-8"
        >
          <span aria-hidden="true" className="tile-3d size-12">
            <Scale className="size-6" />
          </span>
          <h2 id="principles-title" className="mt-2 text-2xl">
            Principles
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>Official sources only, with the date of every check.</li>
            <li>Uncertainty is shown, never hidden: “not stated” means the source does not say.</li>
            <li>No account and no tracking. Saved opportunities stay in your browser.</li>
            <li>The site never applies, books or submits anything on your behalf.</li>
          </ul>
        </section>

        <section
          aria-labelledby="challenge-title"
          className="reveal tile-host flex flex-col gap-3 rounded-2xl border border-line/60 bg-surface p-6 shadow-card md:p-8"
        >
          <span aria-hidden="true" className="tile-3d size-12">
            <Globe2 className="size-6" />
          </span>
          <h2 id="challenge-title" className="mt-2 text-2xl">
            The open agentic web
          </h2>
          <p>
            The project is an entry in the Open Agentic Web Challenge. It publishes its own agent network in
            an open format, so browsers and other websites can work with the same verified records.{" "}
            <Link to="/how-it-works">See how it works</Link>.
          </p>
        </section>

        <section
          aria-labelledby="independent-title"
          className="reveal tile-host flex flex-col gap-3 rounded-2xl border border-line/60 bg-surface p-6 shadow-card md:p-8"
        >
          <span aria-hidden="true" className="tile-3d size-12">
            <HeartHandshake className="size-6" />
          </span>
          <h2 id="independent-title" className="mt-2 text-2xl">
            Independent and open source
          </h2>
          <p>
            Somali Opportunity Network is not affiliated with the providers it lists. Decisions about
            applications are made only by each provider.
          </p>
          <p>
            The code is open source under the Apache License 2.0.{" "}
            <a href={SOURCE_URL} rel="noopener noreferrer">
              Read the source code
            </a>{" "}
            or report a problem there.
          </p>
        </section>
      </PageBody>
    </>
  );
}
