import { useId, useState } from "react";
import { useSearchParams } from "react-router";
import { RotateCcw, SearchX } from "lucide-react";
import { Alert, Button, EmptyState, SelectField, Spinner } from "../components/ui";
import {
  DemoNotice,
  OpportunityCard,
  OpportunityCardSkeleton,
  RecentlyViewed,
  SearchForm,
} from "../components/opportunity";
import { HeaderArt } from "../components/illustrations/HeaderArt.jsx";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { CATEGORIES, COST_FILTERS, ELIGIBILITY_FILTERS, SORT_OPTIONS } from "../config/opportunities.js";
import { cx } from "../lib/cx.js";
import { todayIso } from "../lib/dates.js";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";
import { useProfile } from "../hooks/useProfile.js";
import { filtersToParams, hasActiveFilters, readFilters } from "../services/opportunityFilters.js";
import { useT } from "../lib/i18n.js";

// Category choice as a radio group styled as pills: one choice, arrow keys move between them.
function CategoryFilter({ value, onChange }) {
  const { t } = useT();
  const name = useId();
  const options = [{ id: "", plural: "All categories" }, ...CATEGORIES];
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink-strong">{t("Category")}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.id || "all"}
            className={cx(
              "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium",
              "transition-[background-color,border-color,box-shadow,transform] duration-(--duration-base) motion-safe:hover:-translate-y-px",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
              value === option.id
                ? "border-action bg-action text-on-action shadow-card"
                : "border-line-strong bg-surface text-ink-strong hover:border-action",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="sr-only"
            />
            {t(option.plural)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CardGrid({ records }) {
  return (
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {records.map((record) => (
        <li key={record.id} className="reveal">
          <OpportunityCard record={record} today={todayIso()} />
        </li>
      ))}
    </ul>
  );
}

function Results({ state, filters, onClear }) {
  const { t } = useT();
  const { status, data, retry } = state;
  if (status === "loading" && !data)
    return (
      <>
        <Spinner label={t("Loading opportunities")} />
        <ul className="mt-4 grid gap-6 md:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          {[0, 1, 2].map((n) => (
            <li key={n}>
              <OpportunityCardSkeleton />
            </li>
          ))}
        </ul>
      </>
    );
  if (status === "error")
    return (
      <Alert
        tone="error"
        title={t("Opportunities could not load")}
        action={
          <Button variant="secondary" icon={RotateCcw} onClick={retry}>
            {t("Try again")}
          </Button>
        }
      >
        {t("Check your internet connection, then try again.")}
      </Alert>
    );
  const { items, closest, total, notice } = data;
  return (
    <>
      <DemoNotice notice={notice} className="mb-6" />
      <h2 className="mb-6 text-2xl" aria-live="polite">
        {items.length === total
          ? t("{n} opportunities", { n: total })
          : t("{shown} of {total} opportunities", { shown: items.length, total })}
        {filters.q && (
          <span className="font-sans text-base font-normal text-ink-muted">
            {" "}
            {t("for “{q}”", { q: filters.q })}
          </span>
        )}
      </h2>
      {items.length === 0 && closest.length > 0 ? (
        <div data-testid="closest-results">
          <p className="mb-6 max-w-prose text-ink-muted">
            {t(
              "No opportunity matches every word of your search. These match some of the words, so check that they fit.",
            )}
          </p>
          <CardGrid records={closest} />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t("No opportunities match")}
          action={
            hasActiveFilters(filters) && (
              <Button variant="secondary" onClick={onClear}>
                {t("Clear search and filters")}
              </Button>
            )
          }
        >
          {t("Try fewer words, another category, or a broader eligibility filter.")}
        </EmptyState>
      ) : (
        <CardGrid records={items} />
      )}
    </>
  );
}

export default function OpportunitiesPage() {
  const { t } = useT();
  const translated = (options) => options.map((o) => ({ ...o, label: t(o.label) }));
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const { store, snapshot, status, retry } = useOpportunityStore();
  // A pure, synchronous search of the current snapshot. The page re-renders only when its URL
  // or the store changes, so no manual memoisation is needed.
  const records = snapshot?.records;
  const result = status === "ready" ? store.search(filters) : null;
  // "Hide ones I don't meet" (T18): only with a saved profile, and only hides records where a
  // published requirement is clearly not met. Unknown is never hidden.
  const { profile, api } = useProfile();
  const [hideMissed, setHideMissed] = useState(false);
  const fitFilter = Boolean(api && profile && hideMissed);
  const items = result?.ok
    ? fitFilter
      ? result.items.filter((r) => api.evaluateReadiness(r, profile).verdict !== "misses_some")
      : result.items
    : null;
  const data = result?.ok
    ? { items, closest: result.closest, total: result.total, notice: records.notice }
    : null;
  const state = { status, data, retry };

  // Filter changes replace the history entry and keep the scroll position; a new search adds one.
  // Built from the browser's current URL, not this render's filters: the router writes the URL
  // before React re-renders, so two quick changes in a row both survive.
  const update = (changes, { push = false } = {}) =>
    setParams(filtersToParams({ ...readFilters(new URLSearchParams(window.location.search)), ...changes }), {
      replace: !push,
      preventScrollReset: true,
    });
  const clear = () => setParams({}, { preventScrollReset: true });

  return (
    <>
      <PageHeader
        title={t("Opportunities")}
        lead={t(
          "Search education opportunities and see, for each one, whether applicants from Somalia can apply.",
        )}
        art={<HeaderArt name="discover" />}
      >
        <SearchForm
          inverse
          className="glass mt-8 max-w-2xl rounded-2xl p-5 shadow-float"
          initialQuery={filters.q}
          onSearch={(q) => update({ q }, { push: true })}
        />
      </PageHeader>
      <PageBody>
        <section
          aria-labelledby="filters-title"
          className="relative z-10 -mt-16 mb-10 flex flex-col gap-5 rounded-2xl border border-line/60 bg-surface p-6 shadow-lift md:-mt-24 md:p-7"
        >
          <h2 id="filters-title" className="sr-only">
            {t("Filter and sort")}
          </h2>
          <CategoryFilter value={filters.category} onChange={(category) => update({ category })} />
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField
              label={t("Applicants from Somalia")}
              options={translated(ELIGIBILITY_FILTERS)}
              value={filters.eligibility}
              onChange={(e) => update({ eligibility: e.target.value })}
            />
            <SelectField
              label={t("Cost")}
              options={translated(COST_FILTERS)}
              value={filters.cost}
              onChange={(e) => update({ cost: e.target.value })}
            />
            <SelectField
              label={t("Sort by")}
              options={translated(SORT_OPTIONS)}
              value={filters.sort}
              onChange={(e) => update({ sort: e.target.value })}
            />
          </div>
          {api && profile && (
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-ink-strong">
              <input
                type="checkbox"
                checked={hideMissed}
                onChange={(e) => setHideMissed(e.target.checked)}
                className="size-5 accent-action"
              />
              {t("Hide ones where my profile misses a listed requirement")}
            </label>
          )}
          {hasActiveFilters(filters) && (
            <div>
              <Button variant="ghost" size="sm" icon={RotateCcw} onClick={clear}>
                {t("Clear search and filters")}
              </Button>
            </div>
          )}
        </section>
        {records?.status === "ready" && <RecentlyViewed records={records.items} className="mb-10" />}
        <section aria-label={t("Results")} aria-busy={state.status === "loading"}>
          <Results state={state} filters={filters} onClear={clear} />
        </section>
      </PageBody>
    </>
  );
}
