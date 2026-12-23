// Loads THE shared plan module (public/core/plan-store.js) for React, by the same URL the
// website actions import, so the page and the assistant read one plan (T19). Never add a
// query string to this path.

import { importPublicModule } from "../lib/publicModule.js";

export const PLAN_PATH = "/core/plan-store.js";

let loaded = null; // the module, once it has loaded
let pending = null;

/** The module if it already loaded, otherwise null (lets React render synchronously). */
export function peekPlanModule() {
  return loaded;
}

/** Imports the module once; a failed import can be retried. */
export function loadPlanModule() {
  if (loaded) return Promise.resolve(loaded);
  pending ??= importPublicModule(PLAN_PATH).then(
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
