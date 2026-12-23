import { useId, useState } from "react";
import { Menu, X } from "lucide-react";
import { cx } from "../../lib/cx.js";
import { Logo } from "../brand/Logo.jsx";
import { useT } from "../../lib/i18n.js";

// Default link renderer: a plain anchor. The app passes a router-aware renderer instead.
function anchor({ to, className, onClick, children, current }) {
  return (
    <a href={to} className={className} onClick={onClick} aria-current={current ? "page" : undefined}>
      {children}
    </a>
  );
}

const linkClass =
  "relative block rounded-full px-4 py-2 text-[0.95rem] lg:px-3 xl:px-4 font-medium no-underline text-ink-inverse whitespace-nowrap " +
  "transition-colors duration-(--duration-base) hover:bg-inverse-raised hover:text-ink-inverse " +
  "aria-[current=page]:bg-inverse-raised aria-[current=page]:text-ink-inverse-accent " +
  "aria-[current=page]:shadow-[inset_0_0_0_1px_var(--color-hairline)]";

/**
 * Site header on the dark brand band.
 * - `links`: [{ to, label, end?, current? }]
 * - `renderLink({ to, end, className, onClick, children, current })`: returns the link element.
 *   The app passes router links; the default is a plain <a>.
 * Below lg the links collapse behind a disclosure button (aria-expanded / aria-controls); the
 * menu closes after a link is chosen. `menuExtra` is shown at the end of that menu only.
 */
export function NavBar({ links = [], homeTo = "/", action, menuExtra, renderLink = anchor }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const close = () => setOpen(false);
  const items = links.map((l) => (
    <li key={l.to}>{renderLink({ ...l, className: linkClass, onClick: close, children: l.label })}</li>
  ));

  return (
    <header className="on-inverse header-veil sticky top-0 z-40 border-b border-hairline">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-highlight focus:px-4 focus:py-2 focus:text-on-highlight"
      >
        {t("Skip to main content")}
      </a>
      <div className="mx-auto flex max-w-content items-center justify-between gap-2 px-4 py-2.5 sm:gap-4 md:px-6">
        {renderLink({
          to: homeTo,
          end: true,
          className: "min-w-0 rounded-md no-underline",
          onClick: close,
          children: (
            <>
              <Logo inverse />
              <span className="sr-only">{t(", home")}</span>
            </>
          ),
        })}
        <nav aria-label={t("Main")} className="hidden lg:block">
          <ul className="flex items-center gap-1 rounded-full border border-hairline p-1">{items}</ul>
        </nav>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {action}
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full border border-hairline text-ink-inverse hover:bg-inverse-raised lg:hidden"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? (
              <X aria-hidden="true" className="size-6" />
            ) : (
              <Menu aria-hidden="true" className="size-6" />
            )}
            <span className="sr-only">{open ? t("Close menu") : t("Open menu")}</span>
          </button>
        </div>
      </div>
      <nav
        id={menuId}
        aria-label={t("Main")}
        className={cx("rise border-t border-hairline px-4 pb-4 lg:hidden", !open && "hidden")}
      >
        <ul className="flex flex-col gap-1 pt-3">{items}</ul>
        {menuExtra}
      </nav>
    </header>
  );
}
