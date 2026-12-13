// The visitor's approval for website actions that change something.
//
// The specification requires the runtime to show the visitor the destination and arguments
// before a write (worldwide_agentic_web_mvp_spec.md, "Handle local site actions"), but the
// pinned runtime opens its dialog only for "irreversible" actions (site_actions.md, "Choose
// the effect carefully"). Saving is a reversible "write", so the site closes that gap
// itself: the save action asks through this module, and nothing is written unless the
// visitor approves in the page's own dialog.
//
// Fails closed: with no dialog on the page, every request is declined. One request at a
// time: a second request while one is open is declined. An aborted call (the runtime's
// timeout) closes the dialog and is declined, so a late click can never write.
//
// Loaded by URL "/core/action-approval.js" (one instance, like the store).

let approver = null;
let pending = null;

/**
 * The page installs the function that shows its dialog. It receives a request
 * {action, origin, title, summary, details: [{label, value}], arguments} plus an AbortSignal,
 * and resolves true (approve) or false. Returns a function that uninstalls it.
 */
export function setApprover(fn) {
  if (typeof fn !== "function") throw new TypeError("The approver must be a function.");
  approver = fn;
  return () => {
    if (approver === fn) approver = null;
  };
}

export const hasApprover = () => approver !== null;
export const isPending = () => pending !== null;

/**
 * Asks the visitor. Resolves {approved: true} or {approved: false, reason}. Never throws
 * for a decline, a missing dialog or a busy dialog; throws only if the dialog itself fails.
 */
export async function requestApproval(request, signal) {
  if (!approver)
    return { approved: false, reason: "This page has no approval dialog, so nothing was changed." };
  if (pending) return { approved: false, reason: "Another request is waiting for the visitor's answer." };
  if (signal?.aborted) return { approved: false, reason: "The request was cancelled before it was shown." };
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  pending = request;
  try {
    const answer = await Promise.race([
      Promise.resolve(approver(JSON.parse(JSON.stringify(request)), controller.signal)),
      new Promise((resolve) =>
        controller.signal.addEventListener("abort", () => resolve("aborted"), { once: true }),
      ),
    ]);
    if (answer === "aborted")
      return { approved: false, reason: "The request timed out; nothing was changed." };
    return answer === true
      ? { approved: true }
      : { approved: false, reason: "The visitor did not approve, so nothing was changed." };
  } finally {
    controller.abort(); // closes the dialog if it is still open
    signal?.removeEventListener("abort", onAbort);
    pending = null;
  }
}
