// Loads the assistant boot module (public/site.js) for React, by the one URL the browser keys
// it by, so every page shares one runtime engine and one chat. Never add a query string.

import { importPublicModule, publicModuleUrl } from "../lib/publicModule.js";

export const ASSISTANT_PATH = "/site.js";

/** The assistant's module graph, listed at build time (vite.config.js assistantModules). */
const ASSISTANT_MODULES = import.meta.env.SON_ASSISTANT_MODULES ?? [];

let pending = null;
let preloaded = false;

/**
 * Ask for the assistant's whole module graph at once. The runtime's modules otherwise arrive
 * one import level at a time, and the challenge's Stage 1 check gives a page 15 seconds to
 * show its chat. Called when the assistant page mounts, so the page's own code comes first.
 */
function preloadModules() {
  if (preloaded) return;
  preloaded = true;
  for (const path of ASSISTANT_MODULES) {
    const link = document.createElement("link");
    link.rel = "modulepreload";
    link.href = publicModuleUrl(path);
    document.head.append(link);
  }
}

/** Imports the boot module once; a failed import can be retried. */
export function loadAssistant() {
  if (!pending) preloadModules();
  pending ??= importPublicModule(ASSISTANT_PATH).catch((error) => {
    pending = null;
    throw error;
  });
  return pending;
}
