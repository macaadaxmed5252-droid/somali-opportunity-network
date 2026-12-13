import { cx } from "../../lib/cx.js";

// Button styles, shared by <Button> and by links that should look like buttons.

const base =
  "inline-flex items-center justify-center gap-2 rounded-md font-sans font-medium no-underline " +
  "transition-colors duration-(--duration-fast) ease-(--ease-standard) " +
  "disabled:cursor-not-allowed aria-disabled:cursor-not-allowed select-none";

const variants = {
  // Main action on light backgrounds.
  primary:
    "bg-action text-on-action hover:bg-action-hover hover:text-on-action " +
    "disabled:bg-sunken disabled:text-ink-muted",
  // Call to action, one per view. Amber fill with forest text (6.5:1).
  accent:
    "bg-highlight text-on-highlight hover:bg-highlight-hover hover:text-on-highlight " +
    "disabled:bg-sunken disabled:text-ink-muted",
  // Secondary action: outlined.
  secondary:
    "border border-line-strong bg-surface text-ink-strong hover:border-action hover:bg-canvas " +
    "hover:text-ink-strong disabled:border-line disabled:text-ink-muted",
  // Low emphasis: text only.
  ghost: "text-ink-strong hover:bg-sunken hover:text-ink-strong disabled:text-ink-muted",
  // Destructive (confirmation dialogs only).
  danger:
    "bg-danger text-ink-inverse hover:bg-danger-hover hover:text-ink-inverse disabled:bg-sunken disabled:text-ink-muted",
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
