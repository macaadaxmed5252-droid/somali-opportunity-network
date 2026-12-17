import { cx } from "../../lib/cx.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

// Top of every page: optional eyebrow, the page's single <h1>, and a lead paragraph, on the
// dark brand band (styles/effects.css .surface-hero). Children sit on the dark band too, so
// they use the inverse text tokens. It also sets the browser tab title, so every page has one
// by construction. `art` is an optional decorative illustration shown beside the text on
// medium screens and up (pages pass one from components/illustrations).
export function PageHeader({ title, documentTitle, eyebrow, lead, art, children }) {
  useDocumentTitle(documentTitle ?? title);
  return (
    <header className="on-inverse surface-hero" data-tilt-area={art ? "" : undefined}>
      <div
        className={cx(
          "mx-auto max-w-content px-4 pt-12 pb-14 md:px-6 md:pt-16 md:pb-20",
          art && "grid items-center gap-10 md:grid-cols-[1.25fr_1fr] lg:grid-cols-[1.2fr_1fr]",
        )}
      >
        <div>
          {eyebrow && (
            <p className="eyebrow glass rise text-ink-inverse-accent" style={{ "--rise-delay": "0ms" }}>
              {eyebrow}
            </p>
          )}
          <h1 className="rise mt-4 max-w-4xl text-4xl md:text-5xl" style={{ "--rise-delay": "60ms" }}>
            {title}
          </h1>
          {lead && (
            <p
              className="rise mt-4 max-w-prose text-lg text-ink-inverse-muted"
              style={{ "--rise-delay": "140ms" }}
            >
              {lead}
            </p>
          )}
          {children && (
            <div className="rise" style={{ "--rise-delay": "200ms" }}>
              {children}
            </div>
          )}
        </div>
        {art && <div className="ml-auto hidden w-full max-w-md md:block">{art}</div>}
      </div>
    </header>
  );
}

// Standard content width and padding below a PageHeader.
export function PageBody({ children, className }) {
  return <div className={cx("mx-auto max-w-content px-4 py-12 md:px-6 md:py-16", className)}>{children}</div>;
}
