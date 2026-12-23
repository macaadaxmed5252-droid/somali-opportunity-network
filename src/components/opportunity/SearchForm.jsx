import { useId, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "../ui";
import { cx } from "../../lib/cx.js";
import { MAX_QUERY_LENGTH } from "../../config/opportunities.js";
import { useT } from "../../lib/i18n.js";

export { MAX_QUERY_LENGTH };

/**
 * Keyword search: a labelled search field and a submit button inside role="search".
 * `onSearch(query)` receives the trimmed query (empty = show everything).
 */
export function SearchForm({ initialQuery = "", onSearch, label, inverse = false, className }) {
  const { t } = useT();
  const id = useId();
  const [value, setValue] = useState(initialQuery);
  const [prevInitial, setPrevInitial] = useState(initialQuery);
  // Follow the URL when it changes from outside (back button, clear filters).
  if (initialQuery !== prevInitial) {
    setPrevInitial(initialQuery);
    setValue(initialQuery);
  }
  return (
    <form
      role="search"
      className={cx("flex flex-col gap-2", className)}
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(value.replace(/\s+/g, " ").trim());
      }}
    >
      <label
        htmlFor={id}
        className={cx("text-sm font-medium", inverse ? "text-ink-inverse" : "text-ink-strong")}
      >
        {label ?? t("Search opportunities")}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          type="search"
          name="q"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={MAX_QUERY_LENGTH}
          placeholder={t("For example: computer science scholarship")}
          autoComplete="off"
          enterKeyHint="search"
          className="block min-h-12 w-full min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-4 text-base text-ink shadow-raised transition-shadow duration-(--duration-base) placeholder:text-ink-muted focus-visible:border-action focus-visible:shadow-glow"
        />
        <Button type="submit" variant={inverse ? "accent" : "primary"} size="lg" icon={Search}>
          {t("Search")}
        </Button>
      </div>
    </form>
  );
}
