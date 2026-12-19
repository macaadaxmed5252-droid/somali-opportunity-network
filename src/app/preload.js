// A direct visit to the assistant page starts loading the assistant at page start, before
// the page's own code arrives: its whole module graph (public/site.js and the official
// runtime, listed at build time by vite.config.js assistantModules) is preloaded in one round
// of requests, then the boot module is imported. The browser keys modules by URL, so this is
// the same instance the page attaches later (services/assistantClient.js). Other pages
// download nothing extra.

import { importPublicModule, publicModuleUrl } from "../lib/publicModule.js";

const ASSISTANT_PAGE = /^\/assistant\/?$/;
const ASSISTANT_MODULES = import.meta.env.SON_ASSISTANT_MODULES ?? [];

export function preloadAssistant(pathname = window.location.pathname) {
  if (!ASSISTANT_PAGE.test(pathname)) return false;
  for (const path of ASSISTANT_MODULES) {
    const link = document.createElement("link");
    link.rel = "modulepreload";
    link.href = publicModuleUrl(path);
    document.head.append(link);
  }
  importPublicModule("/site.js").catch(() => {}); // the page reports a failed load itself
  return true;
}
