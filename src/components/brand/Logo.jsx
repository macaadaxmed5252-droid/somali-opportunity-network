import { cx } from "../../lib/cx.js";

/**
 * "Waypoint" mark: a path rising through three connected nodes to an amber destination.
 * Discovery (the path), connection (the nodes), growth (it rises), opportunity (amber point).
 * Colours come from tokens through currentColor / CSS variables.
 */
export function LogoMark({ className, inverse = false, title }) {
  const ink = inverse ? "var(--color-ink-inverse)" : "var(--color-ink-strong)";
  return (
    <svg
      viewBox="0 0 32 32"
      className={cx("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      <path
        d="M5.5 26.5C13 26.5 11.5 16 16 16S19 5.5 26.5 5.5"
        fill="none"
        stroke={ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="5.5" cy="26.5" r="3.25" fill={ink} />
      <circle cx="16" cy="16" r="2.75" fill={ink} />
      <circle
        cx="26.5"
        cy="5.5"
        r="4.5"
        fill="var(--color-highlight)"
        stroke={inverse ? "none" : ink}
        strokeWidth="1.5"
      />
    </svg>
  );
}

/** Mark + wordmark. The wordmark is real text, so it scales and is read by screen readers. */
export function Logo({ inverse = false, compact = false, className }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <LogoMark inverse={inverse} className="size-9" />
      <span
        className={cx(
          "font-serif leading-none font-semibold tracking-tight",
          inverse ? "text-ink-inverse" : "text-ink-strong",
        )}
      >
        {compact ? (
          <span className="sr-only">Somali Opportunity Network</span>
        ) : (
          <span className="flex flex-col">
            <span className="text-lg">Somali Opportunity</span>{" "}
            <span
              className={cx(
                "font-sans text-xs font-medium tracking-wide uppercase",
                inverse ? "text-ink-inverse-accent" : "text-ink-accent",
              )}
            >
              Network
            </span>
          </span>
        )}
      </span>
    </span>
  );
}
