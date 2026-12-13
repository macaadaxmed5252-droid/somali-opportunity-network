// Loads THE shared store (public/core/opportunity-store.js) for React.
//
// importPublicModule() makes a native import() of the absolute URL of "/core/opportunity-store.js",
// the same URL the website actions module imports, so the browser returns the same module
// instance to both (docs/STATE_MANAGEMENT.md). Never add a query string to this path.

import { importPublicModule } from "../lib/publicModule.js";

export const STORE_PATH = "/core/opportunity-store.js";

let loaded = null; // the store, once its module has loaded
let pending = null;

/** The store if its module already loaded, otherwise null (lets React render synchronously). */
export function peekStore() {
  return loaded;
}

/** Imports the store module once; a failed import can be retried. */
export function loadStore() {
  if (loaded) return Promise.resolve(loaded);
  pending ??= importPublicModule(STORE_PATH).then(
    (module) => {
      loaded = module.store;
      return loaded;
    },
    (error) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}
