// Joins class names, skipping falsy values. Tiny on purpose: no clsx dependency.
export function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}
