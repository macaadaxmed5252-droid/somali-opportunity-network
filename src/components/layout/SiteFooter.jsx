import { Link } from "react-router";
import {
  ArrowUp,
  ArrowUpRight,
  BadgeCheck,
  Bookmark,
  CalendarCheck,
  Code2,
  Trophy,
  House,
  Info,
  Laptop,
  Link2,
  BookOpen,
  MessagesSquare,
  Scale,
  Search,
  UserRound,
  UserX,
  Workflow,
} from "lucide-react";
import { CATEGORIES } from "../../config/opportunities.js";
import { MAIN_NAV, SITE_NAME, SITE_TAGLINE, SOURCE_URL } from "../../config/site.js";
import { Logo } from "../brand/Logo.jsx";
import { useT } from "../../lib/i18n.js";

// Icons for the footer links. Category icons match components/opportunity/categoryIcons.js
// (layout components may not import that layer).
const CATEGORY_LINK_ICONS = {
  scholarship: Trophy,
  course: BookOpen,
  tech_program: Laptop,
  resource: Code2,
};
const NAV_ICONS = {
  "/opportunities": Search,
  "/assistant": MessagesSquare,
  "/saved": Bookmark,
  "/profile": UserRound,
  "/how-it-works": Workflow,
  "/about": Info,
};

// What the site promises, in short. Each line restates a principle from the About page.
const PILLARS = [
  { icon: Link2, title: "Official sources", text: "Every record links to the provider's own page." },
  { icon: CalendarCheck, title: "Dated checks", text: "Each record shows when it was last checked." },
  {
    icon: UserX,
    title: "Account optional",
    text: "Use it without signing in; your data stays in your browser.",
  },
  { icon: Scale, title: "Open source", text: "Apache License 2.0, open for anyone to read." },
];

function Column({ title, children }) {
  return (
    <div>
      <h2 className="font-sans text-xs font-semibold tracking-wide text-ink-inverse-accent uppercase">
        {title}
      </h2>
      <ul className="mt-4 flex flex-col gap-1.5 text-sm">{children}</ul>
    </div>
  );
}

function FooterLink({ to, icon: Icon, children }) {
  return (
    <li>
      <Link to={to} className="footer-link">
        <Icon aria-hidden="true" className="size-4" />
        <span>{children}</span>
        <ArrowUpRight aria-hidden="true" className="footer-link-arrow size-3.5" />
      </Link>
    </li>
  );
}

function scrollToTop() {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
}

export function SiteFooter() {
  const { t } = useT();
  return (
    <footer className="on-inverse surface-hero stage-dark mt-20">
      <div aria-hidden="true" className="brand-stripe" />

      <div className="mx-auto max-w-content px-4 md:px-6">
        <ul className="grid gap-3 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="footer-pillar">
              <span aria-hidden="true" className="footer-icon">
                <Icon className="size-4.5" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink-inverse">{t(title)}</span>
                <span className="mt-0.5 block text-sm text-ink-inverse-muted">{t(text)}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="grid gap-12 border-t border-hairline py-12 lg:grid-cols-[1.6fr_1fr_1fr]">
          <div className="flex max-w-prose flex-col gap-5">
            <Logo inverse />
            <p className="font-serif text-xl text-ink-inverse">{t(SITE_TAGLINE)}</p>
            <p className="flex gap-2.5 text-sm text-ink-inverse-muted">
              <BadgeCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-inverse-accent" />
              <span>
                {t(
                  "Information is checked against official sources and dated. Always confirm details on the provider's website before you apply. Not affiliated with the providers listed.",
                )}
              </span>
            </p>
          </div>
          <nav aria-label={t("Footer")} className="grid grid-cols-2 gap-8 sm:contents">
            <Column title={t("Explore")}>
              {CATEGORIES.map((category) => (
                <FooterLink
                  key={category.id}
                  to={`/opportunities?category=${category.id}`}
                  icon={CATEGORY_LINK_ICONS[category.id] ?? Search}
                >
                  {t(category.plural)}
                </FooterLink>
              ))}
            </Column>
            <Column title={t("Site")}>
              <FooterLink to="/" icon={House}>
                {t("Home")}
              </FooterLink>
              {MAIN_NAV.map((item) => (
                <FooterLink key={item.to} to={item.to} icon={NAV_ICONS[item.to] ?? Info}>
                  {t(item.label)}
                </FooterLink>
              ))}
            </Column>
          </nav>
        </div>
      </div>

      <div className="border-t border-hairline">
        <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-4 px-4 py-5 md:px-6">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-inverse-muted">
            <span>{SITE_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>{t("Open source under the Apache License 2.0")}</span>
            <span aria-hidden="true">·</span>
            <a href={SOURCE_URL} rel="noopener noreferrer" className="inline-flex items-center gap-1">
              <Code2 aria-hidden="true" className="size-3.5" />
              {t("Source code")}
            </a>
            <span aria-hidden="true">·</span>
            <Link to="/privacy">{t("Privacy")}</Link>
            <span aria-hidden="true">·</span>
            <Link to="/terms">{t("Terms")}</Link>
          </p>
          <button type="button" onClick={scrollToTop} className="footer-top">
            <ArrowUp aria-hidden="true" className="size-4" />
            {t("Back to top")}
          </button>
        </div>
      </div>
    </footer>
  );
}
