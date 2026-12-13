import { Link } from "react-router";
import { MAIN_NAV, SOURCE_URL } from "../../config/site.js";
import { Logo } from "../brand/Logo.jsx";

export function SiteFooter() {
  return (
    <footer className="on-inverse mt-16">
      <div className="mx-auto grid max-w-content gap-8 px-4 py-10 md:grid-cols-[1fr_auto] md:px-6">
        <div className="flex max-w-prose flex-col gap-3">
          <Logo inverse />
          <p className="text-sm text-ink-inverse-muted">
            Information is checked against official sources and dated. Always confirm details on the
            provider's website before you apply.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
            <li>
              <Link to="/">Home</Link>
            </li>
            {MAIN_NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-inverse-raised">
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
