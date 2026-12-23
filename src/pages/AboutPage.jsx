import { Link } from "react-router";
import {
  BadgeCheck,
  Code2,
  Compass,
  Globe2,
  HeartHandshake,
  Layers,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import { HeaderArt } from "../components/illustrations/HeaderArt.jsx";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { CATEGORY_ICONS } from "../components/opportunity";
import { CATEGORIES, ELIGIBILITY_GRADES } from "../config/opportunities.js";
import { SOURCE_URL } from "../config/site.js";
import { useT } from "../lib/i18n.js";

// Key points under the page title, each told in full in the story below.
const ABOUT_FACTS = [
  { icon: HeartHandshake, text: "Independent" },
  { icon: Code2, text: "Open source, Apache 2.0" },
  { icon: ShieldCheck, text: "Account optional, no tracking" },
];

// The About story, top to bottom: the problem, the people, the scope, the method, the rules,
// the technology and the independence behind it. Each step is one card on a connected
// vertical flowchart (styles/showcase.css .story-*). Facts come from the project's own
// documentation and config only (docs/PROJECT_OVERVIEW.md, config/opportunities.js).
const STORY = [
  {
    id: "why",
    kicker: "The problem",
    title: "Why it exists",
    icon: Compass,
    body: (t) => (
      <>
        <p>
          {t(
            "Education opportunities are spread across many websites, and it is often unclear whether applicants from Somalia can apply. Lists copied from other lists go out of date, and the important detail, who is eligible, is often missing.",
          )}
        </p>
        <p>
          {t(
            "Somali Opportunity Network brings scholarships, free courses, technology programs and programming resources together, checks each one against its official source, and says plainly what is confirmed and what is not.",
          )}
        </p>
      </>
    ),
  },
  {
    id: "who",
    kicker: "The people",
    title: "Who it is for",
    icon: Users,
    body: (t) => (
      <ul className="flex list-disc flex-col gap-2 pl-5">
        <li>{t("Secondary school leavers and university students looking for scholarships.")}</li>
        <li>
          {t("Self-taught learners and developers looking for free, good-quality courses and resources.")}
        </li>
        <li>{t("Teachers, parents and mentors who help others find their next step.")}</li>
      </ul>
    ),
  },
  {
    id: "covers",
    kicker: "The scope",
    title: "What it covers",
    icon: Layers,
    body: (t) => (
      <>
        <p>{t("The site focuses on education, in four categories:")}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category.id];
            return (
              <li key={category.id} className="flex gap-3 rounded-xl bg-sunken/70 p-3">
                <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-ink-accent" />
                <span>
                  <Link
                    to={`/opportunities?category=${category.id}`}
                    className="font-semibold text-ink-strong"
                  >
                    {t(category.plural)}
                  </Link>
                  <span className="mt-0.5 block text-sm text-ink-muted">{t(category.description)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </>
    ),
  },
  {
    id: "checked",
    kicker: "The method",
    title: "How each record is checked",
    icon: BadgeCheck,
    body: (t) => (
      <>
        <p>
          {t(
            "Official sources only, with the date of every check. Each record links to the provider’s own page and its sources, and facts the source does not give are shown as unknown. Every record also says how far the source supports applicants from Somalia:",
          )}
        </p>
        <dl className="grid gap-2 text-sm">
          {Object.entries(ELIGIBILITY_GRADES).map(([grade, { label, description }]) => (
            <div
              key={grade}
              className="grid gap-x-3 rounded-xl border border-line/60 p-3 sm:grid-cols-[11rem_1fr]"
            >
              <dt className="font-semibold text-ink-strong">{t(label)}</dt>
              <dd className="text-ink-muted">{t(description)}</dd>
            </div>
          ))}
        </dl>
      </>
    ),
  },
  {
    id: "principles",
    kicker: "The rules",
    title: "Principles",
    icon: Scale,
    body: (t) => (
      <ul className="flex list-disc flex-col gap-2 pl-5">
        <li>{t("Uncertainty is shown, never hidden: “not stated” means the source does not say.")}</li>
        <li>
          {t(
            "No tracking, and no account needed: saved opportunities stay in your browser. Signing in with Google is optional (see the",
          )}{" "}
          <Link to="/privacy">{t("privacy policy")}</Link>).
        </li>
        <li>{t("The site never applies, books or submits anything on your behalf.")}</li>
      </ul>
    ),
  },
  {
    id: "challenge",
    kicker: "The technology",
    title: "The open agentic web",
    icon: Globe2,
    body: (t) => (
      <p>
        {t(
          "The project is an entry in the Open Agentic Web Challenge. It publishes its own agent network in an open format, so browsers and other websites can work with the same verified records.",
        )}{" "}
        <Link to="/how-it-works">{t("See how it works")}</Link>.
      </p>
    ),
  },
  {
    id: "independent",
    kicker: "The independence",
    title: "Independent and open source",
    icon: HeartHandshake,
    body: (t) => (
      <>
        <p>
          {t(
            "Somali Opportunity Network is not affiliated with the providers it lists. Decisions about applications are made only by each provider.",
          )}
        </p>
        <p>
          {t("The code is open source under the Apache License 2.0.")}{" "}
          <a href={SOURCE_URL} rel="noopener noreferrer">
            {t("Read the source code")}
          </a>{" "}
          {t("or report a problem there.")}
        </p>
      </>
    ),
  },
];

function StoryStep({ step, index }) {
  const { t } = useT();
  const { id, kicker, title, icon: Icon, body } = step;
  const number = String(index + 1).padStart(2, "0");
  return (
    <li className="story-step" data-side={index % 2 === 0 ? "left" : "right"}>
      <span aria-hidden="true" className="story-node">
        {number}
      </span>
      <section aria-labelledby={`${id}-title`} className="story-card card-3d reveal">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="tile-3d size-12 shrink-0">
            <Icon className="size-6" />
          </span>
          <div>
            <p className="story-kicker">
              <span className="sr-only">{t("Step")} </span>
              {number} · {t(kicker)}
            </p>
            <h2 id={`${id}-title`} className="mt-1 text-2xl">
              {t(title)}
            </h2>
          </div>
        </div>
        {body(t)}
      </section>
    </li>
  );
}

export default function AboutPage() {
  const { t } = useT();
  return (
    <>
      <PageHeader
        eyebrow={t("About the project")}
        title={t("About")}
        lead={t(
          "Somali Opportunity Network is an independent, open-source guide to scholarships, free courses, technology programs and programming resources. It is built for students and developers in Somalia, so every record says plainly whether applicants from Somalia can apply, and links to its official source.",
        )}
        facts={ABOUT_FACTS.map((fact) => ({ ...fact, text: t(fact.text) }))}
        art={<HeaderArt name="journey" />}
      />
      <PageBody>
        <div className="story-flow">
          <span aria-hidden="true" className="story-rail" />
          <ol className="flex flex-col gap-8 md:gap-0">
            {STORY.map((step, index) => (
              <StoryStep key={step.id} step={step} index={index} />
            ))}
          </ol>
        </div>
      </PageBody>
    </>
  );
}
