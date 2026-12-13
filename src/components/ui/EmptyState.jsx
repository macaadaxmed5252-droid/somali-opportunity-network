import { cx } from "../../lib/cx.js";

/** Shown when a list has nothing to show: says why, and offers the next step. */
export function EmptyState({ icon: Icon, title, children, action, className }) {
  return (
    <div
      className={cx(
        "flex flex-col items-center gap-3 rounded-md border border-dashed border-line-strong bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      {Icon && <Icon aria-hidden="true" className="size-8 text-ink-muted" />}
      <p className="font-serif text-xl font-semibold text-ink-strong">{title}</p>
      {children && <div className="max-w-prose text-sm text-ink-muted">{children}</div>}
      {action}
    </div>
  );
}
