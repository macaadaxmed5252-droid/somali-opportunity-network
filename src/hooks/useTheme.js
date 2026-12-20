import { useSyncExternalStore } from "react";
import { getTheme, setTheme, subscribeTheme } from "../services/themePreference.js";

/** The visitor's colour theme ("dark" or "light") and a function that switches it. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "dark");
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  return { theme, setTheme, toggleTheme };
}
