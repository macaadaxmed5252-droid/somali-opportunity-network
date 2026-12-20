// Light or dark: the visitor's choice of colour theme, kept in this browser (localStorage),
// never sent. Dark is Brand 3's default. public/theme-init.js applies the stored choice before
// the first paint (same key and values), so a light-theme visitor never sees a dark flash.
// Stored values are untrusted: anything other than "light" or "dark" means the default.

export const THEME_KEY = "son:theme:v1";
export const THEMES = Object.freeze(["dark", "light"]);
export const DEFAULT_THEME = "dark";

const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked: the choice still works for this visit
  }
};

function read() {
  try {
    const value = storage()?.getItem(THEME_KEY);
    return THEMES.includes(value) ? value : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function apply(next) {
  const root = document.documentElement;
  if (next === DEFAULT_THEME) delete root.dataset.theme;
  else root.dataset.theme = next;
}

let theme = null; // read on first use
const listeners = new Set();

/** The current theme: "dark" or "light". */
export function getTheme() {
  theme ??= read();
  return theme;
}

/** Sets, applies and remembers the theme. */
export function setTheme(next) {
  if (!THEMES.includes(next)) return;
  theme = next;
  apply(next);
  try {
    if (next === DEFAULT_THEME) storage()?.removeItem(THEME_KEY);
    else storage()?.setItem(THEME_KEY, next);
  } catch {
    // storage full or blocked
  }
  for (const listener of [...listeners]) listener();
}

/** Calls `listener` after every change, including a change made in another tab. */
export function subscribeTheme(listener) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

function onStorage(event) {
  if (event.key !== THEME_KEY && event.key !== null) return;
  const next = read();
  if (next === theme) return; // theme is null before the first read: then apply anyway
  theme = next;
  apply(next);
  for (const listener of [...listeners]) listener();
}
