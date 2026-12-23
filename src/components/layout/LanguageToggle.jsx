import { Languages } from "lucide-react";
import { useT } from "../../lib/i18n.js";

// Header button that switches the page between English and Somali (T20). It shows the language
// it switches TO, written in that language and marked with lang=, so a reader of either language
// can find it. The choice is kept in this browser; ?lang=so or ?lang=en in an address sets it too.
/** `inMenu`: the full-width version shown in the mobile menu, where the header has no room. */
export function LanguageToggle({ inMenu = false }) {
  const { locale, setLocale } = useT();
  const next = locale === "so" ? "en" : "so";
  const name = next === "so" ? "Af-Soomaali" : "English";
  return (
    <button
      type="button"
      lang={next}
      onClick={() => setLocale(next)}
      title={next === "so" ? "Ku beddel Af-Soomaali" : "Switch to English"}
      data-testid={inMenu ? "language-toggle-menu" : "language-toggle"}
      className={
        inMenu
          ? "lang-toggle mt-2 inline-flex min-h-11 w-full items-center gap-2 rounded-full border border-hairline px-4 text-[0.95rem] font-medium text-ink-inverse hover:bg-inverse-raised"
          : "lang-toggle hidden h-11 min-w-11 items-center justify-center gap-1 rounded-full border border-hairline px-2.5 text-sm font-semibold text-ink-inverse transition-colors duration-(--duration-base) hover:bg-inverse-raised hover:text-ink-inverse-accent sm:inline-flex"
      }
    >
      <Languages aria-hidden="true" className="size-4" />
      {inMenu ? (
        name
      ) : (
        <>
          <span aria-hidden="true">{next === "so" ? "SO" : "EN"}</span>
          <span className="sr-only">{name}</span>
        </>
      )}
    </button>
  );
}
