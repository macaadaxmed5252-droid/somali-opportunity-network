import { buttonClasses } from "./buttonStyles.js";
import { Spinner } from "./Spinner.jsx";

/**
 * Button. `loading` keeps the label, adds a spinner, sets aria-busy and blocks clicks.
 * Icons are lucide components passed as `icon` (decorative, aria-hidden).
 */
export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon: Icon,
  type = "button",
  disabled,
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner size="sm" decorative /> : Icon && <Icon aria-hidden="true" className="size-4.5" />}
      <span>{children}</span>
    </button>
  );
}
