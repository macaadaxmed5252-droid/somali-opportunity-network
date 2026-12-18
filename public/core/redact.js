// Hides the visitor's AI key in text that the page shows or keeps (T13, finding SEC-07).
//
// The official runtime quotes an AI provider's error text in the chat and keeps its reply in
// the trace. A router whose error echoes the Authorization header would put the visitor's own
// key on the screen. public/site.js passes model errors and trace events through here first.
// The key is matched in memory only; it is never logged or sent anywhere.

/** What a hidden key is replaced with. */
export const HIDDEN = "[key hidden]";

/** Key shapes that are hidden even when the exact key is not known. */
const KEY_SHAPES = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/g,
  /\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}/g,
  /\bAIza[0-9A-Za-z_-]{30,}/g,
  // Otari, the default provider (V-2).
  /\botk_[A-Za-z0-9_-]{16,}/g,
];

/** The shortest value treated as a key: shorter ones would hide ordinary words. */
const MIN_SECRET = 8;

/** The deepest object level searched, so a cyclic or huge value cannot stall the page. */
const MAX_DEPTH = 8;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Hide every secret, and every key-shaped string, in a text.
 *
 * :param text: Any value; only strings are changed.
 * :param secrets: The exact values to hide, such as the saved key.
 * :return: The text with each secret replaced by HIDDEN.
 */
export function redactText(text, secrets = []) {
  if (typeof text !== "string" || !text) return text;
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= MIN_SECRET && out.includes(secret))
      out = out.replace(new RegExp(escape(secret), "g"), HIDDEN);
  }
  for (const shape of KEY_SHAPES) out = out.replace(shape, HIDDEN);
  return out;
}

/**
 * Hide secrets in every string of a plain value: strings, arrays and plain objects. Other
 * objects (errors, maps, class instances) are kept as they are. The value is not changed; a
 * copy is returned when anything was hidden.
 *
 * :param value: The value.
 * :param secrets: The exact values to hide.
 * :return: The value, or a copy with the secrets hidden.
 */
export function redactDeep(value, secrets = [], depth = 0) {
  if (typeof value === "string") return redactText(value, secrets);
  if (depth >= MAX_DEPTH || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    let changed = false;
    const copy = value.map((item) => {
      const next = redactDeep(item, secrets, depth + 1);
      changed ||= next !== item;
      return next;
    });
    return changed ? copy : value;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;
  let changed = false;
  const copy = {};
  for (const [key, item] of Object.entries(value)) {
    const next = redactDeep(item, secrets, depth + 1);
    changed ||= next !== item;
    copy[key] = next;
  }
  return changed ? copy : value;
}
