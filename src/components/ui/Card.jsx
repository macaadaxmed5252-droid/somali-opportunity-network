import { cx } from "../../lib/cx.js";

/**
 * Surface for one item (an opportunity, a panel). Flat with a hairline edge; `raised` adds the
 * single raised shadow. Use `as="article"` for self-contained items, `as="section"` for panels.
 */
export function Card({ as: Tag = "div", raised = false, className, children, ...props }) {
  return (
    <Tag
      className={cx("rounded-md border border-line bg-surface p-5", raised && "shadow-raised", className)}
      {...props}
    >
      {children}
    </Tag>
  );
}
