import { cx } from "../../lib/cx.js";
import { useDocumentTitle } from "../../hooks/useDocumentTitle.js";

// Top of every page: optional eyebrow, the page's single <h1>, and a lead paragraph.
// It also sets the browser tab title, so every page has one by construction.
export function PageHeader({ title, documentTitle, eyebrow, lead, children }) {
  useDocumentTitle(documentTitle ?? title);
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto max-w-content px-4 py-10 md:px-6 md:py-14">
        {eyebrow && <p className="text-sm font-medium tracking-wide text-ink-accent uppercase">{eyebrow}</p>}
        <h1 className="mt-2 text-3xl md:text-4xl">{title}</h1>
        {lead && <p className="mt-3 max-w-prose text-lg text-ink-muted">{lead}</p>}
        {children}
      </div>
    </header>
  );
}

// Standard content width and padding below a PageHeader.
export function PageBody({ children, className }) {
  return <div className={cx("mx-auto max-w-content px-4 py-10 md:px-6", className)}>{children}</div>;
}
