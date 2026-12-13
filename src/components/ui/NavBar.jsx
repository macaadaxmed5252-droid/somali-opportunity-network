import { useId, useState } from "react";
import { Menu, X } from "lucide-react";
import { cx } from "../../lib/cx.js";
import { Logo } from "../brand/Logo.jsx";

// Default link renderer: a plain anchor. The app passes a router-aware renderer instead.
function anchor({ to, className, onClick, children, current }) {
  return (
    <a href={to} className={className} onClick={onClick} aria-current={current ? "page" : undefined}>
      {children}
    </a>
  );
}

const linkClass =
  "block rounded-md px-3 py-2 text-base font-medium no-underline text-ink-inverse " +
  "hover:bg-inverse-raised hover:text-ink-inverse aria-[current=page]:text-ink-inverse-accent " +
  "aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8";

/**
 * Site header on the dark brand band.
 * - `links`: [{ to, label, end?, current? }]
 * - `renderLink({ to, end, className, onClick, children, current })`: returns the link element.
 *   The app passes router links; the default is a plain <a>.
 * Below md the links collapse behind a disclosure button (aria-expanded / aria-controls); the
 * menu closes after a link is chosen.
 */
export function NavBar({ links = [], homeTo = "/", action, renderLink = anchor }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const close = () => setOpen(false);
  const items = links.map((l) => (
    <li key={l.to}>{renderLink({ ...l, className: linkClass, onClick: close, children: l.label })}</li>
  ));

  return (
    <header className="on-inverse border-b border-inverse-raised">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-highlight focus:px-4 focus:py-2 focus:text-on-highlight"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex max-w-content items-center justify-between gap-4 px-4 py-3 md:px-6">
        {renderLink({
          to: homeTo,
          end: true,
          className: "rounded-md no-underline",
          onClick: close,
          children: (
            <>
              <Logo inverse />
              <span className="sr-only">, home</span>
            </>
          ),
        })}
        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">{items}</ul>
        </nav>
        <div className="flex items-center gap-2">
          {action}
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-md text-ink-inverse hover:bg-inverse-raised md:hidden"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? (
              <X aria-hidden="true" className="size-6" />
            ) : (
              <Menu aria-hidden="true" className="size-6" />
            )}
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
      </div>
      <nav
        id={menuId}
        aria-label="Main"
        className={cx("border-t border-inverse-raised px-4 pb-3 md:hidden", !open && "hidden")}
      >
        <ul className="flex flex-col gap-1 pt-2">{items}</ul>
      </nav>
    </header>
  );
}
