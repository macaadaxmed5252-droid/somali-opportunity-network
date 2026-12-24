// Sets <html lang> before the first paint from the visitor's language choice (src/lib/i18n.js
// owns the key and the values). The site has one dark theme, so nothing else is needed.
// A classic script, loaded from this site only (CSP script-src 'self').
try {
  let lang = new URLSearchParams(window.location.search).get("lang");
  if (lang !== "so" && lang !== "en") lang = window.localStorage.getItem("son:lang:v1");
  if (lang === "so") document.documentElement.lang = "so";
} catch {
  // storage blocked: English stays
}
