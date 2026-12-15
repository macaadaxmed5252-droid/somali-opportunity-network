import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cx } from "../../lib/cx.js";

const tones = {
  success: { box: "bg-success-tint border-success text-ink", title: "text-success", Icon: CircleCheck },
  error: { box: "bg-danger-tint border-danger text-ink", title: "text-danger", Icon: CircleAlert },
  warning: { box: "bg-warning-tint border-warning text-ink", title: "text-warning", Icon: TriangleAlert },
  info: { box: "bg-info-tint border-line text-ink", title: "text-info", Icon: Info },
};

/**
 * Message block. Errors use role="alert" (announced immediately); others role="status".
 * Every tone has a distinct icon and a title, so colour is never the only signal.
 */
export function Alert({ tone = "info", title, action, className, children }) {
  const { box, title: titleColor, Icon } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cx("flex gap-3 rounded-xl border-l-4 shadow-card border-y border-r p-4", box, className)}
    >
      <Icon aria-hidden="true" className={cx("mt-0.5 size-5 shrink-0", titleColor)} />
      <div className="flex flex-col gap-1">
        {title && <p className={cx("font-semibold", titleColor)}>{title}</p>}
        {children && <div className="text-sm">{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
