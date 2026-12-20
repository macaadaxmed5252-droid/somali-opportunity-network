// Applies the visitor's stored colour theme before the first paint (src/services/themePreference.js
// owns the key and the values). A classic script, loaded from this site only (CSP script-src 'self').
try {
  if (window.localStorage.getItem("son:theme:v1") === "light")
    document.documentElement.dataset.theme = "light";
} catch {
  // storage blocked: the default dark theme stays
}
