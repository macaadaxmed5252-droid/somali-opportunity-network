// Applies the visitor's stored colour theme and page language before the first paint
// (src/services/themePreference.js and src/lib/i18n.js own the keys and the values), so a
// light-theme visitor never sees a dark flash and <html lang> is right from the start.
// A classic script, loaded from this site only (CSP script-src 'self').
try {
  if (window.localStorage.getItem("son:theme:v1") === "light")
    document.documentElement.dataset.theme = "light";
} catch {
  // storage blocked: the default dark theme stays
}
try {
  let lang = new URLSearchParams(window.location.search).get("lang");
  if (lang !== "so" && lang !== "en") lang = window.localStorage.getItem("son:lang:v1");
  if (lang === "so") document.documentElement.lang = "so";
} catch {
  // storage blocked: English stays
}
