// Automatic retries for the visitor's AI provider: overloaded (HTTP 503 "high demand"), too slow
// to start answering, or at a short limit (429).
//
// The official runtime tries each model call once, so one overloaded moment at the provider
// ended the visitor's question. The page wraps the runtime's model client (site.js,
// guardModelCalls): a refused or silent call moves to a backup model of the same provider with
// the same key. A provider without a backup here gets one more try after a short wait.
//
// Only a call that has sent nothing yet is repeated, so nothing is shown twice and no website
// action runs twice. A stream that breaks later is not repeated. Repeats are few on purpose: a
// failed call may still count against a free daily quota.

/** Attempts, times in milliseconds, and the caps shared by all model calls of one question. */
export const RETRY = Object.freeze({
  attempts: 2, // on one model, when no other model is left to try
  firstReplyMs: 15000, // a model silent for this long is left for the next one
  busyMs: 600000, // a model that was busy is skipped for this long
  baseMs: 1000,
  maxServerWaitMs: 20000,
  turnRetries: 6,
  turnWaitMs: 20000,
  turnMs: 90000, // the runtime's deadline for one question
  minLeftMs: 15000, // no new attempt when less than this would be left
});

/** Backup models by provider host: the same provider and key, so nothing goes anywhere new. */
const BACKUPS = {
  "generativelanguage.googleapis.com": ["models/gemini-3.5-flash-lite", "models/gemini-3.1-flash-lite"],
};

/**
 * The runtime's settings panel suggests gemini-3.8-flash for a Google key. On the free tier it
 * is often overloaded and allows few requests a day, so the page suggests this one instead.
 */
export const SUGGESTED_MODEL = Object.freeze({
  "models/gemini-3.8-flash": "models/gemini-3.5-flash-lite",
});

const plain = (model) => String(model || "").replace(/^models\//, "");

/** The models to use for a call, in order: the chosen one, then its backups. */
export function modelsFor(baseUrl, model) {
  let host = "";
  try {
    host = new URL(baseUrl).host;
  } catch {
    // Not a full URL: no backup is known.
  }
  return [model, ...(BACKUPS[host] ?? []).filter((name) => plain(name) !== plain(model))];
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
  if (error?.slow) return { retry: false, backup: true, waitMs: null };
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

/** Models that were busy a moment ago, with the time until which they are skipped. */
const busyUntil = new Map();
export const forgetBusy = () => busyUntil.clear();

/** Calls waiting for the provider's first bytes: the call's signal -> what to do on arrival. */
const waiting = new WeakMap();

/**
 * Make a fetch that reports when a waiting model call gets its first bytes. The reply is
 * passed on whole. Requests that callWithRetry does not time are passed on untouched.
 */
export function watchFirstReply(baseFetch) {
  const watched = async (input, init) => {
    const arrived = init?.signal && waiting.get(init.signal);
    const response = await baseFetch(input, init);
    if (!arrived) return response;
    if (!response.ok || !response.body) {
      arrived();
      return response;
    }
    const reader = response.body.getReader();
    let first = await reader.read();
    arrived();
    const body = new ReadableStream({
      async pull(controller) {
        const { done, value } = first ?? (await reader.read());
        first = null;
        if (done) controller.close();
        else controller.enqueue(value);
      },
      cancel: (reason) => reader.cancel(reason),
    });
    return new Response(body, { status: response.status, headers: response.headers });
  };
  watched.watchesFirstReply = true;
  return watched;
}

/** One attempt. Past limitMs with no first bytes it is ended, and the error is marked slow. */
async function attempt(call, model, signal, limitMs) {
  if (!limitMs || !globalThis.fetch?.watchesFirstReply) return call(model, signal);
  const own = new AbortController();
  const either = signal ? AbortSignal.any([signal, own.signal]) : own.signal;
  const timer = setTimeout(
    () => own.abort(new DOMException("The AI model did not start to answer in time.", "TimeoutError")),
    limitMs,
  );
  waiting.set(either, () => clearTimeout(timer));
  try {
    return await call(model, either);
  } catch (error) {
    if (own.signal.aborted && !signal?.aborted)
      throw Object.assign(new Error("The AI model did not start to answer in time."), { slow: true });
    throw error;
  } finally {
    clearTimeout(timer);
    waiting.delete(either);
  }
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

/** Name every model that was tried, so the visitor knows a backup was tried too. */
function withTried(error, tried) {
  if (tried.length < 2) return error;
  const list = tried.map(([model, e]) => `${plain(model)} (${e.slow ? "too slow" : `HTTP ${e.status}`})`);
  const text = `Models tried: ${list.join(", ")}.`;
  try {
    error.message = `${error.message} ${text}`;
  } catch {
    // A read-only message is left as it is.
  }
  return error;
}

/**
 * Make one model call, with backups and retries.
 *
 * :param call: A function (model, signal) => promise that makes the call.
 * :param model: The model the runtime asked for.
 * :param baseUrl: The router's base URL.
 * :param budget: The question's budget, from newBudget().
 * :param signal: Ends the call and the wait: Stop and the runtime's deadline.
 * :param onRetry: Called before each new attempt with { backup }: the backup's name, or null.
 * :return: The call's result. When every attempt fails, the first error is thrown, with the
 *   models that were tried.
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
  firstReplyMs = RETRY.firstReplyMs,
}) {
  const id = (name) => `${baseUrl} ${plain(name)}`;
  const all = modelsFor(baseUrl, model);
  // Leave out models that were busy a moment ago, unless that leaves none.
  const rested = all.filter((name) => !(busyUntil.get(id(name)) > now()));
  let models = rested.length ? rested : all;
  if (budget.backup && models.includes(budget.backup)) models = models.slice(models.indexOf(budget.backup));
  let at = 0;
  let tries = 0;
  const tried = [];
  for (;;) {
    const using = models[at];
    const more = at + 1 < models.length;
    let error;
    try {
      const result = await attempt(call, using, signal, more ? firstReplyMs : 0);
      if (using !== model) budget.backup = using; // stay on it for the rest of this question
      return result;
    } catch (caught) {
      error = caught;
    }
    if (signal?.aborted) throw error;
    tries++;
    const { retry, backup, waitMs } = classify(error);
    // An error with nothing to retry on a backup (such as an unknown model) hides no cause.
    if (!retry && !backup && !tried.length) throw error;
    tried.push([using, error]);
    if (backup) busyUntil.set(id(using), now() + RETRY.busyMs);
    const next = more; // any failure of a model leads to the next one, when there is one
    const again = !next && retry && tries < RETRY.attempts;
    const failed = () => withTried(tried[0][1], tried);
    if (!again && !next) throw failed();
    // Another model starts at once; the same model gets a short rest.
    const rest = next ? 0 : (waitMs ?? RETRY.baseMs * 2 ** (tries - 1) * (0.5 + random() / 2));
    const left = RETRY.turnMs - (now() - budget.startedAt) - rest;
    if (
      budget.retries >= RETRY.turnRetries ||
      budget.waitedMs + rest > RETRY.turnWaitMs ||
      left < RETRY.minLeftMs
    )
      throw failed();
    budget.retries++;
    budget.waitedMs += rest;
    if (next) {
      at++;
      tries = 0;
    }
    onRetry({ backup: models[at] === model ? null : models[at] });
    if (rest) await wait(rest, signal);
  }
}
