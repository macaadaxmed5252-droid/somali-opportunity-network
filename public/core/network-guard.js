// Time limits for requests to partner sites (T13, finding SEC-05).
//
// The official runtime loads a partner's files (agent-manifest.json, its network, links.json)
// with no time limit, so a slow or broken partner kept the visitor's turn running. The page
// wraps fetch: a request to a partner origin ends after a time limit, or at once when the
// visitor presses Stop. Every other request is passed on unchanged.

/** The longest a single request to a partner site may take. */
export const PARTNER_TIMEOUT_MS = 15000;

/**
 * Make a fetch that limits requests to the given origins.
 *
 * :param baseFetch: The fetch to call.
 * :param origins: The partner origins, such as "https://partner.example".
 * :param timeoutMs: The time limit for one partner request.
 * :param stopSignal: A function that returns the running turn's stop signal, or undefined.
 * :return: A function with fetch's signature.
 */
export function guardFetch(
  baseFetch,
  { origins, timeoutMs = PARTNER_TIMEOUT_MS, stopSignal = () => undefined },
) {
  const limited = new Set(origins);
  const guarded = (input, init = {}) => {
    let origin;
    try {
      origin = new URL(input instanceof Request ? input.url : String(input), globalThis.location?.href)
        .origin;
    } catch {
      return baseFetch(input, init);
    }
    if (!limited.has(origin)) return baseFetch(input, init);
    const signals = [AbortSignal.timeout(timeoutMs)];
    const own = init.signal || (input instanceof Request ? input.signal : undefined);
    if (own) signals.push(own);
    const stop = stopSignal();
    if (stop) signals.push(stop);
    return baseFetch(input, { ...init, signal: AbortSignal.any(signals) });
  };
  guarded.sonGuard = true;
  return guarded;
}
