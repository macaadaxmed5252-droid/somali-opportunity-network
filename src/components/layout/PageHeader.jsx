import { cx } from "../../lib/cx.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

// Top of every page: optional eyebrow, the page's single <h1>, and a lead paragraph, on the
// dark brand band (styles/effects.css .surface-hero). Children sit on the dark band too, so
// they use the inverse text tokens. It also sets the browser tab title, so every page has one
// by construction. `facts` is an optional short list ({ icon, text }) of key points shown as
// pills under the lead. `art` is an optional decorative illustration shown beside the text on
// large screens (pages pass one from components/illustrations).
export function PageHeader({ title, documentTitle, eyebrow, lead, facts, art, children }) {
  useDocumentTitle(documentTitle ?? title);
  return (
    <header className="on-inverse surface-hero" data-tilt-area={art ? "" : undefined}>
      <div
        className={cx(
          "mx-auto max-w-content px-4 pt-12 pb-14 md:px-6 md:pt-16 md:pb-20",
          art && "grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]",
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
          {facts?.length > 0 && (
            <ul className="rise mt-7 flex flex-wrap gap-2.5" style={{ "--rise-delay": "200ms" }}>
              {facts.map(({ icon: Icon, text }) => (
                <li key={text} className="header-fact">
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-inverse-accent" />
                  {text}
                </li>
              ))}
            </ul>
          )}
          {children && (
            <div className="rise" style={{ "--rise-delay": "200ms" }}>
              {children}
            </div>
          )}
        </div>
        {art && <div className="ml-auto hidden w-full max-w-md lg:block">{art}</div>}
      </div>
    </header>
  );
}

// Standard content width and padding below a PageHeader.
export function PageBody({ children, className }) {
  return <div className={cx("mx-auto max-w-content px-4 py-12 md:px-6 md:py-16", className)}>{children}</div>;
}
