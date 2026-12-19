// Loads THE shared profile module (public/core/profile-store.js) for React, by the same URL the
// website actions import, so the page and the assistant read one profile (T18). Never add a
// query string to this path.

import { importPublicModule } from "../lib/publicModule.js";

export const PROFILE_PATH = "/core/profile-store.js";

let loaded = null; // the module, once it has loaded
let pending = null;

/** The module if it already loaded, otherwise null (lets React render synchronously). */
export function peekProfileModule() {
  return loaded;
}

/** Imports the module once; a failed import can be retried. */
export function loadProfileModule() {
  if (loaded) return Promise.resolve(loaded);
  pending ??= importPublicModule(PROFILE_PATH).then(
    (module) => {
      loaded = module;
      return loaded;
    },
    (error) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}
