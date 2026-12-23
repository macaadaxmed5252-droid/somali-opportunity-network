import { Link } from "react-router";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { SOURCE_URL } from "../config/site.js";
import { useT } from "../lib/i18n.js";

// Terms of service: short and plain. They restate the site's own rules (About page).
const SECTIONS = [
  {
    id: "what",
    title: "What this site is",
    body: (t) => (
      <p>
        {t(
          "Somali Opportunity Network is a free, independent, open-source guide to education opportunities for people in Somalia. It is not affiliated with any provider it lists and does not take or decide applications.",
        )}
      </p>
    ),
  },
  {
    id: "information",
    title: "Information is a guide, not a decision",
    body: (t) => (
      <>
        <p>
          {t(
            "Each record links to the provider's official page and shows when it was last checked. Details such as deadlines and eligibility can change. Always confirm them on the provider's own page before you apply.",
          )}
        </p>
        <p>
          {t(
            "The readiness check and the assistant compare your answers with published requirements. They never decide whether you qualify: only the provider decides.",
          )}
        </p>
      </>
    ),
  },
  {
    id: "use",
    title: "Using the site",
    body: (t) => (
      <ul>
        <li>
          {t("Use it lawfully, and do not try to break, overload or misuse it or other people's accounts.")}
        </li>
        <li>{t("An account is optional. You can delete it at any time from the Profile page.")}</li>
        <li>
          {t(
            "If you use the assistant, you choose the AI provider, and its own terms and charges apply to you.",
          )}
        </li>
      </ul>
    ),
  },
  {
    id: "liability",
    title: "No guarantee",
    body: (t) => (
      <p>
        {t(
          "The site is provided as it is, free of charge, without any guarantee that it is complete, current or always available. We are not responsible for decisions made using it or for other websites it links to.",
        )}
      </p>
    ),
  },
  {
    id: "more",
    title: "More",
    body: (t) => (
      <p>
        {t("How your data is handled:")} <Link to="/privacy">{t("Privacy policy")}</Link>.{" "}
        {t("The code is open source under the Apache License 2.0 on")}{" "}
        <a href={SOURCE_URL} rel="noopener noreferrer">
          GitHub
        </a>
        {t(", where you can also ask questions.")}
      </p>
    ),
  },
];

export default function TermsPage() {
  const { t, locale, formatDate } = useT();
  return (
    <>
      <PageHeader
        eyebrow={t("Terms")}
        title={t("Terms of service")}
        lead={t("The rules for using this free site, in plain words.")}
      />
      <PageBody>
        <article className="flex max-w-prose flex-col gap-8">
          {SECTIONS.map((section) => (
            <section key={section.id} aria-labelledby={`terms-${section.id}`}>
              <h2 id={`terms-${section.id}`} className="text-2xl">
                {t(section.title)}
              </h2>
              <div className="mt-3 flex flex-col gap-3 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5">
                {section.body(t)}
              </div>
            </section>
          ))}
          <p className="text-sm">
            {t("Last updated")} <time dateTime="2026-12-20">{formatDate("2026-12-20")}</time>.
            {locale !== "en" && ` ${t("The English text is the official version.")}`}
          </p>
        </article>
      </PageBody>
    </>
  );
}
