// Loads an ES module that lives in public/ (the official runtime, the shared store) with the
// browser's own import(), never through the Vite bundle.
//
// Why a helper: Vite 8 (rolldown) constant-folds `const url = "/x.js"; import(url)` and then
// tries to bundle the file even with /* @vite-ignore */, which fails for public/ files
// (verified in T1). Building the URL at runtime with new URL(...) keeps the import native.
//
// The result is an absolute URL such as https://site/core/opportunity-store.js. The browser
// keys modules by resolved URL, so this is the same instance that site-actions.js and other
// public scripts get when they import "/core/opportunity-store.js". Never add a ?v= query.

export function publicModuleUrl(path) {
  const base = new URL(import.meta.env.BASE_URL, window.location.origin);
  return new URL(path.replace(/^\//, ""), base).href;
}

export function importPublicModule(path) {
  return import(/* @vite-ignore */ publicModuleUrl(path));
}
