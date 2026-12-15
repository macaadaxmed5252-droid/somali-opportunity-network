import { cx } from "../../lib/cx.js";

/** Shown when a list has nothing to show: says why, and offers the next step. */
export function EmptyState({ icon: Icon, title, children, action, className }) {
  return (
    <div
      className={cx(
        "surface-band flex flex-col items-center gap-4 rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center",
        className,
      )}
    >
      {Icon && (
        <span className="tile-3d float-slow size-16" aria-hidden="true">
          <Icon className="size-7" />
        </span>
      )}
      <p className="font-serif text-xl font-semibold text-ink-strong">{title}</p>
      {children && <div className="max-w-prose text-sm text-ink-muted">{children}</div>}
      {action}
    </div>
  );
}
