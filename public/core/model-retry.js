// Automatic retries for the visitor's AI provider (HTTP 503 "high demand" and short limits).
//
// The official runtime tries each model call once, so one overloaded moment at the provider
// ended the visitor's question. The page wraps the runtime's model client (site.js,
// guardModelCalls): a call the provider refused for a passing reason is tried again after a
// short wait, then once or twice on a backup model of the same provider with the same key.
//
// Only a reply that is an HTTP error is retried. It comes before any of the answer, so nothing
// is shown twice and no website action runs twice. A stream that breaks later is not retried.
// Retries are few on purpose: a failed call may still count against a free daily quota.

/** Attempts, waits in milliseconds, and the caps shared by all model calls of one question. */
export const RETRY = Object.freeze({
  attempts: 2, // on the chosen model, the first call included
  backupAttempts: 2, // on the backup model
  baseMs: 1000,
  maxServerWaitMs: 20000,
  turnRetries: 6,
  turnWaitMs: 20000,
  turnMs: 90000, // the runtime's deadline for one question
  minLeftMs: 15000, // no new wait when less than this would be left
});

/** Backup models by provider host: the same provider and key, so nothing goes anywhere new. */
const BACKUPS = {
  "generativelanguage.googleapis.com": ["models/gemini-3.5-flash-lite", "models/gemini-3.1-flash-lite"],
};

const plain = (model) => String(model || "").replace(/^models\//, "");

/** The backup for a model at a router, or null when there is none. */
export function backupModel(baseUrl, model) {
  let host;
  try {
    host = new URL(baseUrl).host;
  } catch {
    return null;
  }
  return BACKUPS[host]?.find((name) => plain(name) !== plain(model)) ?? null;
}

/** The wait the provider asks for in its error text ("retryDelay": "34s"), or null. */
function serverWait(body) {
  const found =
    /"retryDelay"\s*:\s*"([\d.]+)(ms|s)"/.exec(body) ?? /(?:retry|again) in ([\d.]+)\s*(ms|s)\b/i.exec(body);
  return found ? Number(found[1]) * (found[2] === "s" ? 1000 : 1) : null;
}

/**
 * Decide what a failed model call allows.
 *
 * :param error: The runtime's ProviderHttpError (status, body), or any other error.
 * :return: { retry, backup, waitMs }: try this model again, try the backup, and the wait the
 *   provider asked for (null when it named none).
 */
export function classify(error) {
  const status = error?.code === "LLM_HTTP_ERROR" ? error.status : 0;
  const body = String(error?.body || "");
  if ([500, 502, 503, 504, 529].includes(status)) return { retry: true, backup: true, waitMs: null };
  if (status !== 429) return { retry: false, backup: false, waitMs: null };
  // Billing and spending limits cover every model of the account.
  if (/insufficient_quota|credit_balance|spend(ing)?[ _](cap|limit)|usage_limit/i.test(body))
    return { retry: false, backup: false, waitMs: null };
  // A used-up day, or a model this plan does not have: waiting does not help, another model may.
  if (/per_?day|daily/i.test(body) || /limit:\s*0(?![\d.])/i.test(body))
    return { retry: false, backup: true, waitMs: null };
  const waitMs = serverWait(body);
  return { retry: waitMs === null || waitMs <= RETRY.maxServerWaitMs, backup: true, waitMs };
}

/** What all model calls of one question share. */
export function newBudget(now = Date.now()) {
  return { startedAt: now, retries: 0, waitedMs: 0, backup: null };
}

/** Wait, and end at once with the signal's reason when the visitor presses Stop. */
export function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal?.addEventListener("abort", stop, { once: true });
  });
}

/**
 * Make one model call, with retries.
 *
 * :param call: A function (model) => promise that makes the call.
 * :param model: The model the runtime asked for.
 * :param baseUrl: The router's base URL.
 * :param budget: The question's budget, from newBudget().
 * :param signal: Ends the wait: Stop and the runtime's deadline.
 * :param onRetry: Called before each new attempt with { backup }: the backup's name, or null.
 * :return: The call's result. When every attempt fails, the first error is thrown.
 */
export async function callWithRetry({
  call,
  model,
  baseUrl,
  budget,
  signal,
  onRetry = () => {},
  wait = pause,
  now = Date.now,
  random = Math.random,
}) {
  let using = budget.backup ?? model;
  let onBackup = budget.backup !== null;
  let tries = 0;
  let first = null;
  for (;;) {
    let error;
    try {
      const result = await call(using);
      if (onBackup) budget.backup = using; // stay on it for the rest of this question
      return result;
    } catch (caught) {
      error = caught;
    }
    if (signal?.aborted) throw error;
    first ??= error;
    tries++;
    const { retry, backup, waitMs } = classify(error);
    const again = retry && tries < (onBackup ? RETRY.backupAttempts : RETRY.attempts);
    const next = !again && backup && !onBackup ? backupModel(baseUrl, model) : null;
    if (!again && !next) throw first;
    // A backup is a different model, so it starts at once; the same model gets a short rest.
    const rest = next ? 0 : (waitMs ?? RETRY.baseMs * 2 ** (tries - 1) * (0.5 + random() / 2));
    const left = RETRY.turnMs - (now() - budget.startedAt) - rest;
    if (
      budget.retries >= RETRY.turnRetries ||
      budget.waitedMs + rest > RETRY.turnWaitMs ||
      left < RETRY.minLeftMs
    )
      throw first;
    budget.retries++;
    budget.waitedMs += rest;
    if (next) {
      using = next;
      onBackup = true;
      tries = 0;
    }
    onRetry({ backup: onBackup ? using : null });
    if (rest) await wait(rest, signal);
  }
}
