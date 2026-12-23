import { Link } from "react-router";
import { History, X } from "lucide-react";
import { useRecentViews } from "../../hooks/useRecentViews.js";
import { useT } from "../../lib/i18n.js";

/**
 * The opportunities this visitor opened last, newest first, as quick links. Only ids of
 * records that are still published are shown. Nothing renders when the list is empty.
 */
export function RecentlyViewed({ records, className }) {
  const { t } = useT();
  const { ids, clearRecent } = useRecentViews();
  const byId = new Map(records.map((r) => [r.id, r]));
  const items = ids.map((id) => byId.get(id)).filter(Boolean);
  if (!items.length) return null;
  return (
    <section aria-labelledby="recent-title" className={className} data-testid="recently-viewed">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="recent-title" className="flex items-center gap-2 text-lg">
          <History aria-hidden="true" className="size-5 text-ink-accent" />
          {t("Recently viewed")}
        </h2>
        <button
          type="button"
          onClick={clearRecent}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-action underline"
        >
          <X aria-hidden="true" className="size-4" />
          {t("Clear")}
        </button>
      </div>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((record) => (
          <li key={record.id}>
            <Link
              to={`/opportunities/${record.id}`}
              className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-medium text-ink-strong no-underline hover:border-action"
            >
              {record.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
