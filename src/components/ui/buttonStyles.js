import { cx } from "../../lib/cx.js";

// Button styles, shared by <Button> and by links that should look like buttons.

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg font-sans font-medium no-underline " +
  "transition-[color,background-color,border-color,box-shadow,transform] duration-(--duration-base) " +
  "ease-(--ease-standard) motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 " +
  "motion-safe:active:scale-[0.98] disabled:cursor-not-allowed aria-disabled:cursor-not-allowed " +
  "disabled:translate-y-0 select-none";

const variants = {
  // Main action: lime fill, charcoal text.
  primary:
    "bg-action text-on-action shadow-card hover:bg-action-hover hover:text-on-action hover:shadow-lift " +
    "disabled:bg-sunken disabled:text-ink-muted",
  // Call to action, one per view. Lime fill with charcoal text (never white on lime).
  accent:
    "bg-highlight text-on-highlight shadow-card hover:bg-highlight-hover hover:text-on-highlight hover:shadow-glow " +
    "disabled:bg-sunken disabled:text-ink-muted",
  // Secondary action: outlined.
  secondary:
    "border border-line-strong bg-surface text-ink-strong shadow-raised hover:border-action hover:bg-canvas " +
    "hover:text-ink-strong disabled:border-line disabled:text-ink-muted",
  // Low emphasis: text only.
  ghost: "text-ink-strong hover:bg-sunken hover:text-ink-strong disabled:text-ink-muted",
  // Destructive (confirmation dialogs only).
  danger:
    "bg-danger text-on-danger hover:bg-danger-hover hover:text-on-danger disabled:bg-sunken disabled:text-ink-muted",
};

const sizes = {
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-11 px-4 text-base", // 44px: comfortable touch target
  lg: "min-h-12 px-6 text-lg",
};

/** Class list for anything that should look like a button, such as a router link. */
export function buttonClasses({ variant = "primary", size = "md", className } = {}) {
  return cx(base, variants[variant], sizes[size], className);
}
