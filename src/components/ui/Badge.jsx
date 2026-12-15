import { cx } from "../../lib/cx.js";

const tones = {
  neutral: "bg-sunken text-ink-strong border-line",
  success: "bg-success-tint text-success border-success",
  warning: "bg-warning-tint text-warning border-warning",
  danger: "bg-danger-tint text-danger border-danger",
  info: "bg-info-tint text-info border-line",
  accent: "bg-warning-tint text-ink-strong border-highlight",
};

/**
 * Short status label. Meaning is always in the TEXT (and an optional icon), never in colour
 * alone (WCAG 1.4.1).
 */
export function Badge({ tone = "neutral", icon: Icon, className, children }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
        className,
      )}
    >
      {Icon && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
      {children}
    </span>
  );
}
