import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../hooks/useTheme.js";
import { useT } from "../../lib/i18n.js";

// Header button that switches between the dark (default) and light themes. The icon shows the
// theme the button switches TO; the accessible name says the same in words, and aria-pressed
// tells screen readers whether the light theme is on.
export function ThemeToggle() {
  const { t } = useT();
  const { theme, toggleTheme } = useTheme();
  const light = theme === "light";
  const Icon = light ? Moon : Sun;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={light}
      title={light ? t("Switch to dark theme") : t("Switch to light theme")}
      className="theme-toggle inline-flex size-11 items-center justify-center rounded-full border border-hairline text-ink-inverse transition-colors duration-(--duration-base) hover:bg-inverse-raised hover:text-ink-inverse-accent"
    >
      <Icon key={theme} aria-hidden="true" className="theme-toggle-icon size-5" />
      <span className="sr-only">{t("Light theme")}</span>
    </button>
  );
}
