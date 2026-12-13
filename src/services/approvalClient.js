// Loads the website-action approval module (public/core/action-approval.js) for React, by the
// same URL the website actions import, so the page's dialog and the save action share one
// instance (docs/WEBSITE_ACTIONS.md). Never add a query string to this path.

import { importPublicModule } from "../lib/publicModule.js";

export const APPROVAL_PATH = "/core/action-approval.js";

let pending = null;

/** Imports the approval module once; a failed import can be retried. */
export function loadApproval() {
  pending ??= importPublicModule(APPROVAL_PATH).catch((error) => {
    pending = null;
    throw error;
  });
  return pending;
}
