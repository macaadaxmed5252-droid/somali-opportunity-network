import { Link } from "react-router";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { SOURCE_URL } from "../config/site.js";
import { useT } from "../lib/i18n.js";

// The privacy policy. Every statement matches how the site works (docs/ACCOUNTS.md,
// docs/STATE_MANAGEMENT.md, docs/LLM_CONFIGURATION.md); change them together.
const SECTIONS = [
  {
    id: "summary",
    title: "In short",
    body: (t) => (
      <ul>
        <li>{t("You can use the whole site without an account. Then everything stays in your browser.")}</li>
        <li>
          {t(
            "Signing in with Google is optional. It keeps your profile, saved list and recently viewed in your account.",
          )}
        </li>
        <li>
          {t(
            "We never ask for your email or a password, we do not track you, and we do not sell or share your data.",
          )}
        </li>
      </ul>
    ),
  },
  {
    id: "browser",
    title: "Kept in your browser",
    body: (t) => (
      <>
        <p>
          {t(
            "Without an account, these stay in your browser's storage on your device and are not sent to us: your readiness profile (education, years of work, age, English test and score), your saved opportunities, the opportunities you viewed recently, and, if you use the assistant, the AI provider key you add.",
          )}
        </p>
        <p>
          {t("You can delete them at any time: “Delete my profile” on the")}{" "}
          <Link to="/profile">{t("Profile")}</Link>{" "}
          {t(
            "page, “Clear” on the lists, or your browser's own “clear site data”. On a shared device, choose “shared or public device” and your profile is forgotten when the tab closes.",
          )}
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "If you sign in with Google",
    body: (t) => (
      <>
        <p>{t("Google confirms who you are. From Google we keep only:")}</p>
        <ul>
          <li>{t("your Google account number (so the same account is found on any device),")}</li>
          <li>{t("your first name (to show “Signed in as …”), and")}</li>
          <li>
            {t(
              "your Google profile photo, as a small copy, offered as your profile photo. You can replace, adjust or remove it on the Profile page.",
            )}
          </li>
        </ul>
        <p>
          {t(
            "In your account we keep your readiness profile, your saved list, the documents you ticked as ready in your plan, and your recently viewed list, so they follow you to other devices. We also keep a sign-in record that lasts 30 days, stored only as a scrambled code (a hash) that cannot be used to sign in.",
          )}
        </p>
        <p>
          {t(
            "Signing out removes this data from that browser; your account keeps it. “Delete account” on the Profile page deletes your account and everything in it, on every device, at once.",
          )}
        </p>
      </>
    ),
  },
  {
    id: "assistant",
    title: "The assistant",
    body: (t) => (
      <p>
        {t(
          "The assistant uses the AI provider you choose, with your own key. Your questions and the site's answers are sent from your browser to that provider, under that provider's own privacy policy. We do not receive or store your conversations or your key. If you set no key, the assistant runs in demo mode: your question goes to a script on this site, which answers and keeps nothing. The assistant can see how your profile compares with requirements (met, not met, check yourself), never your answers themselves.",
        )}
      </p>
    ),
  },
  {
    id: "where",
    title: "Where it is stored and who sees it",
    body: (t) => (
      <>
        <p>
          {t(
            "The site and the account database run on Cloudflare. Like any web host, Cloudflare handles the requests your browser makes, including your IP address. To stop abuse we count requests per IP address, and we store only a scrambled form of it, never the address itself.",
          )}
        </p>
        <p>
          {t(
            "We do not use analytics, advertising or tracking cookies. The only cookies are the sign-in cookie (if you sign in) and a short-lived one used during signing in.",
          )}
        </p>
      </>
    ),
  },
  {
    id: "contact",
    title: "Questions",
    body: (t) => (
      <p>
        {t("Open an issue on the project's")}{" "}
        <a href={`${SOURCE_URL}/issues`} rel="noopener noreferrer">
          {t("GitHub page")}
        </a>
        . {t("If this policy changes, the date below changes too.")}
      </p>
    ),
  },
];

export default function PrivacyPage() {
  const { t, locale, formatDate } = useT();
  return (
    <>
      <PageHeader
        eyebrow={t("Privacy")}
        title={t("Privacy policy")}
        lead={t("What the site keeps, where, and how to delete it.")}
      />
      <PageBody>
        <article className="flex max-w-prose flex-col gap-8">
          {SECTIONS.map((section) => (
            <section key={section.id} aria-labelledby={`privacy-${section.id}`}>
              <h2 id={`privacy-${section.id}`} className="text-2xl">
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
