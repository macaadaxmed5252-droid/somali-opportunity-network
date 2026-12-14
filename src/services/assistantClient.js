// Loads the assistant boot module (public/site.js) for React, by the one URL the browser keys
// it by, so every page shares one runtime engine and one chat. Never add a query string.

import { importPublicModule } from "../lib/publicModule.js";

export const ASSISTANT_PATH = "/site.js";

let pending = null;

/** Imports the boot module once; a failed import can be retried. */
export function loadAssistant() {
  pending ??= importPublicModule(ASSISTANT_PATH).catch((error) => {
    pending = null;
    throw error;
  });
  return pending;
}
