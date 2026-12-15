import { Link } from "react-router";
import { CATEGORIES } from "../../config/opportunities.js";
import { MAIN_NAV, SITE_TAGLINE, SOURCE_URL } from "../../config/site.js";
import { Logo } from "../brand/Logo.jsx";

function Column({ title, children }) {
  return (
    <div>
      <h2 className="font-sans text-xs font-semibold tracking-wide text-ink-inverse-accent uppercase">
        {title}
      </h2>
      <ul className="mt-4 flex flex-col gap-2.5 text-sm">{children}</ul>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="on-inverse surface-hero mt-20">
      <div aria-hidden="true" className="brand-stripe" />
      <div className="mx-auto grid max-w-content gap-12 px-4 py-14 md:px-6 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="flex max-w-prose flex-col gap-4">
          <Logo inverse />
          <p className="font-serif text-xl text-ink-inverse">{SITE_TAGLINE}</p>
          <p className="text-sm text-ink-inverse-muted">
            Information is checked against official sources and dated. Always confirm details on the
            provider's website before you apply. Not affiliated with the providers listed.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:contents">
          <Column title="Explore">
            {CATEGORIES.map((category) => (
              <li key={category.id}>
                <Link to={`/opportunities?category=${category.id}`}>{category.plural}</Link>
              </li>
            ))}
          </Column>
          <Column title="Site">
            <li>
              <Link to="/">Home</Link>
            </li>
            {MAIN_NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to}>{item.label}</Link>
              </li>
            ))}
          </Column>
        </nav>
      </div>
      <div className="border-t border-sage-hairline">
        <p className="mx-auto max-w-content px-4 py-4 text-xs text-ink-inverse-muted md:px-6">
          Open source under the Apache License 2.0 ·{" "}
          <a href={SOURCE_URL} rel="noopener noreferrer">
            Source code
          </a>
        </p>
      </div>
    </footer>
  );
}
