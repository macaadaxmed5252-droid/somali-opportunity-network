// Loads the partner-site list (public/core/partner-sites.js) for React, by the same URL the
// website actions import, so the page and the assistant show one list (T12).

import { importPublicModule } from "../lib/publicModule.js";

export const PARTNER_SITES_PATH = "/core/partner-sites.js";

let pending = null;

/** Imports the list once; a failed import can be retried. */
export function loadPartnerSites() {
  pending ??= importPublicModule(PARTNER_SITES_PATH)
    .then((module) => module.PARTNER_SITES)
    .catch((error) => {
      pending = null;
      throw error;
    });
  return pending;
}
