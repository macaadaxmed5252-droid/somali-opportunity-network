// The page's language: English (default) or Somali (T20). Kept in this browser (localStorage,
// "son:lang:v1"), or chosen by the address (?lang=so or ?lang=en), never sent anywhere.
// public/theme-init.js sets <html lang> before the first paint from the same key.
//
// The English text is the key: t("Saved opportunities") gives the Somali text from
// locales/so.js, or the English text when there is no translation, so a missing entry never
// breaks the page (npm run check:i18n lists them). {name} placeholders are filled from vars.
// Opportunity records (titles, summaries, requirements) are the providers' verified English
// wording and are never translated here.
//
// The Somali dictionary is its own chunk, downloaded only when Somali is chosen, so English
// visitors load nothing extra. Until it arrives the page stays in English.
import { useCallback, useSyncExternalStore } from "react";

export const LOCALE_KEY = "son:lang:v1";
export const LOCALES = Object.freeze(["en", "so"]);
export const DEFAULT_LOCALE = "en";
const DICTIONARIES = {};
const LOADERS = { so: () => import("./locales/so.js") };
const loading = {};

const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

function fromAddress() {
  try {
    const value = new URLSearchParams(window.location.search).get("lang");
    return LOCALES.includes(value) ? value : null;
  } catch {
    return null;
  }
}

function read() {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  const chosen = fromAddress();
  if (chosen) {
    remember(chosen);
    return chosen;
  }
  try {
    const value = storage()?.getItem(LOCALE_KEY);
    return LOCALES.includes(value) ? value : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

function remember(next) {
  try {
    if (next === DEFAULT_LOCALE) storage()?.removeItem(LOCALE_KEY);
    else storage()?.setItem(LOCALE_KEY, next);
  } catch {
    // storage full or blocked: the choice still works for this visit
  }
}

const apply = (next) => {
  if (typeof document !== "undefined") document.documentElement.lang = next;
};

let locale = null;
const listeners = new Set();
const notify = () => {
  for (const listener of [...listeners]) listener();
};

/** Downloads a language's dictionary once; resolves when it can be used. */
export function loadDictionary(lang) {
  if (lang === DEFAULT_LOCALE || DICTIONARIES[lang]) return Promise.resolve();
  loading[lang] ??= LOADERS[lang]()
    .then((module) => {
      DICTIONARIES[lang] = module.default;
      patternCache.delete(lang);
      if (locale === lang) apply(lang);
      notify();
    })
    .catch(() => {
      loading[lang] = null; // offline: English stays, and the next choice tries again
    });
  return loading[lang];
}

/** The chosen language: "en" or "so". */
export function getLocale() {
  if (locale === null) {
    locale = read();
    loadDictionary(locale);
  }
  return locale;
}

/** The language the page shows now: the chosen one once its dictionary is here. */
export function getActiveLocale() {
  const chosen = getLocale();
  return chosen === DEFAULT_LOCALE || DICTIONARIES[chosen] ? chosen : DEFAULT_LOCALE;
}

export function setLocale(next) {
  if (!LOCALES.includes(next) || next === getLocale()) return;
  locale = next;
  remember(next);
  loadDictionary(next);
  if (next === DEFAULT_LOCALE || DICTIONARIES[next]) apply(next);
  notify();
}

function onStorage(event) {
  if (event.key !== LOCALE_KEY && event.key !== null) return;
  const next = read();
  if (next === locale) return;
  locale = next;
  loadDictionary(next);
  if (next === DEFAULT_LOCALE || DICTIONARIES[next]) apply(next);
  notify();
}

export function subscribeLocale(listener) {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined")
      window.removeEventListener("storage", onStorage);
  };
}

/** Texts asked for in Somali that have no translation yet (for tests and check:i18n). */
export const missingTranslations = new Set();

// Texts made elsewhere with values in them (readiness reasons and next steps from public/core,
// whose English the agents read too) are matched against the dictionary's {name} entries: the
// entry "Needs at least {needed}." turns "Needs at least Master's degree." into Somali, and each
// value is looked up as well. Longer entries are tried first, so the most specific one wins.
const patternCache = new Map();
function patternsFor(lang) {
  if (!patternCache.has(lang)) {
    const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const list = Object.keys(DICTIONARIES[lang] ?? {})
      .filter((key) => /\{\w+\}/.test(key))
      .sort((a, b) => b.replace(/\{\w+\}/g, "").length - a.replace(/\{\w+\}/g, "").length)
      .map((key) => {
        const names = [...key.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
        const source = key
          .split(/\{\w+\}/)
          .map(escape)
          .join("(.+?)");
        return { key, names, regex: new RegExp(`^${source}$`) };
      });
    patternCache.set(lang, list);
  }
  return patternCache.get(lang);
}

function lookup(lang, text, depth) {
  const dictionary = DICTIONARIES[lang];
  if (dictionary?.[text] !== undefined) return dictionary[text];
  if (depth > 1) return undefined;
  for (const { key, names, regex } of patternsFor(lang)) {
    const match = regex.exec(text);
    if (!match) continue;
    const values = Object.fromEntries(
      names.map((name, i) => [name, lookup(lang, match[i + 1], depth + 1) ?? match[i + 1]]),
    );
    return dictionary[key].replace(/\{(\w+)\}/g, (m, name) => (name in values ? values[name] : m));
  }
  return undefined;
}

/** The text in `lang`, with {name} placeholders filled from `vars`. */
export function translate(lang, text, vars) {
  let out = text;
  if (lang !== DEFAULT_LOCALE && typeof text === "string" && text) {
    const found = vars ? DICTIONARIES[lang]?.[text] : lookup(lang, text, 0);
    if (found === undefined) missingTranslations.add(text);
    else out = found;
  }
  if (vars && typeof out === "string")
    out = out.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
  return out;
}

/** For code outside components (labels, helpers): the text in the current language. The root
 * layout reads the language with useT(), so the whole page renders again when it changes. */
export const tr = (text, vars) => translate(getActiveLocale(), text, vars);

// Somali month names, written out here: browsers do not all ship Somali date formats, and a
// fallback would show the English month in the middle of a Somali sentence.
const SOMALI_MONTHS = [
  "Janaayo",
  "Febraayo",
  "Maarso",
  "Abriil",
  "May",
  "Juun",
  "Luuliyo",
  "Ogost",
  "Sebtembar",
  "Oktoobar",
  "Nofembar",
  "Desembar",
];
const DATE_LOCALES = { en: "en-GB" };
const dateFormats = new Map();
/** A calendar date ("YYYY-MM-DD") in the page's language, read in UTC: "30 June 2027", "30 Juun 2027". */
export function formatDateIn(lang, iso, options = { day: "numeric", month: "long", year: "numeric" }) {
  if (lang === "so") {
    const [year, month, day] = iso.split("-").map(Number);
    return `${day} ${SOMALI_MONTHS[month - 1]} ${year}`;
  }
  const key = `${lang}|${JSON.stringify(options)}`;
  if (!dateFormats.has(key))
    dateFormats.set(
      key,
      new Intl.DateTimeFormat(DATE_LOCALES[lang] ?? "en-GB", { ...options, timeZone: "UTC" }),
    );
  return dateFormats.get(key).format(new Date(`${iso}T00:00:00Z`));
}

/** For components: { t, locale (the chosen one), setLocale, formatDate }. */
export function useT() {
  const chosen = useSyncExternalStore(subscribeLocale, getLocale, () => DEFAULT_LOCALE);
  const active = useSyncExternalStore(subscribeLocale, getActiveLocale, () => DEFAULT_LOCALE);
  const t = useCallback((text, vars) => translate(active, text, vars), [active]);
  const formatDate = useCallback((iso, options) => formatDateIn(active, iso, options), [active]);
  return { t, locale: chosen, setLocale, formatDate };
}
