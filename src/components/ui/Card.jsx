import { cx } from "../../lib/cx.js";

/**
 * Surface for one item (an opportunity, a panel): soft rounded panel with a hairline edge and
 * a soft shadow; `raised` uses the lifted shadow. `lift` makes it rise in 3D on hover
 * (styles/effects.css .card-3d). Use `as="article"` for self-contained items, `as="section"`
 * for panels.
 */
export function Card({ as: Tag = "div", raised = false, lift = false, className, children, ...props }) {
  return (
    <Tag
      className={cx(
        "rounded-xl border border-line/60 bg-surface p-6",
        raised ? "shadow-lift" : "shadow-card",
        lift && "card-3d",
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}
