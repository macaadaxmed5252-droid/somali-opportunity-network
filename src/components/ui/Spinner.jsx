import { LoaderCircle } from "lucide-react";
import { cx } from "../../lib/cx.js";
import { useT } from "../../lib/i18n.js";

/** Loading indicator. With a label it announces itself (role="status"); decorative otherwise. */
export function Spinner({ label, size = "md", decorative = false, className }) {
  const { t } = useT();
  const icon = (
    <LoaderCircle
      aria-hidden="true"
      className={cx("animate-spin", size === "sm" ? "size-4" : "size-6", className)}
    />
  );
  if (decorative) return icon;
  return (
    <span role="status" className="inline-flex items-center gap-2 text-ink-muted">
      {icon}
      <span className="text-sm">{label ?? t("Loading")}</span>
    </span>
  );
}

/** Placeholder block while content loads. Hidden from assistive tech: pair it with a Spinner or status text. */
export function Skeleton({ className }) {
  return <span aria-hidden="true" className={cx("block animate-pulse rounded-sm bg-sunken", className)} />;
}
